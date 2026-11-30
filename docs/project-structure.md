# Project Structure

This repo is the Node/TypeScript SDK package.

```text
.
├── docs/                 # Agent-oriented docs
├── examples/             # Runnable examples by category
├── src/
│   ├── index.ts          # Public exports
│   ├── account.ts        # Subpath re-export for account
│   ├── ban.ts            # Subpath re-export for ban
│   ├── guardrails.ts     # Subpath re-export for guardrails
│   ├── retry.ts          # Subpath re-export for retry
│   ├── worker.ts         # Subpath re-export for worker
│   ├── lib/              # Shared runtime helpers
│   │   ├── errors.ts
│   │   ├── retry.ts
│   │   └── stream.ts
│   ├── models/           # Type definitions
│   │   └── types.ts
│   └── sdk/              # Main SDK implementations
│       ├── account.ts
│       ├── ban.ts
│       ├── client.ts
│       ├── guardrails.ts
│       └── worker.ts
├── package.json
├── tsconfig.*.json
└── README.md
```

## Where to Edit

- New client resource: `src/sdk/client.ts` + types in `src/models/types.ts` + export in `src/index.ts`
- New subpath export: add `src/<name>.ts`, update `package.json#exports`, rebuild
- Guardrails behavior: `src/sdk/guardrails.ts`
- Worker gateway behavior: `src/sdk/worker.ts`
- Ban/rate-limit behavior: `src/sdk/ban.ts`
- Error normalization: `src/lib/errors.ts`
- Streaming SSE: `src/lib/stream.ts`

## Build/Test

```bash
npm run typecheck
npm run build
npm test
```
