"""Which part of a repo is which project: a learner may keep the work of two modules in one repo, on branches or in folders."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Sequence

from app.contracts import Json, Share
from app.support.projects import by_week


def head_count(modules: Iterable[Json]) -> int:
    """How many learners there are. An id is <module>--<name>, so somebody in two modules counts once."""
    return len({row["id"].rpartition("--")[2] for module in modules for row in module["learners"]})


def shares(modules: Iterable[Json]) -> dict[str, Share]:
    """Of every learner, by id."""
    held: dict[str, list[tuple[str, Json]]] = defaultdict(list)
    for module in sorted(modules, key=by_week):
        for row in module["learners"]:
            held[row["repo"].lower()].append((module["key"], row))
    return {row["id"]: _share(index, rows) for rows in held.values() for index, (_, row) in enumerate(rows)}


def _share(index: int, rows: Sequence[tuple[str, Json]]) -> Share:
    """Two learners of one module who share a repo take nothing from each other."""
    mine, row = rows[index]
    earlier = [one for module, one in rows[:index] if module != mine]
    later = [one for module, one in rows[index + 1 :] if module != mine]
    before = dict.fromkeys(mark for one in earlier for mark in (one["branch"], one["commit"]) if mark)
    others = dict.fromkeys(one["branch"] for one in later if one["branch"] not in {"", row["branch"]})
    return Share(row["branch"], row["folder"], tuple(before), tuple(others))
