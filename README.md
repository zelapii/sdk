# ZelAI SDK Monorepo

Official ZelAI SDKs in one repository.

## Packages

- [`packages/node`](packages/node) - TypeScript/Node.js SDK (`@zelai/sdk`)
- [`packages/python`](packages/python) - Python SDK (`zelai-sdk`)
- [`packages/go`](packages/go) - Go SDK (`github.com/zelai/zelai-sdk-go`)
- [`packages/deno`](packages/deno) - Deno SDK

## Development

```bash
# Node
npm install
npm run build
npm run typecheck

# Python
cd packages/python && python -m pytest -q

# Go
cd packages/go && go test ./...

# Deno
cd packages/deno && deno test --allow-net
```

## Error Handling

All SDKs surface API errors as typed ZelAI errors with status/code/type/retry metadata when available, and wrap transport/parse/abort failures consistently.
