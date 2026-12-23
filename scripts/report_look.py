"""The trainer reports' look, shared by REPORT.html and each learner's page: the site's own typeface, liquid glass on
a still, lit ground, one soft offset shadow per pane, a frosted tooltip, and reasons set as lists. Motion is one
entrance and transform-only hovers, none while scrolling; no live blur on anything that moves with the page, so
scrolling stays cheap."""

from __future__ import annotations

import re
from html import escape
from pathlib import Path
from typing import Callable

import report_combo

GITHUB_OWNER = re.compile(r"^(?:https?://github\.com/)?([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/")

FONT_FILES = (
    ("Geist", "geist-latin.woff2", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"),
    ("Geist", "geist-latin-ext.woff2", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF"),
    ("Geist Mono", "geist-mono-latin.woff2", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212"),
    ("Geist Mono", "geist-mono-latin-ext.woff2", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+20A0-20C0"),
)


def fonts(prefix: str) -> str:
    """prefix: the path from the page to the repo root, so the page uses the site's own font files."""
    return "".join(
        f'@font-face{{font-family:"{family}";font-style:normal;font-weight:100 900;font-display:swap;'
        f'src:url("{prefix}docs/assets/fonts/{name}") format("woff2");unicode-range:{unicode}}}'
        for family, name, unicode in FONT_FILES
    )


CSS = """
:root{--glass:linear-gradient(160deg,oklch(1 0 0/.72),oklch(1 0 0/.46));--glass-edge:oklch(1 0 0/.7);
--lift:0 1px 2px oklch(.3 .03 262/.06),0 10px 30px -14px oklch(.3 .05 262/.22),0 28px 60px -32px oklch(.35 .08 280/.28);
--lift-hi:0 2px 4px oklch(.3 .03 262/.07),0 14px 30px -14px oklch(.3 .05 262/.28);
--blob-a:oklch(.86 .09 40/.55);--blob-b:oklch(.85 .08 250/.5);--blob-c:oklch(.88 .07 160/.4)}
:root[data-theme=dark]{--glass:linear-gradient(160deg,oklch(1 0 0/.085),oklch(1 0 0/.03));--glass-edge:oklch(1 0 0/.11);
--lift:0 1px 2px oklch(0 0 0/.35),0 10px 24px -12px oklch(0 0 0/.6);
--lift-hi:0 2px 4px oklch(0 0 0/.4),0 14px 30px -12px oklch(0 0 0/.7);
--blob-a:oklch(.45 .12 40/.32);--blob-b:oklch(.42 .12 260/.38);--blob-c:oklch(.45 .1 170/.22)}
html{background:var(--ground)}
body::after{content:"";position:fixed;inset:-10%;z-index:-1;pointer-events:none;transform:translateZ(0);contain:strict;
background:radial-gradient(38% 34% at 12% 8%,var(--blob-a),transparent 70%),radial-gradient(42% 38% at 92% 18%,var(--blob-b),transparent 72%),
radial-gradient(40% 36% at 70% 96%,var(--blob-c),transparent 72%)}
body{font-family:"Geist",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:15px;line-height:1.55;
-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
p,li{text-wrap:pretty}
table,.stat b,.module-stats b,.meterline span,.rank,.count,.pill,time{font-variant-numeric:tabular-nums}
::selection{background:var(--accent-soft);color:var(--ink)}
main{width:min(1200px,100% - 2*clamp(14px,3.4vw,40px))}
h1{font-size:clamp(30px,4.6vw,54px);font-weight:640;letter-spacing:-.032em;line-height:1.06;text-wrap:balance;margin:0 0 14px}
h2,h2.ih{font-size:clamp(19px,1.9vw,23px);font-weight:620;letter-spacing:-.025em;margin:clamp(40px,6vw,72px) 0 var(--s4)}
h3{letter-spacing:-.015em;font-weight:600}
/* Names and labels read as medium, not black: Geist at 700+ looks heavy on screen. */
b,strong{font-weight:580}
.it{width:14px;height:14px;flex:none}
h4{display:flex;align-items:center;gap:8px;margin:0 0 var(--s3);font-size:13.5px;font-weight:650;color:var(--ink-2)}
.sub{font-size:14.5px;line-height:1.55;max-width:72ch;margin:0 0 var(--s4);color:var(--ink-2)}
h2:has(+.sub),h2:has(+.legend){margin-bottom:6px}
.card,.scroll,details.learner{background:var(--glass);border:1px solid var(--glass-edge);box-shadow:var(--lift);border-radius:var(--r-card)}
.body .scroll{background:var(--well);border:0;box-shadow:none}
.card,details.learner{transition:transform var(--base) var(--ease)}
@media (hover:hover){a.card:hover,.stat:hover{transform:translateY(-2px)}}
html.scrolling main{pointer-events:none}
.stats{gap:var(--gap)}
.stat{display:grid;gap:6px;align-content:start}
.stat .li{width:22px;height:22px;color:var(--accent-ink)}
.stat b{font-size:clamp(28px,3.2vw,40px);font-weight:600;letter-spacing:-.035em;line-height:1.05}
.stat b.small{font-size:clamp(15px,1.5vw,18px);letter-spacing:-.01em;line-height:1.35;padding-top:4px}
.lead{background:radial-gradient(90% 120% at 0% 0%,var(--accent-soft),transparent 62%),var(--glass)}
.warn{display:flex;gap:10px;align-items:flex-start;border:0;box-shadow:none}.warn .li{margin-top:2px}

.field{position:relative;display:flex;flex:1 1 220px}.field .li{position:absolute;left:12px;top:50%;translate:0 -50%;color:var(--ink-3);pointer-events:none}
.field input{padding-left:36px!important;width:100%}
.tools button{display:inline-flex;align-items:center;gap:7px}
table{font-variant-numeric:tabular-nums}
thead th{font-size:11.5px;letter-spacing:.02em}
.meter i::before{transform-origin:left;animation:grow var(--page) var(--ease-out) both}
.why{margin:0;padding:0;list-style:none;display:grid;gap:6px;color:var(--ink-2);font-size:13px;line-height:1.5}
.why li{display:grid;grid-template-columns:8px minmax(0,1fr);gap:8px;overflow-wrap:anywhere}.why li::before{content:"";width:5px;height:5px;margin-top:.55em;border-radius:50%;background:var(--line-2)}
.why b{color:var(--ink);font-weight:620}
.toks{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.toks code{font-size:11.5px;padding:1px 7px;white-space:normal;overflow-wrap:anywhere}
table.marks{min-width:620px}table.marks td:nth-child(3){white-space:nowrap}table.marks td:nth-child(2){min-width:120px}
table.marks td:last-child{min-width:300px}
.needs{display:flex;flex-wrap:wrap;gap:6px;min-width:0;max-width:100%}
td:has(>.needs){min-width:min(340px,70vw)}
.needs .chip{white-space:normal;overflow-wrap:anywhere;max-width:100%;min-width:0;border-radius:14px;line-height:1.35;padding-block:3px}
.needs .chip .ico{flex:none}
.stat{min-width:0}
.tip{position:fixed;z-index:50;max-width:min(340px,calc(100vw - 24px));padding:9px 12px;border-radius:12px;pointer-events:none;
font-size:12.5px;line-height:1.45;color:var(--ink);background:color-mix(in oklch,var(--chrome-solid) 90%,transparent);border:1px solid var(--glass-edge);box-shadow:var(--lift-hi);
opacity:0;translate:0 4px;
transition:opacity var(--quick) ease,translate var(--quick) var(--ease)}
.tip.on{opacity:1;translate:0 0}
a[data-tip]{cursor:pointer}
details.learner,.check,.scroll,.chart,.projects>.card{content-visibility:auto;contain-intrinsic-size:auto 160px}
details.learner[open]{contain-intrinsic-size:auto 900px}
details.learner>.body{animation:fade var(--base) var(--ease-out)}
main>*{animation:rise var(--page) var(--ease-out) both}
main>:nth-child(n+4){animation:none}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@keyframes fade{from{opacity:0}}
@keyframes grow{from{transform:scaleX(0)}}
.projects li{display:grid;gap:4px}.projects a.name{display:inline-flex;align-items:center;gap:8px;color:var(--ink)}
.projects a.name:hover{color:var(--accent-ink)}.projects li small{display:inline-flex;align-items:center;gap:7px}
.projects li+li{padding-top:var(--s3);border-top:1px solid var(--line)}
h3.ih{align-items:flex-start;line-height:1.35}h3.ih .li{color:var(--accent-ink);margin-top:2px}
.projects{align-items:start}
table.matrix td:first-child{min-width:190px}
table.calc td:nth-child(3){white-space:normal;min-width:130px}

@media (max-width:560px){.top nav{width:100%;justify-content:space-between}.top nav a{max-width:48%}}
code .li{width:12px;height:12px;margin-right:4px;vertical-align:-2px;opacity:.7}
.extra{margin:6px 0 0;color:var(--ink-3);font-size:12px}
a.repo.more{font-weight:650;padding:8px 14px 8px 12px;border-radius:999px;background:var(--accent-soft);color:var(--accent-ink);
transition:transform var(--quick) var(--press),background-color var(--quick) ease}
a.repo.more:hover{transform:translateX(2px)}a.repo.more .li:last-child{transition:transform var(--base) var(--ease)}
a.repo.more:hover .li:last-child{transform:translateX(3px)}
a,a:hover,a:focus-visible{text-decoration:none}
.repo-set{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px}
a.repo{transition:color var(--quick) ease}a.repo .li:last-child{transition:transform var(--base) var(--ease)}
a.repo:hover .li:last-child{transform:translate(2px,-2px)}
.pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px 2px 7px;border-radius:999px;font:560 11.5px/1.6 var(--mono);
color:var(--ink-2);background:var(--well);white-space:nowrap;transition:transform var(--quick) var(--press),background-color var(--quick) ease,color var(--quick) ease}
.pill .li{width:12px;height:12px;opacity:.75}
a.pill:hover{color:var(--accent-ink);background:var(--accent-soft);transform:translateY(-1px)}a.pill:active{transform:scale(.96)}
.legend [data-tip]{border-radius:999px;outline-offset:0}
td.cell{transition:filter var(--quick) ease}td.cell:hover{filter:brightness(.96) saturate(1.2)}
:root[data-theme=dark] td.cell:hover{filter:brightness(1.18)}
details.learner>summary{transition:background-color var(--quick) ease}details.learner>summary:hover{background:color-mix(in oklch,var(--ink) 3%,transparent)}
.score b{font-size:clamp(24px,2.6vw,30px);letter-spacing:-.03em}
.problem{display:flex;gap:12px;align-items:flex-start;padding:var(--s4) var(--s5)}.problem p{margin:0}.problem .li{margin-top:3px;width:18px;height:18px}
.problem .hint{margin-top:8px;color:var(--ink-2);font-size:13px}.problem code{color:var(--ink)}
.pick{list-style:none;margin:0;padding:0;display:grid;gap:var(--s3);grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
.title-row{display:flex;align-items:center;gap:16px;margin:0 0 14px}.title-row h1{margin:0}
.pick-card{display:grid;grid-template-columns:auto auto 1fr auto auto;gap:14px;align-items:center;padding:var(--s4) var(--s5);color:var(--ink)}
.pick-card:hover{color:var(--ink)}.pick-card .li:last-child{color:var(--ink-3);transition:transform var(--base) var(--ease)}
.pick-card:hover .li:last-child{transform:translateX(3px);color:var(--accent-ink)}
.pick-rank{font-size:12px;color:var(--ink-3)}.pick-name{display:grid;gap:2px;min-width:0}
.pick-name small{color:var(--ink-3);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pick-score{font-weight:600;letter-spacing:-.02em}
.sk{display:block;position:relative;overflow:hidden;border-radius:8px;background:var(--well);height:12px}
.sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);will-change:transform;
background:linear-gradient(90deg,transparent,color-mix(in oklch,var(--ink) 8%,transparent),transparent);animation:shimmer 1.4s var(--ease-out) infinite}
@keyframes shimmer{to{transform:translateX(100%)}}
.sk-h1{height:clamp(32px,4.4vw,50px);width:min(520px,80%);border-radius:12px;margin:8px 0 16px}
.sk-title{height:18px;width:42%;margin-bottom:14px}.sk-line{width:92%;margin-bottom:10px}.sk-line.short{width:58%}
.sk-num{height:34px;width:46%;margin:10px 0}.sk-row{height:44px;border-radius:12px;margin-bottom:8px}
.sk-card{display:grid;align-content:start}.sk-stack{display:grid;gap:var(--gap)}
.retry{display:inline-flex;align-items:center;gap:7px;justify-self:start;font:inherit;font-size:13px;font-weight:600;color:var(--ink);
background:var(--well);border:0;border-radius:999px;padding:8px 14px;cursor:pointer;transition:transform var(--quick) var(--press)}
.retry:active{transform:scale(.96)}
/* Outage card, after the app's Shell Console card: tinted lead mark, steps with marks, fix command, draining ring. */
.outage{position:relative;max-width:36rem;margin:clamp(24px,7vh,72px) auto var(--s6);padding:clamp(24px,4vw,36px) clamp(20px,4vw,32px);
text-align:center;border-radius:var(--r-card);background:var(--glass);border:1px solid var(--glass-edge);box-shadow:var(--lift-hi);
animation:rise .5s cubic-bezier(.16,1,.3,1) both}
@keyframes rise{from{opacity:0;transform:translateY(14px) scale(.985)}}
.outage .lead{--tone-bg:var(--fail-bg);--tone-fg:var(--fail);display:inline-grid;place-items:center;width:60px;height:60px;margin-bottom:var(--s4);
border-radius:18px;background:var(--tone-bg);color:var(--tone-fg)}
.outage .lead .li{width:28px;height:28px;stroke-width:1.7}
.outage.tone-data .lead,.outage.tone-address .lead{--tone-bg:var(--part-bg);--tone-fg:var(--part)}
.outage.tone-pick .lead{--tone-bg:var(--accent-soft);--tone-fg:var(--accent-ink)}
.outage .lead{position:relative;isolation:isolate}.outage.tone-offline .lead::after{content:"";position:absolute;inset:0;border-radius:inherit;
background:var(--tone-bg);z-index:-1;animation:beacon 2.4s ease-out 6}
@keyframes beacon{from{opacity:.9;transform:scale(1)}70%,to{opacity:0;transform:scale(1.45)}}
.outage h1{font-size:clamp(22px,3vw,28px);letter-spacing:-.02em;line-height:1.15;margin:0}
.outage .why{margin:10px auto 0;max-width:30rem;color:var(--ink-2);font-size:14.5px;line-height:1.55}
.steps{list-style:none;margin:var(--s5) 0 0;padding:0;border-radius:18px;background:var(--well);text-align:start;overflow:hidden}
.step{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:12px 16px;font-size:14px;
animation:rise .45s cubic-bezier(.16,1,.3,1) both}
.step+.step{border-top:1px solid var(--line)}
.step:nth-child(2){animation-delay:70ms}.step:nth-child(3){animation-delay:140ms}.step:nth-child(4){animation-delay:210ms}
.step-label{font-weight:600;min-width:0;overflow-wrap:anywhere}.step-note{color:var(--ink-3);font-size:12.5px;text-align:end}
.step.bad{background:color-mix(in oklab,var(--fail-bg) 60%,transparent)}.step.bad .step-note{color:var(--fail)}
.step.skip .step-label{color:var(--ink-3);font-weight:500}
.fixcmd{display:flex;align-items:center;gap:10px;margin-top:var(--s4);padding:8px 8px 8px 14px;border-radius:14px;background:var(--well);text-align:start}
.fixcmd>.li{color:var(--ink-3)}.fixcmd code{flex:1;min-width:0;overflow-wrap:anywhere;background:none;padding:0;font-size:12.5px;color:var(--ink)}
.outage .actions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:var(--s5)}
.outage button{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:13.5px;font-weight:600;border:0;border-radius:999px;
padding:10px 18px;cursor:pointer;transition:transform var(--quick) var(--press),filter var(--quick)}
.outage button:hover{filter:brightness(1.06)}.outage button:active{transform:scale(.96)}
.outage .primary{background:var(--accent);color:var(--on-accent);box-shadow:0 6px 18px -8px var(--accent)}
.outage .quiet{background:var(--well);color:var(--ink)}.fixcmd .quiet{padding:6px 12px;font-size:12.5px;background:var(--glass)}
.outage button:focus-visible{outline:2px solid var(--accent);outline-offset:0}
.wait{display:inline-flex;align-items:center;gap:10px;margin-top:var(--s4);color:var(--ink-2);font-size:13px}
@property --sweep{syntax:"<angle>";inherits:false;initial-value:360deg}
.ring{width:22px;height:22px;border-radius:50%;background:conic-gradient(var(--accent) var(--sweep),var(--well) 0);
-webkit-mask:radial-gradient(circle,transparent 6.5px,#000 7px);mask:radial-gradient(circle,transparent 6.5px,#000 7px);
animation:drain var(--wait,15s) linear both}
@keyframes drain{to{--sweep:0deg}}
.outage .rid{display:inline-flex;align-items:center;gap:6px;margin:var(--s4) 0 0;color:var(--ink-3);font-size:12px;font-family:var(--mono)}
.outage .rid .li{width:13px;height:13px}
.outage.checking .lead .li{animation:spin 1s linear infinite}.outage.checking .steps{opacity:.55;transition:opacity .2s}
@keyframes spin{to{transform:rotate(1turn)}}
/* Stacks: each one's own logo on a tint of its colour. */
.stk-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.stk{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 3px;border-radius:999px;background:var(--well);
font-size:12px;font-weight:600;color:var(--ink-2);line-height:1.2}
.stk small{font-weight:500;color:var(--ink-3);font-family:var(--mono);font-size:11px}
.stk.compact{padding:0;background:none}.stk.compact+.stk.compact{margin-left:-4px}
.stk-logo{--brand:var(--ink-2);display:inline-grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;
background:color-mix(in oklab,var(--brand) 15%,var(--chrome-solid));transition:transform var(--quick) var(--press)}
.stk:hover .stk-logo{transform:scale(1.1) rotate(-4deg)}
.stk-logo svg{width:13px;height:13px;fill:var(--brand)}
.stk-logo svg.stroke{fill:none;stroke:var(--brand);stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.stk-logo.word{width:auto;min-width:30px;padding:0 5px;border-radius:7px;background:var(--brand);color:#fff;font:600 8.5px/1 var(--sans,system-ui);letter-spacing:-.01em}.stk-logo.ink{background:var(--well)}.stk-logo.ink svg{fill:var(--ink)}.stk-logo.plain .li{width:13px;height:13px}
:root[data-theme="dark"] .stk-logo svg{fill:color-mix(in oklab,var(--brand) 62%,#fff)}
:root[data-theme="dark"] .stk-logo svg.stroke{fill:none;stroke:color-mix(in oklab,var(--brand) 62%,#fff)}
:root[data-theme="dark"] .stk-logo.ink svg{fill:var(--ink)}
.pick-name .stk-row{margin-top:6px}.who>small{display:inline-flex;align-items:center;gap:6px}.who>small .li{width:13px;height:13px}
/* Bar charts: one bar per row, grown once with a transform. */
.chart{padding:var(--s4) var(--s5)}
.bars{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.bars li{display:grid;grid-template-columns:minmax(130px,230px) 1fr minmax(64px,auto);gap:14px;align-items:center}
.bar-label{display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:560;min-width:0}.bar-label .it-tile{width:24px;height:24px}.bar-label .ico{width:15px;height:15px}
.bar-track{height:10px;border-radius:999px;background:var(--well);overflow:hidden}
.bar{--tone:var(--accent);display:block;height:100%;width:var(--v);border-radius:inherit;
background:linear-gradient(90deg,color-mix(in oklab,var(--tone) 70%,transparent),var(--tone));
transform-origin:left;animation:grow .8s cubic-bezier(.16,1,.3,1) both}
.bars li:nth-child(2) .bar{animation-delay:50ms}.bars li:nth-child(3) .bar{animation-delay:100ms}.bars li:nth-child(4) .bar{animation-delay:150ms}
.bars li:nth-child(5) .bar{animation-delay:200ms}.bars li:nth-child(n+6) .bar{animation-delay:250ms}
@keyframes grow{from{transform:scaleX(0)}}
.bar.pass{--tone:var(--pass-fill)}.bar.partial{--tone:var(--part-fill)}.bar.fail{--tone:var(--fail-fill)}.bar.missing{--tone:var(--miss-fill)}
.bar.brand{--tone:var(--brand)}
.bar-value{font-size:12.5px;color:var(--ink-3);text-align:end;white-space:nowrap}.bar-value b{color:var(--ink);font-size:14px}
.sk-bars{display:grid;gap:14px}.sk-bars .sk{height:12px;margin:0}
details:not([open]) .sk::after{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
@media (prefers-reduced-transparency:reduce){.card,.scroll,details.learner,.tip,.tools{background:var(--chrome-solid);
-webkit-backdrop-filter:none;backdrop-filter:none}body::after{display:none}}
@media (prefers-contrast:more){.card,.scroll,details.learner{border-color:var(--line-2)}}
@media (max-width:820px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}h2,h2.ih{margin-top:44px}}
@media (max-width:560px){
table.calc,table.marks,table.parts{min-width:0}table.calc,table.marks,table.parts,table.calc tbody,table.calc tfoot,table.marks tbody,table.parts tbody{display:block;width:100%}table.calc thead,table.marks thead{display:none}
table.calc tr,table.marks tr{display:grid;grid-template-columns:auto 1fr auto;gap:8px 12px;align-items:center;padding:14px 16px;border-top:1px solid var(--line)}
table.calc tbody tr:first-child,table.marks tbody tr:first-child{border-top:0}
table.calc td,table.marks td,table.parts td{display:block;padding:0;border:0;min-width:0!important}
table.calc td:first-child,table.marks td:last-child{grid-column:1/-1}table.calc tfoot tr{grid-template-columns:1fr auto}
table.calc tfoot td:first-child{grid-column:auto}table.calc td:nth-child(3){color:var(--ink-3);font-size:12.5px}
table.parts tr{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;padding:12px 0;border-top:1px solid var(--line)}
table.parts tr:first-child{border-top:0}table.parts td:last-child{grid-column:1/-1}
.body .scroll table.parts tr{padding:12px 14px}}
@media (max-width:560px){.bars li{grid-template-columns:1fr auto;gap:6px 10px}.bar-track{grid-column:1/-1;grid-row:2}
.step{grid-template-columns:auto 1fr}.step-note{grid-column:2;text-align:start;margin-top:-6px}}
@media (max-width:420px){.stats{gap:10px}.card{padding:16px}.stat b{font-size:26px}.stat b.small{font-size:14px}}
@media print{body::after{display:none}.card,.scroll,details.learner{box-shadow:none;background:#fff}}
"""

# One floating tooltip for the whole page: delegated listeners, positioned on show only, never on scroll.
TIP_JS = """(()=>{const t=document.createElement('div');t.className='tip';t.setAttribute('role','tooltip');t.id='tip';document.body.append(t);
let on=null;const hide=()=>{t.classList.remove('on');if(on){on.removeAttribute('aria-describedby');on=null}};
const show=e=>{const n=e.target.closest&&e.target.closest('[data-tip]');if(!n||n===on)return;on=n;t.textContent=n.dataset.tip;
n.setAttribute('aria-describedby','tip');const r=n.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;
let x=Math.min(Math.max(12,r.left+r.width/2-w/2),innerWidth-w-12),y=r.top-h-10;if(y<8)y=r.bottom+10;
t.style.left=x+'px';t.style.top=y+'px';t.classList.add('on')};
addEventListener('pointerover',show,{passive:true});addEventListener('focusin',show);
addEventListener('pointerout',e=>{if(on&&!on.contains(e.relatedTarget))hide()},{passive:true});
addEventListener('focusout',hide);addEventListener('scroll',hide,{passive:true,capture:true});
addEventListener('keydown',e=>{if(e.key==='Escape')hide()})})();"""

LABEL = re.compile(r"^([A-Za-z][\w ./()-]{1,48}?): (.+)$", re.S)
LIST_AFTER = re.compile(r"\b(missing|does not cover|errors in|found by|clean|not passed|did not run)\b(\s*\(\d+\))?[: ]*", re.I)


def _chips(lead: str, rest: str) -> str:
    tokens = [token.strip() for token in rest.split(",") if token.strip()]
    chips = "".join(f"<code>{escape(token)}</code>" for token in tokens)
    return f'{lead} ({len(tokens)})<span class="toks">{chips}</span>'


def _piece(text: str) -> str:
    match = LABEL.match(text)
    label, rest = (match.group(1), match.group(2)) if match else ("", text)
    if label and LIST_AFTER.match(label) and rest.count(",") >= 2:
        return f"<li><span>{_chips(f'<b>{escape(label)}</b>', rest)}</span></li>"
    head = f"<b>{escape(label)}:</b> " if label else ""
    inner = LIST_AFTER.search(rest)
    if inner and rest[inner.end():].count(",") >= 2:
        lead = escape(re.sub(r"\s*\(\d+\)$", "", rest[: inner.end()].rstrip(": ")))
        return f"<li><span>{head}{_chips(lead, rest[inner.end():])}</span></li>"
    tokens = [token.strip() for token in rest.split(",")]
    if len(tokens) >= 2 and all(token and " " not in token and ("/" in token or "." in token) for token in tokens):
        return f"<li><span>{head}{_chips('', rest).lstrip()}</span></li>"
    return f"<li><span>{head}{escape(rest)}</span></li>"


def reasons(detail: object) -> str:
    """A check's detail ("a; b: x, y, z") as a list, long lists of names as small chips."""
    text = str(detail or "").strip()
    if not text:
        return ""
    pieces = [piece.strip() for piece in text.split("; ") if piece.strip()]
    return '<ul class="why">' + "".join(_piece(piece) for piece in pieces) + "</ul>"


SUN = "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
MOON = "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"

# The saved choice wins, else the system's; set before the first paint so a dark page never flashes light.
THEME_HEAD = (
    "<script>(()=>{const s=localStorage.getItem('gac-theme');document.documentElement.dataset.theme="
    "s==='dark'?'dark':'light'})()</script>"
)

CSS += report_combo.CSS
CSS += '.ava{--size:36px;position:relative;flex:none;display:inline-grid;place-items:center;width:var(--size);height:var(--size);border-radius:50%;overflow:hidden;background:oklch(0.93 0.045 var(--hue,250));color:oklch(0.42 0.11 var(--hue,250));font:650 calc(var(--size) * .36)/1 var(--face,inherit);letter-spacing:-.01em;font-variant-numeric:tabular-nums;user-select:none}:root[data-theme=dark] .ava{background:oklch(0.34 0.06 var(--hue,250));color:oklch(0.88 0.07 var(--hue,250))}.ava img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s ease}.ava img.on{opacity:1}.ava.sm{--size:28px}.ava.lg{--size:56px}'

THEME_JS = """(()=>{const root=document.documentElement,button=document.getElementById('theme');
const label=()=>{const dark=root.dataset.theme==='dark';button.setAttribute('aria-pressed',String(dark));
button.dataset.tip=dark?'Switch to the light theme':'Switch to the dark theme'};label();
const set=theme=>{root.dataset.theme=theme;label()};
button.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';localStorage.setItem('gac-theme',next);
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(document.startViewTransition&&!still){document.startViewTransition(()=>set(next))}else{set(next)}});})();
(()=>{let timer=0;const root=document.documentElement;addEventListener('scroll',()=>{if(!timer)root.classList.add('scrolling');clearTimeout(timer);
timer=setTimeout(()=>{root.classList.remove('scrolling');timer=0},140)},{passive:true})})();"""

THEME_CSS = """
.navbar{width:min(1200px,100% - 2*clamp(14px,3.4vw,40px));margin:clamp(12px,2vw,20px) auto 0;position:relative;z-index:6}
.navbar nav{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 14px;border-radius:999px;
background:color-mix(in oklch,var(--chrome-solid) 92%,transparent);border:1px solid var(--glass-edge);box-shadow:var(--lift)}
.nav-brand{display:inline-flex;align-items:center;gap:8px;font-weight:600;letter-spacing:-.02em;color:var(--ink);text-decoration:none;white-space:nowrap}
.nav-brand svg{width:18px;height:18px;color:var(--accent-ink)}
.nav-links{display:flex;gap:2px;margin-left:auto;overflow-x:auto;scrollbar-width:none}
.nav-links a{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border-radius:999px;font-size:13px;font-weight:600;
color:var(--ink-2);text-decoration:none;white-space:nowrap;transition:background var(--quick),color var(--quick)}
.nav-links a svg{width:15px;height:15px}
.nav-links a:hover{color:var(--ink);background:var(--well)}
.nav-links a[aria-current]{color:var(--accent-ink);background:var(--accent-soft)}
.navbar a:focus-visible,.jumps a:focus-visible{outline:2px solid var(--accent);outline-offset:0}
.jumps{display:flex;flex-wrap:wrap;gap:8px;margin-top:var(--gap)}
.jumps a{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:var(--well);
font-size:12.5px;font-weight:600;color:var(--ink-2);text-decoration:none;transition:background var(--quick),color var(--quick),transform var(--quick)}
.jumps a svg{width:14px;height:14px}.jumps a:hover{color:var(--accent-ink);background:var(--accent-soft);transform:translateY(-1px)}
html{scroll-behavior:smooth;scroll-padding-top:84px}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media (max-width:820px){.nav-links a span{display:none}.nav-links a{padding:9px}}
@media (max-width:420px){.nav-brand span{display:none}}
.theme{position:relative;flex:none;display:grid;place-items:center;width:42px;height:42px;padding:0;border-radius:50%;
cursor:pointer;color:var(--ink);background:var(--chrome);border:1px solid var(--glass-edge);box-shadow:var(--lift);
-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);outline-offset:-1px;
transition:transform var(--quick) var(--press),box-shadow var(--base) var(--ease)}
.theme:hover{transform:translateY(-1px);box-shadow:var(--lift-hi)}.theme:active{transform:scale(.94)}
.theme svg{grid-area:1/1;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;
transition:opacity var(--base) ease,transform var(--base) var(--ease)}
.theme .moon,:root[data-theme=dark] .theme .sun{opacity:0;transform:rotate(-40deg) scale(.6)}
:root[data-theme=dark] .theme .moon{opacity:1;transform:none}
::view-transition-old(root),::view-transition-new(root){animation-duration:.32s;animation-timing-function:cubic-bezier(.22,1,.36,1)}
@media print{.theme{display:none}}
"""


def head(prefix: str) -> str:
    """Head tags: colour scheme, the theme before first paint, and the site's font, preloaded."""
    return (
        '<meta name="color-scheme" content="light dark">'
        + ICON_LINK
        + f'<link rel="preload" href="{prefix}docs/assets/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>'
        f"{THEME_HEAD}<style>{fonts(prefix)}{THEME_CSS}</style>"
    )


ICON_LINK = (
    '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E'
    "%3Crect width=%2732%27 height=%2732%27 rx=%279%27 fill=%27%23d4501f%27/%3E%3Cpath d=%27M9 16.5l4.5 4.5L23 11.5%27 "
    'fill=%27none%27 stroke=%27white%27 stroke-width=%273.2%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E">'
)


def theme_button() -> str:
    return (
        '<button type="button" class="theme" id="theme" aria-label="Dark theme" aria-pressed="false">'
        f'<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><path d="{SUN}"/></svg>'
        f'<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="{MOON}"/></svg></button>'
    )


NAV_LINKS = (
    ("home", "home", "Home", "index.html"),
    ("report", "list", "Report", "trainer-reports/{key}/REPORT.html"),
    ("results", "globe", "Results site", "docs/index.html"),
    ("how", "route", "How it works", "docs/how-it-works.html"),
    ("guide", "sign", "Guide", "docs/guide.html"),
    ("paper", "paper", "Paper", "docs/paper.html"),
)


def nav(prefix: str, current: str, key: str, line: Callable[[str], str]) -> str:
    """The bar on every trainer page: home, the module's report, the site's pages and the theme switch.
    prefix: the path from the page to the repo root; key: the module, empty on the home page."""
    links = []
    for name, icon, label, href in NAV_LINKS:
        if "{key}" in href and not key:
            continue
        here = ' aria-current="page"' if name == current or (current == "learner" and name == "report") else ""
        links.append(f'<a href="{escape(prefix + href.format(key=key))}"{here}>{line(icon)}<span>{escape(label)}</span></a>')
    return (
        f'<header class="navbar"><nav aria-label="Pages"><a class="nav-brand" href="{escape(prefix)}index.html">'
        f'{line("grid")}<span>Trainer reports</span></a><div class="nav-links">{"".join(links)}</div>{theme_button()}</nav></header>'
    )


def jumps(items: tuple[tuple[str, str, str], ...], line: Callable[[str], str]) -> str:
    """Chips that jump to each section of a long page."""
    chips = "".join(f'<a href="#{escape(anchor)}">{line(icon)}<span>{escape(label)}</span></a>' for anchor, icon, label in items)
    return f'<nav class="jumps" aria-label="On this page">{chips}</nav>'


AVATAR_JS = """function plainPicture(picture) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 20;
    const paint = canvas.getContext("2d", { willReadFrequently: true });
    paint.imageSmoothingEnabled = false;
    paint.drawImage(picture, 0, 0, 20, 20);
    const tones = new Set();
    const pixels = paint.getImageData(0, 0, 20, 20).data;
    for (let at = 0; at < pixels.length; at += 4) tones.add(`${pixels[at]},${pixels[at + 1]},${pixels[at + 2]}`);
    return tones.size <= 2 && tones.has("240,240,240");
  } catch {
    return false;
  }
}
function showPicture(picture) {
  if (plainPicture(picture)) picture.remove(); else picture.classList.add("on");
}"""


# The site's icon sprite, so the report pages draw the same item icons as the results site.
ICONS_JS = (Path(__file__).resolve().parent.parent / "docs" / "assets" / "js" / "icons.js").read_text(encoding="utf-8")
ITEM_ICONS = {"aidlc": "it-aidlc", "bmad": "it-bmad", "lint": "it-lint", "architecture": "it-arch", "test": "it-test",
              "secrets": "it-secrets", "vulnerabilities": "it-vulns", "security": "it-vulns", "quality": "it-quality",
              "docker": "it-docker", "codeql": "passed", "sonar": "it-sonar"}


def item_icon(key: str) -> str:
    """One scored item's own line icon (docs/assets/js/icons.js), the plain file icon for an item added later."""
    return f'<span class="it-tile" data-item="{escape(key)}" aria-hidden="true"><svg class="it"><use href="#i-{ITEM_ICONS.get(key, "file")}"/></svg></span>'


def scripts() -> str:
    return f"<script>{ICONS_JS}{THEME_JS}{TIP_JS}{report_combo.JS}{AVATAR_JS}</script>"


def initials(name: str) -> str:
    """"Rahim Uddin (BS0001)" gives RU: the id in brackets and a title such as "Md." are left out."""
    words = [word for word in re.sub(r"\(.*?\)", " ", name).split() if not word.endswith(".")] or name.split() or ["?"]
    if len(words) > 1 and words[-1].isdigit():
        return (words[0][0] + words[-1][:2]).upper()
    picked = [words[0], words[-1]] if len(words) > 1 else words
    return "".join(word[0] for word in picked).upper()


def hue(name: str) -> int:
    return sum(ord(char) * (index + 1) for index, char in enumerate(name)) % 360


def avatar(name: str, repo: str, size: str = "") -> str:
    """The GitHub picture of the repo's owner over a placeholder of initials; the placeholder stays if it fails."""
    owner = GITHUB_OWNER.match(repo or "")
    picture = (
        f'<img src="https://avatars.githubusercontent.com/{escape(owner.group(1))}?s=96" alt="" width="48" height="48" loading="lazy" '
        'decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer" onload="window.showPicture?showPicture(this):this.classList.add(\'on\')" onerror="this.remove()">'
        if owner else ""
    )
    return f'<span class="ava {size}" style="--hue:{hue(name)}" aria-hidden="true">{escape(initials(name))}{picture}</span>'


def skeleton(kind: str) -> str:
    """Shimmer drawn by the server, so the first paint already has the page's shape while its data loads."""
    line = '<span class="sk sk-line" aria-hidden="true"></span>'
    short = '<span class="sk sk-line short" aria-hidden="true"></span>'
    card = f'<div class="card sk-card" aria-hidden="true"><span class="sk sk-title"></span>{line}{short}</div>'
    rows = '<span class="sk sk-row" aria-hidden="true"></span>' * 4
    if kind == "bars":
        widths = (94, 76, 58, 40, 26)
        bars = "".join(f'<span class="sk" aria-hidden="true" style="width:{width}%"></span>' for width in widths)
        return f'<div class="sk-bars">{bars}</div><span class="sr">Loading the chart</span>'
    if kind == "card":
        return f'<div class="sk-stack">{short}{line}{rows}</div>'
    stat = '<div class="card sk-card" aria-hidden="true"><span class="sk sk-line short"></span><span class="sk sk-num"></span></div>'
    return (
        f'<span class="sk sk-line short" aria-hidden="true" style="width:180px"></span><span class="sk sk-h1" aria-hidden="true"></span>'
        f"{line}{short}<div class=\"stats\">{stat * 4}</div><div class=\"sk-stack\" style=\"margin-top:48px\">{rows}{card}</div>"
    )
