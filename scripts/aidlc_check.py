#!/usr/bin/env python3
"""Checks that a project followed AI-DLC and documented itself: the records exist and are filled in (no starter
template lines), every question is answered, the design names and draws its architecture and data model, stories
carry acceptance criteria, work reached construction, the README covers setup, usage and tests, the ignore files
keep secrets and AI tool folders out of git and Docker images, and backend projects commit an OpenAPI document. The design track also needs a design folder, the service-desk track written
docs. Limits come from config/settings.conf.

Usage: python3 aidlc_check.py <repo-root> [track] [api]
"""

from __future__ import annotations

import fnmatch
import os
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import rules
from config import Settings, load

EMPTY_ANSWER = re.compile(r"^\s*\[Answer\]:\s*$", re.MULTILINE)
ANY_ANSWER = re.compile(r"^\s*\[Answer\]:", re.MULTILINE)
DESIGN_FILE = re.compile(r"application-design|reverse-engineering|design|architecture|component|data", re.IGNORECASE)
MOVED = re.compile(r"\b(done|complete|completed|approved|in[ -]progress)\b", re.IGNORECASE)
FENCE = re.compile(r"^```.*?^```", re.MULTILINE | re.DOTALL)
HTML_TAGS = (
    "a|b|i|p|s|u|br|hr|em|li|ol|ul|td|th|tr|img|div|pre|sub|sup|kbd|code|span|mark|small|table|thead|tbody"
    "|strong|center|details|summary|picture|source|video|iframe"
)
# A starter placeholder such as <role> or <What the system does>: not an HTML tag, an autolink or an email.
TEMPLATE_LINE = re.compile(rf"(?<![\w`])<(?!/?(?:{HTML_TAGS})\b)[A-Za-z][^<>\n:@]*>")
MERMAID = re.compile(r"^```mermaid\s*\n\s*(?:%%.*\n\s*)*(\w[\w-]*)", re.MULTILINE)
IMAGE = re.compile(r"!\[[^\]]*\]\(([^)]+\.(?:png|svg|jpe?g|webp))\)", re.IGNORECASE)
# One story or criterion per line, wherever it starts: after a label (**Story 5.**, - **AC-1.1:**), in bold or in a table cell.
STORY = re.compile(r"^[^\n]*?\bas\W+an?\b[^\n]*?\bi\W+want\b", re.IGNORECASE | re.MULTILINE)
GIVEN = re.compile(r"^[^\n]*?\bgiven\b[^\n]*?\bwhen\b", re.IGNORECASE | re.MULTILINE)


def _diagram_kinds() -> dict[str, tuple[set[str], re.Pattern[str]]]:
    """config/rules.yml aidlc.diagrams: each diagram's Mermaid types and the image names that count for it."""
    given = (rules.load().get("aidlc") or {}).get("diagrams") or {}
    return {str(name): ({str(kind).lower() for kind in spec.get("mermaid") or []},
                        re.compile(str(spec.get("image_names") or "$^"), re.IGNORECASE)) for name, spec in given.items()}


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
        self.no_template = settings.switch("AIDLC_NO_TEMPLATE_LINES")
        self.diagrams = settings.items_of("AIDLC_DIAGRAMS")
        self.min_stories = int(settings.number("AIDLC_MIN_STORIES"))
        self.readme_words = int(settings.number("README_MIN_WORDS"))
        self.readme_sections = settings.items_of("README_SECTIONS")
        self.api_names = settings.items_of("API_DOCS_NAMES")
        self.bmad = settings.switch("BMAD_REQUIRED")
        self.bmad_dirs = settings.items_of("BMAD_DIRS")
        self.bmad_files = settings.items_of("BMAD_FILES")
        self.bmad_mark = settings.get("BMAD_AGENT_MARK") or "BMAD agent:"
        self.ignore_required = settings.switch("IGNORE_FILES_REQUIRED")
        self.gitignore_cover = settings.items_of("GITIGNORE_MUST_COVER")
        self.dockerignore_cover = settings.items_of("DOCKERIGNORE_MUST_COVER")
        self.ai_dirs = settings.items_of("AI_TOOL_DIRS")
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


def _prose(path: Path) -> str:
    """Text outside fenced code blocks."""
    return FENCE.sub("", path.read_text(encoding="utf-8", errors="replace"))


def _headings(path: Path) -> str:
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    return " ".join(line.lower() for line in lines if line.lstrip().startswith("#"))


def _shown(root: Path, paths: list[Path]) -> str:
    return ", ".join(str(path.relative_to(root)) for path in paths[:3])


def check_docs(root: Path) -> Result:
    found = (root / DOCS).is_dir()
    return Result("aidlc-docs folder", found, f"{DOCS}/ found" if found else f"no {DOCS}/ at the repo root")


def check_state(root: Path) -> Result:
    state = root / DOCS / "aidlc-state.md"
    if not state.is_file():
        return Result("state file", False, f"{DOCS}/aidlc-state.md is missing")
    rows = [line for line in state.read_text(encoding="utf-8", errors="replace").splitlines() if line.startswith("|")]
    moved = MOVED.search("\n".join(rows)) is not None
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
    named = [path for path in _markdown(root, "inception") if re.search(r"design|plan|stor", path.name, re.IGNORECASE)]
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
        unfilled = [name for name in wanted if RULES.no_template and TEMPLATE_LINE.search(_prose(root / DOCS / name))]
        if unfilled:
            return Result("AI-DLC files", False, "starter template lines (<...>) left in: " + ", ".join(unfilled))
        return Result("AI-DLC files", True, f"{len(wanted)} required file(s) present and filled in")

    return check_files


def _drawn(folder: Path, kinds: set[str], image_name: re.Pattern[str]) -> bool:
    texts = [path.read_text(encoding="utf-8", errors="replace") for path in folder.rglob("*.md")]
    if any(match.lower() in kinds for text in texts for match in MERMAID.findall(text)):
        return True
    images = [name for text in texts for name in IMAGE.findall(text)]
    files = [path.name for path in folder.rglob("*") if path.suffix.lower() in {".png", ".svg", ".jpg", ".drawio"}]
    return any(image_name.search(Path(name).stem) for name in images + files)


def check_diagrams(root: Path) -> Result:
    folder = root / DOCS / "inception" / "application-design"
    kinds = _diagram_kinds()
    wanted = [name for name in RULES.diagrams if name in kinds]
    missing = [name for name in wanted if not (folder.is_dir() and _drawn(folder, *kinds[name]))]
    if missing:
        detail = "no diagram for: " + ", ".join(missing) + " (Mermaid block or image in inception/application-design/)"
        return Result("diagrams", False, detail)
    return Result("diagrams", True, ", ".join(wanted) + " drawn")


def check_stories(root: Path) -> Result:
    # Stories kept elsewhere under the docs folder still count here; the files check already asks for the right path.
    files = (
        _markdown(root, "inception/user-stories")
        or [path for path in _markdown(root, "inception") if "stor" in path.name.lower()]
        or [path for path in _markdown(root, "") if "stor" in path.relative_to(root / DOCS).as_posix().lower()
            and "plan" not in path.name.lower()]
    )
    text = "\n".join(_prose(path) for path in files)
    stories, criteria = len(STORY.findall(text)), len(GIVEN.findall(text))
    detail = f"{stories} stories, {criteria} Given/When/Then criteria"
    passed = stories >= RULES.min_stories and criteria >= stories
    if not passed:
        detail += f" (needs {RULES.min_stories}+ stories, each with a criterion)"
    return Result("stories and acceptance criteria", passed, detail, required=RULES.min_stories > 0)


def check_readme(root: Path) -> Result:
    readme = next((path for path in root.iterdir() if path.name.lower() == "readme.md"), None)
    if readme is None:
        return Result("README", False, "no README.md at the repo root")
    words, headings = _words(readme), _headings(readme)
    missing = [item.split("|")[0] for item in RULES.readme_sections if not re.search(rf"\b({item})\b", headings)]
    problems = ([f"{words} words (needs {RULES.readme_words})"] if words < RULES.readme_words else []) + (
        [f"no heading for: {', '.join(missing)}"] if missing else []
    )
    if TEMPLATE_LINE.search(_prose(readme)):
        problems.append("starter template lines (<...>) left")
    return Result("README", not problems, "; ".join(problems) or f"{words} words, setup, usage and tests covered")


def _patterns(path: Path) -> list[str]:
    if not path.is_file():
        return []
    lines = (line.strip() for line in path.read_text(encoding="utf-8", errors="replace").splitlines())
    return [line for line in lines if line and not line.startswith(("#", "!"))]


def _covers(patterns: list[str], name: str) -> bool:
    """True when an ignore pattern matches the file or folder name (.env, .claude)."""
    bare = name.strip("/")
    cores = (pattern.strip("/").removeprefix("**/").removesuffix("/**").removesuffix("/*") for pattern in patterns)
    return any(fnmatch.fnmatch(bare, core) for core in cores)


def _dockerfiles(root: Path) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*Dockerfile*")
        if path.is_file()
        and len(path.relative_to(root).parts) <= 4
        and not {"node_modules", *RULES.ai_dirs} & set(path.parts)
        and (path.name == "Dockerfile" or path.name.startswith("Dockerfile.") or path.name.endswith(".Dockerfile"))
    )


def _gitignore_problems(root: Path) -> list[str]:
    if not (root / ".gitignore").is_file():
        return ["no .gitignore at the repo root"]
    patterns = _patterns(root / ".gitignore")
    missing = [name for name in [*RULES.gitignore_cover, *RULES.ai_dirs] if not _covers(patterns, name)]
    return [".gitignore does not cover: " + ", ".join(missing)] if missing else []


def _dockerignore_problem(root: Path, dockerfile: Path) -> str:
    where = dockerfile.relative_to(root).as_posix()
    found = next(
        (place / ".dockerignore" for place in (dockerfile.parent, root) if (place / ".dockerignore").is_file()), None
    )
    if found is None:
        return f"no .dockerignore for {where}"
    missing = [name for name in RULES.dockerignore_cover if not _covers(_patterns(found), name)]
    return f"{found.relative_to(root).as_posix()} does not cover: {', '.join(missing)}" if missing else ""


def check_ignore_files(root: Path) -> Result:
    committed = [f"{name}/" for name in RULES.ai_dirs if (root / name).exists()]
    dockerfiles = _dockerfiles(root)
    problems = [
        *_gitignore_problems(root),
        *(["AI tool folder committed: " + ", ".join(committed)] if committed else []),
        *(problem for problem in (_dockerignore_problem(root, path) for path in dockerfiles) if problem),
    ]
    docker = f", .dockerignore for {len(dockerfiles)} Dockerfile(s)" if dockerfiles else ""
    detail = "; ".join(problems) or f".gitignore covers secrets and AI tool folders, none committed{docker}"
    return Result("ignore files", not problems, detail, required=RULES.ignore_required)


def check_api_docs(root: Path) -> Result:
    names = {name.lower() for name in RULES.api_names}
    found = [
        path
        for path in root.rglob("*")
        if path.suffix.lower() in {".yaml", ".yml", ".json"}
        and len(path.relative_to(root).parts) <= 4
        and "node_modules" not in path.parts
        and any(path.stem.lower().startswith(name) for name in names)
    ]
    if found:
        return Result("API docs", True, _shown(root, found))
    return Result("API docs", False, "no OpenAPI document committed (for example docs/api/openapi.yaml)")


def check_bmad(track: str) -> Check:
    def check(root: Path) -> Result:
        installed = [name for name in RULES.bmad_dirs if (root / name).is_dir()]
        mark = re.compile(rf"{re.escape(RULES.bmad_mark)}\**\s*(\S.*)$", re.IGNORECASE | re.MULTILINE)
        wanted = [name for name in RULES.files(track) if name in RULES.bmad_files]
        unmarked = [
            name
            for name in wanted
            if (root / DOCS / name).is_file() and not mark.search((root / DOCS / name).read_text(errors="replace"))
        ]
        problems = ([] if installed else [f"BMAD not installed (no {' or '.join(RULES.bmad_dirs)} folder)"]) + (
            [f"no '{RULES.bmad_mark}' line in: " + ", ".join(unmarked)] if unmarked else []
        )
        detail = "; ".join(problems) or f"installed in {installed[0]}/, agent named in {len(wanted)} business doc(s)"
        return Result("BMAD", not problems, detail, required=RULES.bmad)

    return check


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
BY_NAME: dict[str, Check] = {
    "state": check_state, "requirements": check_requirements, "questions": check_questions, "design": check_design,
    "sections": check_sections, "stories": check_stories, "diagrams": check_diagrams,
    "construction": check_construction, "audit": check_audit, "readme": check_readme,
    "ignore_files": check_ignore_files, "design_folder": check_design_folder, "desk_docs": check_desk_docs,
}


def track_checks(track: str) -> tuple[Check, ...]:
    """config/rules.yml aidlc.tracks: the items each track is checked for, in order; unknown names are left out."""
    tracks = (rules.load().get("aidlc") or {}).get("tracks") or {}
    names = tracks.get(track) or tracks.get("code") or []
    return tuple(BY_NAME[name] for name in names if name in BY_NAME)


def run(root: Path, track: str = "code", serves_api: bool = False) -> list[Result]:
    """serves_api: the submission has a backend stack (API_DOCS_STACKS), so an OpenAPI document is required."""
    extra = [check_api_docs(root)] if serves_api and track == "code" else []
    if not (root / DOCS).is_dir():
        ignore = [check_ignore_files(root)] if track == "code" else []
        return [check_docs(root), check_readme(root), *ignore, *extra]
    checks = track_checks(track)
    bmad = [check_bmad(track)(root)] if RULES.bmad else []
    return [check_docs(root), required_files(track)(root), *bmad, *(check(root) for check in checks), *extra]


def report(results: list[Result]) -> str:
    lines = ["## AI-DLC records and docs", "", "| Check | Result | Detail |", "|---|---|---|"]
    for result in results:
        mark = "PASS" if result.passed else ("FAIL" if result.required else "WARN")
        lines.append(f"| {result.name} | {mark} | {result.detail} |")
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    root = Path(argv[1] if len(argv) > 1 else ".").resolve()
    track = argv[2] if len(argv) > 2 else "code"
    results = run(root, track, serves_api=len(argv) > 3 and argv[3] == "api")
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
