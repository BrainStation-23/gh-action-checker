"""Docker check: a repo may run with or without Docker. When it has a compose file or Dockerfiles, they must be valid
and build; optionally the compose stack is started and a URL must answer. Without Docker files the check is n/a,
unless DOCKER_REQUIRED=true."""

from __future__ import annotations

import http.client
import os
import shlex
import shutil
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from pathlib import Path

import rules
from submissions import Entry

COMPOSE_NAMES = ("compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml")
SKIP = rules.skip_folders("docker")
MAX_DEPTH = 2
MAX_DOCKERFILES = 5
Outcome = tuple[str, str]
Shell = Callable[..., int]


def _walk(root: Path) -> list[Path]:
    found = []
    for folder, children, files in os.walk(root):
        depth = len(Path(folder).relative_to(root).parts)
        children[:] = [child for child in children if child not in SKIP and depth < MAX_DEPTH]
        found += [Path(folder) / name for name in files]
    return found


def find(root: Path) -> tuple[list[Path], list[Path]]:
    files = _walk(root)
    compose = sorted(path for path in files if path.name in COMPOSE_NAMES)
    dockerfiles = sorted(path for path in files if path.name == "Dockerfile" or path.name.endswith(".Dockerfile"))
    return compose, dockerfiles


def _env_files(folder: Path) -> None:
    """Compose often needs a .env that is (rightly) not committed: use the example the repo ships."""
    examples = [folder / name for name in (".env.example", ".env.sample", ".env.dist")]
    example = next((path for path in examples if path.is_file()), None)
    if example and not (folder / ".env").exists():
        shutil.copyfile(example, folder / ".env")
        print(f"copied {example.name} to .env for the build")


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
        except (urllib.error.URLError, http.client.HTTPException, OSError):
            pass
        time.sleep(3)
    return False


# A step stopped by the time limit says nothing about the work: no result, to be re-run.
TIMED_OUT = 124


def _compose(entry: Entry, path: Path, shell: Shell, timeout: float | None) -> Outcome:
    settings = entry.settings
    folder = path.parent
    _env_files(folder)
    base = f"docker compose -f {shlex.quote(path.name)} -p gac-check"
    if shell(f"{base} config -q", cwd=folder) != 0:
        return "fail", f"{path.name} is not valid (docker compose config)"
    code = shell(f"{base} build", cwd=folder, timeout=timeout) if settings.switch("DOCKER_BUILD") else 0
    if code == TIMED_OUT:
        return "missing", f"{path.name}: docker compose build stopped at the time limit; re-run it"
    if code != 0:
        return "fail", f"{path.name}: docker compose build failed"
    if not settings.switch("DOCKER_SMOKE"):
        return "pass", f"dockerized: {path.name} is valid and builds"
    try:
        if shell(f"{base} up -d", cwd=folder, timeout=timeout) != 0:
            return "fail", f"{path.name}: docker compose up failed"
        url = settings["DOCKER_SMOKE_URL"]
        if not _answers(url, settings.number("DOCKER_SMOKE_WAIT_SECONDS")):
            shell(f"{base} logs --tail 50", cwd=folder)
            return "fail", f"dockerized: builds and starts, but {url} did not answer"
        return "pass", f"dockerized: {path.name} builds, starts and {url} answers"
    finally:
        shell(f"{base} down -v --remove-orphans", cwd=folder)


def _dockerfiles(entry: Entry, root: Path, paths: list[Path], shell: Shell, timeout: float | None) -> Outcome:
    if not entry.settings.switch("DOCKER_BUILD"):
        return "pass", f"dockerized: {len(paths)} Dockerfile(s) found (build switched off)"
    built = []
    for number, path in enumerate(paths[:MAX_DOCKERFILES]):
        _env_files(path.parent)
        command = f"docker build -f {shlex.quote(str(path))} -t gac-check-{number} {shlex.quote(str(path.parent))}"
        code = shell(command, cwd=root, timeout=timeout)
        if code == TIMED_OUT:
            return "missing", f"{path.relative_to(root)}: docker build stopped at the time limit; re-run it"
        if code != 0:
            return "fail", f"{path.relative_to(root)}: docker build failed"
        built.append(str(path.relative_to(root)))
    return "pass", f"dockerized: {', '.join(built)} build"


def check_docker(entry: Entry, root: Path, shell: Shell) -> Outcome:
    compose, dockerfiles = find(root)
    timeout = entry.settings.number("DOCKER_TIMEOUT_MINUTES") * 60 or None
    if compose:
        return _compose(entry, compose[0], shell, timeout)
    if dockerfiles:
        return _dockerfiles(entry, root, dockerfiles, shell, timeout)
    if entry.settings.switch("DOCKER_REQUIRED"):
        return "fail", "no Dockerfile or compose file, and DOCKER_REQUIRED is true"
    return "na", "not dockerized (runs without Docker)"
