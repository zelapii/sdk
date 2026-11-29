# ZelAI SDK Monorepo

[English](README.md) | [Bahasa Indonesia](README.id.md)

Monorepo SDK multi-bahasa resmi untuk **ZelAI OpenAI-compatible API**. Repository ini berisi SDK Node.js/TypeScript, Python, Go, dan Deno dengan model resource yang konsisten, error handling terstruktur, dan dukungan streaming.

> **Base URL:** `https://zelapi.eu.cc/v1`  
> **Gaya API:** Endpoint kompatibel OpenAI dengan ekstensi ZelAI  
> **Katalog model:** Live dari `GET /v1/models` — jangan hardcode ID model

## Daftar Isi

- [Struktur Repository](#struktur-repository)
- [Paket](#paket)
- [Arsitektur](#arsitektur)
- [Alur Request](#alur-request)
- [Alur Streaming](#alur-streaming)
- [Alur Error Handling](#alur-error-handling)
- [Instalasi](#instalasi)
- [Quickstart per Bahasa](#quickstart-per-bahasa)
- [Cakupan API](#cakupan-api)
- [Error Handling](#error-handling)
- [Konfigurasi](#konfigurasi)
- [Development & Testing](#development--testing)
- [Keamanan & Best Practice](#keamanan--best-practice)
- [Troubleshooting](#troubleshooting)
- [Lisensi](#lisensi)

## Struktur Repository

```text
.
├── README.md                  # Dokumentasi English
├── README.id.md               # Dokumentasi Bahasa Indonesia
├── package.json               # npm workspace root
├── package-lock.json
└── packages/
    ├── node/                  # @zelailabs/sdk (TypeScript/Node.js)
    │   ├── src/
    │   ├── scripts/
    │   ├── package.json
    │   └── tsconfig*.json
    ├── python/                # zelai-sdk (Python)
    │   ├── src/zelai/
    │   ├── tests/
    │   └── pyproject.toml
    ├── go/                    # github.com/zelai/zelai-sdk-go
    │   ├── go.mod
    │   └── zelai/
    └── deno/                  # Deno/TypeScript SDK
        ├── deno.json
        ├── mod.ts
        └── src/
```

## Paket

| Paket | Path | Registry/Import | Status |
|---|---|---|---|
| Node.js / TypeScript | `packages/node` | `@zelailabs/sdk` | Build + typecheck |
| Python | `packages/python` | `zelai-sdk` | Pytest |
| Go | `packages/go` | `github.com/zelai/zelai-sdk-go` | `go test` |
| Deno | `packages/deno` | lokal `./mod.ts` / target publish `jsr:@zelailabs/sdk` | Deno tests |

## Arsitektur

Monorepo ini memisahkan implementasi per bahasa, tetapi menjaga permukaan API tetap konsisten. Setiap SDK punya client dengan namespace resource (`models`, `chat.completions`, `responses`, `messages`, `systemOne`, `images`, `videos`, `audio`).

```mermaid
flowchart TB
    User[Aplikasi / Kode User] --> Node[Node SDK\n@zelailabs/sdk]
    User --> Py[Python SDK\nzelai-sdk]
    User --> Go[Go SDK\nzelai-sdk-go]
    User --> Deno[Deno SDK\nmod.ts]

    Node --> CoreN[Client + Resources + Errors + SSE]
    Py --> CoreP[Client + Resources + Errors + SSE]
    Go --> CoreG[Client + Services + Errors + SSE]
    Deno --> CoreD[Client + Resources + Errors + SSE]

    CoreN --> API[ZelAI API\nhttps://zelapi.eu.cc/v1]
    CoreP --> API
    CoreG --> API
    CoreD --> API

    API --> Models[/models/]
    API --> Chat[/chat/completions/]
    API --> Resp[/responses/]
    API --> Msg[/messages/]
    API --> Sys[/systemone/]
    API --> Img[/images/*/]
    API --> Vid[/videos/generations/]
    API --> Aud[/audio/*/]
```

## Alur Request

Ini lifecycle umum untuk request non-streaming di semua SDK.

```mermaid
flowchart TD
    A[User memanggil method SDK] --> B[Bangun URL, headers, auth, body]
    B --> C[Terapkan timeout / abort signal / context]
    C --> D[Kirim HTTP request]
    D --> E{Status HTTP OK?}
    E -- Tidak --> F[Baca error body dengan aman]
    F --> G[Parse envelope error API jika ada]
    G --> H[Throw/return ZelAI typed error]
    E -- Ya --> I{Response raw/binary?}
    I -- Ya --> J[Return raw response/bytes/ArrayBuffer]
    I -- Tidak --> K{Content-Type JSON?}
    K -- Ya --> L[Parse JSON dengan aman]
    K -- Tidak --> M[Baca text dengan aman]
    L --> N[Return data terstruktur/typed]
    M --> N
    D --> X{Transport/timeout/abort?}
    X -- Ya --> Y[Wrap jadi ZelAI error dengan cause]
```

## Alur Streaming

Streaming dipakai untuk Server-Sent Events (SSE), terutama chat completions dengan `stream: true`.

```mermaid
sequenceDiagram
    participant App as Aplikasi User
    participant SDK as ZelAI SDK
    participant API as ZelAI API

    App->>SDK: chat.completions.create(stream=true)
    SDK->>API: POST /chat/completions (Accept: text/event-stream)
    API-->>SDK: HTTP 200 + SSE stream
    loop Untuk setiap event SSE
        SDK->>SDK: Buffer baris sampai baris kosong
        SDK->>SDK: Ambil payload data:
        alt payload == [DONE]
            SDK-->>App: Selesai iterasi/close
        else JSON valid
            SDK-->>App: Yield chunk ter-parse
        else JSON invalid / read error
            SDK-->>App: Raise ZelAI parse/stream error
        end
    end
    SDK->>SDK: Release reader / close response
```

## Alur Error Handling

Semua SDK ditujukan untuk memberi error yang bisa diprediksi. Error API menyimpan metadata status/code/type/retry jika tersedia; error transport dan parsing dibungkus.

```mermaid
flowchart TD
    A[Operasi dimulai] --> B{Tipe kegagalan}
    B -->|HTTP 4xx/5xx| C[ZelAI API Error]
    C --> C1[status]
    C --> C2[code/type/message]
    C --> C3[api_key_url jika ada]
    C --> C4[retry_after dari body/header]
    C --> C5[raw body/details/headers]

    B -->|Timeout/Abort| D[ZelAI Timeout/Abort Error]
    B -->|Network/DNS/TLS| E[ZelAI Transport Error]
    B -->|JSON/SSE parse| F[ZelAI Parse Error]
    B -->|Invalid usage/config| G[ZelAI Client Error]

    C1 --> H[Caller: retry, reauth, perbaiki request, log]
    D --> H
    E --> H
    F --> H
    G --> H
```

## Instalasi

### Node.js

```bash
npm install @zelailabs/sdk
```

### Python

```bash
pip install zelai-sdk
```

### Go

```bash
go get github.com/zelai/zelai-sdk-go/zelai
```

### Deno

```ts
import ZelAI from "./packages/deno/mod.ts";
// Setelah publish: import ZelAI from "jsr:@zelailabs/sdk";
```

## Quickstart per Bahasa

### Node.js / TypeScript

```ts
import ZelAI, { ZelAIError } from '@zelailabs/sdk';

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // opsional untuk model keyless
});

try {
  const completion = await client.chat.completions.create({
    model: 'deepseek-v4.1-flash-free',
    messages: [{ role: 'user', content: 'Halo dari ZelAI!' }],
  });
  console.log(completion.choices[0]?.message?.content);
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error({ status: err.status, code: err.code, retryAfter: err.retryAfter, message: err.message });
  }
  throw err;
}
```

### Python

```python
import os
from zelai import ZelAI, ZelAIError

client = ZelAI(api_key=os.getenv("ZELAI_API_KEY"))

try:
    resp = client.chat.completions.create(
        model="deepseek-v4.1-flash-free",
        messages=[{"role": "user", "content": "Halo dari ZelAI!"}],
    )
    print(resp["choices"][0]["message"]["content"])
except ZelAIError as e:
    print(e.status, e.code, e.retry_after, e.message)
    raise
```

### Go

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"os"

	"github.com/zelai/zelai-sdk-go/zelai"
)

func main() {
	client := zelai.NewClient(zelai.Config{APIKey: os.Getenv("ZELAI_API_KEY")})
	resp, err := client.Chat.CreateCompletion(context.Background(), zelai.ChatCompletionRequest{
		Model: "deepseek-v4.1-flash-free",
		Messages: []zelai.ChatMessage{{Role: "user", Content: "Halo dari ZelAI!"}},
	})
	if err != nil {
		var apiErr *zelai.APIError
		if errors.As(err, &apiErr) {
			fmt.Println(apiErr.StatusCode, apiErr.Code, apiErr.RetryAfter)
		}
		panic(err)
	}
	fmt.Println(resp.Choices[0].Message.ContentString())
}
```

### Deno

```ts
import ZelAI, { ZelAIError } from "./packages/deno/mod.ts";

const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
try {
  const completion = await client.chat.completions.create({
    model: "deepseek-v4.1-flash-free",
    messages: [{ role: "user", content: "Halo dari ZelAI!" }],
  });
  console.log(completion.choices[0]?.message?.content);
} catch (err) {
  if (err instanceof ZelAIError) console.error(err.status, err.code, err.retryAfter);
  throw err;
}
```

## Cakupan API

| Resource | Node | Python | Go | Deno | Endpoint |
|---|---:|---:|---:|---:|---|
| Models | ✅ | ✅ | ✅ | ✅ | `/models`, `/models/{id}` |
| Chat Completions | ✅ | ✅ | ✅ | ✅ | `/chat/completions` |
| Chat Streaming (SSE) | ✅ | ✅ | ✅ | ✅ | `/chat/completions` |
| Responses | ✅ | ✅ | ✅ | ✅ | `/responses` |
| Messages | ✅ | ✅ | ✅ | ✅ | `/messages` |
| System One | ✅ | ✅ | ✅ | ✅ | `/systemone` |
| Images Generate/Edit | ✅ | ✅ | ✅ | ✅ | `/images/generations`, `/images/edits` |
| Videos Generate | ✅ | ✅ | ✅ | ✅ | `/videos/generations` |
| Audio Speech | ✅ | ✅ | ✅ | ✅ | `/audio/speech` |
| Audio Transcriptions | ✅ | ✅ | ✅ | ✅ | `/audio/transcriptions` |
| Audio Translations | ✅ | ✅ | ✅ | ✅ | `/audio/translations` |

> Catatan: Beberapa endpoint bisa mengembalikan error upstream-not-configured (mis. 501) tergantung konfigurasi upstream ZelAI saat ini. SDK akan menampilkan itu sebagai API error normal.

## Error Handling

### Praktik yang disarankan

- **Periksa field terstruktur**: `status`, `code`, `type`, `message`, `retry_after/retryAfter`, `api_key_url/apiKeyUrl`.
- **Retry 429/5xx dengan hati-hati**: gunakan exponential backoff dan hormati `Retry-After`.
- **Tangani auth error**: 401/403 bisa berarti API key kosong/invalid; beberapa model keyless, beberapa butuh key.
- **Jangan buang cause**: SDK membungkus error transport/parse dengan cause bila didukung.
- **Log dengan aman**: jangan log API key atau payload sensitif.

## Konfigurasi

| Opsi | Node | Python | Go | Deno | Catatan |
|---|---|---|---|---|---|
| API key | `apiKey` | `api_key` | `Config.APIKey` | `apiKey` | Env: `ZELAI_API_KEY` |
| Base URL | `baseURL` | `base_url` | `Config.BaseURL` | `baseURL` | Default `https://zelapi.eu.cc/v1` |
| Timeout | `timeoutMs` | `timeout` | HTTP client/context | `timeoutMs` | Per-client atau per-request |
| Custom headers | `defaultHeaders` | `default_headers` | `DefaultHeader` | `defaultHeaders` | Digabung dengan request headers |
| Custom HTTP client/fetch | `fetch` | `http_client` | `HTTPClient` | `fetch` | Berguna untuk test/proxy |

## Development & Testing

### Prasyarat

- Node.js 18+ dan npm
- Python 3.10+ (atau kompatibel project) dengan `pytest`, `httpx`
- Go 1.21+
- Deno 1.x/2.x (untuk test paket Deno)

### Perintah

```bash
# dari root repo
npm install
npm run typecheck
npm run build

# Python tests
PYTHONPATH=packages/python/src python3 -m pytest -q packages/python/tests

# Go tests
cd packages/go && GOPATH=/tmp/go GOCACHE=/tmp/go-build go test ./...

# Deno tests
cd packages/deno && deno test --allow-net
```

## Keamanan & Best Practice

- **Jangan commit secret**: gunakan env `ZELAI_API_KEY`.
- **Gunakan least privilege**: expose key hanya di environment server tepercaya.
- **Validasi ketersediaan model**: query `/v1/models` sebelum memilih model.
- **Handle rate limit**: hormati `Retry-After`.
- **Set timeout**: hindari request menggantung di production.
- **Sanitasi log**: redact auth header dan konten sensitif user.

## Troubleshooting

| Gejala | Kemungkinan penyebab | Tindakan |
|---|---|---|
| `401 api_key_required` | Model butuh key atau key kosong/invalid | Set `ZELAI_API_KEY`; cek `api_key_url` |
| `429 rate_limited` | Terlalu banyak request | Backoff dan hormati `Retry-After` |
| `501 *_upstream_not_configured` | Upstream belum dikonfigurasi untuk endpoint/model | Cek ketersediaan model/endpoint di docs/katalog live |
| Timeout/abort error | Jaringan/upstream lambat atau timeout kecil | Naikkan timeout, retry request idempoten |
| JSON/SSE parse error | Format response tak terduga atau stream terputus | Periksa raw body/cause, retry, laporkan dengan request id jika ada |

## Lisensi

MIT. Lihat file LICENSE di paket terkait jika ada.
