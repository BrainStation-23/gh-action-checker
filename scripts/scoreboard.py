#!/usr/bin/env python3
"""Builds, for each module in the run, modules/<key>/SCOREBOARD.md (one row per learner, a check overview and a
result per stack), scoreboard.csv and one detailed report per learner in reports/, plus the root SCOREBOARD.md
index. Fresh results come from the check jobs (results/<id>/<check>.json); learners the plan did not check again
keep their saved results (modules/<key>/results/<id>.json), which this script also writes.

Usage: python3 scoreboard.py <results-folder> <repo-root>
env: MODULE, ONLY (as for matrix.py), FRESH (JSON list of ids checked in this run), PLAN_STATE (JSON from matrix.py)
"""

from __future__ import annotations

import csv
import json
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import state
from report import LEGEND, TITLES, Results, learner_report, mark
from submissions import CHECKS, Entry, Module, languages_of, read_entries, read_modules, sonar_on, stacks

MISSING = {"status": "missing", "detail": "no result (job failed or cancelled)"}
WEIGHTS = {"pass": 1.0, "partial": 0.5}


@dataclass
class Row:
    entry: Entry
    results: Results = field(default_factory=dict)
    status: dict[str, str] = field(default_factory=dict)
    detail: dict[str, str] = field(default_factory=dict)
    commit: str = ""

    @property
    def applicable(self) -> list[str]:
        return [check for check in CHECKS if self.status.get(check) != "na"]

    @property
    def score(self) -> float:
        return sum(WEIGHTS.get(self.status.get(check, ""), 0.0) for check in self.applicable)

    @property
    def score_text(self) -> str:
        return f"{self.score:g}/{len(self.applicable)}"


def _read(folder: Path) -> Results:
    found = {}
    for path in folder.glob("*.json") if folder.is_dir() else []:
        try:
            found[path.stem] = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
    return found


def _rollup(statuses: list[str]) -> str:
    if "missing" in statuses:
        return "missing"
    if all(status == "pass" for status in statuses):
        return "pass"
    if any(status in {"pass", "partial"} for status in statuses):
        return "partial"
    return "fail"


def _quality(entry: Entry, results: Results) -> tuple[str, str]:
    if "quality" not in entry.checks:
        return "na", f"not checked for track {entry.track}"
    tools = entry.settings.items_of("QUALITY_TOOLS")
    wanted = [tool for tool in ("complexity", "duplication") if tool in tools]
    if "codeql" in tools:
        wanted += [f"codeql-{language}" for language in languages_of(entry, stacks())]
    parts = {name: results.get(name, MISSING) for name in wanted}
    if not parts:
        return "pass", "no quality tools set"
    detail = "; ".join(f"{name}: {part['detail']}" for name, part in parts.items())
    return _rollup([str(part["status"]) for part in parts.values()]), detail


def row_of(entry: Entry, results: Results) -> Row:
    row = Row(entry=entry, results=results)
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
        result = results.get(check, MISSING)
        row.status[check], row.detail[check] = str(result["status"]), str(result["detail"])
    row.commit = next((str(result.get("commit", "")) for result in results.values() if result.get("commit")), "")
    return row


def _cell(row: Row, check: str) -> str:
    status, detail = row.status[check], row.detail[check]
    if check == "docker" and detail.startswith("not dockerized"):
        return "no Docker"
    if check != "test" or "coverage " not in detail:
        return mark(status)
    parts = list(row.results.get("test", {}).get("items") or [])
    good = sum(1 for item in parts if item.get("status") == "pass")
    share = f" {good}/{len(parts)}" if len(parts) > 1 else ""
    return f"{mark(status)}{share} {detail.split('coverage ')[1].split(' ')[0]}"


def _projects(module: Module) -> str:
    return " · ".join(f"[{key}](projects/{key}/brief.md) {title}" for key, title in module.projects.items())


def _overview(rows: list[Row]) -> list[str]:
    states = ["pass", "partial", "fail", "missing", "na"]
    lines = ["## Checks overview", "", "| Check | " + " | ".join(mark(state) for state in states) + " |",
             "|---|" + "---|" * len(states)]
    for check in CHECKS:
        counts = [sum(1 for row in rows if row.status[check] == state) for state in states]
        lines.append(f"| {TITLES[check]} | " + " | ".join(str(count) for count in counts) + " |")
    return [*lines, ""]


def _stack_rows(rows: list[Row]) -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for row in rows:
        for part in row.entry.parts:
            data = found.setdefault(part["stack"], {"learners": set(), "items": [], "lint": []})
            data["learners"].add(row.entry.id)
            data["lint"].append(row.status["lint"])
        for item in row.results.get("test", {}).get("items") or []:
            for stack in str(item.get("stack", "")).split(", "):
                if stack in found:
                    found[stack]["items"].append(item)
    return found


def _by_stack(rows: list[Row]) -> list[str]:
    found = _stack_rows(rows)
    if not found:
        return []
    head = ["Stack", "Learners", "Test runs ✅", "🟡/❌", "Tests passed", "Tests failed", "Skipped", "Average coverage",
            "Lint ✅"]
    lines = ["## Results by stack", "", "| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for stack, data in sorted(found.items()):
        items = data["items"]
        good = sum(1 for item in items if item.get("status") == "pass")
        totals = [sum(int(item.get(key) or 0) for item in items) for key in ("passed", "failed", "skipped")]
        covered = [float(item["coverage"]) for item in items if item.get("coverage") is not None]
        average = f"{sum(covered) / len(covered):.1f}%" if covered else "-"
        lint = sum(1 for status in data["lint"] if status == "pass")
        lines.append(f"| {stack} | {len(data['learners'])} | {good} | {len(items) - good} | {totals[0]} | {totals[1]} "
                     f"| {totals[2]} | {average} | {lint}/{len(data['lint'])} |")
    return [*lines, ""]


def markdown(module: Module, rows: list[Row], broken: list[Entry]) -> str:
    head = ["Person", "Project", "Track", "Stack", "Repo", *(TITLES[check] for check in CHECKS), "Score"]
    run = os.environ.get("RUN_URL", "")
    lines = [
        f"# {module.title}{f' · {module.week}' if module.week else ''} · scoreboard",
        "",
        "Projects: " + _projects(module),
        "",
        (f"Built by the `check-all` workflow{f' ([this run]({run}))' if run else ''}. {LEGEND}. Unit tests show parts "
        "passed and line coverage. Score: ✅ = 1, 🟡 = ½. Click a name for the full report."),
        "",
        "| " + " | ".join(head) + " |",
        "|" + "---|" * len(head),
    ]
    for row in rows:
        entry = row.entry
        stack = ", ".join(part["stack"] for part in entry.parts) or "-"
        repo = f"[{entry.repo}](https://github.com/{entry.repo})" + (f" `{row.commit}`" if row.commit else "")
        cells = [f"[{entry.name}](reports/{entry.id}.md)", entry.project_title, entry.track, stack, repo]
        cells += [_cell(row, check) for check in CHECKS] + [row.score_text]
        lines.append("| " + " | ".join(cells) + " |")
    lines += ["", *_overview(rows), *_by_stack(rows)]
    if broken:
        lines += ["## Entries with mistakes in submissions.yml", ""]
        lines += [f"- {entry.name or entry.id}: {'; '.join(entry.errors)}" for entry in broken]
    return "\n".join(lines) + "\n"


def write_csv(rows: list[Row], path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["module", "person", "project", "track", "stacks", "repo", "commit", *CHECKS, "score",
                         "applicable", *(f"{check}_detail" for check in CHECKS)])
        for row in rows:
            entry = row.entry
            stacks_used = " ".join(f"{part['stack']}:{part['path']}" for part in entry.parts)
            writer.writerow([entry.module.key, entry.name, entry.project, entry.track, stacks_used, entry.repo,
                             row.commit, *(row.status[check] for check in CHECKS), f"{row.score:g}",
                             len(row.applicable), *(row.detail[check] for check in CHECKS)])


def _summary(module: Module) -> tuple[int, str, int]:
    """Learners, average score and fully passing learners, from the module's last scoreboard.csv."""
    path = module.path / "scoreboard.csv"
    if not path.is_file():
        return 0, "-", 0
    with path.open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    scores = [(float(row["score"]), int(row["applicable"])) for row in rows if row.get("applicable", "0") != "0"]
    if not scores:
        return len(rows), "-", 0
    average = sum(score / applicable for score, applicable in scores) / len(scores)
    return len(rows), f"{100 * average:.0f}%", sum(1 for score, applicable in scores if score == applicable)


def index(modules: list[Module]) -> str:
    lines = [
        "# Submission scoreboards",
        "",
        ("One scoreboard per module. Add a module from Actions → new-module, or with "
        "`python3 scripts/new_module.py <key> \"<Title>\"`."),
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


def _json_env(name: str, default: Any) -> Any:
    try:
        value = json.loads(os.environ.get(name) or "null")
    except ValueError:
        return default
    return default if value is None else value


def results_of(entry: Entry, folder: Path, fresh: set[str] | None) -> Results:
    """This run's results for a learner it checked; the saved ones for a learner it did not."""
    if fresh is None or entry.id in fresh:
        return _read(folder / entry.id)
    return dict(state.load(entry).get("checks") or {})


def build_module(module: Module, mine: list[Entry], folder: Path, root: Path, full: bool) -> None:
    fresh_list = _json_env("FRESH", None)
    fresh = set(fresh_list) if isinstance(fresh_list, list) else None
    planned: dict[str, dict[str, str]] = _json_env("PLAN_STATE", {})
    target = root / "modules" / module.key
    (target / "reports").mkdir(parents=True, exist_ok=True)
    valid = [entry for entry in mine if not entry.errors]
    rows = sorted((row_of(entry, results_of(entry, folder, fresh)) for entry in valid),
                  key=lambda row: (row.entry.project, -row.score, row.entry.name.lower()))
    for row in rows:
        text = learner_report(row.entry, row.status, row.detail, row.results, row.score_text, row.commit)
        (target / "reports" / f"{row.entry.id}.md").write_text(text, encoding="utf-8")
        checked_now = fresh is None or row.entry.id in fresh
        if checked_now and row.entry.id in planned and "missing" not in row.status.values():
            state.save(row.entry, planned[row.entry.id], row.results)
    if full:
        keep = {entry.id for entry in valid}
        state.prune(target / "reports", keep, ".md")
        state.prune(target / "results", keep, ".json")
    broken = [entry for entry in mine if entry.errors]
    (target / "SCOREBOARD.md").write_text(markdown(module, rows, broken), encoding="utf-8")
    write_csv(rows, target / "scoreboard.csv")
    print(f"{module.key}: {len(rows)} submission(s) on the scoreboard")


def main(argv: list[str]) -> int:
    results = Path(argv[1] if len(argv) > 1 else "results")
    root = Path(argv[2] if len(argv) > 2 else ".")
    module_key = os.environ.get("MODULE", "").strip()
    only = os.environ.get("ONLY", "").strip()
    entries = read_entries(module=module_key, only=only, active_only=True)
    for module in read_modules():
        mine = [entry for entry in entries if entry.module.key == module.key]
        if mine:
            build_module(module, mine, results, root, full=not only)
    (root / "SCOREBOARD.md").write_text(index(read_modules()), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
