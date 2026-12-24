"""Starts a project without a compose file of its own: each part is installed and built, and its run command from
config/stacks.yml must answer on its port. It is tried as the repo has it, then with the .env its example gives, then with
the open settings of that .env filled in, as its README asks of a person."""

from __future__ import annotations

import http.client
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import env_files
import second_try
from causes import cause_of
from stack_commands import fitted
from submissions import Entry
from test_check import run_logged, stop_group

Item = dict[str, Any]
Part = dict[str, str]
TIMED_OUT = 124
LEAST = 100.0  # seconds: with less left than this, another start would be cut off


def item_of(name: str, passed: bool | None, detail: str) -> Item:
    status = "na" if passed is None else ("pass" if passed else "fail")
    return {"name": name, "status": status, "detail": detail}


def no_result(name: str, detail: str) -> Item:
    return {"name": name, "status": "missing", "detail": f"{detail}; re-run it"}


def answers(port: int, paths: list[str], wait: float, alive: Callable[[], bool] | None = None) -> str:
    """The first path that answers below 500 within the wait, or ''. alive(): False once the app has exited."""
    deadline = time.monotonic() + wait
    while time.monotonic() < deadline:
        if alive is not None and not alive():
            return ""
        for path in paths:
            url = f"http://127.0.0.1:{port}{path}"
            try:
                with urllib.request.urlopen(url, timeout=4) as answer:  # nosec B310 - local address built here
                    if answer.status < 500:
                        return path
            except urllib.error.HTTPError as error:
                if error.code < 500:
                    return path
            except (urllib.error.URLError, http.client.HTTPException, OSError):  # a mail port answers, and not in HTTP
                continue
        time.sleep(3)
    return ""


@dataclass
class Job:
    entry: Entry
    root: Path
    env: dict[str, str]
    until: float
    compose: Path | None  # a file with nothing but what the project needs, such as its database

    def __post_init__(self) -> None:
        self.home = self.compose.parent if self.compose else self.root
        self.services = self._services()

    def _services(self) -> second_try.Services:
        return second_try.Services(self.compose, self.entry, self.env, run_logged, self.until)

    def restart(self) -> None:
        """A database keeps the password it was started with."""
        if self.compose:
            self.services.stop()
            self.services = self._services()
            self.services.start([])

    def limit(self) -> float:
        given = self.entry.settings.number("RUN_TIMEOUT_MINUTES") * 60 or 600
        return min(given, max(self.until - time.monotonic(), 60))

    def with_values(self, folder: Path) -> dict[str, str]:
        return {**env_files.values(self.home), **env_files.values(folder), **self.env}


def _step(job: Job, name: str, command: str, folder: Path, what: str) -> Item | None:
    """An install or a build: nothing when it ended well."""
    code, output = run_logged(command, folder, job.env, job.limit())
    if code == 0:
        return None
    if code == TIMED_OUT:
        return no_result(name, f"`{command}` stopped at the time limit")
    cause = cause_of(output)
    if cause.ours:
        return no_result(name, f"`{command}` did not finish, {cause.why}")
    return item_of(name, False, f"{what}: {cause.text()}")


def _install(job: Job, name: str, command: str, folder: Path) -> Item | None:
    """The unit tests may have left the packages there. If not, the start says something about the app only with them."""
    if command in {"", "true"} or ("npm" in command and (folder / "node_modules").is_dir()):
        return None
    return _step(job, name, command, folder, f"install failed (`{command}`)")


def _serve(job: Job, name: str, command: str, folder: Path, env: dict[str, str], port: int) -> Item:
    settings = job.entry.settings
    print(f"$ {command}  (PORT={port})", flush=True)
    process = subprocess.Popen(command, shell=True, cwd=folder, env={**env, "PORT": str(port)},  # nosec B602
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace",
                               start_new_session=True)
    tail: list[str] = []

    def read() -> None:
        for line in process.stdout or []:
            print(line, end="", flush=True)
            tail.append(line)

    threading.Thread(target=read, daemon=True).start()
    wait = settings.number("RUN_WAIT_SECONDS")
    try:
        path = answers(port, settings.items_of("RUN_PATHS"), wait, lambda: process.poll() is None)
    finally:
        stop_group(process)
    if path:
        return item_of(name, True, f"starts and answers on :{port}{path}")
    if process.returncode not in {None, -9}:
        return item_of(name, False, f"exited before answering (code {process.returncode}): {cause_of(''.join(tail)).text()}")
    return item_of(name, False, f"started, but :{port} did not answer within {wait:.0f}s; an app that needs a database "
                                "should ship a compose file")


def _free_port(start: int) -> int:
    """Another program on the port would answer for the learner's app, so each app gets a port nobody holds."""
    for port in range(start, start + 200):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start


def _each(change: Callable[[Path], object], homes: list[Path]) -> bool:
    """Whether any of the folders was changed; every one gets its turn."""
    done = [bool(change(home)) for home in homes]
    return any(done)


def _started(job: Job, name: str, command: str, folder: Path) -> Item:
    first = int(job.entry.settings.number("RUN_PORT") or 18080)
    homes = list(dict.fromkeys([job.home, folder]))
    item = _serve(job, name, command, folder, job.env, _free_port(first))
    for change, said in ((env_files.prepare, "with its .env"), (env_files.fill, "open settings of .env filled in")):
        if item["status"] == "pass" or job.until - time.monotonic() < LEAST or not _each(change, homes):
            break
        if change is env_files.fill:
            job.restart()
        item = _serve(job, name, command, folder, job.with_values(folder), _free_port(first))
        item["detail"] += f"; {said}"
    return item


def _run(job: Job, part: Part, config: dict[str, Any]) -> Item | None:
    """One part; nothing for a part with nothing to start or build, such as the UI tests."""
    name = f"runs: {part['stack']} ({part['path']})"
    folder = job.root / part["path"]
    if not folder.is_dir():
        return item_of(name, False, "folder missing")
    install, build, start = (fitted(str(config.get(key) or ""), folder, job.root) for key in ("install", "build", "run"))
    if not build and not start:
        return None
    if job.until < time.monotonic():
        return no_result(name, "no time was left to start it")
    problem = _install(job, name, install, folder)
    if build and (failed := _step(job, name, build, folder, f"`{build}` failed")):
        return problem or failed
    if not start:
        return item_of(name, True, f"builds (`{build}`)")
    item = _started(job, name, start, folder)
    # An app that answers although its install stopped halfway does run.
    return item if item["status"] == "pass" or not problem else problem


def each_part(entry: Entry, root: Path, catalogue: dict[str, Any], env: dict[str, str], compose: Path | None) -> list[Item]:
    """compose: starts only what the parts need. It is up while they run, and never counts as the project itself."""
    job = Job(entry, root, env, time.monotonic() + entry.settings.number("RUN_ALL_MINUTES") * 60, compose)
    if compose:
        env_files.prepare(job.home)
    try:
        job.services.start([])
        found = [_run(job, part, catalogue.get(part["stack"], {})) for part in entry.parts]
    finally:
        job.services.stop()
    return [item for item in found if item]
