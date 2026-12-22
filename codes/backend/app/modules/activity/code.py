"""What is in a repo: files, lines and languages, without what a tool or a build put there."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import PurePosixPath
from typing import Self

from app.contracts import Json
from app.enums import FileKind
from app.modules.activity.git import GitCopy


@dataclass(frozen=True, slots=True)
class CodeRules:
    given: re.Pattern[str]
    test: re.Pattern[str]
    endings: dict[str, tuple[str, FileKind]]
    names: dict[str, tuple[str, FileKind]]
    languages: int

    @classmethod
    def read(cls, data: Json) -> Self:
        def typed(table: dict[str, list[str]]) -> dict[str, tuple[str, FileKind]]:
            return {key: (name, FileKind(kind)) for key, (name, kind) in table.items()}

        return cls(
            re.compile(data["given"]), re.compile(data["test"]), typed(data["languages"]), typed(data["names"]), data["limits"]["languages"]
        )

    def own(self, path: str) -> bool:
        return not self.given.search(path)

    def language(self, path: str) -> tuple[str, FileKind]:
        file = PurePosixPath(path)
        found = self.names.get(file.name) or self.endings.get(file.suffix.lower().lstrip("."))
        name, kind = found or ("", FileKind.OTHER)
        return name, FileKind.TEST if kind is FileKind.CODE and self.test.search(path) else kind


@dataclass(slots=True)
class _Language:
    lines: int = 0
    files: int = 0
    kinds: Counter[FileKind] = field(default_factory=Counter)


def count_files(copy: GitCopy, commit: str, rules: CodeRules) -> Json:
    lines = copy.lines(commit)
    everything = copy.files(commit)
    mine = [(path, size) for path, size in everything if rules.own(path)]
    languages: defaultdict[str, _Language] = defaultdict(_Language)
    kinds: Counter[FileKind] = Counter()
    for path, _ in mine:
        name, kind = rules.language(path)
        kinds[kind] += lines.get(path, 0)
        if not name:
            continue
        languages[name].lines += lines.get(path, 0)
        languages[name].files += 1
        languages[name].kinds[kind] += 1
    ranked = sorted(languages.items(), key=lambda pair: -pair[1].lines)
    return {
        "files": len(mine),
        "given": len(everything) - len(mine),
        "bytes": sum(size for _, size in mine),
        "lines": sum(lines.get(path, 0) for path, _ in mine),
        "fileKinds": {kind.value: kinds[kind] for kind in FileKind if kinds[kind]},
        "languages": [
            {"name": name, "lines": one.lines, "files": one.files, "code": one.kinds[FileKind.CODE] + one.kinds[FileKind.TEST] > 0}
            for name, one in ranked[: rules.languages]
            if one.lines
        ],
    }
