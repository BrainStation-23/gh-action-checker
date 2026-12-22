// The learner page: the address (#id=...&tab=...) says what is on screen, so every view can be linked, reopened and
// left with the back button. Each tab's scripts load the first time it is needed.
(() => {
const { avatar, bandOf, calm, choice, decorate, el, fixed, firstItem, glyph, icon, items, load, marksView, motion, number, option, optionsPanel, paintStrip, projected, projectTitle, roll, state, strip } = window.gac;
const TABS = [
  { key: "marks", title: "Marks", icon: "medal" },
  { key: "code", title: "Code", icon: "code", scripts: ["learner/github", "learner/lang", "learner/repo-ui", "diagram", "markdown", "learner/code"] },
  { key: "commits", title: "Commits", icon: "commit", scripts: ["learner/github", "learner/lang", "learner/repo-ui", "learner/history"] },
  { key: "branches", title: "Branches", icon: "branch", scripts: ["learner/github", "learner/lang", "learner/repo-ui", "learner/history"] },
  { key: "pulls", title: "Pull requests", icon: "pull", scripts: ["learner/github", "learner/lang", "learner/repo-ui", "learner/history"] },
];
const byId = (id) => document.getElementById(id);
const panel = byId("panel");
let learner = null;
let last = null;
let turn = 0;

function find(id) {
  for (const module of state.data?.modules || []) {
    const found = module.learners.find((one) => one.id === id);
    if (found) return { module, found };
  }
  return null;
}
function read() {
  const params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!TABS.some((tab) => tab.key === params.tab)) params.tab = params.item ? "marks" : option("tab");
  return params;
}
function href(extra) {
  const params = new URLSearchParams({ id: learner.id });
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return `#${params.toString().replaceAll("%2F", "/")}`;
}
function go(extra, quiet = false) {
  if (quiet) { history.replaceState(null, "", href(extra)); return; }
  location.hash = href(extra);
}

const scripts = new Map();
function need(names = []) {
  return Promise.all(names.map((name) => {
    if (!scripts.has(name)) scripts.set(name, new Promise((done, failed) => {
      const node = el("script", { src: `assets/js/${name}.js` });
      node.async = false;
      node.addEventListener("load", done);
      node.addEventListener("error", failed);
      document.head.append(node);
    }));
    return scripts.get(name);
  }));
}
function needStyles() {
  if (document.querySelector("[data-lazy-css]")) return;
  document.head.append(...["read", "learner-code"].map((name) => el("link", { rel: "stylesheet", href: `assets/css/${name}.css`, "data-lazy-css": true })));
}
const ready = (tab) => { if (tab.scripts) needStyles(); return need(tab.scripts); };
/* A pointer on a tab is a good sign it will be pressed: its scripts and first answers start loading then. */
const warm = (tab) => ready(tab).then(() => { if (tab.key === "code") window.gac.warmCode?.(learner); }).catch(() => {});

function paintTotal() {
  const next = projected(learner);
  roll(byId("total"), number(next.percent));
  const line = byId("try-line");
  line.classList.toggle("on", next.fixes > 0);
  line.inert = next.fixes === 0;
  byId("earned").textContent = next.fixes ? `if fixed. Real marks: ${number(learner.earned)} of ${number(learner.total)}` : `${number(learner.earned)} of ${number(learner.total)} marks`;
  if (next.fixes) byId("try-text").textContent = `With ${next.fixes} fixed: ${number(learner.percent)}% becomes ${number(next.percent)}%. ${next.passes ? "Every must-pass item would pass." : "Must-pass items would still be open."}`;
  paintStrip(byId("strip").firstChild, last?.tab === "marks" ? last.item : "");
}

function paintHead(module, first) {
  const tone = bandOf(learner)?.tone || "grey";
  const [, name, code] = /^(.*?)\s*(\([^)]*\).*)?$/.exec(learner.name);
  document.title = `${name} \u00b7 ${module.title}`;
  byId("who").className = "who-card verdict";
  byId("face").replaceChildren(avatar(learner.name, learner.repo, "xl"));
  byId("name").replaceChildren(name, code ? el("small", { text: code.replace(/[()]/g, " ").trim() }) : "");
  byId("project").textContent = projectTitle(module, learner.project);
  byId("facts").replaceChildren(
    el("span", { class: "seal" }, icon(learner.passed ? "pass" : "fail"), learner.passed ? "Passed" : "Not passed yet"),
    learner.band ? el("span", { class: `seal tone-${tone}` }, learner.band) : "",
    ...learner.stacks.map((part) => el("a", { class: "seal", href: href({ tab: "code", path: part.path === "." ? "" : part.path }), title: `Open ${part.path}` }, glyph("dir"), part.stack)));
  byId("strip").replaceChildren(strip(learner, (item) => href({ tab: "marks", item })));
  byId("crumb-module").textContent = module.title;
  const order = module.learners;
  const at = order.indexOf(learner);
  choice(byId("switch"), { label: "Learner", menu: "people", testid: "learner-switch", value: learner.id, options: order.map((one) => ({ value: one.id, label: one.name })), onPick(id) { location.hash = `#id=${id}&tab=${last.tab}`; } });
  for (const [id, one] of [["prev", order[at - 1]], ["next", order[at + 1]]]) {
    const button = byId(id);
    button.disabled = !one;
    button.title = one ? one.name : "";
    button.onclick = () => { location.hash = `#id=${one.id}&tab=${last.tab}`; };
  }
  byId("page").classList.add("ready");
  if (!first && motion() === "full") byId("strip").firstChild.classList.add("fill");
}

function paintTabs(tab) {
  const nav = byId("tabs");
  nav.replaceChildren(...[...nav.querySelectorAll(".thumb")], ...TABS.map((one) => {
    const link = el("a", { href: href({ tab: one.key }), "aria-current": one.key === tab ? "page" : null, "aria-label": one.title, "data-testid": `learner-tab-${one.key}` }, glyph(one.icon), el("span", { text: one.title }));
    link.addEventListener("pointerenter", () => warm(one), { once: true });
    return link;
  }));
  window.site.glide(nav);
}

/* A view comes from where it sits: tabs from their side, a folder's content from the right, its parent from the left. */
function direction(route) {
  if (!last || last.id !== route.id) return 0;
  const place = (one) => TABS.findIndex((tab) => tab.key === one.tab);
  if (place(last) !== place(route)) return Math.sign(place(route) - place(last));
  const depth = (one) => (one.path ? one.path.split("/").length : 0) + (one.commit ? 1 : 0);
  return Math.sign(depth(route) - depth(last));
}
function enter(node, way, first = false) {
  const mode = motion();
  if (first || mode === "off" || !node.animate) return;
  const shift = mode === "full" ? way * 28 : 0;
  node.animate([{ opacity: 0.4, transform: `translateX(${shift}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
}

function keepFocus(work) {
  const spot = document.activeElement?.dataset?.testid;
  work();
  if (spot && !document.activeElement?.dataset?.testid) document.querySelector(`[data-testid="${CSS.escape(spot)}"]`)?.focus({ preventScroll: true });
}

function showMarks(route, way) {
  const view = marksView(learner, { item: route.item, all: option("marks") === "all", linkTo: (item) => href({ tab: "marks", item }), codeLink: (path) => href({ tab: "code", path }), onTry: paintTotal });
  keepFocus(() => panel.replaceChildren(view));
  enter(last?.tab === "marks" && last.id === route.id ? view.lastChild : view, way, !last);
}

/* Placeholders in the shape of what is coming. Inside the code tab only the file column waits; the tree stays. */
const bone = (style) => el("span", { class: "bone", style });
const waitRows = (count, face) => el("div", { class: "wait-card" }, ...Array.from({ length: count }, (_, index) => el("div", { class: "wait-row" },
  bone(face ? "width:34px;height:34px;border-radius:50%" : "width:20px;height:20px;border-radius:6px"),
  el("div", {}, bone(`width:${64 - ((index * 13) % 34)}%;height:13px`), face ? bone(`width:${34 - ((index * 7) % 14)}%;height:10px`) : null), bone("width:54px;height:11px"))));
const waitLines = (count) => el("div", { class: "wait-card" }, el("div", { class: "wait-row" }, bone("width:20px;height:20px;border-radius:6px"), el("div", {}, bone("width:26%;height:13px")), bone("width:72px;height:11px")),
  el("div", { class: "wait-lines" }, ...Array.from({ length: count }, (_, index) => bone(`width:${18 + ((index * 23) % 57)}%;margin-left:${((index * 5) % 4) * 18}px`))));
const SHAPES = {
  code: (route) => [el("div", { class: "wait-bar" }, bone("width:210px"), bone("width:180px")), el("div", { class: "code-grid" }, el("div", { class: "wait-tree" }, ...Array.from({ length: 9 }, (_, index) => bone(`width:${82 - ((index * 19) % 40)}%`))), route.path ? waitLines(14) : waitRows(8))],
  commits: (route) => [el("div", { class: "wait-bar" }, bone("width:210px")), route.commit ? waitLines(14) : waitRows(8, true)],
  branches: () => [waitRows(4)],
  pulls: () => [waitRows(4)],
};
const wait = (label, ...nodes) => el("div", { class: "wait", role: "status", "aria-label": label }, ...nodes);
function showWaiting(route, tab, column) {
  if (column) column.replaceChildren(wait("Loading the file", waitLines(14)));
  else panel.replaceChildren(wait(`Loading ${tab.title.toLowerCase()} from GitHub`, ...SHAPES[tab.key](route)));
}

async function showRepo(route, tab, way) {
  const mine = ++turn;
  const first = !last;
  const column = last?.tab === "code" && tab.key === "code" && last.id === route.id ? panel.querySelector(".code-main") : null;
  const slow = setTimeout(() => { if (mine === turn) showWaiting(route, tab, column); }, first ? 0 : 70);
  let view;
  try {
    await ready(tab);
    view = await window.gac.learnerViews[tab.key]({ learner, route, href, go });
  } catch (error) {
    view = window.gac.trouble ? window.gac.trouble(error, learner.repo, () => render()) : el("p", { class: "none", text: "This tab did not load. Reload the page to try again." });
  }
  clearTimeout(slow);
  if (mine !== turn) return;
  panel.replaceChildren(view);
  enter(view, way, first);
}

function missing() {
  byId("page").hidden = true;
  byId("nobody").hidden = false;
  byId("nobody-list").replaceChildren(...(state.data?.modules || []).flatMap((module) => module.learners.map((one) => el("li", {}, el("a", { href: `#id=${one.id}` }, avatar(one.name, one.repo), one.name)))));
}

function render() {
  if (location.hash && !location.hash.includes("=")) return;
  const route = read();
  const hit = find(route.id);
  if (!hit) { missing(); return; }
  byId("page").hidden = false;
  byId("nobody").hidden = true;
  const fresh = learner !== hit.found;
  learner = hit.found;
  state.module = hit.module;
  route.item = items().some((item) => item.key === route.item) ? route.item : firstItem(learner);
  const way = direction(route);
  const before = last;
  if (fresh) fixed.clear();
  last = route;
  if (fresh) paintHead(hit.module, !before);
  if (fresh || before?.tab !== route.tab) paintTabs(route.tab);
  paintTotal();
  const tab = TABS.find((one) => one.key === route.tab);
  last = before;
  if (tab.scripts) showRepo(route, tab, way); else { turn += 1; showMarks(route, way); }
  last = route;
  if (before && !fresh && (before.path !== route.path || before.commit !== route.commit) && byId("tab-row").getBoundingClientRect().top < 0) byId("tab-row").scrollIntoView({ block: "start" });
}

function wireOptions() {
  const button = byId("options");
  const box = byId("options-box");
  const show = (open) => { button.setAttribute("aria-expanded", String(open)); box.inert = !open; box.classList.toggle("on", open); if (open) optionsPanel(box, (key) => { if (["marks", "ref", "all"].includes(key)) render(); }); };
  button.addEventListener("click", () => show(box.inert));
  document.addEventListener("pointerdown", (event) => { if (!box.inert && !event.target.closest("#options-box, #options")) show(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !box.inert) { show(false); button.focus(); } });
}

/* The strip answers the pointer: which part a cell is and what it is worth. */
function wireTip() {
  const tip = byId("tip");
  const hide = () => tip.classList.remove("on");
  byId("strip").addEventListener("pointermove", (event) => {
    const cell = event.target.closest("i");
    if (!cell || event.pointerType === "touch") { hide(); return; }
    const spot = cell.getBoundingClientRect();
    tip.replaceChildren(el("b", { text: cell.dataset.tip }), el("p", { text: cell.classList.contains("won") ? `+${cell.dataset.worth} earned` : `${cell.dataset.worth} to win back` }));
    const half = tip.offsetWidth / 2 + 8;
    tip.style.left = `${Math.min(Math.max(spot.left + spot.width / 2, half), innerWidth - half)}px`;
    tip.style.top = `${spot.top}px`;
    tip.classList.add("on");
  });
  byId("strip").addEventListener("pointerleave", hide);
}

state.data = load();
decorate();
byId("try-clear").addEventListener("click", () => { fixed.clear(); paintTotal(); showMarks(last, 0); });
byId("to-top").addEventListener("click", () => window.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }));
wireOptions();
wireTip();
window.addEventListener("hashchange", render);
render();
window.gac.painted();
})();
