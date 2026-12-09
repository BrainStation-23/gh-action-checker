#!/usr/bin/env python3
"""Runs one check for one submission and writes results/<id>/<check>.json ({"status", "detail"}).
Exits 1 when the check fails, so the step shows red; the workflow carries on with the next check.

Usage: python3 checks.py <check> <submission-id>
  checks: aidlc, lint, security, docker, complexity, duplication, test, codeql, sonar
Helpers: python3 checks.py deadline <id>      move the clone to its last commit before SUBMISSION_DEADLINE
         python3 checks.py setting <id> <KEY>  print one of that learner's settings
  env:    WORK (the cloned repo, default work), RESULTS (default results), SARIF_DIR (for codeql), LANGUAGE
"""

from __future__ import annotations

import json
import os
import re
import shlex
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

import aidlc_check
import coverage
from docker_check import check_docker
from sonar import check_sonar
from submissions import Entry, find_entry, stacks

WORK = Path(os.environ.get("WORK", "work")).resolve()
RESULTS = Path(os.environ.get("RESULTS", "results"))
Outcome = tuple[str, str]


def shell(command: str, cwd: Path = WORK, env: dict[str, str] | None = None, timeout: float | None = None) -> int:
    print(f"$ {command}", flush=True)
    try:
        return subprocess.run(command, shell=True, cwd=cwd, env=env, timeout=timeout, check=False).returncode
    except subprocess.TimeoutExpired:
        print(f"timed out after {timeout:.0f}s")
        return 124


def capture(command: str) -> tuple[int, str]:
    print(f"$ {command}", flush=True)
    done = subprocess.run(command, shell=True, capture_output=True, text=True, check=False)
    print(done.stdout[-4000:], done.stderr[-2000:], sep="\n", flush=True)
    return done.returncode, done.stdout


def check_aidlc(entry: Entry) -> Outcome:
    aidlc_check.configure(entry.settings)
    api_stacks = set(entry.settings.items_of("API_DOCS_STACKS"))
    results = aidlc_check.run(WORK, entry.track, any(part["stack"] in api_stacks for part in entry.parts))
    print(aidlc_check.report(results))
    failed = [result for result in results if result.required and not result.passed]
    if failed:
        return "fail", "; ".join(f"{result.name}: {result.detail}" for result in failed)
    return "pass", f"{len(results)} record and doc checks passed"


def check_lint(entry: Entry) -> Outcome:
    settings = entry.settings
    flavor = settings.get("LINT_FLAVOR", "all")
    image = f"oxsecurity/megalinter{'' if flavor in {'', 'all'} else '-' + flavor}:{settings['MEGALINTER_VERSION']}"
    options = {
        "DEFAULT_WORKSPACE": "/tmp/lint",
        "VALIDATE_ALL_CODEBASE": "true",
        "APPLY_FIXES": "none",
        "DISABLE": settings["LINT_DISABLE"],
        "DISABLE_LINTERS": settings["LINT_DISABLE_LINTERS"],
        "FILTER_REGEX_EXCLUDE": settings["LINT_EXCLUDE"],
    }
    flags = " ".join(f"-e {key}={shlex.quote(value)}" for key, value in options.items() if value)
    code = shell(f"docker run --rm -v {shlex.quote(str(WORK))}:/tmp/lint {flags} {image}", cwd=Path.cwd())
    if code != 0:
        return "fail", "MegaLinter found errors (see the lint-report artifact)"
    return "pass", "MegaLinter found no errors"


def check_security(entry: Entry) -> Outcome:
    settings = entry.settings
    repo = shlex.quote(str(WORK))
    run = f"docker run --rm -v {repo}"
    commands = {
        "gitleaks": f"{run}:/repo {settings['GITLEAKS_IMAGE']} detect --source /repo --redact --no-banner",
        "trivy": f"{run}:/repo {settings['TRIVY_IMAGE']} fs --scanners vuln,misconfig "
        f"--severity {settings['TRIVY_SEVERITY']} --ignore-unfixed --exit-code 1 --no-progress /repo",
        "semgrep": f"{run}:/src {settings['SEMGREP_IMAGE']} semgrep scan "
        f"--config {shlex.quote(settings['SEMGREP_CONFIG'])} --metrics=off --error "
        f"--exclude {shlex.quote(settings['AIDLC_DOCS_DIR'])} --exclude .aidlc "
        "--exclude _bmad --exclude .bmad-core /src",
    }
    tools = [tool for tool in settings.items_of("SECURITY_TOOLS") if tool in commands]
    failed = [tool for tool in tools if shell(commands[tool], cwd=Path.cwd()) != 0]
    if failed:
        return "fail", f"found by {', '.join(failed)}"
    return "pass", f"clean: {', '.join(tools)}"


def _excluded(entry: Entry) -> list[str]:
    return entry.settings.items_of("QUALITY_EXCLUDE")


def check_complexity(entry: Entry) -> Outcome:
    limit = int(entry.settings.number("COMPLEXITY_MAX"))
    allowed = int(entry.settings.number("COMPLEXITY_ALLOWED_WARNINGS"))
    excludes = " ".join(f"-x {shlex.quote(pattern.replace('**', '*'))}" for pattern in _excluded(entry))
    shell("python3 -m pip install --quiet --disable-pip-version-check lizard", cwd=Path.cwd())
    _, output = capture(f"cd {shlex.quote(str(WORK))} && python3 -m lizard -C {limit} -w {excludes} .")
    warnings = [line for line in output.splitlines() if "warning:" in line]
    detail = f"{len(warnings)} function(s) above complexity {limit} (allowed {allowed})"
    return ("pass" if len(warnings) <= allowed else "fail"), detail


def check_duplication(entry: Entry) -> Outcome:
    limit = entry.settings.number("DUPLICATION_MAX_PERCENT")
    report = Path.cwd() / "jscpd-report"
    ignore = shlex.quote(",".join([*_excluded(entry), f"**/{entry.settings['AIDLC_DOCS_DIR']}/**", "**/*.md"]))
    shell(
        f"npx --yes jscpd@4 --silent --reporters json --output {shlex.quote(str(report))} --ignore {ignore} .",
        timeout=900,
    )
    data = report / "jscpd-report.json"
    if not data.is_file():
        return "pass", "no code to compare"
    percent = float(json.loads(data.read_text())["statistics"]["total"]["percentage"])
    detail = f"{percent:.1f}% duplicated lines (allowed {limit:g}%)"
    return ("pass" if percent <= limit else "fail"), detail


def _has_target(target: str) -> bool:
    return (WORK / "Makefile").is_file() and shell(f"make -n {target} >/dev/null 2>&1") == 0


def _steps(entry: Entry) -> list[tuple[Path, str]]:
    """(folder, command) in order: the submission's own commands, else the Makefile, else the stack defaults."""
    raw = entry.raw
    if raw.get("test"):
        return [(WORK, str(raw.get("install") or "true")), (WORK, str(raw["test"]))]
    if _has_target("test"):
        return [(WORK, "make install" if _has_target("install") else "true"), (WORK, "make test")]
    catalogue = stacks()
    steps = []
    for part in entry.parts:
        stack = catalogue[part["stack"]]
        folder = (WORK / part["path"]).resolve()
        steps += [(folder, str(stack.get("install") or "true")), (folder, str(stack.get("test") or "true"))]
    return steps


def check_test(entry: Entry) -> Outcome:
    env = {**os.environ, **entry.settings, "CI": "true"}
    deadline = entry.settings.number("TEST_TIMEOUT_MINUTES") * 60 or None
    for folder, command in _steps(entry):
        if not str(folder).startswith(str(WORK)) or not folder.is_dir():
            return "fail", f"folder {folder.name} not found in the repo"
        code = shell(command, cwd=folder, env=env, timeout=deadline)
        if code != 0:
            return "fail", f"`{command}` failed in {folder.relative_to(WORK) or '.'} (exit {code})"
    percent, files = coverage.line_coverage(WORK)
    minimum = entry.settings.number("MIN_COVERAGE")
    shown = "no coverage report" if percent is None else f"coverage {percent}%"
    if minimum and (percent is None or percent < minimum):
        return "fail", f"tests passed, {shown} (needs {minimum:g}%)"
    return "pass", f"tests passed, {shown}" + (f" from {len(files)} report(s)" if files else "")


def _level(result: dict[str, Any], rules: dict[str, str]) -> str:
    return str(result.get("level") or rules.get(str(result.get("ruleId")), "warning"))


def check_codeql(entry: Entry) -> Outcome:
    folder = Path(os.environ.get("SARIF_DIR", "sarif"))
    files = list(folder.glob("*.sarif")) if folder.is_dir() else []
    if not files:
        return "fail", "CodeQL did not finish (no SARIF); open the job log"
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
    "lint": check_lint,
    "security": check_security,
    "complexity": check_complexity,
    "duplication": check_duplication,
    "test": check_test,
    "codeql": check_codeql,
    "sonar": lambda entry: check_sonar(entry, WORK, shell, _steps),
    "docker": lambda entry: check_docker(entry, WORK, shell),
}
PART_OF = {"complexity": "quality", "duplication": "quality", "codeql": "quality"}


def applies(entry: Entry, check: str) -> bool:
    group = PART_OF.get(check, check)
    if group not in entry.checks:
        return False
    return group != "quality" or check in entry.settings.items_of("QUALITY_TOOLS")


def write(entry: Entry, check: str, status: str, detail: str) -> None:
    name = f"{check}-{os.environ['LANGUAGE']}" if check == "codeql" and os.environ.get("LANGUAGE") else check
    folder = RESULTS / entry.id
    folder.mkdir(parents=True, exist_ok=True)
    commit = subprocess.run(
        ["git", "-C", str(WORK), "rev-parse", "--short", "HEAD"], capture_output=True, text=True, check=False
    ).stdout.strip()
    (folder / f"{name}.json").write_text(json.dumps({"status": status, "detail": detail, "commit": commit}))
    print(f"{entry.name} · {name}: {status.upper()} · {detail}")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(f"- **{entry.name}** · {name}: {status.upper()} · {detail}\n")


def deadline(entry: Entry) -> int:
    """The module's or learner's SUBMISSION_DEADLINE picks the last commit before it; empty keeps the latest."""
    when = entry.settings.get("SUBMISSION_DEADLINE", "").strip()
    if not when:
        return shell("git log -1 --format='Checking %h (%ci), the latest commit.'")
    commit = subprocess.run(
        ["git", "-C", str(WORK), "rev-list", "-1", f"--before={when}", "HEAD"], capture_output=True, text=True
    ).stdout.strip()
    if not commit:
        print(f"::warning::{entry.name}: no commit before {when}; checking the latest one.")
        return 0
    shell(f"git checkout --quiet {commit}")
    return shell(f"git log -1 --format='Checking %h (%ci), the last commit before {when}.'")


def main(argv: list[str]) -> int:
    helper = len(argv) >= 3 and argv[1] in {"deadline", "setting"}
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
        return deadline(entry)
    if not applies(entry, check):
        write(entry, check, "na", f"not checked for track {entry.track}")
        return 0
    status, detail = CHECKS[check](entry)
    write(entry, check, status, re.sub(r"\s+", " ", detail))
    return 0 if status == "pass" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
