# Errors and Retries

## ZelAIError

SDK errors are normalized to `ZelAIError` where possible.

```ts
import { ZelAIError } from "@zelailabs/sdk";

try {
  await client.chat.completions.create({ model, messages });
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error({
      status: err.status,
      code: err.code,
      type: err.type,
      message: err.message,
      retryAfter: err.retryAfter,
      apiKeyUrl: err.apiKeyUrl,
      details: err.details,
    });
  }
}
```

Fields:
- `status` - HTTP status
- `code` - API error code
- `type` - API error type
- `message` - human-readable message
- `retryAfter` - seconds to wait (when present)
- `apiKeyUrl` - key setup URL when API key is required
- `details`, `headers`, `body`, `cause`

## Retries

```ts
import { withRetry } from "@zelailabs/sdk/retry";

const result = await withRetry(() => client.models.list(), {
  attempts: 2,
  delayMs: 250,
});
```

Guidelines:
- Retry transient failures (network, 429 with backoff, 5xx) as appropriate.
- Do not blindly retry non-idempotent requests.
- Respect `retryAfter`.
- Cap retries; log cause and final error.
