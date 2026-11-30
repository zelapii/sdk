# Guardrails Examples

Use `Guardrails` to detect/block/sanitize risky content before sending it upstream.

## Files

- `prompt-injection.mjs` - Block prompt injection attempts
- `pii-sanitize.mjs` - Sanitize PII from request bodies

## Run

```bash
npm run build
node examples/guardrails/prompt-injection.mjs
node examples/guardrails/pii-sanitize.mjs
```
