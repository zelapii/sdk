# Account Examples

Examples for `client.account` endpoints. These require a full-access ZelAI API key.

## Files

- `keys.mjs` - Create, list, revoke, and delete API keys
- `credit.mjs` - Read account balance/credit ledger
- `logs.mjs` - Read model usage logs
- `templates.mjs` - Create and list prompt templates

## Run

```bash
export ZELAI_API_KEY=zelai_xxx
npm run build
node examples/account/keys.mjs
node examples/account/credit.mjs
node examples/account/logs.mjs
node examples/account/templates.mjs
```

## Notes

- `account.keys.create()` returns the plaintext `key` once. Store it securely.
- Do not hardcode keys in source code.
