"""What the modules ask of each other. A module imports these, never another module."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Protocol

from app.enums import DigestName, DocumentFormat, DocumentName, ExportFormat, Lang, Missing, RepoPart, ReportName

type Json = dict[str, Any]
type Addresses = tuple[str, str]
"""Where the site answers: on this machine, and on a server."""


@dataclass(frozen=True, slots=True)
class Answer:
    """One ready reply: the body, the same body gzipped, and a tag that changes with it."""

    etag: str
    body: bytes
    packed: bytes


@dataclass(frozen=True, slots=True)
class Share:
    """What of a repo is one project, when the repo holds the work of other modules too."""

    branch: str = ""
    """The branch that is checked. It is where the code pages open, also when nothing is shared."""
    folder: str = ""
    """The folder the project lives in; empty: the whole repo."""
    before: tuple[str, ...] = ()
    """Branches and commits of the modules before this one: what they hold is not this project's work."""
    others: tuple[str, ...] = ()
    """Branches that are checked for a later module."""


@dataclass(frozen=True, slots=True)
class NamedPlace:
    """A line of a repo that a check found something in."""

    path: str
    line: int
    rule: str
    commit: str = ""
    """The commit the check found it in; empty: the version that was checked."""


@dataclass(frozen=True, slots=True)
class RepoRef:
    """A learner's repo and the commit that was checked."""

    learner: str
    repo: str
    commit: str
    until: str = ""
    """The lock date as a time with its zone: later commits are not counted. Empty: there is none."""
    share: Share = Share()
    module: str = ""
    """Whose work it is compared with: the others of its module."""
    named: tuple[NamedPlace, ...] = ()
    """The lines the last check named."""


@dataclass(frozen=True, slots=True)
class File:
    """A report, a document or a picture, ready to be sent."""

    name: str
    media: str
    body: bytes


class BadQuestion(ValueError):
    """Something that was asked for and is not there: a filter, a sort, a branch, a path."""


class NoAnswer(Exception):
    """Something the answer needs is slow or broken. Its text names no learner."""


@dataclass(frozen=True, slots=True)
class Asking:
    """What of a repo is looked at. `ref` is a branch, a tag or a commit."""

    ref: str = ""
    path: str = ""
    base: str = ""
    find: str = ""
    page: int = 1
    per: int = 30


type Asked = Sequence[tuple[str, str]]
"""The words of a query, in order; a name may come more than once."""


class ReportSource(Protocol):
    """Gives the rows of a report as a page and as a file."""

    def page(self, name: ReportName, lang: Lang, asked: Asked) -> Answer:
        """The rows that match, one page of them. Raises BadQuestion."""
        ...

    def file(self, name: ReportName, lang: Lang, asked: Asked, form: ExportFormat) -> File:
        """Every row that matches. Raises BadQuestion."""
        ...

    def bundle(self, names: Sequence[ReportName], lang: Lang, asked: Asked, form: ExportFormat) -> File:
        """Several reports in one file, narrowed by the same question. Raises BadQuestion."""
        ...

    def digest(self, name: DigestName, lang: Lang, key: str) -> Answer | None:
        """A drawn report of a group or a person, or None when there is no such one."""
        ...

    def digest_file(self, name: DigestName, lang: Lang, key: str, form: ExportFormat) -> File | None:
        """The same as a file."""
        ...


@dataclass(frozen=True, slots=True)
class Wanted:
    """What a document is asked for."""

    module: str = ""
    of: tuple[str, ...] = ()
    """The learners or the projects that go in, by key; all of them without one."""
    until: str = ""
    """The deadline as a moment, or nothing."""
    missing: Missing = Missing.OUT
    address: str = ""
    """Where the site answers, for the links in a file."""


class DocumentSource(Protocol):
    """Gives results and question papers as files, in the language they are asked in."""

    def file(self, name: DocumentName, lang: Lang, wanted: Wanted, form: DocumentFormat) -> File | None:
        """None when there is no such module, or nobody in it."""
        ...

    def deadline(self, lang: Lang, wanted: Wanted) -> File | None:
        """The deadline of a paper for a calendar. Raises BadQuestion."""
        ...


class RepoSource(Protocol):
    """Gives a repo to look around in: its files, commits, branches, and who wrote a line."""

    def look(self, learner: str, part: RepoPart, asked: Asking) -> Answer | None:
        """One part of the repo, or None when nobody has it. Raises BadQuestion."""
        ...

    def picture(self, learner: str, asked: Asking) -> File | None:
        """A picture of the repo as it is, or None when it is no picture."""
        ...

    def grown(self, learner: str, branch: str) -> Answer | None:
        """Every commit of a branch and what stood after it, or None when nobody has it. Raises BadQuestion."""
        ...


class PastSource(Protocol):
    """Gives why marks changed: each check compared with the one before."""

    @property
    def revision(self) -> int:
        """A number that grows whenever the answer changes."""
        ...

    def follow(self, modules: Sequence[Json]) -> None:
        """Sets the results the site shows now."""
        ...

    def report(self) -> Json:
        """The newest checks of every module that moved anyone's marks."""
        ...

    def one(self, learner: str, lang: Lang) -> Answer | None:
        """Every change of one learner's marks, or None when nobody has that id."""
        ...


class AlikeSource(Protocol):
    """Gives which repos of a module hold the same lines."""

    def alike(self) -> Json:
        """The pairs of every module, and which repos could not be compared."""
        ...

    def beside(self, one: str, other: str) -> Answer | None:
        """The same lines of two repos side by side, or None when one of them is not there."""
        ...


class NoteSource(Protocol):
    """Keeps what trainers write about a learner."""

    def every(self) -> list[Json]:
        """All of them, the newest first."""
        ...

    def add(self, learner: str, text: str) -> Json | None:
        """The new note, or None when nobody has that id. Raises BadQuestion when there are too many."""
        ...

    def remove(self, note: str) -> bool:
        """False when there is no such note."""
        ...


class AlertSource(Protocol):
    """Tells what alerts are sent and how the last one went."""

    def state(self) -> Json: ...


class RunSource(Protocol):
    """Gives the runs of a repo while they go on: the newest, one with its jobs, and what a job printed."""

    def newest(self, learner: str) -> Answer | None:
        """The newest runs, or None when nobody has the repo."""
        ...

    def one(self, learner: str, run: int) -> Answer | None:
        """One run with its jobs, their steps and complaints."""
        ...

    def log(self, learner: str, job: int) -> Answer | None:
        """The newest lines of a job's log."""
        ...


class ModuleSource(Protocol):
    """Gives the saved results the reports are made of."""

    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        """A mark that changes with the data, and every module in one language."""
        ...


class CheckSource(ModuleSource, Protocol):
    """Gives what an alert is about: the results and the deadlines."""

    def deadlines(self) -> dict[str, str]:
        """Until when a module's work counts, by its key."""
        ...

    def learners(self) -> frozenset[str]:
        """The id of everyone who handed in."""
        ...


class PageSource(Protocol):
    """Gives the answer behind a page."""

    def answer(self, name: str, lang: Lang) -> Answer | None:
        """The answer by its name, or None when there is none."""
        ...


class LibrarySource(Protocol):
    """Gives everything the search index is made of."""

    def version(self) -> str:
        """The mark alone, without putting the data together."""
        ...

    def library(self, lang: Lang) -> tuple[str, Json]:
        """A mark that changes with the data, and the data in one language."""
        ...


class DocumentLibrary(LibrarySource, ModuleSource, Protocol):
    """Gives what the documents are made of: the modules, the guide, and what the repos are built with."""


class IndexSource(Protocol):
    """Gives what can be found by typing."""

    def answer(self, lang: Lang) -> Answer:
        """Every line of the index in one language."""
        ...


class RepoReport(Protocol):
    """Reads the learners' repos and tells what it counted: what every such source has in common."""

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


class NewsSource(RepoReport, Protocol):
    """Gives what the code host says about the learners' repos: runs, pull requests, issues."""

    def runs(self) -> dict[str, list[Json]]:
        """The newest runs one by one, by learner; the checker's own under an empty name."""
        ...


class Followed(Protocol):
    """Something read from outside, again and again."""

    @property
    def busy(self) -> bool:
        """It is being read right now."""
        ...

    def again(self) -> None:
        """Reads everything now."""
        ...

    def again_if_due(self) -> None:
        """Reads everything now, unless that was done not long ago."""
        ...


class Refresh(Protocol):
    """Reads the repos and the host again."""

    @property
    def reading(self) -> bool:
        ...

    def now(self) -> bool:
        """False when that was done a moment ago."""
        ...

    def if_due(self) -> None:
        """For a page that syncs by itself: does nothing while the last read is still fresh."""
        ...


class ActivitySource(RepoReport, Protocol):
    """Gives what the git history of the learners' repos says."""

    @property
    def ready(self) -> bool:
        """Whether its rules could be read. Without them it is left out."""
        ...

    def commits(self) -> dict[str, list[Json]]:
        """Every commit that is not a merge, by learner, the newest first."""
        ...

    def listed(self, report: Json) -> Json:
        """The report as the pages about everyone need it, without what only one repo's page shows."""
        ...

    def uses(self) -> Json:
        """The technologies, tools, models and languages of each learner's repo."""
        ...

    def tech(self) -> dict[str, list[Json]]:
        """What each repo is built with and the files that show it, by learner."""
        ...

    def made(self) -> dict[str, str]:
        """When the commit that was checked was made, by learner. Empty where the repo has not been read."""
        ...

    def growth(self) -> Json:
        """How each repo grew, small enough for a page of all of them."""
        ...
