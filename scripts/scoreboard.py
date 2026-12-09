#!/usr/bin/env python3
"""Builds modules/<key>/SCOREBOARD.md and scoreboard.csv for each module in the run, from the results the check
jobs wrote (results/<id>/<check>.json), and the root SCOREBOARD.md index of every module.

Usage: python3 scoreboard.py <results-folder> <repo-root>      env: MODULE, ONLY (as for matrix.py)
"""

from __future__ import annotations

import csv
import json
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path

from submissions import CHECKS, Entry, Module, languages_of, read_entries, read_modules, sonar_on, stacks

TITLES = {
    "aidlc": "AI-DLC",
    "lint": "Lint",
    "test": "Unit tests",
    "security": "Security",
    "docker": "Docker",
    "quality": "Code quality",
    "sonar": "SonarCloud",
}
MARKS = {"pass": "✅", "fail": "❌", "na": "n/a", "missing": "⚠️"}


@dataclass
class Row:
    entry: Entry
    status: dict[str, str] = field(default_factory=dict)
    detail: dict[str, str] = field(default_factory=dict)
    commit: str = ""

    @property
    def applicable(self) -> list[str]:
        return [check for check in CHECKS if self.status.get(check) != "na"]

    @property
    def score(self) -> int:
        return sum(1 for check in self.applicable if self.status.get(check) == "pass")


def _read(folder: Path) -> dict[str, dict[str, str]]:
    found = {}
    for path in folder.glob("*.json") if folder.is_dir() else []:
        try:
            found[path.stem] = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
    return found


def _quality(entry: Entry, results: dict[str, dict[str, str]]) -> tuple[str, str]:
    if "quality" not in entry.checks:
        return "na", f"not checked for track {entry.track}"
    tools = entry.settings.items_of("QUALITY_TOOLS")
    wanted = [tool for tool in ("complexity", "duplication") if tool in tools]
    if "codeql" in tools:
        languages = list(languages_of(entry, stacks()))
        wanted += [f"codeql-{language}" for language in languages]
    parts = {name: results.get(name, {"status": "missing", "detail": "no result (job failed or cancelled)"})
             for name in wanted}
    statuses = {part["status"] for part in parts.values()}
    detail = "; ".join(f"{name}: {part['detail']}" for name, part in parts.items()) or "no quality tools set"
    for status in ("fail", "missing"):
        if status in statuses:
            return status, detail
    return "pass", detail


def row_of(entry: Entry, folder: Path) -> Row:
    results = _read(folder / entry.id)
    row = Row(entry=entry)
    for check in CHECKS:
        if check == "quality":
            row.status[check], row.detail[check] = _quality(entry, results)
            continue
        if check not in entry.checks:
            row.status[check], row.detail[check] = "na", f"not checked for track {entry.track}"
            continue
        if check == "sonar" and not sonar_on(entry):
            row.status[check], row.detail[check] = "na", "SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false)"
            continue
        result = results.get(check, {"status": "missing", "detail": "no result (job failed or cancelled)"})
        row.status[check], row.detail[check] = result["status"], result["detail"]
    row.commit = next((result.get("commit", "") for result in results.values() if result.get("commit")), "")
    return row


def _cell(row: Row, check: str) -> str:
    mark = MARKS.get(row.status[check], row.status[check])
    if check == "docker" and row.detail[check].startswith("not dockerized"):
        return "no Docker"
    if check == "test" and "coverage " in row.detail[check]:
        return f"{mark} {row.detail[check].split('coverage ')[1].split(' ')[0]}"
    return mark


def _projects(module: Module) -> str:
    return " · ".join(f"[{key}](projects/{key}/brief.md) {title}" for key, title in module.projects.items())


def markdown(module: Module, rows: list[Row], broken: list[Entry]) -> str:
    head = ["Person", "Project", "Track", "Stack", "Repo", *(TITLES[check] for check in CHECKS), "Score"]
    run = os.environ.get("RUN_URL", "")
    lines = [
        f"# {module.title}{f' · {module.week}' if module.week else ''} · scoreboard",
        "",
        "Projects: " + _projects(module),
        "",
        f"Built by the `check-all` workflow{f' ([this run]({run}))' if run else ''}. "
        "✅ pass · ❌ fail · ⚠️ no result · n/a not part of the track. Unit tests show line coverage.",
        "",
        "| " + " | ".join(head) + " |",
        "|" + "---|" * len(head),
    ]
    for row in rows:
        entry = row.entry
        stack = ", ".join(part["stack"] for part in entry.parts) or "-"
        repo = f"[{entry.repo}](https://github.com/{entry.repo})" + (f" `{row.commit}`" if row.commit else "")
        cells = [entry.name, entry.project_title, entry.track, stack, repo]
        cells += [_cell(row, check) for check in CHECKS] + [f"{row.score}/{len(row.applicable)}"]
        lines.append("| " + " | ".join(cells) + " |")
    lines += ["", "## Details", ""]
    for row in rows:
        lines.append(f"<details><summary>{row.entry.name}</summary>\n")
        lines += [f"- **{TITLES[check]}**: {row.detail[check]}" for check in CHECKS]
        lines.append("\n</details>\n")
    if broken:
        lines += ["## Entries with mistakes in submissions.yml", ""]
        lines += [f"- {entry.name or entry.id}: {'; '.join(entry.errors)}" for entry in broken]
    return "\n".join(lines) + "\n"


def write_csv(rows: list[Row], path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["module", "person", "project", "track", "repo", "commit", *CHECKS, "score", "applicable",
                         *(f"{check}_detail" for check in CHECKS)])
        for row in rows:
            entry = row.entry
            writer.writerow([entry.module.key, entry.name, entry.project, entry.track, entry.repo, row.commit,
                             *(row.status[check] for check in CHECKS), row.score, len(row.applicable),
                             *(row.detail[check] for check in CHECKS)])


def _summary(module: Module) -> tuple[int, str, int]:
    """Learners, average score and fully passing learners, from the module's last scoreboard.csv."""
    path = module.path / "scoreboard.csv"
    if not path.is_file():
        return 0, "-", 0
    with path.open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    scores = [(int(row["score"]), int(row["applicable"])) for row in rows if row.get("applicable", "0") != "0"]
    if not scores:
        return len(rows), "-", 0
    average = sum(score / applicable for score, applicable in scores) / len(scores)
    return len(rows), f"{100 * average:.0f}%", sum(1 for score, applicable in scores if score == applicable)


def index(modules: list[Module]) -> str:
    lines = [
        "# Submission scoreboards",
        "",
        "One scoreboard per module. Add a module with `python3 scripts/new_module.py <key> \"<Title>\"`.",
        "",
        "| Module | Week | Active | Learners | Average score | All checks pass | Scoreboard |",
        "|---|---|---|---|---|---|---|",
    ]
    for module in modules:
        learners, average, full = _summary(module)
        link = f"[open](modules/{module.key}/SCOREBOARD.md)"
        active = "yes" if module.active else "no"
        lines.append(f"| {module.title} | {module.week or '-'} | {active} | {learners} | {average} | {full} | {link} |")
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    results = Path(argv[1] if len(argv) > 1 else "results")
    root = Path(argv[2] if len(argv) > 2 else ".")
    module_key = os.environ.get("MODULE", "").strip()
    entries = read_entries(module=module_key, only=os.environ.get("ONLY", ""), active_only=True)
    modules = read_modules()
    for module in modules:
        mine = [entry for entry in entries if entry.module.key == module.key]
        if not mine:
            continue
        rows = sorted((row_of(entry, results) for entry in mine if not entry.errors),
                      key=lambda row: (row.entry.project, -row.score, row.entry.name.lower()))
        folder = root / "modules" / module.key
        folder.mkdir(parents=True, exist_ok=True)
        broken = [entry for entry in mine if entry.errors]
        (folder / "SCOREBOARD.md").write_text(markdown(module, rows, broken), encoding="utf-8")
        write_csv(rows, folder / "scoreboard.csv")
        print(f"{module.key}: {len(rows)} submission(s) on the scoreboard")
    (root / "SCOREBOARD.md").write_text(index(modules), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
