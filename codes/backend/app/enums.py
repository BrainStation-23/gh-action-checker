"""The closed lists of the app, each defined here once. `make enums` writes them to the frontend."""

from __future__ import annotations

from enum import StrEnum


class Lang(StrEnum):
    """a language of the pages"""

    EN = "en"
    BN = "bn"


class PageName(StrEnum):
    """an answer of the API that a page is built from"""

    SITE = "site"
    RESULTS = "results"
    HOW = "how"
    GUIDE = "guide"
    LANG = "lang"
    ACTIVITY = "activity"


class Status(StrEnum):
    """how a check came out"""

    PASS = "pass"
    PARTIAL = "partial"
    FAIL = "fail"
    MISSING = "missing"
    NA = "na"


class Tone(StrEnum):
    """a colour a settings file may name"""

    RED = "red"
    AMBER = "amber"
    BLUE = "blue"
    GREEN = "green"
    GREY = "grey"


class RepoState(StrEnum):
    """where the reading of a repo stands"""

    READY = "ready"
    WAITING = "waiting"
    FAILED = "failed"


class ProofKind(StrEnum):
    """how a tool shows in a repo, the surest first"""

    SIGNED = "signed"
    SETUP = "setup"
    FILES = "files"
    HINT = "hint"


class ToolKind(StrEnum):
    """what a tool is: one that writes code, or a method such tools follow"""

    ASSISTANT = "assistant"
    METHOD = "method"


class FileKind(StrEnum):
    """what a file is for"""

    CODE = "code"
    TEST = "test"
    DOCS = "docs"
    CONFIG = "config"
    OTHER = "other"


class CommitKind(StrEnum):
    """the kind a commit message starts with"""

    FEAT = "feat"
    FIX = "fix"
    TEST = "test"
    DOCS = "docs"
    REFACTOR = "refactor"
    CHORE = "chore"
    OTHER = "other"


SHARED: tuple[type[StrEnum], ...] = (Lang, PageName, Status, Tone, RepoState, ProofKind, ToolKind, FileKind, CommitKind)
