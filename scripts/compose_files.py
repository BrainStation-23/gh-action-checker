"""Which services of a compose file are the project's own work and which are ready-made (a database, a mail tool). Read
from the file and its override, so nothing has to be started. A service nothing is known of counts as the project's own."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import yaml

import env_files
import rules

Service = dict[str, Any]
CODE = rules.code_extensions()
SKIP = rules.skip_folders("architecture")
PROXY = re.compile(r"(?:^|/)(?:nginx|nginx-unprivileged|traefik|caddy|haproxy|envoy|httpd|kong)(?:[:@]|$)")
NO_DEFAULT = re.compile(r"\$\{([A-Za-z_]\w*)\}")
A_NUMBER = re.compile(r"(?:seconds|minutes|hours|days|ms|ttl|lifetime|size|limit|count|max|min)$", re.IGNORECASE)
A_SECRET = re.compile(r"secret|password|passwd|token$|key$", re.IGNORECASE)


def files_of(path: Path) -> list[Path]:
    """The file and its override: `docker compose up` reads both."""
    beside = (path.with_name(f"{path.stem}.override{ending}") for ending in (".yml", ".yaml"))
    return [path, *(one for one in beside if one.is_file())]


def flags(path: Path) -> str:
    """For `docker compose`, run in the file's folder."""
    return " ".join(f"-f {one.name}" for one in files_of(path))


def _texts(path: Path) -> list[str]:
    return [one.read_text(encoding="utf-8-sig", errors="replace") for one in files_of(path) if one.is_file()]


def _services(path: Path) -> dict[str, Service]:
    """By name, without the ones behind a profile: a plain `up` does not start them."""
    found: dict[str, Service] = {}
    for text in _texts(path):
        try:
            data = yaml.safe_load(text)
        except yaml.YAMLError:
            return {}
        given = data.get("services") if isinstance(data, dict) else None
        for name, service in given.items() if isinstance(given, dict) else []:
            if isinstance(service, dict):
                found[str(name)] = {**found.get(str(name), {}), **service}
    return {name: service for name, service in found.items() if not service.get("profiles")}


def has_code(folder: Path) -> bool:
    for _, children, files in os.walk(folder):
        children[:] = [child for child in children if child not in SKIP and not child.startswith(".")]
        if any(Path(name).suffix.lower() in CODE for name in files):
            return True
    return False


def _mounts_code(service: Service, folder: Path) -> bool:
    """A plain image that runs the code of a mounted folder (image: node, ./api:/app). A database's start scripts are none."""
    for given in service.get("volumes") or []:
        if isinstance(given, dict):
            source, target = str(given.get("source") or ""), str(given.get("target") or "")
        else:
            source, _, target = str(given).partition(":")
        if not source.startswith(".") or "initdb" in target:
            continue
        place = folder / source
        if has_code(place) or (place.is_file() and place.suffix.lower() in CODE):
            return True
    return False


def ready_made(path: Path) -> set[str]:
    return {name for name, service in _services(path).items()
            if service.get("image") and not service.get("build") and not service.get("extends") and not _mounts_code(service, path.parent)}


def only_ready_made(path: Path) -> bool:
    """Nothing in the file is the project itself: it only starts what the project needs."""
    if any(re.search(r"^include:", text, re.MULTILINE) for text in _texts(path)):
        return False
    services = _services(path)
    return bool(services) and ready_made(path) == set(services)


def front_doors(path: Path) -> set[str]:
    """Ready-made services that stand before the project's own and answer for it (nginx, Traefik)."""
    services = _services(path)
    ready = ready_made(path)
    own = set(services) - ready
    return {name for name in ready
            if PROXY.search(str(services[name].get("image"))) or own & set(services[name].get("depends_on") or [])}


def project_file(paths: list[Path]) -> Path | None:
    """The compose file that starts the project, else the first one."""
    return next((path for path in paths if not only_ready_made(path)), paths[0] if paths else None)


def fill_blank(folder: Path) -> list[str]:
    """A setting the example leaves empty and the compose file passes on gets a value a person would give it: a number, a
    secret or a word. An address or a path is left alone. Gives the names of the settings filled."""
    path = folder / ".env"
    if not path.is_file():
        return []
    texts = (one.read_text(encoding="utf-8", errors="replace") for one in folder.glob("*compose*.y*ml"))
    passed = {name for text in texts for name in NO_DEFAULT.findall(text)}
    secret, filled, lines = env_files.made_up(), [], []
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        found = env_files.SETTING.match(line)
        name, given = (found.group(1), found.group(2)) if found else ("", "")
        if name not in passed or given.strip("'\"") or env_files.A_PLACE.search(name):
            lines.append(line)
            continue
        lines.append(f"{name}={secret if A_SECRET.search(name) else '3600' if A_NUMBER.search(name) else 'app'}")
        filled.append(name)
    if filled:
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"filled in for this run: {', '.join(filled)}")
    return filled
