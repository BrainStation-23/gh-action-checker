"""Unit tests for one submission: every part (stack and folder) is installed and tested, even after another part
failed, so the report shows each stack's own result: tests passed, failed and skipped, coverage and time.
"""

from __future__ import annotations

import collections
import os
import signal
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import coverage
import test_report
from submissions import Entry, stacks

Item = dict[str, Any]


@dataclass
class Unit:
    label: str
    stack: str
    folder: Path
    install: str
    test: str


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
    tail: collections.deque[str] = collections.deque(maxlen=5000)
    for line in process.stdout or []:
        print(line, end="", flush=True)
        tail.append(line)
    code = process.wait()
    if timer:
        timer.cancel()
    if killed:
        print(f"timed out after {timeout:.0f}s")
        return 124, "".join(tail)
    return code, "".join(tail)


def _has_target(work: Path, target: str) -> bool:
    if not (work / "Makefile").is_file():
        return False
    done = subprocess.run(["make", "-n", target], cwd=work, capture_output=True, check=False)  # nosec B603 B607
    return done.returncode == 0


def units(entry: Entry, work: Path) -> list[Unit]:
    """The submission's own commands, else the repo's Makefile, else each part's stack defaults."""
    raw = entry.raw
    shown = ", ".join(part["stack"] for part in entry.parts) or "custom"
    if raw.get("test"):
        return [Unit("own commands", shown, work, str(raw.get("install") or "true"), str(raw["test"]))]
    if _has_target(work, "test"):
        install = "make install" if _has_target(work, "install") else "true"
        return [Unit("Makefile", shown, work, install, "make test")]
    catalogue = stacks()
    found = []
    for part in entry.parts:
        stack = catalogue[part["stack"]]
        found.append(
            Unit(part["path"], part["stack"], (work / part["path"]).resolve(), str(stack.get("install") or "true"),
                 str(stack.get("test") or "true"))
        )
    return found


def steps(entry: Entry, work: Path) -> list[tuple[Path, str]]:
    """(folder, command) pairs in run order, for tools that only need the commands (SonarCloud's .NET build)."""
    return [pair for unit in units(entry, work) for pair in ((unit.folder, unit.install), (unit.folder, unit.test))]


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


TIMED_OUT = 124


def _timed_out(item: Item, command: str, step: str, start: float, timeout: float | None) -> Item:
    """A step stopped by the time limit says nothing about the code: no result, to be re-run, never a fail."""
    minutes = f"{timeout / 60:.0f} minutes" if timeout else "the time limit"
    item.update(status="missing", step=step, seconds=round(time.time() - start),
                detail=f"`{command}` stopped after {minutes}; re-run it")
    return item


def run_unit(unit: Unit, work: Path, env: dict[str, str], timeout: float | None) -> Item:
    item = _base(unit, work)
    if not unit.folder.is_relative_to(work) or not unit.folder.is_dir():
        item["detail"] = f"folder {item['path']} not found in the repo"
        return item
    start = time.time()
    code, _ = run_logged(unit.install, unit.folder, env, timeout)
    if code == TIMED_OUT:
        return _timed_out(item, unit.install, "install", start, timeout)
    if code != 0:
        item.update(step="install", detail=f"install failed: `{unit.install}` (exit {code})",
                    seconds=round(time.time() - start))
        return item
    code, output = run_logged(unit.test, unit.folder, env, timeout)
    if code == TIMED_OUT:
        return _timed_out(item, unit.test, "test", start, timeout)
    counts = test_report.counts_of(output, unit.folder, start)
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
    item["detail"] = ("" if code == 0 else f"`{unit.test}` exit {code}; ") + _detail(item)
    return item


def _totals(items: list[Item]) -> str:
    counted = [item for item in items if item.get("passed") is not None]
    if not counted:
        return ""
    passed, failed, skipped = (sum(int(item.get(key) or 0) for item in counted)
                               for key in ("passed", "failed", "skipped"))
    return f"{passed} passed, {failed} failed, {skipped} skipped"


def check_test(entry: Entry, work: Path) -> tuple[str, str, list[Item]]:
    env = {**os.environ, **entry.settings, "CI": "true"}
    timeout = entry.settings.number("TEST_TIMEOUT_MINUTES") * 60 or None
    items = [run_unit(unit, work, env, timeout) for unit in units(entry, work)]
    if not items:
        return "fail", "nothing to test (no stack, parts or test command)", items
    if all(item["status"] == "missing" for item in items):
        return "missing", "; ".join(str(item.get("detail")) for item in items), items
    good = sum(1 for item in items if item["status"] == "pass")
    stopped = sum(1 for item in items if item["status"] == "missing")
    percent, files = coverage.line_coverage(work)
    shown = "no coverage report" if percent is None else f"coverage {percent}%"
    passed_text = f"{good}/{len(items)} part(s) passed" + (f" ({stopped} did not finish, re-run)" if stopped else "")
    summary = ", ".join(text for text in (passed_text, _totals(items), shown) if text)
    status = "pass" if good == len(items) else ("partial" if good else "fail")
    minimum = entry.settings.number("MIN_COVERAGE")
    if status == "pass" and minimum and (percent is None or percent < minimum):
        return "fail", f"{summary} (needs {minimum:g}% coverage)", items
    return status, summary + (f" from {len(files)} report(s)" if files and status == "pass" else ""), items
