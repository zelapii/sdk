# @zelapii/sdk

SDK resmi ZelAI untuk **Node.js, Cloudflare Workers, dan edge runtime modern**. Paket ini menyediakan:

- Client API ZelAI/OpenAI-compatible (`ZelAI`)
- Error handling terstruktur (`ZelAIError`)
- Safety layer/guardrails (`Guardrails`, `@zelapii/sdk/guardrails`)
- Cloudflare Worker AI gateway/proxy (`createZelAIWorker`, `@zelapii/sdk/worker`)

> Repo: [zelapii/zelapi-sdk](https://github.com/zelapii/zelapi-sdk)  
> Base URL default: `https://zelapi.eu.cc/v1`

## Install

```bash
npm install @zelapii/sdk
```

Node.js 18+ direkomendasikan (built-in `fetch`). Untuk runtime lain, pass `fetch` custom.

## Entry Points

| Import | Kegunaan |
|---|---|
| `@zelapii/sdk` | Semua exports utama |
| `@zelapii/sdk/worker` | Worker/gateway Cloudflare |
| `@zelapii/sdk/guardrails` | Safety layer saja |

## Quickstart (Node/Server)

```ts
import ZelAI, { ZelAIError } from '@zelapii/sdk';

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

try {
  const res = await client.chat.completions.create({
    model: 'deepseek-v4.1-flash-free',
    messages: [{ role: 'user', content: 'Halo ZelAI' }],
  });
  console.log(res.choices[0]?.message?.content);
} catch (e) {
  if (e instanceof ZelAIError) {
    console.error(e.status, e.code, e.type, e.apiKeyUrl, e.retryAfter, e.message, e.details);
  }
}
```

## Cloudflare Worker: `@zelapii/sdk/worker`

`createZelAIWorker()` membuat Worker yang menerima request HTTP dari user, menerapkan guardrails, lalu meneruskan ke ZelAI API.

### Kenapa mode ini?
- API key ZelAI **tidak bocor** ke browser/client.
- Kamu bisa tambah auth, rate-limit, model allowlist, logging, dan guardrails di satu gateway.
- Cocok untuk bikin server AI sendiri di Cloudflare Workers.

### Minimal Worker

```ts
import { createZelAIWorker } from '@zelapii/sdk/worker';

export default createZelAIWorker({
  basePath: '/v1',
});
```

`wrangler.toml` (contoh):

```toml
name = "zelai-worker"
main = "src/index.ts"
compatibility_date = "2026-11-01"

[vars]
ZELAI_BASE_URL = "https://zelapi.eu.cc/v1"
```

Set secret:

```bash
wrangler secret put ZELAI_API_KEY
wrangler secret put WORKER_AUTH_TOKEN
```

### Worker dengan Auth + Guardrails + Allowlist

```ts
import { createZelAIWorker, Guardrails } from '@zelapii/sdk';

export default createZelAIWorker({
  basePath: '/v1',
  guardrails: new Guardrails({
    detectPromptInjection: true,
    detectPII: true,
    piiAction: 'flag',          // flag | block | sanitize
    injectionAction: 'block',
    allowedModels: ['deepseek-v4.1-flash-free', 'gpt-4.1-mini'],
    maxMessages: 32,
    maxContentChars: 8000,
  }),
  authenticate: ({ token, env }) => token === env.WORKER_AUTH_TOKEN,
  allowEndpoints: ['/chat/completions', '/models', '/responses'],
  exposeErrors: false,
});
```

### Request dari Client ke Worker

```ts
const res = await fetch('https://your-worker.example.com/v1/chat/completions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer WORKER_AUTH_TOKEN',
  },
  body: JSON.stringify({
    model: 'deepseek-v4.1-flash-free',
    messages: [{ role: 'user', content: 'Buat ringkasan singkat' }],
  }),
});
const data = await res.json();
```

### Endpoint yang didukung Worker

- `GET /v1/models`
- `GET /v1/models/:id`
- `POST /v1/chat/completions` (support `stream: true` SSE)
- `POST /v1/responses`
- `POST /v1/messages`
- `POST /v1/systemone`
- `POST /v1/images/generations`
- `POST /v1/images/edits`
- `POST /v1/videos/generations`
- `POST /v1/audio/speech`
- `POST /v1/audio/transcriptions`
- `POST /v1/audio/translations`
- `GET /v1/health`

## Guardrails: `@zelapii/sdk/guardrails`

`Guardrails` adalah safety layer sebelum request diteruskan ke model/upstream.

### Built-in protections

- Endpoint allowlist
- Body size limit
- Model allow/block
- Chat limits (jumlah pesan, panjang content, total chars)
- Prompt-injection/jailbreak pattern detection
- PII/secret-like detection (opsional)
- Regex redaction/sanitize custom

### Contoh

```ts
import { Guardrails, ZelAIError } from '@zelapii/sdk';

const guard = new Guardrails({
  detectPromptInjection: true,
  injectionAction: 'block',
  detectPII: true,
  piiAction: 'sanitize',
  redactPatterns: [/sk-[A-Za-z0-9]+/g],
  allowedModels: ['deepseek-v4.1-flash-free'],
});

try {
  const safeBody = await guard.assertSafe({
    endpoint: '/chat/completions',
    body: {
      model: 'deepseek-v4.1-flash-free',
      messages: [{ role: 'user', content: 'Halo' }],
    },
  });
  // kirim safeBody ke upstream
} catch (e) {
  if (e instanceof ZelAIError && e.code === 'guardrail_blocked') {
    console.error(e.details);
  }
}
```

### Custom rule

```ts
const guard = new Guardrails({
  rules: [{
    name: 'block_financial_advice',
    severity: 'high',
    action: 'block',
    check(input) {
      const text = JSON.stringify(input.body ?? '');
      return /investasi pasti untung/i.test(text)
        ? [{ rule: 'block_financial_advice', severity: 'high', action: 'block', message: 'Blocked by policy' }]
        : [];
    },
  }],
});
```

## Error Handling Super Lengkap

Semua error SDK normalisasi ke `ZelAIError` bila memungkinkan.

### Bentuk error

```ts
class ZelAIError extends Error {
  status?: number;
  code?: string;
  type?: string;
  apiKeyUrl?: string;
  retryAfter?: number;
  details?: Record<string, unknown>;
  headers?: Headers;
  body?: unknown;
  cause?: unknown;
}
```

### Kode/status umum

| Kasus | status | code/type |
|---|---:|---|
| API key kurang/invalid | 401/403 | `api_key_required`/auth error, `apiKeyUrl` bisa ada |
| Request tidak valid | 400 | `invalid_request_error` |
| Guardrail block | 400 | `guardrail_blocked` / `safety_error` |
| Endpoint tidak diizinkan | 404 | `endpoint_not_allowed` |
| Rate limit | 429 | hormati `retryAfter` |
| Upstream belum dikonfigurasi | 501 | `*_upstream_not_configured` |
| Timeout/abort | -/408-like | `Request timed out or was aborted` |
| JSON/SSE parse error | - | parse error dengan `cause` |
| Network/fetch error | - | wrapped transport error |

### Pola retry aman

```ts
async function withRetry<T>(fn: () => Promise<T>, max = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < max; i++) {
    try { return await fn(); }
    catch (e) {
      lastErr = e;
      if (e instanceof ZelAIError) {
        if (e.status && e.status >= 400 && e.status < 500 && e.status !== 429) throw e;
        const waitMs = (e.retryAfter ?? Math.min(2 ** i, 8)) * 1000;
        await new Promise(r => setTimeout(r, waitMs));
        continue;
      }
      throw e;
    }
  }
  throw lastErr;
}
```

## API Resources (Client)

- `client.models.list()/retrieve(id)`
- `client.chat.completions.create()` (SSE jika `stream:true`)
- `client.responses.create()`
- `client.messages.create()`
- `client.systemOne.create()`
- `client.images.generate()/edit()`
- `client.videos.generate()`
- `client.audio.speech.create()` => `ArrayBuffer`
- `client.audio.transcriptions.create()`
- `client.audio.translations.create()`

## Development

```bash
npm install
npm run -w @zelapii/sdk typecheck
npm run -w @zelapii/sdk build
npm run -w @zelapii/sdk test
```

## Security Notes

- Jangan expose `ZELAI_API_KEY` ke browser.
- Pakai `WORKER_AUTH_TOKEN` atau `authenticate()` untuk gateway publik.
- Aktifkan guardrails dan model allowlist.
- Log error tanpa menyimpan secret/payload sensitif.

## License

MIT
