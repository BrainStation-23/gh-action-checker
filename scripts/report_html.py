"""The trainer's report as one self-contained HTML page, built from the same site.json as REPORT.md: overview,
who did which project, ranking, marks by item, weak items, and every learner in full detail (each check and
each of its parts). No outside files, fonts or scripts, so it opens anywhere, light or dark."""

from __future__ import annotations

from html import escape
from pathlib import Path
from typing import Any

import report_tools
import summary

STATUS = {
    "pass": "Pass",
    "partial": "Partial",
    "fail": "Fail",
    "missing": "Not checked",
    "na": "n/a",
}
CHECK_TITLES = {
    "aidlc": "AI-DLC, BMAD and docs",
    "lint": "Lint, by linter",
    "test": "Unit tests, by part",
    "security": "Security, by tool",
    "docker": "Docker",
    "quality": "Code quality",
    "sonar": "SonarCloud",
}

BASE = Path(__file__).resolve().parent.parent / "docs" / "assets" / "css" / "base.css"

CSS = """
a{color:var(--accent-ink);text-decoration:none;font-weight:560}a:hover{color:var(--ink)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
code{font:500 .92em/1.4 var(--mono);padding:1px 6px;border-radius:6px;background:var(--well)}
main{width:min(1180px,100% - 2*clamp(16px,3vw,32px));margin:0 auto;padding:clamp(32px,5vw,64px) 0 80px}
h1{font-size:clamp(26px,3.4vw,38px);line-height:1.1;margin:0 0 10px}
h2{font-size:18px;margin:var(--s7) 0 var(--s4)}h3{font-size:16px;margin:0}
.sub{color:var(--ink-3);margin:0;font-size:14px}
.card,.scroll,details.learner{position:relative;background:var(--pane);border:1px solid var(--line);border-radius:var(--r-card);
box-shadow:var(--spec),var(--sh-sm)}
.card{padding:var(--pad)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--gap);margin-top:var(--s6)}
.stat b{display:block;font-size:30px;font-weight:680;letter-spacing:-.03em;line-height:1.15}
.stat b.small{font-size:17px;padding-top:8px}.stat span{color:var(--ink-3);font-size:13px}
.lead{background:radial-gradient(80% 100% at 0% 0%,var(--accent-soft),transparent 65%),var(--pane-hi)}
.warn{margin:var(--gap) 0 0;background:var(--miss-bg);color:var(--miss);border-radius:var(--r-well);padding:var(--s3) var(--s4);font-size:14px}
.projects{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--gap)}
.projects ul{list-style:none;padding:0;margin:var(--s3) 0 0;display:grid;gap:var(--s3)}
.projects li small{color:var(--ink-3)}.empty{color:var(--ink-3);font-size:14px;margin:var(--s3) 0 0}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:760px;font-size:13.5px}.parts{min-width:0}
th,td{padding:11px 14px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
thead th{border-top:0;color:var(--ink-3);font-weight:600;font-size:12px;white-space:nowrap}
tbody tr{transition:background-color var(--quick) ease}tbody tr:hover{background:var(--well)}
.chip{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:650;white-space:nowrap}
.pass{color:var(--pass);background:var(--pass-bg)}.partial{color:var(--part);background:var(--part-bg)}
.fail{color:var(--fail);background:var(--fail-bg)}.missing{color:var(--miss);background:var(--miss-bg)}.na{color:var(--na);background:var(--na-bg)}
.meter{display:flex;align-items:center;gap:10px;min-width:160px}.meter i{flex:1;height:6px;border-radius:9px;background:var(--well);overflow:hidden}
.meter i::before{content:"";display:block;height:100%;width:var(--v);background:var(--tone,var(--accent));border-radius:9px}
.cell{text-align:center;font-weight:650;white-space:nowrap}.cell small{display:block;font-weight:400;font-size:11px;opacity:.75}
td.cell.pass,td.cell.partial,td.cell.fail,td.cell.missing,td.cell.na{background-clip:padding-box}
.weak{display:grid;gap:var(--s4)}.weak .row{display:grid;grid-template-columns:220px 1fr 200px;gap:var(--s4);align-items:center}
details.learner{margin-bottom:var(--s3)}
details.learner>summary{list-style:none;cursor:pointer;padding:var(--s4) var(--pad);display:grid;grid-template-columns:1fr auto;gap:6px 16px;align-items:center}
details.learner>summary::-webkit-details-marker{display:none}
details.learner>summary::after{content:"";grid-column:2;width:9px;height:9px;border-right:2px solid var(--ink-3);border-bottom:2px solid var(--ink-3);
transform:rotate(45deg);justify-self:end;transition:transform var(--base) var(--ease)}
details.learner[open]>summary::after{transform:rotate(225deg)}
details.learner[open]>summary{border-bottom:1px solid var(--line)}
.who small{color:var(--ink-3);display:block;margin-top:2px;font-size:12.5px}.score{text-align:right;grid-row:1;grid-column:2}
.score b{font-size:22px;font-weight:680}
details.learner>summary{grid-template-columns:1fr auto 16px}details.learner>summary::after{grid-column:3}
.body{padding:var(--s4) var(--pad) var(--pad);display:grid;gap:var(--s5)}.body .scroll{box-shadow:none;background:transparent;border-radius:var(--r-well)}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.label{font-size:12px;color:var(--ink-3);font-weight:650;margin:0 0 var(--s2);text-transform:uppercase;letter-spacing:.06em}
.detail{color:var(--ink-2);font-size:13px}.parts td:first-child{white-space:nowrap;width:1%}
.rules{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--gap)}.rules ul{margin:0;padding-left:18px;color:var(--ink-2);font-size:14px}
.body>*,.who{min-width:0}details.learner{overflow:hidden}
@media (max-width:820px){details.learner>summary{grid-template-columns:1fr 16px}.score{grid-row:2;grid-column:1;text-align:left}
.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.weak .row{grid-template-columns:1fr}.rules{grid-template-columns:1fr}}
@media print{.tools{display:none}details.learner{break-inside:avoid}}
"""


def _base_css() -> str:
    """The site's own tokens, ground and type (docs/assets/css/base.css, from its tokens on), so the report looks like the site."""
    text = BASE.read_text(encoding="utf-8")
    return text[text.index(":root {") : text.index("h1, h2, h3")]


TONES = {
    tone: f"var(--tone-{tone})" for tone in ("green", "blue", "amber", "red", "grey")
}


def _text(value: Any) -> str:
    return escape(str(value if value is not None else ""))


def _chip(status: str, label: str | None = None) -> str:
    return f'<span class="chip {_text(status)}">{_text(label or STATUS.get(status, status))}</span>'


def _band_tone(data: dict[str, Any], title: str) -> str:
    band = next(
        (band for band in data["scoring"].get("bands") or [] if band["title"] == title),
        {},
    )
    return TONES.get(str(band.get("tone", "grey")), "var(--accent)")


def _meter(percent: float, tone: str = "var(--accent)") -> str:
    return (
        f'<span class="meter"><i style="--v:{max(0.0, min(100.0, percent)):.1f}%;--tone:{tone}"></i>'
        f'<b class="num">{percent:.1f}%</b></span>'
    )


def _ranked(learners: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(learners, key=lambda learner: -float(learner.get("percent", 0)))


def _stats(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    count = len(learners)
    passed = sum(1 for learner in learners if learner.get("passed"))
    average = (
        sum(float(learner.get("percent", 0)) for learner in learners) / count
        if count
        else 0.0
    )
    bands = [str(band["title"]) for band in data["scoring"].get("bands") or []]
    spread = " · ".join(
        f"{title} {sum(1 for learner in learners if learner.get('band') == title)}"
        for title in bands
        if any(learner.get("band") == title for learner in learners)
    )
    cards = [
        (str(count), "learners checked"),
        (f"{passed} of {count}", "passed every must-pass item"),
        (f"{average:.1f}%", "average score"),
        (spread or "-", "bands"),
    ]
    html = '<div class="stats">' + "".join(
        f'<div class="card stat{" lead" if label == "average score" else ""}"><b class="num{" small" if len(value) > 9 else ""}">{_text(value)}</b><span>{_text(label)}</span></div>'
        for value, label in cards
    )
    html += "</div>"
    stopped = [learner for learner in learners if summary._stopped(learner)]
    if stopped:
        names = ", ".join(
            f"{learner['name']} ({len(summary._stopped(learner))} item(s))"
            for learner in stopped
        )
        html += (
            f'<p class="warn">Not fully checked, the run stopped before some items: {_text(names)}. '
            "Those items count 0 on the scoreboard but say nothing about the work. Re-run before judging.</p>"
        )
    return html


def _projects(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    cards = []
    for key in data.get("projects") or {}:
        inside = [learner for learner in learners if learner.get("project") == key]
        number = str(key).rsplit("-", 1)[-1]
        rows = "".join(
            f'<li data-row="{_text(learner["id"])}"><b>{_text(learner["name"])}</b><br><small>'
            + _text(
                ", ".join(
                    str(part.get("stack")) for part in learner.get("stacks") or []
                )
                or "-"
            )
            + f' · <a href="https://github.com/{_text(learner.get("repo"))}">{_text(learner.get("repo"))}</a></small></li>'
            for learner in sorted(inside, key=lambda learner: learner["name"])
        )
        body = (
            f"<ul>{rows}</ul>"
            if rows
            else '<p class="empty">Nobody chose this project.</p>'
        )
        cards.append(
            f'<div class="card"><h3>Project {_text(number)}: {_text(summary._project(data, key))}</h3>'
            f'<p class="sub">{len(inside)} learner(s)</p>{body}</div>'
        )
    return f'<div class="projects">{"".join(cards)}</div>'


def _ranking(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    rows = []
    for place, learner in enumerate(_ranked(learners), 1):
        checked = summary._checked_percent(learner)
        stopped = len(summary._stopped(learner))
        fair = "-" if checked is None else f"{checked:.1f}%"
        fair += (
            f' <span class="chip missing">{stopped} not checked</span>'
            if stopped
            else ""
        )
        result = (
            _chip("pass", "Passed")
            if learner.get("passed")
            else _chip("fail", "Not yet")
        )
        needs = ", ".join(learner.get("needs") or []) or "-"
        rows.append(
            f'<tr data-row="{_text(learner["id"])}"><td class="num">{place}</td><td><a href="#{_text(learner["id"])}"><b>{_text(learner["name"])}</b></a></td>'
            f"<td>{_text(summary._project(data, str(learner.get('project', ''))).split(' with ')[0])}</td>"
            f"<td>{_meter(float(learner.get('percent', 0)), _band_tone(data, str(learner.get('band'))))}"
            f'<small class="num">{summary._number(learner.get("earned"))} / {summary._number(learner.get("total"))}</small></td>'
            f'<td>{_text(learner.get("band"))}</td><td class="num">{fair}</td><td>{result}</td><td>{_text(needs)}</td></tr>'
        )
    head = "<tr><th>#</th><th>Learner</th><th>Project</th><th>Score</th><th>Band</th><th>On what was checked</th><th>Result</th><th>Must-pass items missing</th></tr>"
    return f'<div class="scroll"><table><thead>{head}</thead><tbody>{"".join(rows)}</tbody></table></div>'


def _matrix(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    items = [
        item
        for item in data["scoring"].get("items") or []
        if any(
            summary._mark(learner, item["key"]).get("status") != "na"
            for learner in learners
        )
    ]
    head = "".join(
        f'<th class="cell">{_text(item.get("short") or item["title"])}<small>of {summary._number(item["marks"])}</small></th>'
        for item in items
    )
    rows = []
    for learner in _ranked(learners):
        cells = []
        for item in items:
            mark = summary._mark(learner, item["key"])
            status = str(mark.get("status", "na"))
            value = "n/a" if status == "na" else summary._number(mark.get("earned"))
            tip = f"{item['title']}: {STATUS.get(status, status)}. {mark.get('detail', '')}"
            cells.append(f'<td class="cell {status}" title="{_text(tip)}">{value}</td>')
        rows.append(
            f'<tr data-row="{_text(learner["id"])}"><td><a href="#{_text(learner["id"])}">{_text(learner["name"])}</a></td>{"".join(cells)}'
            f'<td class="cell num"><b>{summary._number(learner.get("earned"))}</b><small>of {summary._number(learner.get("total"))}</small></td></tr>'
        )
    return (
        f'<div class="scroll"><table><thead><tr><th>Learner</th>{head}<th class="cell">Total</th></tr></thead>'
        f"<tbody>{''.join(rows)}</tbody></table></div>"
    )


def _weak(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    rows = []
    for item in data["scoring"].get("items") or []:
        marks = [summary._mark(learner, item["key"]) for learner in learners]
        counted = [
            mark for mark in marks if mark.get("status") not in ("na", "missing")
        ]
        if not counted:
            continue
        share = (
            sum(float(mark.get("share", 0)) for mark in counted) / len(counted) * 100
        )
        tally = {
            status: sum(1 for mark in marks if mark.get("status") == status)
            for status in STATUS
        }
        counts = " ".join(
            _chip(status, f"{tally[status]} {STATUS[status].lower()}")
            for status in ("pass", "partial", "fail", "missing")
            if tally[status]
        )
        rows.append(
            (
                share,
                (
                    f'<div class="row"><div><b>{_text(item["title"])}</b></div>'
                    f"{_meter(share, 'var(--fail)' if share < 50 else '#d69a00' if share < 75 else 'var(--pass)')}<div>{counts}</div></div>"
                ),
            )
        )
    rows.sort(key=lambda row: row[0])
    return f'<div class="card weak">{"".join(row for _, row in rows)}</div>'


def _parts(check: dict[str, Any]) -> str:
    rows = []
    for part in check.get("items") or []:
        extra = []
        if part.get("command"):
            extra.append(f"<code>{_text(part['command'])}</code>")
        if part.get("coverage") is not None:
            extra.append(f"coverage {_text(part['coverage'])}%")
        if part.get("seconds") is not None:
            extra.append(f"{_text(part['seconds'])}s")
        rows.append(
            f"<tr><td>{_chip(str(part.get('status', 'na')))}</td><td><b>{_text(part.get('name'))}</b></td>"
            f'<td class="detail">{_text(part.get("detail"))}{"<br>" + " · ".join(extra) if extra else ""}</td></tr>'
        )
    return (
        f'<table class="parts"><tbody>{"".join(rows)}</tbody></table>' if rows else ""
    )


def _learner(data: dict[str, Any], learner: dict[str, Any]) -> str:
    titles = summary._titles(data)
    marks = learner.get("marks") or []
    good = [mark for mark in marks if mark.get("status") == "pass"]
    stopped = summary._stopped(learner)
    stacks = (
        ", ".join(
            f"{part.get('stack')} ({part.get('path')})"
            for part in learner.get("stacks") or []
        )
        or "-"
    )
    head = (
        f'<summary><div class="who"><h3>{_text(learner["name"])}</h3><small>'
        f"{_text(summary._project(data, str(learner.get('project', ''))))} · {_text(stacks)} · "
        f'<a href="https://github.com/{_text(learner.get("repo"))}">{_text(learner.get("repo"))}</a> '
        f"<code>{_text(learner.get('commit'))}</code></small></div>"
        f'<div class="score"><b class="num">{_text(learner.get("percent"))}%</b> {_text(learner.get("band"))}<br>'
        f"{_chip('pass', 'Passed') if learner.get('passed') else _chip('fail', 'Not passed yet')}</div></summary>"
    )
    blocks = []
    if stopped:
        names = ", ".join(
            str(titles.get(mark["key"], {}).get("title", mark["key"]))
            for mark in stopped
        )
        checked = summary._checked_percent(learner)
        blocks.append(
            f'<p class="warn">Not checked, the run stopped first: {_text(names)}. On the items that were checked: '
            f"{'-' if checked is None else f'{checked:.1f}%'}. Re-run before judging.</p>"
        )
    blocks.append(
        '<div><p class="label">Done well</p><div class="tags">'
        + (
            "".join(
                _chip("pass", titles.get(mark["key"], {}).get("title", mark["key"]))
                for mark in good
            )
            or '<span class="detail">Nothing passed in full yet.</span>'
        )
        + "</div></div>"
    )
    rows = "".join(
        f"<tr><td>{_chip(str(mark.get('status', 'na')))}</td><td><b>{_text(titles.get(mark['key'], {}).get('title', mark['key']))}</b></td>"
        f'<td class="num">{"n/a" if mark.get("status") == "na" else summary._number(mark.get("earned")) + " / " + summary._number(mark.get("marks"))}</td>'
        f'<td class="detail">{_text(mark.get("detail"))}</td></tr>'
        for mark in marks
    )
    blocks.append(
        '<div><p class="label">Marks</p><div class="scroll"><table><thead><tr><th>Result</th><th>Item</th><th>Marks</th><th>Why</th></tr></thead>'
        f"<tbody>{rows}</tbody></table></div></div>"
    )
    for key, check in (learner.get("checks") or {}).items():
        parts = _parts(check)
        if parts:
            blocks.append(
                f'<div><p class="label">{_text(CHECK_TITLES.get(key, key))}</p><div class="scroll">{parts}</div></div>'
            )
    quality = learner.get("quality_parts") or {}
    if quality:
        rows = "".join(
            f'<tr><td>{_chip(str(part.get("status", "na")))}</td><td><b>{_text(name)}</b></td><td class="detail">{_text(part.get("detail"))}</td></tr>'
            for name, part in quality.items()
        )
        blocks.append(
            f'<div><p class="label">Code quality, by tool</p><div class="scroll"><table class="parts"><tbody>{rows}</tbody></table></div></div>'
        )
    return f'<details class="learner" id="{_text(learner["id"])}" data-row="{_text(learner["id"])}">{head}<div class="body">{"".join(blocks)}</div></details>'


def _rules(data: dict[str, Any]) -> str:
    scoring = data["scoring"]
    categories = scoring.get("categories") or {}
    rows = "".join(
        f"<tr><td>{_text(item['title'])}</td><td>{_text(categories.get(item['category'], {}).get('title', item['category']))}</td>"
        f'<td class="num">{summary._number(item["marks"])}</td></tr>'
        for item in scoring.get("items") or []
    )
    used = {item["category"] for item in scoring.get("items") or []}
    notes = "".join(
        f"<li><b>{_text(value['title'])}:</b> {_text(value.get('note', ''))}</li>"
        for key, value in categories.items()
        if key in used
    )
    bands = " · ".join(
        f"{band['title']} {band['min']}%+" for band in scoring.get("bands") or []
    )
    return (
        '<div class="rules"><div class="scroll"><table><thead><tr><th>Item</th><th>Category</th><th>Marks</th></tr></thead>'
        f'<tbody>{rows}</tbody></table></div><div class="card"><ul>{notes}'
        "<li>A passed item earns all its marks, a partial one the share that passed, a failed one none.</li>"
        "<li>An item that does not apply to the project (n/a) leaves the total, so totals differ between learners.</li>"
        f"<li>Bands by percent of the marks: {_text(bands)}.</li>"
        "<li>Not checked means the job for that item stopped before it gave a result. It counts 0 on the scoreboard but is not a judgement of the work.</li>"
        "</ul></div></div>"
    )


def page(data: dict[str, Any]) -> str:
    learners = list(data.get("learners") or [])
    title = f"{data.get('title')} · {data.get('week')} · report for the trainer"
    run = str(data.get("run") or "")
    head = (
        f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{_text(title)}</title><script>document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'</script>"
        f"<style>{_base_css()}{CSS}{report_tools.CSS}</style></head><body><main>"
        f'<h1>{_text(title)}</h1><p class="sub">From the check run of {_text(str(data.get("updated", ""))[:10])}'
        + (
            f' (<a href="{_text(run)}">open the run</a>)'
            if run.startswith("https://")
            else ""
        )
        + ".</p>"
    )
    if not learners:
        return head + "<p>No learner has been checked yet.</p></main></body></html>"
    sections = [
        _stats(data, learners),
        report_tools.toolbar(data),
        "<h2>Who did which project</h2>" + _projects(data, learners),
        "<h2>Ranking</h2>" + _ranking(data, learners),
        "<h2>Marks by item</h2>" + _matrix(data, learners),
        '<h2>Where the group is weak</h2><p class="sub">Average share of the marks, on learners where the item was checked.</p>'
        + _weak(data, learners),
        "<h2>Each learner</h2>"
        + "".join(_learner(data, learner) for learner in _ranked(learners)),
        "<h2>How marks are given</h2>" + _rules(data),
    ]
    return (
        head
        + "".join(sections)
        + "</main>"
        + report_tools.script(data)
        + "</body></html>"
    )
