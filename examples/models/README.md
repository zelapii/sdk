# Models Examples

List and retrieve models from ZelAI. Do not hardcode model IDs in production; discover them via the Models API.

## Files

- `list.mjs` - List available models
- `retrieve.mjs` - Retrieve one model by ID

## Run

```bash
npm run build
node examples/models/list.mjs
ZELAI_MODEL=deepseek-v4.1-flash-free node examples/models/retrieve.mjs
```
