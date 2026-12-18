// How it works page: stop details, the 3D and line views, playing a run.
let STOPS = {};
let ORDER = [];
const stops = [...document.querySelectorAll(".stop")];
const body = document.getElementById("detail-body");
let current = "learner";

function codeList(items) {
  const dd = document.createElement("dd");
  for (const item of items) {
    const code = document.createElement("code");
    code.textContent = item;
    dd.append(code, " ");
  }
  return dd;
}

function show(key, focusStop) {
  current = key;
  const stop = STOPS[key];
  document.getElementById("detail-title").textContent = stop.title;
  document.getElementById("detail-what").textContent = stop.what;
  const list = document.getElementById("detail-steps");
  list.replaceChildren(...stop.steps.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
  const facts = document.getElementById("detail-facts");
  facts.replaceChildren(...stop.facts.map(([label, value]) => {
    const row = document.createElement("div");
    const dt = Object.assign(document.createElement("dt"), { textContent: label });
    const dd = Array.isArray(value) ? codeList(value) : Object.assign(document.createElement("dd"), { textContent: value });
    row.append(dt, dd);
    return row;
  }));
  for (const button of stops) button.setAttribute("aria-pressed", String(button.dataset.stop === key));
  for (const shape of document.querySelectorAll(".isosvg [data-stop]")) shape.classList.toggle("on", shape.dataset.stop === key);
  const index = ORDER.indexOf(key);
  const prev = document.getElementById("prev");
  const next = document.getElementById("next");
  prev.disabled = index === 0;
  next.disabled = index === ORDER.length - 1;
  prev.querySelector("span").textContent = index > 0 ? STOPS[ORDER[index - 1]].title : "Previous";
  next.querySelector("span").textContent = index < ORDER.length - 1 ? STOPS[ORDER[index + 1]].title : "Next";
  body.style.animation = "none";
  void body.offsetWidth;
  body.style.animation = "";
  if (focusStop) visibleStop(key).focus();
}

for (const button of stops) {
  button.addEventListener("click", () => show(button.dataset.stop, false));
  button.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(button.dataset.stop) + step));
    show(ORDER[index], true);
  });
}
document.getElementById("prev").addEventListener("click", () => show(ORDER[ORDER.indexOf(current) - 1], false));
document.getElementById("next").addEventListener("click", () => show(ORDER[ORDER.indexOf(current) + 1], false));

function visibleStop(key) {
  const inIso = !document.getElementById("iso").hidden;
  return inIso ? document.querySelector(`.bld[data-stop="${key}"]`) : stops.find((button) => button.dataset.stop === key);
}
for (const shape of document.querySelectorAll(".isosvg [data-stop]")) {
  shape.addEventListener("click", () => show(shape.dataset.stop, false));
}
for (const building of document.querySelectorAll(".isosvg .bld")) {
  building.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); show(building.dataset.stop, false); return; }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(building.dataset.stop) + step))], true);
  });
}
function setView(view) {
  document.getElementById("iso").hidden = view !== "iso";
  document.querySelector(".map").hidden = view !== "map";
  for (const button of document.querySelectorAll(".view")) button.setAttribute("aria-pressed", String(button.dataset.view === view));
}
for (const button of document.querySelectorAll(".view")) button.addEventListener("click", () => { setView(button.dataset.view); play(); });

const calm = matchMedia("(prefers-reduced-motion: reduce)");
function play() {
  if (calm.matches) return;
  if (!document.getElementById("iso").hidden) { document.getElementById("iso-go").beginElement(); return; }
  const start = matchMedia("(max-width: 760px)").matches ? "m-a" : "d-a";
  document.getElementById(start).beginElement();
}
document.getElementById("play").addEventListener("click", play);
if (matchMedia("(max-width: 760px)").matches) setView("map");

/* The scoring rules (from config/scoring.yml, bundled into docs/data/site.js) drawn as categories, results, bands and an example. */
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const STATUS_ICON = { pass: "s-pass", partial: "s-partial", fail: "s-fail", na: "s-na", missing: "s-missing" };
function glyph(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "i");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}
function chip(status, title) {
  const node = make("span", `chip ${status}`);
  node.append(glyph(STATUS_ICON[status] || "s-na"), title);
  return node;
}
const EARNS = { half: "half its marks", none: "nothing", ratio: "the share of its parts that passed" };
const EXAMPLE = { lint: { status: "partial", share: 2 / 3 }, docker: { status: "na", share: 0 } };
function showScoring(rules) {
  const kinds = rules.categories || {};
  const items = rules.items || [];
  const earns = EARNS[rules.partial] || EARNS.ratio;
  document.getElementById("score-kinds").replaceChildren(...Object.entries(kinds).map(([key, kind]) => {
    const box = make("div", `pane tone-${kind.tone || "grey"}`);
    const list = make("ul");
    const mine = items.filter((item) => item.category === key);
    list.append(...(mine.length ? mine.map((item) => make("li", "", `${item.title}: ${item.marks} marks`)) : [make("li", "", "No item in this category yet.")]));
    box.append(make("h3", "", kind.title || key), make("p", "", kind.note || ""), list);
    return box;
  }));
  const words = { pass: "all its marks", partial: earns, fail: "0 marks", missing: "0 marks: the job did not finish", na: "0 marks, never fails anyone" };
  document.getElementById("score-marks").replaceChildren(...Object.entries(rules.statuses || {}).map(([key, status]) => {
    const row = make("li");
    row.append(chip(key, status.title), make("small", "", words[key] || ""));
    return row;
  }));
  document.getElementById("score-bands").replaceChildren(...(rules.bands || []).map((band) => make("span", `band tone-${band.tone || "grey"}`, `${band.title} ${band.min}%+`)));
  let earned = 0;
  let total = 0;
  const full = items.reduce((sum, item) => sum + item.marks, 0);
  const tenth = (value) => Math.round(value * 10) / 10;
  document.getElementById("score-example").replaceChildren(...items.map((item) => {
    const found = EXAMPLE[item.key] || { status: "pass", share: 1 };
    const share = found.status === "partial" && rules.partial !== "ratio" ? (rules.partial === "half" ? 0.5 : 0) : found.share;
    const worth = item.marks;
    total += worth;
    if (found.status !== "na") earned += worth * share;
    const row = make("tr");
    const kind = kinds[item.category] || {};
    const kindCell = make("td");
    kindCell.append(make("span", `band tone-${kind.tone || "grey"}`, kind.title || item.category));
    const resultCell = make("td");
    resultCell.append(chip(found.status, (rules.statuses?.[found.status] || {}).title || found.status));
    row.append(make("td", "", item.title), kindCell, resultCell,
      make("td", "", `${found.status === "na" ? 0 : tenth(worth * share)} of ${tenth(worth)}`));
    return row;
  }));
  const percent = total ? Math.round((1000 * earned) / total) / 10 : 0;
  const band = [...(rules.bands || [])].sort((one, two) => two.min - one.min).find((item) => percent >= item.min);
  document.getElementById("score-formula").textContent = `Every total is ${full}, each item worth its listed marks; an item that does not apply earns 0. ${tenth(earned)} of ${tenth(total)} = ${percent}%${band ? `, ${band.title}` : ""}. `
    + "This learner has not passed: Lint is a must-pass item and passed only in part. A partial result earns " + earns + ".";
}

const site = window.GAC || {};
if (site.steps?.stops) {
  STOPS = site.steps.stops;
  ORDER = Object.keys(STOPS);
  show("learner", false);
  showScoring(site.scoring || {});
  setTimeout(play, 500);
} else {
  document.getElementById("detail-what").textContent = "The steps could not be loaded.";
}
