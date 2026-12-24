"""Every question has a number and a line in the log, and one that breaks still gets an answer: the number to look for.

Nothing the app did not plan for leaves it as a 500: whoever asked is told that this answer is not to be had now, so a page
does without that part and shows the rest."""

from __future__ import annotations

import logging
import time
from collections.abc import Mapping
from http import HTTPStatus
from typing import Final

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.enums import ExportFormat, LogOutcome, PageName, RepoPart, ReportName
from app.support.journal import ASKED, NUMBER, Journal, new_number

log = Journal("answers")
MOST_BYTES: Final = 16_000
"""No question of this site needs a longer body."""
NUMBERED: Final = "X-Request-ID"
BY_THE_CLOCK: Final = frozenset({"/api/health", "/api/health/live", "/api/health/ready", "/api/site"})
"""Asked every few seconds by the container and by each open page: told only when something is wrong with it."""
LATER: Final = "5"
"""Seconds until it is worth asking again for what is slow."""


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


def _number(headers: Headers) -> str:
    """The one the page gave its question, so both sides write of it by the same; else a new one."""
    given = headers.get(NUMBERED, "")
    return given if NUMBER.fullmatch(given) else new_number()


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
    return JSONResponse({"detail": "no answer"}, HTTPStatus.SERVICE_UNAVAILABLE, {"Retry-After": LATER})


TOO_LONG: Final = JSONResponse({"detail": "too long"}, HTTPStatus.REQUEST_ENTITY_TOO_LARGE)


class Watch:
    def __init__(self, app: ASGIApp, slow_ms: int) -> None:
        self._app = app
        self._slow = slow_ms

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        headers = Headers(scope=scope)
        number, started, status = _number(headers), time.perf_counter(), 0
        ASKED.set(number)

        async def answer(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                MutableHeaders(scope=message)[NUMBERED] = number
            await send(message)

        try:
            await (TOO_LONG if _is_long(headers) else self._app)(scope, receive, answer)
        except Exception as error:
            log.fault("a question broke", error, who=_asker(headers), route=_place(scope))
            if status:
                raise
            await JSONResponse({"detail": "broke", "fault": number}, HTTPStatus.SERVICE_UNAVAILABLE)(scope, receive, answer)
        self._tell(scope, status, round((time.perf_counter() - started) * 1000))

    def _tell(self, scope: Scope, status: int, took: int) -> None:
        slow = took > self._slow
        why = scope.get("state", {}).get("why") or HTTPStatus(status).phrase
        log.write(
            _level(scope, status, slow=slow),
            f"answered {status} in {took} ms",
            why,
            who=_asker(Headers(scope=scope)),
            outcome=_outcome(status, slow=slow),
            status=status,
            route=_place(scope),
            took_ms=took,
            hint=f"slower than {self._slow} ms" if slow else "",
        )


def _outcome(status: int, *, slow: bool) -> str:
    if status >= HTTPStatus.INTERNAL_SERVER_ERROR:
        return LogOutcome.FAILED.value
    if status >= HTTPStatus.BAD_REQUEST:
        return LogOutcome.REFUSED.value
    return (LogOutcome.DEGRADED if slow else LogOutcome.FINE).value


def _level(scope: Scope, status: int, *, slow: bool) -> int:
    if slow or status >= HTTPStatus.INTERNAL_SERVER_ERROR:
        return logging.WARNING
    by_itself = scope["path"] in BY_THE_CLOCK or not scope["path"].startswith("/api/")
    return logging.DEBUG if by_itself and status < HTTPStatus.BAD_REQUEST else logging.INFO
