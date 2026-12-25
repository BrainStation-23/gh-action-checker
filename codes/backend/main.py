"""Starts the results site: `make api`, or the container's own command.

It listens on 127.0.0.1. In a container HOST is 0.0.0.0 and Docker publishes the port on 127.0.0.1.
"""

from __future__ import annotations

import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path
from typing import Final

import uvicorn

BACKEND = Path(__file__).resolve().parent
sys.path[:0] = [str(BACKEND), str(BACKEND.parent.parent / "scripts")]

import serve
from app.api import Sources
from app.api_trainer import TrainerSources
from app.enums import SitePart
from app.modules.activity.git import git_version
from app.modules.activity.past import Past
from app.modules.activity.service import Activity
from app.modules.host.client import HostApi
from app.modules.host.dialects import DIALECTS
from app.modules.host.runs import HostRuns
from app.modules.host.service import HostNews
from app.modules.reports.documents.service import Documents
from app.modules.reports.service import Reports
from app.modules.search.service import Index
from app.modules.site.source import Source
from app.modules.trainer.alerts import Alerts
from app.modules.trainer.notes import Notes
from app.modules.trainer.ways import ways_of
from app.settings import Settings, misread
from app.support.answers import Texts, look
from app.support.channels import Channels
from app.support.health import Found, Probe, disk
from app.support.journal import Journal, open_journal
from app.support.reading import READER
from app.support.rounds import Again, Rounds
from app.support.stores import Store, open_store
from app.web import create_app, pages_built

log = Journal("site")
MOST_AT_ONCE: Final = 200
"""Connections open at a time; one more gets 503, so a crowd cannot fill the memory."""


def _logged(channels: Channels) -> Found:
    lost = channels.lost()
    return Found(not lost, ", ".join(f"{one}: {why}" for one, why in lost.items()) or ", ".join(channels.ways))


def _kept(store: Store) -> Found:
    store.check()
    return Found(True, store.key)


def probes(settings: Settings, source: Source, followed: Sequence[Activity | HostNews], store: Store, channels: Channels) -> list[Probe]:
    host, asked = settings.code_host.key, settings.activity + settings.code_host_read
    of_repos = [
        Probe(SitePart.HISTORY, False, lambda: Found(len(followed) == asked and all(one.running and one.ready for one in followed)), "a reader stopped or did not start"),
        Probe(SitePart.CODE_HOST, False, lambda: Found(all(one.online for one in followed), host), "the last question got no answer"),
    ]
    return [
        Probe(SitePart.PAGES, True, lambda: Found(pages_built()), "the pages are not built"),
        Probe(SitePart.FILES, True, lambda: Found(source.ready()), "no module with results can be read"),
        *(of_repos if asked else []),
        Probe(SitePart.STORE, False, lambda: _kept(store)),
        Probe(SitePart.LOG, False, lambda: _logged(channels), "a channel does not write"),
        Probe(SitePart.DISK, False, lambda: disk(settings.cache_dir, settings.disk_free_bytes), "less room than DISK_FREE_MB"),
        *([Probe(SitePart.GIT, False, lambda: Found(True, git_version()))] if settings.activity else []),
    ]


def host_of(settings: Settings, store: Store) -> tuple[HostNews | None, HostRuns | None]:
    if not settings.code_host_read:
        return None, None
    dialect = DIALECTS.get(settings.code_host.speaks)
    if not dialect:
        log.warn("the code host is not asked", "nothing here speaks its kind of API", speaks=settings.code_host.speaks)
        return None, None
    api = HostApi(settings, dialect)
    news = HostNews(settings, dialect, api, store, look()["repo"])
    return news, HostRuns(settings, dialect, api, store, news.repo_of, news.own_runs)


def start_sync() -> None:
    if not serve.SYNC.start():
        log.note("no sync was started", "one is already running")


def sync_of(settings: Settings) -> Rounds | None:
    """Sync by the clock, when SYNC_MINUTES asks for it."""
    serve.STEP_SECONDS = settings.sync_seconds
    if not settings.sync or not settings.sync_minutes:
        return None
    return Rounds("sync", settings.sync_minutes, lambda _: start_sync())


def main() -> None:
    settings = Settings.read()
    if len(sys.argv) > 1:
        settings = replace(settings, port=int(sys.argv[1]))
    channels, store = open_journal(settings), open_store(settings)
    for name in misread():
        log.warn("a setting was not understood", "it is none of its choices, so the usual one is used", setting=name)
    for fault in READER.faults():
        log.warn("a file was broken at the start", fault.kind.value, file=fault.place, at=fault.position or "", hint=fault.instead.value)
    activity = Activity(settings) if settings.activity else None
    news, runs = host_of(settings, store)
    past = Past(settings, look()["repo"]) if settings.activity else None
    source = Source(settings, activity, news, past=past)
    source.warm()
    for worker in (activity, news, past, sync_of(settings)):
        if worker:
            worker.start()
    texts = Texts(settings)
    alerts = Alerts(settings, texts, source, ways_of(settings))
    if alerts.on:
        Rounds("alerts", settings.alert_minutes, alerts.look).start()
    reports = Reports(texts, source, activity, news)
    followed = [one for one in (activity, news) if one]
    sources = Sources(
        pages=source,
        reports=reports,
        documents=Documents(texts, source),
        index=Index(store, source, texts, settings),
        repos=activity,
        runs=runs,
        refresh=Again(settings.refresh_seconds, [*followed, *([past] if past else [])]) if followed else None,
        past=past,
        trainer=TrainerSources(Notes(settings.trainer_dir, source.learners), alerts, activity),
    )
    app = create_app(settings, sources, probes(settings, source, followed, store, channels))
    where = f"{settings.host}:{settings.port}"
    log.note("the site starts", "it was asked to", address=where, repos="read" if activity else "off", host="asked" if news else "off")
    uvicorn.run(
        app,
        host=settings.host,
        port=settings.port,
        limit_concurrency=MOST_AT_ONCE,
        log_config=None,
        log_level="warning",
        access_log=False,
        server_header=False,
    )
    log.note("the site stops", "it was told to", address=where)


if __name__ == "__main__":
    main()
