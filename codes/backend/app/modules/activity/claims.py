"""What the documents say the repo holds, looked up in the repo: links, files and commands that are not there."""

from __future__ import annotations

import json
import posixpath
import re
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from typing import Final, Self
from urllib.parse import unquote

from app.contracts import Json
from app.enums import ClaimKind
from app.modules.activity.git import GitCopy

LINK: Final = re.compile(r"\[[^\[\]]*\]\(\s*<?([^)\s>]+)")
CODE: Final = re.compile(r"`([^`\n]+)`")
PATH: Final = re.compile(r"(?:\./)?[\w.@()-]+(?:/[\w.@()\[\]-]+)*\.[A-Za-z][A-Za-z0-9]{0,6}|(?:\./)?[\w.@()-]+(?:/[\w.@()\[\]-]+)+/?")
FENCE: Final = re.compile(r"^\s*(```|~~~)")
ELSEWHERE: Final = re.compile(r"^([a-z][a-z0-9+.-]*:|#|//|/)", re.IGNORECASE)
TARGETS: Final = re.compile(r"^([A-Za-z0-9_.-]+(?:[ \t]+[A-Za-z0-9_.-]+)*)[ \t]*:(?!=)", re.MULTILINE)
MAKE: Final = re.compile(r"\bmake\s+(?!targets?\b)(?:-C\s+\S+\s+)?([a-z][\w-]*)\b")
SCRIPT: Final = re.compile(r"\b(?:npm|pnpm|yarn|bun)\s+run\s+([\w:.-]+)")
DOTTED: Final = re.compile(r"^\w+(\.\w+)+$")
FILE_END: Final = re.compile(r"\.(md|ya?ml|json|py|[cm]?[jt]sx?|cs|csproj|slnx?|sql|sh|ps1|html?|css|php|java|go|rb|toml|txt|xml|env|cshtml|razor|puml|svg|png|jpe?g)$")


@dataclass(frozen=True, slots=True)
class ClaimRules:
    files: re.Pattern[str]
    skip: re.Pattern[str]
    made: re.Pattern[str]
    apart: re.Pattern[str]
    """A line that says itself that git does not hold what it names."""
    most: int

    @classmethod
    def read(cls, data: Json) -> Self:
        rules = data["claims"]
        files, apart = (re.compile(rules[name], re.IGNORECASE) for name in ("files", "apart"))
        return cls(files, re.compile(rules["skip"]), re.compile(rules["made"]), apart, rules["most"])


@dataclass(frozen=True, slots=True)
class Claim:
    kind: ClaimKind
    said: str
    file: str
    line: int
    true: bool


@dataclass(frozen=True, slots=True)
class Known:
    """What is really in the commit."""

    folder: str
    paths: frozenset[str]
    """Every path and folder of the repo, seen from its top."""
    ends: frozenset[str]
    """Every path and folder from each of its parts on, so `src/app.ts` is found inside `web/src/app.ts`."""
    targets: frozenset[str]
    scripts: frozenset[str]

    @classmethod
    def of(cls, copy: GitCopy, commit: str) -> Self:
        files = [path for path, _ in copy.files(commit)]
        whole = copy.whole(commit)
        every = {*whole, *(folder for path in whole for folder in _above(path))}
        ends = {end for path in every for end in _ends(path)}
        makes = [copy.text(commit, path) for path in files if posixpath.basename(path) in {"Makefile", "makefile", "GNUmakefile"} or path.endswith(".mk")]
        packs = [copy.text(commit, path) for path in files if posixpath.basename(path) == "package.json"]
        targets = {name for text in makes for names in TARGETS.findall(text) for name in names.split()}
        return cls(copy.share.folder, frozenset(every), frozenset(ends), frozenset(targets), frozenset(_scripts(packs)))


def _above(path: str) -> Iterator[str]:
    folder = posixpath.dirname(path)
    while folder:
        yield folder
        folder = posixpath.dirname(folder)


def _ends(path: str) -> Iterator[str]:
    parts = path.split("/")
    for index in range(len(parts)):
        yield "/".join(parts[index:])


def _scripts(texts: Sequence[str]) -> Iterator[str]:
    for text in texts:
        try:
            data = json.loads(text)
        except (ValueError, RecursionError):
            continue
        scripts = data.get("scripts") if isinstance(data, dict) else None
        yield from scripts if isinstance(scripts, dict) else ()


def _linked(target: str, file: str, known: Known) -> bool:
    path = posixpath.normpath(posixpath.join(known.folder, posixpath.dirname(file), target))
    return path in known.paths or path == "."


def _is_path(said: str) -> bool:
    """A file with a usual ending, or a folder of two names; `System.Text.Json` and `and/or` are neither."""
    if not PATH.fullmatch(said) or (DOTTED.fullmatch(said) and not FILE_END.search(said)):
        return False
    return bool(FILE_END.search(said)) or said.endswith("/")


def _in_words(line: str, line_number: int, file: str, known: Known, rules: ClaimRules) -> Iterator[Claim]:
    if rules.apart.search(line):
        return
    for target in LINK.findall(line):
        said = target.partition("#")[0].partition("?")[0]
        if said and not ELSEWHERE.match(said) and not rules.made.search(said):
            yield Claim(ClaimKind.LINK, said, file, line_number, _linked(unquote(said), file, known))
    for said in CODE.findall(line):
        if _is_path(said) and not rules.made.search(said.removeprefix("./")):
            path = said.removeprefix("./").rstrip("/")
            yield Claim(ClaimKind.PATH, said, file, line_number, path in known.ends or _linked(said, file, known))
        yield from _commands(said, line_number, file, known)


def _commands(line: str, line_number: int, file: str, known: Known) -> Iterator[Claim]:
    if line.lstrip().startswith("#"):
        return
    for name in MAKE.findall(line):
        yield Claim(ClaimKind.COMMAND, f"make {name}", file, line_number, name in known.targets)
    for name in SCRIPT.findall(line):
        yield Claim(ClaimKind.COMMAND, f"npm run {name}", file, line_number, name in known.scripts)


def _claims(text: str, file: str, known: Known, rules: ClaimRules) -> Iterator[Claim]:
    fenced = False
    for index, line in enumerate(text.splitlines(), 1):
        if FENCE.match(line):
            fenced = not fenced
            continue
        yield from _commands(line, index, file, known) if fenced else _in_words(line, index, file, known, rules)


def check_claims(copy: GitCopy, commit: str, rules: ClaimRules) -> Json:
    """How many things the documents name, and each one that is not there, once per document."""
    documents = [path for path, _ in copy.files(commit) if rules.files.search(path) and not rules.skip.search(path)]
    known = Known.of(copy, commit)
    every = {(one.kind, one.said, one.file): one for path in documents for one in reversed(list(_claims(copy.text(commit, path, 400_000), path, known, rules)))}
    wrong = sorted((one for one in every.values() if not one.true), key=lambda one: (one.file, one.line))
    return {
        "documents": len(documents),
        "checked": len(every),
        "wrong": len(wrong),
        "list": [{"kind": one.kind.value, "said": one.said, "file": one.file, "line": one.line} for one in wrong[: rules.most]],
    }
