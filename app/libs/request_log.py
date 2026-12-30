import logging
import time

from fastapi import Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.libs.action_log import one_line

logger: logging.Logger = logging.getLogger("app.requests")

READ_METHODS: tuple[str, ...] = ("GET", "HEAD", "OPTIONS")


def set_reject_reason(request: Request, reason: str) -> None:
    """The error handlers know why a request is rejected; the middleware adds it to the line of the request."""
    request.state.reject_reason = reason


def request_level(method: str, status_code: int) -> int:
    if status_code >= 500: return logging.ERROR
    # happens each time an access token expires; failed logins have a warning of their own
    if status_code == 401: return logging.INFO
    if status_code >= 400: return logging.WARNING
    # the client refreshes its lists every few seconds
    return logging.DEBUG if method in READ_METHODS else logging.INFO


class RequestLogMiddleware:
    """One line for each request: "200 PUT /resources/20/pop 34 ms".

    The query, body and headers are never logged: they may hold private data.
    Requests that take `slow_ms` or longer are warnings, reads too; 0 turns it off.
    """

    app: ASGIApp
    slow_ms: int

    def __init__(self, app: ASGIApp, slow_ms: int = 0) -> None:
        self.app = app
        self.slow_ms = slow_ms

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http": return await self.app(scope, receive, send)

        # the same dict is behind request.state
        state = scope.setdefault("state", {})
        # stays when the client disconnects before the answer
        status_code = 499
        start = time.perf_counter()

        async def send_and_remember(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start": status_code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_and_remember)
        except Exception as error:
            self.log(scope, 500, start, type(error).__name__, error)
            raise
        self.log(scope, status_code, start, state.get("reject_reason", ""))

    def log(self, scope: Scope, status_code: int, start: float, reason: str, error: Exception | None = None) -> None:
        elapsed = (time.perf_counter() - start) * 1000
        level = request_level(scope["method"], status_code)
        notes = [reason] if reason else []
        if self.slow_ms and elapsed >= self.slow_ms:
            level = max(level, logging.WARNING)
            notes.append("slow")
        text = f"{status_code} {scope['method']} {scope['path']} {elapsed:.0f} ms"
        if notes: text += f": {', '.join(notes)}"
        logger.log(level, "%s", one_line(text), exc_info=error)
