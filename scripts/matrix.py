#!/usr/bin/env python3
"""Turns the modules' submissions into the job lists the workflow runs and writes them to $GITHUB_OUTPUT:
`scan` (AI-DLC, lint, security, Docker, complexity, duplication), `test` (unit tests), `quality` (CodeQL, one job
per language) and `sonar` (optional SonarCloud). A broken entry is reported and left out; the others still run.
Only learners whose repo or rules changed since their saved result get jobs (see state.py); `fresh` lists them and
`state` gives each one's commit and fingerprint for the scoreboard to save. Jobs check out that exact commit, and
each extra repo or branch (sources:) at its own commit. A learner's recheck: list makes a targeted run (see plan).

env: MODULE (a module key; empty = every active module), ONLY (a learner's name or id; always checked again),
     FORCE (true = check everyone again)
"""

from __future__ import annotations

import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import rules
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

SCAN = {"aidlc", "lint", "security", "docker", "quality"}


def tools_of(entry: Entry, catalogue: dict[str, dict[str, Any]]) -> dict[str, str]:
    needed = {tool for part in entry.parts for tool in catalogue[part["stack"]].get("tools") or []}
    return {tool: entry.settings[key] if tool in needed else "" for tool, key in rules.toolchains().items()}


def runner_of(entry: Entry, catalogue: dict[str, dict[str, Any]]) -> str:
    runners = {catalogue[part["stack"]].get("runner", "ubuntu-latest") for part in entry.parts}
    return "macos-latest" if "macos-latest" in runners else "ubuntu-latest"


def _heads(entry: Entry) -> tuple[str, dict[str, str]]:
    return state.remote_head(entry), state.source_heads(entry)


def plan(entries: list[Entry], force: bool) -> dict[str, dict[str, Any]]:
    """Commits and fingerprint of every valid learner, whether they need checking again and which checks.

    A learner with a recheck: list not yet run makes this a targeted run: only those learners are checked, only
    for those checks, and everyone else waits for the next full run. The saved commit and fingerprint stay as they
    were, so a new commit still gets a full check later."""
    valid = [entry for entry in entries if not entry.errors]
    checker = state.checker_hash()
    with ThreadPoolExecutor(max_workers=8) as pool:
        heads = list(pool.map(_heads, valid))
    pending = {entry.id for entry in valid if entry.recheck and state.load(entry).get("recheck") != state.recheck_key(entry)}
    targeted = bool(pending) and not force
    found: dict[str, dict[str, Any]] = {}
    for entry, (head, sources) in zip(valid, heads, strict=True):
        value = state.fingerprint(entry, checker)
        saved = state.load(entry)
        same = (bool(head) and saved.get("head") == head and saved.get("fingerprint") == value
                and (saved.get("sources") or {}) == sources and all(sources.values()))
        fresh = entry.id in pending if targeted else force or not same
        keep = targeted and bool(saved)
        found[entry.id] = {
            "head": saved.get("head", "") if keep else head,
            "fingerprint": saved.get("fingerprint", "") if keep else value,
            "sources": (saved.get("sources") or {}) if keep else sources,
            "recheck": state.recheck_key(entry),
            # A learner with nothing saved yet gets every check, even in a targeted run.
            "checks": entry.recheck if keep else [],
            "run_head": head, "run_sources": sources,
            "fresh": "true" if fresh else "false",
        }
    return found


def jobs(entries: list[Entry], planned: dict[str, dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    catalogue = stacks()
    scan, test, quality, sonar = [], [], [], []
    for entry in entries:
        if entry.errors or planned.get(entry.id, {}).get("fresh") != "true":
            continue
        item = planned[entry.id]
        sources = [{**source, "ref": item["run_sources"].get(source["folder"]) or source["ref"]} for source in entry.sources]
        selected = set(item["checks"] or entry.checks)
        base = {"id": entry.id, "name": f"{entry.module.key} · {entry.name}", "repo": entry.repo,
                "ref": item["run_head"] or entry.ref, "checks": ",".join(item["checks"]), "sources": json.dumps(sources)}
        if SCAN & selected:
            scan.append(base)
        tools = tools_of(entry, catalogue)
        if {"test", "architecture"} & selected:
            test.append({**base, "runner": runner_of(entry, catalogue), **tools})
        wants_codeql = "quality" in selected and "codeql" in entry.settings.items_of("QUALITY_TOOLS")
        for language, mode in languages_of(entry, catalogue).items() if wants_codeql else ():
            runs_on = "macos-latest" if language == "swift" else "ubuntu-latest"
            quality.append({**base, "language": language, "build_mode": mode, "runner": runs_on, **tools})
        if "sonar" in selected and sonar_on(entry):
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
    saved_keys = ("head", "fingerprint", "sources", "recheck", "checks")
    outputs = {**found, "fresh": fresh,
               "state": {key: {name: item[name] for name in saved_keys} for key, item in planned.items()}}
    for entry in entries:
        for error in entry.errors:
            print(f"::error::modules/{entry.module.key}/submissions.yml, {entry.name or entry.id}: {error}")
    target = os.environ.get("GITHUB_OUTPUT")
    if target:
        with open(target, "a", encoding="utf-8") as handle:
            handle.writelines(f"{key}={json.dumps(value)}\n" for key, value in outputs.items())
    targeted = sorted(key for key, item in planned.items() if item["checks"] and item["fresh"] == "true")
    if targeted:
        print("Targeted run (recheck:): " + "; ".join(f"{key}: {', '.join(planned[key]['checks'])}" for key in targeted))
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
