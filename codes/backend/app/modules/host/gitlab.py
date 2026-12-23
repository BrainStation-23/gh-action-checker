"""GitLab's REST API, version 4: gitlab.com and a GitLab of your own."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Final

from app.contracts import Json
from app.enums import RunResult
from app.modules.host.facts import Dialect, Part, Request, Run, issues_told, pulls_told, run_told, runs_told, seconds_between
from app.modules.host.jobs import Job, RunPaths

RESULTS: Final[Mapping[str, RunResult]] = {
    "success": RunResult.PASSED,
    "failed": RunResult.FAILED,
    "canceled": RunResult.STOPPED,
    "skipped": RunResult.STOPPED,
    "manual": RunResult.STOPPED,
}
EVENTS: Final[Mapping[str, str]] = {"merge_request_event": "pull_request", "web": "workflow_dispatch"}
"""The same thing by the name the pages know. The others go by GitLab's own."""
UNNAMED: Final = "Pipeline"


def about(repo: Json) -> Json:
    return {
        "stars": repo.get("star_count", 0),
        "forks": repo.get("forks_count", 0),
        "branch": repo.get("default_branch") or "",
        "kilobytes": (repo.get("statistics") or {}).get("repository_size", 0) // 1024,
        "license": str((repo.get("license") or {}).get("key", "")).upper() or None,
        "created": repo.get("created_at"),
        "pushed": repo.get("last_activity_at"),
        "topics": len(repo.get("topics") or []),
        "described": bool(repo.get("description")),
    }


def _run(one: Json) -> Run:
    result = RESULTS.get(str(one.get("status")), RunResult.RUNNING)
    seconds = seconds_between(one.get("created_at"), one.get("updated_at"))
    source = str(one.get("source", ""))
    return Run(
        one.get("id", 0),
        str(one.get("name") or UNNAMED),
        EVENTS.get(source, source),
        result,
        seconds,
        str(one.get("created_at", "")),
        str(one.get("ref") or ""),
        str(one.get("sha") or ""),
        one.get("iid", 0),
    )


def runs(answer: list[Json]) -> Json:
    return runs_told([_run(one) for one in answer], len(answer))


def pulls(answer: list[Json]) -> Json:
    return pulls_told(
        [
            Request(
                one.get("state") == "opened",
                one.get("created_at"),
                one.get("merged_at"),
                merged=one.get("state") == "merged",
                comments=one.get("user_notes_count", 0),
            )
            for one in answer
        ]
    )


def issues(answer: list[Json]) -> Json:
    return issues_told(
        [Request(one.get("state") == "opened", one.get("created_at"), one.get("closed_at"), labelled=bool(one.get("labels"))) for one in answer]
    )


def one_run(answer: Json) -> Json:
    return run_told(_run(answer))


def jobs(answer: list[Json]) -> list[Job]:
    """GitLab lists the newest job first, and a job has a stage where GitHub has steps."""
    return [
        Job(
            job.get("id", 0),
            " · ".join(filter(None, (job.get("stage"), job.get("name")))),
            RESULTS.get(str(job.get("status")), RunResult.RUNNING),
            job.get("started_at"),
            seconds_between(job.get("started_at"), job.get("finished_at")),
            str((job.get("runner") or {}).get("description") or ""),
        )
        for job in reversed(answer)
    ]


GITLAB: Final = Dialect(
    parts={
        "about": Part("/projects/{id}?license=true", about),
        "runs": Part("/projects/{id}/pipelines?per_page={most}", runs),
        "pulls": Part("/projects/{id}/merge_requests?state=all&scope=all&per_page={most}", pulls),
        "issues": Part("/projects/{id}/issues?state=all&scope=all&per_page={most}", issues),
    },
    paths=RunPaths(
        run="/projects/{id}/pipelines/{run}",
        jobs="/projects/{id}/pipelines/{run}/jobs?per_page=100",
        log="/projects/{id}/jobs/{job}/trace",
        read_run=one_run,
        read_jobs=jobs,
    ),
    limit="RateLimit",
    headers={"Accept": "application/json"},
)
