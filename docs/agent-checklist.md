# Agent Checklist

Use this checklist when modifying or using `@zelailabs/sdk`.

## Before Coding

- [ ] Identify target module: client, account, guardrails, worker, ban, retry.
- [ ] Read relevant file in `src/sdk/` or `src/lib/`.
- [ ] Confirm whether change affects public exports (`src/index.ts`, `package.json` exports).
- [ ] Do not hardcode ZelAI model IDs unless explicitly requested for an example.

## When Adding API Features

- [ ] Add types to `src/models/types.ts`.
- [ ] Implement resource in `src/sdk/client.ts` or dedicated `src/sdk/*.ts`.
- [ ] Export types/values in `src/index.ts`.
- [ ] Add subpath export if needed (`package.json` + `src/<name>.ts`).
- [ ] Add/update example in `examples/<category>/`.
- [ ] Add/update docs in `docs/` and `README.md`.

## Security Checks

- [ ] No API keys/secrets in code, logs, tests, or docs.
- [ ] Browser-facing guidance uses server/worker gateway.
- [ ] PII/sensitive payload logging avoided.
- [ ] Rate-limit/429 handling considered.

## Validation

```bash
npm run typecheck
npm run build
npm test
```

If examples were changed, run the relevant example(s) with built `dist/`.
