"""Every module as one, the way lib/joined.ts puts them on the page: the modules stand where the items of a module do."""

from __future__ import annotations

import math
from collections.abc import Sequence
from typing import Final

from app.contracts import Json
from app.enums import Missing, Status
from app.modules.reports.digests.read import bands_of
from app.support.projects import by_week
from app.support.say import Say

EVERY: Final = "all"
FULL: Final = 100
type Turn = tuple[Json, Json | None]
"""A module, and what one person handed in for it."""


def person_of(learner: Json) -> str:
    """The second half of an id is the person, the first one the module."""
    return str(learner["id"]).partition("--")[2]


def _percent(earned: float, total: float) -> float:
    return math.floor(earned / total * 1000 + 0.5) / 10 if total else 0


def _mark(module: Json, learner: Json | None, missing: Missing) -> Json:
    """Left out, a module nobody handed in weighs nothing; counted as 0, it is one not passed."""
    counts = learner is not None or missing == Missing.ZERO
    earned = FULL * learner["earned"] / learner["total"] if learner and learner["total"] else 0
    lost = Status.PARTIAL if earned else Status.FAIL
    status = Status.NA if not counts else Status.PASS if learner and learner["passed"] else lost
    return {"key": module["key"], "status": status, "earned": earned, "marks": FULL if counts else 0, "detail": "; ".join(learner["needs"]) if learner else ""}


def _tests(turns: Sequence[Turn]) -> Json:
    items = [
        {**part, "name": f"{module['title']}: {part.get('name') or part.get('key') or ''}"}
        for module, learner in turns
        if learner
        for part in learner["checks"].get("test", {}).get("items") or ()
    ]
    return {"test": {"items": items}} if items else {}


def _person(turns: Sequence[Turn], missing: Missing, bands: Sequence[Json], say: Say) -> Json:
    """One person over all modules. Their newest work gives the repo."""
    held = [learner for _, learner in turns if learner]
    marks = [_mark(module, learner, missing) for module, learner in turns]
    earned, total = sum(mark["earned"] for mark in marks), sum(mark["marks"] for mark in marks)
    percent = held[-1]["percent"] if total == FULL else _percent(earned, total)
    left = [module["title"] for (module, _), mark in zip(turns, marks, strict=True) if mark["status"] in {Status.PARTIAL, Status.FAIL}]
    return {
        **held[-1],
        "ids": [learner["id"] for learner in held],
        "project": say("modules.held", a=len(held), b=len(turns)),
        "stacks": [stack for learner in held for stack in learner["stacks"]],
        "passed": not left,
        "needs": left,
        "earned": earned,
        "total": total,
        "percent": percent,
        "band": next((band["title"] for band in bands if percent >= band["min"]), ""),
        "marks": marks,
        "checks": _tests(turns),
    }


def joined(modules: Sequence[Json], missing: Missing, say: Say) -> Json | None:
    """None while a single module has results: together they would only say the same again."""
    order = sorted((module for module in modules if module["learners"]), key=by_week)
    if len(order) < 2:
        return None
    first = order[0]
    people = list(dict.fromkeys(person_of(learner) for module in order for learner in module["learners"]))
    turns = [[(module, next((one for one in module["learners"] if person_of(one) == person), None)) for module in order] for person in people]
    statuses = first["scoring"]["statuses"]
    return {
        "key": EVERY,
        "title": say("modules.all"),
        "week": "",
        "projects": {},
        "updated": max(str(module["updated"]) for module in order),
        "learners": [_person(turn, missing, bands_of(first), say) for turn in turns],
        "scoring": {
            **first["scoring"],
            "statuses": {**statuses, "na": {**statuses["na"], "title": say("module.none")}},
            "categories": {EVERY: {"title": say("modules")}},
            "items": [{"key": module["key"], "title": module["title"], "category": EVERY, "marks": FULL} for module in order],
        },
    }
