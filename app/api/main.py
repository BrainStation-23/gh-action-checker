"""The results site as an app: a small API over the repo's files, and the built React pages from app/web/dist.

    uv run --no-project --with-requirements app/requirements.txt python app/api/main.py [port]

It listens on 127.0.0.1 only and answers only to a loopback Host. Sync is scripts/serve.py's own, started only by a
POST that carries the page's header.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Literal

import uvicorn
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import RequestResponseEndpoint
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

sys.path.insert(0, str(Path(__file__).resolve().parent))

from data import APP, ROOT, Answer, Source  # noqa: E402
from serve import HEADER, SYNC  # noqa: E402

DIST = APP / "web" / "dist"
LOOPBACK = ["127.0.0.1", "localhost", "[::1]"]
POLICY = (
    "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; "
    "img-src 'self' data: https://avatars.githubusercontent.com https://raw.githubusercontent.com; "
    "connect-src 'self' https://api.github.com https://raw.githubusercontent.com"
)
Lang = Literal["en", "bn"]

app = FastAPI(title="GitHub Action Checker", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=LOOPBACK, www_redirect=False)
source = Source()


@app.middleware("http")
async def headers(request: Request, call_next: RequestResponseEndpoint) -> Response:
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


@app.get("/api/sync")
def sync_state() -> JSONResponse:
    return JSONResponse(SYNC.state(), headers={"Cache-Control": "no-store"})


@app.post("/api/sync")
def sync_start(request: Request) -> JSONResponse:
    origin = request.headers.get("origin", "")
    host = origin.split("://", 1)[-1].rsplit(":", 1)[0] if origin.count(":") > 1 else origin.split("://", 1)[-1]
    if request.headers.get(HEADER) != "1" or (origin and host not in LOOPBACK):
        raise HTTPException(403)
    started = SYNC.start()
    return JSONResponse(SYNC.state(), status_code=202 if started else 409, headers={"Cache-Control": "no-store"})


@app.get("/api/docs/{key:path}")
def doc(request: Request, key: str, lang: Lang = "en") -> Response:
    return _reply(request, source.answer(key, lang))


@app.get("/api/{name}")
def page(request: Request, name: Literal["site", "results", "how", "guide", "lang"], lang: Lang = "en") -> Response:
    return _reply(request, source.answer(name, lang))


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
        raise HTTPException(503, "Build the pages first: npm ci && npm run build in app/web")
    return FileResponse(file)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=int(sys.argv[1]) if len(sys.argv) > 1 else 8770, log_level="warning")
