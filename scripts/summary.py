#!/usr/bin/env python3
"""Writes trainer-reports/<key>/REPORT.md, a report for the trainer, from the module's saved results
(modules/<key>/site.json, written with its scoreboard). Nothing in it is typed by hand: run it again after a new
check run and it follows the data.

Usage: python3 scripts/summary.py [module-key ...]   (default: every module that has a site.json)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import scoring as marking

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


def _stopped(learner: dict[str, Any]) -> list[dict[str, Any]]:
    """Items with no result: the job that checks them stopped (timed out, cancelled or crashed), so they say
    nothing about the learner's work and need a re-run."""
    return [
        mark for mark in learner.get("marks") or [] if mark.get("status") == "missing"
    ]


def _checked_percent(learner: dict[str, Any]) -> float | None:
    """The score on the items that were checked, leaving out the ones a stopped job never reached."""
    lost = sum(float(mark.get("marks", 0)) for mark in _stopped(learner))
    total = float(learner.get("total") or 0) - lost
    return None if total <= 0 else float(learner.get("earned") or 0) / total * 100


def _rules(data: dict[str, Any]) -> list[str]:
    scoring = data["scoring"]
    categories = scoring.get("categories") or {}
    lines = ["| Item | Category | Marks |", "|---|---|---|"]
    lines += [
        f"| {item['title']} | {categories.get(item['category'], {}).get('title', item['category'])} | {_number(item['marks'])} |"
        for item in scoring.get("items") or []
    ]
    bands = " · ".join(
        f"{band['title']} {band['min']}%+" for band in scoring.get("bands") or []
    )
    notes = [
        f"- **{value['title']}:** {value.get('note', '')}"
        for key, value in categories.items()
        if key in {item["category"] for item in scoring.get("items") or []}
    ]
    return [
        *lines,
        "",
        f"- **To pass:** {marking.pass_text(scoring)}.",
        *notes,
        "- A passed item earns all its marks, a partial one the share that passed, a failed one none.",
        "- The total is always 100, each item worth its listed marks. An item that does not apply to the project (n/a) earns 0 and never fails anyone.",
        f"- Bands by percent of the marks: {bands}.",
        (
            "- ⚠️ means the job that checks that item stopped before it gave a result (time limit, cancelled run). "
            "It counts 0 on the scoreboard, but it is not a judgement of the work: the learner needs a re-run."
        ),
    ]


def _mark(learner: dict[str, Any], key: str) -> dict[str, Any]:
    return next(
        (mark for mark in learner.get("marks") or [] if mark.get("key") == key),
        {"status": "na"},
    )


def _breakdown(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    items = [
        item
        for item in data["scoring"].get("items") or []
        if any(
            _mark(learner, item["key"]).get("status") != "na" for learner in learners
        )
    ]
    head = " | ".join(
        f"{item.get('short') or item['title']} ({_number(item['marks'])})"
        for item in items
    )
    lines = [f"| Learner | {head} | Total |", "|---|" + "---|" * (len(items) + 1)]
    for learner in sorted(learners, key=lambda one: -float(one.get("percent", 0))):
        cells = []
        for item in items:
            mark = _mark(learner, item["key"])
            status = str(mark.get("status", "na"))
            cells.append(
                "n/a"
                if status == "na"
                else f"{MARK[status]} {_number(mark.get('earned'))}"
            )
        lines.append(
            f"| {learner['name']} | {' | '.join(cells)} | **{_number(learner.get('earned'))}/{_number(learner.get('total'))}** |"
        )
    return lines


def _projects(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    lines = ["| Project | Learner | Stack | Repo |", "|---|---|---|---|"]
    order = list((data.get("projects") or {}).keys())
    ranked = sorted(
        learners,
        key=lambda one: (
            order.index(one.get("project")) if one.get("project") in order else 99,
            one["name"],
        ),
    )
    for learner in ranked:
        key = str(learner.get("project", ""))
        number = key.rsplit("-", 1)[-1]
        stacks = (
            ", ".join(
                f"{part.get('stack')} ({part.get('path')})"
                for part in learner.get("stacks") or []
            )
            or "-"
        )
        lines.append(
            f"| Project {number}: {_project(data, key)} | {learner['name']} | {stacks} | "
            f"[{learner.get('repo')}](https://github.com/{learner.get('repo')}) |"
        )
    return lines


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
        f"- Passed: **{passed} of {count}** (to pass: {marking.pass_text(data['scoring'])})",
        f"- Average score: **{average:.1f}%**",
        f"- Bands: {spread or '-'}",
    ]
    stopped = [learner for learner in learners if _stopped(learner)]
    if stopped:
        names = ", ".join(
            f"{learner['name']} ({len(_stopped(learner))} item(s))"
            for learner in stopped
        )
        lines.append(
            f"- ⚠️ Not fully checked, the run stopped before some items: {names}. Re-run them before judging."
        )
    if best:
        lines.append(
            f"- Highest score: {best['name']}, {best['percent']}% ({best['band']})"
        )
    return lines


def _ranking(data: dict[str, Any], learners: list[dict[str, Any]]) -> list[str]:
    lines = [
        "| # | Learner | Project | Score | Band | On what was checked | Result | Still needed |",
        "|---|---|---|---|---|---|---|---|",
    ]
    ranked = sorted(learners, key=lambda learner: -float(learner.get("percent", 0)))
    for place, learner in enumerate(ranked, 1):
        result = "✅ pass" if learner.get("passed") else "❌ not yet"
        checked = _checked_percent(learner)
        stopped = len(_stopped(learner))
        fair = "-" if checked is None else f"{checked:.1f}%"
        fair = f"{fair} (⚠️ {stopped} not checked)" if stopped else fair
        needs = ", ".join(learner.get("needs") or []) or "-"
        lines.append(
            f"| {place} | {learner['name']} | {_project(data, str(learner.get('project', '')))} | "
            f"{_number(learner.get('earned'))}/{_number(learner.get('total'))} ({learner.get('percent')}%) | {learner.get('band')} | "
            f"{fair} | {result} | {needs} |"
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
        counted = [
            mark for mark in marks if mark.get("status") not in ("na", "missing")
        ]
        stopped = sum(1 for mark in marks if mark.get("status") == "missing")
        if not counted:
            continue
        share = sum(float(mark.get("share", 0)) for mark in counted) / len(counted)
        tally = {
            status: sum(1 for mark in counted if mark.get("status") == status)
            for status in MARK
        }
        tally["missing"] = stopped
        category = str(
            categories.get(item.get("category"), {}).get(
                "title", item.get("category", "")
            )
        )
        rows.append((share, item["title"], category, tally))
    rows.sort(key=lambda row: row[0])
    lines = [
        "| Item | Category | Group average (checked only) | ✅ | 🟡 | ❌ | ⚠️ not checked |",
        "|---|---|---|---|---|---|---|",
    ]
    for share, title, category, tally in rows:
        lines.append(
            f"| {title} | {category} | {share * 100:.0f}% | {tally['pass']} | {tally['partial']} | {tally['fail']} | "
            f"{tally['missing']} |"
        )
    weakest = [row[1] for row in rows if row[0] < 1][:3]
    if weakest:
        lines += [
            "",
            f"**Teach next:** {', '.join(weakest)}: the items the group scored lowest on.",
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
            f"[{learner.get('repo')}](https://github.com/{learner.get('repo')})"
            + (f" `{learner['branch']}`" if learner.get("branch") else "")
            + f" `{learner.get('commit')}` · "
            f"**{learner.get('percent')}%**, {learner.get('band')} · "
            f"[full report](learners/{learner['id']}.md)"
        ),
        "",
        f"- Done well: {', '.join(good) or 'nothing passed in full yet'}",
    ]
    stopped = _stopped(learner)
    if stopped:
        names = ", ".join(
            str(titles.get(mark["key"], {}).get("title", mark["key"]))
            for mark in stopped
        )
        checked = _checked_percent(learner)
        lines.append(
            f"- ⚠️ Not checked, the run stopped first: {names}. "
            f"On the items that were checked: {'-' if checked is None else f'{checked:.1f}%'}. Re-run before judging."
        )
    fixes = [mark for mark in marks if mark.get("status") in ("fail", "partial")]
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
        f"# {data.get('title')} · {data.get('week')} · report for the trainer",
        "",
        (
            f"From the check run of {str(data.get('updated', ''))[:10]} ([run]({data.get('run')})). "
            "Scores and bands as on the [scoreboard](learners/SCOREBOARD.md)."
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
        "## Who did which project",
        "",
        *_projects(data, learners),
        "",
        "## How marks are given",
        "",
        *_rules(data),
        "",
        "## Ranking",
        "",
        *_ranking(data, learners),
        "",
        "## Where the group is weak",
        "",
        *_items(data, learners),
        "",
        "## Marks by item",
        "",
        "Earned marks per item, out of the number in the header.",
        "",
        *_breakdown(data, learners),
        "",
        "## Each learner",
        "",
    ]
    ranked = sorted(learners, key=lambda learner: -float(learner.get("percent", 0)))
    for learner in ranked:
        body += _learner(data, learner)
    return "\n".join([*head, *body]).rstrip() + "\n"


def _copy_learners(folder: Path, into: Path) -> None:
    """Each learner's report and the scoreboard sit beside the trainer's report, so its links work offline."""
    into.mkdir(exist_ok=True)
    for source in [
        *sorted((folder / "reports").glob("*.md")),
        folder / "SCOREBOARD.md",
    ]:
        if source.exists():
            (into / source.name).write_text(
                source.read_text(encoding="utf-8"), encoding="utf-8"
            )


def _build(folder: Path, static: bool) -> list[str]:
    """Writes one module's reports. Returns what went wrong, one line each; an empty list means all were written."""
    import report_html
    import report_learner

    source = folder / "site.json"
    if not source.exists():
        return [f"{folder.name}: no site.json yet (the check run writes it); skipped"]
    try:
        data = json.loads(source.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        return [f"{folder.name}: site.json is not valid JSON (line {error.lineno}, column {error.colno}: {error.msg})"]
    except OSError as error:
        return [f"{folder.name}: cannot read site.json ({error.strerror or error})"]
    if not isinstance(data, dict) or not isinstance(data.get("scoring"), dict):
        return [f"{folder.name}: site.json has no scoring block; run the scoreboard step first"]
    target = ROOT / "trainer-reports" / folder.name / "REPORT.md"
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(summary(data), encoding="utf-8")
        (target.parent / "REPORT.html").write_text(report_html.page(data), encoding="utf-8")
        _copy_learners(folder, target.parent / "learners")
    except (KeyError, TypeError, ValueError) as error:
        return [f"{folder.name}: site.json has a field missing or of the wrong kind ({type(error).__name__}: {error})"]
    except OSError as error:
        return [f"{folder.name}: cannot write the report ({error.strerror or error})"]
    problems = [f"{folder.name} · {line}" for line in report_learner.write(data, target.parent, static)]
    print(f"wrote {target.relative_to(ROOT)}" + (" and a static page per learner" if static else ""))
    return problems


def _home() -> list[str]:
    """index.html at the root, from every module that has results, whichever modules this run wrote."""
    import report_home

    modules = []
    for source in sorted(MODULES.glob("*/site.json")):
        try:
            data = json.loads(source.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(data, dict) and data.get("learners") is not None:
            modules.append(data)
    try:
        report_home.write(ROOT, modules)
    except (KeyError, TypeError, ValueError) as error:
        return [f"home page: a site.json field is missing or of the wrong kind ({type(error).__name__}: {error})"]
    except OSError as error:
        return [f"home page: cannot write index.html ({error.strerror or error})"]
    print("wrote index.html")
    return []


def main(arguments: list[str]) -> int:
    """Arguments: module keys (default every module); --static also writes a self-contained page per learner."""
    static = "--static" in arguments
    unknown = [argument for argument in arguments if argument.startswith("--") and argument != "--static"]
    if unknown:
        print(f"unknown option {', '.join(unknown)}; the only option is --static", file=sys.stderr)
        return 2
    keys = [argument for argument in arguments if not argument.startswith("--")]
    folders = [MODULES / key for key in keys] if keys else sorted(path.parent for path in MODULES.glob("*/site.json"))
    missing = [folder.name for folder in folders if not folder.is_dir()]
    if missing:
        print(f"no such module: {', '.join(missing)} (modules: {', '.join(sorted(p.name for p in MODULES.iterdir() if p.is_dir()))})",
              file=sys.stderr)
        return 2
    problems = [line for folder in folders for line in _build(folder, static)]
    problems += _home()
    for line in problems:
        print(f"problem: {line}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
