from __future__ import annotations

import os
from typing import Any

DEFAULT_BASE_URL = "https://zelapi.eu.cc/v1"
DEFAULT_TIMEOUT = 60.0


def normalize_base_url(base_url: str) -> str:
    return base_url.rstrip("/")


def build_headers(api_key: str | None, default_headers: dict[str, str] | None) -> dict[str, str]:
    headers = {"Accept": "application/json"}
    if default_headers:
        headers.update(default_headers)
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    return headers


def resolve_api_key(api_key: str | None) -> str | None:
    return api_key if api_key is not None else os.getenv("ZELAI_API_KEY")


def merge_timeout(timeout: Any, default: float) -> Any:
    return default if timeout is None else timeout
