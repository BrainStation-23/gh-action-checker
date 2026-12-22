// Reports for one learner or many: the Export menus, the learners ticked in the table, the bar that acts on them
// and the side-by-side comparison.
(() => {
const { FORMATS, avatar, el, items, itemGlyph, markOf, number, plural, reportFile, state, visible, word } = window.gac;
const bar = document.getElementById("pickbar");
const note = document.getElementById("toast");
let noteTimer = 0;

function say(text) {
  note.textContent = text;
  note.classList.add("on");
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note.classList.remove("on"), 4000);
}

function save(learners, format) {
  if (!learners.length) { say("No learner to export. Clear a filter first."); return; }
  const { blob, name } = reportFile(learners, format);
  const url = URL.createObjectURL(blob);
  const link = el("a", { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say(`Saved ${name}`);
}

/* A menu of file formats; `learners` is asked at the moment of the click. */
function exportMenu(holder, { label, text = "Export", testid, learners }) {
  const select = el("select", { "aria-label": label, "data-testid": testid, "data-action": true, "data-icon": "export" },
    el("option", { value: "", text, "data-icon": "export" }), ...FORMATS.map((format) => el("option", { value: format.value, text: format.label, "data-icon": format.icon })));
  select.addEventListener("change", () => {
    if (!select.value) return;
    save(learners(), select.value);
    select.value = "";
  });
  holder.classList.add("xport");
  holder.replaceChildren(select);
  window.combo?.(select);
}

/* The learners the table shows, in the order it shows them (a heading may have sorted it), every page. */
function shown() {
  const place = new Map([...document.querySelectorAll("#rows tr[data-id]")].map((line, index) => [line.dataset.id, index]));
  return visible().sort((one, two) => (place.get(one.id) ?? 0) - (place.get(two.id) ?? 0));
}

const picked = () => state.module.learners.filter((learner) => state.picked.has(learner.id));

function tick(label, checked, onChange, testid) {
  const input = el("input", { type: "checkbox", "aria-label": label, "data-testid": testid });
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  const box = el("label", { class: "tick", "data-keep": true }, input, el("i", { "aria-hidden": "true" }));
  box.addEventListener("click", (event) => event.stopPropagation());
  return box;
}

function pickMany(learners, on) {
  for (const learner of learners) state.picked[on ? "add" : "delete"](learner.id);
  paintPicks();
}

const rowTick = (learner) => tick(`Pick ${learner.name}`, state.picked.has(learner.id), (on) => pickMany([learner], on), `results-pick-${learner.id}`);
const headTick = () => tick("Pick every learner shown", false, (on) => pickMany(shown(), on), "results-pick-all");

function paintPicks() {
  const list = shown();
  const count = state.picked.size;
  for (const line of document.querySelectorAll("#rows tr[data-id]")) {
    const on = state.picked.has(line.dataset.id);
    line.classList.toggle("picked", on);
    const box = line.querySelector(".tick input");
    if (box) box.checked = on;
  }
  const inside = list.filter((learner) => state.picked.has(learner.id)).length;
  const all = document.querySelector("#head .tick input");
  if (all) { all.checked = list.length > 0 && inside === list.length; all.indeterminate = inside > 0 && inside < list.length; }
  bar.classList.toggle("on", count > 0);
  bar.inert = count === 0;
  document.getElementById("pick-count").textContent = `${plural(count, "learner")} picked`;
  document.getElementById("pick-all").hidden = inside === list.length;
  document.getElementById("pick-compare").disabled = count < 2;
  if (state.compare && count < 2) window.gac.closeCompare();
  else if (state.compare) window.gac.renderReport();
}

/* Items down, learners across: the marks each one earned, tinted by result. */
function compareTable(onOpen) {
  const learners = picked();
  const face = (learner) => {
    const button = el("button", { type: "button", title: learner.name, "aria-label": `Open the report of ${learner.name}`, "data-testid": `compare-open-${learner.id}` },
      avatar(learner.name, learner.repo), el("span", { text: learner.name.replace(/\s*\(.*$/, "").split(/\s+/).pop() }));
    button.addEventListener("click", () => onOpen(learner.id, button));
    return el("th", { scope: "col" }, button);
  };
  const cell = (learner, item) => {
    const mark = markOf(learner, item.key);
    return el("td", {}, el("span", { class: `tile ${mark.status}`, title: `${learner.name}, ${item.title}: ${word(mark.status)}` }, number(mark.earned)));
  };
  return el("div", { class: "cmp-scroll", tabindex: "0", role: "region", "aria-label": "Marks side by side" }, el("table", { class: "cmp" },
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, el("span", { class: "sr", text: "Item" })), ...learners.map(face))),
    el("tbody", {}, ...items().map((item) => el("tr", {}, el("th", { scope: "row" }, el("span", { class: "with-ico" }, itemGlyph(item.key), el("span", {}, item.short || item.title, el("small", { text: ` / ${number(item.marks)}` })))),
      ...learners.map((learner) => cell(learner, item))))),
    el("tfoot", {}, el("tr", {}, el("th", { scope: "row", text: "Total" }), ...learners.map((learner) => el("td", {}, el("b", { text: number(learner.percent) }), el("small", { text: "%" })))))));
}

function wirePicks({ onCompare }) {
  exportMenu(document.getElementById("export-shown"), { label: "Export the learners shown", testid: "results-export-shown", learners: shown });
  exportMenu(document.getElementById("pick-export"), { label: "Export the picked learners", testid: "results-export-picked", learners: () => shown().filter((learner) => state.picked.has(learner.id)).concat(picked().filter((learner) => !visible().includes(learner))) });
  exportMenu(document.getElementById("report-export"), { label: "Export this report", testid: "report-export",
    learners: () => (state.compare ? picked() : state.module.learners.filter((learner) => learner.id === state.open)) });
  document.getElementById("pick-all").addEventListener("click", () => pickMany(shown(), true));
  document.getElementById("pick-clear").addEventListener("click", () => { state.picked.clear(); paintPicks(); });
  document.getElementById("pick-compare").addEventListener("click", (event) => onCompare(event.currentTarget));
}

Object.assign(window.gac, { shown, picked, rowTick, headTick, paintPicks, compareTable, wirePicks });
})();
