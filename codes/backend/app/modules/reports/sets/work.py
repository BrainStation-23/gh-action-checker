"""What the git history holds: commits, days, languages, and what a repo is built with."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date
from typing import Final

from app.enums import ColumnKind, CommitKind, CommitSize, TechKind
from app.modules.reports.columns import Column, Facts, Labels, Report, Row, choice, number, text
from app.modules.reports.sets.base import CHANGED, REPO, WHO, learners, named, tech_names, who, who_cells, yes, yes_no


def _commit_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, _ in learners(facts):
        for commit in facts.commits.get(learner["id"], []):
            yield {
                **who_cells(module, learner),
                **{key: commit[key] for key in ("at", "title", "kind", "size", "added", "removed", "files", "sha")},
                "ai": yes(commit["signed"]),
                "tested": yes(commit["tested"]),
            }


def _commit_labels(facts: Facts) -> dict[str, Labels]:
    return {
        **who(facts),
        **yes_no(facts, "ai", "tested"),
        "kind": named(facts, "act.kind.", CommitKind),
        "size": named(facts, "act.size.", CommitSize),
    }


def _day_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        asked = {day: count for day, _, count in repo.get("log", {}).get("days", [])}
        worked = {day: counts for day, *counts in repo.get("days", [])}
        for day in sorted(asked.keys() | worked.keys()):
            commits, added, removed, signed = worked.get(day, (0, 0, 0, 0))
            yield {
                **who_cells(module, learner),
                "day": day,
                "weekday": str(date.fromisoformat(day).isoweekday()),
                "commits": commits,
                "added": added,
                "removed": removed,
                "signed": signed,
                "asked": asked.get(day, 0),
            }


def _language_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        for one in repo.get("languages", []):
            yield {
                **who_cells(module, learner),
                "language": one["name"],
                "code": yes(one["code"]),
                "lines": one["lines"],
                "files": one["files"],
                "percent": round(100 * one["lines"] / max(1, repo["lines"]), 1),
            }


def _tech_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, _ in learners(facts):
        for one in facts.built.get(learner["id"], []):
            yield {
                **who_cells(module, learner),
                "stack": one["key"],
                "role": facts.techs[one["key"]]["kind"],
                "files": one["count"],
                "sample": ", ".join(one["files"]),
            }


def _tech_labels(facts: Facts) -> dict[str, Labels]:
    return {**who(facts), "stack": tech_names(facts), "role": named(facts, "tech.", TechKind)}


COMMITS: Final = Report(
    (
        Column("at", ColumnKind.MOMENT),
        *WHO,
        text("title", wide=True),
        choice("kind"),
        choice("size"),
        *CHANGED,
        number("files"),
        choice("ai"),
        choice("tested", shown=False),
        text("sha"),
        REPO,
    ),
    _commit_rows,
    _commit_labels,
    "-at",
)
DAYS: Final = Report(
    (Column("day", ColumnKind.DAY), choice("weekday"), *WHO, number("commits"), *CHANGED, number("signed"), number("asked"), REPO),
    _day_rows,
    lambda facts: {**who(facts), "weekday": named(facts, "rep.weekday.", "1234567")},
    "-day",
)
LANGUAGES: Final = Report(
    (*WHO, choice("language"), choice("code"), number("lines"), Column("percent", ColumnKind.PERCENT), number("files"), REPO),
    _language_rows,
    lambda facts: {**who(facts), **yes_no(facts, "code"), "language": {name: one["name"] for name, one in facts.languages.items()}},
    "-lines",
)
TECH: Final = Report(
    (*WHO, choice("stack"), choice("role"), number("files"), text("sample", wide=True), REPO),
    _tech_rows,
    _tech_labels,
    "stack",
)
