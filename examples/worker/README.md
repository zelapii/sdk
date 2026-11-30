# Worker Examples

Create an AI gateway on Cloudflare Workers using `@zelailabs/sdk/worker`.

## Files

- `cloudflare-worker.mjs` - Minimal Worker gateway with guardrails and security hooks

## Run / Deploy

This is a Cloudflare Worker example. Use Wrangler in a Worker project, or copy into `src/index.ts`/`index.js` as appropriate.

```bash
npm run build
# then configure wrangler.toml and deploy with wrangler
```

## Notes

- Keep `ZELAI_API_KEY` in Worker secrets, never in client code.
- `MemoryBanStore` is for development; use KV/D1/Redis/Durable Object in production.
- `identifyAccount` should resolve from a verified session/JWT on the server side.
