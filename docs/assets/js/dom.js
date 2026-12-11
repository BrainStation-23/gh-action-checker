// Small DOM helpers, the shared icons and the chip control every page uses. Words come from the data.
window.gac = window.gac || {};
(() => {
const SPRITE = "#i-";
const STATUS = { pass: "s-pass", partial: "s-partial", fail: "s-fail", na: "s-na", missing: "s-missing", warn: "s-missing", clear: "s-clear" };
const SVG_NS = "http://www.w3.org/2000/svg";

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "style") node.style.cssText = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

/* An icon from the shared sprite (assets/js/icons.js). */
function glyph(name, cls = "i") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `${SPRITE}${name}`);
  svg.append(use);
  return svg;
}

function icon(status, extra = "") {
  return glyph(STATUS[status] || STATUS.na, extra);
}

/* A choice of a few values: chips with icons below five options, a plain select from five up.
   options: [{ value, label, icon }]; onPick(value) runs on every change. */
function choice(holder, { label, options, value, onPick, testid }) {
  holder.hidden = options.length < 2;
  if (options.length >= 5) {
    const select = el("select", { class: "pick", "aria-label": label, "data-testid": testid },
      ...options.map((option) => el("option", { value: option.value, text: option.label })));
    select.value = value;
    select.addEventListener("change", () => onPick(select.value));
    holder.replaceChildren(select);
    return;
  }
  const seg = el("div", { class: "seg", role: "group", "aria-label": label });
  for (const option of options) {
    const button = el("button", { type: "button", "aria-pressed": String(option.value === value), "data-testid": `${testid}-${option.value || "all"}`, title: option.label },
      option.icon ? glyph(option.icon) : null, el("span", { text: option.label }));
    button.addEventListener("click", () => {
      for (const other of seg.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
      onPick(option.value);
    });
    seg.append(button);
  }
  holder.replaceChildren(seg);
  window.site?.glide(seg, true);
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function when(stamp) {
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}

/* Replays a one-shot CSS animation class on a node. */
function replay(node, name) {
  if (calm.matches) return;
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

/* A ring that fills to `value` (0..1); `parts` adds coloured arcs instead: [{ value, tone, label }]. */
function ring(value, { size = 120, stroke = 12, parts = null, label = "", gap = 0 } = {}) {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("class", gap ? "ring gapped" : "ring");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  const circle = (cls, dash, offset) => {
    const node = document.createElementNS(SVG_NS, "circle");
    node.setAttribute("cx", size / 2); node.setAttribute("cy", size / 2); node.setAttribute("r", radius);
    node.setAttribute("stroke-width", stroke); node.setAttribute("class", cls);
    node.style.setProperty("--len", length.toFixed(2));
    if (dash !== undefined) node.style.setProperty("--dash", dash.toFixed(2));
    if (offset !== undefined) node.style.setProperty("--off", offset.toFixed(2));
    return node;
  };
  svg.append(circle("track"));
  const list = parts || [{ value, tone: "fill" }];
  let start = 0;
  for (const part of list) {
    const full = Math.max(0, Math.min(1, part.value)) * length;
    const dash = gap && full > gap * 2 ? full - gap : full;
    const arc = circle(`arc ${part.tone}`, dash, -start);
    if (part.label) arc.dataset.tip = part.label;
    svg.append(arc);
    start += full;
  }
  return svg;
}
Object.assign(window.gac, { calm, el, glyph, icon, choice, plural, when, replay, ring });
})();
