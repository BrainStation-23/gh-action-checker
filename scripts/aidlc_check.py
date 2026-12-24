#!/usr/bin/env python3
"""Checks that a project followed AI-DLC and documented itself: the records exist and are filled in (no starter
template lines), every question is answered, the design names and draws its architecture and data model, stories
carry acceptance criteria, work reached construction, the README covers setup, usage and tests, the ignore files
keep secrets and AI tool folders out of git and Docker images, and backend projects commit an OpenAPI document. The
design track also needs a design folder, the service-desk track written docs. A document counts wherever it lies in the
docs folders and under any of its usual names (documents.py). Limits come from config/settings.conf.

Usage: python3 aidlc_check.py <repo-root> [track] [api]
"""

from __future__ import annotations

import os
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

import ignore_check
import rules
from config import Settings, load
from documents import Document, Library, plain, shown
from one_folder import SHARED
from submissions import docs_folders

# The tag may stand in a list, a quote or in bold.
EMPTY_ANSWER = re.compile(r"^[ \t>*_-]*\[Answer\]:[*_\s]*$", re.MULTILINE)
ANY_ANSWER = re.compile(r"^[ \t>*_-]*\[Answer\]:", re.MULTILINE)
ABOUT_REQUIREMENTS = re.compile(r"question|clarif|review|audit", re.IGNORECASE)
DESIGN = re.compile(r"design|architect|component|data|diagram|schema|\berd?\b|reverse-engineering", re.IGNORECASE)
PLAN = re.compile(r"design|plan|stor|architect", re.IGNORECASE)
MOVED = re.compile(r"\b(done|complete|completed|approved|in[ -]progress)\b", re.IGNORECASE)
TICKED = re.compile(r"^\s*[-*]\s+\[[xX]\]", re.MULTILINE)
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
STATE = "aidlc-state.md"
STORIES = "inception/user-stories/stories.md"
REQUIREMENTS = "inception/requirements/requirements.md"
SPECIFICATIONS = ("brd.md", "prd.md", "srs.md")
SUMMARY = "construction/build-and-test/build-and-test-summary.md"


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


Check = Callable[[Library], Result]


class Rules:
    def __init__(self, settings: Settings) -> None:
        self.docs = settings.get("AIDLC_DOCS_DIR") or "aidlc-docs"
        self.own = settings.get("AIDLC_OWN_DIR") or "aidlc"
        self.homes = docs_folders(settings)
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
        self.ignored = ignore_check.Cover(
            git=settings.items_of("GITIGNORE_MUST_COVER"),
            docker=settings.items_of("DOCKERIGNORE_MUST_COVER"),
            ai_dirs=settings.items_of("AI_TOOL_DIRS"),
        )
        self.settings = settings

    def files(self, track: str) -> list[str]:
        return self.settings.items_of("AIDLC_FILES_" + track.upper().replace("-", "_"))


RULES = Rules(load()[0])


def configure(settings: Settings) -> None:
    """Use one submission's settings (its env: overrides included)."""
    global RULES
    RULES = Rules(settings)


def library(root: Path) -> Library:
    return Library(root, RULES.homes)


def _long_enough(name: str, found: list[Document], words: int, none: str) -> Result:
    real = [document for document in found if document.words >= words]
    if real:
        return Result(name, True, shown(real))
    return Result(name, False, f"too short (under {words} words): {shown(found)}" if found else none)


def check_docs(docs: Library) -> Result:
    found = docs.has(RULES.docs) or docs.has(RULES.own)
    if found:
        return Result("aidlc-docs folder", True, f"{found} found")
    older = [name for name in docs.older() if name in {RULES.docs, RULES.own}]
    if older:
        return Result("aidlc-docs folder", False, f"no {RULES.docs}/ for this project; {older[0]}/ at the top of the repo is older than it")
    return Result("aidlc-docs folder", False, f"no {RULES.docs}/ at the repo root")


def check_state(docs: Library) -> Result:
    found = docs.find(STATE)
    if not found:
        return Result("state file", False, f"{RULES.docs}/{STATE} is missing")
    rows = "\n".join(line for line in found[0].text.splitlines() if line.lstrip().startswith("|"))
    moved = MOVED.search(rows) is not None or TICKED.search(found[0].text) is not None
    detail = "aidlc-state.md shows progress" if moved else "aidlc-state.md marks no stage done or in progress"
    return Result("state file", moved, detail)


def check_requirements(docs: Library) -> Result:
    """The questions about the requirements, or a review of them, are not the requirements."""
    named = [document for document in docs.planned if "requirement" in document.name and not ABOUT_REQUIREMENTS.search(document.label)]
    others = [document for name in (REQUIREMENTS, *SPECIFICATIONS) for document in docs.find(name)]
    found = [*named, *(document for document in others if document not in named)]
    return _long_enough("requirements", found, RULES.requirement_words, "no requirements, BRD, PRD or SRS document")


def check_questions(docs: Library) -> Result:
    asked = docs.those(lambda document: ANY_ANSWER.search(document.text) is not None)
    if not asked:
        return Result("questions answered", False, "no question file with [Answer]: tags")
    # The first docs folder that has questions is the one that answers for them.
    asked = [document for document in asked if (document.home, document.note) == (asked[0].home, asked[0].note)]
    left = [document for document in asked if EMPTY_ANSWER.search(document.text)]
    if left:
        return Result("questions answered", False, f"empty [Answer]: in {shown(left)}")
    return Result("questions answered", True, f"{len(asked)} question file(s), every answer filled")


def check_design(docs: Library) -> Result:
    found = [document for document in docs.planned if PLAN.search(document.name)]
    return _long_enough("design or plan", found, RULES.design_words, "no design, plan or stories file under inception/")


def _design(docs: Library) -> list[Document]:
    return [document for document in docs.planned if DESIGN.search(document.label)]


def check_sections(docs: Library) -> Result:
    """Each configured section (e.g. architecture, data model) must be a heading, or the name, of a design document."""
    words = " ".join(f"{document.name.replace('-', ' ')} {document.headings}" for document in _design(docs))
    missing = [section for section in RULES.sections if not re.search(rf"\b({section})\b", words)]
    if missing:
        names = ", ".join(section.split("|")[0] for section in missing)
        return Result("design sections", False, f"no heading for: {names} (in inception/application-design/)")
    return Result("design sections", True, "architecture and data model headings found")


def check_construction(docs: Library) -> Result:
    built = docs.those(lambda document: "construction" in document.folders) or docs.find(SUMMARY)
    found = [document for document in built if document.words >= 20]
    return Result("construction records", bool(found), shown(found) if found else "nothing under construction/ yet")


def check_audit(docs: Library) -> Result:
    found = docs.those(lambda document: document.name == "audit" or "audit" in document.folders)
    return Result("audit log", bool(found), "audit.md found" if found else "no audit.md", required=RULES.audit)


def _is_drawn(docs: Library, name: str) -> bool:
    """A data model may be drawn inside another design document in place of a file of its own."""
    kinds, image_name = _diagram_kinds().get(name, (set(), re.compile("$^")))
    return _drawn([document.text for document in _design(docs)], [], kinds, image_name)


def required_files(track: str) -> Check:
    def check_files(docs: Library) -> Result:
        found = {name: docs.find(name) for name in RULES.files(track)}
        missing = [name for name, documents in found.items() if not documents and not _is_drawn(docs, plain(name))]
        if missing:
            return Result("AI-DLC files", False, "missing: " + ", ".join(missing))
        every = [document for documents in found.values() for document in documents]
        unfilled = [document.shown for document in every if RULES.no_template and TEMPLATE_LINE.search(document.prose)]
        if unfilled:
            return Result("AI-DLC files", False, "starter template lines (<...>) left in: " + ", ".join(unfilled))
        return Result("AI-DLC files", True, f"{len(found)} required file(s) present and filled in")

    return check_files


def _drawn(texts: list[str], pictures: list[str], kinds: set[str], image_name: re.Pattern[str]) -> bool:
    if any(match.lower() in kinds for text in texts for match in MERMAID.findall(text)):
        return True
    shown_in = [Path(name).stem for text in texts for name in IMAGE.findall(text)]
    return any(image_name.search(name) for name in [*shown_in, *(picture.rsplit("/", 1)[-1] for picture in pictures)])


def check_diagrams(docs: Library) -> Result:
    texts = [document.text for document in _design(docs)]
    pictures = [picture for picture in docs.pictures() if DESIGN.search(picture)]
    kinds = _diagram_kinds()
    wanted = [name for name in RULES.diagrams if name in kinds]
    missing = [name for name in wanted if not _drawn(texts, pictures, *kinds[name])]
    if missing:
        detail = "no diagram for: " + ", ".join(missing) + " (Mermaid block or image in the design documents)"
        return Result("diagrams", False, detail)
    return Result("diagrams", True, ", ".join(wanted) + " drawn")


def _counted(documents: list[Document]) -> tuple[int, int]:
    text = "\n".join(document.prose for document in documents)
    return len(STORY.findall(text)), len(GIVEN.findall(text))


def check_stories(docs: Library) -> Result:
    """The stories document, else the folder of the stories, else any document about them: the first that has enough."""
    groups = (
        docs.find(STORIES),
        docs.those(lambda document: "user-stories" in document.folders),
        docs.those(lambda document: "stor" in document.label and "plan" not in document.name),
    )
    counts = [_counted(group) for group in groups if group] or [(0, 0)]
    enough = [(stories, criteria) for stories, criteria in counts if stories >= RULES.min_stories and criteria >= stories]
    stories, criteria = enough[0] if enough else max(counts)
    detail = f"{stories} stories, {criteria} Given/When/Then criteria"
    if not enough:
        detail += f" (needs {RULES.min_stories}+ stories, each with a criterion)"
    return Result("stories and acceptance criteria", bool(enough), detail, required=RULES.min_stories > 0)


def check_readme(docs: Library) -> Result:
    readme = next((path for path in docs.root.iterdir() if path.name.lower() == "readme.md" and path.is_file()), None)
    if readme is None:
        return Result("README", False, "no README.md at the repo root")
    page = Document(readme, PurePosixPath(readme.name), "")
    missing = [item.split("|")[0] for item in RULES.readme_sections if not re.search(rf"\b({item})\b", page.headings)]
    problems = ([f"{page.words} words (needs {RULES.readme_words})"] if page.words < RULES.readme_words else []) + (
        [f"no heading for: {', '.join(missing)}"] if missing else []
    )
    if TEMPLATE_LINE.search(page.prose):
        problems.append("starter template lines (<...>) left")
    return Result("README", not problems, "; ".join(problems) or f"{page.words} words, setup, usage and tests covered")


def check_ignore_files(docs: Library) -> Result:
    problems, dockerfiles = ignore_check.problems(docs.root, RULES.ignored)
    if problems:
        return Result("ignore files", False, "; ".join(problems), required=RULES.ignore_required)
    docker = f", .dockerignore for {dockerfiles} Dockerfile(s)" if dockerfiles else ""
    advice = ignore_check.advice(docs.root, RULES.ignored)
    covers = "secrets, no AI tool folder committed" if advice else "secrets and AI tool folders, none committed"
    detail = f".gitignore covers {covers}{docker}" + (f"; {advice}" if advice else "")
    return Result("ignore files", True, detail, required=RULES.ignore_required)


def check_api_docs(docs: Library) -> Result:
    names = tuple(name.lower() for name in RULES.api_names)
    found = [
        path.relative_to(top).as_posix() + note
        for top, note in docs.tops
        for path in sorted(top.rglob("*"))
        if path.suffix.lower() in {".yaml", ".yml", ".json"}
        and len(path.relative_to(top).parts) <= 4
        and not {"node_modules", ".git"} & set(path.relative_to(top).parts)
        and path.stem.lower().startswith(names)
    ]
    if found:
        return Result("API docs", True, ", ".join(found[:3]))
    return Result("API docs", False, "no OpenAPI document committed (for example docs/api/openapi.yaml)")


def _installed(root: Path) -> str:
    """Where BMAD is installed; a repo of several projects has it once, at its top."""
    places = [(root / name, f"{name}/") for name in RULES.bmad_dirs]
    places += [(root / SHARED / name, f"{name}/ at the top of the repo") for name in RULES.bmad_dirs]
    return next((where for folder, where in places if folder.is_dir()), "")


def check_bmad(track: str) -> Check:
    """BMAD is installed, and every business document names the agent that wrote it. The records AI-DLC writes in its own
    folder are not BMAD's, so they need no such line."""

    def check(docs: Library) -> Result:
        installed = _installed(docs.root)
        words = r"\W*".join(re.escape(word) for word in RULES.bmad_mark.rstrip(": ").split())
        mark = re.compile(rf"{words}\W*[:|]\W*\w", re.IGNORECASE)
        found = [docs.find(name) for name in RULES.files(track) if name in RULES.bmad_files]
        theirs = [documents for documents in found if documents and documents[0].home != RULES.own]
        unmarked = [documents[0].shown for documents in theirs if not any(mark.search(each.text) for each in documents)]
        problems = [] if installed else [f"BMAD not installed (no {' or '.join(RULES.bmad_dirs)} folder)"]
        problems += [f"no '{RULES.bmad_mark}' line in: " + ", ".join(unmarked)] if unmarked else []
        problems += [] if theirs else ["no business document that names a BMAD agent"]
        detail = "; ".join(problems) or f"installed in {installed}, agent named in {len(theirs)} business doc(s)"
        return Result("BMAD", not problems, detail, required=RULES.bmad)

    return check


def check_design_folder(docs: Library) -> Result:
    folder = docs.root / RULES.design_dir
    files = [path for path in folder.rglob("*") if path.is_file() and path.name.lower() != "readme.md"]
    if files:
        return Result("design files", True, f"{len(files)} file(s) in {RULES.design_dir}/")
    return Result("design files", False, f"put screens, a prototype or a Figma link file in {RULES.design_dir}/")


def check_desk_docs(docs: Library) -> Result:
    pages = (docs.root / RULES.desk_dir).rglob("*.md")
    words = sum(len(path.read_text(encoding="utf-8", errors="replace").split()) for path in pages)
    passed = words >= RULES.desk_words
    detail = f"{words} words in {RULES.desk_dir}/" + ("" if passed else f" (needs {RULES.desk_words})")
    return Result("service desk docs", passed, detail)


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
    """serves_api: the submission has a backend stack (API_DOCS_STACKS), so an OpenAPI document is required.
    Everyone is judged on the same list, a repo without docs folders too."""
    docs = library(root)
    bmad = [check_bmad(track)] if RULES.bmad else []
    api = [check_api_docs] if serves_api and track == "code" else []
    return [check(docs) for check in (check_docs, required_files(track), *bmad, *track_checks(track), *api)]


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
