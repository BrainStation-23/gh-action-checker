"""Every address under /api. Its words are the keys `api.*` of resources/lang, so the API's own page speaks both languages."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Final

from fastapi import FastAPI, HTTPException, Request, Response

from app.api_docs import add_docs
from app.api_documents import add_documents
from app.api_repos import add_repos, add_runs
from app.api_trainer import TrainerSources, add_trainer
from app.api_upkeep import add_upkeep
from app.contracts import BadQuestion, DocumentSource, IndexSource, PageSource, PastSource, Refresh, ReportSource, RepoSource, RunSource
from app.enums import ApiPart, DigestName, ExportFormat, Lang, PageName, ReportName
from app.routes import Routes, reply, saved_as
from app.settings import Settings
from app.shown import UNSEEN, Shown, shown_to
from app.support.answers import Texts
from app.support.health import Probe

NARROW: Final = ("q", "unseen", "is.{column}", "not.{column}", "min.{column}", "max.{column}", "from", "to", "sort", "page", "per", "board", "cols", "group", "split", "measure")
"""What a report may be asked besides its language: app/modules/reports/query.py reads them."""


@dataclass(frozen=True, slots=True)
class Sources:
    """Everything the addresses answer from. What is None is left out of the API."""

    pages: PageSource
    reports: ReportSource
    documents: DocumentSource
    index: IndexSource
    repos: RepoSource | None = None
    runs: RunSource | None = None
    refresh: Refresh | None = None
    past: PastSource | None = None
    trainer: TrainerSources | None = None


def _add_reports(routes: Routes, reports: ReportSource, shown: Shown) -> None:
    @routes.get("/api/reports/{name}", "report", ApiPart.REPORTS, 304, 422, also=NARROW)
    def report(request: Request, name: ReportName, lang: Lang = Lang.EN) -> Response:
        return reply(request, reports.page(name, lang, request.query_params.multi_items()))

    @routes.get("/api/reports/{name}/file.{form}", "report_file", ApiPart.REPORTS, 403, 422, also=NARROW)
    def report_file(request: Request, name: ReportName, form: ExportFormat, lang: Lang = Lang.EN) -> Response:
        return saved_as(reports.file(name, lang, shown(request), form))


def _add_digests(routes: Routes, reports: ReportSource, shown: Shown) -> None:
    @routes.get("/api/digests/{name}", "digest", ApiPart.REPORTS, 304, 404)
    def digest(request: Request, name: DigestName, of: str = "", lang: Lang = Lang.EN) -> Response:
        return reply(request, reports.digest(name, lang, of))

    @routes.get("/api/digests/{name}/file.{form}", "digest_file", ApiPart.REPORTS, 403, 404, also=(UNSEEN,))
    def digest_file(request: Request, name: DigestName, form: ExportFormat, of: str = "", lang: Lang = Lang.EN) -> Response:
        shown(request)
        file = reports.digest_file(name, lang, of, form)
        if not file:
            raise HTTPException(404)
        return saved_as(file)


def _add_bundle(routes: Routes, reports: ReportSource, shown: Shown) -> None:
    known = {name.value: name for name in ReportName}

    @routes.get("/api/bundle/file.{form}", "bundle_file", ApiPart.REPORTS, 403, 422, also=("q", UNSEEN, "is.{column}", "not.{column}", "from", "to"))
    def bundle(request: Request, form: ExportFormat, names: str, lang: Lang = Lang.EN) -> Response:
        """`names` lists the reports, with a comma between."""
        asked = [(name, value) for name, value in shown(request) if name != "names"]
        wanted = [known.get(name) for name in names.split(",")]
        found = [name for name in wanted if name]
        if len(found) < len(wanted):
            raise BadQuestion("report")
        return saved_as(reports.bundle(found, lang, asked, form))


def _add_pages(routes: Routes, source: PageSource) -> None:
    @routes.get("/api/docs/{key:path}", "doc", ApiPart.PAGES, 304, 404)
    def doc(request: Request, key: str, lang: Lang = Lang.EN) -> Response:
        return reply(request, source.answer(key, lang))

    @routes.get("/api/{name}", "page", ApiPart.PAGES, 304, 404)
    def page(request: Request, name: PageName, lang: Lang = Lang.EN) -> Response:
        return reply(request, source.answer(name, lang))


def _add_past(routes: Routes, past: PastSource) -> None:
    @routes.get("/api/past/{learner}", "past_one", ApiPart.PAGES, 304, 404)
    def one(request: Request, learner: str, lang: Lang = Lang.EN) -> Response:
        return reply(request, past.one(learner, lang))


def _add_search(routes: Routes, index: IndexSource) -> None:
    @routes.get("/api/search", "search", ApiPart.PAGES, 304)
    def search(request: Request, lang: Lang = Lang.EN) -> Response:
        return reply(request, index.answer(lang))


def add_api(app: FastAPI, settings: Settings, sources: Sources, probes: Sequence[Probe]) -> None:
    texts = Texts(settings)
    routes = Routes(app, texts(Lang.EN))
    add_upkeep(routes, settings, probes, sources.refresh)
    shown = shown_to(settings)
    _add_reports(routes, sources.reports, shown)
    _add_digests(routes, sources.reports, shown)
    _add_bundle(routes, sources.reports, shown)
    add_documents(routes, sources.documents, shown)
    _add_search(routes, sources.index)
    if sources.repos:
        add_repos(routes, sources.repos)
    if sources.runs:
        add_runs(routes, sources.runs)
    if sources.past:
        _add_past(routes, sources.past)
    if sources.trainer:
        add_trainer(routes, settings, sources.trainer)
    if settings.api_docs:
        add_docs(app, routes, settings, texts)
    _add_pages(routes, sources.pages)
