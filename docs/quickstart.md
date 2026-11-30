# Quickstart

## 1. Install

```bash
npm add @zelailabs/sdk
```

## 2. Create Client

```ts
import ZelAI from "@zelailabs/sdk";

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // optional for keyless models
  baseURL: "https://zelapi.eu.cc/v1",
  timeoutMs: 60_000,
});
```

## 3. List Models

```ts
const { data } = await client.models.list();
console.log(data.map((m) => m.id));
```

## 4. Chat Completion

```ts
const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Write a short hello." }],
});

console.log(completion.choices[0]?.message?.content);
```

## 5. Streaming

```ts
const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Stream this response." }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices?.[0]?.delta?.content ?? "");
}
```

## 6. Error Handling

```ts
import { ZelAIError } from "@zelailabs/sdk";

try {
  await client.models.list();
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error({ status: err.status, code: err.code, type: err.type, message: err.message });
  }
}
```
