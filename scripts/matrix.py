#!/usr/bin/env python3
"""Turns the modules' submissions into the job lists the workflow runs and writes them to $GITHUB_OUTPUT:
`scan` (AI-DLC, lint, security, Docker, complexity, duplication), `test` (unit tests), `quality` (CodeQL, one job
per language) and `sonar` (optional SonarCloud). A broken entry is reported and left out; the others still run.

env: MODULE (a module key; empty = every active module), ONLY (a learner's name or id)
"""

from __future__ import annotations

import json
import os
import sys
from typing import Any

from submissions import (
    Entry,
    languages_of,
    read_entries,
    read_modules,
    sonar_builds_dotnet,
    sonar_on,
    stacks,
)

TOOLS = ("node", "dotnet", "php", "go", "rust", "python", "java", "flutter")
VERSION_KEYS = {
    "node": "NODE_VERSION",
    "dotnet": "DOTNET_VERSION",
    "php": "PHP_VERSION",
    "go": "GO_VERSION",
    "rust": "RUST_VERSION",
    "python": "PYTHON_VERSION",
    "java": "JAVA_VERSION",
    "flutter": "FLUTTER_CHANNEL",
}


def tools_of(entry: Entry, catalogue: dict[str, dict[str, Any]]) -> dict[str, str]:
    needed = {tool for part in entry.parts for tool in catalogue[part["stack"]].get("tools") or []}
    return {tool: entry.settings[VERSION_KEYS[tool]] if tool in needed else "" for tool in TOOLS}


def runner_of(entry: Entry, catalogue: dict[str, dict[str, Any]]) -> str:
    runners = {catalogue[part["stack"]].get("runner", "ubuntu-latest") for part in entry.parts}
    return "macos-latest" if "macos-latest" in runners else "ubuntu-latest"


def jobs(entries: list[Entry]) -> dict[str, list[dict[str, Any]]]:
    catalogue = stacks()
    scan, test, quality, sonar = [], [], [], []
    for entry in entries:
        if entry.errors:
            continue
        base = {"id": entry.id, "name": f"{entry.module.key} · {entry.name}", "repo": entry.repo, "ref": entry.ref}
        scan.append(base)
        tools = tools_of(entry, catalogue)
        if "test" in entry.checks:
            test.append({**base, "runner": runner_of(entry, catalogue), **tools})
        wants_codeql = "quality" in entry.checks and "codeql" in entry.settings.items_of("QUALITY_TOOLS")
        for language, mode in languages_of(entry, catalogue).items() if wants_codeql else ():
            runs_on = "macos-latest" if language == "swift" else "ubuntu-latest"
            quality.append({**base, "language": language, "build_mode": mode, "runner": runs_on, **tools})
        if "sonar" in entry.checks and sonar_on(entry):
            sonar.append({**base, "dotnet_build": str(sonar_builds_dotnet(entry)).lower(), **tools})
    return {"scan": scan, "test": test, "quality": quality, "sonar": sonar}


def main() -> int:
    module = os.environ.get("MODULE", "").strip()
    known = {found.key for found in read_modules()}
    if module and module not in known:
        print(f"::error::no module '{module}'; modules: {', '.join(sorted(known)) or 'none'}")
        return 1
    entries = read_entries(module=module, only=os.environ.get("ONLY", ""), active_only=True)
    found = jobs(entries)
    for entry in entries:
        for error in entry.errors:
            print(f"::error::modules/{entry.module.key}/submissions.yml, {entry.name or entry.id}: {error}")
    target = os.environ.get("GITHUB_OUTPUT")
    if target:
        with open(target, "a", encoding="utf-8") as handle:
            handle.writelines(f"{key}={json.dumps(value)}\n" for key, value in found.items())
    print(
        f"{len(entries)} submission(s) in {module or 'active modules'}: {len(found['scan'])} scan, "
        f"{len(found['test'])} test, {len(found['quality'])} CodeQL, {len(found['sonar'])} SonarCloud job(s)"
        + ("" if sonar_on() else " (SonarCloud off: no SONAR_TOKEN secret or SONAR_ENABLED=false)")
    )
    if not found["scan"]:
        print("::notice::No learners to check yet: add them to modules/<module>/submissions.yml.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
