# ZelAI SDK Monorepo

[English](README.md) | [Bahasa Indonesia](README.id.md)

Official multi-language SDK monorepo for the **ZelAI OpenAI-compatible API**. This repository contains Node.js/TypeScript, Python, Go, and Deno SDKs with a consistent resource model, typed/structured errors, and streaming support.

> **Base URL:** `https://zelapi.eu.cc/v1`  
> **API style:** OpenAI-compatible endpoints with ZelAI-specific extensions  
> **Model catalog:** Live from `GET /v1/models` — do not hardcode model IDs

## Table of Contents

- [Repository Structure](#repository-structure)
- [Packages](#packages)
- [Architecture](#architecture)
- [Request Flow](#request-flow)
- [Streaming Flow](#streaming-flow)
- [Error Handling Flow](#error-handling-flow)
- [Installation](#installation)
- [Quickstart by Language](#quickstart-by-language)
- [API Coverage](#api-coverage)
- [Error Handling](#error-handling)
- [Configuration](#configuration)
- [Development & Testing](#development--testing)
- [Security & Best Practices](#security--best-practices)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## Repository Structure

```text
.
├── README.md                  # English documentation
├── README.id.md               # Indonesian documentation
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

## Packages

| Package | Path | Registry/Import | Status |
|---|---|---|---|
| Node.js / TypeScript | `packages/node` | `@zelailabs/sdk` | Build + typecheck |
| Python | `packages/python` | `zelai-sdk` | Pytest |
| Go | `packages/go` | `github.com/zelai/zelai-sdk-go` | `go test` |
| Deno | `packages/deno` | local `./mod.ts` / publish target `jsr:@zelailabs/sdk` | Deno tests |

## Architecture

The monorepo keeps language-specific implementations isolated while sharing the same conceptual API surface. Each SDK exposes a client with resource namespaces (`models`, `chat.completions`, `responses`, `messages`, `systemOne`, `images`, `videos`, `audio`).

```mermaid
flowchart TB
    User[Application / User Code] --> Node[Node SDK\n@zelailabs/sdk]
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

## Request Flow

This is the common lifecycle for non-streaming requests across SDKs.

```mermaid
flowchart TD
    A[User calls SDK method] --> B[Build URL, headers, auth, body]
    B --> C[Apply timeout / abort signal / context]
    C --> D[Send HTTP request]
    D --> E{HTTP status OK?}
    E -- No --> F[Read error body safely]
    F --> G[Parse API error envelope if present]
    G --> H[Throw/return ZelAI typed error]
    E -- Yes --> I{Raw/binary response?}
    I -- Yes --> J[Return raw response/bytes/ArrayBuffer]
    I -- No --> K{Content-Type JSON?}
    K -- Yes --> L[Parse JSON safely]
    K -- No --> M[Read text safely]
    L --> N[Return typed/structured data]
    M --> N
    D --> X{Transport/timeout/abort?}
    X -- Yes --> Y[Wrap into ZelAI error with cause]
```

## Streaming Flow

Streaming is used for Server-Sent Events (SSE), primarily chat completions with `stream: true`.

```mermaid
sequenceDiagram
    participant App as User App
    participant SDK as ZelAI SDK
    participant API as ZelAI API

    App->>SDK: chat.completions.create(stream=true)
    SDK->>API: POST /chat/completions (Accept: text/event-stream)
    API-->>SDK: HTTP 200 + SSE stream
    loop For each SSE event
        SDK->>SDK: Buffer lines until blank line
        SDK->>SDK: Extract data: payload
        alt payload == [DONE]
            SDK-->>App: End iteration/close
        else valid JSON
            SDK-->>App: Yield parsed chunk
        else invalid JSON / read error
            SDK-->>App: Raise ZelAI parse/stream error
        end
    end
    SDK->>SDK: Release reader / close response
```

## Error Handling Flow

All SDKs aim to expose predictable errors. API errors preserve status/code/type/retry metadata when available; transport and parsing failures are wrapped.

```mermaid
flowchart TD
    A[Operation starts] --> B{Failure type}
    B -->|HTTP 4xx/5xx| C[ZelAI API Error]
    C --> C1[status]
    C --> C2[code/type/message]
    C --> C3[api_key_url if present]
    C --> C4[retry_after from body/header]
    C --> C5[raw body/details/headers]

    B -->|Timeout/Abort| D[ZelAI Timeout/Abort Error]
    B -->|Network/DNS/TLS| E[ZelAI Transport Error]
    B -->|JSON/SSE parse| F[ZelAI Parse Error]
    B -->|Invalid usage/config| G[ZelAI Client Error]

    C1 --> H[Caller handles: retry, reauth, fix request, log]
    D --> H
    E --> H
    F --> H
    G --> H
```

## Installation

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
// After publishing: import ZelAI from "jsr:@zelailabs/sdk";
```

## Quickstart by Language

### Node.js / TypeScript

```ts
import ZelAI, { ZelAIError } from '@zelailabs/sdk';

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // optional for keyless models
});

try {
  const completion = await client.chat.completions.create({
    model: 'deepseek-v4.1-flash-free',
    messages: [{ role: 'user', content: 'Hello from ZelAI!' }],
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
        messages=[{"role": "user", "content": "Hello from ZelAI!"}],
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
		Messages: []zelai.ChatMessage{{Role: "user", Content: "Hello from ZelAI!"}},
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
    messages: [{ role: "user", content: "Hello from ZelAI!" }],
  });
  console.log(completion.choices[0]?.message?.content);
} catch (err) {
  if (err instanceof ZelAIError) console.error(err.status, err.code, err.retryAfter);
  throw err;
}
```

## API Coverage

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

> Note: Some endpoints may return upstream-not-configured errors (e.g. 501) depending on current ZelAI upstream configuration. SDKs should surface those as normal API errors.

## Error Handling

### Recommended practice

- **Inspect structured fields**: `status`, `code`, `type`, `message`, `retry_after/retryAfter`, `api_key_url/apiKeyUrl`.
- **Retry 429/5xx carefully**: use exponential backoff and respect `Retry-After`.
- **Handle auth errors**: 401/403 may indicate missing/invalid API key; some models are keyless, others require keys.
- **Do not swallow causes**: SDKs wrap transport/parse errors with cause where supported.
- **Log safely**: never log API keys or sensitive payloads.

### Node.js

```ts
import { ZelAIError } from '@zelailabs/sdk';
try { /* ... */ } catch (e) {
  if (e instanceof ZelAIError) {
    console.error(e.status, e.code, e.type, e.apiKeyUrl, e.retryAfter, e.message);
  }
}
```

### Python

```python
from zelai import ZelAIError
try: ...
except ZelAIError as e:
    print(e.status, e.code, e.type, e.api_key_url, e.retry_after, e.message)
```

### Go

```go
var apiErr *zelai.APIError
if errors.As(err, &apiErr) {
    fmt.Println(apiErr.StatusCode, apiErr.Code, apiErr.Type, apiErr.APIKeyURL, apiErr.RetryAfter)
}
```

### Deno

```ts
import { ZelAIError } from "./mod.ts";
if (err instanceof ZelAIError) console.error(err.status, err.code, err.apiKeyUrl, err.retryAfter);
```

## Configuration

| Option | Node | Python | Go | Deno | Notes |
|---|---|---|---|---|---|
| API key | `apiKey` | `api_key` | `Config.APIKey` | `apiKey` | Env: `ZELAI_API_KEY` |
| Base URL | `baseURL` | `base_url` | `Config.BaseURL` | `baseURL` | Default `https://zelapi.eu.cc/v1` |
| Timeout | `timeoutMs` | `timeout` | HTTP client/context | `timeoutMs` | Per-client or per-request |
| Custom headers | `defaultHeaders` | `default_headers` | `DefaultHeader` | `defaultHeaders` | Merged with request headers |
| Custom HTTP client/fetch | `fetch` | `http_client` | `HTTPClient` | `fetch` | Useful for tests/proxies |

## Development & Testing

### Prerequisites

- Node.js 18+ and npm
- Python 3.10+ (or project-compatible) with `pytest`, `httpx`
- Go 1.21+
- Deno 1.x/2.x (for Deno package tests)

### Commands

```bash
# from repo root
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

## Security & Best Practices

- **Never commit secrets**: use `ZELAI_API_KEY` env var.
- **Use least privilege**: only expose keys in trusted server environments.
- **Validate model availability**: query `/v1/models` before selecting a model.
- **Handle rate limits**: respect `Retry-After`.
- **Set timeouts**: avoid hanging requests in production.
- **Sanitize logs**: redact auth headers and user-sensitive content.

## Troubleshooting

| Symptom | Likely cause | Action |
|---|---|---|
| `401 api_key_required` | Model requires key or missing/invalid key | Set `ZELAI_API_KEY`; check `api_key_url` |
| `429 rate_limited` | Too many requests | Backoff and respect `Retry-After` |
| `501 *_upstream_not_configured` | Upstream not configured for endpoint/model | Check model/endpoint availability in live docs/catalog |
| Timeout/abort error | Slow network/upstream or small timeout | Increase timeout, retry idempotent request |
| JSON/SSE parse error | Unexpected response format or interrupted stream | Inspect raw body/cause, retry, report with request id if available |

## License

MIT. See package-specific LICENSE files where present.
