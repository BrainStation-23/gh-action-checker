"""The addresses that describe the API itself: as OpenAPI, as the list of its page, and as a file for another tool."""

from __future__ import annotations

from typing import Final

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse

from app.api_upkeep import FRESH
from app.contracts import Addresses
from app.doors import LOOPBACK
from app.enums import ApiPart, CollectionName, Lang
from app.modules.apidoc.service import ApiDocs
from app.routes import Routes, reply
from app.settings import Settings
from app.support.answers import Texts, pack

SERVER: Final = "checker.example.com"
"""Stands for a server until ALLOWED_HOSTS names one."""


def _bases(request: Request, settings: Settings) -> Addresses:
    """This machine and a server. The one that was asked is known; the other is what the settings say."""
    host = request.headers.get("host", "")
    name = host.rpartition(":")[0] if host.rpartition(":")[2].isdigit() else host
    if name in LOOPBACK:
        return f"http://{host}", f"https://{next(iter(settings.allowed_hosts), SERVER)}"
    return f"http://127.0.0.1:{settings.port}", f"https://{host}"


def add_docs(app: FastAPI, routes: Routes, settings: Settings, texts: Texts) -> None:
    docs = ApiDocs(settings, texts, app.openapi)

    @routes.get("/api/openapi.json", "openapi", ApiPart.UPKEEP)
    def openapi(request: Request, lang: Lang = Lang.EN) -> JSONResponse:
        return JSONResponse(docs.openapi(lang, _bases(request, settings)))

    @routes.get("/api/endpoints", "endpoints", ApiPart.UPKEEP, 304)
    def listed(request: Request, lang: Lang = Lang.EN) -> Response:
        return reply(request, pack(docs.listed(lang, _bases(request, settings))))

    @routes.get("/api/collections/{name}", "collection", ApiPart.UPKEEP)
    def collection(request: Request, name: CollectionName, lang: Lang = Lang.EN) -> Response:
        made = docs.file(name, lang, _bases(request, settings))
        return Response(made.body, media_type=made.media, headers={**FRESH, "Content-Disposition": f'attachment; filename="{made.name}"'})
