"""How an address is added to the API and how it answers, shared by every group of them."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response

from app.contracts import Answer, File, Json
from app.enums import ApiPart, HttpMethod, ParamPlace
from app.support.endpoints import SAID

type Route = Callable[[Callable[..., Any]], Callable[..., Any]]


class Routes:
    """Adds a route with the name and the words it is described by."""

    def __init__(self, app: FastAPI, said: Mapping[str, str]) -> None:
        self._app = app
        self._words = said

    def get(self, path: str, key: str, part: ApiPart, *codes: int, status: int = 200, also: Sequence[str] = ()) -> Route:
        return self._add(HttpMethod.GET, path, key, part, codes, status, also)

    def post(self, path: str, key: str, part: ApiPart, *codes: int, status: int = 200) -> Route:
        return self._add(HttpMethod.POST, path, key, part, codes, status)

    def _add(self, method: HttpMethod, path: str, key: str, part: ApiPart, codes: Sequence[int], status: int, also: Sequence[str] = ()) -> Route:
        said = self._words
        return self._app.api_route(
            path,
            methods=[method.value],
            operation_id=key,
            tags=[part],
            summary=said[f"{SAID}{key}"],
            description=said[f"{SAID}{key}.text"],
            status_code=status,
            responses={code: {"description": said[f"api.code.{code}"]} for code in codes},
            openapi_extra={"parameters": [self._param(name) for name in also]} if also else None,
        )

    def _param(self, name: str) -> Json:
        return {"name": name, "in": ParamPlace.QUERY.value, "required": False, "description": self._words[f"api.in.{name}"], "schema": {"type": "string"}}


def reply(request: Request, answer: Answer | None) -> Response:
    if answer is None:
        raise HTTPException(404)
    shared = {"ETag": answer.etag, "Vary": "Accept-Encoding"}
    if request.headers.get("if-none-match") == answer.etag:
        return Response(status_code=304, headers=shared)
    if "gzip" not in request.headers.get("accept-encoding", ""):
        return Response(answer.body, media_type="application/json", headers=shared)
    return Response(answer.packed, media_type="application/json", headers={**shared, "Content-Encoding": "gzip"})


def saved_as(made: File) -> Response:
    """A file to keep. It is made anew each time, so nobody holds on to an old one."""
    return Response(made.body, media_type=made.media, headers={"Cache-Control": "no-store", "Content-Disposition": f'attachment; filename="{made.name}"'})
