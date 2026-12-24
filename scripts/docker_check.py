"""Docker check: a repo may run with or without Docker. When it has a compose file or Dockerfiles, they must be valid
and build; optionally the compose stack is started and a URL must answer. A compose file with ready-made services only
(a database) builds nothing, so then the Dockerfiles are built. Without Docker files the check is n/a, unless
DOCKER_REQUIRED=true."""

from __future__ import annotations

import http.client
import os
import shlex
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from pathlib import Path

import compose_files
import env_files
import rules
from causes import Cause, cause_of
from submissions import Entry

COMPOSE_NAMES = ("compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml")
SKIP = rules.skip_folders("docker")
MAX_DEPTH = 2
MAX_DOCKERFILES = 5
Outcome = tuple[str, str]
# Runs a command in a folder within a time: its exit code and the end of what it said.
Shell = Callable[[str, Path, float | None], tuple[int, str]]


def _walk(root: Path) -> list[Path]:
    found = []
    for folder, children, files in os.walk(root):
        depth = len(Path(folder).relative_to(root).parts)
        children[:] = [child for child in children if child not in SKIP and depth < MAX_DEPTH]
        found += [Path(folder) / name for name in files]
    return found


def find(root: Path) -> tuple[list[Path], list[Path]]:
    """Compose files, the one nearest the top first, and Dockerfiles."""
    files = _walk(root)
    compose = sorted((path for path in files if path.name in COMPOSE_NAMES), key=lambda path: (len(path.parts), path))
    dockerfiles = sorted(path for path in files if path.name == "Dockerfile" or path.name.endswith(".Dockerfile"))
    return compose, dockerfiles


def _answers(url: str, wait: float) -> bool:
    if not url.startswith(("http://", "https://")):
        print(f"DOCKER_SMOKE_URL must be an http(s) address, not {url!r}")
        return False
    deadline = time.monotonic() + wait
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=5) as answer:  # nosec B310 - http(s) checked above
                if answer.status < 500:
                    return True
        except (urllib.error.URLError, http.client.HTTPException, OSError):  # not up yet, or no web page
            pass
        time.sleep(3)
    return False


TIMED_OUT = 124
AGAIN_WITHIN = 480.0  # seconds: a build that failed sooner than this is tried once more


def _build(command: str, shell: Shell, folder: Path, timeout: float | None) -> tuple[int, Cause]:
    """A full disk or a package server that did not answer says nothing about the project, so a build that fails gets a
    second try on an emptied disk: the images of the checker's own tools are not needed after this check."""
    began = time.monotonic()
    code, said = shell(command, folder, timeout)
    if code in {0, TIMED_OUT} or time.monotonic() - began > AGAIN_WITHIN:
        return code, cause_of(said)
    if os.environ.get("GITHUB_ACTIONS") == "true":  # never on a person's own machine
        shell("docker system prune --all --force", folder, 120)
    code, said = shell(command, folder, AGAIN_WITHIN)
    return code, cause_of(said)


def _not_built(name: str, step: str, code: int, cause: Cause) -> Outcome:
    """What the time limit, the disk or a server stopped is no result; anything else is a fail with its reason."""
    if code == TIMED_OUT:
        return "missing", f"{name}: {step} stopped at the time limit; re-run it"
    if cause.ours:
        return "missing", f"{name}: {step} did not finish, {cause.why}; re-run it"
    return "fail", f"{name}: {step} failed" + (f": {cause.text()}" if cause.text() else "")


def _valid(base: str, folder: Path, shell: Shell) -> tuple[bool, Cause]:
    """A compose file may only be complete with a value its .env.example leaves open."""
    code, said = shell(f"{base} config -q", folder, None)
    if code != 0 and env_files.fill(folder):
        code, said = shell(f"{base} config -q", folder, None)
    return code == 0, cause_of(said)


def _base(path: Path) -> str:
    return f"docker compose {compose_files.flags(path)} -p gac-check"


def _compose(entry: Entry, path: Path, shell: Shell, timeout: float | None) -> Outcome:
    settings = entry.settings
    folder = path.parent
    base = _base(path)
    if settings.switch("DOCKER_BUILD"):
        code, cause = _build(f"{base} build", shell, folder, timeout)
        if code != 0:
            return _not_built(path.name, "docker compose build", code, cause)
    if not settings.switch("DOCKER_SMOKE"):
        return "pass", f"dockerized: {path.name} is valid and builds"
    try:
        code, said = shell(f"{base} up -d", folder, timeout)
        if code != 0:
            return _not_built(path.name, "docker compose up", code, cause_of(said))
        url = settings["DOCKER_SMOKE_URL"]
        if not _answers(url, settings.number("DOCKER_SMOKE_WAIT_SECONDS")):
            shell(f"{base} logs --tail 50", folder, 60)
            return "fail", f"dockerized: builds and starts, but {url} did not answer"
        return "pass", f"dockerized: {path.name} builds, starts and {url} answers"
    finally:
        shell(f"{base} down -v --remove-orphans", folder, 300)


def _checked(path: Path, shell: Shell) -> Outcome | None:
    """Nothing when the compose file is valid."""
    env_files.prepare(path.parent)
    valid, cause = _valid(_base(path), path.parent, shell)
    return None if valid else ("fail", f"{path.name} is not valid (docker compose config): {cause.text()}")


def _dockerfiles(entry: Entry, root: Path, paths: list[Path], shell: Shell, timeout: float | None) -> Outcome:
    """Without a compose file nothing says which folder an image is built from: beside its file, else the project's top."""
    if not entry.settings.switch("DOCKER_BUILD"):
        return "pass", f"dockerized: {len(paths)} Dockerfile(s) found (build switched off)"
    built = []
    for number, path in enumerate(paths[:MAX_DOCKERFILES]):
        name = str(path.relative_to(root))
        env_files.prepare(path.parent)
        command = f"docker build -f {shlex.quote(str(path))} -t gac-check-{number}"
        tried = []
        for context in dict.fromkeys([path.parent, root]):
            tried.append(_build(f"{command} {shlex.quote(str(context))}", shell, root, timeout))
            if tried[-1][0] in {0, TIMED_OUT} or tried[-1][1].ours:
                break
        built_here, stopped = tried[-1][0] == 0, tried[-1][0] == TIMED_OUT or tried[-1][1].ours
        if not built_here:
            return _not_built(name, "docker build", *(tried[-1] if stopped else tried[0]))
        built.append(name)
    left = f"; {len(paths) - len(built)} more not built" if len(paths) > len(built) else ""
    return "pass", f"dockerized: {', '.join(built)} build{left}"


def check_docker(entry: Entry, root: Path, shell: Shell) -> Outcome:
    found, dockerfiles = find(root)
    timeout = entry.settings.number("DOCKER_TIMEOUT_MINUTES") * 60 or None
    compose = compose_files.project_file(found)
    if compose and (wrong := _checked(compose, shell)):
        return wrong
    if compose and not compose_files.only_ready_made(compose):
        return _compose(entry, compose, shell, timeout)
    if dockerfiles:
        return _dockerfiles(entry, root, dockerfiles, shell, timeout)
    if entry.settings.switch("DOCKER_REQUIRED"):
        return "fail", "no Dockerfile or compose file that builds the project, and DOCKER_REQUIRED is true"
    if compose:
        names = ", ".join(sorted(compose_files.ready_made(compose)))
        return "na", f"not dockerized: {compose.name} only starts {names}, and there is no Dockerfile"
    return "na", "not dockerized (runs without Docker)"
