"""Which part of a repo is which project: a learner may keep the work of two modules in one repo, on branches or in folders."""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Iterable, Sequence
from typing import Final

from app.contracts import Json, Share

LAST: Final = 10_000
NUMBER: Final = re.compile(r"\d+")


def by_week(module: Json) -> tuple[int, str, str]:
    """Week 10 comes after Week 2, and a module without a number after both."""
    week = str(module.get("week", ""))
    number = NUMBER.search(week)
    return int(number[0]) if number else LAST, week, str(module.get("title", ""))


def head_count(modules: Iterable[Json]) -> int:
    """How many learners there are. An id is <module>--<name>, so somebody in two modules counts once."""
    return len({row["id"].rpartition("--")[2] for module in modules for row in module["learners"]})


def shares(modules: Iterable[Json]) -> dict[str, Share]:
    """Of every learner, by id."""
    held: dict[str, list[tuple[str, Json]]] = defaultdict(list)
    for module in sorted(modules, key=by_week):
        for row in module["learners"]:
            held[row["repo"].lower()].append((module["key"], row))
    return {row["id"]: _share(at, rows) for rows in held.values() for at, (_, row) in enumerate(rows)}


def _share(at: int, rows: Sequence[tuple[str, Json]]) -> Share:
    """Two learners of one module who share a repo take nothing from each other."""
    mine, row = rows[at]
    earlier = [one for module, one in rows[:at] if module != mine]
    later = [one for module, one in rows[at + 1 :] if module != mine]
    before = dict.fromkeys(mark for one in earlier for mark in (one["branch"], one["commit"]) if mark)
    others = dict.fromkeys(one["branch"] for one in later if one["branch"] not in {"", row["branch"]})
    return Share(row["branch"], row["folder"], tuple(before), tuple(others))
