# Safety and Security

## API Key Safety

- Do not expose `ZELAI_API_KEY` in browser apps.
- Use a server or `@zelailabs/sdk/worker` gateway.
- Do not commit keys to git; avoid logging request headers.

## Guardrails

```ts
import { Guardrails } from "@zelailabs/sdk/guardrails";

const guardrails = new Guardrails({
  detectPromptInjection: true,
  injectionAction: "block",
  detectPII: true,
  piiAction: "sanitize", // or block|flag
  allowedModels: ["..."],
  maxBodyBytes: 1_000_000,
});

const safeBody = await guardrails.assertSafe({
  endpoint: "/chat/completions",
  body: requestBody,
});
```

Use guardrails as pre-processing. They do not replace backend authz, billing controls, or audit logging.

## Ban / Rate Limit / IP Binding

```ts
import { BanManager, MemoryBanStore } from "@zelailabs/sdk/ban";

const bans = new BanManager({
  store: new MemoryBanStore(), // production: implement BanStore
  ipAccountBinding: true,
  loginRateLimit: { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
  apiRateLimit: { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
});

const decision = await bans.check({ ip, accountId, path, method });
if (!decision.allowed) { /* block */ }
```

## Cloudflare Worker Gateway

```ts
import { createZelAIWorker, Guardrails, MemoryBanStore } from "@zelailabs/sdk";

export default createZelAIWorker({
  basePath: "/v1",
  guardrails: new Guardrails({ detectPromptInjection: true }),
  security: { banStore: new MemoryBanStore(), ipAccountBinding: true },
  hooks: {
    identifyAccount: ({ request }) => request.headers.get("x-user-id") ?? undefined,
  },
});
```

Production notes:
- Resolve account identity from verified session/JWT server-side.
- Use persistent `BanStore` (KV/D1/Redis/Durable Object).
- Add logging/metrics/alerting outside guardrails.
