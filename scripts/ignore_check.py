"""The ignore files of a project: .gitignore covers secrets, no AI tool folder is committed, and every Dockerfile builds
behind a .dockerignore that keeps the history and the secrets out of the image."""

from __future__ import annotations

import fnmatch
from dataclasses import dataclass
from pathlib import Path

from one_folder import SHARED


@dataclass(frozen=True)
class Cover:
    """What each kind of ignore file must name, and the folders git must not hold."""

    git: list[str]
    docker: list[str]
    ai_dirs: list[str]


def _patterns(path: Path) -> list[str]:
    if not path.is_file():
        return []
    lines = (line.strip() for line in path.read_text(encoding="utf-8-sig", errors="replace").splitlines())
    return [line for line in lines if line and not line.startswith(("#", "!"))]


def _covers(patterns: list[str], name: str) -> bool:
    """True when an ignore pattern matches the file or folder name (.env, .claude)."""
    bare = name.strip("/")
    cores = (pattern.strip("/").removeprefix("**/").removesuffix("/**").removesuffix("/*") for pattern in patterns)
    return any(fnmatch.fnmatch(bare, core) for core in cores)


def _dockerfiles(root: Path, ai_dirs: list[str]) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*Dockerfile*")
        if path.is_file()
        and len(path.relative_to(root).parts) <= 4
        and not {"node_modules", ".git", *ai_dirs} & set(path.relative_to(root).parts)
        and (path.name == "Dockerfile" or path.name.startswith("Dockerfile.") or path.name.endswith(".Dockerfile"))
        and path.suffix != ".dockerignore"
    )


def _gitignores(root: Path) -> list[Path]:
    """git reads the .gitignore of every folder above a file, so the one at the top of a shared repo counts as well."""
    return [path for path in (root / ".gitignore", root / SHARED / ".gitignore") if path.is_file()]


def _uncovered(root: Path, names: list[str]) -> list[str]:
    patterns = [pattern for path in _gitignores(root) for pattern in _patterns(path)]
    return [name for name in names if not _covers(patterns, name)]


def _gitignore(root: Path, cover: Cover) -> list[str]:
    if not _gitignores(root):
        return ["no .gitignore at the repo root"]
    missing = _uncovered(root, cover.git)
    return [".gitignore does not cover: " + ", ".join(missing)] if missing else []


def advice(root: Path, cover: Cover) -> str:
    """The AI tool folders .gitignore does not name yet. A tool nobody used is no fault; a committed folder is a problem."""
    missing = _uncovered(root, cover.ai_dirs)
    return "worth adding to .gitignore: " + ", ".join(missing) if missing else ""


def _dockerignore(root: Path, dockerfile: Path, cover: Cover) -> str:
    """Docker reads the one beside the Dockerfile or the one of the folder it builds from, which is any folder above it."""
    above = [folder for folder in dockerfile.parents if folder == root or root in folder.parents]
    places = [dockerfile.with_name(f"{dockerfile.name}.dockerignore"), *(folder / ".dockerignore" for folder in above)]
    found = [path for path in places if path.is_file()]
    if not found:
        return f"no .dockerignore for {dockerfile.relative_to(root).as_posix()}"
    missing = [[name for name in cover.docker if not _covers(_patterns(path), name)] for path in found]
    if not all(missing):
        return ""
    return f"{found[0].relative_to(root).as_posix()} does not cover: {', '.join(missing[0])}"


def problems(root: Path, cover: Cover) -> tuple[list[str], int]:
    """What is wrong, and the number of Dockerfiles looked at."""
    committed = [f"{name}/" for name in cover.ai_dirs if (root / name).exists()]
    dockerfiles = _dockerfiles(root, cover.ai_dirs)
    behind = [_dockerignore(root, path, cover) for path in dockerfiles]
    found = [
        *_gitignore(root, cover),
        *(["AI tool folder committed: " + ", ".join(committed)] if committed else []),
        *(problem for problem in behind if problem),
    ]
    return found, len(dockerfiles)
