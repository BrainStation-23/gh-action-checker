"""What the modules ask of each other. A module imports these, never another module."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Protocol

from app.enums import Lang

type Json = dict[str, Any]


@dataclass(frozen=True, slots=True)
class Answer:
    """One ready reply: the body, the same body gzipped, and a tag that changes with it."""

    etag: str
    body: bytes
    packed: bytes


@dataclass(frozen=True, slots=True)
class RepoRef:
    """A learner's repo and the commit that was checked."""

    learner: str
    repo: str
    commit: str


class PageSource(Protocol):
    """Gives the answer behind a page."""

    def answer(self, name: str, lang: Lang) -> Answer | None:
        """The answer by its name, or None when there is none."""
        ...


class ActivitySource(Protocol):
    """Gives what the git history of the learners' repos says."""

    @property
    def revision(self) -> int:
        """A number that grows whenever the answer changes."""
        ...

    def report(self) -> Json:
        """The counts of every repo, by learner."""
        ...

    def follow(self, repos: Sequence[RepoRef]) -> None:
        """Sets which repos are read from now on."""
        ...
