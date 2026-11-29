# @zelailabs/sdk

TypeScript/Node.js SDK untuk [ZelAI](https://zelapi.eu.cc) — API OpenAI-compatible dengan base URL tunggal.

## Install

```bash
npm install @zelailabs/sdk
```

> Butuh Node.js 18+ (built-in `fetch`). Untuk Node lama, pass `fetch` custom.

## Quickstart

```ts
import ZelAI from '@zelailabs/sdk';

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY, // opsional untuk model keyless
});

const completion = await client.chat.completions.create({
  model: 'deepseek-v4.1-flash-free',
  messages: [{ role: 'user', content: 'Halo dari ZelAI' }],
});

console.log(completion.choices[0]?.message?.content);
```

## Konfigurasi

```ts
import { ZelAI } from '@zelailabs/sdk';

const client = new ZelAI({
  apiKey: process.env.ZELAI_API_KEY,      // default: process.env.ZELAI_API_KEY
  baseURL: 'https://zelapi.eu.cc/v1',      // default
  timeoutMs: 60_000,                       // default
  defaultHeaders: { 'X-Custom': 'value' },
  fetch: globalThis.fetch,                 // custom fetch bila perlu
});
```

## Chat Completions

```ts
const res = await client.chat.completions.create({
  model: 'gpt-4.1-mini',
  messages: [
    { role: 'system', content: 'You are helpful.' },
    { role: 'user', content: 'Tulis haiku tentang API.' },
  ],
  temperature: 0.7,
});
```

## Streaming (SSE)

```ts
const stream = await client.chat.completions.create({
  model: 'deepseek-v4.1-flash-free',
  messages: [{ role: 'user', content: 'Cerita pendek 3 kalimat' }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

## Models

```ts
const models = await client.models.list();
console.log(models.data.map(m => ({ id: m.id, requires_api_key: m.requires_api_key })));

const model = await client.models.retrieve('deepseek-v4.1-flash-free');
```

## Endpoint lain

SDK menyediakan wrapper untuk endpoint ZelAI yang terdokumentasi:

```ts
// OpenAI-compatible variants
await client.responses.create({ model: '...', input: '...' });
await client.messages.create({ model: '...', messages: [...] });

// System One (decision model)
await client.systemOne.create({
  model: 'typesafe/jev-1.13',
  state: 'User cannot checkout',
  questions: {
    is_bug: {
      type: 'noul',
      instructions: 'Is this a software defect?',
      criteria: { true: 'Bug', false: 'Not bug' },
    },
  },
});

// Images
await client.images.generate({ model: 'z-image-turbo', prompt: 'A calm lake', size: '1024x1024' });
await client.images.edit({ model: '...', image: 'data:image/png;base64,...', prompt: 'Add a red hat' });

// Video
await client.videos.generate({ model: '...', prompt: 'A paper boat floating', duration: 5 });

// Audio
const audioBuffer = await client.audio.speech.create({
  model: 'kokoro-82m',
  input: 'Hello from ZelAI',
  voice: 'alloy',
  response_format: 'mp3',
});
await client.audio.transcriptions.create({ model: 'whisper-1', file: 'data:audio/mpeg;base64,...' });
await client.audio.translations.create({ model: 'whisper-1', file: 'data:audio/mpeg;base64,...' });
```

> Catatan: beberapa endpoint media/audio/systemone dapat mengembalikan `501 *_upstream_not_configured` tergantung konfigurasi upstream saat ini. SDK akan melempar `ZelAIError` dengan status/code dari API.

## Error Handling

```ts
import { ZelAI, ZelAIError } from '@zelailabs/sdk';

const client = new ZelAI();

try {
  await client.chat.completions.create({
    model: 'some-metered-model',
    messages: [{ role: 'user', content: 'Hi' }],
  });
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error(err.status, err.code, err.type);
    console.error(err.message);
    console.error(err.apiKeyUrl); // mis. 401 api_key_required
    console.error(err.retryAfter); // 429
  }
}
```

## Request Options

Semua method menerima opsi request terakhir:

```ts
await client.chat.completions.create(
  { model: '...', messages: [...] },
  {
    signal: AbortSignal.timeout(10_000),
    headers: { 'X-Trace': 'abc' },
    timeoutMs: 10_000,
  },
);
```

## Catatan API

- Base URL default: `https://zelapi.eu.cc/v1`
- Katalog model live: `GET /v1/models`; jangan hardcode ID model.
- Model bisa punya `requires_api_key`; cek dari katalog.
- Error mengikuti bentuk OpenAI error object.
- Hormati `Retry-After` pada 429/rate limit.
- Lihat `zelai-docs.md` untuk ringkasan dokumentasi yang diekstrak.

## Development

```bash
npm install
npm run typecheck
npm run build
```

## License

MIT
