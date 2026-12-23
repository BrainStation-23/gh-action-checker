#!/usr/bin/env python3
"""Runs one check for one submission and writes results/<id>/<check>.json ({"status", "detail"}).
Exits 1 when the check fails, so the step shows red; the workflow carries on with the next check.

A check may also write "items" (one per part, tool or linter) and the status "partial" when only some passed.

Usage: python3 checks.py <check> <submission-id>
  checks: aidlc, lint, architecture, security, docker, complexity, duplication, test, codeql, sonar
Helpers: python3 checks.py deadline <id>      move the clone to its last commit up to the lock or SUBMISSION_DEADLINE,
                                              and with folder: keep only that folder
         python3 checks.py setting <id> <KEY>  print one of that learner's settings
         python3 checks.py images <id>         print the container images its scan uses (to pull ahead)
  env:    WORK (the cloned repo, default work), RESULTS (default results), SARIF_DIR (for codeql), LANGUAGE
"""

from __future__ import annotations

import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from typing import Any

import aidlc_check
import scan_tools
import state
import test_check
from architecture_check import check as check_architecture
from docker_check import check_docker
from sonar import check_sonar
from submissions import Entry, find_entry

WORK = Path(os.environ.get("WORK", "work")).resolve()
CUT = "only-folder"  # left in .git once the clone holds nothing but the learner's folder
RESULTS = Path(os.environ.get("RESULTS", "results"))
Item = dict[str, Any]
Outcome = tuple[str, str] | tuple[str, str, list[Item]]


def shell(command: str, cwd: Path = WORK, env: dict[str, str] | None = None, timeout: float | None = None) -> int:
    """Commands come from config/stacks.yml, the settings or the learner's own entry, and run inside that
    learner's job, which holds no secrets and a read-only token. Paths in them are quoted with shlex."""
    print(f"$ {command}", flush=True)
    process = subprocess.Popen(command, shell=True, cwd=cwd, env=env, start_new_session=True)  # nosec B602 - see docstring
    try:
        return process.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        test_check.stop_group(process)
        print(f"timed out after {timeout:.0f}s")
        return 124


def capture(command: str) -> tuple[int, str]:
    print(f"$ {command}", flush=True)
    done = subprocess.run(command, shell=True, capture_output=True, text=True, check=False)  # nosec B602 - as shell()
    print(done.stdout[-4000:], done.stderr[-2000:], sep="\n", flush=True)
    return done.returncode, done.stdout


def check_aidlc(entry: Entry) -> Outcome:
    aidlc_check.configure(entry.settings)
    api_stacks = set(entry.settings.items_of("API_DOCS_STACKS"))
    results = aidlc_check.run(WORK, entry.track, any(part["stack"] in api_stacks for part in entry.parts))
    print(aidlc_check.report(results))
    items = [{"name": result.name, "status": "pass" if result.passed else ("fail" if result.required else "warn"),
              "detail": result.detail} for result in results]
    failed = [result for result in results if result.required and not result.passed]
    if failed:
        passed = len(results) - len(failed)
        return "fail", f"{passed}/{len(results)} passed; " + "; ".join(
            f"{result.name}: {result.detail}" for result in failed), items
    return "pass", f"{len(results)} record and doc checks passed", items


def _excluded(entry: Entry) -> list[str]:
    return entry.settings.items_of("QUALITY_EXCLUDE")


def check_complexity(entry: Entry) -> Outcome:
    limit = int(entry.settings.number("COMPLEXITY_MAX"))
    allowed = int(entry.settings.number("COMPLEXITY_ALLOWED_WARNINGS"))
    excludes = " ".join(f"-x {shlex.quote(pattern.replace('**', '*'))}" for pattern in _excluded(entry))
    shell("python3 -m pip install --quiet --disable-pip-version-check lizard", cwd=Path.cwd())
    _, output = capture(f"cd {shlex.quote(str(WORK))} && python3 -m lizard -C {limit} -w {excludes} .")
    warnings = [line for line in output.splitlines() if "warning:" in line]
    items = [{"name": line.split(" warning: ")[0].removeprefix("./"), "status": "fail",
              "detail": line.split(" warning: ", 1)[-1]} for line in warnings[:20]]
    detail = f"{len(warnings)} function(s) above complexity {limit} (allowed {allowed})"
    if warnings:
        detail += "; worst: " + ", ".join(item["detail"].split(" has ")[0] for item in items[:3])
    return ("pass" if len(warnings) <= allowed else "fail"), detail, items


def check_duplication(entry: Entry) -> Outcome:
    limit = entry.settings.number("DUPLICATION_MAX_PERCENT")
    report = Path.cwd() / "jscpd-report"
    ignore = shlex.quote(",".join([*_excluded(entry), f"**/{entry.settings['AIDLC_DOCS_DIR']}/**", "**/*.md"]))
    code = shell(
        f"npx --yes jscpd@4 --silent --reporters json --output {shlex.quote(str(report))} --ignore {ignore} .",
        timeout=900,
    )
    data = report / "jscpd-report.json"
    if not data.is_file():
        # Without a report a failed run must not read as a clean one.
        return ("pass", "no code to compare") if code == 0 else ("missing", f"jscpd did not finish (exit {code}); re-run it")
    percent = float(json.loads(data.read_text())["statistics"]["total"]["percentage"])
    detail = f"{percent:.1f}% duplicated lines (allowed {limit:g}%)"
    return ("pass" if percent <= limit else "fail"), detail


def _level(result: dict[str, Any], rules: dict[str, str]) -> str:
    return str(result.get("level") or rules.get(str(result.get("ruleId")), "warning"))


def check_codeql(entry: Entry) -> Outcome:
    folder = Path(os.environ.get("SARIF_DIR", "sarif"))
    files = list(folder.glob("*.sarif")) if folder.is_dir() else []
    if not files:
        return "missing", "CodeQL did not finish (no SARIF); re-run it, and open the job log if it repeats"
    counts = {"error": 0, "warning": 0, "note": 0}
    for path in files:
        for run in json.loads(path.read_text()).get("runs", []):
            rules = {
                str(rule.get("id")): str(rule.get("defaultConfiguration", {}).get("level", "warning"))
                for rule in run.get("tool", {}).get("driver", {}).get("rules", [])
            }
            for result in run.get("results", []):
                level = _level(result, rules)
                counts[level] = counts.get(level, 0) + 1
    limits = {
        "error": entry.settings.number("QUALITY_MAX_ERRORS"),
        "warning": entry.settings.number("QUALITY_MAX_WARNINGS"),
    }
    over = [level for level, limit in limits.items() if limit >= 0 and counts[level] > limit]
    detail = f"{counts['error']} error(s), {counts['warning']} warning(s), {counts['note']} note(s)"
    return ("fail" if over else "pass"), detail


CHECKS: dict[str, Callable[[Entry], Outcome]] = {
    "aidlc": check_aidlc,
    "lint": lambda entry: scan_tools.check_lint(entry, WORK, shell),
    "security": lambda entry: scan_tools.check_security(entry, WORK, shell),
    "complexity": check_complexity,
    "duplication": check_duplication,
    "test": lambda entry: test_check.check_test(entry, WORK),
    "codeql": check_codeql,
    "sonar": lambda entry: check_sonar(entry, WORK, shell, lambda found: test_check.steps(found, WORK)),
    "docker": lambda entry: check_docker(entry, WORK, shell),
    "architecture": lambda entry: check_architecture(entry, WORK),
}
PART_OF = {"complexity": "quality", "duplication": "quality", "codeql": "quality"}


def applies(entry: Entry, check: str) -> bool:
    group = PART_OF.get(check, check)
    if group not in entry.checks:
        return False
    return group != "quality" or check in entry.settings.items_of("QUALITY_TOOLS")


def write(entry: Entry, check: str, status: str, detail: str, items: list[Item] | None = None) -> None:
    name = f"{check}-{os.environ['LANGUAGE']}" if check == "codeql" and os.environ.get("LANGUAGE") else check
    folder = RESULTS / entry.id
    folder.mkdir(parents=True, exist_ok=True)
    commit = subprocess.run(
        ["git", "-C", str(WORK), "rev-parse", "--short", "HEAD"], capture_output=True, text=True, check=False
    ).stdout.strip()
    result = {"status": status, "detail": detail, "commit": commit, **({"items": items} if items else {})}
    (folder / f"{name}.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    print(f"{entry.name} · {name}: {status.upper()} · {detail}")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(f"- **{entry.name}** · {name}: {status.upper()} · {detail}\n")


def last_moment(entry: Entry) -> str:
    return entry.lock or entry.settings.get("SUBMISSION_DEADLINE", "").strip()


def in_time(entry: Entry) -> bool:
    """With a lock only a commit up to it is checked: a clone that failed or stands later must not replace a result."""
    if not entry.lock:
        return True
    made = subprocess.run(["git", "--git-dir", str(WORK / ".git"), "log", "-1", "--format=%ct", "HEAD"],
                          capture_output=True, text=True, check=False).stdout.strip()
    return made.isdigit() and int(made) <= datetime.fromisoformat(entry.lock).timestamp()


def deadline(entry: Entry) -> int:
    """The lock, or SUBMISSION_DEADLINE, picks the last commit up to it; neither keeps the latest."""
    when = last_moment(entry)
    if not when:
        return shell("git log -1 --format='Checking %h (%ci), the latest commit.'")
    commit = state.last_commit(WORK, when)
    if not commit and entry.lock:
        print(f"::error::{entry.name}: no commit up to the lock date {state.lock_text(entry)}; nothing is checked.")
        return 1
    if not commit:
        print(f"::warning::{entry.name}: no commit before {when}; checking the latest one.")
        return 0
    shell(f"git checkout --quiet {commit}")
    return shell(f"git log -1 --format='Checking %h (%ci), the last commit before {when}.'")


def only_folder(entry: Entry) -> int:
    """folder: the repo holds other work too. The clone keeps this one folder, as its root, so no check sees the rest."""
    if not entry.folder:
        return 0
    inside = WORK / entry.folder
    if not inside.is_dir() or WORK.resolve() not in inside.resolve().parents:
        print(f"::error::{entry.name}: there is no folder {entry.folder} at this commit; nothing is checked.")
        return 1
    with tempfile.TemporaryDirectory(dir=WORK.parent) as aside:
        kept = Path(shutil.move(inside, aside))
        for path in WORK.iterdir():
            if path.name == ".git":
                continue
            if path.is_dir() and not path.is_symlink():
                shutil.rmtree(path)
            else:
                path.unlink()
        for path in kept.iterdir():
            shutil.move(path, WORK / path.name)
    (WORK / ".git" / CUT).touch()
    print(f"Only {entry.folder}/ of the repo is checked.")
    return 0


def ready(entry: Entry) -> bool:
    """The clone stands at a commit that counts, and nothing but the learner's folder is left of it."""
    return in_time(entry) and (not entry.folder or (WORK / ".git" / CUT).is_file())


def _before(folder: Path, entry: Entry) -> None:
    when = last_moment(entry)
    if not when:
        return
    found = state.last_commit(folder, when)
    if found:
        subprocess.run(["git", "-C", str(folder), "checkout", "--quiet", found], check=False)
    elif entry.lock:
        shutil.rmtree(folder)
        print(f"::warning::{entry.name}: {folder.name} has no commit up to the lock date; it is left out.")


def fetch_sources(entry: Entry) -> int:
    """Clones each extra repo or branch (sources:) into its folder, at the commit the plan read (SOURCES)."""
    try:
        given = json.loads(os.environ.get("SOURCES") or "[]")
    except ValueError:
        given = []
    failed = 0
    for source in given:
        folder = (WORK / str(source.get("folder", ""))).resolve()
        if WORK not in folder.parents:
            print(f"::error::{entry.name}: sources folder {source.get('folder')} is outside the repo")
            failed += 1
            continue
        shutil.rmtree(folder, ignore_errors=True)
        url = f"https://github.com/{source['repo']}.git"
        steps = [["git", "clone", "--quiet", "--filter=blob:none", "--no-checkout", url, str(folder)]]
        steps.append(["git", "-C", str(folder), "checkout", "--quiet", str(source.get("ref") or "HEAD")])
        if any(subprocess.run(step, check=False, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}).returncode for step in steps):
            print(f"::error::{entry.name}: could not check out {source['repo']} {source.get('ref') or ''} into {source['folder']}")
            failed += 1
            continue
        _before(folder, entry)
        print(f"{source['folder']}: {source['repo']} at {source.get('ref') or 'the default branch'}")
    return 1 if failed else 0


def main(argv: list[str]) -> int:
    helper = len(argv) >= 3 and argv[1] in {"deadline", "setting", "images", "sources"}
    if not helper and (len(argv) != 3 or argv[1] not in CHECKS):
        print(__doc__)
        return 2
    check, wanted = argv[1], argv[2]
    entry = find_entry(wanted)
    if entry is None:
        print(f"::error::no submission with id {wanted}")
        return 2
    if check == "setting":
        print(entry.settings.get(argv[3], "") if len(argv) > 3 else "")
        return 0
    if check == "deadline":
        return deadline(entry) or only_folder(entry)
    if check == "sources":
        return fetch_sources(entry)
    selected = [word for word in os.environ.get("RUN_CHECKS", "").split(",") if word]
    if selected and PART_OF.get(check, check) not in selected:
        print(f"{entry.name} · {check}: not in this run (recheck: {', '.join(selected)}); the saved result stays.")
        return 0
    if check == "images":
        print(" ".join(scan_tools.images(entry)))
        return 0
    if not ready(entry):
        print(f"::error::{entry.name} · {check}: the clone is not at a commit up to the lock date, or not cut to its folder; nothing is written.")
        return 1
    if not applies(entry, check):
        write(entry, check, "na", f"not checked for track {entry.track}")
        return 0
    status, detail, *rest = CHECKS[check](entry)
    write(entry, check, status, re.sub(r"\s+", " ", detail), rest[0] if rest else None)
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
