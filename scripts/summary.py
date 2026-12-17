#!/usr/bin/env python3
"""Writes modules/<key>/SUMMARY.md, a one-page summary for the trainer, from the module's saved results
(modules/<key>/site.json, written with its scoreboard). Nothing in it is typed by hand: run it again after a new
check run and it follows the data.

Usage: python3 scripts/summary.py [module-key ...]   (default: every module that has a site.json)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
MODULES = ROOT / "modules"
MARK = {"pass": "✅", "partial": "🟡", "fail": "❌", "missing": "⚠️", "na": "n/a"}
WEAK = ("fail", "missing", "partial")


def _first_clause(detail: str, limit: int = 140) -> str:
    text = detail.split("; ")[0].strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _number(value: Any) -> str:
    return f"{round(float(value or 0), 1):g}"


def _titles(data: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {str(item["key"]): item for item in data["scoring"].get("items") or []}


def _project(data: dict[str, Any], key: str) -> str:
    return str(data.get("projects", {}).get(key, key)).split(" (about")[0]


def _overview(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    count = len(learners)
    passed = sum(1 for learner in learners if learner.get("passed"))
    average = (
        sum(float(learner.get("percent", 0)) for learner in learners) / count
        if count
        else 0.0
    )
    bands: dict[str, int] = {}
    for learner in learners:
        bands[str(learner.get("band", "-"))] = (
            bands.get(str(learner.get("band", "-")), 0) + 1
        )
    order = [str(band["title"]) for band in data["scoring"].get("bands") or []]
    spread = " · ".join(f"{title} {bands[title]}" for title in order if title in bands)
    best = max(
        learners, key=lambda learner: float(learner.get("percent", 0)), default=None
    )
    lines = [
        f"- Learners checked: **{count}**",
        f"- Passed every must-pass item: **{passed} of {count}**",
        f"- Average score: **{average:.1f}%**",
        f"- Bands: {spread or '-'}",
    ]
    if best:
        lines.append(
            f"- Highest score: {best['name']}, {best['percent']}% ({best['band']})"
        )
    return lines


def _ranking(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    lines = [
        "| # | Learner | Project | Score | Band | Result | Must-pass items missing |",
        "|---|---|---|---|---|---|---|",
    ]
    ranked = sorted(learners, key=lambda learner: -float(learner.get("percent", 0)))
    for place, learner in enumerate(ranked, 1):
        result = "✅ pass" if learner.get("passed") else "❌ not yet"
        needs = ", ".join(learner.get("needs") or []) or "-"
        lines.append(
            f"| {place} | {learner['name']} | {_project(data, str(learner.get('project', '')))} | "
            f"{_number(learner.get('earned'))}/{_number(learner.get('total'))} ({learner.get('percent')}%) | {learner.get('band')} | "
            f"{result} | {needs} |"
        )
    return lines


def _items(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    titles = _titles(data)
    categories = data["scoring"].get("categories") or {}
    rows = []
    for key, item in titles.items():
        marks = [
            mark
            for learner in learners
            for mark in learner.get("marks") or []
            if mark.get("key") == key
        ]
        counted = [mark for mark in marks if mark.get("status") != "na"]
        if not counted:
            continue
        share = sum(float(mark.get("share", 0)) for mark in counted) / len(counted)
        tally = {
            status: sum(1 for mark in counted if mark.get("status") == status)
            for status in MARK
        }
        category = str(
            categories.get(item.get("category"), {}).get(
                "title", item.get("category", "")
            )
        )
        rows.append((share, item["title"], category, tally))
    rows.sort(key=lambda row: row[0])
    lines = [
        "| Item | Category | Group average | ✅ | 🟡 | ❌ | ⚠️ |",
        "|---|---|---|---|---|---|---|",
    ]
    for share, title, category, tally in rows:
        lines.append(
            f"| {title} | {category} | {share * 100:.0f}% | {tally['pass']} | {tally['partial']} | {tally['fail']} | "
            f"{tally['missing']} |"
        )
    weakest = [row[1] for row in rows if row[2] == "Must pass"][:3]
    if weakest:
        lines += [
            "",
            f"**Teach next:** {', '.join(weakest)}: the must-pass items the group scored lowest on.",
        ]
    return lines


def _learner(data: dict[str, Any], learner: dict[str, Any]) -> list[str]:
    titles = _titles(data)
    marks = learner.get("marks") or []
    good = [
        str(titles.get(mark["key"], {}).get("title", mark["key"]))
        for mark in marks
        if mark.get("status") == "pass"
    ]
    lines = [
        f"### {learner['name']}",
        "",
        (
            f"{_project(data, str(learner.get('project', '')))} · "
            f"[{learner.get('repo')}](https://github.com/{learner.get('repo')}) `{learner.get('commit')}` · "
            f"**{learner.get('percent')}%**, {learner.get('band')} · "
            f"[full report](reports/{learner['id']}.md)"
        ),
        "",
        f"- Done well: {', '.join(good) or 'nothing passed in full yet'}",
    ]
    fixes = [mark for mark in marks if mark.get("status") in WEAK]
    fixes.sort(
        key=lambda mark: (
            WEAK.index(str(mark.get("status"))),
            -float(mark.get("marks", 0)),
        )
    )
    if fixes:
        lines.append("- To fix:")
        lines += [
            f"  - {MARK[str(mark['status'])]} {titles.get(mark['key'], {}).get('title', mark['key'])} "
            f"({_number(mark.get('earned'))}/{_number(mark.get('marks'))}): {_first_clause(str(mark.get('detail', '')))}"
            for mark in fixes
        ]
    return [*lines, ""]


def summary(data: dict[str, Any]) -> str:
    learners = list(data.get("learners") or [])
    head = [
        "<!-- Written by scripts/summary.py from site.json: run it again, do not edit. -->",
        f"# {data.get('title')} · {data.get('week')} · summary for the trainer",
        "",
        (
            f"From the check run of {str(data.get('updated', ''))[:10]} ([run]({data.get('run')})). "
            "Scores and bands as on the [scoreboard](SCOREBOARD.md)."
        ),
        "",
        "## At a glance",
        "",
    ]
    if not learners:
        return "\n".join([*head, "No learner has been checked yet.", ""])
    body = [
        *_overview(data, learners),
        "",
        "## Ranking",
        "",
        *_ranking(data, learners),
        "",
        "## Where the group is weak",
        "",
        *_items(data, learners),
        "",
        "## Each learner",
        "",
    ]
    ranked = sorted(learners, key=lambda learner: -float(learner.get("percent", 0)))
    for learner in ranked:
        body += _learner(data, learner)
    return "\n".join([*head, *body]).rstrip() + "\n"


def main(keys: list[str]) -> int:
    folders = (
        [MODULES / key for key in keys]
        if keys
        else sorted(path.parent for path in MODULES.glob("*/site.json"))
    )
    for folder in folders:
        source = folder / "site.json"
        if not source.exists():
            print(f"{folder.name}: no site.json yet, skipped", file=sys.stderr)
            continue
        target = folder / "SUMMARY.md"
        target.write_text(
            summary(json.loads(source.read_text(encoding="utf-8"))), encoding="utf-8"
        )
        print(f"wrote {target.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
