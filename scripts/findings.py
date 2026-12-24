"""What a security or lint tool found and where, in one line, so its fail names what to mend. A secret itself is never
told: Gitleaks hides it, and only its rule, file and line are read."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import rules
from causes import MOST, lines_of

SHOWN = 4
LOGS = "linters_logs"
ROOT_IN_TRIVY = re.compile(r"\bDS-?0*2$")
ROOT_IN_SEMGREP = re.compile(r"\.(?:missing-user(?:-entrypoint)?|last-user-is-root)$")
STAGE = re.compile(r"^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?", re.IGNORECASE)
USER = re.compile(r"^\s*USER\s+(\S+)", re.IGNORECASE)
IS_ROOT = re.compile(r"(?:root|0)(?::|$)", re.IGNORECASE)


@dataclass(frozen=True)
class Finding:
    text: str
    image: str = ""  # the Dockerfile, when the finding is that its image runs as root


def _gitleaks(data: Any) -> Iterator[Finding]:
    for one in data or []:
        yield Finding(f"{one.get('RuleID')} in {one.get('File')}:{one.get('StartLine')} (commit {str(one.get('Commit'))[:7]})")


def _trivy(data: Any) -> Iterator[Finding]:
    for result in (data or {}).get("Results") or []:
        target = result.get("Target")
        for one in result.get("Vulnerabilities") or []:
            yield Finding(f"{one.get('PkgName')} {one.get('InstalledVersion')} needs {one.get('FixedVersion')} ({one.get('VulnerabilityID')}, {target})")
        for one in result.get("Misconfigurations") or []:
            yield Finding(f"{one.get('Title')} ({target})", str(target) if ROOT_IN_TRIVY.search(str(one.get("ID"))) else "")


def _semgrep(data: Any) -> Iterator[Finding]:
    for one in (data or {}).get("results") or []:
        place, rule = str(one.get("path")).removeprefix("/src/"), str(one.get("check_id"))
        yield Finding(f"{rule.rsplit('.', 1)[-1]} in {place}:{(one.get('start') or {}).get('line')}", place if ROOT_IN_SEMGREP.search(rule) else "")


READERS: dict[str, Callable[[Any], Iterator[Finding]]] = {"gitleaks": _gitleaks, "trivy": _trivy, "semgrep": _semgrep}


def read(tool: str, report: Path) -> list[Finding]:
    """Nothing when the tool left no report that can be read."""
    try:
        return list(dict.fromkeys(READERS[tool](json.loads(report.read_text(encoding="utf-8", errors="replace")))))
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        return []


def told(found: list[Finding]) -> str:
    """ "3 found: a, b, c"."""
    if not found:
        return ""
    more = f" and {len(found) - SHOWN} more" if len(found) > SHOWN else ""
    return f"{len(found)} found: {'; '.join(one.text for one in found[:SHOWN])}{more}"


def _runs_as_root(dockerfile: Path) -> bool:
    """Whether the last stage does, which is the image that ships. It keeps the user of the stage or image it starts from."""
    rootless = rules.rootless_images()
    stages: dict[str, bool] = {}
    name, as_root = "", True
    for line in dockerfile.read_text(encoding="utf-8", errors="replace").splitlines():
        if start := STAGE.match(line):
            base, name = start.group(1).lower(), (start.group(2) or "").lower()
            as_root = stages.get(base, not rootless.search(base))
        elif user := USER.match(line):
            as_root = IS_ROOT.match(user.group(1).strip("'\"")) is not None
        stages[name] = as_root
    return as_root


class RootImages:
    """Trivy and Semgrep look for a USER line in every Dockerfile and know neither its base image nor what it is for. Such a
    finding counts once, by the tool that says it first, for an image of the app that does run as root."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.first: dict[str, str] = {}

    def counts(self, tool: str, one: Finding) -> bool:
        if not one.image:
            return True
        if self.first.setdefault(one.image, tool) != tool:
            return False
        words = {word for part in Path(one.image).parts for word in part.lower().split(".")}
        dockerfile = self.root / one.image
        return not words & rules.skip_folders("images") and (not dockerfile.is_file() or _runs_as_root(dockerfile))


def lint_line(reports: Path, linter: str) -> str:
    """The first line of a linter's own log that names a trouble."""
    log = reports / LOGS / f"ERROR-{linter}.log"
    if not log.is_file():
        return ""
    lines = lines_of(log.read_text(encoding="utf-8", errors="replace"))
    named = (line for line in lines if any(word in line.lower() for word in ("error", ":", "cannot", "missing")))
    return next((line for line in named if not line.lower().startswith(("results of", "command", "[", "linter", "see documentation"))), "")[:MOST]
