"""One detailed report per learner (modules/<module>/reports/<id>.md): every check with its reason, unit tests by
stack and folder (passed, failed, skipped, coverage, time), lint by linter, security by tool, every AI-DLC and
document check, and code quality by tool and language.
"""

from __future__ import annotations

from typing import Any

from submissions import Entry

MARKS = {"pass": "✅", "partial": "🟡", "fail": "❌", "na": "n/a", "missing": "⚠️", "warn": "⚠️"}
TITLES = {
    "aidlc": "AI-DLC, BMAD and docs",
    "lint": "Lint",
    "test": "Unit tests",
    "security": "Security",
    "docker": "Docker",
    "quality": "Code quality",
    "sonar": "SonarCloud",
}
LEGEND = "✅ pass · 🟡 partial (some parts passed) · ❌ fail · ⚠️ no result · n/a not part of the track"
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
    return lines


def learner_report(entry: Entry, status: dict[str, str], detail: dict[str, str], results: Results,
                   score: str, commit: str) -> str:
    stacks = ", ".join(f"{part['stack']} ({part['path']})" for part in entry.parts) or "-"
    head = ["Repo", "Commit", "Project", "Track", "Stacks", "Score"]
    repo = f"[{entry.repo}](https://github.com/{entry.repo})"
    lines = [
        f"# {entry.name} · {entry.module.title}",
        "",
        "[Back to the scoreboard](../SCOREBOARD.md) · " + LEGEND,
        "",
        *_table(head, [[repo, f"`{commit}`" if commit else None, entry.project_title, entry.track, stacks, score]]),
        "## Summary",
        "",
        *_table(["Check", "Result", "Detail"], [[TITLES[check], mark(status[check]), detail[check]]
                                                 for check in TITLES]),
    ]
    lines += _tests(results)
    lines += _by_tool(results, "lint", "Lint by linter", "Full MegaLinter output: the `lint-report` artifact of the run.")
    lines += _by_tool(results, "security", "Security by tool")
    lines += _by_tool(results, "aidlc", "AI-DLC, BMAD and docs, item by item")
    lines += _quality(results)
    for check in ("docker", "sonar"):
        if check in results:
            lines += [f"## {TITLES[check]}", "", f"{mark(status[check])} {detail[check]}", ""]
    return "\n".join(lines).rstrip() + "\n"
