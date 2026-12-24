"""The addresses that look after the site: is it up, sync, read again, and what broke on a page."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Annotated, Final

from fastapi import HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from serve import HEADER, SYNC

from app.contracts import Refresh
from app.enums import ApiPart, LogOutcome, PageFault
from app.routes import Routes
from app.settings import Settings
from app.support.health import Health, Probe
from app.support.journal import NUMBER, Journal
from app.support.rounds import Few

LOOPBACK: Final = ("127.0.0.1", "localhost", "[::1]")
FRESH: Final = {"Cache-Control": "no-store"}
FAULTS_A_MINUTE: Final = 30
log = Journal("page")

type Short = Annotated[str, StringConstraints(max_length=80)]
type Long = Annotated[str, StringConstraints(max_length=400)]
type Asked = Annotated[str, StringConstraints(max_length=200, pattern=r"^(/api/[^\s?#]*)?$")]
type Number = Annotated[str, StringConstraints(pattern=rf"^({NUMBER.pattern})?$")]


class Broken(BaseModel):
    """What a page tells of something that broke in the browser: what, where, when and why. It names nobody."""

    model_config = ConfigDict(extra="forbid")
    card: Short
    page: Short
    why: Long
    build: Short = ""
    kind: PageFault = PageFault.CARD
    trouble: Short = ""
    """What kept a card from being shown: a CardTrouble."""
    asked: Asked = ""
    """The address that failed, without its query: that may hold a name."""
    status: int = Field(default=0, ge=0, le=599)
    took_ms: int = Field(default=0, ge=0, le=3_600_000)
    request_id: Number = ""
    source: Short = ""
    """The file, line and column of the script."""
    lang: Short = ""
    screen: Short = ""


TOLD: Final = {
    PageFault.CARD: "a part of a page broke",
    PageFault.QUESTION: "a page got no answer",
    PageFault.SCRIPT: "a script of a page broke",
    PageFault.PROMISE: "a script of a page broke while it waited",
}


def _of_page(broken: Broken) -> dict[str, object]:
    """The words of its line. It carries the number of the question that failed, so both sides are found together."""
    number = {"request_id": broken.request_id} if broken.request_id else {}
    return {
        "who": "browser",
        "outcome": LogOutcome.FAILED.value,
        "error": broken.trouble,
        "status": broken.status or None,
        "page": broken.page,
        "card": broken.card,
        "route": broken.asked,
        "source": broken.source,
        "took_ms": broken.took_ms or None,
        "browser": {"build": broken.build, "lang": broken.lang, "screen": broken.screen},
        **number,
    }


def _own_page(request: Request, settings: Settings) -> None:
    """A POST from this site's page carries the page's header, and an Origin of this site if it has one."""
    origin = request.headers.get("origin", "").partition("://")[2]
    host = origin.rpartition(":")[0] if ":" in origin and not origin.endswith("]") else origin
    if request.headers.get(HEADER) != "1" or (origin and host not in (*LOOPBACK, *settings.allowed_hosts)):
        raise HTTPException(403)


def _add_sync(routes: Routes, settings: Settings) -> None:
    """scripts/serve.py's own Sync. It writes files, so SYNC=off leaves it out where they are read-only."""
    if not settings.sync:

        @routes.get("/api/sync", "sync_off", ApiPart.UPKEEP, status=204)
        def sync_off() -> None:
            """No content tells the page to leave its Sync button out."""

        return

    @routes.get("/api/sync", "sync_state", ApiPart.UPKEEP)
    def sync_state() -> JSONResponse:
        return JSONResponse(SYNC.state(), headers=FRESH)

    @routes.post("/api/sync", "sync_start", ApiPart.UPKEEP, 403, 409, status=202)
    def sync_start(request: Request) -> JSONResponse:
        _own_page(request, settings)
        started = SYNC.start()
        return JSONResponse(SYNC.state(), status_code=202 if started else 409, headers=FRESH)


def _add_refresh(routes: Routes, settings: Settings, refresh: Refresh) -> None:
    @routes.get("/api/refresh", "refresh_state", ApiPart.UPKEEP)
    def reading() -> JSONResponse:
        return JSONResponse({"reading": refresh.reading}, headers=FRESH)

    @routes.post("/api/refresh", "refresh", ApiPart.UPKEEP, 403, 429, status=202)
    def again(request: Request, due: bool = False) -> Response:
        """`due`: only what was not read for a while. A page that syncs by itself asks this at every turn."""
        _own_page(request, settings)
        if due:
            refresh.if_due()
        elif not refresh.now():
            raise HTTPException(429, headers={"Retry-After": str(settings.refresh_seconds)})
        return Response(status_code=202, headers=FRESH)


def _add_faults(routes: Routes, settings: Settings) -> None:
    few = Few(FAULTS_A_MINUTE, 60)

    @routes.post("/api/faults", "fault", ApiPart.UPKEEP, 403, 413, 429, status=204)
    def fault(request: Request, broken: Broken) -> Response:
        _own_page(request, settings)
        if not few():
            raise HTTPException(429, headers={"Retry-After": "60"})
        log.warn(TOLD[broken.kind], broken.why, **_of_page(broken))
        return Response(status_code=204)


def _add_health(routes: Routes, health: Health) -> None:
    def answer(*, needed_only: bool) -> JSONResponse:
        found = health(needed_only=needed_only)
        return JSONResponse(found, status_code=200 if found["ok"] else 503, headers=FRESH)

    @routes.get("/api/health", "health", ApiPart.UPKEEP, 503)
    def every_part() -> JSONResponse:
        return answer(needed_only=False)

    @routes.get("/api/health/live", "health_live", ApiPart.UPKEEP)
    def live() -> JSONResponse:
        """Looks at nothing: that it answers is the answer."""
        return JSONResponse({"ok": True}, headers=FRESH)

    @routes.get("/api/health/ready", "health_ready", ApiPart.UPKEEP, 503)
    def ready() -> JSONResponse:
        return answer(needed_only=True)


def add_upkeep(routes: Routes, settings: Settings, probes: Sequence[Probe], refresh: Refresh | None) -> None:
    _add_health(routes, Health(probes))
    _add_sync(routes, settings)
    if refresh:
        _add_refresh(routes, settings, refresh)
    _add_faults(routes, settings)
