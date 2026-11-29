from __future__ import annotations

import json
from typing import Any, AsyncIterator, Iterator

from .errors import ZelAIError


def iter_sse_lines(lines: Iterator[str]) -> Iterator[dict[str, Any]]:
    data_lines: list[str] = []
    try:
        for raw in lines:
            line = raw.rstrip("\r\n")
            if line == "":
                if data_lines:
                    event = "\n".join(data_lines)
                    data_lines = []
                    if event == "[DONE]":
                        return
                    yield _parse_event(event)
                continue
            if line.startswith(":"):
                continue
            if line.startswith("data:"):
                data_lines.append(line[5:].lstrip())
        if data_lines:
            event = "\n".join(data_lines)
            if event != "[DONE]":
                yield _parse_event(event)
    except ZelAIError:
        raise
    except Exception as e:
        raise ZelAIError("Failed to read SSE stream", cause=e) from e


async def aiter_sse_lines(lines: AsyncIterator[str]) -> AsyncIterator[dict[str, Any]]:
    data_lines: list[str] = []
    try:
        async for raw in lines:
            line = raw.rstrip("\r\n")
            if line == "":
                if data_lines:
                    event = "\n".join(data_lines)
                    data_lines = []
                    if event == "[DONE]":
                        return
                    yield _parse_event(event)
                continue
            if line.startswith(":"):
                continue
            if line.startswith("data:"):
                data_lines.append(line[5:].lstrip())
        if data_lines:
            event = "\n".join(data_lines)
            if event != "[DONE]":
                yield _parse_event(event)
    except ZelAIError:
        raise
    except Exception as e:
        raise ZelAIError("Failed to read SSE stream", cause=e) from e


def _parse_event(event: str) -> dict[str, Any]:
    try:
        data = json.loads(event)
    except Exception as e:
        raise ZelAIError("Failed to parse SSE event", body=event, cause=e) from e
    if not isinstance(data, dict):
        raise ZelAIError("Invalid SSE event payload", body=event)
    return data
