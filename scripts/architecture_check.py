"""Architecture and implementation, checked in the learner's test job (runtimes and packages are installed there).

Architecture: the design names and draws the architecture and data model; every part the learner submitted (stack
and folder) exists, holds code and is named in the design; each backend part keeps its layers apart (entry points,
logic, data); backend parts commit an OpenAPI document.
Implementation: the project runs. A compose file is started and every service must stay up with one published port
answering; without one, each part's run command from config/stacks.yml starts and its port must answer, and a
frontend or mobile part must build. Limits come from config/settings.conf (ARCHITECTURE_*, RUN_*)."""

from __future__ import annotations

import http.client
import json
import os
import re
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import aidlc_check
import docker_check
import env_files
import rules
from submissions import Entry, stacks
from test_check import reason, run_logged, stop_group

Item = dict[str, Any]
SKIP = rules.skip_folders("architecture")
CODE = rules.code_extensions()
TIMED_OUT = 124


def _item(name: str, passed: bool | None, detail: str) -> Item:
    status = "na" if passed is None else ("pass" if passed else "fail")
    return {"name": name, "status": status, "detail": detail}


def _folders(root: Path, depth: int = 6) -> list[Path]:
    found = []
    for folder, children, _ in os.walk(root):
        level = len(Path(folder).relative_to(root).parts)
        children[:] = [child for child in children if child not in SKIP and not child.startswith(".") and level < depth]
        found += [Path(folder) / child for child in children]
    return found


def _has_code(folder: Path) -> bool:
    for _, children, files in os.walk(folder):
        children[:] = [child for child in children if child not in SKIP and not child.startswith(".")]
        if any(Path(name).suffix.lower() in CODE for name in files):
            return True
    return False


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
        elif not _has_code(folder):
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


def _layers(part: dict[str, str], root: Path, need: int, layers: dict[str, re.Pattern[str]]) -> Item:
    name = f"layers: {part['stack']} ({part['path']})"
    folder = root / part["path"]
    if not folder.is_dir():
        return _item(name, False, "folder missing")
    beside = _projects_beside(folder)
    folders = [*_folders(folder), *beside, *(inner for project in beside for inner in _folders(project))]
    names = {word for path in folders for word in (path.name.lower(), *path.name.lower().split("."))}
    found = [layer for layer, pattern in layers.items() if any(pattern.match(each) for each in names)]
    missing = [layer for layer in layers if layer not in found]
    detail = f"found: {', '.join(found) or 'none'}" + (f"; missing: {', '.join(missing)}" if missing else "")
    return _item(name, len(found) >= min(need, len(layers)), detail)


def _answers(port: int, paths: list[str], wait: float, alive: Any = None) -> str:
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


def _compose(path: Path, entry: Entry, env: dict[str, str]) -> list[Item]:
    """Starts the project as the repo has it. When that fails and its .env still says CHANGE_ME, it is started once more
    with those settings filled in, as its README asks: a database refuses such a password, and an app such a key."""
    until = time.monotonic() + entry.settings.number("RUN_ALL_MINUTES") * 60
    env_files.prepare(path.parent)
    # What the tests brought up under the project's own name and left running holds its ports.
    run_logged(f"docker compose -f {path.name} down -v --remove-orphans", path.parent, env, 120)
    first = _start(path, entry, env, until)
    if first["status"] != "fail" or until - time.monotonic() < 120 or not env_files.fill(path.parent):
        return [first]
    second = _start(path, entry, env, until)
    return [{**second, "detail": f"{second['detail']}; open settings of .env filled in"} if second["status"] == "pass" else first]


def _start(path: Path, entry: Entry, env: dict[str, str], until: float) -> Item:
    settings = entry.settings
    folder = path.parent
    base = f"docker compose -f {path.name} -p gac-run"
    timeout = min(settings.number("RUN_TIMEOUT_MINUTES") * 60 or 600, max(until - time.monotonic(), 60))
    name = f"runs: {path.name}"
    try:
        code, _ = run_logged(f"{base} up -d --build --wait --wait-timeout {int(settings.number('RUN_WAIT_SECONDS'))}",
                             folder, env, timeout)
        if code == TIMED_OUT:
            return {"name": name, "status": "missing", "detail": "docker compose up stopped at the time limit; re-run it"}
        listing = subprocess.run(f"{base} ps -a --format json", shell=True, cwd=folder, capture_output=True,  # nosec B602
                                 text=True, check=False).stdout
        services = _services(listing)
        down = [service.get("Service", "?") for service in services if not _up(service)]
        ports = sorted({int(publisher["PublishedPort"]) for service in services
                        for publisher in service.get("Publishers") or [] if publisher.get("PublishedPort")})
        if down or not services:
            return _item(name, False, f"docker compose up (exit {code}); not running: {', '.join(down) or 'no service'}")
        answered = [f"{port}{found}" for port in ports if (found := _answers(port, settings.items_of("RUN_PATHS"), 15))]
        if not answered:
            return _item(name, False, f"{len(services)} service(s) up, but no published port answered ({ports or 'none published'})")
        return _item(name, True, f"{len(services)} service(s) up; answers on :{', :'.join(answered)}")
    finally:
        run_logged(f"{base} logs --tail 40", folder, env, 60)
        run_logged(f"{base} down -v --remove-orphans", folder, env, 300)


def _up(service: dict[str, Any]) -> bool:
    """Running, or a one-off service (migrations, seed) that finished cleanly."""
    return service.get("State") == "running" or (service.get("State") == "exited" and service.get("ExitCode") == 0)


def _services(listing: str) -> list[dict[str, Any]]:
    text = listing.strip()
    if not text:
        return []
    if text.startswith("["):
        data = json.loads(text)
        return [item for item in data if isinstance(item, dict)]
    return [json.loads(line) for line in text.splitlines() if line.strip().startswith("{")]


def _serve(part: dict[str, str], command: str, folder: Path, env: dict[str, str], entry: Entry, port: int) -> Item:
    name = f"runs: {part['stack']} ({part['path']})"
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
    try:
        path = _answers(port, entry.settings.items_of("RUN_PATHS"), entry.settings.number("RUN_WAIT_SECONDS"),
                        alive=lambda: process.poll() is None)
    finally:
        stop_group(process)
    if path:
        return _item(name, True, f"starts and answers on :{port}{path}")
    if process.returncode not in (None, -9):
        return _item(name, False, f"exited before answering (code {process.returncode}): {reason(tail)}")
    return _item(name, False, f"started, but :{port} did not answer within {entry.settings.number('RUN_WAIT_SECONDS'):.0f}s; "
                              "an app that needs a database should ship a compose file")


def _free_port(start: int) -> int:
    """Another program on the port would answer for the learner's app, so each app gets a port nobody holds."""
    for port in range(start, start + 200):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start


def _build(part: dict[str, str], command: str, folder: Path, env: dict[str, str], entry: Entry) -> Item:
    name = f"runs: {part['stack']} ({part['path']})"
    code, output = run_logged(command, folder, env, entry.settings.number("RUN_TIMEOUT_MINUTES") * 60 or None)
    if code == TIMED_OUT:
        return {"name": name, "status": "missing", "detail": f"`{command}` stopped at the time limit; re-run it"}
    if code != 0:
        return _item(name, False, f"`{command}` failed: {reason(output.splitlines())}")
    return _item(name, True, f"builds (`{command}`)")


def _install(part: dict[str, str], config: dict[str, Any], folder: Path, env: dict[str, str], entry: Entry) -> Item | None:
    """Installs the part's packages when the unit tests did not leave them there (their install may have failed or
    used another command), so the start says something about the app, not about a missing package."""
    command = str(config.get("install") or "").strip()
    has_node_packages = (folder / "node_modules").is_dir() and "npm" in command
    if not command or command == "true" or has_node_packages:
        return None
    code, output = run_logged(command, folder, env, entry.settings.number("RUN_TIMEOUT_MINUTES") * 60 or None)
    name = f"runs: {part['stack']} ({part['path']})"
    if code == TIMED_OUT:
        return {"name": name, "status": "missing", "detail": f"`{command}` stopped at the time limit; re-run it"}
    if code != 0:
        return _item(name, False, f"install failed (`{command}`): {reason(output.splitlines())}")
    return None


def _runs(entry: Entry, root: Path, catalogue: dict[str, Any]) -> list[Item]:
    if not entry.settings.switch("RUN_APP"):
        return [_item("runs", None, "switched off (RUN_APP=false)")]
    env = {**os.environ, **entry.settings, "CI": "true"}
    compose, _ = docker_check.find(root)
    if compose:
        return _compose(compose[0], entry, env)
    items = []
    port = int(entry.settings.number("RUN_PORT") or 18080)
    for part in entry.parts:
        config = catalogue.get(part["stack"], {})
        folder = root / part["path"]
        if not folder.is_dir():
            items.append(_item(f"runs: {part['stack']} ({part['path']})", False, "folder missing"))
        elif problem := _install(part, config, folder, env, entry):
            items.append(problem)
        elif config.get("run"):
            port = _free_port(port)
            items.append(_serve(part, str(config["run"]), folder, env, entry, port))
            port += 1
        elif config.get("build"):
            items.append(_build(part, str(config["build"]), folder, env, entry))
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
