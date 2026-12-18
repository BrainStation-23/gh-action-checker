"""Each learner's page: Python works out every number and sentence once, writes one JSON per learner
(learners/<id>.json, not kept in git), and one shared learner.html maps that JSON to the page in the browser.
With --static the same page is also written per learner with its JSON inside, for opening without a server."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import report_html as base
import report_look
import scoring
import summary

# The page script, in reading order: DOM helpers, reasons as lists, the views, then loading and errors.
SCRIPT_PARTS = ("dom.js", "reasons.js", "views.js", "load.js")
PAGE_PART = "page.js"
REPORT_PART = "report.js"
SCRIPT_FOLDER = Path(__file__).resolve().parent / "web" / "learner"
SAFE_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,120}$")

CSS = """
.top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--s3);margin-bottom:var(--s5);font-size:14px}
.top nav{display:flex;gap:var(--s4)}
p.who{color:var(--ink-2);font-size:14px;margin:var(--s2) 0 0;display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center}
p.who>span{display:inline-flex;align-items:center;gap:7px}p.who>span:last-child{flex-basis:100%}p.who .repo-row{margin-top:0}p.who .stk-row{margin-top:0}p.who .li{color:var(--ink-3)}
.stats{grid-template-columns:repeat(4,minmax(0,1fr))}.stat .source{display:inline-flex;align-items:center;gap:6px;margin-top:2px;font-size:12px;color:var(--ink-3);text-decoration:none;min-width:0;overflow-wrap:anywhere}.stat .source .li{width:14px;height:14px;flex:none;color:currentColor}a.source:hover{color:var(--accent-ink)}.stat.result{display:grid;gap:8px;align-content:start;justify-items:start}
table.calc{min-width:640px}table.calc td,table.calc th{vertical-align:middle}table.calc td:nth-child(n+2){white-space:nowrap}
table.calc tfoot td{border-top:2px solid var(--line);font-weight:650}
.how{color:var(--ink-3);font-size:12.5px;display:block;margin-top:2px}
.cat{display:inline-block;margin-left:8px;font-size:11px;font-weight:650;letter-spacing:.04em;text-transform:uppercase;color:var(--ink-3)}
.cat.must{color:var(--fail)}.cat.should{color:var(--part)}.cat.good{color:var(--info)}
.lost{color:var(--fail);font-weight:650}
.fix{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s3);margin:0;padding:0;list-style:none}
.fix li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:var(--s3);align-items:start}
.check{display:grid;gap:var(--s3)}
.check header{display:flex;flex-wrap:wrap;gap:var(--s3);align-items:center}
.check .why{font-size:13.5px}
.checks{display:grid;gap:var(--gap)}
@media (max-width:820px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.stat.result{grid-column:1/-1}}
"""



def file_name(learner: dict[str, Any]) -> str:
    return f"{learner['id']}.html"


def data_name(learner: dict[str, Any]) -> str:
    return f"{learner['id']}.json"


def _percent(value: float) -> str:
    return f"{round(value * 100, 1):g}%"


def _parts_line(item: dict[str, Any], check: dict[str, Any], mark: dict[str, Any]) -> str:
    """Says which parts of the check counted for this item and how the share came from them."""
    status = str(mark.get("status", "na"))
    if status in ("na", "missing"):
        return ""
    parts = scoring._parts(check, item)
    if parts is None:
        parts = [part for part in check.get("items") or [] if isinstance(part, dict)]
        if not parts:
            return "the whole check"
    counted = [part for part in parts if part.get("status") in scoring.COUNTED | {"missing"}]
    if not counted:
        return "the whole check"
    passed = sum(1 for part in counted if part.get("status") == "pass")
    halves = sum(1 for part in counted if part.get("status") == "partial")
    stopped = sum(1 for part in counted if part.get("status") == "missing")
    half_text = (f" + {halves} partial (half each)" if halves else "") + (f", {stopped} with no result (0)" if stopped else "")
    open_parts = ", ".join(str(part.get("name")) for part in counted if part.get("status") != "pass")
    rest = f"; not passed: {open_parts}" if open_parts else ""
    return f"{passed}{half_text} of {len(counted)} parts passed{rest}"


def _need_icons(data: dict[str, Any], learner: dict[str, Any]) -> list[str]:
    """The item icon for each open must-pass item, in the order of `needs`."""
    keys = {str(value.get("title", key)): str(key) for key, value in summary._titles(data).items()}
    return [report_look.ITEM_ICONS.get(keys.get(str(name), ""), "file") for name in learner.get("needs") or []]


def _calc(data: dict[str, Any], learner: dict[str, Any]) -> dict[str, Any]:
    titles = summary._titles(data)
    categories = data["scoring"].get("categories") or {}
    checks = learner.get("checks") or {}
    rows = []
    full = 0.0
    for mark in learner.get("marks") or []:
        item = titles.get(mark["key"], {"key": mark["key"]})
        status = str(mark.get("status", "na"))
        marks = float(mark.get("marks") or 0)
        full += marks
        category = str(item.get("category") or "good")
        if status == "na":
            sum_text = f"not checked for this project, earns 0 of {summary._number(marks)}"
        elif status == "missing":
            sum_text = "no result, counts 0"
        else:
            sum_text = f"{summary._number(marks)} × {_percent(float(mark.get('share', 0)))}"
        rows.append({
            "title": str(item.get("title", mark["key"])),
            "icon": report_look.ITEM_ICONS.get(str(mark["key"]), "file"),
            "category": category,
            "category_title": str(categories.get(category, {}).get("title", category)),
            "line": _parts_line(item, checks.get(str(item.get("check")), {}), mark),
            "status": status,
            "sum": sum_text,
            "earned": "-" if status == "na" else summary._number(mark.get("earned")),
            "marks": summary._number(marks),
        })
    total = float(learner.get("total") or 0)
    dropped = full - total
    out_of = summary._number(total) + (f" (of {summary._number(full)}, {summary._number(dropped)} n/a)" if dropped else "")
    return {
        "rows": rows,
        "total_text": f"Total: {summary._number(learner.get('earned'))} earned out of {out_of} = {summary._number(learner.get('percent'))}%",
        "earned": summary._number(learner.get("earned")),
        "total": summary._number(total),
    }


def _band_line(data: dict[str, Any], learner: dict[str, Any]) -> str:
    bands = sorted(data["scoring"].get("bands") or [], key=lambda band: float(band.get("min", 0)))
    percent = float(learner.get("percent") or 0)
    total = float(learner.get("total") or 0)
    current = next((band for band in reversed(bands) if percent >= float(band.get("min", 0))), None)
    higher = next((band for band in bands if float(band.get("min", 0)) > percent), None)
    text = f"{summary._number(percent)}% is in the {current['title']} band ({current['min']}%+)." if current else ""
    if higher and total:
        need = float(higher["min"]) / 100 * total - float(learner.get("earned") or 0)
        text += f" {higher['title']} starts at {higher['min']}%: {summary._number(max(need, 0.1))} more marks."
    return text


def _fix(data: dict[str, Any], learner: dict[str, Any]) -> list[dict[str, Any]]:
    titles = summary._titles(data)
    open_items = [mark for mark in learner.get("marks") or [] if mark.get("status") not in ("pass", "na")]
    ordered = sorted(
        open_items,
        key=lambda mark: (
            titles.get(mark["key"], {}).get("category") != "must",
            -(float(mark.get("marks") or 0) - float(mark.get("earned") or 0)),
        ),
    )
    return [
        {
            "title": str(titles.get(mark["key"], {}).get("title", mark["key"])),
            "status": str(mark.get("status")),
            "detail": str(mark.get("detail") or ""),
            "lost": summary._number(float(mark.get("marks") or 0) - float(mark.get("earned") or 0)),
        }
        for mark in ordered
    ]


def _part(part: dict[str, Any]) -> dict[str, Any]:
    extra = []
    if part.get("command"):
        extra.append({"code": True, "text": str(part["command"])})
    if part.get("coverage") is not None:
        extra.append({"code": False, "text": f"coverage {part['coverage']}%"})
    if part.get("seconds") is not None:
        extra.append({"code": False, "text": f"{part['seconds']}s"})
    return {"name": str(part.get("name", "")), "status": str(part.get("status", "na")),
            "detail": str(part.get("detail") or ""), "extra": extra}


def _checks(learner: dict[str, Any]) -> list[dict[str, Any]]:
    found = []
    quality = learner.get("quality_parts") or {}
    for key, check in (learner.get("checks") or {}).items():
        parts = [_part(part) for part in check.get("items") or [] if isinstance(part, dict)]
        if key == "quality" and not parts and quality:
            parts = [_part({"name": name, **value}) for name, value in quality.items()]
        found.append({"key": key, "title": base.CHECK_TITLES.get(key, key), "status": str(check.get("status", "na")),
                      "detail": str(check.get("detail") or ""), "parts": parts})
    return found


def _brief(learner: dict[str, Any] | None) -> dict[str, str] | None:
    return {"id": learner["id"], "name": learner["name"]} if learner else None


def model(data: dict[str, Any], learner: dict[str, Any]) -> dict[str, Any]:
    """Everything the learner's page shows, worked out here so the page only maps it."""
    ranked = base._ranked(list(data.get("learners") or []))
    index = next(number for number, other in enumerate(ranked) if other["id"] == learner["id"])
    repo = str(learner.get("repo") or "")
    commit = str(learner.get("commit") or "")
    return {
        "id": learner["id"],
        "name": learner["name"],
        "title": f"{learner['name']} · {data.get('title')} · {data.get('week')}",
        "rank": index + 1,
        "count": len(ranked),
        "before": _brief(ranked[index - 1] if index > 0 else None),
        "after": _brief(ranked[index + 1] if index + 1 < len(ranked) else None),
        "project": summary._project(data, str(learner.get("project", ""))),
        "stacks": ", ".join(f"{part.get('stack')} ({part.get('path')})" for part in learner.get("stacks") or []) or "-",
        "stack_list": _stack_list(learner),
        "repo": repo,
        "repo_url": (f"https://github.com/{repo}" + (f"/tree/{commit}" if commit else "")) if repo else "",
        "commit": commit,
        "branch": str(learner.get("branch") or ""),
        "percent": summary._number(learner.get("percent")),
        "earned": summary._number(learner.get("earned")),
        "total": summary._number(learner.get("total")),
        "run": str(data.get("run") or "") if str(data.get("run") or "").startswith("https://github.com/") else "",
        "checked_on": str(data.get("updated") or "")[:10],
        "band": str(learner.get("band") or ""),
        "passed": bool(learner.get("passed")),
        "needs": [str(name) for name in learner.get("needs") or []],
        "need_icons": _need_icons(data, learner),
        "band_line": _band_line(data, learner),
        "calc": _calc(data, learner),
        "fix": _fix(data, learner),
        "checks": _checks(learner),
        "good": [str(summary._titles(data).get(mark["key"], {}).get("title", mark["key"]))
                 for mark in learner.get("marks") or [] if mark.get("status") == "pass"],
        "stopped": _stopped(data, learner),
    }


def _stopped(data: dict[str, Any], learner: dict[str, Any]) -> dict[str, Any] | None:
    """Items the run stopped before, and the percent on what was checked; None when every item was checked."""
    stopped = summary._stopped(learner)
    if not stopped:
        return None
    titles = summary._titles(data)
    checked = summary._checked_percent(learner)
    return {"names": [str(titles.get(mark["key"], {}).get("title", mark["key"])) for mark in stopped],
            "checked": "-" if checked is None else f"{checked:.1f}%"}


def bundle(config: dict[str, Any], last: str) -> str:
    """The shared parts and one entry part (page.js or report.js), with their config, as two script elements."""
    code = "\n".join((SCRIPT_FOLDER / name).read_text(encoding="utf-8") for name in (*SCRIPT_PARTS, last))
    return (
        f'<script id="page-data" type="application/json">{_json(config)}</script>'
        '<script>(() => {\n"use strict";\nconst CONFIG = JSON.parse(document.getElementById("page-data").textContent);\n'
        f"const ICONS = CONFIG.icons, MODE = CONFIG.mode;\n{code}\n}})();</script>"
    )


def icons() -> dict[str, Any]:
    return {"status": base.ICON_PATHS, "line": base.LINE_ICONS, "labels": base.STATUS, "stacks": base.STACK_ICONS}


def _stack_list(learner: dict[str, Any]) -> list[dict[str, str]]:
    return [{"stack": str(part.get("stack", "")), "path": str(part.get("path", ""))} for part in learner.get("stacks") or []]


def index(data: dict[str, Any]) -> list[dict[str, Any]]:
    """Every learner in rank order, for the page's chooser when no learner or a wrong one is asked for."""
    return [
        {"id": one["id"], "name": one["name"], "repo": one.get("repo") or "", "rank": place, "percent": summary._number(one.get("percent")),
         "project": summary._project(data, str(one.get("project", ""))), "stacks": _stack_list(one)}
        for place, one in enumerate(base._ranked(list(data.get("learners") or [])), 1)
        if SAFE_ID.match(str(one.get("id", "")))
    ]


def _json(value: Any) -> str:
    """JSON safe inside a <script> element."""
    return json.dumps(value, ensure_ascii=False).replace("</", "<\\/")


def page(data: dict[str, Any], prefix: str, inline: dict[str, Any] | None = None) -> str:
    """The shared page. prefix: path to the repo root. inline: one learner's model, for a static copy."""
    config = {
        "mode": {"static": inline is not None, "report": "../REPORT.html" if inline else "REPORT.html"},
        "icons": icons(),
        "learner": inline,
        "index": index(data) if inline else None,
    }
    title = inline["title"] if inline else f"{data.get('title')} · {data.get('week')} · learner"
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{base._text(title)}</title>{report_look.head(prefix)}"
        f"<style>{base._base_css()}{base.CSS}{CSS}{report_look.CSS}</style></head><body>"
        f"{report_look.nav(prefix, 'learner', str(data.get('key', '')), base._line)}"
        f'<main id="page" aria-busy="true"><span class="sr">Loading the learner</span>{report_look.skeleton("page")}'
        "<noscript><p class=\"warn\">This page needs JavaScript to show the learner.</p></noscript></main>"
        f'<template id="rules">{base._h2("scale", "How marks are given")}{base._rules(data)}</template>'
        f'<template id="legend">{base._legend()}</template>'
        + bundle(config, PAGE_PART)
        + report_look.scripts()
        + "</body></html>"
    )


def write(data: dict[str, Any], folder: Path, static: bool) -> list[str]:
    """learner.html once, index.json and a JSON per learner, and with static a self-contained page per learner.
    Returns one line per learner that could not be written; the others are still written."""
    problems: list[str] = []
    into = folder / "learners"
    into.mkdir(parents=True, exist_ok=True)
    (folder / "learner.html").write_text(page(data, "../../"), encoding="utf-8")
    (into / "index.json").write_text(json.dumps(index(data), ensure_ascii=False, indent=1), encoding="utf-8")
    for learner in data.get("learners") or []:
        name = str(learner.get("name") or learner.get("id") or "a learner")
        if not SAFE_ID.match(str(learner.get("id", ""))):
            problems.append(f"{name}: id {learner.get('id')!r} is not small letters, digits and dashes; skipped")
            continue
        try:
            found = model(data, learner)
            (into / data_name(learner)).write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
            if static:
                (into / file_name(learner)).write_text(page(data, "../../../", found), encoding="utf-8")
        except (KeyError, TypeError, ValueError) as error:
            problems.append(f"{name}: site.json has a field missing or of the wrong kind ({type(error).__name__}: {error})")
        except OSError as error:
            problems.append(f"{name}: could not write the page ({error.strerror or error})")
    return problems
