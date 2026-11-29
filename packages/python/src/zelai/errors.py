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
        cause: Exception | None = None,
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
        self.__cause__ = cause

    @classmethod
    def from_response(cls, status: int, body: Any, headers: Any) -> "ZelAIError":
        err = body.get("error", {}) if isinstance(body, dict) else {}
        retry_after = err.get("retry_after")
        header_retry = _get_header(headers, "retry-after")
        if retry_after is None and header_retry is not None:
            try:
                retry_after = int(header_retry)
            except (TypeError, ValueError):
                retry_after = None
        message = err.get("message") if isinstance(err, dict) else None
        if not message:
            message = f"ZelAI API request failed with status {status}"
        return cls(
            message,
            status=status,
            code=err.get("code") if isinstance(err, dict) else None,
            type=err.get("type") if isinstance(err, dict) else None,
            api_key_url=err.get("api_key_url") if isinstance(err, dict) else None,
            retry_after=retry_after,
            details=err.get("details") if isinstance(err, dict) else None,
            headers=headers,
            body=body,
        )


def _get_header(headers: Any, name: str) -> Any:
    if headers is None:
        return None
    try:
        return headers.get(name)
    except Exception as e:  # pragma: no cover - defensive
        raise ZelAIError("Failed to read response headers", cause=e) from e
