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

/* A choice of a few values: chips with icons below five short options; a menu (native select in a pill,
   so phones get their own picker) from five up, or when `menu` names its icon.
   options: [{ value, label, icon }]; onPick(value) runs on every change. */
function choice(holder, { label, options, value, onPick, testid, menu = "", multiple = false }) {
  holder.hidden = options.length < 2;
  if (menu || multiple || options.length >= 5) {
    const select = el("select", { class: "pick", "aria-label": label, "data-testid": testid, "data-icon": menu || null, multiple: multiple || null },
      ...options.map((option) => el("option", { value: option.value, text: option.label, "data-icon": option.icon || null, "data-image": option.image || null, "data-count": option.count ?? null })));
    const picked = multiple ? value : [value];
    for (const option of select.options) option.selected = option.value ? picked.includes(option.value) : picked.length === 0 || picked.includes("");
    select.addEventListener("change", () => onPick(multiple ? [...select.selectedOptions].map((option) => option.value).filter(Boolean) : select.value));
    holder.replaceChildren(el("span", { class: "menu" }, el("span", { class: "k", text: label }), select));
    window.combo?.(select);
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
/* The GitHub picture of the repo's owner over a placeholder of initials; the placeholder stays if it fails. */
const OWNER = /^(?:https?:\/\/github\.com\/)?([A-Za-z0-9][A-Za-z0-9-]{0,38})\//;
function initialsOf(name) {
  const words = name.replace(/\(.*?\)/g, " ").split(/\s+/).filter((word) => word && !word.endsWith("."));
  const list = words.length ? words : [name || "?"];
  const last = list[list.length - 1];
  if (list.length > 1 && /^\d+$/.test(last)) return (list[0][0] + last.slice(0, 2)).toUpperCase();
  return (list.length > 1 ? list[0][0] + last[0] : list[0][0]).toUpperCase();
}
function hueOf(name) {
  let total = 0;
  [...name].forEach((char, index) => { total += char.charCodeAt(0) * (index + 1); });
  return total % 360;
}
/* GitHub draws a two-tone pattern on a light grey ground for an account with no photo: the initials stay then. */
function plainPicture(picture) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 20;
    const paint = canvas.getContext("2d", { willReadFrequently: true });
    paint.imageSmoothingEnabled = false;
    paint.drawImage(picture, 0, 0, 20, 20);
    const tones = new Set();
    const pixels = paint.getImageData(0, 0, 20, 20).data;
    for (let at = 0; at < pixels.length; at += 4) tones.add(`${pixels[at]},${pixels[at + 1]},${pixels[at + 2]}`);
    return tones.size <= 2 && tones.has("240,240,240");
  } catch {
    return false;
  }
}
function showPicture(picture) {
  if (plainPicture(picture)) picture.remove(); else picture.classList.add("on");
}
function avatar(name, repo, size = "") {
  const node = document.createElement("span");
  node.className = `ava ${size}`.trim();
  node.style.setProperty("--hue", String(hueOf(name)));
  node.setAttribute("aria-hidden", "true");
  node.textContent = initialsOf(name);
  const owner = OWNER.exec(repo || "");
  if (!owner) return node;
  const picture = new Image(48, 48);
  picture.alt = "";
  picture.loading = "lazy";
  picture.decoding = "async";
  picture.referrerPolicy = "no-referrer";
  picture.crossOrigin = "anonymous";
  picture.addEventListener("load", () => showPicture(picture), { once: true });
  picture.addEventListener("error", () => picture.remove(), { once: true });
  picture.src = `https://avatars.githubusercontent.com/${owner[1]}?s=96`;
  node.append(picture);
  return node;
}
/* A check's detail ("a; b: x, y, z") as a list, long runs of names as small chips; the learner page follows the
   same rules (scripts/web/learner/reasons.js). */
const REASON_LABEL = /^([A-Za-z][\w ./()-]{1,48}?): (.+)$/s;
const REASON_LIST = /\b(missing|does not cover|errors in|found by|clean|not passed|did not run)\b(\s*\(\d+\))?[: ]*/i;
const commaCount = (text) => (text.match(/,/g) || []).length;
function tokenChips(lead, rest) {
  const tokens = rest.split(",").map((token) => token.trim()).filter(Boolean);
  return [lead, lead ? ` (${tokens.length})` : `(${tokens.length})`, el("span", { class: "toks" }, ...tokens.map((token) => el("code", { text: token })))];
}
function reasonItem(text) {
  const match = REASON_LABEL.exec(text);
  const [label, rest] = match ? [match[1], match[2]] : ["", text];
  const labelList = label ? REASON_LIST.exec(label) : null;
  if (labelList && labelList.index === 0 && commaCount(rest) >= 2) return el("li", {}, el("span", {}, ...tokenChips(el("b", { text: label }), rest)));
  const head = label ? el("b", { text: `${label}: ` }) : null;
  const inner = REASON_LIST.exec(rest);
  const after = inner ? rest.slice(inner.index + inner[0].length) : "";
  if (inner && commaCount(after) >= 2) {
    const lead = rest.slice(0, inner.index + inner[0].length).replace(/[: ]+$/, "").replace(/\s*\(\d+\)$/, "");
    return el("li", {}, el("span", {}, head, ...tokenChips(lead, after)));
  }
  const tokens = rest.split(",").map((token) => token.trim());
  if (tokens.length >= 2 && tokens.every((token) => token && !token.includes(" ") && /[/.]/.test(token))) {
    return el("li", {}, el("span", {}, head, ...tokenChips("", rest)));
  }
  return el("li", {}, el("span", {}, head, rest));
}
function reasons(detail) {
  const text = String(detail ?? "").trim();
  if (!text) return null;
  return el("ul", { class: "why" }, ...text.split("; ").map((part) => part.trim()).filter(Boolean).map(reasonItem));
}
/* One common line icon per scored item; an item the scoring adds later gets the plain file icon. */
const ITEM_ICONS = { aidlc: "it-aidlc", bmad: "it-bmad", lint: "it-lint", architecture: "it-arch", test: "it-test", secrets: "it-secrets",
  vulnerabilities: "it-vulns", security: "it-vulns", quality: "it-quality", docker: "it-docker", sonar: "it-sonar" };
/* Any element with data-icon (a section title, a label) leads with that icon in a glass tile; markup only names it. */
function decorate(root = document) {
  for (const node of root.querySelectorAll("[data-icon]:not(select, option, .combo *)")) {
    if (node.querySelector(":scope > .lead-ico")) continue;
    node.prepend(el("span", { class: "gt lead-ico", "aria-hidden": "true" }, glyph(node.dataset.icon)));
  }
}
decorate();
const KIND_ICONS = { must: "s-pass", should: "s-partial", good: "trend" };
const kindGlyph = (key) => glyph(KIND_ICONS[key] || "layers");
const itemIcon = (key) => ITEM_ICONS[key] || "file";
const itemGlyph = (key, cls = "it-tile") => el("span", { class: cls, "data-item": key, "aria-hidden": "true" }, glyph(itemIcon(key)));
/* Called once a page has put its data in place. A timer stands in when the page is hidden and draws no frames. */
function painted() {
  const done = () => document.documentElement.classList.remove("first-paint");
  requestAnimationFrame(() => requestAnimationFrame(done));
  setTimeout(done, 400);
}
Object.assign(window.gac, { painted, calm, el, glyph, icon, choice, plural, when, replay, ring, avatar, reasons, itemIcon, itemGlyph, kindGlyph, decorate });
})();
