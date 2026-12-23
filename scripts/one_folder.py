"""folder: the repo holds other projects too. The clone keeps this project's folder as its root, so no check sees the rest.

What a repo keeps once for all its projects is set aside in .git/shared, where only the document checks look: that BMAD is
installed, the .gitignore at the top, and the documents at the top that belong to this project. Those are the ones
written or changed since the project's folder appeared; older ones are another project's. docs: in submissions.yml
names a folder at the top that holds this project's documents, and then all of it counts."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from submissions import Entry, docs_folders

CUT = "only-folder"  # left in .git once the clone holds nothing but the learner's folder
SHARED = ".git/shared"
OLDER = "older"  # in SHARED: the docs folders at the top that are another project's


def _git(work: Path, *words: str) -> list[str]:
    done = subprocess.run(["git", "-C", str(work), "-c", "core.quotepath=off", *words], capture_output=True, text=True, check=False)
    return done.stdout.splitlines()


def _since(work: Path, folder: str) -> set[str]:
    """The files written or changed in the project's first commit or later."""
    born = _git(work, "log", "--format=%H", "--reverse", "--", folder)
    if not born:
        return set()
    before = _git(work, "rev-parse", "--verify", "--quiet", f"{born[0]}^")
    span = f"{before[0]}..HEAD" if before else "HEAD"
    return {line for line in _git(work, "log", "--format=", "--name-only", span) if line}


def _belongs(path: Path, named: str, since: set[str]) -> bool:
    return path.is_relative_to(named) if named else path.as_posix() in since


def _keep_documents(entry: Entry, work: Path, shared: Path) -> None:
    folders = {name.lower() for name in docs_folders(entry.settings)}
    since = _since(work, entry.folder)
    older = []
    for home in sorted(path for path in work.iterdir() if path.is_dir() and path.name.lower() in folders):
        files = [path for path in home.rglob("*") if path.is_file() and not path.is_symlink()]
        ours = [path for path in files if _belongs(path.relative_to(work), entry.docs, since)]
        for path in ours:
            place = shared / path.relative_to(work)
            place.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, place)
        older += [home.name] if files and not ours else []
    if older:
        (shared / OLDER).write_text("\n".join(older), encoding="utf-8")


def set_aside(entry: Entry, work: Path) -> None:
    shared = work / SHARED
    shutil.rmtree(shared, ignore_errors=True)
    shared.mkdir(parents=True)
    for name in entry.settings.items_of("BMAD_DIRS"):
        if (work / name).is_dir():
            (shared / name).mkdir()
    if (work / ".gitignore").is_file():
        shutil.copyfile(work / ".gitignore", shared / ".gitignore")
    _keep_documents(entry, work, shared)


def only_folder(entry: Entry, work: Path) -> int:
    if not entry.folder:
        return 0
    inside = work / entry.folder
    if not inside.is_dir() or work.resolve() not in inside.resolve().parents:
        print(f"::error::{entry.name}: there is no folder {entry.folder} at this commit; nothing is checked.")
        return 1
    set_aside(entry, work)
    with tempfile.TemporaryDirectory(dir=work.parent) as aside:
        kept = Path(shutil.move(inside, aside))
        for path in work.iterdir():
            if path.name == ".git":
                continue
            if path.is_dir() and not path.is_symlink():
                shutil.rmtree(path)
            else:
                path.unlink()
        for path in kept.iterdir():
            shutil.move(path, work / path.name)
    (work / ".git" / CUT).touch()
    print(f"Only {entry.folder}/ of the repo is checked, with the documents at its top that belong to it.")
    return 0
