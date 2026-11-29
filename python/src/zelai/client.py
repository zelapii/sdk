from __future__ import annotations

from typing import Any, AsyncIterator, Iterator

import httpx

from ._base import DEFAULT_BASE_URL, DEFAULT_TIMEOUT, build_headers, normalize_base_url, resolve_api_key
from ._stream import aiter_sse_lines, iter_sse_lines
from .errors import ZelAIError


class _SyncStream:
    def __init__(self, response_cm: Any):
        self._response_cm = response_cm
        self._response = response_cm.__enter__()

    def __iter__(self) -> Iterator[dict[str, Any]]:
        if self._response.status_code >= 400:
            self._response.read()
            body = _safe_json(self._response)
            raise ZelAIError.from_response(self._response.status_code, body, self._response.headers)
        for item in iter_sse_lines(self._response.iter_lines()):
            yield item

    def close(self) -> None:
        self._response_cm.__exit__(None, None, None)

    def __enter__(self) -> "_SyncStream":
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()


class _AsyncStream:
    def __init__(self, response_cm: Any):
        self._response_cm = response_cm
        self._response: Any = None

    async def _ensure(self) -> Any:
        if self._response is None:
            self._response = await self._response_cm.__aenter__()
            if self._response.status_code >= 400:
                await self._response.aread()
                body = _safe_json(self._response)
                raise ZelAIError.from_response(self._response.status_code, body, self._response.headers)
        return self._response

    def __aiter__(self) -> AsyncIterator[dict[str, Any]]:
        return self._iter()

    async def _iter(self) -> AsyncIterator[dict[str, Any]]:
        resp = await self._ensure()
        async for item in aiter_sse_lines(resp.aiter_lines()):
            yield item

    async def close(self) -> None:
        if self._response is not None:
            await self._response_cm.__aexit__(None, None, None)

    async def __aenter__(self) -> "_AsyncStream":
        await self._ensure()
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.close()


def _safe_json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except Exception:
        try:
            return response.text
        except Exception:
            return None


class ZelAI:
    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = DEFAULT_TIMEOUT,
        default_headers: dict[str, str] | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.api_key = resolve_api_key(api_key)
        self.base_url = normalize_base_url(base_url)
        self.timeout = timeout
        self._client = http_client or httpx.Client(timeout=timeout)
        self._owns_client = http_client is None
        self.default_headers = build_headers(self.api_key, default_headers)

        self.models = Models(self)
        self.chat = Chat(self)
        self.responses = Responses(self)
        self.messages = Messages(self)
        self.system_one = SystemOne(self)
        self.images = Images(self)
        self.videos = Videos(self)
        self.audio = Audio(self)

    def close(self) -> None:
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "ZelAI":
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()

    def request(self, method: str, path: str, *, params: dict[str, Any] | None = None, json: Any = None, headers: dict[str, str] | None = None, raw: bool = False) -> Any:
        req_headers = {**self.default_headers, **(headers or {})}
        resp = self._client.request(method, self.base_url + path, params=params, json=json, headers=req_headers)
        if resp.status_code >= 400:
            body = _safe_json(resp)
            resp.close()
            raise ZelAIError.from_response(resp.status_code, body, resp.headers)
        if raw:
            return resp
        if resp.status_code == 204:
            resp.close()
            return None
        ct = resp.headers.get("content-type", "")
        if "application/json" in ct:
            data = resp.json()
            resp.close()
            return data
        text = resp.text
        resp.close()
        return text

    def stream(self, method: str, path: str, *, json: Any = None, headers: dict[str, str] | None = None) -> _SyncStream:
        req_headers = {**self.default_headers, "Accept": "text/event-stream", **(headers or {})}
        cm = self._client.stream(method, self.base_url + path, json=json, headers=req_headers)
        return _SyncStream(cm)


class AsyncZelAI:
    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = DEFAULT_TIMEOUT,
        default_headers: dict[str, str] | None = None,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self.api_key = resolve_api_key(api_key)
        self.base_url = normalize_base_url(base_url)
        self.timeout = timeout
        self._client = http_client or httpx.AsyncClient(timeout=timeout)
        self._owns_client = http_client is None
        self.default_headers = build_headers(self.api_key, default_headers)

        self.models = AsyncModels(self)
        self.chat = AsyncChat(self)
        self.responses = AsyncResponses(self)
        self.messages = AsyncMessages(self)
        self.system_one = AsyncSystemOne(self)
        self.images = AsyncImages(self)
        self.videos = AsyncVideos(self)
        self.audio = AsyncAudio(self)

    async def close(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def __aenter__(self) -> "AsyncZelAI":
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.close()

    async def request(self, method: str, path: str, *, params: dict[str, Any] | None = None, json: Any = None, headers: dict[str, str] | None = None, raw: bool = False) -> Any:
        req_headers = {**self.default_headers, **(headers or {})}
        resp = await self._client.request(method, self.base_url + path, params=params, json=json, headers=req_headers)
        if resp.status_code >= 400:
            body = _safe_json(resp)
            await resp.aclose()
            raise ZelAIError.from_response(resp.status_code, body, resp.headers)
        if raw:
            return resp
        if resp.status_code == 204:
            await resp.aclose()
            return None
        ct = resp.headers.get("content-type", "")
        if "application/json" in ct:
            data = resp.json()
            await resp.aclose()
            return data
        text = resp.text
        await resp.aclose()
        return text

    def stream(self, method: str, path: str, *, json: Any = None, headers: dict[str, str] | None = None) -> _AsyncStream:
        req_headers = {**self.default_headers, "Accept": "text/event-stream", **(headers or {})}
        cm = self._client.stream(method, self.base_url + path, json=json, headers=req_headers)
        return _AsyncStream(cm)


class Models:
    def __init__(self, client: ZelAI): self._c = client
    def list(self, **kwargs: Any) -> Any: return self._c.request("GET", "/models", **kwargs)
    def retrieve(self, model: str, **kwargs: Any) -> Any: return self._c.request("GET", f"/models/{model}", **kwargs)

class ChatCompletions:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any:
        if params.get("stream"):
            return self._c.stream("POST", "/chat/completions", json=params)
        return self._c.request("POST", "/chat/completions", json=params)

class Chat:
    def __init__(self, client: ZelAI): self.completions = ChatCompletions(client)

class Responses:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any: return self._c.request("POST", "/responses", json=params)

class Messages:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any: return self._c.request("POST", "/messages", json=params)

class SystemOne:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any: return self._c.request("POST", "/systemone", json=params)

class Images:
    def __init__(self, client: ZelAI): self._c = client
    def generate(self, **params: Any) -> Any: return self._c.request("POST", "/images/generations", json=params)
    def edit(self, **params: Any) -> Any: return self._c.request("POST", "/images/edits", json=params)

class Videos:
    def __init__(self, client: ZelAI): self._c = client
    def generate(self, **params: Any) -> Any: return self._c.request("POST", "/videos/generations", json=params)

class AudioSpeech:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> bytes:
        resp = self._c.request("POST", "/audio/speech", json=params, raw=True)
        try:
            return resp.content
        finally:
            resp.close()

class AudioTranscriptions:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any: return self._c.request("POST", "/audio/transcriptions", json=params)

class AudioTranslations:
    def __init__(self, client: ZelAI): self._c = client
    def create(self, **params: Any) -> Any: return self._c.request("POST", "/audio/translations", json=params)

class Audio:
    def __init__(self, client: ZelAI):
        self.speech = AudioSpeech(client)
        self.transcriptions = AudioTranscriptions(client)
        self.translations = AudioTranslations(client)


# Async resources
class AsyncModels:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def list(self, **kwargs: Any) -> Any: return await self._c.request("GET", "/models", **kwargs)
    async def retrieve(self, model: str, **kwargs: Any) -> Any: return await self._c.request("GET", f"/models/{model}", **kwargs)

class AsyncChatCompletions:
    def __init__(self, client: AsyncZelAI): self._c = client
    def create(self, **params: Any) -> Any:
        if params.get("stream"):
            return self._c.stream("POST", "/chat/completions", json=params)
        return self._c.request("POST", "/chat/completions", json=params)

class AsyncChat:
    def __init__(self, client: AsyncZelAI): self.completions = AsyncChatCompletions(client)

class AsyncResponses:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> Any: return await self._c.request("POST", "/responses", json=params)

class AsyncMessages:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> Any: return await self._c.request("POST", "/messages", json=params)

class AsyncSystemOne:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> Any: return await self._c.request("POST", "/systemone", json=params)

class AsyncImages:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def generate(self, **params: Any) -> Any: return await self._c.request("POST", "/images/generations", json=params)
    async def edit(self, **params: Any) -> Any: return await self._c.request("POST", "/images/edits", json=params)

class AsyncVideos:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def generate(self, **params: Any) -> Any: return await self._c.request("POST", "/videos/generations", json=params)

class AsyncAudioSpeech:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> bytes:
        resp = await self._c.request("POST", "/audio/speech", json=params, raw=True)
        try:
            return resp.content
        finally:
            await resp.aclose()

class AsyncAudioTranscriptions:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> Any: return await self._c.request("POST", "/audio/transcriptions", json=params)

class AsyncAudioTranslations:
    def __init__(self, client: AsyncZelAI): self._c = client
    async def create(self, **params: Any) -> Any: return await self._c.request("POST", "/audio/translations", json=params)

class AsyncAudio:
    def __init__(self, client: AsyncZelAI):
        self.speech = AsyncAudioSpeech(client)
        self.transcriptions = AsyncAudioTranscriptions(client)
        self.translations = AsyncAudioTranslations(client)
