# Account API

Account endpoints require a full-access ZelAI key.

```ts
import ZelAI from "@zelailabs/sdk";
const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });
```

## Keys

```ts
const created = await client.account.keys.create({
  name: "CI key",
  permission: "full",      // optional
  expiresAt: "2027-01-01", // optional
  workspace: "ws_id",      // optional
});
// created.key may be returned once; store securely.

const keys = await client.account.keys.list({ workspace: "ws_id" });
await client.account.keys.revoke("key_id");
await client.account.keys.delete("key_id");
```

Endpoints used:
- `POST /v1/account/keys`
- `GET /v1/account/keys?workspace=<id>`
- `DELETE /v1/account/keys/:id?action=revoke`
- `DELETE /v1/account/keys/:id?action=delete`

## Credit

```ts
const credit = await client.account.credit({ limit: 20 });
```

Endpoint: `GET /v1/account/credit?limit=20`

## Logs

```ts
const logs = await client.account.logs({
  days: 30,
  limit: 50,
  status: "all", // ok|error|all depending on API
  // offset, model, sort, order also supported as query params
});
```

Endpoint: `GET /v1/account/logs`

## Prompt Templates

```ts
await client.account.templates.create({
  name: "Support reply",
  description: "Short support response",
  instructions: "You are a helpful support agent.",
  template: "Answer this customer: {{message}}",
});

const templates = await client.account.templates.list();
```

Endpoints used:
- `POST /v1/account/templates`
- `GET /v1/account/templates`

## Agent Notes

- Never log plaintext API keys.
- Treat `created.key` as secret; it is only returned once at creation.
- Handle 401/403 from account endpoints as auth/permission failures.
