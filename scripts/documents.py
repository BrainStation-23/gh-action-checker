"""Finds a project's documents wherever its repo keeps them, so a document is judged by what it says and not by where it
lies. The starter names one path for each. A document counts as well in another docs folder, under another usual name
(config/rules.yml aidlc.other_names), or at the top of a repo that holds several projects (one_folder.py keeps it aside)."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from functools import cached_property
from pathlib import Path, PurePosixPath

import rules
from one_folder import OLDER, SHARED

FENCE = re.compile(r"^```.*?^```", re.MULTILINE | re.DOTALL)
INLINE_CODE = re.compile(r"`[^`\n]*`")
AT_THE_TOP = " (top of the repo)"


def plain(name: str) -> str:
    """01_Business Requirements.md is business-requirements. A date in front stays: that file is a record of a day."""
    words = re.sub(r"[\s_.]+", "-", PurePosixPath(name).stem.lower()).strip("-")
    return re.sub(r"^(?:\d{1,3}-)+", "", words)


@dataclass(frozen=True)
class Document:
    path: Path
    inside: PurePosixPath  # its path in its docs folder: inception/requirements/brd.md
    home: str  # that docs folder: aidlc-docs
    note: str = field(default="", compare=False)

    @property
    def shown(self) -> str:
        return f"{self.home}/{self.inside}{self.note}"

    @property
    def name(self) -> str:
        return plain(self.inside.name)

    @property
    def folders(self) -> list[str]:
        return [plain(part) for part in self.inside.parts[:-1]]

    @property
    def label(self) -> str:
        """Its path in plain words, to look for a word in."""
        return "/".join([*self.folders, self.name])

    @cached_property
    def text(self) -> str:
        return self.path.read_text(encoding="utf-8-sig", errors="replace")

    @property
    def words(self) -> int:
        return len(self.text.split())

    @property
    def prose(self) -> str:
        """The text without its code."""
        return INLINE_CODE.sub("", FENCE.sub("", self.text))

    @property
    def headings(self) -> str:
        return " ".join(line.lower() for line in FENCE.sub("", self.text).splitlines() if line.lstrip().startswith("#"))


def shown(documents: Iterable[Document]) -> str:
    return ", ".join(document.shown for document in list(documents)[:3])


def _named(top: Path, name: str) -> list[Path]:
    """The folder of that name at the top, whatever its capitals."""
    return sorted(path for path in top.iterdir() if path.is_dir() and path.name.lower() == name.lower()) if top.is_dir() else []


class Library:
    """The documents of one project: its own folders first, in the given order, then what the top of the repo shares."""

    def __init__(self, root: Path, folders: list[str]) -> None:
        self.root = root
        self.folders = folders
        self.tops = ((root, ""), (root / SHARED, AT_THE_TOP))
        self.homes = [(home, note) for top, note in self.tops for folder in folders for home in _named(top, folder)]
        self.documents = [
            Document(path, PurePosixPath(path.relative_to(home).as_posix()), home.name, note)
            for home, note in self.homes
            for path in sorted(home.rglob("*.md"))
            if path.is_file()
        ]

    def has(self, folder: str) -> str:
        """The folder as the repo writes it, and where it lies; empty when there is none."""
        return next((f"{home.name}/{note}" for home, note in self.homes if home.name.lower() == folder.lower()), "")

    def older(self) -> list[str]:
        """Docs folders at the top of the repo that were finished before this project began."""
        kept = self.root / SHARED / OLDER
        return kept.read_text(encoding="utf-8").split() if kept.is_file() else []

    def those(self, wanted: Callable[[Document], bool]) -> list[Document]:
        return [document for document in self.documents if wanted(document)]

    @property
    def planned(self) -> list[Document]:
        """Everything written before the work itself: requirements, stories, plans and design."""
        return self.those(lambda document: "construction" not in document.folders)

    def find(self, wanted: str) -> list[Document]:
        """One of the starter's documents: at its own path, else by its name, else as a folder with one file for each."""
        exact = self.those(lambda document: str(document.inside) == wanted)
        if exact:
            return exact[:1]
        names = {plain(wanted), *rules.other_names(plain(wanted))}
        called = self.those(lambda document: document.name in names)
        if called:
            return called[:1]
        if plain(wanted) not in rules.one_file_each():
            return []
        pieces = self.those(lambda document: bool(names & set(document.folders)))
        return [piece for piece in pieces if (piece.home, piece.note) == (pieces[0].home, pieces[0].note)]

    def pictures(self) -> list[str]:
        """The images and drawings in the docs folders, each as its path in plain words."""
        kinds = {".png", ".svg", ".jpg", ".jpeg", ".webp", ".drawio"}
        return [
            "/".join(plain(part) for part in path.relative_to(home).parts)
            for home, _ in self.homes
            for path in home.rglob("*")
            if path.suffix.lower() in kinds
        ]
