#!/usr/bin/env python3
"""Turns the modules' submissions into the job lists the workflow runs and writes them to $GITHUB_OUTPUT:
`scan` (AI-DLC, lint, security, Docker, complexity, duplication), `test` (unit tests), `quality` (CodeQL, one job
per language) and `sonar` (optional SonarCloud). A broken entry is reported and left out; the others still run.
Only learners whose repo or rules changed since their saved result get jobs (see state.py); `fresh` lists them and
`state` gives each one's commit and fingerprint for the scoreboard to save. Jobs check out that exact commit.

env: MODULE (a module key; empty = every active module), ONLY (a learner's name or id; always checked again),
     FORCE (true = check everyone again)
"""

from __future__ import annotations

import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import state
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


def plan(entries: list[Entry], force: bool) -> dict[str, dict[str, str]]:
    """Commit and fingerprint of every valid learner, and whether they need checking again."""
    valid = [entry for entry in entries if not entry.errors]
    checker = state.checker_hash()
    with ThreadPoolExecutor(max_workers=8) as pool:
        heads = list(pool.map(state.remote_head, valid))
    found = {}
    for entry, head in zip(valid, heads, strict=True):
        value = state.fingerprint(entry, checker)
        saved = state.load(entry)
        same = bool(head) and saved.get("head") == head and saved.get("fingerprint") == value
        found[entry.id] = {"head": head, "fingerprint": value, "fresh": "false" if same and not force else "true"}
    return found


def jobs(entries: list[Entry], planned: dict[str, dict[str, str]]) -> dict[str, list[dict[str, Any]]]:
    catalogue = stacks()
    scan, test, quality, sonar = [], [], [], []
    for entry in entries:
        if entry.errors or planned.get(entry.id, {}).get("fresh") != "true":
            continue
        ref = planned[entry.id]["head"] or entry.ref
        base = {"id": entry.id, "name": f"{entry.module.key} · {entry.name}", "repo": entry.repo, "ref": ref}
        scan.append(base)
        tools = tools_of(entry, catalogue)
        if {"test", "architecture"} & set(entry.checks):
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
    only = os.environ.get("ONLY", "").strip()
    entries = read_entries(module=module, only=only, active_only=True)
    force = bool(only) or os.environ.get("FORCE", "").lower() == "true"
    planned = plan(entries, force)
    found = jobs(entries, planned)
    fresh = [identifier for identifier, item in planned.items() if item["fresh"] == "true"]
    outputs = {**found, "fresh": fresh,
               "state": {key: {"head": item["head"], "fingerprint": item["fingerprint"]} for key, item in planned.items()}}
    for entry in entries:
        for error in entry.errors:
            print(f"::error::modules/{entry.module.key}/submissions.yml, {entry.name or entry.id}: {error}")
    target = os.environ.get("GITHUB_OUTPUT")
    if target:
        with open(target, "a", encoding="utf-8") as handle:
            handle.writelines(f"{key}={json.dumps(value)}\n" for key, value in outputs.items())
    print(
        f"{len(entries)} submission(s) in {module or 'active modules'}, {len(fresh)} new or changed: "
        f"{len(found['scan'])} scan, "
        f"{len(found['test'])} test, {len(found['quality'])} CodeQL, {len(found['sonar'])} SonarCloud job(s)"
        + ("" if sonar_on() else " (SonarCloud off: no SONAR_TOKEN secret or SONAR_ENABLED=false)")
    )
    if not entries:
        print("::notice::No learners to check yet: add them to modules/<module>/submissions.yml.")
    elif not fresh:
        print("::notice::No repo or rule changed since the last run; the scoreboard keeps the saved results.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
