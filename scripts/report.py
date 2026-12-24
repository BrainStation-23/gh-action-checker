"""One detailed report per learner (modules/<module>/reports/<id>.md): the marks of every item by category (from
config/scoring.yml), every check with its reason, unit tests by stack and folder (passed, failed, skipped, coverage,
time), lint by linter, security by tool, every AI-DLC and document check, and code quality by tool and language.
"""

from __future__ import annotations

from typing import Any

from scoring import Mark, Summary, number, pass_text
from submissions import Entry

MARKS = {"pass": "✅", "partial": "🟡", "fail": "❌", "na": "n/a", "missing": "⚠️", "warn": "ℹ️"}
TITLES = {
    "aidlc": "AI-DLC, BMAD and docs",
    "lint": "Lint",
    "architecture": "Architecture and implementation",
    "test": "Unit tests",
    "security": "Security",
    "docker": "Docker",
    "quality": "Code quality",
    "sonar": "SonarCloud",
}
LEGEND = "✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not run (earns 0)"
Results = dict[str, dict[str, Any]]


def mark(status: str) -> str:
    return MARKS.get(status, status)


def _cell(value: Any) -> str:
    if value is None or value == "":
        return "-"
    return str(value).replace("|", "\\|").replace("\n", " ")


def _table(head: list[str], rows: list[list[Any]]) -> list[str]:
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    lines += ["| " + " | ".join(_cell(value) for value in row) + " |" for row in rows]
    return [*lines, ""]


def _items(results: Results, check: str) -> list[dict[str, Any]]:
    return list(results.get(check, {}).get("items") or [])


def _tests(results: Results) -> list[str]:
    items = _items(results, "test")
    if not items:
        return []
    rows = [[item.get("name"), item.get("stack"), mark(item.get("status", "")), item.get("passed"), item.get("failed"),
             item.get("skipped"), f"{item['coverage']}%" if item.get("coverage") is not None else None,
             f"{item.get('seconds', 0)}s", item.get("detail") if item.get("status") != "pass" else ""]
            for item in items]
    commands = [f"- `{item.get('path', '.')}`: `{item['command']}`" for item in items if item.get("command")]
    head = ["Part", "Stack", "Result", "Passed", "Failed", "Skipped", "Coverage", "Time", "Why"]
    return ["## Unit tests by stack", "", *_table(head, rows), *(["Commands run:", "", *commands, ""] if commands else [])]


def _by_tool(results: Results, check: str, title: str, extra: str = "") -> list[str]:
    items = _items(results, check)
    if not items:
        return []
    ordered = sorted(items, key=lambda item: item.get("status") == "pass")
    rows = [[item.get("name"), mark(item.get("status", "")), item.get("detail")] for item in ordered]
    return [f"## {title}", "", *([extra, ""] if extra else []), *_table(["Item", "Result", "Detail"], rows)]


def _quality(results: Results) -> list[str]:
    names = sorted(name for name in results if name in {"complexity", "duplication"} or name.startswith("codeql-"))
    if not names:
        return []
    rows = [[name, mark(results[name].get("status", "")), results[name].get("detail")] for name in names]
    lines = ["## Code quality", "", *_table(["Tool", "Result", "Detail"], rows)]
    complex_functions = _items(results, "complexity")
    if complex_functions:
        rows = [[item.get("name"), item.get("detail")] for item in complex_functions]
        lines += ["Functions above the complexity limit:", "", *_table(["Where", "Measure"], rows)]
    for name in (name for name in names if name.startswith("codeql-") and _items(results, name)):
        rows = [[item["level"], item["name"], item["count"], ", ".join(f"`{place}`" for place in item["places"])]
                for item in _items(results, name)]
        lines += [f"What {name} found, rule by rule:", "", *_table(["Level", "Rule", "Found", "First places"], rows)]
    return lines


def _marks(marks: list[Mark], summary: Summary, rules: dict[str, Any]) -> list[str]:
    categories = rules.get("categories") or {}
    lines = ["## Marks", ""]
    lines.append(f"Passed. It takes {pass_text(rules)}." if summary.passed
                 else f"Not passed yet: {summary.result_text}.")
    if summary.should:
        lines.append(f"Fix next (should pass): {', '.join(summary.should)}.")
    lines.append("")
    rows = [[item.title, str(categories.get(item.category, {}).get("title", item.category)), mark(item.status),
             number(item.earned) if item.counted else "-", number(item.marks) if item.counted else "-",
             f"{100 * item.share:.0f}%" if item.counted else "-", item.detail] for item in marks]
    rows.append(["**Total**", "", "", f"**{number(summary.earned)}**", f"**{number(summary.total)}**",
                 f"**{number(summary.percent)}%**", summary.band])
    return [*lines, *_table(["Item", "Category", "Result", "Earned", "Of", "Share", "Detail"], rows)]


def learner_report(entry: Entry, status: dict[str, str], detail: dict[str, str], results: Results, commit: str,
                   marks: list[Mark], summary: Summary, rules: dict[str, Any]) -> str:
    stacks = ", ".join(f"{part['stack']} ({part['path']})" for part in entry.parts) or "-"
    head = ["Repo", "Commit", "Project", "Level", "Track", "Stacks", "Result", "Marks"]
    result = "✅ passed" if summary.passed else "❌ not passed"
    score = f"{number(summary.earned)}/{number(summary.total)} ({number(summary.percent)}%, {summary.band})"
    repo = f"[{entry.repo}](https://github.com/{entry.repo})"
    lines = [
        f"# {entry.name} · {entry.module.title}",
        "",
        "[Back to the scoreboard](../SCOREBOARD.md) · " + LEGEND + " · ℹ️ worth a look, costs nothing",
        "",
        *_table(head, [[repo, f"`{commit}`" if commit else None, entry.project_title,
                        entry.module.level_of(entry.project) or None, entry.track, stacks, result, score]]),
        *_marks(marks, summary, rules),
        "## All checks",
        "",
        *_table(["Check", "Result", "Detail"], [[TITLES[check], mark(status[check]), detail[check]]
                                                for check in TITLES]),
    ]
    lines += _tests(results)
    lines += _by_tool(results, "lint", "Lint by linter", "Full MegaLinter output: the `lint-report` artifact of the run.")
    lines += _by_tool(results, "security", "Security by tool")
    lines += _by_tool(results, "aidlc", "AI-DLC, BMAD and docs, item by item")
    lines += _by_tool(results, "architecture", "Architecture and implementation, item by item")
    lines += _quality(results)
    for check in ("docker", "sonar"):
        if check in results:
            lines += [f"## {TITLES[check]}", "", f"{mark(status[check])} {detail[check]}", ""]
    return "\n".join(lines).rstrip() + "\n"
