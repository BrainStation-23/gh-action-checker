"""The filter bar of the home page: search by learner, then modules, projects, marks (several of each) and an order. Every learner row
carries its values as data attributes; the page script hides rows and modules that do not match and keeps the
choices in the address, so a reload or a shared link shows the same view."""

from __future__ import annotations

from collections.abc import Callable
from html import escape
from typing import Any

import summary

CHECKED = {"pass", "fail", "partial"}

CSS = """
.home-tools{margin-top:clamp(32px,5vw,48px)}
.home-tools .field{flex:2 1 260px}.home-tools .combo{flex:1 1 150px;max-width:none}
.home-empty{margin-top:var(--gap);text-align:center;padding:var(--s5)}
.module[hidden],.person-row[hidden]{display:none}
"""

SCRIPT = r"""
(() => {
const $ = (id) => document.getElementById(id);
const fields = ["q", "module", "project", "marks", "sort"];
const inputs = { q: $("h-search"), module: $("h-module"), project: $("h-project"), marks: $("h-marks"), sort: $("h-sort") };
const rows = [...document.querySelectorAll(".person-row")];
const sorters = {
  rank: (a, b) => a.dataset.rank - b.dataset.rank,
  high: (a, b) => b.dataset.score - a.dataset.score || a.dataset.rank - b.dataset.rank,
  low: (a, b) => a.dataset.score - b.dataset.score || a.dataset.rank - b.dataset.rank,
  name: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
};

const MANY = ["module", "project", "marks"];
const values = (select) => [...select.selectedOptions].map((option) => option.value).filter(Boolean);
const band = (row, mark) => (mark === "unchecked" ? row.dataset.checked === "no" : row.dataset.checked === "yes" && row.dataset.band === mark);

function matches(row, pick) {
  return (!pick.q || row.dataset.text.includes(pick.q)) && (!pick.module.length || pick.module.includes(row.dataset.module)) &&
    (!pick.project.length || pick.project.includes(row.dataset.project)) &&
    (!pick.marks.length || pick.marks.some((mark) => band(row, mark)));
}

function read() {
  return { q: inputs.q.value.trim().toLowerCase(), module: values(inputs.module), project: values(inputs.project),
    marks: values(inputs.marks), sort: inputs.sort.value || "rank" };
}

function remember(pick) {
  const query = new URLSearchParams();
  fields.forEach((name) => {
    const value = MANY.includes(name) ? pick[name].join(",") : pick[name];
    if (value && !(name === "sort" && value === "rank")) query.set(name, value);
  });
  history.replaceState(null, "", query.size ? `?${query}` : location.pathname);
}

function apply() {
  const pick = read();
  let shown = 0;
  rows.forEach((row) => { row.hidden = !matches(row, pick); shown += row.hidden ? 0 : 1; });
  document.querySelectorAll(".people").forEach((list) => {
    [...list.children].sort(sorters[pick.sort] || sorters.rank).forEach((row) => list.append(row));
  });
  document.querySelectorAll(".module").forEach((section) => {
    section.hidden = Boolean(pick.module.length && !pick.module.includes(section.dataset.module)) || !section.querySelector(".person-row:not([hidden])") && rows.length > 0;
  });
  $("h-count").textContent = `${shown} of ${rows.length} learners`;
  $("h-empty").hidden = shown > 0 || rows.length === 0;
  remember(pick);
}

const saved = new URLSearchParams(location.search);
fields.forEach((name) => {
  const value = saved.get(name);
  if (value !== null && MANY.includes(name)) {
    const wanted = value.split(",");
    for (const option of inputs[name].options) option.selected = option.value ? wanted.includes(option.value) : !value;
  } else if (value !== null) inputs[name].value = value;
  inputs[name].dispatchEvent(new Event("refresh"));
  inputs[name].addEventListener(name === "q" ? "input" : "change", apply);
});
$("h-reset").addEventListener("click", () => {
  fields.forEach((name) => { inputs[name].value = name === "sort" ? "rank" : ""; });
  apply();
});
apply();
})();
"""


def _options(pairs: list[tuple[str, str]], everyone: str) -> str:
    return f'<option value="" selected>{escape(everyone)}</option>' + "".join(
        f'<option value="{escape(value)}">{escape(label)}</option>' for value, label in pairs
    )


def checked(learner: dict[str, Any]) -> bool:
    return any(str(mark.get("status")) in CHECKED for mark in learner.get("marks") or [])


def attributes(data: dict[str, Any], key: str, place: int, learner: dict[str, Any]) -> str:
    project = summary._project(data, str(learner.get("project", "")))
    stacks = " ".join(str(part.get("stack", "")) for part in learner.get("stacks") or [] if isinstance(part, dict))
    text = " ".join([str(learner.get("name", "")), str(learner.get("repo", "")), stacks, project]).lower()
    values = {
        "row": learner.get("id", ""), "module": key, "project": project, "band": learner.get("band", ""),
        "score": f"{float(learner.get('percent') or 0):.1f}", "rank": place, "name": str(learner.get("name", "")).lower(),
        "text": text, "checked": "yes" if checked(learner) else "no",
    }
    return " ".join(f'data-{name}="{escape(str(value))}"' for name, value in values.items())


def _bands(modules: list[dict[str, Any]]) -> list[tuple[str, str]]:
    bands = list((modules[0].get("scoring") or {}).get("bands") or []) if modules else []
    pairs, upper = [], None
    for band in bands:
        low = int(band.get("min", 0))
        span = f"{low}% and up" if upper is None else (f"under {upper}%" if low == 0 else f"{low}–{upper - 1}%")
        pairs.append((str(band["title"]), f"{band['title']} ({span})"))
        upper = low
    return pairs + [("unchecked", "Not checked yet")]


def toolbar(modules: list[dict[str, Any]], icon: Callable[[str], str]) -> str:
    module_pairs = [(str(data.get("key", "")), f"{data.get('title', '')} · {data.get('week', '')}".strip(" ·")) for data in modules]
    projects = sorted({summary._project(data, str(one.get("project", ""))) for data in modules for one in data.get("learners") or []})
    orders = '<option value="rank">Rank</option><option value="high">Highest first</option>' \
             '<option value="low">Lowest first</option><option value="name">Name A–Z</option>'
    return (
        '<div class="tools home-tools" role="search" aria-label="Filter learners">'
        f'<label class="field">{icon("search")}<input id="h-search" type="search" placeholder="Search learners, repos or stacks" '
        'aria-label="Search learners" autocomplete="off" spellcheck="false" data-testid="home-search"></label>'
        f'<select id="h-module" aria-label="Module" data-icon="layers" multiple data-testid="home-module">{_options(module_pairs, "Every module")}</select>'
        f'<select id="h-project" aria-label="Project" data-icon="folder" multiple data-testid="home-project">{_options([(p, p) for p in projects], "Every project")}</select>'
        f'<select id="h-marks" aria-label="Marks" data-icon="medal" multiple data-testid="home-marks">{_options(_bands(modules), "Any marks")}</select>'
        f'<select id="h-sort" aria-label="Order" data-icon="sort" data-testid="home-sort">{orders}</select>'
        f'<button type="button" id="h-reset" data-tip="Clear every filter" data-testid="home-reset">{icon("close")}Clear</button>'
        '<span class="count" id="h-count" aria-live="polite"></span></div>'
        '<p class="card sub home-empty" id="h-empty" hidden>No learner matches these filters. Clear a filter to see more.</p>'
    )
