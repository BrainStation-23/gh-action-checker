"""What a security or lint tool found and where, in one line, so its fail names what to mend. A secret itself is never
told: Gitleaks hides it, and only its rule, file and line are read."""

from __future__ import annotations

import json
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

from causes import MOST, lines_of

SHOWN = 4
LOGS = "linters_logs"
Found = dict[str, Any]


def _gitleaks(data: Any) -> Iterator[str]:
    for one in data or []:
        yield f"{one.get('RuleID')} in {one.get('File')}:{one.get('StartLine')} (commit {str(one.get('Commit'))[:7]})"


def _trivy(data: Any) -> Iterator[str]:
    for result in (data or {}).get("Results") or []:
        target = result.get("Target")
        for one in result.get("Vulnerabilities") or []:
            yield f"{one.get('PkgName')} {one.get('InstalledVersion')} needs {one.get('FixedVersion')} ({one.get('VulnerabilityID')}, {target})"
        for one in result.get("Misconfigurations") or []:
            yield f"{one.get('Title')} ({target})"


def _semgrep(data: Any) -> Iterator[str]:
    for one in (data or {}).get("results") or []:
        place = str(one.get("path")).removeprefix("/src/")
        yield f"{str(one.get('check_id')).rsplit('.', 1)[-1]} in {place}:{(one.get('start') or {}).get('line')}"


READERS: dict[str, Callable[[Any], Iterator[str]]] = {"gitleaks": _gitleaks, "trivy": _trivy, "semgrep": _semgrep}


def told(tool: str, report: Path) -> str:
    """ "3 found: a, b, c"; nothing when the tool left no report that can be read."""
    try:
        found = list(dict.fromkeys(READERS[tool](json.loads(report.read_text(encoding="utf-8", errors="replace")))))
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        return ""
    if not found:
        return ""
    more = f" and {len(found) - SHOWN} more" if len(found) > SHOWN else ""
    return f"{len(found)} found: {'; '.join(found[:SHOWN])}{more}"


def lint_line(reports: Path, linter: str) -> str:
    """The first line of a linter's own log that names a trouble."""
    log = reports / LOGS / f"ERROR-{linter}.log"
    if not log.is_file():
        return ""
    lines = lines_of(log.read_text(encoding="utf-8", errors="replace"))
    named = (line for line in lines if any(word in line.lower() for word in ("error", ":", "cannot", "missing")))
    return next((line for line in named if not line.lower().startswith(("results of", "command", "[", "linter"))), "")[:MOST]
