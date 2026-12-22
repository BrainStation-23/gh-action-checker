// Results page: reads the results from docs/data/site.js (written by the scoreboard job) and wires every view to one state.
// What is scored, its categories and marks come with each module (config/scoring.yml), so the page has no list of its own.
(() => {
const { createSheet, el, glyph, keyboard, load, markOpen, markRows, onPhoneChange, renderCharts, renderControls, renderGraphs, renderPlate, renderReport, renderRows, state, tooltips, visible, when } = window.gac;
const sheet = createSheet({
  sheet: document.getElementById("report"),
  grip: document.getElementById("grip"),
  scrim: document.getElementById("scrim"),
  close: document.getElementById("close"),
});

function remember() {
  history.replaceState(null, "", `#${state.module.key}${state.open ? "/" + state.open : ""}`);
}

function openLearner(id, trigger) {
  const changed = state.open !== id;
  state.open = id;
  remember();
  markOpen();
  markRows();
  if (changed || !sheet.narrow) renderReport({ animate: changed });
  renderGraphs(openLearner);
  sheet.open(trigger);
}

function setFilter(filter) {
  const same = state.filter && JSON.stringify(state.filter) === JSON.stringify(filter);
  state.filter = same ? null : filter;
  renderRows(openLearner, clearFilter, { animate: true });
  renderCharts(setFilter);
  if (!same) document.querySelector(".board").scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearFilter() {
  state.filter = null;
  renderRows(openLearner, clearFilter, { animate: true });
  renderCharts(setFilter);
}

function renderModules() {
  const holder = document.getElementById("modules");
  holder.classList.toggle("solo", state.data.modules.length < 2);
  holder.replaceChildren(...state.data.modules.map((module) => {
    const note = module.week || (module.active ? "" : "archived");
    const button = el("button", { type: "button", "aria-pressed": String(module.key === state.module.key), "data-testid": `results-module-${module.key}` },
      glyph("layers"), el("span", {}, module.title, note ? el("small", { text: ` · ${note}` }) : null));
    button.addEventListener("click", () => {
      if (module.key === state.module.key) return;
      Object.assign(state, { module, open: null, project: [], level: [], filter: null });
      renderAll({ enter: true });
    });
    return button;
  }));
  window.site?.glide(holder, true);
}

function renderUpdated() {
  const updated = document.getElementById("updated");
  updated.replaceChildren(`Updated ${when(state.module.updated || state.data.generated)}`);
  if (/^https:\/\//.test(state.module.run || "")) updated.append(el("a", { href: state.module.run, rel: "noopener", "aria-label": "Open the run on GitHub" }, "Run", glyph("out")));
}

function pick(name, value) {
  state[name] = value;
  renderRows(openLearner, clearFilter, { animate: true });
}

function renderAll({ enter = false } = {}) {
  remember();
  renderModules();
  renderUpdated();
  renderPlate(openLearner, { enter });
  renderControls(pick);
  renderRows(openLearner, clearFilter, { animate: enter });
  renderReport();
  renderCharts(setFilter, { enter });
  renderGraphs(openLearner, { enter });
}

function wire() {
  const rerows = () => renderRows(openLearner, clearFilter, { animate: true });
  document.getElementById("q").addEventListener("input", (event) => { state.query = event.target.value; renderRows(openLearner, clearFilter); });
  document.getElementById("group").addEventListener("click", (event) => {
    state.group = !state.group;
    event.currentTarget.setAttribute("aria-pressed", String(state.group));
    rerows();
  });
  for (const button of document.querySelectorAll("[data-show]")) {
    button.addEventListener("click", () => {
      state.show = button.dataset.show;
      for (const other of document.querySelectorAll("[data-show]")) other.setAttribute("aria-pressed", String(other === button));
      rerows();
    });
  }
  onPhoneChange(() => state.module && renderRows(openLearner, clearFilter));
  keyboard();
  tooltips();
  window.gac.attachSuggest(openLearner);
}

function fail(message) {
  document.documentElement.classList.add("ready");
  document.getElementById("updated").textContent = "";
  document.getElementById("lead").textContent = message;
  document.getElementById("leadsub").textContent = "Results appear here after the check-all workflow finishes a run.";
}

function start() {
  const data = load();
  if (!data) { fail("The results could not be loaded."); return; }
  if (!data.modules || !data.modules.length) { fail("No run has finished yet."); return; }
  state.data = data;
  document.documentElement.classList.add("ready");
  const [key, id] = decodeURIComponent(location.hash.slice(1)).split("/");
  state.module = data.modules.find((module) => module.key === key) || data.modules[0];
  const named = state.module.learners.some((learner) => learner.id === id);
  state.open = named ? id : sheet.narrow ? null : (visible()[0] || {}).id || null;
  renderAll({ enter: true });
  if (named && sheet.narrow) sheet.open();
}

wire();
start();
})();
