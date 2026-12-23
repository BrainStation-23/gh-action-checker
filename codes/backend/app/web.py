"""The web app: headers and the built pages around the API. It answers to a loopback Host, and to those in ALLOWED_HOSTS."""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Sequence
from typing import Final

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import RequestResponseEndpoint
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import Sources, add_api
from app.api_upkeep import LOOPBACK
from app.contracts import BadQuestion, NoAnswer
from app.enums import Lang
from app.settings import DIST, Settings
from app.support.answers import Texts
from app.support.codehost import CodeHost
from app.support.health import Probe
from app.watch import Watch, refused, unanswered

KEPT: Final = {"/assets/": "public, max-age=31536000, immutable", "/logos/": "public, max-age=86400"}
"""Folders of built files and how long a browser may keep one: a name in assets changes with its content."""
OWN_POLICY: Final = "X-Own-Policy"
"""Set by a route whose answer needs a stricter policy than a page."""
ALWAYS: Final = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
}


def policy(host: CodeHost) -> str:
    """Scripts from here only; the code host is the one other place a page may ask."""
    return "; ".join(
        (
            "default-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "object-src 'none'",
            "base-uri 'none'",
            "frame-ancestors 'none'",
            "form-action 'self'",
            " ".join(("img-src 'self' data:", *host.pictures())),
            " ".join(("connect-src 'self'", *host.asked())),
        )
    )


def _with_headers(host: CodeHost) -> Callable[[Request, RequestResponseEndpoint], Awaitable[Response]]:
    fixed = {**ALWAYS, "Content-Security-Policy": policy(host)}

    async def add(request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        response.headers.update(fixed)
        if OWN_POLICY in response.headers:
            response.headers["Content-Security-Policy"] = response.headers[OWN_POLICY]
            del response.headers[OWN_POLICY]
        path = request.url.path
        response.headers.setdefault("Cache-Control", next((kept for start, kept in KEPT.items() if path.startswith(start)), "no-cache"))
        if path.startswith("/api/"):
            response.headers["X-Pages"] = pages_mark()
        return response

    return add


def pages_built() -> bool:
    return (DIST / "index.html").is_file()


def pages_mark() -> str:
    """Changes with every build of the pages, so an open page learns that a newer one is here."""
    built = DIST / "index.html"
    return f"{built.stat().st_mtime_ns:x}" if built.is_file() else ""


def _add_pages(app: FastAPI) -> None:
    for folder in KEPT:
        app.mount(folder.rstrip("/"), StaticFiles(directory=DIST / folder.strip("/"), check_dir=False), name=folder.strip("/"))

    @app.get("/{path:path}", include_in_schema=False)
    def web(path: str) -> FileResponse:
        """A built file by its exact name, else the page itself: React reads the address."""
        if path.startswith("api/"):
            raise HTTPException(404)
        named = {file.name: file for file in DIST.glob("*") if file.is_file() and not file.name.startswith(".")}
        file = named.get(path, DIST / "index.html")
        if not file.is_file():
            raise HTTPException(503, "Build the pages first: make web")
        return FileResponse(file)


def create_app(settings: Settings, sources: Sources, probes: Sequence[Probe]) -> FastAPI:
    app = FastAPI(title=Texts(settings).names(Lang.EN)["app"], version="1", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[*LOOPBACK, *settings.allowed_hosts], www_redirect=False)
    app.add_middleware(Watch, slow_ms=settings.log_slow_ms)
    app.middleware("http")(_with_headers(settings.code_host))
    app.add_exception_handler(BadQuestion, refused)
    app.add_exception_handler(NoAnswer, unanswered)
    add_api(app, settings, sources, probes)
    _add_pages(app)
    return app
