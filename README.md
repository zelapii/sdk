# ZelAI SDK

[English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

Official SDKs for [ZelAI](https://zelapi.eu.cc) — an OpenAI-compatible API platform.

| Package | Repo | Install | Registry |
|---|---|---|---|
| **Node.js / Workers** | [zelapii/zelapi-sdk](https://github.com/zelapii/zelapi-sdk) | `npm i @zelapii/sdk` | [npm](https://www.npmjs.com/package/@zelapii/sdk) |
| **Go** | [zelapii/sdk-go](https://github.com/zelapii/sdk-go) | `go get github.com/zelapii/sdk-go@v0.1.1` | [pkg.go.dev](https://pkg.go.dev/github.com/zelapii/sdk-go) |
| **Deno** | [zelapii/sdk-deno](https://github.com/zelapii/sdk-deno) | `import ... from "jsr:@zelapi/sdk"` | [JSR](https://jsr.io/@zelapi/sdk) |

> **Base URL:** `https://zelapi.eu.cc/v1`  
> **Auth:** `ZELAI_API_KEY` (optional for keyless models; check model catalog)  
> **Models:** Live from `GET /v1/models` — do not hardcode model IDs.

### Node.js / Cloudflare Workers (`@zelapii/sdk`)

Full-featured SDK with client, streaming, guardrails, ban/rate-limit security, retry helper, and a Cloudflare Worker AI gateway.

```bash
npm install @zelapii/sdk
```

```ts
import ZelAI from '@zelapii/sdk';

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });
const res = await client.chat.completions.create({
  model: 'deepseek-v4.1-flash-free',
  messages: [{ role: 'user', content: 'Hello from ZelAI' }],
});
console.log(res.choices[0]?.message?.content);
```

**Subpath exports:** `@zelapii/sdk/worker`, `@zelapii/sdk/guardrails`, `@zelapii/sdk/ban`, `@zelapii/sdk/retry`

See [packages/node/README.md](packages/node/README.md) for full docs.

### Go (`github.com/zelapii/sdk-go`)

Idiomatic Go client with context support, typed requests, streaming SSE, and structured API errors.

```bash
go get github.com/zelapii/sdk-go@v0.1.1
```

```go
import zelai "github.com/zelapii/sdk-go"

client := zelai.NewClient(zelai.Config{APIKey: os.Getenv("ZELAI_API_KEY")})
resp, err := client.Chat.CreateCompletion(ctx, zelai.ChatCompletionRequest{
    Model: "deepseek-v4.1-flash-free",
    Messages: []zelai.ChatMessage{{Role: "user", Content: "Hello from ZelAI"}},
})
```

See [zelapii/sdk-go README](https://github.com/zelapii/sdk-go#readme).

### Deno (`jsr:@zelapi/sdk`)

Typed Deno/TypeScript SDK with JSR publishing, streaming, and JSDoc-documented public API.

```ts
import ZelAI from "jsr:@zelapi/sdk";

const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
const res = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hello from ZelAI" }],
});
```

See [zelapii/sdk-deno README](https://github.com/zelapii/sdk-deno#readme).

### Shared API Coverage

| Resource | Endpoint | Node | Go | Deno |
|---|---|:---:|:---:|:---:|
| Models | `/models`, `/models/{id}` | ✅ | ✅ | ✅ |
| Chat Completions | `/chat/completions` | ✅ | ✅ | ✅ |
| Chat Streaming (SSE) | `/chat/completions` `stream:true` | ✅ | ✅ | ✅ |
| Responses | `/responses` | ✅ | ✅ | ✅ |
| Messages | `/messages` | ✅ | ✅ | ✅ |
| System One | `/systemone` | ✅ | ✅ | ✅ |
| Images | `/images/generations`, `/images/edits` | ✅ | ✅ | ✅ |
| Videos | `/videos/generations` | ✅ | ✅ | ✅ |
| Audio | `/audio/speech`, `/transcriptions`, `/translations` | ✅ | ✅ | ✅ |

### Error Handling (all SDKs)

- Inspect `status`, `code`, `type`, `message`, `retryAfter/retry_after`, `apiKeyUrl/api_key_url`.
- **401/403**: missing/invalid key or model requires key.
- **429**: respect `Retry-After`; use exponential backoff.
- **501**: upstream endpoint not configured.
- Never log API keys or sensitive payloads.

### Development (this repo)

```bash
npm install
npm run typecheck
npm run build
npm test
```

---

## Bahasa Indonesia

SDK resmi untuk [ZelAI](https://zelapi.eu.cc) — platform API kompatibel OpenAI.

| Paket | Repo | Install | Registry |
|---|---|---|---|
| **Node.js / Workers** | [zelapii/zelapi-sdk](https://github.com/zelapii/zelapi-sdk) | `npm i @zelapii/sdk` | [npm](https://www.npmjs.com/package/@zelapii/sdk) |
| **Go** | [zelapii/sdk-go](https://github.com/zelapii/sdk-go) | `go get github.com/zelapii/sdk-go@v0.1.1` | [pkg.go.dev](https://pkg.go.dev/github.com/zelapii/sdk-go) |
| **Deno** | [zelapii/sdk-deno](https://github.com/zelapii/sdk-deno) | `import ... from "jsr:@zelapi/sdk"` | [JSR](https://jsr.io/@zelapi/sdk) |

> **Base URL:** `https://zelapi.eu.cc/v1`  
> **Auth:** `ZELAI_API_KEY` (opsional untuk model keyless; cek katalog model)  
> **Model:** Live dari `GET /v1/models` — jangan hardcode ID model.

### Ringkasan Paket

- **Node.js (`@zelapii/sdk`)**: client, SSE streaming, guardrails, ban/rate-limit/1-IP-1-akun, retry, Cloudflare Worker AI gateway. Lihat [packages/node/README.md](packages/node/README.md).
- **Go (`github.com/zelapii/sdk-go`)**: client idiomatik Go, context, typed request, SSE streaming, `APIError`. Lihat [README Go](https://github.com/zelapii/sdk-go#readme).
- **Deno (`jsr:@zelapi/sdk`)**: SDK TypeScript untuk Deno/JSR, streaming, JSDoc lengkap. Lihat [README Deno](https://github.com/zelapii/sdk-deno#readme).

### Penanganan Error

- Cek `status`, `code`, `type`, `message`, `retryAfter`, `apiKeyUrl`.
- **401/403**: API key kosong/invalid atau model butuh key.
- **429**: hormati `Retry-After`, pakai backoff.
- **501**: upstream endpoint belum dikonfigurasi.
- Jangan log secret/payload sensitif.

## License

MIT
