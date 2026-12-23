"""The addresses under /api/repos and /api/runs: one repo to look around in, and its runs while they go on."""

from __future__ import annotations

from typing import Annotated

from fastapi import HTTPException, Query, Request, Response

from app.contracts import Asking, RepoSource, RunSource
from app.enums import ApiPart, RepoPart
from app.routes import Routes, reply

Page = Annotated[int, Query(ge=1, le=9999)]
Per = Annotated[int, Query(ge=1, le=100)]
BARE = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
"""A picture may be an SVG from a learner's repo: opened on its own it can run nothing."""


def add_repos(routes: Routes, repos: RepoSource) -> None:
    @routes.get("/api/repos/{learner}/raw", "repo_raw", ApiPart.REPOS, 404, 503)
    def raw(learner: str, ref: str, path: str) -> Response:
        found = repos.picture(learner, Asking(ref=ref, path=path))
        if found is None:
            raise HTTPException(404)
        return Response(found.body, media_type=found.media, headers={"Cache-Control": "private, max-age=3600", "X-Own-Policy": BARE})

    @routes.get("/api/repos/{learner}/{part}", "repo_part", ApiPart.REPOS, 304, 404, 503)
    def look(
        request: Request,
        learner: str,
        part: RepoPart,
        ref: str = "",
        path: str = "",
        base: str = "",
        q: str = "",
        page: Page = 1,
        per: Per = 30,
    ) -> Response:
        return reply(request, repos.look(learner, part, Asking(ref, path, base, q.strip(), page, per)))

    @routes.get("/api/growth/{learner}", "growth", ApiPart.REPOS, 304, 404, 422)
    def growth(request: Request, learner: str, ref: str = "") -> Response:
        return reply(request, repos.grown(learner, ref))


def add_runs(routes: Routes, runs: RunSource) -> None:
    @routes.get("/api/runs/{learner}", "runs_newest", ApiPart.RUNS, 304, 404)
    def newest(request: Request, learner: str) -> Response:
        return reply(request, runs.newest(learner))

    @routes.get("/api/runs/{learner}/{run}", "run_one", ApiPart.RUNS, 304, 404)
    def one(request: Request, learner: str, run: int) -> Response:
        return reply(request, runs.one(learner, run))

    @routes.get("/api/runs/{learner}/jobs/{job}/log", "run_log", ApiPart.RUNS, 304, 404)
    def log(request: Request, learner: str, job: int) -> Response:
        return reply(request, runs.log(learner, job))
