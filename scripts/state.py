"""Saved results, so a run checks only what changed. A learner is checked again when their repo has a new commit
(read with git ls-remote, no clone) or anything that decides the result changed: their entry, their settings, the
stacks file or the checker's own scripts and workflow. Everyone else keeps their saved result.
Once a lock (`lock:`) has passed, the last commit up to it is checked, and from then on that commit is final. Its
result then stays when only the checker itself changes: marks that were given do not move by themselves.

Saved per learner in modules/<module>/results/<id>.json: {"fingerprint", "asked": the fingerprint without the checker,
"head", "sources": {folder: commit}, "recheck", "checks": {check: result}, "lock": the lock the commits are final for}.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from submissions import ROOT, Entry, sonar_on

CHECKER_FILES = ("scripts/*.py", "config/stacks.yml", "config/rules.yml", "config/gitleaks.toml", ".github/workflows/check-all.yml",
                 ".github/actions/toolchain/action.yml")
TIMEOUT = 20
HISTORY_TIMEOUT = 60
NO_COMMIT = "none"  # what last_head says of a repo with no commit up to the lock


def checker_hash() -> str:
    digest = hashlib.sha256()
    for pattern in CHECKER_FILES:
        for path in sorted(ROOT.glob(pattern)):
            digest.update(path.relative_to(ROOT).as_posix().encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()


def fingerprint(entry: Entry, checker: str) -> str:
    # recheck only picks what the next run checks and a lock picks the commit; neither changes a result.
    raw = {key: value for key, value in entry.raw.items() if key not in {"recheck", "lock"}}
    settings = {key: value for key, value in entry.settings.items() if key != "LOCK_ZONE"}
    data = {"raw": raw, "settings": settings, "sonar": sonar_on(entry), "checker": checker}
    words = json.loads(json.dumps(data, default=str))  # a key like `on` or 1 becomes a word: only words can be sorted
    return hashlib.sha256(json.dumps(words, sort_keys=True).encode()).hexdigest()


def settled(entry: Entry, saved: dict[str, Any], asked: str) -> bool:
    """After the lock a result is old only when what was asked of the learner changed. An older save does not say."""
    return bool(saved.get("fingerprint")) and locked(entry) and saved.get("asked", asked) == asked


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


def locked(entry: Entry) -> bool:
    return bool(entry.lock) and datetime.fromisoformat(entry.lock) < datetime.now(timezone.utc)


def lock_text(entry: Entry) -> str:
    return f"{entry.lock[:16]} {entry.lock[19:]}".replace("T", " ")


def lock_key(entry: Entry) -> str:
    """The lock and the repos it holds. Saved with a result, it says the commits of that result are final."""
    sources = [f"{source['folder']}={source['repo']}@{source['ref']}" for source in entry.sources]
    return " ".join([entry.lock, f"{entry.repo}@{entry.ref}", *sources])


def last_commit(folder: Path, when: str, *starts: str) -> str:
    """The last commit of a branch made up to a moment, or empty. A merge counts from when it was made."""
    words = ["rev-list", "-1", "--first-parent", f"--before={when}", *(starts or ["HEAD"])]
    return subprocess.run(["git", "-C", str(folder), *words], capture_output=True, text=True, timeout=HISTORY_TIMEOUT,
                          check=False).stdout.strip()


def last_head(repo: str, given: str, when: str, checked: str) -> str:
    """last_commit of a repo on the host: NO_COMMIT when there is none, empty when the repo cannot be read.
    The commit checked before counts too, so a branch rewritten after the lock does not take it away."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        def git(*words: str) -> bool:
            # By itself git goes on tidying the folder after a fetch, while the folder is being deleted.
            return subprocess.run(["git", "-C", folder, "-c", "maintenance.auto=false", *words], capture_output=True,
                                  timeout=HISTORY_TIMEOUT, check=False,
                                  env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}).returncode == 0

        # Only commits are fetched, none of their files.
        url = f"https://github.com/{repo}.git"
        fetch = ("fetch", "--quiet", "--filter=tree:0", url)
        try:
            if not (git("init", "--quiet", "--bare") and git(*fetch, f"+{given or 'HEAD'}:refs/last/head")):
                # A repo that answers and has no such branch is empty, not unreadable.
                return NO_COMMIT if git("ls-remote", url) and not head_of(repo, given) else ""
            before = [checked] if checked not in {"", NO_COMMIT} and git(*fetch, checked) else []
            return last_commit(Path(folder), when, "refs/last/head", *before) or NO_COMMIT
        except subprocess.TimeoutExpired:
            return ""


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


def _text(data: dict[str, Any]) -> str:
    return json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n"


def save(entry: Entry, plan: dict[str, Any], checks: dict[str, Any]) -> None:
    path = path_of(entry)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {"fingerprint": plan.get("fingerprint", ""), "asked": plan.get("asked", ""), "head": plan.get("head", ""), "checks": checks,
            "sources": plan.get("sources") or {}, "recheck": plan.get("recheck", ""),
            **({"lock": plan["lock"]} if plan.get("lock") else {})}
    path.write_text(_text(data), encoding="utf-8")


def is_whole(result: dict[str, Any]) -> bool:
    """A check that ended, with every part of it."""
    parts = result.get("items")
    found = [result, *(part for part in parts if isinstance(part, dict))] if isinstance(parts, list) else [result]
    return all(one.get("status", "missing") != "missing" for one in found)


def with_earlier(entry: Entry, plan: dict[str, Any], results: dict[str, Any], commits: set[str]) -> dict[str, Any]:
    """A check that did not end keeps what it found earlier on the same commit. `commits`: what this run looked at. The
    plan of a targeted run repeats the saved commit, so each result is asked for its own."""
    saved = load(entry)
    if any((saved.get(key) or "") != (plan.get(key) or "") for key in ("asked", "sources")):
        return results
    earlier = {key: found for key, found in (saved.get("checks") or {}).items()
               if found.get("commit") in commits and is_whole(found) and not is_whole(results.get(key, {}))}
    return {**results, **earlier}


def end_recheck(entry: Entry, plan: dict[str, Any]) -> None:
    """A recheck: that left no result at all is over too, so it does not hold up everybody else for ever.
    Without a fingerprint the learner gets a full check in the next run."""
    saved = load(entry)
    if saved:
        path_of(entry).write_text(_text({**saved, "recheck": plan.get("recheck", ""), "fingerprint": ""}), encoding="utf-8")


def prune(folder: Path, keep: set[str], suffix: str) -> None:
    """Removes saved files of learners no longer listed in the module."""
    for path in folder.glob(f"*{suffix}") if folder.is_dir() else []:
        if path.name.removesuffix(suffix) not in keep:
            path.unlink()
