"""A bare copy of each public repo, read with git. Nothing is checked out and nothing from a repo is run."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
from collections.abc import Sequence
from pathlib import Path
from typing import Final

REPO: Final = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]{0,38}/(?!\.)[\w.-]{1,100}")
COMMIT: Final = re.compile(r"[0-9a-f]{7,64}")
SAFE: Final = (
    "core.hooksPath=/dev/null",
    "core.quotepath=off",
    "core.fsmonitor=false",
    "gc.auto=0",
    "credential.helper=",
    "pack.threads=1",
    "protocol.allow=never",
    "protocol.https.allow=always",
    "http.lowSpeedLimit=1000",
    "http.lowSpeedTime=20",
)
REFS: Final = ("+refs/heads/*:refs/heads/*", "+refs/tags/*:refs/tags/*")


class GitError(Exception):
    """git did not answer, or refused."""


class GitCopy:
    """One repo's bare copy in a folder of its own."""

    def __init__(self, folder: Path, repo: str, seconds: int) -> None:
        if not REPO.fullmatch(repo):
            raise GitError("not a repo name")
        self._path = folder / f"{repo.replace('/', '__')}.git"
        self._url = f"https://github.com/{repo}.git"
        self._seconds = seconds

    @property
    def exists(self) -> bool:
        return (self._path / "HEAD").is_file()

    def fetch(self) -> None:
        if not self.exists:
            shutil.rmtree(self._path, ignore_errors=True)
            self._path.mkdir(parents=True)
            self.run("init", "--quiet", "--bare")
        self.run("fetch", "--quiet", "--prune", "--no-write-fetch-head", self._url, *REFS)

    def heads(self) -> dict[str, str]:
        lines = self.run("for-each-ref", "--format=%(refname:lstrip=2)%00%(objectname)", "refs/heads").splitlines()
        return dict(line.split("\0", 1) for line in lines)

    def tags(self) -> int:
        return len(self.run("for-each-ref", "--format=%(refname)", "refs/tags").splitlines())

    def has(self, commit: str) -> bool:
        if not COMMIT.fullmatch(commit):
            return False
        return self._call("cat-file", "-e", f"{commit}^{{commit}}").returncode == 0

    def files(self, commit: str) -> list[tuple[str, int]]:
        """Every file of a commit with its size in bytes."""
        rows = (row.split("\t", 1) for row in self.run("ls-tree", "-r", "-l", "-z", commit).split("\0") if row)
        return [(path, int(size)) for about, path in rows if (size := about.split()[-1]).isdigit()]

    def lines(self, commit: str) -> dict[str, int]:
        """The number of lines of every text file of a commit."""
        found = self._call("grep", "-I", "-c", "-z", "-e", "", commit)
        rows = (row.partition("\0") for row in found.stdout.decode(errors="replace").split("\n") if "\0" in row)
        return {path.partition(":")[2]: int(count) for path, _, count in rows if count.isdigit()}

    def text(self, commit: str, path: str, most: int = 65_536) -> str:
        return self._call("cat-file", "blob", f"{commit}:{path}").stdout[:most].decode(errors="replace")

    def run(self, *words: str) -> str:
        done = self._call(*words)
        if done.returncode:
            raise GitError(done.stderr.decode(errors="replace").strip()[-200:])
        return done.stdout.decode(errors="replace")

    def _call(self, *words: str) -> subprocess.CompletedProcess[bytes]:
        try:
            return subprocess.run(self._command(words), capture_output=True, timeout=self._seconds, env=_environment(), check=False)
        except (OSError, subprocess.TimeoutExpired) as error:
            raise GitError(type(error).__name__) from error

    def _command(self, words: Sequence[str]) -> list[str]:
        settings = [part for setting in SAFE for part in ("-c", setting)]
        return ["git", "--git-dir", str(self._path), *settings, *words]


def _environment() -> dict[str, str]:
    return {
        "PATH": os.environ.get("PATH", os.defpath),
        "HOME": "/nonexistent",
        "LC_ALL": "C.UTF-8",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_ATTR_NOSYSTEM": "1",
        "GIT_TERMINAL_PROMPT": "0",
    }
