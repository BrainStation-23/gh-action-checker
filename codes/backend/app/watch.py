"""Every question gets a number and a line in the log, and one that breaks still gets an answer: the number to look for."""

from __future__ import annotations

import logging
import secrets
import time
from collections.abc import Mapping
from http import HTTPStatus
from typing import Final

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.enums import ExportFormat, PageName, RepoPart, ReportName
from app.support.journal import ASKED, Journal

log = Journal("answers")
MOST_BYTES: Final = 16_000
"""No question of this site needs a longer body."""
NUMBER: Final = "X-Request-ID"
BY_THE_CLOCK: Final = frozenset({"/api/health", "/api/health/live", "/api/health/ready", "/api/site"})
"""Asked every few seconds by the container and by each open page: told only when something is wrong with it."""


LISTED: Final = frozenset[str]((*PageName, *ReportName, *RepoPart, *ExportFormat))
"""What may stand in an address as it was asked: it comes from a closed list, so it names nobody."""


def _place(scope: Scope) -> str:
    """The address as the API describes it, so no learner's id is written."""
    path: str = getattr(scope.get("route"), "path", None) or scope["path"]
    for name, value in scope.get("path_params", {}).items():
        path = path.replace(f"{{{name}}}", value) if value in LISTED else path
    return f"{scope['method']} {path}"


def _asker(headers: Headers) -> str:
    if headers.get("sec-fetch-site") == "same-origin":
        return "page"
    return "visitor" if headers.get("sec-fetch-mode") == "navigate" else "program"


def refused(request: Request, error: Exception) -> Response:
    """A question about something that is not there: 422 where the address takes filters, else 404."""
    codes: Mapping[int | str, object] = getattr(request.scope.get("route"), "responses", {})
    status = HTTPStatus.UNPROCESSABLE_ENTITY if HTTPStatus.UNPROCESSABLE_ENTITY in codes else HTTPStatus.NOT_FOUND
    request.state.why = f"no such {error}"
    return JSONResponse({"detail": str(error)}, status)


def _is_long(headers: Headers) -> bool:
    length = headers.get("content-length", "0")
    return "transfer-encoding" in headers or not length.isdecimal() or int(length) > MOST_BYTES


def unanswered(request: Request, error: Exception) -> Response:
    """Something behind the site is slow or broken; the question itself was right."""
    request.state.why = f"no answer: {error}"
    return JSONResponse({"detail": "no answer"}, HTTPStatus.SERVICE_UNAVAILABLE)


TOO_LONG: Final = JSONResponse({"detail": "too long"}, HTTPStatus.REQUEST_ENTITY_TOO_LARGE)


class Watch:
    def __init__(self, app: ASGIApp, slow_ms: int) -> None:
        self._app = app
        self._slow = slow_ms

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        number, started, status = secrets.token_hex(4), time.perf_counter(), 0
        ASKED.set(number)

        async def answer(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                MutableHeaders(scope=message)[NUMBER] = number
            await send(message)

        try:
            await (TOO_LONG if _is_long(Headers(scope=scope)) else self._app)(scope, receive, answer)
        except Exception as error:
            log.fault("a question broke", error, who=_asker(Headers(scope=scope)), asked=_place(scope))
            if status:
                raise
            await JSONResponse({"fault": number}, HTTPStatus.INTERNAL_SERVER_ERROR)(scope, receive, answer)
        self._tell(scope, status, round((time.perf_counter() - started) * 1000))

    def _tell(self, scope: Scope, status: int, took: int) -> None:
        slow = took > self._slow
        why = scope.get("state", {}).get("why") or HTTPStatus(status).phrase
        log.write(
            _level(scope, status, slow=slow),
            f"answered {status} in {took} ms",
            f"{why}, slower than {self._slow} ms" if slow else why,
            who=_asker(Headers(scope=scope)),
            where=_place(scope),
        )


def _level(scope: Scope, status: int, *, slow: bool) -> int:
    if slow or status >= HTTPStatus.INTERNAL_SERVER_ERROR:
        return logging.WARNING
    by_itself = scope["path"] in BY_THE_CLOCK or not scope["path"].startswith("/api/")
    return logging.DEBUG if by_itself and status < HTTPStatus.BAD_REQUEST else logging.INFO
