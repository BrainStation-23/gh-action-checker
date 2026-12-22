// The learner table: filters, one row per learner with every scored item, level group rows and the active filter.
(() => {
const { average, avatar, bands, category, choice, countOf, el, glyph, icon, FACETS, itemIcon, items, levels, markOf, number, projectShort, replay, share, stackLogo, stackName, state, visible, word } = window.gac;
const phone = window.matchMedia("(max-width: 640px)");

// A partial result shows the exact marks it earned; the colour still says partial.
function tileText(mark) {
  return mark.status === "partial" ? number(mark.earned) : "";
}

function tile(learner, item) {
  const mark = markOf(learner, item.key);
  const text = tileText(mark);
  const earned = ` · ${number(mark.earned)} of ${number(mark.marks)} marks`;
  return el("div", { class: `tile ${mark.status}`, "data-label": item.short, title: `${item.title}: ${word(mark.status)}${earned}${mark.detail ? " · " + mark.detail : ""}` },
    icon(mark.status), text ? el("span", { text }) : null, el("span", { class: "sr", text: `${item.title} ${word(mark.status)}${earned}` }));
}

function bandTone(title) {
  return ((state.module.scoring?.bands || []).find((band) => band.title === title) || {}).tone || "grey";
}

function scoreCell(learner) {
  return el("td", { class: "score last" },
    el("div", { class: "pct" }, el("b", { text: number(learner.percent) }), el("small", { text: "%" })),
    el("span", { class: "marks-of", text: `${number(learner.earned)} / ${number(learner.total)}` }),
    el("div", { class: `meter tone-${bandTone(learner.band)}`, "aria-hidden": "true" }, el("i", { style: `--v:${share(learner).toFixed(3)}` })));
}

// The repo opens on GitHub in a new tab; a link of its own beside the button that opens the sheet.
function repoLink(learner) {
  if (!learner.repo) return null;
  const link = el("a", { class: "repo-link", href: `https://github.com/${learner.repo}`, target: "_blank", rel: "noopener",
    "data-testid": `results-repo-${learner.id}`, title: learner.repo, "aria-label": `${learner.repo} on GitHub (opens a new tab)` }, glyph("fork"), el("span", { text: learner.repo.split("/").pop() }));
  link.addEventListener("click", (event) => event.stopPropagation());
  return link;
}

// One logo per stack (assets/stacks/<key>.svg), its folders in the tooltip; a stack without a logo gets a cube.
function stackIcons(learner) {
  const folders = new Map();
  for (const { stack, path } of learner.stacks) folders.set(stack, [...(folders.get(stack) || []), ...(path && path !== "." ? [path] : [])]);
  if (!folders.size) return null;
  return el("ul", { class: "stack-icons", "aria-label": "Stacks" }, ...[...folders].map(([stack, paths]) => {
    const logo = el("img", { class: "logo", src: stackLogo(stack), alt: "", width: "18", height: "18", decoding: "async" });
    logo.addEventListener("error", () => logo.replaceWith(glyph("cube")), { once: true });
    return el("li", { title: [stackName(stack), paths.join(", ")].filter(Boolean).join(" \u00b7 ") }, logo, el("span", { text: stackName(stack) }));
  }));
}

// The learner's own page: every mark, the code and the commits.
const pageOf = (learner) => `learner.html#id=${learner.id}`;

function detailsLink(learner) {
  const link = el("a", { class: "details-link", href: pageOf(learner), "data-testid": `results-details-${learner.id}`, "aria-label": `Details of ${learner.name}` },
    glyph("rows"), "Details", glyph("next"));
  link.addEventListener("click", (event) => event.stopPropagation());
  return link;
}

// The short report beside the list, for a look without leaving the page.
function reportButton(learner, onOpen) {
  const button = el("button", { type: "button", class: "details-link quiet", "data-testid": `results-report-${learner.id}`, "aria-label": `Short report of ${learner.name}` },
    glyph("results"), "Report");
  button.addEventListener("click", (event) => { event.stopPropagation(); onOpen(learner.id, button); });
  return button;
}

// A click anywhere on the row goes to the learner's page; with Cmd or Ctrl it opens in a new tab, like any link.
function goTo(learner, event) {
  if (String(window.getSelection())) return;
  if (event.metaKey || event.ctrlKey) window.open(pageOf(learner), "_blank", "noopener");
  else window.location.assign(pageOf(learner));
}

// "Name (BS0001)": the staff code in brackets leads the quiet line under the name.
function nameParts(name) {
  const [, before, code, after] = /^(.*?)\(([^)]*)\)(.*)$/.exec(name) || [null, name, "", ""];
  return { name: `${before.trim()}${after}`, code };
}

function row(learner, index, onOpen) {
  const { name, code } = nameParts(learner.name);
  const who = el("a", { href: pageOf(learner), class: "who", "data-testid": `results-open-${learner.id}` },
    avatar(learner.name, learner.repo), el("b", { text: name }), el("span", { text: [code, learner.level, projectShort(state.module, learner.project)].filter(Boolean).join(" · ") }));
  who.addEventListener("click", (event) => event.stopPropagation());
  const result = learner.passed
    ? el("span", { class: "chip pass" }, icon("pass"), "Passed")
    : el("span", { class: "chip fail" }, icon("fail"), "Not yet");
  const band = learner.band ? el("span", { class: `band tone-${bandTone(learner.band)}` }, learner.band) : null;
  const resultCell = el("td", { class: "res" }, el("div", { class: "flags" }, result, band), learner.passed ? null : el("span", { class: "needs", text: `Needs ${learner.needs.join(", ")}` }));
  const line = el("tr", { "data-id": learner.id, class: state.picked.has(learner.id) ? "picked" : null, "aria-current": String(learner.id === state.open), style: `--i:${Math.min(index, 20)}` }, el("td", { class: "first" }, window.gac.rowTick(learner), who, el("div", { class: "row-links" },
    el("div", { class: "row-meta" }, stackIcons(learner), repoLink(learner)), el("div", { class: "row-go" }, detailsLink(learner), reportButton(learner, onOpen)))), resultCell);
  if (phone.matches) line.append(el("td", { class: "tiles", style: `--n:${Math.min(5, items().length)}` }, ...items().map((item) => tile(learner, item))));
  else line.append(...items().map((item) => el("td", { class: "chk" }, tile(learner, item))));
  line.append(scoreCell(learner));
  line.addEventListener("click", (event) => goTo(learner, event));
  return line;
}

function groupRow(level, list) {
  const passed = list.filter((learner) => learner.passed).length;
  const span = phone.matches ? 1 : items().length + 3;
  return el("tr", { class: "group" }, el("th", { scope: "rowgroup", colspan: String(span) }, el("div", { class: "glabel" },
    el("b", {}, level ? glyph(levelIcon(level)) : null, level || "No level"),
    el("span", { text: `${list.length} learner${list.length === 1 ? "" : "s"} · ${passed} passed · average ${number(average(list, (learner) => learner.percent))}%` }))));
}

function activeChip(onClear) {
  const holder = document.getElementById("active");
  const clear = Object.keys(FACETS).some((name) => state[name].length)
    ? el("button", { type: "button", class: "active", "data-testid": "results-clear-all" }, "Clear filters", icon("clear")) : null;
  clear?.addEventListener("click", () => window.gac.clearAll());
  if (!state.filter) { holder.replaceChildren(...(clear ? [clear] : [])); return; }
  const chip = el("button", { type: "button", class: "active", "aria-label": `Clear the filter: ${state.filter.label}`, "data-testid": "results-clear-filter" },
    state.filter.label, icon("clear"));
  chip.addEventListener("click", onClear);
  holder.replaceChildren(chip, ...(clear ? [clear] : []));
}

const levelIcon = (level) => `level-${Math.min(3, Math.max(1, levels().indexOf(level) + 1))}`;

const SORTS = [
  { value: "result", label: "Passed first", icon: "passed" },
  { value: "score", label: "Highest marks", icon: "trend" },
  { value: "name", label: "Name, A to Z", icon: "az" },
];

/* The filter menus: name in the state, words, icon, and the values a module offers. Each value shows how many learners have it. */
const MENUS = [
  { name: "level", label: "Level", every: "Every level", icon: "layers", values: () => levels().map((key) => ({ value: key, label: key, icon: levelIcon(key) })) },
  { name: "stack", label: "Stack", every: "Every stack", icon: "cube", values: () => [...new Set(state.module.learners.flatMap(FACETS.stack))].map((key) => ({ value: key, label: stackName(key), image: stackLogo(key) }))
    .sort((one, two) => one.label.localeCompare(two.label)) },
  { name: "project", label: "Project", every: "Every project", icon: "folder", values: () => Object.keys(state.module.projects || {}).map((key) => ({ value: key, label: projectShort(state.module, key) })) },
  { name: "band", label: "Result", every: "Every result", icon: "medal", values: () => bands().map((band) => ({ value: band.title, label: band.title })) },
  { name: "needs", label: "Not full yet", every: "Any open item", icon: "s-partial", values: () => items().map((item) => ({ value: item.key, label: item.short || item.title, icon: itemIcon(item.key) })) },
];

/* The choices come from the module; onPick(name, value) updates the state. */
function renderControls(onPick) {
  const found = levels();
  for (const menu of MENUS) {
    const values = menu.values().map((option) => ({ ...option, count: countOf(menu.name, option.value) })).filter((option) => option.count);
    choice(document.getElementById(menu.name), { label: menu.label, menu: menu.icon, multiple: true, value: state[menu.name], testid: `results-${menu.name}`, onPick: (value) => onPick(menu.name, value),
      options: values.length ? [{ value: "", label: menu.every, icon: menu.icon }, ...values] : [] });
  }
  choice(document.getElementById("sort"), { label: "Sort", menu: "sort", value: state.sort, testid: "results-sort", options: SORTS, onPick: (value) => {
    document.querySelector("table.list")?.dispatchEvent(new Event("sortreset"));
    onPick("sort", value);
  } });
  const group = document.getElementById("group");
  group.hidden = found.length === 0;
  group.setAttribute("aria-pressed", String(state.group));
  document.getElementById("head").replaceChildren(
    el("th", { class: "first", scope: "col" }, window.gac.headTick(), "Learner"), el("th", { scope: "col", text: "Result" }),
    ...items().map((item) => {
      const kind = category(item.category);
      return el("th", { class: "chk", scope: "col" },
        window.gac.itemGlyph(item.key, "it-tile th-ico"), item.short || item.title, el("span", { class: `kind tone-${kind.tone || "grey"}`, "aria-hidden": "true", text: number(item.marks) }),
        el("span", { class: "sr", text: `: ${kind.title}, ${number(item.marks)} marks` }));
    }),
    el("th", { class: "last", scope: "col", text: "Marks" }));
}

function renderRows(onOpen, onClear, { animate = false } = {}) {
  const list = visible();
  document.getElementById("count").textContent = `${list.length} of ${state.module.learners.length} learners`;
  activeChip(onClear);
  const empty = document.getElementById("empty");
  empty.hidden = list.length > 0;
  empty.querySelector("p").textContent = state.module.learners.length ? "No learner matches these filters. Clear a filter or the search to see more." : "No learner has been checked in this module yet.";
  const lines = [];
  list.forEach((learner, index) => {
    if (state.group && learner.level !== list[index - 1]?.level) lines.push(groupRow(learner.level, list.filter((other) => other.level === learner.level)));
    lines.push(row(learner, index, onOpen));
  });
  const body = document.getElementById("rows");
  body.replaceChildren(...lines);
  if (animate) replay(body, "swap");
  window.gac.paintPicks();
  window.gac.paintPlace();
}

function markRows() {
  for (const line of document.querySelectorAll("#rows tr[data-id]")) line.setAttribute("aria-current", String(line.dataset.id === state.open));
}

/* Up and down arrows move between learners in the table. */
function keyboard() {
  document.getElementById("rows").addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const all = [...document.querySelectorAll("#rows .who")];
    const at = all.indexOf(document.activeElement);
    const next = all[at + (event.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
}

const onPhoneChange = (callback) => phone.addEventListener("change", callback);
const tableBar = document.querySelector(".board .dt-bar");
if (tableBar) document.getElementById("export-shown").before(tableBar);
// The learner column stays put while the marks scroll sideways; a shade marks the edge only once scrolled.
const scroller = document.querySelector(".rows");
scroller?.addEventListener("scroll", () => scroller.classList.toggle("scrolled", scroller.scrollLeft > 2), { passive: true });

Object.assign(window.gac, { bandTone, levelIcon, renderControls, renderRows, markRows, keyboard, onPhoneChange });
})();
