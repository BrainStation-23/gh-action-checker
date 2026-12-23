"""One row for each learner, and one for each check of theirs."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Final

from app.contracts import Json
from app.enums import ColumnKind, ColumnTotal
from app.modules.reports.columns import Column, Facts, Labels, Report, Row, choice, number, percent, text
from app.modules.reports.sets.base import REPO, WHO, learners, named, who, who_cells


def _learner_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, repo in learners(facts):
        log = repo.get("log", {})
        yield {
            **who_cells(module, learner),
            "last": repo.get("last") or None,
            "percent": learner["percent"],
            "exact": 100 * learner["earned"] / learner["total"] if learner["total"] else None,
            "earned": learner["earned"],
            "left": len(learner["needs"]),
            "commits": repo.get("commits"),
            "days": len(repo.get("days", [])) or None,
            "streak": repo.get("streak"),
            "added": repo.get("added"),
            "removed": repo.get("removed"),
            "files": repo.get("files"),
            "lines": repo.get("lines"),
            "branches": repo.get("branches"),
            "signed": repo.get("signed"),
            "asked": log.get("asked"),
            "papers": repo.get("papers", {}).get("lines"),
            "wrong": repo.get("claims", {}).get("wrong"),
        }


def _check_rows(facts: Facts) -> Iterator[Row]:
    for module, learner, _ in learners(facts):
        items = {item["key"]: item for item in module["scoring"]["items"]}
        for mark in learner["marks"]:
            yield {
                **who_cells(module, learner),
                "item": mark["key"],
                "category": items.get(mark["key"], {}).get("category"),
                "status": mark["status"],
                "percent": round(mark["share"] * 100, 1),
                "earned": mark["earned"],
                "marks": mark["marks"],
                "detail": mark["detail"],
            }


def _check_labels(facts: Facts) -> dict[str, Labels]:
    scorings = [module["scoring"] for module in facts.modules]
    return {
        **who(facts),
        "item": {item["key"]: item["title"] for scoring in scorings for item in scoring["items"]},
        "category": {key: one["title"] for scoring in scorings for key, one in scoring["categories"].items()},
        "status": {key: one["title"] for scoring in scorings for key, one in scoring["statuses"].items()},
    }


def _part_rows(facts: Facts) -> Iterator[Row]:
    """Every single thing a check looked at: an instruction that was kept or missed, a linter, a run of the tests."""
    for module, learner, _ in learners(facts):
        for check, found in learner["checks"].items():
            for part in found.get("items") or []:
                yield {
                    **who_cells(module, learner),
                    "check": check,
                    "part": _key(part),
                    "status": part["status"],
                    "detail": part.get("detail") or None,
                }


def _key(part: Json) -> str:
    return str(part.get("key", part["name"]))


def _part_labels(facts: Facts) -> dict[str, Labels]:
    checks = [found for _, learner, _ in learners(facts) for found in learner["checks"].items()]
    parts = {_key(part): part["name"] for _, found in checks for part in found.get("items") or []}
    return {**_check_labels(facts), "check": named(facts, "rep.check.", sorted({check for check, _ in checks})), "part": parts}


LEARNERS: Final = Report(
    (
        *WHO,
        choice("project"),
        choice("checked"),
        choice("stack"),
        choice("passed"),
        choice("band"),
        percent("percent", exact="exact"),
        number("earned", shown=False),
        number("left"),
        number("commits"),
        number("days"),
        number("streak", shown=False, total=ColumnTotal.NONE),
        number("added", shown=False),
        number("removed", shown=False),
        number("files", shown=False),
        number("lines"),
        number("branches", shown=False),
        choice("assistant"),
        choice("model"),
        choice("method", shown=False),
        number("signed", shown=False),
        number("asked"),
        number("papers", shown=False),
        number("wrong", shown=False),
        Column("last", ColumnKind.MOMENT),
        REPO,
    ),
    _learner_rows,
    who,
    "-percent",
)
CHECKS: Final = Report(
    (
        *WHO,
        choice("item"),
        choice("category"),
        choice("status"),
        percent("percent"),
        number("earned"),
        number("marks"),
        text("detail", wide=True),
        REPO,
    ),
    _check_rows,
    _check_labels,
    "learner",
)
PARTS: Final = Report(
    (*WHO, choice("check"), choice("part"), choice("status"), text("detail", wide=True), REPO),
    _part_rows,
    _part_labels,
    "learner",
)
