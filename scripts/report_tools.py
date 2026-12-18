"""The filter bar and the Excel and Markdown downloads of the trainer's HTML report. The learners' data goes
into the page as JSON; the page filters by search, project, band and result, and downloads what is shown.
The Excel writer is the site's own (docs/assets/js/paper/xlsx.js), inlined so the page stays one file."""

from __future__ import annotations

import json
from html import escape
from pathlib import Path
from collections.abc import Callable
from typing import Any

import summary

XLSX = (
    Path(__file__).resolve().parent.parent
    / "docs"
    / "assets"
    / "js"
    / "paper"
    / "xlsx.js"
)

CSS = """
.tools{position:sticky;top:12px;z-index:5;margin-top:var(--gap);padding:10px;border-radius:999px;
background:color-mix(in oklch,var(--chrome-solid) 96%,transparent);border:1px solid var(--line);box-shadow:var(--sh-md);
display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.tools .field{display:flex}.tools input,.tools select,.tools button{font:inherit;font-size:13px;color:var(--ink);background:var(--well);border:0;outline-offset:0;
border-radius:999px;min-height:36px;padding:0 14px}.tools input{flex:1 1 200px}.tools select{max-width:210px}
.tools button{cursor:pointer;font-weight:600;transition:transform var(--quick) var(--press),background-color var(--quick) ease}
.tools button:hover,.tools select:hover,.tools input:hover{background:color-mix(in oklch,var(--ink) 9%,transparent)}.tools button:active{transform:scale(.96)}
.tools button.main{background:var(--accent);color:var(--on-accent);border-color:transparent}
.tools .count{color:var(--ink-3);font-size:12.5px;margin:0 8px 0 auto}
[data-row][hidden]{display:none}
@media (max-width:820px){.tools{position:static;border-radius:var(--r-card)}.tools .count{margin:0 4px;flex-basis:100%}}
"""

SCRIPT = r"""
(() => {
const data = JSON.parse(document.getElementById("report-data").textContent);
const $ = (id) => document.getElementById(id);
const items = data.items;

function shown() {
  const query = $("f-search").value.trim().toLowerCase();
  const many = (id) => [...$(id).selectedOptions].map((option) => option.value).filter(Boolean);
  const project = many("f-project"), band = many("f-band"), result = many("f-result");
  const fits = (one, kind) => (kind === "passed" && one.passed) || (kind === "not" && !one.passed) || (kind === "stopped" && one.stopped > 0);
  return data.learners.filter((one) =>
    (!query || [one.name, one.repo, one.stacks, one.project].join(" ").toLowerCase().includes(query)) &&
    (!project.length || project.includes(one.project)) && (!band.length || band.includes(one.band)) &&
    (!result.length || result.some((kind) => fits(one, kind))));
}

function apply() {
  const ids = new Set(shown().map((one) => one.id));
  document.querySelectorAll("[data-row]").forEach((node) => { node.hidden = !ids.has(node.dataset.row); });
  $("f-count").textContent = `${ids.size} of ${data.learners.length} learners`;
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mark(one, key) { return one.marks[key] || { status: "na", earned: null, marks: null, detail: "" }; }
const value = (entry) => entry.status === "na" ? "n/a" : entry.earned;

function excel() {
  const list = shown();
  const ranking = [["#", "Learner", "Project", "Stacks", "Repo", "Branch", "Commit", "Earned", "Total", "Percent", "Band", "On what was checked (%)", "Items not checked", "Result", "Must-pass items missing"],
    ...list.map((one, at) => [at + 1, one.name, one.project, one.stacks, one.repo, one.branch, one.commit, one.earned, one.total, one.percent, one.band,
      one.checked === null ? "" : one.checked, one.stopped, one.passed ? "Passed" : "Not yet", one.needs])];
  const matrix = [["Learner", ...items.map((item) => `${item.title} (of ${item.marks})`), "Total"],
    ...list.map((one) => [one.name, ...items.map((item) => value(mark(one, item.key))), one.earned])];
  const detail = [["Learner", "Item", "Category", "Result", "Earned", "Of", "Why"],
    ...list.flatMap((one) => items.map((item) => { const entry = mark(one, item.key);
      return [one.name, item.title, item.category, data.statuses[entry.status] || entry.status, entry.status === "na" ? "" : entry.earned, entry.status === "na" ? "" : entry.marks, entry.detail]; }))];
  const parts = [["Learner", "Check", "Part", "Result", "Detail"],
    ...list.flatMap((one) => one.parts.map((part) => [one.name, part.check, part.name, data.statuses[part.status] || part.status, part.detail]))];
  const sheet = (name, rows, widths) => ({ name, header: true, widths, rows });
  save(window.gac.xlsx([
    sheet("Ranking", ranking, [4, 30, 28, 30, 36, 10, 8, 8, 9, 12, 14, 10, 10, 40]),
    sheet("Marks by item", matrix, [30, ...items.map(() => 14), 10]),
    sheet("Detail", detail, [30, 26, 14, 12, 8, 6, 90]),
    sheet("Checks by part", parts, [30, 22, 30, 12, 80]),
  ]), `${data.key}-report.xlsx`);
}

const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const row = (cells) => `| ${cells.map(cell).join(" | ")} |`;

function markdown() {
  const list = shown();
  const lines = [`# ${data.title}`, "", `From the check run of ${data.updated}${data.run ? ` (${data.run})` : ""}. ${list.length} of ${data.learners.length} learners shown.`, "",
    "## Ranking", "", row(["#", "Learner", "Project", "Score", "Band", "On what was checked", "Result", "Must-pass items missing"]), row(Array(8).fill("---")),
    ...list.map((one, at) => row([at + 1, one.name, one.project, `${one.earned}/${one.total} (${one.percent}%)`, one.band,
      one.checked === null ? "-" : `${one.checked}%${one.stopped ? ` (${one.stopped} not checked)` : ""}`, one.passed ? "Passed" : "Not yet", one.needs || "-"])),
    "", "## Marks by item", "", row(["Learner", ...items.map((item) => `${item.short} (${item.marks})`), "Total"]), row(Array(items.length + 2).fill("---")),
    ...list.map((one) => row([one.name, ...items.map((item) => value(mark(one, item.key))), `${one.earned}/${one.total}`])), ""];
  for (const one of list) {
    lines.push(`## ${one.name}`, "", `${one.project} · ${one.stacks} · https://github.com/${one.repo} \`${one.branch}\` \`${one.commit}\` · ${one.percent}%, ${one.band}`, "",
      row(["Item", "Result", "Marks", "Why"]), row(Array(4).fill("---")),
      ...items.map((item) => { const entry = mark(one, item.key);
        return row([item.title, data.statuses[entry.status] || entry.status, entry.status === "na" ? "n/a" : `${entry.earned}/${entry.marks}`, entry.detail]); }), "");
  }
  save(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }), `${data.key}-report.md`);
}

$("f-search").addEventListener("input", apply);
["f-project", "f-band", "f-result"].forEach((id) => $(id).addEventListener("change", apply));
$("f-reset").addEventListener("click", () => { ["f-search", "f-project", "f-band", "f-result"].forEach((id) => { $(id).value = ""; }); apply(); });
$("x-excel").addEventListener("click", excel);
$("x-markdown").addEventListener("click", markdown);
apply();
})();
"""


def _options(values: list[str], everyone: str) -> str:
    return f'<option value="" selected>{escape(everyone)}</option>' + "".join(
        f'<option value="{escape(value)}">{escape(value)}</option>' for value in values
    )


def toolbar(data: dict[str, Any], icon: Callable[[str], str]) -> str:
    learners = data.get("learners") or []
    projects = sorted(
        {summary._project(data, str(one.get("project", ""))) for one in learners}
    )
    bands = [
        str(band["title"])
        for band in data["scoring"].get("bands") or []
        if any(one.get("band") == band["title"] for one in learners)
    ]
    return (
        '<div class="tools" role="search">'
        f'<label class="field">{icon("search")}<input id="f-search" type="search" placeholder="Search names, repos or stacks" aria-label="Search"></label>'
        f'<select id="f-project" aria-label="Project" data-icon="folder" multiple>{_options(projects, "Every project")}</select>'
        f'<select id="f-band" aria-label="Band" data-icon="medal" multiple>{_options(bands, "Every band")}</select>'
        '<select id="f-result" aria-label="Result" data-icon="all" multiple><option value="" selected>Every result</option><option value="passed" data-icon="passed">Passed</option>'
        '<option value="not" data-icon="pending">Not passed yet</option><option value="stopped" data-icon="s-missing">Not fully checked</option></select>'
        f'<button type="button" id="f-reset" data-tip="Clear every filter">{icon("close")}Clear</button>'
        f'<button type="button" class="main" id="x-excel" data-tip="The learners shown now, as an Excel file">{icon("download")}Excel</button>'
        f'<button type="button" id="x-markdown" data-tip="The learners shown now, as a Markdown file">{icon("download")}Markdown</button>'
        '<span class="count" id="f-count" aria-live="polite"></span></div>'
    )


def _learner(data: dict[str, Any], one: dict[str, Any]) -> dict[str, Any]:
    checked = summary._checked_percent(one)
    marks = {
        str(mark["key"]): {
            "status": mark.get("status", "na"),
            "earned": round(float(mark.get("earned") or 0), 1),
            "marks": round(float(mark.get("marks") or 0), 1),
            "detail": mark.get("detail", ""),
        }
        for mark in one.get("marks") or []
    }
    parts = [
        {
            "check": key,
            "name": part.get("name", ""),
            "status": part.get("status", "na"),
            "detail": part.get("detail", ""),
        }
        for key, check in (one.get("checks") or {}).items()
        for part in check.get("items") or []
    ]
    return {
        "id": one["id"],
        "name": one["name"],
        "project": summary._project(data, str(one.get("project", ""))),
        "stacks": ", ".join(str(part.get("stack")) for part in one.get("stacks") or []),
        "repo": one.get("repo", ""),
        "commit": one.get("commit", ""),
        "branch": one.get("branch", ""),
        "earned": round(float(one.get("earned") or 0), 1),
        "total": round(float(one.get("total") or 0), 1),
        "percent": one.get("percent", 0),
        "band": one.get("band", ""),
        "passed": bool(one.get("passed")),
        "checked": None if checked is None else round(checked, 1),
        "stopped": len(summary._stopped(one)),
        "needs": ", ".join(one.get("needs") or []),
        "marks": marks,
        "parts": parts,
    }


def script(data: dict[str, Any]) -> str:
    scoring = data["scoring"]
    categories = scoring.get("categories") or {}
    payload = {
        "key": data.get("key", "module"),
        "title": f"{data.get('title')} · {data.get('week')} · report for the trainer",
        "updated": str(data.get("updated", ""))[:10],
        "run": data.get("run", ""),
        "statuses": {
            "pass": "Pass",
            "partial": "Partial",
            "fail": "Fail",
            "missing": "Not checked",
            "na": "n/a",
        },
        "items": [
            {
                "key": item["key"],
                "title": item["title"],
                "short": item.get("short") or item["title"],
                "marks": item["marks"],
                "category": categories.get(item["category"], {}).get(
                    "title", item["category"]
                ),
            }
            for item in scoring.get("items") or []
        ],
        "learners": [_learner(data, one) for one in data.get("learners") or []],
    }
    text = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    return (
        f'<script id="report-data" type="application/json">{text}</script>'
        f"<script>{XLSX.read_text(encoding='utf-8')}</script><script>{SCRIPT}</script>"
    )
