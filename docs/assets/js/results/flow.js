// Where every mark went: learners on the left, the scored items in the middle, earned and lost on the right. A dot is
// about one mark; it takes its colour when it passes the item that scored it. Pointing at a learner, an item or a
// ribbon quiets the rest and tells `onFocus`, so the figures around the diagram can follow.
(() => {
const { avatar, average, bandTone, bands, calm, createDots, el, glyph, itemGlyph, items, markOf, number, plural, state } = window.gac;
const MOST_FACES = 12;
const MOST_DOTS = 1300;
// To stay light: at most 60 frames a second on faster screens and none while the page scrolls. The dots move while the
// figure is being looked at (it came into view, or the pointer is on it), then slow down and rest.
const FRAME_GAP = 14;
const SCROLL_REST = 140;
const REST_AFTER = 10000;
const SLOW_DOWN = 1200;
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
  const still = el("canvas", { "aria-hidden": "true" });
  const canvas = el("canvas", { "aria-hidden": "true" });
  const note = el("div", { class: "flow-tip", role: "status" });
  const nodes = el("div", { class: "flow-nodes" });
  host.replaceChildren(still, canvas, nodes, note);
  const flow = { host, canvas, note, nodes, still, dots: createDots(canvas), focus: null, level: new Map(), clock: 0, last: 0, frame: 0, seen: true, paused: false };
  new ResizeObserver(() => { if (flow.data && host.clientWidth !== flow.width) place(flow); }).observe(host);
  flow.touched = performance.now();
  const touch = () => { flow.touched = performance.now(); wake(flow); };
  for (const kind of ["pointermove", "focusin"]) host.addEventListener(kind, touch, { passive: true });
  let scrolled = 0;
  addEventListener("scroll", () => {
    flow.scrolling = true;
    clearTimeout(scrolled);
    scrolled = setTimeout(() => { flow.scrolling = false; if (flow.seen) touch(); }, SCROLL_REST);
  }, { passive: true });
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); flow.gone = true; });
  canvas.addEventListener("webglcontextrestored", () => { flow.gone = false; flow.dots.again(); colours(flow); flow.settled = false; wake(flow); });
  new IntersectionObserver(([entry]) => { flow.seen = entry.isIntersecting; if (flow.seen) touch(); }, { threshold: 0.12 }).observe(host);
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
  flow.dots.colours(flow.ink);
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
  flow.still.width = width * ratio;
  flow.still.height = height * ratio;
  flow.still.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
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
  for (const ribbon of flow.ribbons) Object.assign(ribbon, { early: band(x[0], x[1], ribbon.a, ribbon.b), late: band(x[1], x[2], ribbon.b, ribbon.c) });
  const density = Math.min(1, MOST_DOTS / (all.earned + all.lost || 1));
  const each = Math.round(1 / density);
  document.getElementById("flow-note").textContent = `Each dot is about ${each === 1 ? "one mark" : `${each} marks`}. Point at a learner or an item to follow it.`;
  const dots = [];
  for (const ribbon of flow.ribbons) {
    const count = Math.round(ribbon.value * density);
    for (let step = 0; step < count; step += 1) {
      const seed = dots.length + 1;
      dots.push({ ribbon, lane: (step + 0.5) / count, phase: spread(seed), pace: 0.85 + spread(seed * 7) * 0.3 });
    }
  }
  flow.dots.load({ dots, x, width, height, ratio });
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
  tip(flow, target, point, same);
}

function tip(flow, target, point, same) {
  flow.note.classList.toggle("on", Boolean(target && point));
  if (!target || !point) return;
  if (!same || !flow.wide) fillTip(flow, target);
  flow.note.style.transform = `translate(${Math.max(4, Math.min(flow.width - flow.wide - 4, point.x + 16))}px, ${Math.max(4, point.y - 84)}px)`;
}

function fillTip(flow, target) {
  const near = flow.ribbons.filter((ribbon) => inFocus(ribbon, { source: target.source, item: target.item }));
  const earned = near.reduce((sum, ribbon) => sum + (ribbon.outcome === "earned" ? ribbon.value : 0), 0);
  const total = near.reduce((sum, ribbon) => sum + ribbon.value, 0);
  flow.note.replaceChildren(el("span", { text: [target.source?.title, target.item?.title].filter(Boolean).join(", ") }),
    el("b", { text: `${number(earned)} of ${number(total)} marks` }), el("span", { text: total - earned > 0.05 ? `${number(total - earned)} lost` : "Nothing lost" }));
  flow.wide = flow.note.offsetWidth;
}

/* The ribbon under the pointer, or none. */
function pointAt(flow, event) {
  const point = { x: event.offsetX, y: event.offsetY };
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
  if (!flow.frame && flow.seen && flow.data) flow.frame = requestAnimationFrame((now) => { flow.last = now - FRAME_GAP; draw(flow, now); });
}

const STEPS = 18;
function band(x0, x1, start, end) {
  const pen = new Path2D();
  for (let step = 0; step <= STEPS; step += 1) pen.lineTo(x0 + (x1 - x0) * step / STEPS, start[0] + (end[0] - start[0]) * smooth(step / STEPS));
  for (let step = STEPS; step >= 0; step -= 1) pen.lineTo(x0 + (x1 - x0) * step / STEPS, start[0] + start[1] + (end[0] + end[1] - start[0] - start[1]) * smooth(step / STEPS));
  return pen;
}

/* The ribbons change only while the focus fades, so they lie on a sheet of their own under the dots. */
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
    pen.fill(ribbon.early);
    pen.globalAlpha = ribbon.light * 0.12;
    pen.fillStyle = flow.ink[ribbon.outcome];
    pen.fill(ribbon.late);
  }
  pen.globalAlpha = 1;
  flow.bars.forEach(([x, blocks], at) => blocks.forEach((block, index) => {
    pen.fillStyle = at === 2 ? flow.ink[OUTCOMES[index]] : flow.ink.plain;
    pen.beginPath();
    pen.roundRect(x, block.top, BAR, Math.max(2, block.size), 2);
    pen.fill();
  }));
  flow.settled = !moving;
  flow.dots.light();
}

function draw(flow, now) {
  flow.frame = 0;
  if (flow.gone) return;
  const left = REST_AFTER - (performance.now() - flow.touched);
  const run = flow.seen && flow.dots.moves && !flow.paused && !flow.scrolling && !calm.matches && left > 0;
  if (run !== flow.live) document.documentElement.classList.toggle("flow-live", flow.live = run);
  const early = now - flow.last < FRAME_GAP;
  if (!early || !flow.settled) {
    if (run) flow.clock += Math.min(50, now - flow.last) * Math.min(1, left / SLOW_DOWN);
    flow.last = now;
    if (!flow.settled) drawRibbons(flow);
    flow.dots.draw(flow.clock);
  }
  if (flow.seen && (run || !flow.settled)) flow.frame = requestAnimationFrame((next) => draw(flow, next));
}

let shared = null;
function renderFlow(host, { onOpen, onFocus }) {
  shared ||= build(host);
  if (!shared.dots.moves) document.getElementById("flow-pause").hidden = true;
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
