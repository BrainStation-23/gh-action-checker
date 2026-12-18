"""Saved results, so a run checks only what changed. A learner is checked again when their repo has a new commit
(read with git ls-remote, no clone) or anything that decides the result changed: their entry, their settings, the
stacks file or the checker's own scripts and workflow. Everyone else keeps their saved result.

Saved per learner in modules/<module>/results/<id>.json: {"fingerprint", "head", "sources": {folder: commit},
"recheck", "checks": {check: result}}.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
from pathlib import Path
from typing import Any

from submissions import ROOT, Entry, sonar_on

CHECKER_FILES = ("scripts/*.py", "config/stacks.yml", "config/rules.yml", ".github/workflows/check-all.yml",
                 ".github/actions/toolchain/action.yml")
TIMEOUT = 20


def checker_hash() -> str:
    digest = hashlib.sha256()
    for pattern in CHECKER_FILES:
        for path in sorted(ROOT.glob(pattern)):
            digest.update(path.relative_to(ROOT).as_posix().encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()


def fingerprint(entry: Entry, checker: str) -> str:
    # recheck only picks what the next run checks; it never changes a result, so it is left out.
    raw = {key: value for key, value in entry.raw.items() if key != "recheck"}
    data = {"raw": raw, "settings": dict(entry.settings), "sonar": sonar_on(entry), "checker": checker}
    return hashlib.sha256(json.dumps(data, sort_keys=True, default=str).encode()).hexdigest()


def remote_head(entry: Entry) -> str:
    """The commit the repo's branch (or ref) points at now, or empty when it cannot be read."""
    return head_of(entry.repo, entry.ref)


def source_heads(entry: Entry) -> dict[str, str]:
    """The commit each extra repo or branch (sources:) points at now, by folder."""
    return {source["folder"]: head_of(source["repo"], source["ref"]) for source in entry.sources}


def recheck_key(entry: Entry) -> str:
    return ",".join(sorted(entry.recheck))


def head_of(repo: str, given: str) -> str:
    ref = given or "HEAD"
    try:
        done = subprocess.run(["git", "ls-remote", f"https://github.com/{repo}.git", ref],
                              capture_output=True, text=True, timeout=TIMEOUT, check=False,
                              env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    except subprocess.TimeoutExpired:
        return ""
    lines = [line.split("\t") for line in done.stdout.splitlines() if "\t" in line]
    preferred = [sha for sha, name in lines if name in {ref, f"refs/heads/{ref}", f"refs/tags/{ref}^{{}}"}]
    found = preferred or [sha for sha, _ in lines]
    return found[0] if done.returncode == 0 and found else ""


def branch_of(entry: Entry) -> str:
    """The branch the checker reads: the entry's ref, else the repo's default branch, or empty when unknown."""
    if entry.ref:
        return entry.ref
    try:
        done = subprocess.run(["git", "ls-remote", "--symref", f"https://github.com/{entry.repo}.git", "HEAD"],
                              capture_output=True, text=True, timeout=TIMEOUT, check=False,
                              env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    except subprocess.TimeoutExpired:
        return ""
    found = [line.split("\t")[0] for line in done.stdout.splitlines() if line.startswith("ref: refs/heads/")]
    return found[0].removeprefix("ref: refs/heads/") if done.returncode == 0 and found else ""


def path_of(entry: Entry) -> Path:
    return entry.module.path / "results" / f"{entry.id}.json"


def load(entry: Entry) -> dict[str, Any]:
    path = path_of(entry)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def save(entry: Entry, plan: dict[str, str], checks: dict[str, Any]) -> None:
    path = path_of(entry)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {"fingerprint": plan.get("fingerprint", ""), "head": plan.get("head", ""), "checks": checks,
            "sources": plan.get("sources") or {}, "recheck": plan.get("recheck", "")}
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def prune(folder: Path, keep: set[str], suffix: str) -> None:
    """Removes saved files of learners no longer listed in the module."""
    for path in folder.glob(f"*{suffix}") if folder.is_dir() else []:
        if path.name.removesuffix(suffix) not in keep:
            path.unlink()
