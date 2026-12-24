"""What a host's answers about a repo come down to, in one shape for every host. Only counts and times are kept: no title,
no name of a person."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from statistics import median
from typing import Any, Final

from app.contracts import Json, Share
from app.enums import RunResult
from app.modules.host.jobs import RunPaths
from app.support.say import here

SHA: Final = 10
HELD: Final = "every_run"
"""All the runs that were read, as they are kept; the page calls them `last`."""
WORKFLOWS: Final = 8


@dataclass(frozen=True, slots=True)
class Part:
    """One question about a repo and what is kept of its answer. {repo} is owner/name, {id} the same as one word."""

    path: str
    keep: Callable[[Any], Json]


@dataclass(frozen=True, slots=True)
class Dialect:
    """How the API of a kind of host is asked and read. A new kind is one of these, named in dialects.py."""

    parts: Mapping[str, Part]
    """By what they tell: about, runs, pulls, issues; `talk` holds the last two when the host lists them together."""
    paths: RunPaths
    limit: str
    """What the headers about the limit start with."""
    headers: Mapping[str, str] = field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class Run:
    id: int
    name: str
    event: str
    result: RunResult
    seconds: int | None
    started: str
    branch: str = ""
    sha: str = ""
    number: int = 0


@dataclass(frozen=True, slots=True)
class Request:
    """A pull request or an issue."""

    is_open: bool
    start: str | None
    end: str | None
    merged: bool = False
    comments: int = 0
    labelled: bool = False


def seconds_between(start: str | None, end: str | None) -> int | None:
    if not start or not end:
        return None
    return max(0, round((datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds()))


def _middle(values: Iterable[int | None]) -> int | None:
    known = [value for value in values if value is not None]
    return round(median(known)) if known else None


def _typical(found: Iterable[Run]) -> int | None:
    """How long half of the runs took less than. One that was stopped, or still goes on, says nothing of it."""
    return _middle(run.seconds for run in found if run.result in (RunResult.PASSED, RunResult.FAILED))


def _minutes(found: Iterable[Request]) -> int | None:
    middle = _middle(seconds_between(one.start, one.end) for one in found)
    return None if middle is None else round(middle / 60)


def runs_told(found: Sequence[Run], total: int) -> Json:
    """The newest runs: how they came out, how long they took, and on which days."""
    days: dict[str, Counter[str]] = defaultdict(Counter)
    flows: dict[str, list[Run]] = defaultdict(list)
    for run in found:
        days[here(run.started)[:10]][run.result] += 1
        flows[run.name].append(run)
    busiest = sorted(flows.items(), key=lambda flow: (-len(flow[1]), flow[0]))[:WORKFLOWS]
    results = Counter(run.result for run in found)
    return {
        "total": total,
        "read": len(found),
        "results": [[result.value, results[result]] for result in RunResult],
        "seconds": _typical(found),
        "days": [[day, *(count[result] for result in RunResult)] for day, count in sorted(days.items())],
        "events": Counter(run.event for run in found).most_common(),
        "workflows": [_workflow(name, ran) for name, ran in busiest],
        HELD: [run_told(run) for run in found],
    }


def run_told(run: Run) -> Json:
    return {"result": run.result.value, "seconds": run.seconds, "at": here(run.started), "name": run.name, "event": run.event, "id": run.id, "branch": run.branch, "sha": run.sha[:SHA], "number": run.number}


def runs_of(told: Json, share: Share, usual: str) -> Json:
    """The runs of one project in a repo that holds several: those on its own branch, for the first project all but
    those of the later ones. `usual` is the repo's default branch. A run on a branch that two projects share is of both."""
    if not share.before and not share.others:
        return told
    own = share.branch or usual
    held = told.get(HELD, [])
    kept = [run for run in held if (run.get("branch") == own if share.before else run.get("branch") not in share.others)]
    # Only the newest runs are held. The older ones are taken to be the first project's.
    total = len(kept) if share.before else max(len(kept), told.get("total", 0) - (len(held) - len(kept)))
    return runs_told([_run_of(run) for run in kept], total)


def _run_of(saved: Json) -> Run:
    """A run as it was kept, where its start is called `at`."""
    rest = {key: value for key, value in saved.items() if key != "at"}
    return Run(**{**rest, "started": saved["at"], "result": RunResult(saved["result"])})


def _workflow(name: str, ran: Sequence[Run]) -> Json:
    return {
        "name": name,
        "runs": len(ran),
        "passed": sum(run.result is RunResult.PASSED for run in ran),
        "failed": sum(run.result is RunResult.FAILED for run in ran),
        "seconds": _typical(ran),
    }


def pulls_told(found: Sequence[Request]) -> Json:
    merged = [one for one in found if one.merged]
    still_open = sum(one.is_open for one in found)
    return {
        "open": still_open,
        "merged": len(merged),
        "closed": len(found) - still_open - len(merged),
        "minutes": _minutes(merged),
        "comments": sum(one.comments for one in found),
    }


def issues_told(found: Sequence[Request]) -> Json:
    still_open = sum(one.is_open for one in found)
    return {
        "open": still_open,
        "closed": len(found) - still_open,
        "minutes": _minutes(found),
        "labelled": sum(one.labelled for one in found),
    }
