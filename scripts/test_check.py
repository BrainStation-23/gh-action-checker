"""Unit tests for one submission: every part (stack and folder) is installed and tested, even after another part
failed, so the report shows each stack's own result: tests passed, failed and skipped, coverage and time. A part whose
install or tests failed is tried once more with the project's .env and services (second_try.py). `make test` stops at its
first failing part, so when it fails each part is also tested on its own. The better result counts every time, and a fail
says why (causes.py).
"""

from __future__ import annotations

import collections
import os
import re
import shutil
import signal
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import coverage
import second_try
import test_report
from causes import cause_of
from stack_commands import fitted
from submissions import Entry, stacks

Item = dict[str, Any]
TIMED_OUT = 124
BEGAN = time.time()


@dataclass
class Unit:
    label: str
    stack: str
    folder: Path
    install: str
    test: str  # empty: a stack with nothing to test, such as plain HTML


def stop_group(process: subprocess.Popen[Any]) -> None:
    """Kills the command and every process it started (a test host or a container client keeps the pipe open)."""
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        return


def run_logged(command: str, cwd: Path, env: dict[str, str], timeout: float | None) -> tuple[int, str]:
    """Runs a shell command, streams its output to the log and returns the exit code and the output's tail."""
    print(f"$ {command}", flush=True)
    # The learner's or the stack's command, run in the learner's job only (no secrets, read-only token).
    process = subprocess.Popen(  # nosec B602
        command, shell=True, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
        errors="replace", start_new_session=True,
    )
    killed: list[bool] = []

    def stop() -> None:
        killed.append(True)
        stop_group(process)

    timer = threading.Timer(timeout, stop) if timeout else None
    if timer:
        timer.start()
    tail: collections.deque[str] = collections.deque(maxlen=50_000)
    for line in process.stdout or []:
        print(line, end="", flush=True)
        tail.append(line)
    code = process.wait()
    if timer:
        timer.cancel()
    if killed:
        print(f"timed out after {timeout:.0f}s")
        return TIMED_OUT, "".join(tail)
    return code, "".join(tail)


def _make(work: Path) -> str:
    """A Makefile that names a shell only its writer's machine has (C:/Windows/...) is run with bash."""
    path = work / "Makefile"
    text = path.read_text(encoding="utf-8", errors="replace") if path.is_file() else ""
    named = re.search(r"^SHELL\s*[:?]?=\s*(\S+)", text, re.MULTILINE)
    return "make SHELL=/bin/bash" if named and shutil.which(named.group(1)) is None else "make"


def _has_target(work: Path, target: str) -> bool:
    """To make, a folder named test/ is a target that is done, so what it says counts too."""
    if not (work / "Makefile").is_file():
        return False
    done = subprocess.run([*_make(work).split(), "-n", target], cwd=work, capture_output=True, text=True, errors="replace",  # nosec B603 B607
                          env={**os.environ, "LC_ALL": "C"}, check=False)
    idle = re.search(rf"^make: (?:Nothing to be done for )?[`']{target}'(?: is up to date)?\.$", done.stdout, re.MULTILINE)
    return done.returncode == 0 and not idle


def units(entry: Entry, work: Path) -> list[Unit]:
    """The submission's own commands, else the repo's Makefile, else each part's stack defaults."""
    raw = entry.raw
    shown = ", ".join(part["stack"] for part in entry.parts) or "custom"
    if raw.get("test"):
        return [Unit("own commands", shown, work, str(raw.get("install") or "true"), str(raw["test"]))]
    if _has_target(work, "test"):
        make = _make(work)
        install = f"{make} install" if _has_target(work, "install") else "true"
        return [Unit("Makefile", shown, work, install, f"{make} test")]
    return of_parts(entry, work)


def of_parts(entry: Entry, work: Path) -> list[Unit]:
    """Each part with its stack's own commands."""
    catalogue = stacks()
    found = []
    for part in entry.parts:
        stack = catalogue[part["stack"]]
        folder = (work / part["path"]).resolve()
        install, test = (fitted(str(stack.get(key) or ""), folder, work) for key in ("install", "test"))
        found.append(Unit(part["path"], part["stack"], folder, install or "true", test))
    return found


def steps(entry: Entry, work: Path) -> list[tuple[Path, str]]:
    """(folder, command) pairs in run order, for tools that only need the commands (SonarCloud's .NET build)."""
    return [(unit.folder, command) for unit in units(entry, work) for command in (unit.install, unit.test) if command]


def _base(unit: Unit, work: Path) -> Item:
    path = (str(unit.folder.relative_to(work)) if unit.folder.is_relative_to(work) else unit.label) or "."
    where = unit.label if unit.label in {"own commands", "Makefile"} else path
    return {"name": f"{unit.stack} ({where})", "stack": unit.stack, "path": path, "status": "fail"}


def _detail(item: Item) -> str:
    parts = [item.get("counts") or "test count not read"]
    if item.get("coverage") is not None:
        parts.append(f"coverage {item['coverage']}%")
    parts.append(f"{item.get('seconds', 0)}s")
    return ", ".join(parts)


def _timed_out(item: Item, command: str, step: str, start: float, timeout: float | None) -> Item:
    """A step stopped by the time limit says nothing about the code: no result, to be re-run, never a fail."""
    minutes = f"{timeout / 60:.0f} minutes" if timeout else "the time limit"
    item.update(status="missing", step=step, seconds=round(time.time() - start),
                detail=f"`{command}` stopped after {minutes}; re-run it")
    return item


def _not_installed(item: Item, command: str, code: int, output: str, start: float) -> Item:
    """A package server that did not answer is no fail: the part has no result and runs again."""
    cause = cause_of(output)
    item.update(step="install", seconds=round(time.time() - start))
    if cause.ours:
        item.update(status="missing", detail=f"install did not finish, {cause.why}; re-run it")
        return item
    item["detail"] = f"install failed: `{command}` (exit {code})" + (f": {cause.text()}" if cause.text() else "")
    return item


def run_unit(unit: Unit, work: Path, env: dict[str, str], timeout: float | None) -> Item:
    item = _base(unit, work)
    if not unit.folder.is_relative_to(work) or not unit.folder.is_dir():
        item["detail"] = f"folder {item['path']} not found in the repo"
        return item
    if not unit.test:
        item.update(status="na", detail=f"the stack {unit.stack} has no tests of its own")
        return item
    start = time.time()
    limit = float(env.get("INSTALL_TIMEOUT_MINUTES") or 0) * 60 or timeout
    limit = min(limit, timeout) if limit and timeout else limit
    code, output = run_logged(unit.install, unit.folder, env, limit)
    if code == 0:
        return _tested(unit, item, env, timeout, start)
    if code == TIMED_OUT:
        stopped = _timed_out(dict(item), unit.install, "install", start, limit)
    else:
        stopped = _not_installed(dict(item), unit.install, code, output, start)
    # Many tests need nothing of what stopped the install (a database, a tool); what they show counts.
    left = max(timeout - (time.time() - start), 60) if timeout else None
    tried = _tested(unit, item, env, left, start)
    if tried["status"] == "missing" or not tried.get("passed"):
        return stopped
    return {**tried, "step": "install", "detail": f"{tried['detail']}; the install before it did not finish"}


def _counted(output: str, unit: Unit, start: float, code: int) -> test_report.Counts | None:
    """Gradle does not repeat tests that passed a moment ago, so the report of an earlier command of this check counts."""
    return test_report.counts_of(output, unit.folder, start) or (test_report.from_junit(unit.folder, BEGAN) if code == 0 else None)


def _tested(unit: Unit, item: Item, env: dict[str, str], timeout: float | None, start: float) -> Item:
    code, output = run_logged(unit.test, unit.folder, env, timeout)
    if code == TIMED_OUT:
        return _timed_out(item, unit.test, "test", start, timeout)
    counts = _counted(output, unit, start, code)
    percent, _ = coverage.line_coverage(unit.folder)
    item.update(
        status="pass" if code == 0 else "fail",
        step="test",
        command=unit.test,
        exit=code,
        coverage=percent,
        seconds=round(time.time() - start),
        counts=counts.text() if counts else "",
        passed=counts.passed if counts else None,
        failed=counts.failed if counts else None,
        skipped=counts.skipped if counts else None,
    )
    if code == 0:
        return _with_tests({**item, "detail": _detail(item)})
    cause = cause_of(output)
    if cause.ours and not (counts and counts.total):
        return {**item, "status": "missing", "detail": f"no test was started, {cause.why}; re-run it"}
    return {**item, "detail": f"`{unit.test}` exit {code}; {_detail(item)}; why: {cause.text()}"}


def _with_tests(item: Item) -> Item:
    """A test command can end well without a test that passed: it found none, or it hides a failure (`|| true`)."""
    if item["status"] != "pass" or (item.get("passed") and not item.get("failed")):
        return item
    if item.get("failed"):
        why = f"{item['failed']} test(s) failed, though the command ended well"
    elif item.get("skipped"):
        why = "every test was skipped"
    else:
        why = "no test was counted: neither the output nor a JUnit XML report shows one"
    return {**item, "status": "fail", "detail": f"{why}; {item.get('detail', '')}"}


def _totals(items: list[Item]) -> str:
    counted = [item for item in items if item.get("passed") is not None]
    if not counted:
        return ""
    passed, failed, skipped = (sum(int(item.get(key) or 0) for item in counted)
                               for key in ("passed", "failed", "skipped"))
    return f"{passed} passed, {failed} failed, {skipped} skipped"


def _once_more(entry: Entry, work: Path, found: list[Unit], items: list[Item], env: dict[str, str], until: float) -> list[Item]:
    """Where the packages are in place only the tests run again. A step the time limit stopped is not tried twice."""
    failed = [number for number, item in enumerate(items) if item["status"] == "fail" and item.get("step")]
    if not failed:
        return items

    def test(place: int, known: dict[str, str], left: float) -> Item:
        number = failed[place]
        unit = found[number]
        limit = min(left, entry.settings.number("TEST_TIMEOUT_MINUTES") * 60 or left)
        installed = items[number]["step"] == "test"
        item = _tested(unit, _base(unit, work), known, limit, time.time()) if installed else run_unit(unit, work, known, limit)
        return {**item, "detail": f"{item.get('detail', '')}; with the project's .env and services"}

    tried = second_try.run(entry, work, [found[number].folder for number in failed], env, until, run_logged, test)
    again = {number: second for number, second in zip(failed, tried, strict=True) if second}
    return [second_try.better(item, again[number]) if number in again else item for number, item in enumerate(items)]


def _tested_all(entry: Entry, work: Path, found: list[Unit], env: dict[str, str], until: float) -> list[Item]:
    limit = entry.settings.number("TEST_TIMEOUT_MINUTES") * 60 or None
    items = []
    for unit in found:
        left = until - time.monotonic()
        items.append(run_unit(unit, work, env, min(limit or left, max(left, 1.0))))
    return _once_more(entry, work, found, items, env, until)


def _each_alone(entry: Entry, work: Path, items: list[Item], env: dict[str, str], until: float) -> list[Item]:
    """The parts on their own, after a Makefile that failed, when more of the work shows that way."""
    alone = of_parts(entry, work)
    if items[0]["status"] == "pass" or len({unit.folder for unit in alone}) < 2 or until - time.monotonic() < second_try.LEAST:
        return items
    print("`make test` failed: each part on its own")
    parts = _tested_all(entry, work, alone, env, until)
    if not any(item["status"] == "pass" for item in parts) or any(item["status"] == "missing" for item in parts):
        return items
    return parts


def check_test(entry: Entry, work: Path) -> tuple[str, str, list[Item]]:
    env = {**os.environ, **entry.settings, "CI": "true"}
    until = time.monotonic() + entry.settings.number("TEST_ALL_MINUTES") * 60
    found = units(entry, work)
    items = _tested_all(entry, work, found, env, until)
    if [unit.label for unit in found] == ["Makefile"]:
        items = _each_alone(entry, work, items, env, until)
    if items and not any(unit.folder.is_dir() for unit in found):
        names = ", ".join(str(item["path"]) for item in items)
        return "fail", f"none of the folders {names} is on the checked branch; see ref: and folder: in submissions.yml", items
    if not items:
        return "fail", "nothing to test (no stack, parts or test command)", items
    ended = [str(item["status"]) for item in items if item["status"] != "na"]
    if not ended or set(ended) == {"missing"}:
        return "missing" if ended else "na", "; ".join(str(item.get("detail")) for item in items), items
    good, stopped = ended.count("pass"), ended.count("missing")
    percent, files = coverage.line_coverage(work)
    shown = "no coverage report" if percent is None else f"coverage {percent}%"
    passed_text = f"{good}/{len(ended)} part(s) passed" + (f" ({stopped} did not finish, re-run)" if stopped else "")
    summary = ", ".join(text for text in (passed_text, _totals(items), shown) if text)
    status = "pass" if good == len(ended) else ("partial" if good else "fail")
    minimum = entry.settings.number("MIN_COVERAGE")
    if status == "pass" and minimum and (percent is None or percent < minimum):
        return "fail", f"{summary} (needs {minimum:g}% coverage)", items
    return status, summary + (f" from {len(files)} report(s)" if files and status == "pass" else ""), items
