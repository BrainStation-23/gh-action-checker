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

import scoring
import site_data
import state
from report import LEGEND, Results, learner_report, mark
from scoring import Mark, Summary, number
from submissions import (
    CHECKS,
    Entry,
    Module,
    languages_of,
    read_entries,
    read_modules,
    sonar_on,
    stacks,
)

MISSING = {"status": "missing", "detail": "no result (job failed or cancelled)"}


@dataclass
class Row:
    entry: Entry
    results: Results = field(default_factory=dict)
    status: dict[str, str] = field(default_factory=dict)
    detail: dict[str, str] = field(default_factory=dict)
    commit: str = ""
    quality_parts: dict[str, dict[str, Any]] = field(default_factory=dict)
    marks: list[Mark] = field(default_factory=list)
    summary: Summary = field(default_factory=lambda: Summary(0, 0, 0, "", False, [], []))

    @property
    def passed(self) -> bool:
        return self.summary.passed

    @property
    def result_text(self) -> str:
        return "✅ passed" if self.passed else f"❌ {self.summary.result_text}"

    def checks(self) -> dict[str, dict[str, Any]]:
        """Each check's status, detail and parts, as scoring.marks_of reads them."""
        found = {}
        for check in CHECKS:
            items = list(self.results.get(check, {}).get("items") or [])
            if check == "quality":
                items = [{"name": name, "status": part.get("status"), "detail": part.get("detail")}
                         for name, part in self.quality_parts.items()]
            found[check] = {"status": self.status[check], "detail": self.detail[check], "items": items}
        return found


def _read(folder: Path) -> Results:
    found = {}
    for path in folder.glob("*.json") if folder.is_dir() else []:
        try:
            found[path.stem] = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
    return found


def _rollup(statuses: list[str]) -> str:
    # One part with no result does not wipe out the parts that ran; it scores 0 within the item instead.
    if all(status == "missing" for status in statuses):
        return "missing"
    if all(status == "pass" for status in statuses):
        return "pass"
    if any(status in {"pass", "partial"} for status in statuses):
        return "partial"
    return "fail"


def quality_parts(entry: Entry, results: Results, missing: dict[str, str]) -> dict[str, dict[str, Any]]:
    tools = entry.settings.items_of("QUALITY_TOOLS")
    wanted = [tool for tool in ("complexity", "duplication") if tool in tools]
    if "codeql" in tools:
        wanted += [f"codeql-{language}" for language in languages_of(entry, stacks())]
    return {name: results.get(name, missing) for name in wanted}


def _quality(entry: Entry, parts: dict[str, dict[str, Any]]) -> tuple[str, str]:
    if "quality" not in entry.checks:
        return "na", f"not checked for track {entry.track}"
    if not parts:
        return "pass", "no quality tools set"
    detail = "; ".join(f"{name}: {part['detail']}" for name, part in parts.items())
    return _rollup([str(part["status"]) for part in parts.values()]), detail


def row_of(entry: Entry, results: Results, rules: dict[str, Any], held: str = "") -> Row:
    missing = {**MISSING, "detail": held} if held else MISSING
    row = Row(entry=entry, results=results, quality_parts=quality_parts(entry, results, missing))
    for check in CHECKS:
        if check == "quality":
            row.status[check], row.detail[check] = _quality(entry, row.quality_parts)
            continue
        if check not in entry.checks:
            row.status[check], row.detail[check] = "na", f"not checked for track {entry.track}"
            continue
        if check == "sonar" and not sonar_on(entry):
            row.status[check], row.detail[check] = "na", "SonarCloud off (no SONAR_TOKEN secret or SONAR_ENABLED=false)"
            continue
        result = results.get(check, missing)
        row.status[check], row.detail[check] = str(result["status"]), str(result["detail"])
    row.commit = next((str(result.get("commit", "")) for result in results.values() if result.get("commit")), "")
    row.marks = scoring.marks_of(row.checks(), rules)
    row.summary = scoring.summarize(row.marks, rules)
    return row


def _cell(item: Mark) -> str:
    if not item.counted:
        return "n/a"
    if item.status == "pass":
        return f"{mark('pass')} {number(item.marks)}"
    return f"{mark(item.status)} {number(item.earned)}/{number(item.marks)}"


def _projects(module: Module) -> str:
    return " · ".join(f"[{key}](projects/{key}/brief.md) {title}" for key, title in module.projects.items())


def _overview(rows: list[Row], rules: dict[str, Any]) -> list[str]:
    states = ["pass", "partial", "fail", "missing", "na"]
    passed = sum(1 for row in rows if row.passed)
    average = sum(row.summary.percent for row in rows) / len(rows) if rows else 0
    categories = rules.get("categories") or {}
    lead = (f"Passed: **{passed} of {len(rows)}** · average **{average:.1f}%** of the marks. "
            f"To pass: {scoring.pass_text(rules)}.")
    lines = ["## Checks overview", "", lead, "",
             "| Item | Category | Marks | " + " | ".join(mark(state) for state in states) + " | Average earned |",
             "|---|---|---|" + "---|" * len(states) + "---|"]
    for index, item in enumerate(rules.get("items") or []):
        marks = [row.marks[index] for row in rows]
        counts = [sum(1 for found in marks if found.status == state) for state in states]
        counted = [found for found in marks if found.counted]
        earned = sum(found.earned for found in counted) / len(counted) if counted else 0
        category = str(categories.get(item.get("category"), {}).get("title", item.get("category")))
        lines.append(f"| {item.get('title')} | {category} | {number(float(item.get('marks') or 0))} | "
                     + " | ".join(str(count) for count in counts) + f" | {earned:.1f} |")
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
        good, bad = (sum(1 for item in items if item.get("status") in states) for states in (("pass",), ("partial", "fail")))
        totals = [sum(int(item.get(key) or 0) for item in items) for key in ("passed", "failed", "skipped")]
        covered = [float(item["coverage"]) for item in items if item.get("coverage") is not None]
        average = f"{sum(covered) / len(covered):.1f}%" if covered else "-"
        lint = sum(1 for status in data["lint"] if status == "pass")
        lines.append(f"| {stack} | {len(data['learners'])} | {good} | {bad} | {totals[0]} | {totals[1]} "
                     f"| {totals[2]} | {average} | {lint}/{len(data['lint'])} |")
    return [*lines, ""]


def _rules_line(rules: dict[str, Any]) -> str:
    categories = rules.get("categories") or {}
    parts = []
    for key, category in categories.items():
        names = [str(item.get("title")) for item in rules.get("items") or [] if item.get("category") == key]
        if names:
            parts.append(f"**{category.get('title', key)}** ({category.get('note', '')}): {', '.join(names)}")
    return " · ".join(parts)


def markdown(module: Module, rows: list[Row], broken: list[Entry], rules: dict[str, Any]) -> str:
    items = rules.get("items") or []
    head = ["Person", "Project", "Level", "Stack", "Repo", "Result", *(str(item.get("short")) for item in items),
            "Marks", "%", "Band"]
    run = os.environ.get("RUN_URL", "")
    lines = [
        f"# {module.title}{f' · {module.week}' if module.week else ''} · scoreboard",
        "",
        "Projects: " + _projects(module),
        "",
        (f"Built by the `check-all` workflow{f' ([this run]({run}))' if run else ''}. {LEGEND}. Each item shows the "
        f"marks earned; a partial result earns {_partial_text(rules)}. Click a name for the full report."),
        "",
        _rules_line(rules),
        "",
        "| " + " | ".join(head) + " |",
        "|" + "---|" * len(head),
    ]
    for row in rows:
        entry = row.entry
        stack = ", ".join(part["stack"] for part in entry.parts) or "-"
        repo = f"[{entry.repo}](https://github.com/{entry.repo})" + (f" `{row.commit}`" if row.commit else "")
        cells = [f"[{entry.name}](reports/{entry.id}.md)", entry.project_title, entry.module.level_of(entry.project) or "-",
                 stack, repo, row.result_text]
        cells += [_cell(item) for item in row.marks]
        cells += [f"{number(row.summary.earned)}/{number(row.summary.total)}", f"{number(row.summary.percent)}%",
                  row.summary.band]
        lines.append("| " + " | ".join(cells) + " |")
    lines += ["", *_overview(rows, rules), *_by_stack(rows)]
    if broken:
        lines += ["## Entries with mistakes in submissions.yml", ""]
        lines += [f"- {entry.name or entry.id}: {'; '.join(entry.errors)}" for entry in broken]
    return "\n".join(lines) + "\n"


def _partial_text(rules: dict[str, Any]) -> str:
    return {"half": "half its marks", "none": "nothing"}.get(str(rules.get("partial")), "the share of its parts that passed")


def write_csv(rows: list[Row], path: Path, rules: dict[str, Any]) -> None:
    keys = [str(item["key"]) for item in rules.get("items") or []]
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["module", "person", "project", "level", "track", "stacks", "repo", "commit", "result", "needs",
                         "should", *keys, *(f"{key}_marks" for key in keys), "earned", "total", "percent", "band",
                         *(f"check_{check}" for check in CHECKS), *(f"{check}_detail" for check in CHECKS)])
        for row in rows:
            entry = row.entry
            stacks_used = " ".join(f"{part['stack']}:{part['path']}" for part in entry.parts)
            summary = row.summary
            writer.writerow([entry.module.key, entry.name, entry.project, entry.module.level_of(entry.project),
                             entry.track, stacks_used, entry.repo, row.commit, "pass" if summary.passed else "fail",
                             ", ".join(summary.needs), ", ".join(summary.should), *(item.status for item in row.marks),
                             *(number(item.earned) if item.counted else "" for item in row.marks),
                             number(summary.earned), number(summary.total), number(summary.percent), summary.band,
                             *(row.status[check] for check in CHECKS), *(row.detail[check] for check in CHECKS)])


def _summary(module: Module) -> tuple[int, str, int]:
    """Learners, average score and learners who passed, from the module's last scoreboard.csv."""
    path = module.path / "scoreboard.csv"
    if not path.is_file():
        return 0, "-", 0
    with path.open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    scores = [float(row["percent"]) for row in rows if row.get("total") not in {None, "", "0"}]
    if not scores:
        return len(rows), "-", 0
    return len(rows), f"{sum(scores) / len(scores):.0f}%", sum(1 for row in rows if row.get("result") == "pass")


def index(modules: list[Module]) -> str:
    lines = [
        "# Submission scoreboards",
        "",
        ("One scoreboard per module. Add a module from Actions → new-module, or with "
        "`python3 scripts/new_module.py <key> \"<Title>\"`."),
        "",
        "| Module | Week | Active | Learners | Average marks | Passed | Scoreboard |",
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


GROUP_OF = {"complexity": "quality", "duplication": "quality", "codeql": "quality"}


def _group(key: str) -> str:
    name = key.split("-", 1)[0] if key.startswith("codeql-") else key
    return GROUP_OF.get(name, name)


def results_of(entry: Entry, folder: Path, fresh: set[str] | None, only: list[str] | None = None) -> Results:
    """This run's results for a learner it checked; the saved ones for a learner it did not. A targeted run
    (recheck:) checked only some groups: the saved results of the other groups stay."""
    saved = dict(state.load(entry).get("checks") or {})
    if fresh is not None and entry.id not in fresh:
        return saved
    found = _read(folder / entry.id)
    if not found and entry.lock:
        return saved  # The commit could not be read: that never costs a locked learner the earlier result.
    if not only:
        return found
    kept = {key: value for key, value in saved.items() if _group(key) not in only}
    return {**kept, **{key: value for key, value in found.items() if _group(key) in only}}


def filled(entry: Entry, plan: dict[str, Any], results: Results) -> Results:
    """The results with the gaps of this run closed by what was found earlier, so neither the page nor the saved file loses it."""
    if not plan:
        return results
    only = plan.get("checks")
    own = [one for key, one in results.items() if not only or _group(key) in only]
    return state.with_earlier(entry, plan, results, {str(one["commit"]) for one in own if one.get("commit")})


def is_whole(row: Row) -> bool:
    """Every check that was asked for ended, and every part of it."""
    parts = [*(row.quality_parts.values() if "quality" in row.entry.checks else ()), *row.results.values()]
    return "missing" not in row.status.values() and all(state.is_whole(part) for part in parts)


def build_module(module: Module, mine: list[Entry], folder: Path, root: Path, full: bool) -> None:
    fresh_list = _json_env("FRESH", None)
    fresh = set(fresh_list) if isinstance(fresh_list, list) else None
    if not module.active:
        fresh = set()  # Switched off means never checked: the saved results only get the marks of the present rules.
    planned: dict[str, dict[str, Any]] = _json_env("PLAN_STATE", {})
    target = root / "modules" / module.key
    (target / "reports").mkdir(parents=True, exist_ok=True)
    valid = [entry for entry in mine if not entry.errors]
    rules = scoring.rules(module.scoring)
    made = {entry.id: results_of(entry, folder, fresh, planned.get(entry.id, {}).get("checks")) for entry in valid}
    rows = sorted((row_of(entry, filled(entry, planned.get(entry.id, {}), made[entry.id]), rules,
                          planned.get(entry.id, {}).get("held", "")) for entry in valid),
                  key=lambda row: (row.entry.project, not row.passed, -row.summary.percent, row.entry.name.lower()))
    for row in rows:
        text = learner_report(row.entry, row.status, row.detail, row.results, row.commit, row.marks, row.summary, rules)
        (target / "reports" / f"{row.entry.id}.md").write_text(text, encoding="utf-8")
        plan = planned.get(row.entry.id, {})
        checked_now = fresh is None or row.entry.id in fresh
        # Not checked now, but the lock has passed: saved once more to say that the saved commit is final.
        ready = (folder / row.entry.id).is_dir() if checked_now else bool(plan.get("lock"))
        whole = is_whole(row_of(row.entry, made[row.entry.id], rules))
        if plan and ready and (whole or checked_now):
            # Without a fingerprint the learner gets a full check in the next run.
            state.save(row.entry, plan if whole else {**plan, "fingerprint": ""}, row.results)
        elif plan.get("checks") and checked_now:
            state.end_recheck(row.entry, plan)
    if full:
        # An entry with a mistake keeps its files, so a typo never costs a saved result.
        keep = {entry.id for entry in mine}
        state.prune(target / "reports", keep, ".md")
        state.prune(target / "results", keep, ".json")
    broken = [entry for entry in mine if entry.errors]
    (target / "SCOREBOARD.md").write_text(markdown(module, rows, broken, rules), encoding="utf-8")
    write_csv(rows, target / "scoreboard.csv", rules)
    site_data.write_module(module, rows, target, rules)
    print(f"{module.key}: {len(rows)} submission(s) on the scoreboard")


def main(argv: list[str]) -> int:
    results = Path(argv[1] if len(argv) > 1 else "results")
    root = Path(argv[2] if len(argv) > 2 else ".")
    module_key = os.environ.get("MODULE", "").strip()
    only = os.environ.get("ONLY", "").strip()
    entries = read_entries(module=module_key, only=only, active_only=False)
    for module in read_modules():
        mine = [entry for entry in entries if entry.module.key == module.key]
        if mine:
            build_module(module, mine, results, root, full=not only)
    (root / "SCOREBOARD.md").write_text(index(read_modules()), encoding="utf-8")
    site_data.write_site(read_modules(), root)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
