"""What the checker wrote about a repo, said in another language: resources/lang/<lang>.said.yml.

The scripts write fixed English sentences with a number, a file or a command in them, joined by "; ". One that has no line
in the file stays in English, so a new check is never hidden.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from typing import Final

from app.contracts import Json
from app.enums import Lang, Status
from app.settings import RESOURCES
from app.support.locales import numerals
from app.support.reading import READER, until_changed
from app.support.tech import catalogue

HOLE: Final = re.compile(r"\{(\w+)\}")
NUMBERS: Final = frozenset({"n", "m", "k", "p"})
NUMBER: Final = r"\d[\d.]*"
FILE: Final = r"(?:(?!: ).)+?"
"""A file is never `name: file`: the name is said by itself."""
SPLIT: Final = re.compile(r",\s*")
ABSENT: Final = re.compile(r"missing|does not cover|not found|no heading", re.IGNORECASE)
"""A sentence about files the repo does not have: the pages do not link to those."""
LINTER: Final = re.compile(r"\b([A-Z][A-Z0-9]*)_([A-Z0-9_]+)\b")
ALLOWED: Final = "warn"
"""What the checker calls a part that is wrong and costs nothing. The pages know it as one that is partly right."""
LINTED: Final = RESOURCES / "config" / "linters.yml"


@dataclass(frozen=True, slots=True)
class Line:
    """One English sentence with its holes, and what it becomes."""

    fits: re.Pattern[str]
    fixed: str
    becomes: str

    @classmethod
    def read(cls, said: str, becomes: str, *, whole: str) -> Line:
        if not isinstance(becomes, str):
            raise TypeError("a sentence without its translation")
        pieces = HOLE.split(said)
        texts, holes = pieces[::2], pieces[1::2]
        kinds = {**dict.fromkeys(NUMBERS, NUMBER), "file": FILE}
        marked = [f"(?P<{hole}>{kinds.get(hole, whole)})" for hole in holes]
        pattern = "".join(part for pair in zip(map(re.escape, texts), [*marked, ""], strict=True) for part in pair)
        return cls(re.compile(pattern, re.DOTALL), max(texts, key=len), becomes)


class Said:
    def __init__(self, lang: Lang) -> None:
        path = RESOURCES / "lang" / f"{lang}.said.yml"
        told = READER.yaml(path)
        names, lines = (list(told.get(part, {}).items()) for part in ("names", "lines"))

        def name(entry: tuple[str, str]) -> Line | None:
            return Line.read(*entry, whole=r"[^:]+?") if HOLE.search(entry[0]) else None

        self._lang = lang
        self._words: dict[str, str] = {str(key): str(value) for key, value in names if not HOLE.search(str(key))}
        self._names = [line for line in READER.each(path, names, name) if line]
        self._lines = READER.each(path, lines, lambda line: Line.read(*line, whole=r".+?"))
        self._linted: dict[str, str] = READER.yaml(LINTED)

    def name(self, text: str) -> str:
        """The name of a thing that was checked."""
        return self._known(text) or LINTER.sub(self._linter, text)

    def text(self, text: str) -> str:
        return LINTER.sub(self._linter, "; ".join(self._clause(clause) for clause in text.split("; ")))

    def _linter(self, raw: re.Match[str]) -> str:
        """JAVASCRIPT_STANDARD is JavaScript · standard."""
        what, tool = raw.groups()
        name = self._linted.get(what)
        if not name:
            return raw[0]
        return name if tool == what else f"{name} · {tool.removeprefix(f'{what}_').replace('_', ' ').lower()}"

    def _known(self, text: str) -> str | None:
        return self._words.get(text) or self._fit(self._names, text)

    def _clause(self, text: str) -> str:
        whole = self._fit(self._lines, text)
        if whole:
            return whole
        for head, rest in _named(text):
            name = self._known(head)
            if name:
                return f"{name}: {self._clause(rest)}"
        pieces = [self._fit(self._lines, piece) for piece in text.split(", ")]
        return ", ".join(piece for piece in pieces if piece) if all(pieces) else self._known(text) or text

    def _fit(self, lines: Iterable[Line], text: str) -> str | None:
        for line in lines:
            found = line.fits.fullmatch(text) if line.fixed in text else None
            filled = self._filled(line.becomes, found.groupdict()) if found else None
            if filled:
                return filled
        return None

    def _filled(self, text: str, holes: dict[str, str]) -> str | None:
        """The sentence with its holes filled, or none when it speaks of a stack nobody listed."""
        stacks = [catalogue(self._lang).get(key) for key in SPLIT.split(holes.get("stacks", "")) if key]
        if not all(stacks):
            return None
        ready = {key: numerals(self._lang, value) if key in NUMBERS else value for key, value in holes.items()}
        ready["stacks"] = ", ".join(stack["name"] for stack in stacks if stack)
        ready["list"] = ", ".join(self._words.get(word, word) for word in SPLIT.split(holes.get("list", "")))
        return HOLE.sub(lambda hole: ready[hole[1]], text)


@until_changed
def said(lang: Lang) -> Said:
    return Said(lang)


def told(modules: Iterable[Json], lang: Lang) -> list[Json]:
    """The modules with all that was found about each learner in a language."""
    say = said(lang)
    return [{**module, "learners": [_learner(one, say) for one in module["learners"]]} for module in modules]


def _named(text: str) -> Iterator[tuple[str, str]]:
    """Every way to read "name: what was found", the longest name first."""
    colon = text.rfind(": ")
    while colon > 0:
        yield text[:colon], text[colon + 2 :]
        colon = text.rfind(": ", 0, colon)


def _learner(learner: Json, say: Said) -> Json:
    checks = {key: _part({**check, "items": [_part(one, say) for one in check.get("items") or []]}, say) for key, check in learner["checks"].items()}
    parts = {key: {**_part(part, say), "name": say.name(key)} for key, part in learner["quality_parts"].items()}
    return {**learner, "checks": checks, "quality_parts": parts, "marks": [_part(mark, say) for mark in learner["marks"]], "needs": [say.text(need) for need in learner.get("needs", ())]}


def _part(part: Json, say: Said) -> Json:
    """`key` is the name the rules know a part by, kept when the page calls it something else."""
    about: Json = {"rules": [_part(rule, say) for rule in part["rules"]]} if part.get("rules") else {}
    name, detail = part.get("name"), part.get("detail")
    if name and say.name(name) != name:
        about |= {"key": name, "name": say.name(name)}
    if part.get("status") == ALLOWED:
        about["status"] = Status.PARTIAL.value
    if detail:
        about["detail"] = say.text(detail)
    if detail and ABSENT.search(detail):
        about["absent"] = True
    return {**part, **about}
