# @zelapii/sdk

SDK ZelAI untuk Node.js, Cloudflare Workers, dan edge runtime. Fokus: client API, guardrails, dan **security gateway anti-spam/ban**.

## Fitur utama

- `ZelAI` client OpenAI-compatible
- `ZelAIError` error handling terstruktur
- `Guardrails` safety layer
- `createZelAIWorker()` proxy/gateway Cloudflare Worker
- `BanManager` + `MemoryBanStore` untuk ban IP/account/apiKey, rate limit login/signup, dan binding 1 IP = 1 akun

## Install

```bash
npm install @zelapii/sdk
```

## Entry points

```ts
import ZelAI, { createZelAIWorker, Guardrails, BanManager, MemoryBanStore } from '@zelapii/sdk';
import { createZelAIWorker } from '@zelapii/sdk/worker';
import { Guardrails } from '@zelapii/sdk/guardrails';
import { BanManager } from '@zelapii/sdk/ban';
```

## Cloudflare Worker Gateway (Anti-spam/Ban)

```ts
import { createZelAIWorker, Guardrails, MemoryBanStore } from '@zelapii/sdk';

const store = new MemoryBanStore(); // dev only. Production: pakai KV/Durable Object/Redis adapter.

export default createZelAIWorker({
  basePath: '/v1',
  guardrails: new Guardrails({ detectPromptInjection: true, injectionAction: 'block' }),
  security: {
    banStore: store,
    ipAccountBinding: true, // 1 IP = 1 akun pada path login/signup/auth
    loginRateLimit: { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
    signupRateLimit: { limit: 5, windowSeconds: 600, banAfter: 10, banSeconds: 86400 },
    apiRateLimit: { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
    autoBanOnGuardrail: true,
  },
  hooks: {
    identifyAccount: async ({ request, body }) => {
      // wajib untuk binding 1 IP = 1 akun. Ambil dari session/token yang sudah diverifikasi.
      return request.headers.get('x-user-id') ?? (body as any)?.userId;
    },
    identifyApiKey: ({ token }) => token, // opsional; default hash token
  },
});
```

### Policy yang diterapkan

- **IP binding**: saat path login/signup/auth, IP yang sudah terikat ke akun A lalu mencoba akun B => IP dan akun B diban (`multi_account_ip`).
- **Rate limit login/signup**: limit per IP; lewat ambang `banAfter` => auto-ban IP (+ account/apiKey jika teridentifikasi).
- **Rate limit API**: limit per IP untuk semua endpoint.
- **Guardrail abuse**: prompt injection/high-severity guardrail bisa menaikkan spam score dan auto-ban.
- **Ban subjects**: `ip`, `account`, `apiKey`.

### Ban store production

Implement `BanStore`:

```ts
import type { BanStore } from '@zelapii/sdk/ban';

class KVBanStore implements BanStore {
  constructor(private kv: KVNamespace) {}
  async get(key: string) { return await this.kv.get(key); }
  async put(key: string, value: string, ttlSeconds?: number) {
    await this.kv.put(key, value, ttlSeconds ? { expirationTtl: ttlSeconds } : undefined);
  }
  async del(key: string) { await this.kv.delete(key); }
}
```

## Retry: `@zelapii/sdk/retry`

```ts
import { withRetry } from '@zelapii/sdk/retry';

const data = await withRetry(() => client.models.list(), {
  attempts: 2, // minimal 2, default 2
  delayMs: 250,
});

try {
  await withRetry(() => client.chat.completions.create(params), { attempts: 3 });
} catch (e) {
  // setelah semua percobaan gagal, error terakhir dilempar; handle di sini.
}
```

## Error handling

`ZelAIError` fields: `status, code, type, message, apiKeyUrl, retryAfter, details, headers, body, cause`.

Security response contoh:

```json
{
  "error": {
    "message": "1 IP hanya boleh untuk 1 akun",
    "type": "security_error",
    "code": "banned_ip",
    "details": { "ban": { "subjectType": "ip", "reason": "multi_account_ip" } }
  }
}
```

## Catatan penting

- Jangan percaya `x-user-id` dari client di production; resolve dari session/JWT server-side.
- `MemoryBanStore` tidak persisten dan tidak shared antar instance Worker; gunakan KV/D1/Redis/Durable Object.
- Gunakan HTTPS, secret via `wrangler secret`, dan log audit tanpa menyimpan secret mentah.
