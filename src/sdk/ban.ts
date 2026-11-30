import { ZelAIError } from '../lib/errors.js';

export type BanSubjectType = 'ip' | 'account' | 'apiKey';
export type BanReason =
  | 'spam'
  | 'abuse'
  | 'multi_account_ip'
  | 'rate_limit_exceeded'
  | 'manual'
  | 'suspicious';

export interface BanRecord {
  subjectType: BanSubjectType;
  subject: string;
  reason: BanReason;
  message?: string;
  createdAt: number;
  expiresAt?: number;
  meta?: Record<string, unknown>;
}

export interface BanCheckResult {
  banned: boolean;
  record?: BanRecord;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

export interface BanStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del?(key: string): Promise<void>;
}

export class MemoryBanStore implements BanStore {
  private readonly map = new Map<string, { value: string; expiresAt?: number }>();
  async get(key: string): Promise<string | null> {
    const v = this.map.get(key);
    if (!v) return null;
    if (v.expiresAt && v.expiresAt <= Date.now()) { this.map.delete(key); return null; }
    return v.value;
  }
  async put(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.map.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined });
  }
  async del(key: string): Promise<void> { this.map.delete(key); }
}

export interface BanManagerOptions {
  store: BanStore;
  prefix?: string;
  banTtlSeconds?: number; // default permanent
  ipAccountBinding?: boolean;
  bindOnPaths?: string[]; // paths considered login/signup/auth success
  authPathPatterns?: RegExp[];
  loginPathPatterns?: RegExp[];
  signupPathPatterns?: RegExp[];
  loginRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  signupRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  apiRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  spamScoreThreshold?: number;
  autoBanOnSpam?: boolean;
}

export interface BanDecisionContext {
  ip?: string;
  accountId?: string;
  apiKey?: string;
  path: string;
  method: string;
  userAgent?: string;
  now?: number;
}

export interface BanEvaluation {
  allowed: boolean;
  banned?: BanRecord;
  rateLimit?: RateLimitResult;
  actions: string[];
}

const DEFAULT_LOGIN_PATHS = [/\/(login|signin|sign-in|auth\/login)(\/|$)/i];
const DEFAULT_SIGNUP_PATHS = [/\/(signup|sign-up|register|auth\/register)(\/|$)/i];

export class BanManager {
  readonly opts: Required<Pick<BanManagerOptions, 'prefix' | 'ipAccountBinding' | 'spamScoreThreshold' | 'autoBanOnSpam'>> & BanManagerOptions;
  constructor(options: BanManagerOptions) {
    this.opts = {
      prefix: options.prefix ?? 'zelai:ban:',
      ipAccountBinding: options.ipAccountBinding ?? true,
      spamScoreThreshold: options.spamScoreThreshold ?? 5,
      autoBanOnSpam: options.autoBanOnSpam ?? true,
      loginRateLimit: options.loginRateLimit ?? { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
      signupRateLimit: options.signupRateLimit ?? { limit: 5, windowSeconds: 600, banAfter: 10, banSeconds: 86400 },
      apiRateLimit: options.apiRateLimit ?? { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
      ...options,
    };
  }

  async check(ctx: BanDecisionContext): Promise<BanEvaluation> {
    const now = ctx.now ?? Date.now();
    const actions: string[] = [];
    for (const [type, subject] of subjects(ctx)) {
      const rec = await this.getBan(type, subject, now);
      if (rec) return { allowed: false, banned: rec, actions: [...actions, `banned:${type}`] };
    }

    const rl = await this.applyRateLimits(ctx, now, actions);
    if (!rl.allowed) {
      const rec = await this.getBan('ip', ctx.ip ?? 'unknown', now) || rl.banned;
      return { allowed: false, banned: rec, rateLimit: rl.rateLimit, actions };
    }

    if (this.opts.ipAccountBinding && ctx.ip && ctx.accountId && this.isAuthPath(ctx.path)) {
      const bind = await this.enforceIpAccountBinding(ctx.ip, ctx.accountId, now, ctx);
      actions.push(...bind.actions);
      if (!bind.allowed) return { allowed: false, banned: bind.banned, actions };
    }

    return { allowed: true, rateLimit: rl.rateLimit, actions };
  }

  async reportSpam(ctx: BanDecisionContext, score = 1, reason: BanReason = 'spam'): Promise<BanRecord | undefined> {
    const key = this.k('spam', ctx.ip ?? ctx.apiKey ?? ctx.accountId ?? 'unknown');
    const raw = await this.opts.store.get(key);
    const current = raw ? Number(raw) || 0 : 0;
    const next = current + score;
    await this.opts.store.put(key, String(next), 3600);
    if (this.opts.autoBanOnSpam && next >= this.opts.spamScoreThreshold) {
      const records: BanRecord[] = [];
      if (ctx.ip) records.push(await this.ban('ip', ctx.ip, reason, 'Auto-banned for spam', { score: next }));
      if (ctx.accountId) records.push(await this.ban('account', ctx.accountId, reason, 'Auto-banned for spam', { score: next }));
      if (ctx.apiKey) records.push(await this.ban('apiKey', ctx.apiKey, reason, 'Auto-banned for spam', { score: next }));
      return records[0];
    }
    return undefined;
  }

  async ban(subjectType: BanSubjectType, subject: string, reason: BanReason, message?: string, meta?: Record<string, unknown>, ttlSeconds?: number): Promise<BanRecord> {
    const rec: BanRecord = { subjectType, subject, reason, message, createdAt: Date.now(), expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined, meta };
    await this.opts.store.put(this.k('ban', subjectType, normalize(subject)), JSON.stringify(rec), ttlSeconds ?? this.opts.banTtlSeconds);
    return rec;
  }

  async unban(subjectType: BanSubjectType, subject: string): Promise<void> {
    await this.opts.store.del?.(this.k('ban', subjectType, normalize(subject)));
  }

  async getBan(subjectType: BanSubjectType, subject: string, now = Date.now()): Promise<BanRecord | undefined> {
    const raw = await this.opts.store.get(this.k('ban', subjectType, normalize(subject)));
    if (!raw) return undefined;
    try {
      const rec = JSON.parse(raw) as BanRecord;
      if (rec.expiresAt && rec.expiresAt <= now) { await this.opts.store.del?.(this.k('ban', subjectType, normalize(subject))); return undefined; }
      return rec;
    } catch { return undefined; }
  }

  async isBanned(subjectType: BanSubjectType, subject: string): Promise<boolean> {
    return !!(await this.getBan(subjectType, subject));
  }

  private async enforceIpAccountBinding(ip: string, accountId: string, now: number, ctx: BanDecisionContext): Promise<BanEvaluation> {
    const ipKey = this.k('ip-account', normalize(ip));
    const accountKey = this.k('account-ip', normalize(accountId));
    const boundAccount = await this.opts.store.get(ipKey);
    const boundIp = await this.opts.store.get(accountKey);
    const actions: string[] = [];

    if (boundAccount && boundAccount !== normalize(accountId)) {
      const rec = await this.ban('ip', ip, 'multi_account_ip', '1 IP hanya boleh untuk 1 akun', { existingAccount: boundAccount, attemptedAccount: normalize(accountId), path: ctx.path });
      await this.ban('account', accountId, 'multi_account_ip', 'Akun terdeteksi dari IP yang sudah terikat ke akun lain', { ip, existingAccount: boundAccount });
      actions.push('ban:ip:multi_account', 'ban:account:multi_account');
      return { allowed: false, banned: rec, actions };
    }
    if (boundIp && boundIp !== normalize(ip)) {
      // Optional strictness: account used from different IP can be suspicious; don't auto-ban account globally, but record. Keep strict by IP policy as requested.
      actions.push('warn:account-ip-mismatch');
    }
    if (!boundAccount) await this.opts.store.put(ipKey, normalize(accountId));
    if (!boundIp) await this.opts.store.put(accountKey, normalize(ip));
    return { allowed: true, actions };
  }

  private async applyRateLimits(ctx: BanDecisionContext, now: number, actions: string[]) {
    const checks: Array<{ name: string; subject: string; cfg?: BanManagerOptions['loginRateLimit']; reason: BanReason }> = [];
    if (ctx.ip && this.isLoginPath(ctx.path)) checks.push({ name: 'login', subject: `ip:${ctx.ip}`, cfg: this.opts.loginRateLimit, reason: 'rate_limit_exceeded' });
    if (ctx.ip && this.isSignupPath(ctx.path)) checks.push({ name: 'signup', subject: `ip:${ctx.ip}`, cfg: this.opts.signupRateLimit, reason: 'rate_limit_exceeded' });
    if (ctx.ip) checks.push({ name: 'api', subject: `ip:${ctx.ip}`, cfg: this.opts.apiRateLimit, reason: 'abuse' });
    let lastRl: RateLimitResult | undefined;
    for (const c of checks) {
      if (!c.cfg) continue;
      const rl = await this.hitRateLimit(c.name, c.subject, c.cfg.limit, c.cfg.windowSeconds, now);
      lastRl = rl;
      if (!rl.allowed) {
        actions.push(`ratelimit:${c.name}`);
        let banned: BanRecord | undefined;
        const totalKey = this.k('rlcount', c.name, normalize(c.subject));
        const count = Number(await this.opts.store.get(totalKey) ?? '0');
        if (c.cfg.banAfter && count >= c.cfg.banAfter) {
          if (ctx.ip) banned = await this.ban('ip', ctx.ip, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          if (ctx.accountId) await this.ban('account', ctx.accountId, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          if (ctx.apiKey) await this.ban('apiKey', ctx.apiKey, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          actions.push(`ban:${c.name}`);
        }
        return { allowed: false as const, rateLimit: rl, banned };
      }
    }
    return { allowed: true as const, rateLimit: lastRl };
  }

  private async hitRateLimit(name: string, subject: string, limit: number, windowSeconds: number, now: number): Promise<RateLimitResult> {
    const bucket = Math.floor(now / (windowSeconds * 1000));
    const key = this.k('rl', name, normalize(subject), String(bucket));
    const countKey = this.k('rlcount', name, normalize(subject));
    const raw = await this.opts.store.get(key);
    const count = (raw ? Number(raw) || 0 : 0) + 1;
    await this.opts.store.put(key, String(count), windowSeconds + 5);
    const total = (Number(await this.opts.store.get(countKey) ?? '0') || 0) + 1;
    await this.opts.store.put(countKey, String(total), windowSeconds * 10);
    const resetAt = (bucket + 1) * windowSeconds * 1000;
    const remaining = Math.max(0, limit - count);
    return { allowed: count <= limit, limit, remaining, resetAt, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
  }

  private isLoginPath(path: string): boolean {
    return (this.opts.loginPathPatterns ?? DEFAULT_LOGIN_PATHS).some(re => re.test(path));
  }
  private isSignupPath(path: string): boolean {
    return (this.opts.signupPathPatterns ?? DEFAULT_SIGNUP_PATHS).some(re => re.test(path));
  }
  private isAuthPath(path: string): boolean {
    const patterns = [...(this.opts.authPathPatterns ?? []), ...(this.opts.loginPathPatterns ?? DEFAULT_LOGIN_PATHS), ...(this.opts.signupPathPatterns ?? DEFAULT_SIGNUP_PATHS)];
    return patterns.some(re => re.test(path));
  }
  private k(...parts: string[]): string { return this.opts.prefix + parts.join(':'); }
}

function subjects(ctx: BanDecisionContext): Array<[BanSubjectType, string]> {
  const out: Array<[BanSubjectType, string]> = [];
  if (ctx.ip) out.push(['ip', ctx.ip]);
  if (ctx.accountId) out.push(['account', ctx.accountId]);
  if (ctx.apiKey) out.push(['apiKey', ctx.apiKey]);
  return out;
}
function normalize(v: string): string { return v.trim().toLowerCase(); }

export function assertNotBanned(evaluation: BanEvaluation): void {
  if (evaluation.allowed) return;
  const rec = evaluation.banned;
  throw new ZelAIError(rec?.message || 'Access banned', {
    status: 403,
    code: `banned_${rec?.subjectType ?? 'access'}`,
    type: 'security_error',
    details: { ban: rec as unknown as Record<string, unknown>, actions: evaluation.actions, rateLimit: evaluation.rateLimit as unknown as Record<string, unknown> },
  });
}
