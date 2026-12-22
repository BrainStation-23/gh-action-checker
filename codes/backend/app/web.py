"""The web app: headers, the API and the built pages. It answers only to a loopback Host."""

from __future__ import annotations

from typing import Final

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from serve import HEADER, SYNC
from starlette.middleware.base import RequestResponseEndpoint
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.contracts import Answer, PageSource
from app.enums import Lang, PageName
from app.settings import ROOT, Settings

DIST: Final = ROOT / "codes" / "frontend" / "dist"
LOOPBACK: Final = ("127.0.0.1", "localhost", "[::1]")
FRESH: Final = {"Cache-Control": "no-store"}
POLICY: Final = (
    "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; "
    "img-src 'self' data: https://avatars.githubusercontent.com https://raw.githubusercontent.com; "
    "connect-src 'self' https://api.github.com https://raw.githubusercontent.com"
)


async def _headers(request: Request, call_next: RequestResponseEndpoint) -> Response:
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = POLICY
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    hashed = request.url.path.startswith("/assets/")
    response.headers.setdefault("Cache-Control", "public, max-age=31536000, immutable" if hashed else "no-cache")
    return response


def _reply(request: Request, answer: Answer | None) -> Response:
    if answer is None:
        raise HTTPException(404)
    shared = {"ETag": answer.etag, "Vary": "Accept-Encoding"}
    if request.headers.get("if-none-match") == answer.etag:
        return Response(status_code=304, headers=shared)
    if "gzip" not in request.headers.get("accept-encoding", ""):
        return Response(answer.body, media_type="application/json", headers=shared)
    return Response(answer.packed, media_type="application/json", headers={**shared, "Content-Encoding": "gzip"})


def _own_page(request: Request) -> bool:
    """A POST from this site's page: it carries the page's header, and an Origin on this machine if it has one."""
    origin = request.headers.get("origin", "").partition("://")[2]
    host = origin.rpartition(":")[0] if ":" in origin and not origin.endswith("]") else origin
    return request.headers.get(HEADER) == "1" and (not origin or host in LOOPBACK)


def _add_sync(app: FastAPI) -> None:
    """scripts/serve.py's own Sync. It writes files, so SYNC=off leaves it out where they are read-only."""

    @app.get("/api/sync")
    def sync_state() -> JSONResponse:
        return JSONResponse(SYNC.state(), headers=FRESH)

    @app.post("/api/sync")
    def sync_start(request: Request) -> JSONResponse:
        if not _own_page(request):
            raise HTTPException(403)
        started = SYNC.start()
        return JSONResponse(SYNC.state(), status_code=202 if started else 409, headers=FRESH)


def _add_api(app: FastAPI, source: PageSource) -> None:
    @app.get("/api/docs/{key:path}")
    def doc(request: Request, key: str, lang: Lang = Lang.EN) -> Response:
        return _reply(request, source.answer(key, lang))

    @app.get("/api/{name}")
    def page(request: Request, name: PageName, lang: Lang = Lang.EN) -> Response:
        return _reply(request, source.answer(name, lang))


def _add_pages(app: FastAPI) -> None:
    app.mount("/stacks", StaticFiles(directory=ROOT / "docs" / "assets" / "stacks"), name="stacks")
    app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")

    @app.get("/{path:path}")
    def web(path: str) -> FileResponse:
        """A built file by its exact name, else the page itself: React reads the address."""
        if path.startswith("api/"):
            raise HTTPException(404)
        named = {file.name: file for file in DIST.glob("*") if file.is_file() and not file.name.startswith(".")}
        file = named.get(path, DIST / "index.html")
        if not file.is_file():
            raise HTTPException(503, "Build the pages first: make web")
        return FileResponse(file)


def create_app(settings: Settings, source: PageSource) -> FastAPI:
    app = FastAPI(title="GitHub Action Checker", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(LOOPBACK), www_redirect=False)
    app.middleware("http")(_headers)
    if settings.sync:
        _add_sync(app)
    _add_api(app, source)
    _add_pages(app)
    return app
