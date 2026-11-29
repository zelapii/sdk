from __future__ import annotations

import json
from typing import Any, AsyncIterator, Iterator


def iter_sse_lines(lines: Iterator[str]) -> Iterator[dict[str, Any]]:
    data_lines: list[str] = []
    for raw in lines:
        line = raw.rstrip("\r\n")
        if line == "":
            if data_lines:
                event = "\n".join(data_lines)
                data_lines = []
                if event == "[DONE]":
                    return
                yield json.loads(event)
            continue
        if line.startswith(":"):
            continue
        if line.startswith("data:"):
            data_lines.append(line[5:].lstrip())
    if data_lines:
        event = "\n".join(data_lines)
        if event != "[DONE]":
            yield json.loads(event)


async def aiter_sse_lines(lines: AsyncIterator[str]) -> AsyncIterator[dict[str, Any]]:
    data_lines: list[str] = []
    async for raw in lines:
        line = raw.rstrip("\r\n")
        if line == "":
            if data_lines:
                event = "\n".join(data_lines)
                data_lines = []
                if event == "[DONE]":
                    return
                yield json.loads(event)
            continue
        if line.startswith(":"):
            continue
        if line.startswith("data:"):
            data_lines.append(line[5:].lstrip())
    if data_lines:
        event = "\n".join(data_lines)
        if event != "[DONE]":
            yield json.loads(event)
