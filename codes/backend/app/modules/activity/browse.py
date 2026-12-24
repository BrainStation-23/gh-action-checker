"""One repo to look around in, read from its bare copy: no question to the code host, so no hourly limit."""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import Final

from app.contracts import Asking, BadQuestion, Json
from app.enums import RepoPart
from app.modules.activity.git import GitCopy
from app.modules.activity.history import CELL, RECORD

REF: Final = re.compile(r"(?!-)(?!.*\.\.)[\w./#@+-]{1,200}")
MOST_TEXT: Final = 1_000_000
MOST_PICTURE: Final = 12_000_000
MOST_PATCH: Final = 60_000
MOST_PATCHES: Final = 1_500_000
MOST_BLAME: Final = 8_000_000
MOST_FOUND: Final = 200
MOST_REFS: Final = 60
GRAPH: Final = 300
MOST_STEPS: Final = 2000
LINE: Final = 400
FOLDER: Final = -1
SUBMODULE: Final = -2
MAIN: Final = ("main", "master", "develop")
COMMIT: Final = RECORD + CELL.join(("%H", "%P", "%an", "%aI", "%B"))
SHORT: Final = RECORD + CELL.join(("%H", "%P", "%an", "%aI", "%s", "%D"))
CHANGED: Final = RECORD + CELL.join(("%H", "%an", "%aI", "%s"))
STATUS: Final = {"A": "added", "D": "removed", "M": "modified", "R": "renamed", "C": "copied", "T": "changed"}
OWNER: Final = re.compile(r"([0-9a-f]{40}) \d+ (\d+)(?: (\d+))?")
PATCH: Final = re.compile(r"^diff --git ", re.MULTILINE)


def _sha(copy: GitCopy, ref: str) -> str:
    """The commit a branch, a tag or a hash names. Raises BadQuestion for anything else."""
    if not REF.fullmatch(ref):
        raise BadQuestion("ref")
    for name in (f"refs/heads/{ref}", f"refs/tags/{ref}", ref):
        found = copy.answer("rev-parse", "--verify", "--quiet", "--end-of-options", f"{name}^{{commit}}").strip()
        if found:
            return found
    raise BadQuestion("ref")


def _path(path: str) -> str:
    if len(path) > 500 or "\0" in path or path.startswith(("/", "-")) or ".." in path.split("/"):
        raise BadQuestion("path")
    return path


def main_branch(heads: dict[str, str]) -> str:
    return next((name for name in MAIN if name in heads), next(iter(heads), ""))


def _records(text: str, cells: int) -> Iterator[list[str]]:
    for record in text.split(RECORD)[1:]:
        found = record.rstrip("\n").split(CELL, cells - 1)
        if len(found) == cells:
            yield found


def _commit(cells: list[str]) -> Json:
    sha, parents, name, written, message = cells
    return {"sha": sha, "message": message.strip(), "parents": len(parents.split()), "name": name, "login": "", "at": written}


def refs(copy: GitCopy, _: Asking) -> Json:
    """Every branch against the one that is checked, and every tag."""
    heads = copy.branches()
    main = copy.share.branch if copy.share.branch in heads else main_branch(heads)
    base = heads.get(main, "")
    form = "--format=%(refname:lstrip=2)%00%(objectname)%00%(creatordate:iso-strict)%00%(*objectname)"
    tags = [row.split("\0") for row in copy.run("for-each-ref", "--sort=-creatordate", f"--count={MOST_REFS}", form, "refs/tags").splitlines()]
    return {
        "main": main,
        "branches": [_branch(copy, name, sha, base) for name, sha in list(heads.items())[:MOST_REFS]],
        "tags": [{"name": name, "sha": inner or sha, "at": written} for name, sha, written, inner in tags],
    }


def _branch(copy: GitCopy, name: str, sha: str, base: str) -> Json:
    behind, _, ahead = copy.run("rev-list", "--left-right", "--count", f"{base}...{sha}").strip().partition("\t")
    written, _, who = copy.run("log", "-1", f"--format=%cI{CELL}%an", sha).strip("\n").partition(CELL)
    return {"name": name, "sha": sha, "ahead": int(ahead), "behind": int(behind), "at": written, "by": who}


def tree(copy: GitCopy, asked: Asking) -> Json:
    rows = (row.split("\t", 1) for row in copy.run("ls-tree", "-r", "-t", "-l", "-z", _sha(copy, asked.ref)).split("\0") if row)
    kinds = {"tree": FOLDER, "commit": SUBMODULE}
    split = ((about.split(), path) for about, path in rows)
    return {"cut": False, "files": [[path, kinds.get(kind, int(size) if size.isdigit() else 0)] for (_, kind, _, size), path in split]}


def latest(copy: GitCopy, asked: Asking) -> Json:
    """The commit that last changed each entry of a folder; an entry untouched for MOST_STEPS commits is left out."""
    sha, folder = _sha(copy, asked.ref), _path(asked.path).rstrip("/")
    where = ("--", f":(literal){folder}") if folder else ()
    found = copy.run("log", f"--max-count={MOST_STEPS}", "--no-renames", "--name-only", f"--format={CHANGED}", sha, *where)
    start = len(folder) + 1 if folder else 0
    entries: dict[str, Json] = {}
    for record in found.split(RECORD)[1:]:
        head, _, paths = record.partition("\n")
        told = head.split(CELL, 3)
        if len(told) < 4:  # the rest of a title that holds the sign between two records
            continue
        commit, name, written, title = told
        for path in filter(None, paths.split("\n")):
            entries.setdefault(path[start:].partition("/")[0], {"sha": commit, "name": name, "at": written, "title": title})
    return {"entries": entries}


def text(copy: GitCopy, asked: Asking) -> Json:
    """A file's text; bytes with a zero among the first are no text."""
    sha, path = _sha(copy, asked.ref), _path(asked.path)
    size = copy.size(sha, path)
    if size is None:
        raise BadQuestion("path")
    body = copy.blob(sha, path, MOST_TEXT)
    plain = b"\0" not in body[:8000]
    return {"text": body.decode(errors="replace") if plain else None, "cut": size > MOST_TEXT, "bytes": size}


def picture(copy: GitCopy, asked: Asking) -> bytes:
    sha, path = _sha(copy, asked.ref), _path(asked.path)
    size = copy.size(sha, path)
    if size is None or size > MOST_PICTURE:
        raise BadQuestion("path")
    return copy.blob(sha, path, MOST_PICTURE)


def commits(copy: GitCopy, asked: Asking) -> Json:
    where = ("--follow", "--", f":(literal){_path(asked.path)}") if asked.path else ()
    skip = (asked.page - 1) * asked.per
    found = copy.run("log", f"--format={COMMIT}", f"--max-count={asked.per}", f"--skip={skip}", _sha(copy, asked.ref), *where)
    return {"commits": [_commit(cells) for cells in _records(found, 5)]}


def commit(copy: GitCopy, asked: Asking) -> Json:
    sha = _sha(copy, asked.ref)
    about = next(_records(copy.run("log", "-1", f"--format={COMMIT}", sha), 5))
    sides = [f"{sha}^1", sha] if about[1] else ["--root", sha]
    fixed = ("diff-tree", "-r", "-M", "--no-commit-id", "--no-ext-diff", "--no-textconv")
    names = copy.run(*fixed, "--name-status", "-z", *sides).split("\0")
    counts = copy.run(*fixed, "--numstat", "-z", *sides).split("\0")
    files = list(_changes(names, counts))
    patches = PATCH.split(copy.first(MOST_PATCHES, *fixed, "-p", *sides))[1:]
    for file, patch in zip(files, patches, strict=False):
        body = patch.partition("\n@@")[2]
        file["patch"] = f"@@{body}"[:MOST_PATCH].rstrip("\n") if body else ""
    return {**_commit(about), "added": sum(one["added"] for one in files), "removed": sum(one["removed"] for one in files), "files": files}


def _changes(names: list[str], counts: list[str]) -> Iterator[Json]:
    """git names a renamed file twice, in both lists; the lists keep the same order."""
    name, count = iter(names), iter(counts)
    for status in name:
        if not status:
            return
        renamed = status[0] in "RC"
        before = next(name) if renamed else ""
        path = next(name)
        added, _, rest = next(count).partition("\t")
        removed = rest.partition("\t")[0]
        if renamed:
            next(count), next(count)
        number = [int(one) if one.isdigit() else 0 for one in (added, removed)]
        yield {"path": path, "from": before, "status": STATUS.get(status[0], "changed"), "added": number[0], "removed": number[1], "patch": ""}


def compare(copy: GitCopy, asked: Asking) -> Json:
    base, head = _sha(copy, asked.base), _sha(copy, asked.ref)
    behind, _, ahead = copy.run("rev-list", "--left-right", "--count", f"{base}...{head}").strip().partition("\t")
    return {"ahead": int(ahead), "behind": int(behind)}


def graph(copy: GitCopy, _: Asking) -> Json:
    """The newest commits of every branch with their parents, for the drawing of branches and merges."""
    found = copy.run("log", "--branches", "--tags", "--topo-order", "--decorate=short", f"--max-count={GRAPH}", f"--format={SHORT}")
    rows = [
        {"sha": sha, "parents": parents.split(), "name": name, "at": written, "title": title, "refs": [one.strip() for one in names.split(",") if one.strip()]}
        for sha, parents, name, written, title, names in _records(found, 6)
    ]
    return {"commits": rows, "cut": len(rows) == GRAPH}


def blame(copy: GitCopy, asked: Asking) -> Json:
    """Who wrote each run of lines last, and in which commit."""
    found = copy.first(MOST_BLAME, "blame", "--porcelain", _sha(copy, asked.ref), "--", _path(asked.path))
    runs: list[list[str | int]] = []
    about: dict[str, Json] = {}
    sha = ""
    for line in found.split("\n"):
        head = OWNER.fullmatch(line)
        if head:
            sha = head[1]
            about.setdefault(sha, {})
            if head[3]:
                runs.append([sha, int(head[2]), int(head[3])])
            continue
        name, _, value = line.partition(" ")
        if not line.startswith("\t") and name in {"author", "author-time", "summary"}:
            about[sha][name] = value
    known = {one: {"name": told.get("author", ""), "at": int(told.get("author-time", 0)), "title": told.get("summary", "")} for one, told in about.items()}
    return {"runs": runs, "commits": known}


def search(copy: GitCopy, asked: Asking) -> Json:
    """The lines that hold what was typed, letter for letter but for its case."""
    if not 2 <= len(asked.find) <= 100 or "\0" in asked.find:
        raise BadQuestion("q")
    found = copy.first(MOST_PATCHES, "grep", "-I", "-i", "-n", "-z", "-F", "-m", "20", "-e", asked.find, _sha(copy, asked.ref))
    rows = [row.split("\0", 2) for row in found.split("\n") if row.count("\0") >= 2]
    lines = [[path.partition(":")[2], int(line_number), line[:LINE]] for path, line_number, line in rows[:MOST_FOUND] if line_number.isdigit()]
    return {"lines": lines, "cut": len(rows) > MOST_FOUND}


PARTS: Final = {
    RepoPart.REFS: refs,
    RepoPart.TREE: tree,
    RepoPart.LATEST: latest,
    RepoPart.TEXT: text,
    RepoPart.COMMITS: commits,
    RepoPart.COMMIT: commit,
    RepoPart.COMPARE: compare,
    RepoPart.GRAPH: graph,
    RepoPart.BLAME: blame,
    RepoPart.SEARCH: search,
}
