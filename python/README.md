# zelai-sdk

Python SDK untuk [ZelAI](https://zelapi.eu.cc) OpenAI-compatible API.

## Install

```bash
pip install zelai-sdk
```

## Quickstart

```python
import os
from zelai import ZelAI

client = ZelAI(api_key=os.getenv("ZELAI_API_KEY"))  # opsional untuk model keyless

resp = client.chat.completions.create(
    model="deepseek-v4.1-flash-free",
    messages=[{"role": "user", "content": "Halo dari ZelAI"}],
)

print(resp["choices"][0]["message"]["content"])
```

## Streaming

```python
stream = client.chat.completions.create(
    model="deepseek-v4.1-flash-free",
    messages=[{"role": "user", "content": "Tulis 3 kalimat"}],
    stream=True,
)

for chunk in stream:
    print(chunk["choices"][0]["delta"].get("content", ""), end="")
```

## Async

```python
import asyncio
from zelai import AsyncZelAI

async def main():
    client = AsyncZelAI(api_key="...")
    resp = await client.chat.completions.create(
        model="deepseek-v4.1-flash-free",
        messages=[{"role": "user", "content": "Hi"}],
    )
    print(resp["choices"][0]["message"]["content"])
    await client.close()

asyncio.run(main())
```

## Resources

```python
client.models.list()
client.models.retrieve("model-id")

client.chat.completions.create(model=..., messages=[...])
client.responses.create(model=..., input="...")
client.messages.create(model=..., messages=[...])
client.system_one.create(model=..., state=..., questions={...})

client.images.generate(model=..., prompt="...")
client.images.edit(model=..., image="data:image/png;base64,...", prompt="...")
client.videos.generate(model=..., prompt="...", duration=5)

audio_bytes = client.audio.speech.create(model="kokoro-82m", input="Hi", voice="alloy")
client.audio.transcriptions.create(model="whisper-1", file="data:audio/mpeg;base64,...")
client.audio.translations.create(model="whisper-1", file="data:audio/mpeg;base64,...")
```

## Error Handling

```python
from zelai import ZelAI, ZelAIError

try:
    client.chat.completions.create(...)
except ZelAIError as e:
    print(e.status, e.code, e.api_key_url, e.retry_after, e.message)
```

## Catatan

- Base URL default: `https://zelapi.eu.cc/v1`
- Env key: `ZELAI_API_KEY`
- Katalog model live; jangan hardcode ID model.
