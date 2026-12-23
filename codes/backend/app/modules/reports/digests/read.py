"""What both drawn reports read out of the facts: marks by item, days of work, and people."""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Final

from app.contracts import Json
from app.enums import Status
from app.modules.reports.columns import Facts
from app.modules.reports.digests.model import Mark
from app.modules.reports.digests.say import Say
from app.modules.reports.sets.ai import MISSED

HUES: Final = ("chart-2", "chart-4", "chart-6", "chart-5", "chart-3", "chart-1")
REST: Final = "chart-rest"
MOST_DAYS: Final = 42
"""A longer time is counted by the week, or by some weeks, so a column stays wide enough to see."""
LEAST: Final = 0.05
"""Marks under this are rounding, not a loss."""
QUALITY: Final = "quality"
"""The check that keeps its parts beside the checks, not in them."""
CODE: Final = re.compile(r"\s*\([^)]*\)$")
NUMBER: Final = re.compile(r"^[^:]{1,20}:\s*")


def name_of(learner: Json) -> str:
    """A person's name without the code behind it."""
    return CODE.sub("", str(learner["name"])) or str(learner["name"])


def project_name(module: Json, key: str) -> str:
    title = NUMBER.sub("", str(module["projects"].get(key, key)))
    return CODE.sub("", title) or key


def hue_at(place: int) -> str:
    return HUES[place] if place < len(HUES) else REST


@dataclass(frozen=True, slots=True)
class Loss:
    """What an item takes from the marks of some people, in marks of 100 for each of them."""

    item: Json
    marks: float
    lost: float
    people: int
    """How many of them lose marks here."""
    ran: int
    """For how many it was run at all."""

    @property
    def share(self) -> float:
        """How much of its marks is lost."""
        return self.lost / self.marks if self.marks else 0.0

    @property
    def key(self) -> str:
        return str(self.item["key"])

    @property
    def title(self) -> str:
        return str(self.item["title"])


def mark_of(learner: Json, key: str) -> Json | None:
    return next((mark for mark in learner["marks"] if mark["key"] == key), None)


def lost_of(mark: Json | None) -> float:
    return max(0.0, mark["marks"] - mark["earned"]) if mark else 0.0


def was_run(mark: Json | None) -> bool:
    return mark is not None and mark["status"] != Status.NA


def total_of(learners: Iterable[Json]) -> float:
    return sum(learner.get("total") or sum(mark["marks"] for mark in learner["marks"]) for learner in learners)


def mean_of(learners: Sequence[Json]) -> float:
    """Their marks as a share of all marks: each percent on its own is already rounded."""
    total = total_of(learners)
    return sum(learner["earned"] for learner in learners) / total if total else 0.0


def losses(module: Json, learners: Sequence[Json]) -> list[Loss]:
    """Every item that costs marks, the dearest first; the ones that nobody ran come last."""
    whole = total_of(learners) / 100 or 1
    found = []
    for item in module["scoring"]["items"]:
        marks = [mark_of(learner, item["key"]) for learner in learners]
        lost = sum(map(lost_of, marks))
        if lost < LEAST:
            continue
        hurt = sum(lost_of(mark) >= LEAST for mark in marks)
        found.append(Loss(item, len(learners) * item["marks"] / whole, lost / whole, hurt, sum(map(was_run, marks))))
    return sorted(found, key=lambda loss: (not loss.ran, -loss.lost))


def icon_of(facts: Facts, key: str) -> str:
    return str(facts.pictures.get("items", {}).get(key, "file"))


def bands_of(module: Json) -> list[Json]:
    return sorted(module["scoring"]["bands"], key=lambda band: -band["min"])


def band_hue(module: Json, title: str) -> str:
    return next((str(band.get("tone", "grey")) for band in module["scoring"]["bands"] if band["title"] == title), "grey")


def reasons(learner: Json, item: Json) -> list[tuple[str, str]]:
    """What still costs marks in an item: each part of its check that did not pass, or what the check said as a whole."""
    beside = learner["quality_parts"].values() if item.get("check") == QUALITY else ()
    parts = [*(learner["checks"].get(item.get("check"), {}).get("items") or beside)]
    only, skip = ({str(name).lower() for name in item.get(key) or ()} for key in ("only", "except"))
    known = [(str(part.get("key") or part["name"]).lower(), part) for part in parts]
    picked = [part for key, part in known if (not only or key in only) and key not in skip]
    found = [(part["name"], part.get("detail") or "") for part in picked if part["status"] in MISSED]
    if found:
        return found
    said = (mark_of(learner, item["key"]) or {}).get("detail") or ""
    return [("", one.strip()) for one in said.split("; ") if one.strip()]


@dataclass(frozen=True, slots=True)
class Work:
    """Commits over time, each stretch split by what it was for or who did it."""

    stretches: tuple[tuple[str, Counter[str]], ...]
    weeks: int
    """How many weeks a stretch is; 0 for a day."""

    @property
    def busiest(self) -> str:
        return max(self.stretches, key=lambda one: one[1].total())[0]


def work_of(days: Iterable[tuple[str, str, int]]) -> Work | None:
    """From (day, whose, commits); a day without a commit is there too, because a gap says something."""
    counts: dict[date, Counter[str]] = {}
    for day, whose, commits in days:
        counts.setdefault(date.fromisoformat(day), Counter())[whose] += commits
    if not counts:
        return None
    first, last = min(counts), max(counts)
    span = (last - first).days
    weeks = 0 if span < MOST_DAYS else math.ceil((span / 7 + 1) / MOST_DAYS)
    step = timedelta(days=7 * weeks or 1)
    start = first - timedelta(days=first.weekday()) if weeks else first
    stretches = []
    while start <= last:
        held: Counter[str] = Counter()
        for past in range(step.days):
            held.update(counts.get(start + timedelta(days=past), {}))
        stretches.append((start.isoformat(), held))
        start += step
    return Work(tuple(stretches), weeks)


def columns(say: Say, work: Work, axes: Sequence[Mark]) -> tuple[Mark, ...]:
    """A mark for each stretch, cut into the same colours as the axes."""

    def cut(held: Mapping[str, int]) -> tuple[Mark, ...]:
        return tuple(Mark(axis.key, axis.name, say.number(held[axis.key]), held[axis.key], hue=axis.hue) for axis in axes if held.get(axis.key))

    return tuple(Mark(day, say.day(day), say.number(held.total()), held.total(), parts=cut(held)) for day, held in work.stretches)
