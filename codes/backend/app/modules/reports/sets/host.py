"""What the code host says: the repos on it, and every run of a workflow."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Final

from app.enums import ColumnKind, ColumnTotal, RunResult
from app.modules.reports.columns import Column, Facts, Report, Row, choice, number, percent, text
from app.modules.reports.sets.base import REPO, WHO, learners, named, share, who, who_cells
from app.support.say import here


def _minutes(seconds: int | None) -> float | None:
    return None if seconds is None else round(seconds / 60, 1)


def _repo_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, _ in learners(facts):
        news = facts.news.get(learner["id"], {})
        if "runs" not in news:
            continue
        runs, pulls, issues, about = news["runs"], news["pulls"], news["issues"], news["about"]
        came = dict(runs["results"])
        yield {
            **who_cells(module, learner),
            "runs": runs["total"],
            "green": share(came[RunResult.PASSED], came[RunResult.PASSED] + came[RunResult.FAILED]),
            "minutes": _minutes(runs["seconds"]),
            "workflows": len(runs["workflows"]),
            "merged": pulls["merged"],
            "waiting": pulls["open"],
            "issues": issues["open"] + issues["closed"],
            "stars": about["stars"],
            "forks": about["forks"],
            "license": about["license"],
            "last": here(about["pushed"] or "") or None,
        }


def _events(facts: Facts) -> list[str]:
    return sorted({run["event"] for runs in facts.runs.values() for run in runs})


def _run_rows(facts: Facts) -> Iterator[Row]:
    checker: Row = {"learner": None, "module": None, "repo": facts.checker}
    owners = [("", checker), *((learner["id"], who_cells(module, learner)) for module, learner, _ in learners(facts))]
    for owner, cells in owners:
        for run in facts.runs.get(owner, []):
            yield {
                "id": run["id"],
                "at": here(run["at"]),
                **cells,
                "workflow": run["name"],
                "result": run["result"],
                "event": run["event"],
                "minutes": _minutes(run["seconds"]),
                "branch": run.get("branch") or None,
                "sha": run.get("sha") or None,
            }


REPOS: Final = Report(
    (
        *WHO,
        number("runs"),
        percent("green"),
        number("minutes", total=ColumnTotal.MEAN),
        number("workflows"),
        number("merged", once=True),
        number("waiting", once=True),
        number("issues", once=True),
        number("stars", shown=False, once=True),
        number("forks", shown=False, once=True),
        choice("license", shown=False),
        Column("last", ColumnKind.MOMENT),
        REPO,
    ),
    _repo_rows,
    who,
    "-runs",
)
RUNS: Final = Report(
    (Column("at", ColumnKind.MOMENT), text("repo"), *WHO, choice("workflow"), choice("result"), choice("event"), choice("branch"), number("minutes"), text("sha", shown=False)),
    _run_rows,
    lambda facts: {**who(facts), "result": named(facts, "gh.result.", RunResult), "event": named(facts, "news.event.", _events(facts))},
    "-at",
)
