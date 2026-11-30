# Client API

## Client Constructor

```ts
import { ZelAI } from "@zelailabs/sdk";

const client = new ZelAI({
  apiKey?: string,
  baseURL?: string,          // default: https://zelapi.eu.cc/v1
  timeoutMs?: number,        // default: 60000
  fetch?: typeof fetch,
  defaultHeaders?: Record<string, string>,
});
```

## Request Options

Most resource methods accept `RequestOptions`:

```ts
await client.chat.completions.create(params, {
  signal?: AbortSignal,
  headers?: Record<string, string>,
  timeoutMs?: number,
});
```

## Resources

### `client.models`
- `list(options?) -> Promise<ModelList>`
- `retrieve(model, options?) -> Promise<unknown>`

### `client.chat.completions`
- `create(params, options?)`
- If `params.stream === true`, returns `AsyncGenerator<ChatCompletionChunk>`
- Otherwise returns `ChatCompletion`

### `client.responses`
- `create(params, options?) -> Promise<unknown>`

### `client.messages`
- `create(params, options?) -> Promise<unknown>`

### `client.systemOne`
- `create({ model, state, questions }, options?) -> Promise<unknown>`

### `client.images`
- `generate(params, options?) -> Promise<unknown>`
- `edit(params, options?) -> Promise<unknown>`

### `client.videos`
- `generate(params, options?) -> Promise<unknown>`

### `client.audio`
- `speech.create(params, options?) -> Promise<ArrayBuffer>`
- `transcriptions.create(params, options?) -> Promise<unknown>`
- `translations.create(params, options?) -> Promise<unknown>`

### `client.account`
See [`account.md`](./account.md).

## Low-level Access

For advanced cases:

```ts
await client.request("/models", { method: "GET" });
const stream = await client.requestStream("/chat/completions", { body: { ... , stream: true } });
```

Prefer resource methods when available.
