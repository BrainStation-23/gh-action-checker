"""The web app: headers and the built pages around the API. It answers to a loopback Host, and to those in ALLOWED_HOSTS."""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Sequence
from typing import Annotated, Any, Final

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse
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

GROUND: Final = "#eff0f1"
"""--ground of the light theme: the screen of the installed app wears it until the page is there."""
SHORTCUTS: Final = {"results": "nav.results", "reports": "nav.report", "guide": "nav.sign"}
"""Pages in the menu of the installed app's icon, and the word for each."""
INDEX: Final = "index.html"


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
    return (DIST / INDEX).is_file()


def pages_mark() -> str:
    """Changes with every build of the pages, so an open page learns that a newer one is here."""
    try:
        return f"{(DIST / INDEX).stat().st_mtime_ns:x}"
    except OSError:
        return ""


def install_card(texts: Texts, lang: Lang) -> dict[str, Any]:
    """What a browser asks before it installs the site as an app. The id keeps it one app in both languages."""
    said = texts(lang)
    icons = (("icon-192.png", 192, "any"), ("icon-512.png", 512, "any"), ("icon-maskable.png", 512, "maskable"))
    return {
        "id": "/",
        "name": said["app"],
        "short_name": said["app"],
        "description": said["app.about"],
        "lang": lang,
        "dir": "ltr",
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
        "theme_color": GROUND,
        "background_color": GROUND,
        "icons": [{"src": f"/{name}", "sizes": f"{size}x{size}", "type": "image/png", "purpose": purpose} for name, size, purpose in icons],
        "shortcuts": [{"name": said[word], "url": f"/{page}"} for page, word in SHORTCUTS.items()],
    }


def _add_pages(app: FastAPI, texts: Texts) -> None:
    for folder in KEPT:
        app.mount(folder.rstrip("/"), StaticFiles(directory=DIST / folder.strip("/"), check_dir=False), name=folder.strip("/"))

    @app.get("/manifest.webmanifest", include_in_schema=False)
    def manifest(lang: Annotated[Lang, Query()] = Lang.EN) -> JSONResponse:
        return JSONResponse(install_card(texts, lang), media_type="application/manifest+json")

    @app.get("/{path:path}", include_in_schema=False)
    def web(path: str) -> FileResponse:
        """A built file by its exact name, else the page itself: React reads the address."""
        if path.startswith("api/"):
            raise HTTPException(404)
        named = {file.name: file for file in DIST.glob("*") if file.is_file() and not file.name.startswith(".")}
        file = named.get(path, DIST / INDEX)
        if not file.is_file():
            raise HTTPException(503, "Build the pages first: make web")
        return FileResponse(file)


def create_app(settings: Settings, sources: Sources, probes: Sequence[Probe]) -> FastAPI:
    texts = Texts(settings)
    app = FastAPI(title=texts.names(Lang.EN)["app"], version="1", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[*LOOPBACK, *settings.allowed_hosts], www_redirect=False)
    app.add_middleware(Watch, slow_ms=settings.log_slow_ms)
    app.middleware("http")(_with_headers(settings.code_host))
    app.add_exception_handler(BadQuestion, refused)
    app.add_exception_handler(NoAnswer, unanswered)
    add_api(app, settings, sources, probes)
    _add_pages(app, texts)
    return app
