"""Data for the site in docs/ (results, how it works, candidate guide), served by GitHub Pages.

Each module's rows are kept in modules/<key>/site.json, written with its scoreboard, so a run of one module never
drops another module from the site. docs/data/site.js joins every module's file with the default scoring rules,
the glossary and the how-it-works steps (config/site/), the guide (config/guide.yml plus each module's
guide.yml) and the markdown files the reader page shows (config/guide.yml docs, plus every brief). It also writes
each module's problem-statements.md, the question paper as markdown, from the same guide data. It is a script, not JSON, so the pages also work opened from disk, where a browser blocks fetch.
Each module carries its own scoring rules, so the pages draw whatever config/scoring.yml says.

Run it by hand after editing config/site/ or a guide file: python3 scripts/site_data.py
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Protocol

import scoring
import state
import yaml
from scoring import Mark, Summary
from submissions import CHECKS, Entry, Module

RULE_KEYS = ("pass", "statuses", "categories", "partial", "bands")
ITEM_KEYS = ("key", "title", "short", "check", "category", "marks", "only", "except", "partial")


class SiteRow(Protocol):
    entry: Entry
    results: dict[str, dict[str, Any]]
    status: dict[str, str]
    detail: dict[str, str]
    commit: str
    quality_parts: dict[str, dict[str, Any]]
    marks: list[Mark]
    summary: Summary


def _now() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _learner(row: SiteRow) -> dict[str, Any]:
    entry = row.entry
    summary = row.summary
    checks = {
        check: {
            "status": row.status[check],
            "detail": row.detail[check],
            "items": list(row.results.get(check, {}).get("items") or []),
        }
        for check in CHECKS
    }
    quality_parts = {
        name: {"status": part.get("status"), "detail": part.get("detail"),
               **({"rules": part["items"]} if name.startswith("codeql") and part.get("items") else {})}
        for name, part in row.quality_parts.items()
    }
    return {
        "id": entry.id,
        "name": entry.name,
        "project": entry.project,
        "level": entry.module.level_of(entry.project),
        "track": entry.track,
        "stacks": [{"stack": part["stack"], "path": part["path"]} for part in entry.parts],
        "repo": entry.repo,
        "commit": row.commit,
        "branch": state.branch_of(entry),
        "folder": entry.folder,
        "passed": summary.passed,
        "needs": summary.needs,
        "should": summary.should,
        "earned": summary.earned,
        "total": summary.total,
        "percent": summary.percent,
        "band": summary.band,
        "marks": [
            {
                "key": mark.key,
                "status": mark.status,
                "share": round(mark.share, 4),
                "earned": mark.earned,
                "marks": mark.marks,
                "detail": mark.detail,
            }
            for mark in row.marks
        ],
        "checks": checks,
        "quality_parts": quality_parts,
    }


def _read(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _rules(rules: dict[str, Any]) -> dict[str, Any]:
    found = {key: rules[key] for key in RULE_KEYS if key in rules}
    found["items"] = [{key: item[key] for key in ITEM_KEYS if key in item} for item in rules.get("items") or []]
    return found


def write_module(module: Module, rows: list[SiteRow], target: Path, rules: dict[str, Any]) -> None:
    """Keeps the old time stamp when nothing changed, so a quiet run commits nothing."""
    learners = [_learner(row) for row in rows]
    scoring = _rules(rules)
    old = _read(target / "site.json")
    same = old.get("learners") == learners and old.get("scoring") == scoring and bool(old.get("updated"))
    data = {
        "key": module.key,
        "title": module.title,
        "week": module.week,
        "active": module.active,
        "projects": module.projects,
        "levels": module.levels,
        "scoring": scoring,
        "updated": old["updated"] if same else _now(),
        "run": old.get("run", "") if same else os.environ.get("RUN_URL", ""),
        "learners": learners,
    }
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    (target / "site.json").write_text(text, encoding="utf-8")


def _yaml(path: Path) -> dict[str, Any]:
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError):
        return {}
    return data if isinstance(data, dict) else {}


def doc_key(path: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", path.lower().removesuffix(".md")).strip("-")


def _doc(root: Path, path: str, level: str = "") -> dict[str, str] | None:
    file = root / path
    if not file.is_file():
        return None
    text = file.read_text(encoding="utf-8")
    # The guide names no level, so a brief's title drops its "(Level 1)" style mark.
    return {"path": path, "text": text.replace(f" ({level})", "", 1) if level else text}


def _guide(modules: list[Module], root: Path) -> dict[str, Any]:
    shared = _yaml(root / "config" / "guide.yml")
    docs: dict[str, dict[str, str]] = {}
    for path in shared.get("docs") or []:
        found_doc = _doc(root, str(path))
        if found_doc:
            docs[doc_key(str(path))] = found_doc
    links = [
        {**link, "href": f"read.html?doc={doc_key(str(link['doc']))}"} if link.get("doc") else link
        for link in shared.get("links") or []
        if isinstance(link, dict)
    ]
    found = []
    for module in modules:
        own = _yaml(module.path / "guide.yml")
        known = {str(story.get("project")): story for story in own.get("stories") or [] if isinstance(story, dict)}
        stories = []
        for key, title in module.projects.items():
            # A story not written yet shows its project's title, without a "Level 1: " style prefix.
            story = dict(known.get(key) or {"project": key, "title": title.split(": ", 1)[-1]})
            story["level"] = module.level_of(key)
            time = re.search(r"\((about [^)]+)\)", title)
            if time:
                story["time"] = time.group(1)
            path = f"modules/{module.key}/projects/{key}/brief.md"
            brief = _doc(root, path, module.level_of(key))
            if brief:
                docs[doc_key(path)] = brief
                story["brief"] = doc_key(path)
            stories.append(story)
        found.append(
            {
                "key": module.key,
                "title": module.title,
                "week": module.week,
                "active": module.active,
                "scoring": _rules(scoring.rules(module.scoring)),
                "stories": stories,
                "common": own.get("common") or [],
                "words": own.get("words") or [],
                "rules": own.get("rules") or {},
            }
        )
    found.sort(key=lambda item: (not item["active"], str(item["week"]), str(item["title"])))
    return {**shared, "links": links, "modules": found, "docs": docs}


def _text(line: Any, key: str = "text") -> str:
    return str(line.get(key, "")) if isinstance(line, dict) else str(line)


def _items(title: str, items: list[Any], numbered: bool = False) -> list[str]:
    if not items:
        return []
    lines = ["", f"### {title}", ""]
    for index, item in enumerate(items, 1):
        example = item.get("example") if isinstance(item, dict) else None
        lines += [
            f"{f'{index}.' if numbered else '-'} {_text(item)}" + (f" *For example:* {example}" if example else "")
        ]
        lines += _code(item.get("code") if isinstance(item, dict) else None)
        lines += _table(item.get("table") if isinstance(item, dict) else None)
    return lines


def _table(table: Any) -> list[str]:
    if not isinstance(table, dict) or not table.get("rows"):
        return []
    head = [str(cell) for cell in table.get("head") or []]
    rows = [[str(cell).replace("|", "/") for cell in row] for row in table["rows"]]
    return [
        "",
        f"   | {' | '.join(head)} |",
        f"   |{'|'.join('---' for _ in head)}|",
        *[f"   | {' | '.join(row)} |" for row in rows],
        "",
    ]


def _code(code: Any) -> list[str]:
    if not code:
        return []
    return ["", "   ~~~~markdown", *[f"   {row}".rstrip() for row in str(code).split("\n")], "   ~~~~", ""]


def _story_markdown(number: int, story: dict[str, Any]) -> list[str]:
    lines = [f"## Project {number}: {story.get('title', '')}", ""]
    if story.get("who"):
        lines += [f"**For:** {story['who']}  "]
    lines += [f"**Project key:** `{story.get('project', '')}` (write it in SUBMISSION.md)", ""]
    if story.get("story"):
        lines += ["### The brief", ""]
    for paragraph in story.get("story") or []:
        lines += [str(paragraph), ""]
    if story.get("task"):
        lines += [f"**Your task:** {story['task']}", ""]
    if story.get("start"):
        lines += [f"**How to start:** {story['start']}"]
    lines += _items("What they ask for", story.get("needs") or [], numbered=True)
    lines += _items("How it should feel to use", story.get("ui") or [])
    lines += _items("You decide", story.get("decide") or [])
    if story.get("decide"):
        lines += ["", "Write the choice and the reason in your SRS."]
    if story.get("out"):
        lines += ["", f"**Not in scope:** {story['out']}"]
    if story.get("brief"):
        lines += ["", f"Read the detailed spec: `projects/{story['project']}/brief.md`"]
    return [*lines, "", "---", ""]


def instruction_groups(paper: dict[str, Any], module: dict[str, Any]) -> list[dict[str, Any]]:
    """The shared groups, with the module's common list where the entry `module: true` stands (else last)."""
    short = re.sub(r"\s*module$", "", str(module.get("title", "")), flags=re.IGNORECASE)
    own = {"group": f"Every {short} project", "items": module.get("common") or []}
    entries = list(paper.get("instructions") or [])
    if not any(isinstance(entry, dict) and entry.get("module") for entry in entries):
        entries.append({"module": True})
    groups = [own if isinstance(entry, dict) and entry.get("module") else entry for entry in entries]
    return [group for group in groups if isinstance(group, dict) and group.get("items")]


def problem_statements(guide: dict[str, Any], module: dict[str, Any]) -> str:
    """The question paper as markdown, from the same data as docs/paper.html."""
    paper = guide.get("paper") or {}
    lines = [
        "<!-- Written by scripts/site_data.py from guide.yml and config/guide.yml: edit those, not this file. -->",
        f"# {module['title']} · {paper.get('title', 'Project question paper')}",
        "",
    ]
    if paper.get("lede"):
        lines += [str(paper["lede"]), ""]
    groups = instruction_groups(paper, module)
    if groups:
        lines += ["## Instructions"]
    for group in groups:
        lines += _items(str(group.get("group", "")), group["items"], numbered=True)
    if groups:
        lines += [""]
    lines += ["---", ""]
    for number, story in enumerate(module.get("stories") or [], 1):
        lines += _story_markdown(number, story)
    words = [*(paper.get("words") or []), *(module.get("words") or [])]
    if words:
        lines += ["## Words used in this paper", "", "| Word | Meaning |", "|---|---|"]
        lines += [f"| {_text(word, 'term')} | {_text(word, 'means').replace('|', '/')} |" for word in words]
    return "\n".join(lines).rstrip() + "\n"


def write_site(modules: list[Module], root: Path) -> None:
    found = [data for data in (_read(root / "modules" / module.key / "site.json") for module in modules) if data]
    found.sort(key=lambda item: (not item.get("active"), str(item.get("week", "")), str(item.get("title", ""))))
    latest = max((str(item.get("updated", "")) for item in found), default="")
    site = {
        "results": {"generated": latest, "modules": found},
        "scoring": _rules(scoring.rules()),
        "glossary": _read(root / "config" / "site" / "glossary.json"),
        "steps": _read(root / "config" / "site" / "how-it-works.json"),
        "guide": _guide(modules, root),
    }
    for module_guide in site["guide"]["modules"]:
        target = root / "modules" / module_guide["key"] / "problem-statements.md"
        target.write_text(problem_statements(site["guide"], module_guide), encoding="utf-8")
    folder = root / "docs" / "data"
    folder.mkdir(parents=True, exist_ok=True)
    text = (
        "// Written by scripts/site_data.py: do not edit.\nwindow.GAC = " + json.dumps(site, ensure_ascii=False) + ";\n"
    )
    (folder / "site.js").write_text(text, encoding="utf-8")
    for old in ("results.json", "scoring.json"):
        (folder / old).unlink(missing_ok=True)


if __name__ == "__main__":
    from submissions import read_modules

    write_site(read_modules(), Path(sys.argv[1] if len(sys.argv) > 1 else "."))
