// Two live graphs of the module: every learner on one line of marks, over the bands, and the group's shape across
// the scored items with the open learner laid over it. Both read only the module's results and scoring rules.
(() => {
const { average, avatar, bands, calm, el, items, markOf, number, spring, state } = window.gac;
const NS = "http://www.w3.org/2000/svg";
const DOT = 38;
let lastShape = null;
let stopShape = null;

function svg(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

/* Rows of a beeswarm: each dot takes the lowest row where it does not touch a dot already placed. */
function rowsFor(learners, width) {
  const taken = [];
  const rows = new Map();
  for (const learner of [...learners].sort((one, two) => one.percent - two.percent)) {
    const x = (learner.percent / 100) * width;
    let row = 0;
    while ((taken[row] || []).some((other) => Math.abs(other - x) < DOT + 4)) row += 1;
    (taken[row] ||= []).push(x);
    rows.set(learner.id, row);
  }
  return rows;
}

function stripZones(box) {
  const zones = box.querySelector(".zones");
  const list = [...bands()].sort((one, two) => one.min - two.min);
  zones.replaceChildren(...list.map((band, index) => {
    const next = list[index + 1];
    const zone = el("span", { class: `zone tone-${band.tone || "grey"}` }, el("small", { text: band.title }));
    zone.style.left = `${band.min}%`;
    zone.style.width = `${(next ? next.min : 100) - band.min}%`;
    return zone;
  }));
}

function strip(onOpen, enter) {
  const box = document.getElementById("strip");
  const learners = state.module.learners;
  const field = box.querySelector(".field");
  stripZones(box);
  const rows = rowsFor(learners, Math.max(200, field.clientWidth));
  const height = Math.max(1, ...rows.values()) + 1;
  field.style.setProperty("--rows", String(height));
  const mean = average(learners, (learner) => learner.percent);
  const line = box.querySelector(".mean");
  line.style.left = `${mean}%`;
  line.dataset.label = `Average ${number(mean)}%`;
  line.hidden = learners.length === 0;
  const keep = new Set();
  for (const learner of learners) {
    keep.add(learner.id);
    let dot = field.querySelector(`:scope > [data-id="${CSS.escape(learner.id)}"]`);
    if (!dot) {
      dot = el("button", { type: "button", class: "dot", "data-id": learner.id, "data-testid": "results-strip-dot" });
      dot.style.left = "0%";
      field.append(dot);
    }
    if (dot.dataset.name !== learner.name) {
      dot.dataset.name = learner.name;
      dot.replaceChildren(avatar(learner.name, learner.repo, "fill"));
    }
    dot.classList.toggle("yes", learner.passed);
    dot.setAttribute("aria-current", String(state.open === learner.id));
    dot.dataset.tip = `${learner.name}: ${number(learner.percent)}%, ${learner.band}${learner.passed ? ", passed" : ""}`;
    dot.setAttribute("aria-label", `${dot.dataset.tip}. Open the report`);
    dot.onclick = () => onOpen(learner.id, dot);
    const place = () => {
      dot.style.left = `${learner.percent}%`;
      dot.style.setProperty("--row", String(rows.get(learner.id)));
    };
    if (enter && !calm.matches) requestAnimationFrame(() => requestAnimationFrame(place)); else place();
  }
  for (const dot of field.querySelectorAll(":scope > .dot")) if (!keep.has(dot.dataset.id)) dot.remove();
}

function point(index, count, value, radius) {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return [Math.cos(angle) * radius * value, Math.sin(angle) * radius * value];
}

function pathOf(values, radius) {
  return values.map((value, index) => point(index, values.length, value, radius).map((part) => part.toFixed(1)).join(",")).join(" ");
}

function groupShares(list) {
  return list.map((item) => {
    const counted = state.module.learners.map((learner) => markOf(learner, item.key)).filter((mark) => mark.status !== "na");
    return counted.length ? average(counted, (mark) => Number(mark.share) || 0) : 0;
  });
}

function shapeFrame(radius) {
  const frame = svg("g", { class: "frame" });
  const count = items().length;
  for (const level of [0.25, 0.5, 0.75, 1]) {
    frame.append(svg("polygon", { points: pathOf(Array(count).fill(level), radius), class: level === 1 ? "edge" : "" }));
  }
  items().forEach((item, index) => {
    const [x, y] = point(index, count, 1, radius);
    frame.append(svg("line", { x1: 0, y1: 0, x2: x.toFixed(1), y2: y.toFixed(1) }));
    const [lx, ly] = point(index, count, 1.16, radius);
    const label = svg("text", { x: lx.toFixed(1), y: ly.toFixed(1), "text-anchor": Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end", "dominant-baseline": "middle" });
    label.textContent = item.short || item.title;
    frame.append(label);
  });
  return frame;
}

function shape() {
  const box = document.getElementById("shape");
  const list = items();
  const card = document.getElementById("shape-card");
  card.hidden = list.length < 3;
  if (card.hidden) return;
  const radius = 108;
  const group = groupShares(list);
  const learner = state.module.learners.find((one) => one.id === state.open) || null;
  const mine = learner ? list.map((item) => Number(markOf(learner, item.key).share) || 0) : list.map(() => 0);
  let plot = box.querySelector("svg");
  const signature = `${state.module.key}:${list.map((item) => item.key).join(",")}`;
  if (!plot || plot.dataset.signature !== signature) {
    plot = svg("svg", { viewBox: "-190 -150 380 300", role: "img", "aria-label": "Share of marks per item" });
    plot.dataset.signature = signature;
    plot.append(shapeFrame(radius), svg("polygon", { class: "group" }), svg("polygon", { class: "mine" }), svg("g", { class: "tips" }));
    box.replaceChildren(plot);
    lastShape = null;
  }
  plot.querySelector(".group").setAttribute("points", pathOf(group, radius));
  const from = lastShape && lastShape.length === mine.length ? lastShape : mine.map(() => 0);
  const draw = (values) => { plot.querySelector(".mine").setAttribute("points", pathOf(values, radius)); };
  stopShape?.();
  if (calm.matches) { draw(mine); lastShape = mine; } else {
    stopShape = spring({ from: 0, to: 100, response: 0.55, damping: 0.86, onUpdate: (progress) => {
      const done = progress / 100;
      lastShape = from.map((value, index) => value + (mine[index] - value) * done);
      draw(lastShape);
    } });
  }
  plot.querySelector(".mine").classList.toggle("on", Boolean(learner));
  plot.querySelector(".tips").replaceChildren(...list.map((item, index) => {
    const [x, y] = point(index, list.length, learner ? mine[index] : group[index], radius);
    const mark = learner ? markOf(learner, item.key) : null;
    const text = learner ? `${item.title}: ${number(mark.earned)} of ${number(item.marks)}` : `${item.title}: group ${Math.round(group[index] * 100)}%`;
    const dot = svg("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 5, class: learner ? "mine-dot" : "group-dot", tabindex: "0", "data-tip": text, "aria-label": text });
    return dot;
  }));
  document.getElementById("shape-who").textContent = learner ? learner.name : "Open a learner to compare";
}

let watching = false;
function renderGraphs(onOpen, { enter = false } = {}) {
  strip(onOpen, enter);
  shape();
  if (watching) return;
  watching = true;
  let width = 0;
  new ResizeObserver(([entry]) => {
    const next = Math.round(entry.contentRect.width);
    if (next === width) return;
    width = next;
    if (state.module) strip(onOpen, false);
  }).observe(document.querySelector("#strip .field"));
}
Object.assign(window.gac, { renderGraphs });
})();
