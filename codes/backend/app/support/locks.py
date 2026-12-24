"""What module.yml and submissions.yml say of who handed in and until when. Commits made after a lock are not counted."""

from __future__ import annotations

from collections import Counter
from collections.abc import Container, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Self

from submissions import Entry, read_entries, read_modules
from yaml import YAMLError

from app.contracts import Json
from app.support.journal import Journal

log = Journal("locks")


def _passed(moment: str) -> bool:
    return datetime.fromisoformat(moment) < datetime.now(UTC)


def _told(moment: str, later: int | None = None) -> Json:
    """How an answer carries a lock date: nothing at all when there is none."""
    if not moment:
        return {}
    return {"lock": {"at": moment, "passed": _passed(moment), **({} if later is None else {"later": later})}}


@dataclass(frozen=True, slots=True)
class Locks:
    modules: Mapping[str, str] = field(default_factory=dict)
    learners: Mapping[str, str] = field(default_factory=dict)
    listed: Mapping[str, int] = field(default_factory=dict)
    """How many handed in, by module."""
    entries: tuple[Entry, ...] = ()

    def again(self) -> Self:
        """The dates as the files say now; these ones stay when a file cannot be read."""
        try:
            modules = {module.key: module.lock for module in read_modules() if module.lock}
            entries = read_entries()
        except (YAMLError, OSError, AttributeError, TypeError, ValueError) as error:
            log.warn("the lock dates were not read", error, hint="the last ones stay")
            return self
        learners = {entry.id: entry.lock for entry in entries if entry.lock}
        return type(self)(modules, learners, Counter(entry.module.key for entry in entries), tuple(entries))

    def unchecked(self, checked: Container[str]) -> list[Json]:
        """Who waits for the first check, each as a module of one row: their branch is not the work of the module before."""
        return [
            {
                "key": entry.module.key,
                "week": entry.module.week,
                "title": entry.module.title,
                "learners": [{"id": entry.id, "repo": entry.repo, "branch": entry.ref, "commit": "", "folder": entry.folder}],
            }
            for entry in self.entries
            if entry.repo and entry.id not in checked
        ]

    @property
    def mark(self) -> str:
        """Changes when a date passes, so the answers turn by themselves."""
        dates = [*self.modules.values(), *self.learners.values()]
        return f"lock{sum(map(_passed, dates))}" if dates else ""

    def dated(self, modules: list[Json], counts: Mapping[str, Json]) -> list[Json]:
        """The modules and their learners with their lock dates, and how many commits of each learner came later."""
        return [
            {
                **module,
                **_told(self.modules.get(module["key"], "")),
                "learners": [{**row, **self.of(row["id"], counts.get(row["id"], {}))} for row in module["learners"]],
            }
            for module in modules
        ]

    def of(self, learner: str, count: Json) -> Json:
        return _told(self.learners.get(learner, ""), count.get("later"))
