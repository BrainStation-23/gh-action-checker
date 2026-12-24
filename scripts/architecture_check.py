"""Architecture and implementation, checked in the learner's test job (runtimes and packages are installed there).

Architecture: the design names and draws the architecture and data model; every part the learner submitted (stack
and folder) exists, holds code and is named in the design; each backend part keeps its layers apart (entry points,
logic, data); backend parts commit an OpenAPI document.
Implementation: the project runs. A compose file is started, every service must stay up, and each of the project's own
services that publishes a port must answer; a mail tool or a database that answers does not count. Without a compose file
that starts the project itself, each part is started or built on its own (part_runs.py). Limits come from
config/settings.conf (ARCHITECTURE_*, RUN_*)."""

from __future__ import annotations

import json
import os
import re
import shlex
import subprocess
import time
from pathlib import Path
from typing import Any

import aidlc_check
import compose_files
import docker_check
import env_files
import rules
from causes import cause_of
from compose_files import has_code
from part_runs import TIMED_OUT, each_part, no_result
from part_runs import answers as _answers
from part_runs import item_of as _item
from submissions import Entry, stacks
from test_check import run_logged

Item = dict[str, Any]
Service = dict[str, Any]
SKIP = rules.skip_folders("architecture")
CODE = rules.code_extensions()
ASIDE = rules.skip_folders("layers")


def _folders(root: Path, depth: int = 6) -> list[Path]:
    found = []
    for folder, children, _ in os.walk(root):
        level = len(Path(folder).relative_to(root).parts)
        children[:] = [child for child in children if child not in SKIP and not child.startswith(".") and level < depth]
        found += [Path(folder) / child for child in children]
    return found


def _design_text(root: Path) -> str:
    return " ".join(document.text.lower() for document in aidlc_check.library(root).planned)


def _document(root: Path) -> Item:
    docs = aidlc_check.library(root)
    sections, diagrams = aidlc_check.check_sections(docs), aidlc_check.check_diagrams(docs)
    problems = [result.detail for result in (sections, diagrams) if not result.passed]
    if problems:
        return _item("architecture document", False, "; ".join(problems))
    return _item("architecture document", True, f"{sections.detail}; {diagrams.detail}")


def _named(part: dict[str, str], design: str, catalogue: dict[str, Any]) -> bool:
    words = {part["stack"], *(str(alias) for alias in catalogue.get(part["stack"], {}).get("aliases") or [])}
    folder = Path(part["path"]).name
    if folder and folder != ".":
        words.add(folder)
    return any(re.search(rf"\b{re.escape(word.lower())}\b", design) for word in words if word)


def _parts_in_place(entry: Entry, root: Path, catalogue: dict[str, Any]) -> Item:
    design = _design_text(root)
    problems = []
    for part in entry.parts:
        folder = root / part["path"]
        where = f"{part['stack']} ({part['path']})"
        if not folder.is_dir():
            problems.append(f"{where}: folder missing")
        elif not has_code(folder):
            problems.append(f"{where}: no source files")
        elif design and not _named(part, design, catalogue):
            problems.append(f"{where}: not named in the design")
    if not design:
        problems.append("no design under aidlc-docs/inception/ to compare the parts with")
    if problems:
        return _item("parts match the design", False, "; ".join(problems))
    return _item("parts match the design", True, f"{len(entry.parts)} part(s) present, with code, named in the design")


def layers_of(stack: str, catalogue: dict[str, Any], backend: set[str]) -> dict[str, re.Pattern[str]]:
    """The layers a part must show: its stack's own layers: in stacks.yml, else the default of config/rules.yml
    for a back-end stack (API_DOCS_STACKS); none for any other part, or when the stack says layers: none."""
    given = catalogue.get(stack, {}).get("layers")
    if given == "none" or (given is None and stack not in backend):
        return {}
    return rules.layers(given)


def _projects_beside(folder: Path) -> list[Path]:
    """A .NET solution has a project for each layer (Shop.Api, Shop.Domain, Modules/Shop.Sales), each a folder that
    begins with the solution's name: the ones beside this part are layers of the same back end."""
    first, dot, _ = folder.name.partition(".")
    if not dot:
        return []
    near = [path for path in folder.parent.glob("*") if path.is_dir()]
    near += [path for place in near if place.name not in SKIP for path in place.glob("*") if path.is_dir()]
    return [path for path in near if path.name.startswith(f"{first}.")]


def _kind_of(path: Path) -> str:
    """What a file says it is by the end of its name: leave.service.ts, LeaveService.cs and leave_service.py are a service."""
    words = re.findall(r"[A-Z]?[a-z]+|[A-Z]+(?![a-z])", path.stem)
    return words[-1].lower() if words else ""


def _layers(part: dict[str, str], root: Path, need: int, layers: dict[str, re.Pattern[str]]) -> Item:
    name = f"layers: {part['stack']} ({part['path']})"
    folder = root / part["path"]
    if not folder.is_dir():
        return _item(name, False, "folder missing")
    beside = _projects_beside(folder)
    folders = [path for path in _folders(folder) if not ASIDE & set(path.relative_to(folder).parts)]
    folders += [*beside, *(inner for project in beside for inner in _folders(project))]
    names = {word for path in folders for word in (path.name.lower(), *path.name.lower().split("."))}
    names |= {_kind_of(path) for place in (folder, *folders) for path in place.glob("*") if path.suffix.lower() in CODE and path.is_file()}
    found = [layer for layer, pattern in layers.items() if any(pattern.match(each) for each in names)]
    missing = [layer for layer in layers if layer not in found]
    detail = f"found: {', '.join(found) or 'none'}" + (f"; missing: {', '.join(missing)}" if missing else "")
    return _item(name, len(found) >= min(need, len(layers)), detail)


def _compose(path: Path, entry: Entry, env: dict[str, str]) -> list[Item]:
    """Starts the project as the repo has it. When that fails, it is started again with the open settings of its .env
    filled in, as its README asks: a database refuses CHANGE_ME as a password, and an app an empty key."""
    until = time.monotonic() + entry.settings.number("RUN_ALL_MINUTES") * 60
    env_files.prepare(path.parent)
    # What the tests brought up under the project's own name and left running holds its ports.
    run_logged(f"docker compose {compose_files.flags(path)} down -v --remove-orphans", path.parent, env, 120)
    first = item = _start(path, entry, env, until)
    for fill in (env_files.fill, compose_files.fill_blank):
        if item["status"] != "fail" or until - time.monotonic() < 120:
            break
        if fill(path.parent):
            item = _start(path, entry, env, until)
    if item is first or item["status"] != "pass":
        return [first]
    return [{**item, "detail": f"{item['detail']}; open settings of .env filled in"}]


def _start(path: Path, entry: Entry, env: dict[str, str], until: float) -> Item:
    settings = entry.settings
    folder = path.parent
    base = f"docker compose {compose_files.flags(path)} -p gac-run"
    timeout = min(settings.number("RUN_TIMEOUT_MINUTES") * 60 or 600, max(until - time.monotonic(), 60))
    name = f"runs: {path.name}"
    try:
        code, said = run_logged(f"{base} up -d --build --wait --wait-timeout {int(settings.number('RUN_WAIT_SECONDS'))}",
                                folder, env, timeout)
        if code == TIMED_OUT:
            return no_result(name, "docker compose up stopped at the time limit")
        services = _listed(base, folder)
        gone = [_name(service) for service in services if not _up(service) and service.get("State") != "restarting"]
        cause = cause_of(said)
        if code != 0 and cause.ours and (gone or not services):
            return no_result(name, f"docker compose up did not finish, {cause.why}")
        if gone or not services:
            return _item(name, False, f"docker compose up (exit {code}); not running: {', '.join(gone) or 'no service'}")
        return _answered(name, path, base, services, (entry, env, until))
    finally:
        run_logged(f"{base} logs --tail 40", folder, env, 60)
        run_logged(f"{base} down -v --remove-orphans", folder, env, 300)


def _answered(name: str, path: Path, base: str, services: list[Service], job: tuple[Entry, dict[str, str], float]) -> Item:
    """Every service of the project's own that publishes a port must answer on it, and still run after that."""
    entry, env, until = job
    ready, doors = compose_files.ready_made(path), compose_files.front_doors(path)
    own = [service for service in services if _name(service) not in ready]
    asked = [service for service in own if _ports(service)] or [
        service for service in services if _name(service) in doors and _ports(service)]
    if not asked:
        names = ", ".join(_name(service) for service in own) or "none of its own"
        return _item(name, False, f"{len(services)} service(s) up, but no service of the project publishes a port ({names})")
    end = min(time.monotonic() + entry.settings.number("RUN_WAIT_SECONDS"), until)
    found = {_name(service): _answer_of(service, base, path.parent, entry.settings.items_of("RUN_PATHS"), end) for service in asked}
    silent = [service for service in asked if not found[_name(service)]]
    answered = ", ".join(f":{answer}" for answer in found.values() if answer)
    if silent:
        told = "; ".join(_silence(service, base, path.parent, env) for service in silent)
        return _item(name, False, f"{len(services)} service(s) up, but {told}" + (f"; answers on {answered}" if answered else ""))
    after = _parsed(run_logged(f"{base} ps -a --format json", path.parent, env, 60)[1])
    stopped = [_name(service) for service in after if _name(service) in found and not _up(service)]
    if stopped:
        return _item(name, False, f"answers on {answered}, but stopped after the start: {', '.join(stopped)}")
    return _item(name, True, f"{len(services)} service(s) up; answers on {answered}")


def _answer_of(service: Service, base: str, folder: Path, paths: list[str], end: float) -> str:
    """The first port that answers and on which path. A port may speak something else than HTTP, so all get their turn."""

    def alive() -> bool:
        now = [one for one in _listed(base, folder) if _name(one) == _name(service)]
        return any(one.get("State") in {"running", "restarting"} for one in now)

    while True:
        for port in _ports(service):
            if found := _answers(port, paths, 1):
                return f"{port}{found}"
        if time.monotonic() > end or not alive():
            return ""


def _silence(service: Service, base: str, folder: Path, env: dict[str, str]) -> str:
    _, said = run_logged(f"{base} logs --tail 40 --no-log-prefix {shlex.quote(_name(service))}", folder, env, 60)
    why = cause_of(said).text()
    ports = ", ".join(f":{port}" for port in _ports(service))
    return f"{_name(service)} did not answer on {ports}" + (f" (its log: {why})" if why else "")


def _name(service: Service) -> str:
    return str(service.get("Service", "?"))


def _ports(service: Service) -> list[int]:
    return sorted({int(one["PublishedPort"]) for one in service.get("Publishers") or [] if one.get("PublishedPort")})


def _up(service: Service) -> bool:
    """Running, or a one-off service (migrations, seed) that finished cleanly."""
    return service.get("State") == "running" or (service.get("State") == "exited" and service.get("ExitCode") == 0)


def _parsed(listing: str) -> list[Service]:
    """`docker compose ps` gives one list, or one service a line, by its version."""
    text = listing.strip()
    if text.startswith("["):
        data = json.loads(text)
        return [item for item in data if isinstance(item, dict)]
    return [json.loads(line) for line in text.splitlines() if line.strip().startswith("{")]


def _listed(base: str, folder: Path) -> list[Service]:
    return _parsed(subprocess.run(f"{base} ps -a --format json", shell=True, cwd=folder, capture_output=True,  # nosec B602
                                  text=True, check=False).stdout)


def _runs(entry: Entry, root: Path, catalogue: dict[str, Any]) -> list[Item]:
    if not entry.settings.switch("RUN_APP"):
        return [_item("runs", None, "switched off (RUN_APP=false)")]
    env = {**os.environ, **entry.settings, "CI": "true"}
    compose = compose_files.project_file(docker_check.find(root)[0])
    if compose and not compose_files.only_ready_made(compose):
        return _compose(compose, entry, env)
    items = each_part(entry, root, catalogue, env, compose)
    return items or [_item("runs", None, "no part has a run or build command (config/stacks.yml)")]


def check(entry: Entry, root: Path) -> tuple[str, str, list[Item]]:
    aidlc_check.configure(entry.settings)
    catalogue = stacks()
    backend = set(entry.settings.items_of("API_DOCS_STACKS"))
    need = int(entry.settings.number("ARCHITECTURE_LAYERS_MIN") or 2)
    items = [_document(root), _parts_in_place(entry, root, catalogue)]
    shapes = {part["path"]: layers_of(part["stack"], catalogue, backend) for part in entry.parts}
    items += [_layers(part, root, need, shapes[part["path"]]) for part in entry.parts if shapes[part["path"]]]
    if any(part["stack"] in backend for part in entry.parts):
        api = aidlc_check.check_api_docs(aidlc_check.library(root))
        items.append(_item("API docs", api.passed, api.detail))
    items += _runs(entry, root, catalogue)
    counted = [item for item in items if item["status"] != "na"]
    failed = [item for item in counted if item["status"] == "fail"]
    missing = [item for item in counted if item["status"] == "missing"]
    passed = len(counted) - len(failed) - len(missing)
    if not failed and not missing:
        return "pass", f"{len(counted)} architecture and run checks passed", items
    summary = f"{passed}/{len(counted)} passed; " + "; ".join(
        f"{item['name']}: {item['detail']}" for item in failed + missing)
    if missing and not failed:
        return "missing", summary, items
    return ("partial" if passed else "fail"), summary, items
