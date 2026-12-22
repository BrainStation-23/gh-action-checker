// Where every mark went: learners on the left, the scored items in the middle, earned and lost on the right. A dot is
// about one mark; it takes its colour when it passes the item that scored it. Pointing at a learner, an item or a
// ribbon quiets the rest and tells `onFocus`, so the figures around the diagram can follow.
(() => {
const { avatar, average, bandTone, bands, calm, el, glyph, itemGlyph, items, markOf, number, plural, state } = window.gac;
const MOST_FACES = 12;
const MOST_DOTS = 1300;
// To stay light on the processor: at most 30 drawings a second while dots only drift, and they rest when nobody has
// touched the page for a while.
const DRIFT_GAP = 32;
const REST_AFTER = 20000;
const LAP = 15000;
const GAP = 10;
const BAR = 4;
const OUTCOMES = ["earned", "lost"];

const smooth = (t) => t * t * (3 - 2 * t);
const spread = (index) => (index * 0.618034) % 1;
const surname = (name) => name.replace(/\s*\(.*$/, "").trim().split(/\s+/).pop();
const fullName = (name) => name.replace(/\s*\(.*$/, "").trim() || name;

/* One source per learner; a large group is gathered into its bands so the diagram stays readable. */
function sources(learners) {
  if (learners.length <= MOST_FACES) return learners.map((learner) => ({ key: learner.id, title: fullName(learner.name), short: surname(learner.name), learners: [learner] }));
  return bands().map((band) => ({ key: band.title, title: band.title, short: band.title, tone: bandTone(band.title), learners: learners.filter((learner) => learner.band === band.title) }))
    .filter((source) => source.learners.length);
}

/* Stack `sizes` down a column of `height`, `GAP` apart; answers each block's top and size and the scale used. */
function column(sizes, height) {
  const total = sizes.reduce((sum, size) => sum + size, 0) || 1;
  const scale = (height - GAP * (sizes.length - 1)) / total;
  let top = 0;
  return sizes.map((size) => {
    const block = { top, size: size * scale, scale, used: 0 };
    top += block.size + GAP;
    return block;
  });
}
const take = (block, value) => { const top = block.top + block.used; block.used += value * block.scale; return [top, value * block.scale]; };

function build(host) {
  const canvas = el("canvas", { "aria-hidden": "true" });
  const note = el("div", { class: "flow-tip", role: "status" });
  const nodes = el("div", { class: "flow-nodes" });
  host.replaceChildren(canvas, nodes, note);
  const still = document.createElement("canvas");
  const flow = { host, canvas, note, nodes, still, pen: canvas.getContext("2d"), focus: null, level: new Map(), clock: 0, last: 0, frame: 0, seen: true, paused: false };
  new ResizeObserver(() => { if (flow.data && host.clientWidth !== flow.width) place(flow); }).observe(host);
  flow.touched = performance.now();
  for (const kind of ["pointermove", "scroll", "keydown"]) {
    addEventListener(kind, () => {
      const rested = performance.now() - flow.touched >= REST_AFTER;
      flow.touched = performance.now();
      if (rested) wake(flow);
    }, { passive: true });
  }
  new IntersectionObserver(([entry]) => { flow.seen = entry.isIntersecting; wake(flow); }).observe(host);
  new MutationObserver(() => { colours(flow); flow.settled = false; wake(flow); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  canvas.addEventListener("pointermove", (event) => pointAt(flow, event));
  canvas.addEventListener("pointerleave", () => focus(flow, null));
  canvas.addEventListener("click", () => { const source = flow.focus?.source; if (source?.learners.length === 1) flow.onOpen(source.learners[0].id, canvas); });
  return flow;
}

function colours(flow) {
  const css = getComputedStyle(document.documentElement);
  const read = (name) => css.getPropertyValue(name).trim();
  flow.ink = { plain: read("--flow-plain"), earned: read("--pass-fill"), lost: read("--fail-fill"), bar: read("--ink") };
}

function measure(learners, list) {
  const from = sources(learners);
  const cells = from.map((source) => list.map((item) => source.learners.reduce((sum, learner) => {
    const mark = markOf(learner, item.key);
    return { earned: sum.earned + mark.earned, lost: sum.lost + Math.max(0, mark.marks - mark.earned) };
  }, { earned: 0, lost: 0 })));
  return { from, list, cells };
}

const sumOf = (cells) => cells.reduce((sum, cell) => ({ earned: sum.earned + cell.earned, lost: sum.lost + cell.lost }), { earned: 0, lost: 0 });

/* Work out every ribbon and dot for the width at hand, then set the labels over them. */
function place(flow) {
  const { from, list, cells } = flow.data;
  const width = flow.width = flow.host.clientWidth;
  const small = width < 620;
  const height = flow.height = Math.max(small ? 470 : 430, from.length * (small ? 58 : 48), list.length * 36);
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  for (const sheet of [flow.canvas, flow.still]) { sheet.width = width * ratio; sheet.height = height * ratio; sheet.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0); }
  flow.host.style.setProperty("--flow-h", `${height}px`);
  const side = small ? [58, 62] : [Math.min(230, width * 0.22), 128];
  const x = flow.x = [side[0], side[0] + (width - side[0] - side[1]) * 0.46, width - side[1]];
  const all = sumOf(cells.flat());
  const left = column(cells.map((row) => { const sum = sumOf(row); return sum.earned + sum.lost; }), height);
  const middle = column(list.map((_, at) => { const sum = sumOf(cells.map((row) => row[at])); return sum.earned + sum.lost; }), height);
  const right = column([all.earned, all.lost], height);
  flow.ribbons = [];
  const pieces = [];
  from.forEach((source, row) => list.forEach((item, at) => OUTCOMES.forEach((outcome) => pieces.push({ source, item, row, at, outcome, value: cells[row][at][outcome] }))));
  for (const piece of pieces) piece.a = take(left[piece.row], piece.value);
  for (const outcome of OUTCOMES) for (const piece of pieces) if (piece.outcome === outcome) piece.b = take(middle[piece.at], piece.value);
  for (let at = 0; at < list.length; at += 1) for (const piece of pieces) if (piece.at === at) piece.c = take(right[OUTCOMES.indexOf(piece.outcome)], piece.value);
  flow.ribbons = pieces.filter((piece) => piece.value > 0);
  const density = Math.min(1, MOST_DOTS / (all.earned + all.lost || 1));
  const each = Math.round(1 / density);
  document.getElementById("flow-note").textContent = `Each dot is about ${each === 1 ? "one mark" : `${each} marks`}. Point at a learner or an item to follow it.`;
  flow.dots = [];
  for (const ribbon of flow.ribbons) {
    const count = Math.round(ribbon.value * density);
    for (let step = 0; step < count; step += 1) {
      const seed = flow.dots.length + 1;
      flow.dots.push({ ribbon, lane: (step + 0.5) / count, phase: spread(seed), pace: 0.85 + spread(seed * 7) * 0.3 });
    }
  }
  flow.bars = [[x[0] - BAR, left, from], [x[1] - BAR / 2, middle, list], [x[2], right, OUTCOMES]];
  labels(flow, left, middle, right, all);
  colours(flow);
  flow.settled = false;
  wake(flow);
}

function labels(flow, left, middle, right, all) {
  const { width } = flow;
  const { from, list } = flow.data;
  const middleOf = (block) => `${(block.top + block.size / 2).toFixed(1)}px`;
  const watch = (node, target) => {
    node.addEventListener("pointerenter", () => focus(flow, target));
    node.addEventListener("pointerleave", () => focus(flow, null));
    node.addEventListener("focus", () => focus(flow, target));
    node.addEventListener("blur", () => focus(flow, null));
    return node;
  };
  flow.nodes.replaceChildren(
    ...from.map((source, row) => {
      const one = source.learners.length === 1 ? source.learners[0] : null;
      const percent = average(source.learners, (learner) => learner.percent);
      const node = el("button", { type: "button", class: "fl from", style: `top:${middleOf(left[row])};width:${flow.x[0] - 12}px;--i:${row}`, title: source.title, "data-id": one?.id || "", "data-key": source.key,
        "aria-current": String(Boolean(one) && one.id === state.open), "data-testid": `results-cell-${source.key}`,
        "aria-label": one ? `${source.title}: ${one.passed ? "passed" : "not passed yet"}, ${number(percent)}% of the marks. Open the report` : `${source.title}: ${plural(source.learners.length, "learner")}, average ${number(percent)}%` },
        one ? avatar(one.name, one.repo) : el("span", { class: `dotband tone-${source.tone}` }, glyph("medal")),
        el("span", {}, el("b", { text: width < 960 ? source.short : source.title }), el("small", { text: `${number(percent)}%` })));
      node.addEventListener("click", () => { if (one) flow.onOpen(one.id, node); });
      return watch(node, { source });
    }),
    ...list.map((item, at) => watch(el("span", { class: "fl item", tabindex: "0", style: `top:${middleOf(middle[at])};left:${flow.x[1]}px;--i:${at}`, "data-item": item.key, "aria-label": `${item.title}, ${number(item.marks)} marks each` },
      itemGlyph(item.key), el("b", { text: item.short || item.title })), { item })),
    ...OUTCOMES.map((outcome, at) => watch(el("span", { class: `fl to ${outcome}`, tabindex: "0", style: `top:${middleOf(right[at])};left:${flow.x[2] + 14}px`, "data-outcome": outcome },
      el("b", { text: outcome === "earned" ? "Earned" : "Lost" }), el("small", { text: `${Math.round(all[outcome])} marks` })), { outcome })));
}

const inFocus = (ribbon, wanted) => !wanted || ((!wanted.source || wanted.source === ribbon.source) && (!wanted.item || wanted.item === ribbon.item) && (!wanted.outcome || wanted.outcome === ribbon.outcome));

function focus(flow, target, point) {
  const same = target?.source === flow.focus?.source && target?.item === flow.focus?.item && target?.outcome === flow.focus?.outcome;
  if (!same) {
    flow.focus = target;
    flow.settled = false;
    const near = flow.ribbons.filter((ribbon) => inFocus(ribbon, target));
    for (const node of flow.nodes.children) {
      const lit = !target || near.some((ribbon) => ribbon.source.key === node.dataset.key || ribbon.item.key === node.dataset.item || ribbon.outcome === node.dataset.outcome);
      node.classList.toggle("dim", !lit);
    }
    flow.onFocus(target ? { ...target, ...near.reduce((sum, ribbon) => ({ ...sum, [ribbon.outcome]: sum[ribbon.outcome] + ribbon.value }), { earned: 0, lost: 0 }) } : null);
    wake(flow);
  }
  tip(flow, target, point);
}

function tip(flow, target, point) {
  flow.note.classList.toggle("on", Boolean(target && point));
  if (!target || !point) return;
  const near = flow.ribbons.filter((ribbon) => inFocus(ribbon, { source: target.source, item: target.item }));
  const earned = near.reduce((sum, ribbon) => sum + (ribbon.outcome === "earned" ? ribbon.value : 0), 0);
  const total = near.reduce((sum, ribbon) => sum + ribbon.value, 0);
  flow.note.replaceChildren(el("span", { text: [target.source?.title, target.item?.title].filter(Boolean).join(", ") }),
    el("b", { text: `${number(earned)} of ${number(total)} marks` }), el("span", { text: total - earned > 0.05 ? `${number(total - earned)} lost` : "Nothing lost" }));
  const wide = flow.note.offsetWidth;
  flow.note.style.transform = `translate(${Math.max(4, Math.min(flow.width - wide - 4, point.x + 16))}px, ${Math.max(4, point.y - 84)}px)`;
}

/* The ribbon under the pointer, or none. */
function pointAt(flow, event) {
  const box = flow.canvas.getBoundingClientRect();
  const point = { x: event.clientX - box.left, y: event.clientY - box.top };
  const [first, second, third] = flow.x;
  const early = point.x < second;
  if (point.x < first || point.x > third) { focus(flow, null); return; }
  const t = smooth(early ? (point.x - first) / (second - first) : (point.x - second) / (third - second));
  let best = null;
  let gap = 7;
  for (const ribbon of flow.ribbons) {
    const [start, end] = early ? [ribbon.a, ribbon.b] : [ribbon.b, ribbon.c];
    const centre = start[0] + start[1] / 2 + (end[0] + end[1] / 2 - start[0] - start[1] / 2) * t;
    const away = Math.max(0, Math.abs(centre - point.y) - (start[1] + (end[1] - start[1]) * t) / 2);
    if (away < gap) { best = ribbon; gap = away; }
  }
  focus(flow, best && { source: best.source, item: best.item }, point);
}

function wake(flow) {
  if (!flow.frame && flow.seen && flow.data) flow.frame = requestAnimationFrame((now) => { flow.last = now; draw(flow, now); });
}

const STEPS = 18;
function band(pen, x0, x1, start, end) {
  pen.beginPath();
  for (let step = 0; step <= STEPS; step += 1) pen.lineTo(x0 + (x1 - x0) * step / STEPS, start[0] + (end[0] - start[0]) * smooth(step / STEPS));
  for (let step = STEPS; step >= 0; step -= 1) pen.lineTo(x0 + (x1 - x0) * step / STEPS, start[0] + start[1] + (end[0] + end[1] - start[0] - start[1]) * smooth(step / STEPS));
  pen.fill();
}

/* The ribbons change only while the focus fades, so they are kept on a sheet of their own. */
function drawRibbons(flow) {
  const pen = flow.still.getContext("2d");
  pen.clearRect(0, 0, flow.width, flow.height);
  let moving = false;
  for (const ribbon of flow.ribbons) {
    const goal = inFocus(ribbon, flow.focus) ? (flow.focus ? 1 : 0.5) : 0.08;
    const before = ribbon.light ?? goal;
    ribbon.light = calm.matches || Math.abs(goal - before) < 0.01 ? goal : before + (goal - before) * 0.18;
    moving ||= ribbon.light !== goal;
    pen.globalAlpha = ribbon.light * 0.09;
    pen.fillStyle = flow.ink.plain;
    band(pen, flow.x[0], flow.x[1], ribbon.a, ribbon.b);
    pen.globalAlpha = ribbon.light * 0.12;
    pen.fillStyle = flow.ink[ribbon.outcome];
    band(pen, flow.x[1], flow.x[2], ribbon.b, ribbon.c);
  }
  pen.globalAlpha = 1;
  flow.bars.forEach(([x, blocks], at) => blocks.forEach((block, index) => {
    pen.fillStyle = at === 2 ? flow.ink[OUTCOMES[index]] : flow.ink.plain;
    pen.beginPath();
    pen.roundRect(x, block.top, BAR, Math.max(2, block.size), 2);
    pen.fill();
  }));
  flow.settled = !moving;
}

function draw(flow, now) {
  flow.frame = 0;
  const run = !flow.paused && !calm.matches && performance.now() - flow.touched < REST_AFTER;
  if (run && flow.settled && now - flow.last < DRIFT_GAP) {
    flow.frame = requestAnimationFrame((next) => draw(flow, next));
    return;
  }
  if (run) flow.clock += Math.min(50, now - flow.last);
  flow.last = now;
  if (!flow.settled) drawRibbons(flow);
  const { pen, x } = flow;
  pen.clearRect(0, 0, flow.width, flow.height);
  pen.drawImage(flow.still, 0, 0, flow.width, flow.height);
  const turn = (x[1] - x[0]) / (x[2] - x[0]);
  for (const dot of flow.dots) {
    const { a, b, c, light, outcome } = dot.ribbon;
    const way = (dot.phase + flow.clock * dot.pace / LAP) % 1;
    const early = way < turn;
    const t = smooth(early ? way / turn : (way - turn) / (1 - turn));
    const [start, end] = early ? [a, b] : [b, c];
    const top = start[0] + (end[0] - start[0]) * t;
    const size = start[1] + (end[1] - start[1]) * t;
    pen.globalAlpha = Math.min(1, light * 1.7) * Math.min(1, way * 16, (1 - way) * 16);
    pen.fillStyle = early ? flow.ink.plain : flow.ink[outcome];
    pen.fillRect(x[0] + (x[2] - x[0]) * way - 1.5, top + size * dot.lane - 1.5, 3, 3);
  }
  pen.globalAlpha = 1;
  if (flow.seen && (run || !flow.settled)) flow.frame = requestAnimationFrame((next) => draw(flow, next));
}

let shared = null;
function renderFlow(host, { onOpen, onFocus }) {
  shared ||= build(host);
  Object.assign(shared, { onOpen, onFocus, focus: null, data: measure(state.module.learners, items()) });
  host.classList.toggle("none", !state.module.learners.length);
  if (state.module.learners.length) place(shared);
}

function pauseFlow(on) {
  shared.paused = on;
  wake(shared);
}
Object.assign(window.gac, { renderFlow, pauseFlow, MOST_FACES });
})();
