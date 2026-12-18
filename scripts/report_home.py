"""The repo's home page (index.html at the root): every module with its numbers, a link to its report, each learner's
page in rank order, and the site's pages. Written by summary.py from the same site.json files, so it needs no data
file of its own and opens instantly."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import report_html as base
import report_home_filter as filters
import report_look
import report_tools
import summary

PAGES = (
    ("globe", "Results site", "Every module and learner, with charts", "docs/index.html"),
    ("route", "How it works", "One run, step by step", "docs/how-it-works.html"),
    ("sign", "Candidate guide", "The path, the dos and don'ts, how marks work", "docs/guide.html"),
    ("paper", "Question paper", "The briefs, with PDF and Excel downloads", "docs/paper.html"),
)

CSS = """
.hero{margin-top:clamp(28px,6vw,64px)}
.hero h1{max-width:16ch}
.pages{display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fill,minmax(230px,1fr));margin-top:var(--s5)}
.page-card{display:grid;grid-template-columns:auto 1fr auto;gap:4px 12px;align-items:center;padding:var(--s4) var(--s5);color:var(--ink);text-decoration:none}
.page-card .tile{grid-row:span 2;display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:var(--accent-soft);color:var(--accent-ink)}
.page-card .tile svg{width:20px;height:20px}.page-card b{font-size:14.5px;letter-spacing:-.01em}
.page-card small{grid-column:2;color:var(--ink-3);font-size:12.5px;line-height:1.4}.page-card>svg:last-child{grid-row:1/span 2;grid-column:3;color:var(--ink-3)}
.module{margin-top:clamp(36px,5vw,56px)}
.module-head{display:grid;grid-template-columns:1fr auto;gap:var(--s4);align-items:end;padding:var(--s5)}
.module-head h2{margin:0}.module-head .sub{margin:6px 0 0}
.module-actions{display:flex;flex-wrap:wrap;gap:8px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;font-size:13px;font-weight:650;text-decoration:none;
background:var(--well);color:var(--ink);transition:transform var(--quick) var(--press)}
.btn svg{width:15px;height:15px}.btn.primary{background:var(--accent);color:var(--on-accent)}.btn:active{transform:scale(.96)}
.module-stats{display:flex;flex-wrap:wrap;gap:var(--s5);padding:0 var(--s5) var(--s5)}
.module-stats div{display:grid;gap:2px}.module-stats b{font-size:26px;letter-spacing:-.04em;font-weight:600}
.module-stats small{color:var(--ink-3);font-size:12px}
.people{list-style:none;margin:var(--gap) 0 0;padding:0;display:grid;gap:10px}
.person{display:grid;grid-template-columns:28px 36px minmax(0,1.4fr) minmax(0,1fr) minmax(120px,.8fr) auto;gap:14px;align-items:center;
padding:12px var(--s5);color:var(--ink);text-decoration:none}
.person .rank{font-weight:600;color:var(--ink-3);font-size:13px}.person .who b{display:block;font-size:14px}
.person .who small{color:var(--ink-3);font-size:12px}.person .stk-row{margin:0}
.meterline{display:grid;gap:5px}.meterline span{font-size:13px;font-weight:600}
.meterline i{display:block;height:6px;border-radius:999px;background:var(--well);overflow:hidden}
.meterline i::before{content:"";display:block;height:100%;width:var(--v);border-radius:inherit;background:var(--tone,var(--accent));
transform-origin:left;animation:grow .8s cubic-bezier(.16,1,.3,1) both}
.person>svg:last-child{color:var(--ink-3)}
@media (max-width:820px){.module-head{grid-template-columns:1fr}.person{grid-template-columns:22px 36px 1fr minmax(110px,auto);gap:8px 12px}
.person .stk-row{grid-column:3;grid-row:2}.person>.chip{grid-column:4;grid-row:2;justify-self:end}.person>svg:last-child{display:none}}
"""

BAND_TONE = {"Good": "var(--pass-fill)", "Fair": "var(--part-fill)"}


def _pages(line: Any) -> str:
    cards = "".join(
        f'<a class="card page-card" href="{href}"><span class="tile">{line(icon)}</span><b>{base._text(title)}</b>'
        f'<small>{base._text(text)}</small>{line("next")}</a>'
        for icon, title, text, href in PAGES
    )
    return f'<div class="pages">{cards}</div>'


def _person(data: dict[str, Any], key: str, place: int, learner: dict[str, Any]) -> str:
    percent = float(learner.get("percent") or 0)
    tone = BAND_TONE.get(str(learner.get("band")), "var(--fail-fill)")
    project = summary._project(data, str(learner.get("project", "")))
    return (
        f'<li class="person-row" {filters.attributes(data, key, place, learner)}><a class="card person" href="trainer-reports/{base._text(key)}/learner.html?id={base._text(learner["id"])}">'
        f'<span class="rank">#{place}</span>{report_look.avatar(str(learner["name"]), str(learner.get("repo") or ""))}<span class="who"><b>{base._text(learner["name"])}</b>'
        f'<small class="proj">{base._text(project)}</small></span>{base._stacks(learner, True)}'
        f'<span class="meterline" style="--v:{min(max(percent, 0), 100):.1f}%;--tone:{tone}"><span>{percent:.1f}% · '
        f'{base._text(learner.get("band"))}</span><i></i></span>'
        f'{base._chip("pass", "Passed") if learner.get("passed") else base._chip("fail", "Not yet")}</a></li>'
    )


def _module(data: dict[str, Any]) -> str:
    key = str(data.get("key", ""))
    learners = base._ranked(list(data.get("learners") or []))
    count = len(learners)
    average = sum(float(one.get("percent") or 0) for one in learners) / count if count else 0
    passed = sum(1 for one in learners if one.get("passed"))
    run = str(data.get("run") or "")
    run_link = (f'<a class="btn" href="{base._text(run)}" target="_blank" rel="noopener">{base._line("play")}<span>The check run</span></a>'
                if run.startswith("https://") else "")
    people = "".join(_person(data, key, place, one) for place, one in enumerate(learners, 1))
    return (
        f'<section class="module" data-module="{base._text(key)}" aria-labelledby="m-{base._text(key)}"><div class="card">'
        f'<div class="module-head"><div><h2 class="ih" id="m-{base._text(key)}">{base._line("folder")}'
        f'{base._text(data.get("title"))} · {base._text(data.get("week"))}</h2>'
        f'<p class="sub">Checked {base._text(str(data.get("updated", ""))[:10])}.</p></div>'
        f'<div class="module-actions"><a class="btn primary" href="trainer-reports/{base._text(key)}/REPORT.html">{base._line("list")}'
        f'<span>Open the report</span></a>{run_link}</div></div>'
        f'<div class="module-stats"><div><b>{count}</b><small>learners</small></div><div><b>{average:.1f}%</b><small>average</small></div>'
        f'<div><b>{passed} of {count}</b><small>passed every must-pass item</small></div></div></div>'
        + (f'<ul class="people">{people}</ul>' if people else '<p class="sub">No learner checked yet.</p>')
        + "</section>"
    )


def page(modules: list[dict[str, Any]]) -> str:
    sections = "".join(_module(data) for data in modules) or '<p class="sub">No module has results yet.</p>'
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>Trainer reports</title>{report_look.head('')}"
        f"<style>{base._base_css()}{base.CSS}{report_look.CSS}{report_tools.CSS}{CSS}{filters.CSS}</style></head><body>"
        f"{report_look.nav('', 'home', '', base._line)}<main>"
        '<section class="hero"><h1>Trainer reports</h1><p class="sub">Every module\'s results from the latest check run: '
        "open a module's report, or go straight to one learner's page.</p></section>"
        f"{_pages(base._line)}{filters.toolbar(modules, base._line)}{sections}</main>{report_look.scripts()}"
        f"<script>{filters.SCRIPT}</script></body></html>"
    )


def write(root: Path, modules: list[dict[str, Any]]) -> None:
    (root / "index.html").write_text(page(modules), encoding="utf-8")
