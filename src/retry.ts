import { ZelAIError } from './errors.js';

export interface RetryOptions {
  /** Total attempts, minimum 2. Default 2. */
  attempts?: number;
  /** Initial delay before retry in ms. Default 250. */
  delayMs?: number;
  /** Backoff multiplier. Default 2. */
  backoff?: number;
  /** Maximum delay in ms. Default 5000. */
  maxDelayMs?: number;
  /** Add random jitter. Default true. */
  jitter?: boolean;
  /** Abort signal. */
  signal?: AbortSignal;
  /** Decide whether to retry. Default: retry on any error except abort. */
  shouldRetry?: (err: unknown, attempt: number) => boolean | Promise<boolean>;
  /** Called before waiting/retrying. attempt is 1-based failed attempt. */
  onRetry?: (err: unknown, attempt: number, nextDelayMs: number) => void | Promise<void>;
}

export interface RetryResult<T> {
  value: T;
  attempts: number;
}

export async function withRetry<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(2, Math.floor(options.attempts ?? 2));
  const baseDelay = Math.max(0, options.delayMs ?? 250);
  const backoff = options.backoff ?? 2;
  const maxDelayMs = Math.max(0, options.maxDelayMs ?? 5000);
  const jitter = options.jitter ?? true;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    throwIfAborted(options.signal);
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      const isLast = attempt >= attempts;
      if (isLast || isAbortError(err, options.signal)) throw err;
      const ok = options.shouldRetry ? await options.shouldRetry(err, attempt) : defaultShouldRetry(err);
      if (!ok) throw err;
      const delay = computeDelay(baseDelay, backoff, maxDelayMs, jitter, attempt);
      await options.onRetry?.(err, attempt, delay);
      await sleep(delay, options.signal);
    }
  }
  throw lastErr instanceof Error ? lastErr : new ZelAIError('Retry failed', { cause: lastErr });
}

export function createRetry(options: RetryOptions = {}) {
  return <T>(fn: (attempt: number) => Promise<T>, override: RetryOptions = {}) => withRetry(fn, { ...options, ...override });
}

function defaultShouldRetry(err: unknown): boolean {
  if (err instanceof ZelAIError) {
    if (err.status === undefined) return true;
    if (err.status === 408 || err.status === 409 || err.status === 425 || err.status === 429) return true;
    if (err.status >= 500) return true;
    return false;
  }
  return true;
}

function computeDelay(base: number, backoff: number, max: number, jitter: boolean, attempt: number): number {
  const exp = Math.min(max, base * Math.pow(backoff, Math.max(0, attempt - 1)));
  if (!jitter) return Math.round(exp);
  return Math.round(exp * (0.5 + Math.random() * 0.5));
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { cleanup(); resolve(); }, ms);
    const onAbort = () => { cleanup(); reject(signal?.reason instanceof Error ? signal.reason : new ZelAIError('Request timed out or was aborted', { cause: signal?.reason })); };
    const cleanup = () => { clearTimeout(t); signal?.removeEventListener('abort', onAbort); };
    if (signal) {
      if (signal.aborted) { onAbort(); return; }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return err instanceof Error && err.name === 'AbortError';
}

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  throw signal.reason instanceof Error ? signal.reason : new ZelAIError('Request timed out or was aborted', { cause: signal.reason });
}
