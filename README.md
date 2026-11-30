<p align="center">
  <img src="https://raw.githubusercontent.com/zelapii/sdk/main/assets/zelapi-sdk-dark.png" alt="ZelAI SDK" width="100%" />
</p>

# ZelAI TypeScript SDK

The official TypeScript SDK for [ZelAI](https://zelapi.eu.cc) — an OpenAI-compatible API with support for Node.js, Cloudflare Workers, guardrails, and security gateway features.

- **Repo**: https://github.com/zelapii/zelapi-sdk
- **Package**: [`@zelailabs/sdk`](https://www.npmjs.com/package/@zelailabs/sdk)
- **Base URL**: `https://zelapi.eu.cc/v1`

## SDK Installation

```bash
# npm
npm add @zelailabs/sdk

# pnpm
pnpm add @zelailabs/sdk

# bun
bun add @zelailabs/sdk

# yarn
yarn add @zelailabs/sdk
```

> [!NOTE]
> Published as ESM with CJS compatibility. Node.js 18+ recommended (built-in `fetch`).

## Requirements

- Node.js 18+ (or any runtime with `fetch`)
- Cloudflare Workers supported via `@zelailabs/sdk/worker`

## SDK Usage

```ts
import ZelAI from "@zelailabs/sdk";

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // optional for keyless models
});

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hello, how are you?" }],
});

console.log(completion.choices[0]?.message?.content);
```

## Streaming

```ts
import ZelAI from "@zelailabs/sdk";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Write a short poem" }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}
```

## Configuration

```ts
import { ZelAI } from "@zelailabs/sdk";

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // default: ZELAI_API_KEY env
  baseURL: "https://zelapi.eu.cc/v1", // default
  timeoutMs: 60_000,                  // default
  defaultHeaders: { "X-App": "my-app" },
  fetch: globalThis.fetch,            // custom fetch if needed
});
```

| Option | Type | Default | Description |
|---|---|---|---|
| `apiKey` | `string` | `ZELAI_API_KEY` env | Bearer API key |
| `baseURL` | `string` | `https://zelapi.eu.cc/v1` | API base URL |
| `timeoutMs` | `number` | `60000` | Request timeout |
| `defaultHeaders` | `Record<string,string>` | `{}` | Default headers |
| `fetch` | `typeof fetch` | `globalThis.fetch` | Custom fetch |

## Available Resources

### Account

Account endpoints use a full-access ZelAI key (`Authorization: Bearer ...`).

```ts
// API keys
const created = await client.account.keys.create({
  name: "CI key",
  permission: "full",
  expiresAt: "2027-01-01",
});
console.log(created.key); // returned once

const keys = await client.account.keys.list();
await client.account.keys.revoke("key_id");
await client.account.keys.delete("key_id");

// Balance / logs
const credit = await client.account.credit({ limit: 20 });
const logs = await client.account.logs({ days: 30, limit: 50, status: "all" });

// Prompt templates
await client.account.templates.create({
  name: "Support reply",
  instructions: "You are a helpful support agent.",
  template: "Answer this customer: {{message}}",
});
const templates = await client.account.templates.list();
```

### Models

```ts
const models = await client.models.list();
const model = await client.models.retrieve("deepseek-v4.1-flash-free");
```

### Chat Completions

```ts
await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hi" }],
});
```

### Responses / Messages / System One

```ts
await client.responses.create({ model: "...", input: "..." });
await client.messages.create({ model: "...", messages: [{ role: "user", content: "..." }] });
await client.systemOne.create({
  model: "typesafe/jev-1.13",
  state: "User cannot checkout",
  questions: {
    is_bug: { type: "noul", instructions: "Is this a software defect?", criteria: { true: "Bug", false: "Not bug" } },
  },
});
```

### Images / Video / Audio

```ts
await client.images.generate({ model: "z-image-turbo", prompt: "A calm lake", size: "1024x1024" });
await client.images.edit({ model: "...", image: "data:image/png;base64,...", prompt: "Add red hat" });
await client.videos.generate({ model: "...", prompt: "A paper boat", duration: 5 });

const audio = await client.audio.speech.create({ model: "kokoro-82m", input: "Hi", voice: "alloy" });
await client.audio.transcriptions.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
await client.audio.translations.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
```

## Request Options

Every method accepts request options:

```ts
await client.chat.completions.create(
  { model: "deepseek-v4.1-flash-free", messages: [{ role: "user", content: "Hi" }] },
  {
    signal: AbortSignal.timeout(10_000),
    headers: { "X-Trace-Id": "abc" },
    timeoutMs: 10_000,
  },
);
```

## Error Handling

All API/transport/parse errors are normalized to `ZelAIError` where possible.

```ts
import { ZelAI, ZelAIError } from "@zelailabs/sdk";

try {
  await client.chat.completions.create({ model: "...", messages: [{ role: "user", content: "Hi" }] });
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error(err.status, err.code, err.type, err.message);
    console.error(err.apiKeyUrl, err.retryAfter, err.details);
  }
}
```

| Field | Description |
|---|---|
| `status` | HTTP status code |
| `code` | API error code |
| `type` | API error type |
| `message` | Error message |
| `apiKeyUrl` | API key setup URL (when provided) |
| `retryAfter` | Retry delay seconds (429) |
| `details` | Additional API details |
| `headers` / `body` | Raw response metadata/body |
| `cause` | Underlying error |

## Retries

Use `@zelailabs/sdk/retry` (minimum 2 attempts by default):

```ts
import { withRetry } from "@zelailabs/sdk/retry";

const result = await withRetry(() => client.models.list(), {
  attempts: 2,
  delayMs: 250,
});
```

## Cloudflare Worker Gateway

Use `@zelailabs/sdk/worker` to build your own AI gateway on Cloudflare Workers. Client requests go to your Worker; Worker forwards to ZelAI with key protection.

```ts
import { createZelAIWorker, Guardrails, MemoryBanStore } from "@zelailabs/sdk";

export default createZelAIWorker({
  basePath: "/v1",
  guardrails: new Guardrails({ detectPromptInjection: true, injectionAction: "block" }),
  security: {
    banStore: new MemoryBanStore(), // production: KV/D1/Redis/Durable Object
    ipAccountBinding: true,          // 1 IP = 1 account on login/signup/auth paths
    loginRateLimit: { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
    signupRateLimit: { limit: 5, windowSeconds: 600, banAfter: 10, banSeconds: 86400 },
    apiRateLimit: { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
  },
  hooks: {
    // IMPORTANT: resolve from verified session/JWT server-side in production
    identifyAccount: ({ request }) => request.headers.get("x-user-id") ?? undefined,
  },
});
```

## Guardrails

Use `@zelailabs/sdk/guardrails` as a safety layer:

```ts
import { Guardrails } from "@zelailabs/sdk/guardrails";

const guard = new Guardrails({
  detectPromptInjection: true,
  detectPII: true,
  piiAction: "flag", // block | sanitize | flag
  allowedModels: ["deepseek-v4.1-flash-free"],
});

const safeBody = await guard.assertSafe({ endpoint: "/chat/completions", body: requestBody });
```

## Ban / Security

Use `@zelailabs/sdk/ban` for IP/account/apiKey bans, rate limits, and IP-account binding.

```ts
import { BanManager, MemoryBanStore } from "@zelailabs/sdk/ban";

const bans = new BanManager({ store: new MemoryBanStore(), ipAccountBinding: true });
const decision = await bans.check({ ip: "1.2.3.4", accountId: "u1", path: "/login", method: "POST" });
if (!decision.allowed) console.log(decision.banned);
```

> [!WARNING]
> `MemoryBanStore` is in-memory only. For production, implement `BanStore` with KV/Redis/D1/Durable Object.

## Subpath Exports

| Export | Purpose |
|---|---|
| `@zelailabs/sdk` | Main client + all exports |
| `@zelailabs/sdk/account` | Account keys/credit/logs/templates helpers |
| `@zelailabs/sdk/worker` | Cloudflare Worker AI gateway |
| `@zelailabs/sdk/guardrails` | Safety/guardrail layer |
| `@zelailabs/sdk/ban` | Ban/rate-limit/binding manager |
| `@zelailabs/sdk/retry` | Retry helper |

## Debugging & Security Notes

- Never expose `ZELAI_API_KEY` in browser code; use a Worker/server gateway.
- Respect `retryAfter` on 429.
- Do not hardcode model IDs; use `client.models.list()`.
- Sanitize logs; do not log secrets or sensitive payloads.

## Examples

See [`examples/`](./examples) for runnable code samples by category: account, models, chat, streaming, guardrails, worker, ban, and retry.

## Development

```bash
npm install
npm run typecheck
npm run build
npm run test
```

## License

Apache-2.0
