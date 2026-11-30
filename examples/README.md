# ZelAI SDK Examples

Runnable examples for `@zelailabs/sdk`. Each subfolder contains focused code samples and a README.

## Prerequisites

- Node.js 18+
- A ZelAI API key for protected endpoints/models (set `ZELAI_API_KEY`)
- Build the repo if running from source:

```bash
npm install
npm run build
```

## Running examples

From the repository root, after building:

```bash
ZELAI_API_KEY=your_key node examples/chat/basic.mjs
```

If you installed the package in another project, replace relative imports with `@zelailabs/sdk`.

## Categories

| Folder | Description |
|---|---|
| [`account/`](./account) | Account keys, credit, logs, prompt templates |
| [`models/`](./models) | List and retrieve models |
| [`chat/`](./chat) | Chat completions |
| [`streaming/`](./streaming) | SSE streaming chat completions |
| [`guardrails/`](./guardrails) | Prompt injection/PII guardrails |
| [`worker/`](./worker) | Cloudflare Worker AI gateway |
| [`ban/`](./ban) | IP/account bans, rate limits, binding |
| [`retry/`](./retry) | Retry helper for transient failures |
