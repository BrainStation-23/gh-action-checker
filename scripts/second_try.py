"""A second try for the parts whose tests failed on the bare clone, the way a person runs them after reading the README:
with the .env made from its example, and with the ready-made services of the compose file up (a database, a queue).
The better of the two results counts, so nobody loses by it."""

from __future__ import annotations

import json
import os
import re
import shlex
import subprocess
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

import docker_check
import env_files
from submissions import Entry

Item = dict[str, Any]
Run = Callable[[str, Path, dict[str, str], float | None], tuple[int, str]]
STARTERS = ("playwright.config.ts", "playwright.config.js", "playwright.config.mjs", "cypress.config.ts", "cypress.config.js",
            "package.json", "Makefile")
LEAST = 180.0  # seconds: with less left than this, a second try would be cut off


def better(first: Item, second: Item) -> Item:
    """A second try that the time limit stopped says nothing, so the first result stays."""

    def worth(item: Item) -> tuple[bool, int, int]:
        return item["status"] == "pass", int(item.get("passed") or 0), -int(item.get("failed") or 0)

    if second["status"] == "missing" or worth(second) < worth(first):
        return first
    return second  # as good as the first, its reason is the true one: a missing database no longer hides it


def _ready_made(compose: Path) -> list[str]:
    """The services that need no build of the project's own code."""
    done = subprocess.run(["docker", "compose", "-f", compose.name, "config", "--format", "json"], cwd=compose.parent,
                          capture_output=True, text=True, check=False)
    try:
        services = json.loads(done.stdout or "{}").get("services") or {}
    except ValueError:
        return []
    return sorted(name for name, service in services.items() if not service.get("build"))


def _starts_compose(folder: Path) -> bool:
    """The tests bring the project up with compose themselves (Playwright's webServer, a make target)."""
    texts = (folder / name for name in STARTERS)
    return any("docker compose" in text or "docker-compose" in text
               for text in (path.read_text(encoding="utf-8", errors="replace") for path in texts if path.is_file()))


def _name_them(compose: Path, names: list[str]) -> None:
    """An .env made for the compose network says `db:5432`. On the runner each service is given that name too."""
    if os.environ.get("GITHUB_ACTIONS") != "true":  # never on a person's own machine
        return
    base = ["docker", "compose", "-f", compose.name]
    lines = []
    for name in names:
        found = subprocess.run([*base, "ps", "-q", name], cwd=compose.parent, capture_output=True, text=True, check=False).stdout.split()
        if not found or not re.fullmatch(r"[A-Za-z0-9_.-]+", name) or name == "localhost":
            continue
        shown = "{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}"
        address = subprocess.run(["docker", "inspect", "-f", shown, found[0]], capture_output=True, text=True, check=False).stdout.split()
        if address:
            lines.append(f"{address[0]} {name}\n")
    if lines:
        subprocess.run(["sudo", "-n", "tee", "-a", "/etc/hosts"], input="".join(lines), text=True, check=False)


class Services:
    """The compose file's services under its own project name, so tests that call `docker compose up` join them."""

    def __init__(self, compose: Path | None, entry: Entry, env: dict[str, str], run: Run, until: float) -> None:
        self.compose, self.entry, self.env, self.run, self.until = compose, entry, env, run, until

    def _do(self, words: str, limit: float) -> int:
        assert self.compose is not None
        command = f"docker compose -f {shlex.quote(self.compose.name)} {words}"
        return self.run(command, self.compose.parent, self.env, min(limit, max(self.until - time.monotonic(), 30)))[0]

    def start(self, folders: list[Path]) -> None:
        if not self.compose:
            return
        wait = int(self.entry.settings.number("RUN_WAIT_SECONDS"))
        ready = _ready_made(self.compose)
        names = " ".join(shlex.quote(name) for name in ready)
        up = f"up -d --wait --wait-timeout {wait} {names}"
        if names and self._do(up, wait + 240) != 0 and env_files.fill(self.compose.parent):
            self._do("down -v --remove-orphans", 120)
            self._do(up, wait + 240)
        _name_them(self.compose, ready)
        if any(_starts_compose(folder) for folder in folders):
            self._do("build", 600)  # so the tests' own wait covers the start and not the build

    def stop(self) -> None:
        """Always: what the tests left running holds the ports the next check starts the project on."""
        if self.compose:
            self.until = time.monotonic() + 120
            self._do("down -v --remove-orphans", 120)


def run(entry: Entry, work: Path, folders: list[Path], env: dict[str, str], until: float,
        shell: Run, test: Callable[[int, dict[str, str], float], Item]) -> list[Item | None]:
    """Tests each folder again; None where there was nothing new to try, or no time left for it."""
    compose = next(iter(docker_check.find(work)[0]), None)
    home = compose.parent if compose else work
    # A Makefile at the top runs every part, and each may read an .env of its own.
    parts = [work / part["path"] for part in entry.parts]
    prepared = [env_files.prepare(folder) for folder in dict.fromkeys([home, *folders, *parts]) if folder.is_dir()]
    if not compose and not any(prepared):
        return [None] * len(folders)
    services = Services(compose, entry, env, shell, until)
    try:
        services.start(folders)
        found: list[Item | None] = []
        for number in range(len(folders)):
            left = until - time.monotonic()
            known = {**env_files.values(home), **env_files.values(folders[number]), **env}
            found.append(test(number, known, left) if left > LEAST else None)
        return found
    finally:
        services.stop()
