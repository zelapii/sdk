from __future__ import annotations

from typing import Any


class ZelAIError(Exception):
    def __init__(
        self,
        message: str,
        *,
        status: int | None = None,
        code: str | None = None,
        type: str | None = None,
        api_key_url: str | None = None,
        retry_after: int | None = None,
        details: dict[str, Any] | None = None,
        headers: Any = None,
        body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code
        self.type = type
        self.api_key_url = api_key_url
        self.retry_after = retry_after
        self.details = details
        self.headers = headers
        self.body = body

    @classmethod
    def from_response(cls, status: int, body: Any, headers: Any) -> "ZelAIError":
        err = body.get("error", {}) if isinstance(body, dict) else {}
        retry_after = err.get("retry_after")
        header_retry = None
        try:
            header_retry = headers.get("retry-after") if headers else None
        except Exception:
            header_retry = None
        if retry_after is None and header_retry is not None:
            try:
                retry_after = int(header_retry)
            except Exception:
                retry_after = None
        message = err.get("message") or f"ZelAI API request failed with status {status}"
        return cls(
            message,
            status=status,
            code=err.get("code"),
            type=err.get("type"),
            api_key_url=err.get("api_key_url"),
            retry_after=retry_after,
            details=err.get("details"),
            headers=headers,
            body=body,
        )
