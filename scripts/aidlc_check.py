#!/usr/bin/env python3
"""Checks that a project followed AI-DLC: the records exist, every question is answered, the design names its
architecture and data model, and work reached construction. The design track also needs a design folder, the
service-desk track written docs. Limits come from config/checker.env.

Usage: python3 aidlc_check.py <repo-root> [track]
"""

from __future__ import annotations

import os
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from config import Settings, load

EMPTY_ANSWER = re.compile(r"^\s*\[Answer\]:\s*$", re.MULTILINE)
ANY_ANSWER = re.compile(r"^\s*\[Answer\]:", re.MULTILINE)
DESIGN_FILE = re.compile(r"application-design|reverse-engineering|design|architecture|component|data", re.IGNORECASE)
MOVED = re.compile(r"\b(done|complete|completed|approved|in[ -]progress)\b", re.IGNORECASE)


@dataclass(frozen=True)
class Result:
    name: str
    passed: bool
    detail: str
    required: bool = True


class Rules:
    def __init__(self, settings: Settings) -> None:
        self.docs = settings.get("AIDLC_DOCS_DIR") or "aidlc-docs"
        self.requirement_words = int(settings.number("AIDLC_REQUIREMENT_WORDS"))
        self.design_words = int(settings.number("AIDLC_DESIGN_WORDS"))
        self.sections = settings.items_of("AIDLC_DESIGN_SECTIONS")
        self.audit = settings.switch("AIDLC_REQUIRE_AUDIT")
        self.design_dir = settings.get("DESIGN_DIR") or "design"
        self.desk_dir = settings.get("SERVICE_DESK_DOCS_DIR") or "docs"
        self.desk_words = int(settings.number("SERVICE_DESK_DOCS_WORDS"))
        self.settings = settings

    def files(self, track: str) -> list[str]:
        return self.settings.items_of("AIDLC_FILES_" + track.upper().replace("-", "_"))


RULES = Rules(load()[0])
DOCS = RULES.docs


def configure(settings: Settings) -> None:
    """Use one submission's settings (its env: overrides included)."""
    global RULES, DOCS
    RULES = Rules(settings)
    DOCS = RULES.docs


def _markdown(root: Path, folder: str) -> list[Path]:
    base = root / DOCS / folder
    return sorted(base.rglob("*.md")) if base.is_dir() else []


def _words(path: Path) -> int:
    return len(path.read_text(encoding="utf-8", errors="replace").split())


def _shown(root: Path, paths: list[Path]) -> str:
    return ", ".join(str(path.relative_to(root)) for path in paths[:3])


def check_docs(root: Path) -> Result:
    found = (root / DOCS).is_dir()
    return Result("aidlc-docs folder", found, f"{DOCS}/ found" if found else f"no {DOCS}/ at the repo root")


def check_state(root: Path) -> Result:
    state = root / DOCS / "aidlc-state.md"
    if not state.is_file():
        return Result("state file", False, f"{DOCS}/aidlc-state.md is missing")
    moved = MOVED.search(state.read_text(encoding="utf-8", errors="replace")) is not None
    detail = "aidlc-state.md shows progress" if moved else "aidlc-state.md marks no stage done or in progress"
    return Result("state file", moved, detail)


def check_requirements(root: Path) -> Result:
    found = [path for path in _markdown(root, "inception") if "requirement" in path.name.lower()]
    real = [path for path in found if _words(path) >= RULES.requirement_words]
    if real:
        return Result("requirements", True, _shown(root, real))
    short = f"too short (under {RULES.requirement_words} words): {_shown(root, found)}"
    detail = short if found else "no inception/**/requirements*.md"
    return Result("requirements", False, detail)


def check_questions(root: Path) -> Result:
    asked = [path for path in (root / DOCS).rglob("*.md") if ANY_ANSWER.search(path.read_text(errors="replace"))]
    if not asked:
        return Result("questions answered", False, "no question file with [Answer]: tags")
    open_files = [path for path in asked if EMPTY_ANSWER.search(path.read_text(errors="replace"))]
    if open_files:
        return Result("questions answered", False, f"empty [Answer]: in {_shown(root, open_files)}")
    return Result("questions answered", True, f"{len(asked)} question file(s), every answer filled")


def check_design(root: Path) -> Result:
    named = [
        path for path in _markdown(root, "inception") if re.search(r"design|plan|stor", path.name, re.IGNORECASE)
    ]
    found = [path for path in named if _words(path) >= RULES.design_words]
    if found:
        return Result("design or plan", True, _shown(root, found))
    short = f"too short (under {RULES.design_words} words): {_shown(root, named)}"
    detail = short if named else "no design, plan or stories file under inception/"
    return Result("design or plan", False, detail)


def check_sections(root: Path) -> Result:
    """Each configured section (e.g. architecture, data model) must be a heading in some inception file."""
    files = [path for path in _markdown(root, "inception") if DESIGN_FILE.search(str(path.relative_to(root)))]
    headings = " ".join(
        [path.stem.lower().replace("-", " ") for path in files]
        + [
            line.lower()
            for path in files
            for line in path.read_text(errors="replace").splitlines()
            if line.lstrip().startswith("#")
        ]
    )
    missing = [section for section in RULES.sections if not re.search(rf"\b({section})\b", headings)]
    if missing:
        names = ", ".join(section.split("|")[0] for section in missing)
        return Result("design sections", False, f"no heading for: {names} (in inception/application-design/)")
    return Result("design sections", True, "architecture and data model headings found")


def check_construction(root: Path) -> Result:
    found = [path for path in _markdown(root, "construction") if _words(path) >= 20]
    return Result(
        "construction records",
        bool(found),
        _shown(root, found) if found else "nothing under construction/ yet",
    )


def check_audit(root: Path) -> Result:
    audit = root / DOCS / "audit.md"
    return Result(
        "audit log",
        audit.is_file(),
        "audit.md found" if audit.is_file() else "no audit.md",
        required=RULES.audit,
    )


def required_files(track: str) -> Callable[[Path], Result]:
    def check_files(root: Path) -> Result:
        wanted = RULES.files(track)
        missing = [name for name in wanted if not (root / DOCS / name).is_file()]
        if missing:
            return Result("AI-DLC files", False, "missing: " + ", ".join(missing))
        return Result("AI-DLC files", True, f"{len(wanted)} required file(s) present")

    return check_files


def check_design_folder(root: Path) -> Result:
    folder = root / RULES.design_dir
    files = [path for path in folder.rglob("*") if path.is_file() and path.name.lower() != "readme.md"]
    if files:
        return Result("design files", True, f"{len(files)} file(s) in {RULES.design_dir}/")
    return Result("design files", False, f"put screens, a prototype or a Figma link file in {RULES.design_dir}/")


def check_desk_docs(root: Path) -> Result:
    folder = root / RULES.desk_dir
    words = sum(_words(path) for path in folder.rglob("*.md")) if folder.is_dir() else 0
    passed = words >= RULES.desk_words
    detail = f"{words} words in {RULES.desk_dir}/" + ("" if passed else f" (needs {RULES.desk_words})")
    return Result("service desk docs", passed, detail)


Check = Callable[[Path], Result]
COMMON: tuple[Check, ...] = (check_state, check_requirements, check_questions, check_design, check_sections)
TRACKS: dict[str, tuple[Check, ...]] = {
    "code": (*COMMON, check_construction, check_audit),
    "design": (*COMMON, check_design_folder, check_audit),
    "service-desk": (check_state, check_requirements, check_questions, check_desk_docs, check_audit),
}


def run(root: Path, track: str = "code") -> list[Result]:
    if not (root / DOCS).is_dir():
        return [check_docs(root)]
    checks = TRACKS.get(track, TRACKS["code"])
    return [check_docs(root), required_files(track)(root), *(check(root) for check in checks)]


def report(results: list[Result]) -> str:
    lines = ["## AI-DLC records", "", "| Check | Result | Detail |", "|---|---|---|"]
    for result in results:
        mark = "PASS" if result.passed else ("FAIL" if result.required else "WARN")
        lines.append(f"| {result.name} | {mark} | {result.detail} |")
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    root = Path(argv[1] if len(argv) > 1 else ".").resolve()
    results = run(root, argv[2] if len(argv) > 2 else "code")
    text = report(results)
    print(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(text)
    failed = [result for result in results if result.required and not result.passed]
    for result in failed:
        print(f"::error::AI-DLC {result.name}: {result.detail}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
