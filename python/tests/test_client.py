import json
import httpx
import pytest

from zelai import ZelAI, AsyncZelAI, ZelAIError


def test_chat_completion_sync():
    def handler(request: httpx.Request):
        assert request.url.path == "/v1/chat/completions"
        assert request.headers.get("authorization") == "Bearer test-key"
        body = json.loads(request.content)
        assert body["model"] == "m1"
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": "hi"}}]})

    transport = httpx.MockTransport(handler)
    client = ZelAI(api_key="test-key", base_url="https://example.test/v1", http_client=httpx.Client(transport=transport))
    resp = client.chat.completions.create(model="m1", messages=[{"role": "user", "content": "hello"}])
    assert resp["choices"][0]["message"]["content"] == "hi"
    client.close()


def test_api_error_sync():
    def handler(request: httpx.Request):
        return httpx.Response(401, json={"error": {"code": "api_key_required", "message": "missing key", "api_key_url": "https://zelapi.eu.cc/login"}})

    transport = httpx.MockTransport(handler)
    client = ZelAI(base_url="https://example.test/v1", http_client=httpx.Client(transport=transport))
    with pytest.raises(ZelAIError) as ei:
        client.models.list()
    err = ei.value
    assert err.status == 401
    assert err.code == "api_key_required"
    assert err.api_key_url == "https://zelapi.eu.cc/login"
    client.close()


def test_stream_sync():
    def handler(request: httpx.Request):
        content = b'data: {"choices":[{"delta":{"content":"he"}}]}\n\n' \
                  b'data: {"choices":[{"delta":{"content":"llo"}}]}\n\n' \
                  b'data: [DONE]\n\n'
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, content=content)

    transport = httpx.MockTransport(handler)
    client = ZelAI(base_url="https://example.test/v1", http_client=httpx.Client(transport=transport))
    stream = client.chat.completions.create(model="m1", messages=[{"role": "user", "content": "hi"}], stream=True)
    text = ""
    for chunk in stream:
        text += chunk["choices"][0]["delta"].get("content", "")
    stream.close()
    assert text == "hello"
    client.close()


@pytest.mark.asyncio
async def test_chat_completion_async():
    async def handler(request: httpx.Request):
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": "ahoy"}}]})

    transport = httpx.MockTransport(handler)
    async with AsyncZelAI(base_url="https://example.test/v1", http_client=httpx.AsyncClient(transport=transport)) as client:
        resp = await client.chat.completions.create(model="m1", messages=[{"role": "user", "content": "hello"}])
        assert resp["choices"][0]["message"]["content"] == "ahoy"
