"""Asks the public API of the code host, and nothing else: one address, GET only, a time limit, and a few tries while the
page still waits."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from dataclasses import dataclass
from http import HTTPStatus
from http.client import HTTPException, IncompleteRead
from typing import Any, Final, Protocol
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from app.modules.host.facts import Dialect
from app.settings import Settings
from app.support.journal import Journal

log = Journal("host")
MOST_BYTES: Final = 8_000_000
AGENT: Final = "repo-checker"
PIECE: Final = 65_536
LIMIT_SECONDS: Final = 60
"""How long a host that asks for quiet is left alone when it does not say for how long."""


def _body(answer: Any, seconds: int) -> bytes:
    """The whole answer in `seconds`: the time limit of a socket starts again with every byte."""
    until, found, held = time.monotonic() + seconds, bytearray(), b""
    while len(found) < MOST_BYTES and (held := answer.read1(PIECE)):
        found += held
        if time.monotonic() > until:
            raise TimeoutError
    if not held and answer.length:
        raise IncompleteRead(b"", answer.length)
    return bytes(found[:MOST_BYTES])


class HostError(Exception):
    """The host did not answer, or has no such thing."""


class LimitReached(HostError):
    """No more questions until the limit starts again."""


@dataclass(frozen=True, slots=True)
class Reply:
    """`data` is None when nothing changed since the tag that was sent."""

    data: Any
    etag: str


class Api(Protocol):
    @property
    def left(self) -> int | None: ...

    def seconds_left(self) -> float:
        """Until the limit starts again."""
        ...

    def get(self, path: str, etag: str = "") -> Reply: ...

    def text(self, path: str) -> str:
        """An answer that is no JSON: a log."""
        ...


class _Stay(HTTPRedirectHandler):
    """A renamed repo answers with another address on the same host. A log may be handed over by a store the dialect names;
    it gets a fresh request, so the token never leaves for it."""

    def __init__(self, address: str, others: tuple[str, ...]) -> None:
        self._address = address
        self._others = others

    def redirect_request(self, req: Request, fp: Any, code: int, msg: str, headers: Any, newurl: str) -> Request | None:
        if newurl.startswith(f"{self._address}/"):
            return super().redirect_request(req, fp, code, msg, headers, newurl)
        parts = urlsplit(newurl)
        if parts.scheme != "https" or not str(parts.hostname).endswith(self._others):
            return None
        return Request(newurl, headers={"User-Agent": AGENT})


class HostApi:
    def __init__(self, settings: Settings, dialect: Dialect, sleep: Callable[[float], None] = time.sleep) -> None:
        self._settings = settings
        self._dialect = dialect
        self._address = settings.code_host.api
        self._sleep = sleep
        self._open = build_opener(_Stay(self._address, dialect.paths.log_hosts)).open
        self._left: int | None = None
        self._again = 0.0

    @property
    def left(self) -> int | None:
        """Questions left until the limit starts again, once the host has said so."""
        return self._left

    def seconds_left(self) -> float:
        return max(0.0, self._again - time.time())

    def get(self, path: str, etag: str = "") -> Reply:
        def read(answer: Any) -> Reply:
            return Reply(json.loads(_body(answer, self._settings.code_host_seconds)), answer.headers.get("ETag", ""))

        return self._try(path, etag, read)

    def text(self, path: str) -> str:
        def read(answer: Any) -> Reply:
            return Reply(_body(answer, self._settings.code_host_seconds).decode(errors="replace"), "")

        return str(self._try(path, "", read).data)

    def _try(self, path: str, etag: str, read: Callable[[Any], Reply]) -> Reply:
        if self._left is not None and self._left <= self._settings.code_host_keep and time.time() < self._again:
            raise LimitReached(path)
        retries, ends = self._settings.code_host_retries, time.monotonic() + self._settings.page_seconds
        for tried in range(retries + 1):
            pause = self._settings.code_host_wait * 2**tried
            try:
                return self._ask(path, etag, read)
            except (OSError, HTTPException) as error:
                if tried == retries or time.monotonic() + pause + self._settings.code_host_seconds > ends:
                    raise HostError(type(error).__name__) from error
                log.warn("the host did not answer, trying again", error, tries=f"{tried + 1} of {retries + 1}")
                self._sleep(pause)
        raise HostError(path)

    def _ask(self, path: str, etag: str, read: Callable[[Any], Reply]) -> Reply:
        headers = {"User-Agent": AGENT, **self._dialect.headers}
        if self._settings.code_host_token:
            headers["Authorization"] = f"Bearer {self._settings.code_host_token}"
        if etag:
            headers["If-None-Match"] = etag
        try:
            with self._open(Request(f"{self._address}{path}", headers=headers), timeout=self._settings.code_host_seconds) as answer:
                self._note(answer.headers)
                return read(answer)
        except HTTPError as error:
            with error:
                self._note(error.headers)
                return self._refused(error, path, etag)
        except (ValueError, RecursionError) as error:
            raise HostError("not JSON") from error

    def _refused(self, error: HTTPError, path: str, etag: str) -> Reply:
        if error.code == HTTPStatus.NOT_MODIFIED:
            return Reply(None, etag)
        if error.code >= HTTPStatus.INTERNAL_SERVER_ERROR:
            raise URLError(str(error.code)) from error
        if self._is_limit(error):
            raise LimitReached(path) from error
        raise HostError(str(error.code)) from error

    def _is_limit(self, error: HTTPError) -> bool:
        """Asked too much: in an hour, or too fast, which a host says with Retry-After or 429 while questions are left."""
        told = str(error.headers.get("Retry-After", ""))
        spent = self._left == 0 and self.seconds_left() > 0
        if error.code != HTTPStatus.TOO_MANY_REQUESTS and not (error.code == HTTPStatus.FORBIDDEN and (spent or told)):
            return False
        if told or not spent:
            self._left, self._again = 0, time.time() + (int(told) if told.isdecimal() else LIMIT_SECONDS)
        return True

    def _note(self, headers: Any) -> None:
        left, again = (headers.get(f"{self._dialect.limit}-{end}", "") for end in ("Remaining", "Reset"))
        if left.isdigit() and again.isdigit():
            self._left, self._again = int(left), float(again)
