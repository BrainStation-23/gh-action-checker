"""A bare copy of each public repo, read with git. Nothing is checked out and nothing from a repo is run."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import threading
from collections.abc import Sequence
from dataclasses import replace
from datetime import datetime
from functools import cache
from pathlib import Path
from time import monotonic
from typing import Final

from app.contracts import Share
from app.support.repos import folder_name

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
MOST_FOUND: Final = 4_000_000
WHOLE: Final = Share()
REFS: Final = ("+refs/heads/*:refs/heads/*", "+refs/tags/*:refs/tags/*")


class GitError(Exception):
    """git did not answer, or refused."""


@cache
def git_version() -> str:
    """Asked until git answers, then known. Raises GitError when there is no git."""
    try:
        done = subprocess.run(["git", "--version"], capture_output=True, timeout=5, env=_environment(), check=True)
    except (OSError, subprocess.SubprocessError) as error:
        raise GitError(type(error).__name__) from error
    return done.stdout.decode(errors="replace").removeprefix("git version ").partition(" ")[0].strip()


class GitCopy:
    """One repo's bare copy in a folder of its own. `share` is the part of it that is counted; every path is seen from its folder."""

    def __init__(self, folder: Path, repo: str, seconds: int, retries: int = 0, url: str = "", share: Share = WHOLE) -> None:
        try:
            self._path = folder / f"{folder_name(repo)}.git"
        except ValueError as error:
            raise GitError(str(error)) from error
        self._url = url
        self._seconds = seconds
        self._retries = retries
        self.share = share

    @property
    def exists(self) -> bool:
        return (self._path / "HEAD").is_file()

    def fetch(self) -> None:
        if not self.exists:
            shutil.rmtree(self._path, ignore_errors=True)
            self._path.mkdir(parents=True)
            self.run("init", "--quiet", "--bare")
        for tried in range(self._retries + 1):
            try:
                self.run("fetch", "--quiet", "--prune", "--no-write-fetch-head", self._url, *REFS)
                return
            except GitError:
                if tried < self._retries:
                    continue
                # An empty copy left here would be read as a repo without commits.
                if not self.branches():
                    shutil.rmtree(self._path, ignore_errors=True)
                raise

    def branches(self) -> dict[str, str]:
        """Every branch of the repo with its last commit."""
        lines = self.run("for-each-ref", "--format=%(refname:lstrip=2)%00%(objectname)", "refs/heads").split("\n")
        return {name: commit for name, _, commit in (line.partition("\0") for line in lines) if commit}

    def refs(self) -> str:
        """Every branch and tag with what it points at: the same text as long as nothing new came."""
        return self.run("for-each-ref", "--format=%(refname) %(objectname)", "refs/heads", "refs/tags")

    def heads(self) -> dict[str, str]:
        """The branches that are counted. A later module has its own branch; the first one has all the others."""
        every, share = self.branches(), self.share
        if share.before:
            return {share.branch: every[share.branch]} if share.branch in every else every
        return self._related({name: sha for name, sha in every.items() if name not in share.others} or every)

    def _related(self, heads: dict[str, str]) -> dict[str, str]:
        """Without the branches that share no history with the marked one: another project kept in the same repo."""
        marked = heads.get(self.share.branch)
        if marked is None or len(self.run("rev-list", "--max-parents=0", *heads.values()).split()) < 2:
            return heads
        return {name: sha for name, sha in heads.items() if sha == marked or not self._call("merge-base", marked, sha).returncode}

    def narrow(self, branch: str) -> str:
        """Counts this branch alone from here on and names its last commit. One without the project's folder is counted whole."""
        every, share = self.branches(), self.share
        tip = every[branch]
        folder = "" if share.folder and self._call("cat-file", "-e", f"{tip}:{share.folder}").returncode else share.folder
        self.share = replace(share, branch=branch, folder=folder, others=tuple(name for name in every if name != branch))
        return tip

    def log(self, *words: str) -> str:
        """The commits that are counted, the newest first. Work that was merged into the module before still counts."""
        folder, every = self.share.folder, self.branches()
        own = list(self.heads().values())
        known = [every.get(name) or name for name in self.share.before if name in every or self.has(name)]
        # Once the earlier module's branch holds this work too, only the commit that was checked tells the two apart.
        checked = [] if folder else [name for name in self.share.before if self.has(name)]
        held = next((one for one in (known, checked) if one and self.run("rev-list", "-1", *own, "--not", *one).strip()), [])
        since = ["--not", *held] if held else []
        inside = [f"--relative={folder}"] if folder else []
        return self.run("log", "--date-order", *inside, *words, *own, *since, "--", *([folder] if folder else []))

    def _tree(self, commit: str) -> str:
        return f"{commit}:{self.share.folder}" if self.share.folder else commit

    def _file(self, commit: str, path: str) -> str:
        return f"{commit}:{self.share.folder}/{path}" if self.share.folder else f"{commit}:{path}"

    def _listed(self, commit: str, *words: str) -> list[list[str]]:
        """The rows of a commit's tree. A commit from before the project's folder was made has none."""
        tree = self._tree(commit)
        if self.share.folder and self._call("cat-file", "-e", tree).returncode:
            return []
        return [row.split("\t", 1) for row in self.run("ls-tree", "-r", *words, "-z", tree).split("\0") if row]

    def heads_at(self, until: str) -> dict[str, str]:
        """The branches as they stood at the lock date: each with its last commit made up to it."""
        then = ((name, self.last(sha, until)) for name, sha in self.heads().items())
        return {name: sha for name, sha in then if sha}

    def last(self, commit: str, until: str) -> str:
        """The last commit of a line made up to the lock date; the commit itself when there is no date. Empty: none."""
        if not self.has(commit):
            return ""
        return self.run("rev-list", "-1", "--first-parent", f"--before={until}", commit).strip() if until else commit

    def made(self, commit: str) -> str:
        """When a commit was put there, by the clock the lock date is held against. Empty: the copy has no such commit."""
        return self.run("show", "--no-patch", "--format=%cI", commit).strip() if self.has(commit) else ""

    def added(self, commit: str, path: str) -> str:
        """When a file came into the repo under this name, as its commit says. Empty when git does not tell."""
        whole = f"{self.share.folder}/{path}" if self.share.folder else path
        return self.answer("log", "-1", "--format=%cI", "--diff-filter=A", commit, "--", f":(literal){whole}").strip()

    def tags(self, until: str = "") -> int:
        made = self.run("for-each-ref", "--format=%(creatordate:unix)", "refs/tags").splitlines()
        if not until:
            return len(made)
        last = datetime.fromisoformat(until).timestamp()
        return sum(int(one or 0) <= last for one in made)

    def has(self, commit: str) -> bool:
        if not COMMIT.fullmatch(commit):
            return False
        return self._call("cat-file", "-e", f"{commit}^{{commit}}").returncode == 0

    def files(self, commit: str) -> list[tuple[str, int]]:
        """Every file of a commit with its size in bytes."""
        return [(path, int(size)) for about, path in self._listed(commit, "-l") if (size := about.split()[-1]).isdigit()]

    def lines(self, commit: str) -> dict[str, int]:
        """The number of lines of every text file of a commit."""
        tree = self._tree(commit)
        found = self._call("grep", "-I", "-c", "-z", "-e", "", tree)
        rows = (row.partition("\0") for row in found.stdout.decode(errors="replace").split("\n") if "\0" in row)
        return {path.removeprefix(f"{tree}:"): int(count) for path, _, count in rows if count.isdigit()}

    def blobs(self, commit: str) -> dict[str, str]:
        """The id of every file's content: two files with one id say the same."""
        return {path: about.split()[2] for about, path in self._listed(commit)}

    def matching(self, commit: str, words: str, most: int, but: Sequence[str] = ()) -> list[tuple[str, int, str]]:
        """The lines of text files that hold one of the words, whatever their case: path, line number, line. `but` are pathspecs."""
        tree = self._tree(commit)
        found = self.first(MOST_FOUND, "grep", "-I", "-i", "-n", "-z", "-E", "-e", words, tree, "--", *but)
        rows = (row.split("\0", 2) for row in found.split("\n")[:most])
        return [(row[0].removeprefix(f"{tree}:"), int(row[1]), row[2]) for row in rows if len(row) == 3 and row[1].isdigit()]

    def whole(self, commit: str) -> list[str]:
        """Every path of the repo, seen from its top."""
        return [path for path in self.run("ls-tree", "-r", "-z", "--name-only", commit).split("\0") if path]

    def workflows_above(self, commit: str) -> list[str]:
        """The workflows at the top of the repo that name the project's folder: they are the project's too."""
        folder = self.share.folder
        if not folder:
            return []
        found = self._call("grep", "-l", "-z", "-F", "-e", folder, commit, "--", ".github/workflows")
        return [path.partition(":")[2] for path in found.stdout.decode(errors="replace").split("\0") if path]

    def text(self, commit: str, path: str, most: int = 65_536) -> str:
        return self.first(most, "cat-file", "blob", self._file(commit, path))

    def texts(self, commit: str, paths: Sequence[str]) -> list[tuple[str, str]]:
        """Many files of a commit at once, each with its text. The caller sees to their size."""
        ids = self.blobs(commit)
        wanted = [path for path in paths if path in ids]
        if not wanted:
            return []
        said = self._call("cat-file", "--batch", told="".join(f"{ids[path]}\n" for path in wanted).encode()).stdout
        found, spot = [], 0
        for path in wanted:
            head = said.find(b"\n", spot)
            size = said[spot:head].rpartition(b" ")[2]
            if head < 0 or not size.isdigit():
                raise GitError("a file was not given")
            ends = head + 1 + int(size)
            found.append((path, said[head + 1 : ends].decode(errors="replace")))
            spot = ends + 1
        return found

    def size(self, commit: str, path: str) -> int | None:
        """How large a file is in bytes, or None when the commit has no such file. A folder is none."""
        if self._call("cat-file", "-t", self._file(commit, path)).stdout.strip() != b"blob":
            return None
        found = self._call("cat-file", "-s", self._file(commit, path))
        return None if found.returncode else int(found.stdout)

    def blob(self, commit: str, path: str, most: int) -> bytes:
        """The first `most` bytes of a file as they are."""
        return self._first(most, "cat-file", "blob", self._file(commit, path))

    def first(self, most: int, *words: str) -> str:
        """As much of a long answer as is used: a file of a repo may be larger than the memory of this server."""
        return self._first(most, *words).decode(errors="replace")

    def answer(self, *words: str) -> str:
        """What git says when saying nothing is an answer too: no match, no such name."""
        return self._call(*words).stdout.decode(errors="replace")

    def run(self, *words: str) -> str:
        done = self._call(*words)
        if done.returncode:
            raise GitError(done.stderr.decode(errors="replace").strip()[-200:])
        return done.stdout.decode(errors="replace")

    def _call(self, *words: str, told: bytes = b"") -> subprocess.CompletedProcess[bytes]:
        try:
            return subprocess.run(self._command(words), input=told, capture_output=True, timeout=self._seconds, env=_environment(), check=False)
        except (OSError, subprocess.TimeoutExpired) as error:
            raise GitError(type(error).__name__) from error

    def _first(self, most: int, *words: str) -> bytes:
        ends = monotonic() + self._seconds
        try:
            with subprocess.Popen(self._command(words), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=_environment()) as git:
                late = threading.Timer(self._seconds, git.kill)
                late.start()
                try:
                    found = git.stdout.read(most) if git.stdout else b""
                finally:
                    late.cancel()
                    git.kill()
        except OSError as error:
            raise GitError(type(error).__name__) from error
        if monotonic() >= ends:
            raise GitError("TimeoutExpired")
        return found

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
