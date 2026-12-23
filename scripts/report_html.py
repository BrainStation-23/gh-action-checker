"""The trainer's report as one self-contained HTML page, built from the same site.json as REPORT.md: overview,
who did which project, ranking, marks by item, weak items, and every learner in full detail (each check and
each of its parts). No outside files, fonts or scripts, so it opens anywhere, light or dark."""

from __future__ import annotations

from html import escape
from pathlib import Path
from typing import Any

import json
import re

import report_tools
import report_look
import scoring as marking
import summary

STATUS = {
    "pass": "Pass",
    "partial": "Partial",
    "fail": "Fail",
    "missing": "Not checked",
    "na": "n/a",
}
ICON_PATHS = {
    "pass": "M5 12.5l4.5 4.5L19 7.5",
    "partial": "M6 12h12",
    "fail": "M7 7l10 10M17 7L7 17",
    "missing": "M12 6.5v7M12 17.5v.01",
    "na": "M8 12h8",
}
LINE_ICONS = {
    "repo": "M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h12M9 7h6",
    "branch": "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9",
    "external": "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
    "page": "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
    "users": "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
    "trophy": "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
    "grid": "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    "alert": "M12 3l9.5 17h-19zM12 10v4M12 17.5v.01",
    "user": "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    "scale": "M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z",
    "sum": "M18 6V4H6l6 8-6 8h12v-2",
    "wrench": "M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-4-4 8-8zM9.3 14.7L3 21",
    "list": "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
    "back": "M19 12H5M11 18l-6-6 6-6",
    "next": "M5 12h14M13 6l6 6-6 6",
    "aidlc": "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 15l2 2 4-4",
    "lint": "M4 20l10-10M14 4l1.5 3L19 8.5 15.5 10 14 13l-1.5-3L9 8.5 12.5 7z",
    "test": "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9",
    "security": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
    "docker": "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
    "quality": "M4 18a8 8 0 1 1 16 0M12 18l4-6M4 18h2M18 18h2",
    "sonar": "M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 12v.01",
    "search": "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
    "close": "M6 6l12 12M18 6L6 18",
    "download": "M12 4v11M7 10l5 5 5-5M5 20h14",
    "sun": "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    "moon": "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    "done": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6",
    "folder": "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    "percent": "M19 5L5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "layers": "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5",
    "flag": "M5 21V4M5 4h11l-2 4 2 4H5",
    "info": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01",
    "clock": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    "star": "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
    "code": "M8 7l-5 5 5 5M16 7l5 5-5 5",
    "stack": "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5",
    "commit": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 12h6M15 12h6",
    "copy": "M8 8h13v13H8zM4 16V5a1 1 0 0 1 1-1h11",
    "architecture": "M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6M9 11h.01M15 11h.01",
    "home": "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
    "globe": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18",
    "route": "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16",
    "sign": "M12 3v18M5 5h12l3 3-3 3H5zM19 13H7l-3 3 3 3h12",
    "paper": "M7 3h8l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
    "play": "M8 5v14l11-7z",
    "retry": "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
    "server": "M4 3h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 13h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM6 7h.01M6 17h.01",
    "chart": "M4 20V10M10 20V4M16 20v-7M22 20H2",
}
CHECK_TITLES = {
    "aidlc": "AI-DLC, BMAD and docs",
    "lint": "Lint, by linter",
    "architecture": "Architecture and implementation",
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
box-shadow:var(--sh-sm)}
.card{padding:var(--pad)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--gap);margin-top:var(--s6)}
.stat b{display:block;font-size:30px;font-weight:600;letter-spacing:-.03em;line-height:1.15}
.stat b.small{font-size:17px;padding-top:8px}.stat span{color:var(--ink-3);font-size:13px}
.lead{background:radial-gradient(80% 100% at 0% 0%,var(--accent-soft),transparent 65%),var(--pane-hi)}
.stopped{margin:var(--gap) 0 0;padding:0;overflow:hidden}
.stopped header{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;padding:var(--s4) var(--pad)}
.stopped .tone{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--miss-bg);color:var(--miss)}
.stopped h3{margin:0;font-size:15px;font-weight:600;letter-spacing:-.01em}
.stopped header p{margin:2px 0 0;color:var(--ink-2);font-size:13.5px;line-height:1.5;max-width:62ch}
.ava-stack{display:flex;padding-left:8px}.ava-stack .ava{margin-left:-8px;box-shadow:0 0 0 2px var(--chrome-solid)}
.ava.more{background:var(--well);color:var(--ink-2);font-size:11px}
.stopped ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.stopped li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:10px var(--pad)}
.stopped li+li{border-top:1px solid var(--line)}
.stopped li .named{color:var(--ink);font-size:14px}.stopped li .named b{font-weight:560}
.chip.item{gap:7px;padding-left:3px;background:var(--well);color:var(--ink-2);font-weight:560}.chip.item .it-tile{width:20px;height:20px}
th.cell .it-tile{display:grid;margin:0 auto 6px}.stopped li .named:hover b{color:var(--accent-ink)}
@media (max-width:640px){.stopped header{grid-template-columns:auto minmax(0,1fr)}.ava-stack{grid-column:1/-1;justify-self:start}}
.warn{margin:var(--gap) 0 0;background:var(--miss-bg);color:var(--miss);border-radius:var(--r-well);padding:var(--s3) var(--s4);font-size:14px}
.projects{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--gap)}
.projects ul{list-style:none;padding:0;margin:var(--s3) 0 0;display:grid;gap:var(--s3)}
.projects li small{color:var(--ink-3)}.empty{color:var(--ink-3);font-size:14px;margin:var(--s3) 0 0}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:760px;font-size:13.5px}.parts{min-width:0}
th,td{padding:11px 14px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
thead th{border-top:0;color:var(--ink-3);font-weight:600;font-size:12px;white-space:nowrap}
tbody tr{transition:background-color var(--quick) ease}tbody tr:hover{background:var(--well)}
.chip{display:inline-flex;align-items:center;gap:6px;padding:2px 10px 2px 4px;border-radius:999px;font-size:12px;font-weight:650;white-space:nowrap}
.pass{color:var(--pass);background:var(--pass-bg)}.partial{color:var(--part);background:var(--part-bg)}
.fail{color:var(--fail);background:var(--fail-bg)}.missing{color:var(--miss);background:var(--miss-bg)}.na{color:var(--na);background:var(--na-bg)}
.meter{display:flex;align-items:center;gap:10px;min-width:160px}.meter i{flex:1;height:6px;border-radius:9px;background:var(--well);overflow:hidden}
.meter i::before{content:"";display:block;height:100%;width:var(--v);background:var(--tone,var(--accent));border-radius:9px}
.cell{text-align:center;font-weight:650;white-space:nowrap}.cell small{display:block;font-weight:400;font-size:11px;opacity:.75}
td.cell.pass,td.cell.partial,td.cell.fail,td.cell.missing,td.cell.na{background-clip:padding-box}
.ico{display:inline-grid;place-items:center;flex:none;width:18px;height:18px;border-radius:50%;color:#fff}
.ico svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.ico.pass{background:var(--pass-fill)}.ico.partial{background:var(--part-fill);color:var(--on-part)}
.ico.fail{background:var(--fail-fill)}.ico.missing{background:var(--miss-fill)}.ico.na{background:var(--na-fill);color:var(--na)}
.chip .ico{width:16px;height:16px}.chip .ico svg{width:10px;height:10px}
.mk{display:inline-flex;align-items:center;gap:7px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.legend{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 var(--s3)}
td.cell.pass{background:var(--pass-bg)}td.cell.partial{background:var(--part-bg)}td.cell.fail{background:var(--fail-bg)}
td.cell.missing{background:var(--miss-bg)}td.cell.na{background:transparent;color:var(--na)}
.li{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;vertical-align:-3px}
h2.ih{display:flex;align-items:center;gap:10px}h2.ih .li{width:22px;height:22px;color:var(--accent-ink);stroke-width:1.8}
h3.ih{display:flex;align-items:center;gap:8px;margin:0}h3.ih .li{width:18px;height:18px;color:var(--ink-2)}
a.repo{display:inline-flex;align-items:center;gap:6px;font-size:13px;text-underline-offset:3px}a.repo .li:last-child{width:13px;height:13px;opacity:.7}
.repo-row{margin-top:4px;display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.weak{display:grid;gap:var(--s4)}.weak .row{display:grid;grid-template-columns:220px 1fr 200px;gap:var(--s4);align-items:center}
details.learner{margin-bottom:var(--s3)}
details.learner>summary{list-style:none;cursor:pointer;padding:var(--s4) var(--pad);display:grid;grid-template-columns:1fr auto;gap:6px 16px;align-items:center}
details.learner>summary::-webkit-details-marker{display:none}
details.learner>summary::after{content:"";grid-column:2;width:9px;height:9px;border-right:2px solid var(--ink-3);border-bottom:2px solid var(--ink-3);
transform:rotate(45deg);justify-self:end;transition:transform var(--base) var(--ease)}
details.learner[open]>summary::after{transform:rotate(225deg)}
details.learner[open]>summary{border-bottom:1px solid var(--line)}
.who small{color:var(--ink-3);display:block;margin-top:2px;font-size:12.5px}.score{text-align:right;grid-row:1;grid-column:3}
.score b{font-size:22px;font-weight:600}
details.learner>summary{grid-template-columns:auto minmax(0,1fr) auto 16px}details.learner>summary::after{grid-column:4}
.named{display:inline-flex;align-items:center;gap:10px}.named b{min-width:0}
.body{padding:var(--s4) var(--pad) var(--pad);display:grid;gap:var(--s5)}.body .scroll{box-shadow:none;background:var(--well);border:0;border-radius:var(--r-well)}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.label{font-size:12px;color:var(--ink-3);font-weight:650;margin:0 0 var(--s2);text-transform:uppercase;letter-spacing:.06em}
.detail{color:var(--ink-2);font-size:13px}.parts td:first-child{white-space:nowrap;width:1%}
.rules{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:var(--gap);align-items:start}.rules table{min-width:0}.with-ico{display:inline-flex;align-items:center;gap:10px}.rules ul{margin:0;padding-left:18px;color:var(--ink-2);font-size:14px}
.body>*,.who{min-width:0}details.learner{overflow:hidden}
@media (max-width:820px){details.learner>summary{grid-template-columns:auto minmax(0,1fr) 16px;align-items:start}details.learner>summary::after{grid-column:3}.score{grid-row:2;grid-column:2;text-align:left}details.learner .ava.lg{--size:44px}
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


def _icon(status: str) -> str:
    path = ICON_PATHS.get(status, ICON_PATHS["na"])
    return f'<i class="ico {_text(status)}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="{path}"/></svg></i>'


def _line(name: str) -> str:
    return f'<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="{LINE_ICONS[name]}"/></svg>'


def _h2(name: str, text: str, anchor: str = "") -> str:
    target = f' id="{_text(anchor)}"' if anchor else ""
    return f'<h2 class="ih"{target}>{_line(name)}{_text(text)}</h2>'


def _repo(learner: dict[str, Any]) -> str:
    """The learner's repo at the checked commit, in a new tab, with the branch and commit the checker read."""
    repo = str(learner.get("repo") or "")
    if not repo:
        return "-"
    commit = str(learner.get("commit") or "")
    branch = str(learner.get("branch") or "")
    url = f"https://github.com/{repo}" + (f"/tree/{commit}" if commit else "")
    pills = ""
    if branch:
        pills += (f'<a class="pill" href="https://github.com/{_text(repo)}/tree/{_text(branch)}" target="_blank" rel="noopener noreferrer" '
                  f'data-tip="The branch the checker read; opens its latest state">{_line("branch")}{_text(branch)}</a>')
    if commit:
        pills += f'<span class="pill" data-tip="The commit the checker read">{_line("commit")}{_text(commit)}</span>'
    return (
        f'<span class="repo-set"><a class="repo" href="{_text(url)}" target="_blank" rel="noopener noreferrer" data-tip="Open the repo at the checked commit in a new tab">'
        f'{_line("repo")}<span>{_text(repo)}</span>{_line("external")}</a>{pills}</span>'
    )


STACK_ICONS = json.loads((Path(__file__).resolve().parent / "web" / "stack-icons.json").read_text(encoding="utf-8"))["stacks"]
HEX = re.compile(r"^[0-9a-fA-F]{6}$")


def _stack_logo(stack: str) -> str:
    mark = STACK_ICONS.get(stack)
    if not mark:
        return f'<span class="stk-logo plain" aria-hidden="true">{_line("code")}</span>'
    hex_value = mark["hex"] if HEX.match(str(mark.get("hex", ""))) else "888888"
    value = int(hex_value, 16)
    light = 0.2126 * (value >> 16) + 0.7152 * ((value >> 8) & 255) + 0.0722 * (value & 255)
    if mark.get("text"):
        return f'<span class="stk-logo word" style="--brand:#{hex_value}" aria-hidden="true">{_text(mark["text"])}</span>'
    kind = "stroke" if mark.get("stroke") else ""
    return (
        f'<span class="stk-logo{" ink" if light < 40 else ""}" style="--brand:#{hex_value}" aria-hidden="true">'
        f'<svg class="{kind}" viewBox="0 0 24 24"><path d="{_text(mark["path"])}"/></svg></span>'
    )


def _stacks(learner: dict[str, Any], compact: bool = False) -> str:
    """Each stack of the learner as its logo, name and folder; compact shows the logos only."""
    chips = []
    for part in learner.get("stacks") or []:
        stack, path = str(part.get("stack", "")), str(part.get("path", ""))
        title = STACK_ICONS.get(stack, {}).get("title", stack)
        where = f" in {path}/" if path and path != "." else ""
        name = "" if compact else f"<span>{_text(stack)}</span>" + (f"<small>{_text(path)}</small>" if where else "")
        chips.append(f'<span class="stk{" compact" if compact else ""}" data-tip="{_text(title + where)}">{_stack_logo(stack)}{name}</span>')
    return f'<span class="stk-row">{"".join(chips)}</span>' if chips else '<span class="detail">-</span>'


def _chip(status: str, label: str | None = None) -> str:
    return f'<span class="chip {_text(status)}">{_icon(status)}{_text(label or STATUS.get(status, status))}</span>'


LEGEND_TIPS = {
    "pass": "Passed in full: every mark of the item",
    "partial": "Some parts passed: marks × the share of parts passed, a partial part counting half",
    "fail": "Ran and did not pass: 0",
    "missing": "No result (the run stopped or a tool crashed): 0 until it is re-run",
    "na": "Not checked for this project: earns 0, never fails anyone",
}


def _legend() -> str:
    return '<p class="legend">' + "".join(
        f'<span data-tip="{_text(tip)}" tabindex="0">{_chip(status)}</span>' for status, tip in LEGEND_TIPS.items()
    ) + "</p>"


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
        ("users", str(count), "learners checked"),
        ("flag", f"{passed} of {count}", "passed"),
        ("percent", f"{average:.1f}%", "average score"),
        ("layers", spread or "-", "bands"),
    ]
    html = '<div class="stats">' + "".join(
        f'<div class="card stat{" lead" if label == "average score" else ""}">{_line(icon)}<b class="num{" small" if len(value) > 9 else ""}">{_text(value)}</b><span>{_text(label)}</span></div>'
        for icon, value, label in cards
    )
    html += "</div>"
    stopped = [learner for learner in learners if summary._stopped(learner)]
    if stopped:
        html += _stopped_notice(data, stopped)
    return html


def _stopped_notice(data: dict[str, Any], stopped: list[dict[str, Any]]) -> str:
    """Who the run did not finish, one row each with the items it never reached, under a stack of their avatars."""
    titles = {str(item.get("key")): str(item.get("short") or item.get("title") or item.get("key")) for item in (data.get("scoring") or {}).get("items") or []}
    shown = stopped[:5]
    stack = "".join(report_look.avatar(str(one["name"]), str(one.get("repo") or ""), "sm") for one in shown)
    if len(stopped) > len(shown):
        stack += f'<span class="ava sm more" aria-hidden="true">+{len(stopped) - len(shown)}</span>'
    rows = "".join(
        f'<li><a class="named" href="learner.html?id={_text(one["id"])}">{report_look.avatar(str(one["name"]), str(one.get("repo") or ""), "sm")}'
        f'<b>{_text(one["name"])}</b></a><span class="tags">'
        + "".join(f'<span class="chip item">{report_look.item_icon(str(mark.get("key")))}{_text(titles.get(str(mark.get("key")), str(mark.get("key"))))}</span>' for mark in summary._stopped(one))
        + "</span></li>"
        for one in stopped
    )
    count = len(stopped)
    return (
        f'<section class="card stopped" aria-labelledby="stopped-title"><header><span class="tone">{_line("clock")}</span>'
        f'<div><h3 id="stopped-title">Not fully checked</h3><p>{count} learner{"s" if count != 1 else ""}: the run stopped before these items. '
        "They count 0 on the scoreboard but say nothing about the work. Re-run before judging.</p></div>"
        f'<span class="ava-stack">{stack}</span></header><ul>{rows}</ul></section>'
    )


def _projects(data: dict[str, Any], learners: list[dict[str, Any]]) -> str:
    cards = []
    for key in data.get("projects") or {}:
        inside = [learner for learner in learners if learner.get("project") == key]
        number = str(key).rsplit("-", 1)[-1]
        rows = "".join(
            f'<li data-row="{_text(learner["id"])}"><a class="name" href="learner.html?id={_text(learner["id"])}">{report_look.avatar(str(learner["name"]), str(learner.get("repo") or ""), "sm")}<b>{_text(learner["name"])}</b></a>{_stacks(learner)}'
            f'<div class="repo-row">{_repo(learner)}</div></li>'
            for learner in sorted(inside, key=lambda learner: learner["name"])
        )
        body = (
            f"<ul>{rows}</ul>"
            if rows
            else '<p class="empty">Nobody chose this project.</p>'
        )
        cards.append(
            f'<div class="card"><h3 class="ih">{_line("folder")}Project {_text(number)}: {_text(summary._project(data, key))}</h3>'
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
            f' {_chip("missing", f"{stopped} not checked")}'
            if stopped
            else ""
        )
        result = (
            _chip("pass", "Passed")
            if learner.get("passed")
            else _chip("fail", "Not yet")
        )
        needs = _needs(learner)
        rows.append(
            f'<tr data-row="{_text(learner["id"])}"><td class="num">{place}</td><td><a class="named" href="learner.html?id={_text(learner["id"])}">{report_look.avatar(str(learner["name"]), str(learner.get("repo") or ""), "sm")}<b>{_text(learner["name"])}</b></a>'
            f'<div class="repo-row">{_repo(learner)}</div></td>'
            f"<td>{_text(summary._project(data, str(learner.get('project', ''))).split(' with ')[0])}</td>"
            f"<td>{_meter(float(learner.get('percent', 0)), _band_tone(data, str(learner.get('band'))))}"
            f'<small class="num">{summary._number(learner.get("earned"))} / {summary._number(learner.get("total"))}</small></td>'
            f'<td>{_text(learner.get("band"))}</td><td class="num">{fair}</td><td>{result}</td><td>{needs}</td></tr>'
        )
    head = "<tr><th>#</th><th>Learner</th><th>Project</th><th>Score</th><th>Band</th><th>On what was checked</th><th>Result</th><th>Still needed</th></tr>"
    return f'<div class="scroll"><table data-table="learners"><thead>{head}</thead><tbody>{"".join(rows)}</tbody></table></div>'


def _needs(learner: dict[str, Any]) -> str:
    names = learner.get("needs") or []
    if not names:
        return '<span class="detail">-</span>'
    return '<div class="needs">' + "".join(_chip("fail", str(name)) for name in names) + "</div>"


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
        f'<th class="cell">{report_look.item_icon(str(item.get("key")))}{_text(item.get("short") or item["title"])}<small>of {summary._number(item["marks"])}</small></th>'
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
            cells.append(
                f'<td class="cell {status}" data-tip="{_text(tip)}"><span class="mk">{_icon(status)}{value}</span>'
                f'<span class="sr">{STATUS.get(status, status)}</span></td>'
            )
        rows.append(
            f'<tr data-row="{_text(learner["id"])}"><td><a class="named" href="learner.html?id={_text(learner["id"])}">{report_look.avatar(str(learner["name"]), str(learner.get("repo") or ""), "sm")}<span>{_text(learner["name"])}</span></a></td>{"".join(cells)}'
            f'<td class="cell num"><b>{summary._number(learner.get("earned"))}</b><small>of {summary._number(learner.get("total"))}</small></td></tr>'
        )
    return (
        f'<div class="scroll"><table class="matrix" data-table="learners"><thead><tr><th>Learner</th>{head}<th class="cell">Total</th></tr></thead>'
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


def _extra(extra: list[str]) -> str:
    return f'<p class="extra">{" · ".join(extra)}</p>' if extra else ""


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
            f'<td>{report_look.reasons(part.get("detail"))}{_extra(extra)}</td></tr>'
        )
    return (
        f'<table class="parts"><tbody>{"".join(rows)}</tbody></table>' if rows else ""
    )


def _learner(data: dict[str, Any], learner: dict[str, Any]) -> str:
    """The card's head is drawn here; its body comes from learners/<id>.json the first time it opens."""
    head = (
        f'<summary>{report_look.avatar(str(learner["name"]), str(learner.get("repo") or ""), "lg")}<div class="who"><h3>{_text(learner["name"])}</h3><small>{_line("folder")}'
        f"{_text(summary._project(data, str(learner.get('project', ''))))}</small>{_stacks(learner)}"
        f"<div class=\"repo-row\">{_repo(learner)}</div></div>"
        f'<div class="score"><b class="num">{_text(learner.get("percent"))}%</b> {_text(learner.get("band"))}<br>'
        f"{_chip('pass', 'Passed') if learner.get('passed') else _chip('fail', 'Not passed yet')}</div></summary>"
    )
    identity = _text(learner["id"])
    return (
        f'<details class="learner" id="{identity}" data-row="{identity}">{head}'
        f'<div class="body" data-lazy="{identity}">{report_look.skeleton("card")}</div></details>'
    )


def _rules(data: dict[str, Any]) -> str:
    scoring = data["scoring"]
    categories = scoring.get("categories") or {}
    rows = "".join(
        f"<tr><td><span class=\"with-ico\">{report_look.item_icon(str(item.get('key')))}{_text(item['title'])}</span></td><td>{_text(categories.get(item['category'], {}).get('title', item['category']))}</td>"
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
        '<div class="rules"><div class="scroll"><table data-table="items"><thead><tr><th>Item</th><th>Category</th><th>Marks</th></tr></thead>'
        f'<tbody>{rows}</tbody></table></div><div class="card"><ul><li><b>To pass:</b> {_text(marking.pass_text(scoring))}.</li>{notes}'
        "<li>A passed item earns all its marks, a partial one the share that passed, a failed one none.</li>"
        "<li>The total is always 100, each item worth its listed marks. An item that does not apply to the project (n/a) earns 0 and never fails anyone.</li>"
        f"<li>Bands by percent of the marks: {_text(bands)}.</li>"
        "<li>Not checked means the job for that item stopped before it gave a result. It counts 0 on the scoreboard but is not a judgement of the work.</li>"
        "</ul></div></div>"
    )


def page(data: dict[str, Any]) -> str:
    import report_learner  # the learner module builds on this one, so it is loaded here, not at the top

    learners = list(data.get("learners") or [])
    title = f"{data.get('title')} · {data.get('week')} · report for the trainer"
    run = str(data.get("run") or "")
    head = (
        f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{_text(title)}</title>{report_look.head('../../')}"
        f"<style>{_base_css()}{CSS}{report_tools.CSS}{report_learner.CSS}{report_look.CSS}</style></head><body>"
        f"{report_look.nav('../../', 'report', str(data.get('key', '')), _line)}<main>"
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
    jumps = (("projects", "users", "Projects"), ("stacks", "layers", "Stacks"), ("ranking", "trophy", "Ranking"),
             ("marks", "grid", "Marks"), ("weak", "alert", "Weak spots"), ("learners", "user", "Learners"), ("rules", "scale", "Rules"))
    sections = [
        _stats(data, learners),
        report_look.jumps(jumps, _line),
        report_tools.toolbar(data, _line),
        _h2("users", "Who did which project", "projects") + _projects(data, learners),
        _h2("layers", "Stacks in use", "stacks") + '<p class="sub">How many learners built with each stack.</p>'
        + f'<div class="card chart" data-stack-chart aria-busy="true">{report_look.skeleton("bars")}</div>',
        _h2("trophy", "Ranking", "ranking") + _ranking(data, learners),
        _h2("grid", "Marks by item", "marks") + _legend() + _matrix(data, learners),
        _h2("alert", "Where the group is weak", "weak") + '<p class="sub">Average share of the marks, on learners where the item was checked.</p>'
        + _weak(data, learners),
        _h2("user", "Each learner", "learners")
        + "".join(_learner(data, learner) for learner in _ranked(learners)),
        _h2("scale", "How marks are given", "rules") + _rules(data),
    ]
    return (
        head
        + "".join(sections)
        + "</main>"
        + report_tools.script(data)
        + report_learner.bundle({"mode": {"static": False, "report": "REPORT.html"}, "icons": report_learner.icons()},
                                report_learner.REPORT_PART)
        + report_look.scripts()
        + "</body></html>"
    )
