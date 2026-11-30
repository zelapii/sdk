# Overview

`@zelailabs/sdk` is the official TypeScript SDK for ZelAI, an OpenAI-compatible API.

## Install

```bash
npm add @zelailabs/sdk
```

## What It Includes

- **Main client**: `ZelAI` for chat/models/responses/messages/systemone/images/videos/audio
- **Account**: `client.account` for API keys, credit, logs, prompt templates
- **Guardrails**: input safety checks (prompt injection, PII, model/endpoint/body limits)
- **Worker gateway**: Cloudflare Worker proxy with auth, CORS, guardrails, bans, hooks
- **Ban/rate-limit**: IP/account/apiKey bans, rate limits, IP-account binding
- **Retry**: `withRetry` helper for transient failures

## Basic Usage

```ts
import ZelAI from "@zelailabs/sdk";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const models = await client.models.list();
const completion = await client.chat.completions.create({
  model: models.data?.[0]?.id ?? "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hello" }],
});
```

## Subpath Exports

```ts
import { createZelAIWorker } from "@zelailabs/sdk/worker";
import { Guardrails } from "@zelailabs/sdk/guardrails";
import { BanManager, MemoryBanStore } from "@zelailabs/sdk/ban";
import { withRetry } from "@zelailabs/sdk/retry";
import { AccountResource } from "@zelailabs/sdk/account"; // resource classes
```

Prefer `import ZelAI from "@zelailabs/sdk"` for normal app usage; use subpaths for specialized runtime layers.
