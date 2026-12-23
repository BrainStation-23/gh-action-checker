"""GitHub's REST API, and that of a GitHub Enterprise."""

from __future__ import annotations

from typing import Final

from app.contracts import Json
from app.enums import LogMark, RunResult
from app.modules.host.facts import Dialect, Part, Request, Run, issues_told, pulls_told, run_told, runs_told, seconds_between
from app.modules.host.jobs import Job, Note, RunPaths, Step

PASSED: Final = frozenset({"success"})
FAILED: Final = frozenset({"failure", "timed_out", "startup_failure"})
LEVELS: Final = {"failure": LogMark.ERROR, "warning": LogMark.WARNING}


def _result(run: Json) -> RunResult:
    if run.get("status") != "completed":
        return RunResult.RUNNING
    said = run.get("conclusion")
    if said in PASSED:
        return RunResult.PASSED
    return RunResult.FAILED if said in FAILED else RunResult.STOPPED


def _name(run: Json) -> str:
    """The host's own jobs are named after one update each; their path says what they are."""
    if run.get("event") != "dynamic":
        return str(run.get("name") or "?")
    return str(run.get("path", "")).removeprefix("dynamic/").partition("/")[0].capitalize() or "?"


def _run(run: Json) -> Run:
    seconds = seconds_between(run.get("run_started_at"), run.get("updated_at"))
    return Run(
        run.get("id", 0),
        _name(run),
        str(run.get("event", "")),
        _result(run),
        seconds,
        str(run.get("created_at", "")),
        str(run.get("head_branch") or ""),
        str(run.get("head_sha") or ""),
        run.get("run_number", 0),
    )


def about(repo: Json) -> Json:
    return {
        "stars": repo.get("stargazers_count", 0),
        "forks": repo.get("forks_count", 0),
        "branch": repo.get("default_branch", ""),
        "kilobytes": repo.get("size", 0),
        "license": (repo.get("license") or {}).get("spdx_id"),
        "created": repo.get("created_at"),
        "pushed": repo.get("pushed_at"),
        "topics": len(repo.get("topics") or []),
        "described": bool(repo.get("description")),
    }


def runs(answer: Json) -> Json:
    listed: list[Json] = answer.get("workflow_runs", [])
    return runs_told([_run(run) for run in listed], answer.get("total_count", len(listed)))


def talk(answer: list[Json]) -> Json:
    """Pull requests and issues, which GitHub lists together."""
    pulls = [_pull(one, one["pull_request"]) for one in answer if "pull_request" in one]
    issues = [_issue(one) for one in answer if "pull_request" not in one]
    return {"pulls": pulls_told(pulls), "issues": issues_told(issues)}


def _pull(one: Json, pull: Json) -> Request:
    merged = pull.get("merged_at")
    return Request(one.get("state") == "open", one.get("created_at"), merged, merged=bool(merged), comments=one.get("comments", 0))


def _issue(one: Json) -> Request:
    return Request(one.get("state") == "open", one.get("created_at"), one.get("closed_at"), labelled=bool(one.get("labels")))


def one_run(run: Json) -> Json:
    return run_told(_run(run))


def _step(step: Json) -> Step:
    return Step(str(step.get("name", "?")), _result(step), seconds_between(step.get("started_at"), step.get("completed_at")))


def jobs(answer: Json) -> list[Job]:
    return [
        Job(
            job.get("id", 0),
            str(job.get("name", "?")),
            _result(job),
            job.get("started_at"),
            seconds_between(job.get("started_at"), job.get("completed_at")),
            ", ".join(job.get("labels") or []),
            tuple(_step(step) for step in job.get("steps") or []),
        )
        for job in answer.get("jobs", [])
    ]


def notes(answer: list[Json]) -> list[Note]:
    return [
        Note(LEVELS.get(str(one.get("annotation_level")), LogMark.NOTICE), str(one.get("message", "")), str(one.get("path") or ""), one.get("start_line") or 0)
        for one in answer
    ]


GITHUB: Final = Dialect(
    parts={
        "about": Part("/repos/{repo}", about),
        "runs": Part("/repos/{repo}/actions/runs?per_page={most}", runs),
        "talk": Part("/repos/{repo}/issues?state=all&per_page={most}", talk),
    },
    paths=RunPaths(
        run="/repos/{repo}/actions/runs/{run}",
        jobs="/repos/{repo}/actions/runs/{run}/jobs?per_page=100",
        log="/repos/{repo}/actions/jobs/{job}/logs",
        read_run=one_run,
        read_jobs=jobs,
        log_hosts=(".blob.core.windows.net", ".actions.githubusercontent.com"),
        log_signed=True,
        notes="/repos/{repo}/check-runs/{job}/annotations",
        read_notes=notes,
    ),
    limit="X-RateLimit",
    headers={"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"},
)
