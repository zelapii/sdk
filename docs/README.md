# ZelAI SDK Docs for AI Agents

This folder contains **agent-oriented documentation** for the ZelAI TypeScript SDK (`@zelailabs/sdk`).

These docs are written so AI coding agents can quickly understand:

- What the SDK provides
- Which module/file to use
- How to authenticate and call APIs
- Safety rules (keys, model discovery, retries, errors)
- How to use account, guardrails, worker, ban, and retry features

## Files

| File | Purpose |
|---|---|
| [`overview.md`](./overview.md) | High-level SDK map and capabilities |
| [`quickstart.md`](./quickstart.md) | Install and minimal usage patterns |
| [`client-api.md`](./client-api.md) | Main client resources and request options |
| [`account.md`](./account.md) | Account endpoints: keys, credit, logs, templates |
| [`safety-and-security.md`](./safety-and-security.md) | Guardrails, bans, worker gateway, key safety |
| [`errors-and-retries.md`](./errors-and-retries.md) | `ZelAIError`, retry behavior, rate limits |
| [`project-structure.md`](./project-structure.md) | Source layout and where to edit |

## Agent Rules

1. **Do not hardcode model IDs** in production code. Use `client.models.list()` or accept model from config/input.
2. **Never expose `ZELAI_API_KEY` in browser/client code.** Use a server or Cloudflare Worker gateway.
3. **Use `ZelAIError` handling** for API failures; inspect `status`, `code`, `type`, `retryAfter`.
4. **Respect 429/rate limits**. Use backoff and `withRetry` carefully.
5. **Account endpoints require a full-access ZelAI key**.
6. **Guardrails are a safety layer**, not a replacement for backend auth, authorization, and auditing.
7. **`MemoryBanStore` is in-memory only**. For production, implement `BanStore` with KV/Redis/D1/Durable Object.

## Canonical Runtime Facts

- Base URL: `https://zelapi.eu.cc/v1`
- Node package: `@zelailabs/sdk`
- Main exports: `ZelAI`, `ZelAIError`, `Guardrails`, `createZelAIWorker`, `BanManager`, `MemoryBanStore`, `withRetry`
- Subpath exports: `@zelailabs/sdk/account`, `@zelailabs/sdk/worker`, `@zelailabs/sdk/guardrails`, `@zelailabs/sdk/ban`, `@zelailabs/sdk/retry`
