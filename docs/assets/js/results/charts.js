// Charts of the whole module, drawn from its scoring rules. Bars keep their elements between renders, so a new
// module or filter moves them from where they are; every bar part is a button that filters the table.
(() => {
const { BUCKETS, average, bands, bucketOf, calm, category, el, glyph, items, levelIcon, levels, markOf, number, plural, ring, state, statuses, word } = window.gac;
const tip = document.getElementById("tip");

/* The tip floats above what the pointer is on, or below it near the top of the window. */
function showTip(target) {
  const box = target.getBoundingClientRect();
  const below = box.top < 120;
  tip.textContent = target.dataset.tip;
  tip.classList.toggle("below", below);
  tip.style.left = `${Math.min(window.innerWidth - 140, Math.max(140, box.left + box.width / 2))}px`;
  tip.style.top = `${below ? box.bottom : box.top}px`;
  tip.classList.add("on");
}

function tooltips() {
  const hide = () => { tip.classList.remove("on"); };
  for (const name of ["pointerover", "focusin"]) {
    document.addEventListener(name, (event) => {
      const target = event.target.closest?.("[data-tip]");
      if (target) showTip(target); else if (name === "pointerover") hide();
    });
  }
  document.addEventListener("focusout", hide);
  window.addEventListener("scroll", hide, { passive: true });
}

function keyed(container, key, make) {
  let node = container.querySelector(`:scope > [data-key="${CSS.escape(key)}"]`);
  if (!node) { node = make(); node.dataset.key = key; container.append(node); }
  return node;
}

function prune(container, keys) {
  for (const node of container.querySelectorAll(":scope > [data-key], :scope > p")) if (!keys.includes(node.dataset.key)) node.remove();
}

function pressed(filter) {
  const now = state.filter;
  return Boolean(now && ["kind", "key", "status", "index", "stack", "band", "level"].every((name) => now[name] === filter[name]));
}

function wire(button, filter, onFilter, tipText, count) {
  button.dataset.tip = tipText;
  button.setAttribute("aria-label", `${tipText}. List them`);
  button.setAttribute("aria-pressed", String(pressed(filter)));
  button.disabled = count === 0;
  button.onclick = () => onFilter(filter);
}

function itemRows(onFilter) {
  const box = document.getElementById("checks");
  const learners = state.module.learners;
  const order = statuses();
  for (const item of items()) {
    const kind = category(item.category);
    const marks = learners.map((learner) => markOf(learner, item.key));
    const counted = marks.filter((mark) => mark.status !== "na");
    const line = keyed(box, item.key, () => el("div", { class: "chart-row" },
      el("div", { class: "name" }, window.gac.itemGlyph(item.key, "item-ico"), el("span"), el("small")),
      el("div", { class: "stack-bar" }), el("div", { class: "r" }, el("b"), el("small"))));
    line.querySelector(".name > span:not(.item-ico)").textContent = item.title;
    const small = line.querySelector(".name small");
    small.className = `kind tone-${kind.tone || "grey"}`;
    small.replaceChildren(window.gac.kindGlyph(item.category), `${kind.title} · ${number(item.marks)} marks`);
    const bar = line.querySelector(".stack-bar");
    for (const status of order) {
      const part = keyed(bar, status, () => el("button", { type: "button", class: `seg-bar ${status}` }));
      const count = marks.filter((mark) => mark.status === status).length;
      part.style.setProperty("--w", `${learners.length ? (count / learners.length) * 100 : 0}%`);
      part.textContent = count && count / Math.max(1, learners.length) > 0.08 ? String(count) : "";
      wire(part, { kind: "item", key: item.key, status, label: `${item.title}: ${word(status).toLowerCase()}` }, onFilter,
        `${item.title}: ${plural(count, "learner")} ${word(status).toLowerCase()}`, count);
    }
    const mean = average(counted, (mark) => mark.earned);
    line.querySelector(".r b").textContent = counted.length ? number(mean) : "-";
    line.querySelector(".r small").textContent = `of ${number(item.marks)}`;
  }
  prune(box, items().map((item) => item.key));
  document.getElementById("status-legend").replaceChildren(...order.map((status) => el("span", {}, el("i", { class: status }), word(status))));
}

const BUCKET_LABELS = ["under 50%", "50–69%", "70–84%", "85–94%", "95–100%"];

function spread(onFilter) {
  const box = document.getElementById("spread");
  const learners = state.module.learners;
  const tallest = Math.max(1, ...BUCKETS.map((_, index) => learners.filter((learner) => bucketOf(learner) === index).length));
  BUCKETS.forEach((_, index) => {
    const inside = learners.filter((learner) => bucketOf(learner) === index);
    const yes = inside.filter((learner) => learner.passed).length;
    const label = BUCKET_LABELS[index];
    const col = keyed(box, String(index), () => el("button", { type: "button", class: "col" },
      el("span", { class: "stackv" }, el("i", { class: "yes" }), el("i", { class: "no" }), el("b")), el("small")));
    col.querySelector("i.yes").style.setProperty("--h", `${(yes / tallest) * 82}%`);
    col.querySelector("i.no").style.setProperty("--h", `${((inside.length - yes) / tallest) * 82}%`);
    col.querySelector("b").textContent = String(inside.length);
    col.querySelector("small").textContent = label;
    wire(col, { kind: "bucket", index, label: `Marks ${label}` }, onFilter, `${label}: ${plural(inside.length, "learner")}, ${yes} passed`, inside.length);
  });
  document.getElementById("spread-note").textContent = learners.length
    ? `Average ${number(average(learners, (learner) => learner.percent))}% of the marks. Green passed every must-pass item.`
    : "No marks yet.";
}

function levelRows(onFilter) {
  const card = document.getElementById("levels-card");
  const box = document.getElementById("levels");
  const found = levels();
  card.hidden = found.length === 0;
  for (const level of found) {
    const inside = state.module.learners.filter((learner) => learner.level === level);
    const yes = inside.filter((learner) => learner.passed).length;
    const mean = average(inside, (learner) => learner.percent);
    const line = keyed(box, level, () => el("button", { type: "button", class: "level-row" },
      el("span", { class: "name" }, glyph(levelIcon(level)), el("b"), el("small")), el("span", { class: "track" }, el("i")), el("span", { class: "r" })));
    line.querySelector(".name b").textContent = level;
    line.querySelector(".name small").textContent = `${yes} of ${plural(inside.length, "learner")} passed`;
    line.querySelector(".track i").style.setProperty("--v", (mean / 100).toFixed(3));
    line.querySelector(".r").textContent = inside.length ? `${number(mean)}%` : "-";
    wire(line, { kind: "level", level, label: `Level: ${level}` }, onFilter, `${level}: average ${number(mean)}%, ${yes} of ${inside.length} passed`, inside.length);
  }
  prune(box, found);
}

function bandRing(onFilter) {
  const card = document.getElementById("bands-card");
  const learners = state.module.learners;
  const list = bands();
  card.hidden = list.length === 0;
  if (!list.length) return;
  const counts = list.map((band) => learners.filter((learner) => learner.band === band.title).length);
  const parts = list.map((band, index) => ({ value: learners.length ? counts[index] / learners.length : 0, tone: `tone-${band.tone || "grey"}`, label: `${band.title}: ${plural(counts[index], "learner")}` }));
  const holder = document.getElementById("band-dial");
  holder.replaceChildren(ring(0, { size: 172, stroke: 20, parts, gap: 4, label: "Learners by band" }),
    el("b", {}, String(learners.length), el("small", { text: "learners" })));
  const legend = document.getElementById("band-legend");
  legend.replaceChildren(...list.map((band, index) => {
    const button = el("button", { type: "button", class: `band-key tone-${band.tone || "grey"}` },
      el("i"), glyph("medal"), el("span", { text: band.title }), el("small", { text: `${band.min}%+` }), el("b", { text: String(counts[index]) }));
    wire(button, { kind: "band", band: band.title, label: `Band: ${band.title}` }, onFilter, `${band.title} (${band.min}% and up): ${plural(counts[index], "learner")}`, counts[index]);
    return button;
  }));
}

function stacks(onFilter) {
  const box = document.getElementById("stacks");
  const found = {};
  for (const learner of state.module.learners) {
    for (const item of (learner.checks.test || {}).items || []) {
      const stack = found[item.stack] || (found[item.stack] = { runs: 0, good: 0, coverage: [] });
      stack.runs += 1;
      if (item.status === "pass") stack.good += 1;
      if (item.coverage !== null && item.coverage !== undefined) stack.coverage.push(Number(item.coverage));
    }
  }
  const names = Object.keys(found).sort();
  prune(box, names);
  if (!names.length) { box.append(el("p", { class: "line", text: "No unit test results in this module yet." })); return; }
  for (const name of names) {
    const data = found[name];
    const mean = data.coverage.length ? average(data.coverage, (value) => value) : null;
    const line = keyed(box, name, () => el("div", { class: "chart-row" }, el("div", { class: "name" }, el("span"), el("small")),
      el("div", { class: "stack-bar thin" }, el("button", { type: "button", class: "seg-bar pass" }), el("button", { type: "button", class: "seg-bar fail" })),
      el("div", { class: "r" }, el("b"), el("small"))));
    line.querySelector(".name span").textContent = name;
    line.querySelector(".name small").textContent = mean === null ? "no coverage" : `${mean.toFixed(1)}% coverage`;
    const filter = { kind: "stack", stack: name, label: `Stack: ${name}` };
    const [good, bad] = line.querySelectorAll(".seg-bar");
    good.style.setProperty("--w", `${(data.good / data.runs) * 100}%`);
    bad.style.setProperty("--w", `${((data.runs - data.good) / data.runs) * 100}%`);
    wire(good, filter, onFilter, `${name}: ${data.good} of ${plural(data.runs, "test run")} passed`, data.runs);
    wire(bad, filter, onFilter, `${name}: ${data.runs - data.good} of ${plural(data.runs, "test run")} failed`, data.runs);
    line.querySelector(".r b").textContent = `${data.good}/${data.runs}`;
    line.querySelector(".r small").textContent = "runs";
  }
}

function renderCharts(onFilter, { enter = false } = {}) {
  const holder = document.querySelector(".charts");
  holder.querySelectorAll(".bones").forEach((node) => node.remove());
  if (enter && !calm.matches) holder.classList.add("enter");
  itemRows(onFilter);
  spread(onFilter);
  levelRows(onFilter);
  bandRing(onFilter);
  stacks(onFilter);
  if (enter) requestAnimationFrame(() => requestAnimationFrame(() => holder.classList.remove("enter")));
}
Object.assign(window.gac, { tooltips, renderCharts });
})();
