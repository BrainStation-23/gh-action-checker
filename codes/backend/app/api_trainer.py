"""The addresses under /api/trainer: which repos hold the same lines, a trainer's notes, and how the alerts stand."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, StringConstraints

from app.contracts import AlertSource, AlikeSource, NoteSource
from app.doors import for_trainers, own_page
from app.enums import ApiPart
from app.routes import Routes, reply
from app.settings import Settings
from app.support.answers import pack

FRESH = {"Cache-Control": "no-store"}

type Id = Annotated[str, StringConstraints(max_length=120, min_length=1)]
type Said = Annotated[str, StringConstraints(max_length=2000, min_length=1, strip_whitespace=True)]


class NewNote(BaseModel):
    """What a trainer writes about a learner."""

    model_config = ConfigDict(extra="forbid")
    learner: Id
    text: Said


@dataclass(frozen=True, slots=True)
class TrainerSources:
    notes: NoteSource
    alerts: AlertSource
    alike: AlikeSource | None = None


def add_trainer(routes: Routes, settings: Settings, sources: TrainerSources) -> None:
    trainer = for_trainers(settings)
    _add_alike(routes, settings, sources.alike)
    _add_notes(routes, settings, sources.notes)

    @routes.get("/api/trainer/alerts", "alerts", ApiPart.TRAINER, 401, 404, 429)
    def alerts(request: Request) -> JSONResponse:
        trainer(request)
        return JSONResponse(sources.alerts.state(), headers=FRESH)


def _add_alike(routes: Routes, settings: Settings, alike: AlikeSource | None) -> None:
    trainer = for_trainers(settings)

    @routes.get("/api/trainer/alike", "alike", ApiPart.TRAINER, 304, 401, 404, 429)
    def every(request: Request) -> Response:
        trainer(request)
        return reply(request, pack(alike.alike()) if alike else None)

    @routes.get("/api/trainer/alike/{learner}/{other}", "alike_pair", ApiPart.TRAINER, 304, 401, 404, 429, 503)
    def pair(request: Request, learner: str, other: str) -> Response:
        trainer(request)
        return reply(request, alike.beside(learner, other) if alike else None)


def _add_notes(routes: Routes, settings: Settings, notes: NoteSource) -> None:
    trainer = for_trainers(settings)

    @routes.get("/api/trainer/notes", "notes", ApiPart.TRAINER, 401, 404, 429)
    def every(request: Request) -> JSONResponse:
        trainer(request)
        return JSONResponse({"notes": notes.every()}, headers=FRESH)

    @routes.post("/api/trainer/notes", "note_add", ApiPart.TRAINER, 401, 403, 404, 413, 422, 429)
    def add(request: Request, note: NewNote) -> JSONResponse:
        own_page(request, settings)
        trainer(request)
        made = notes.add(note.learner, note.text)
        if made is None:
            raise HTTPException(404)
        return JSONResponse(made, headers=FRESH)

    @routes.post("/api/trainer/notes/{note}/remove", "note_remove", ApiPart.TRAINER, 401, 403, 404, 429, status=204)
    def remove(request: Request, note: str) -> Response:
        own_page(request, settings)
        trainer(request)
        if not notes.remove(note):
            raise HTTPException(404)
        return Response(status_code=204, headers=FRESH)
