// DOM helpers. Text from learners' repos is only ever set as text, never parsed as HTML.
const SVG_NS = "http://www.w3.org/2000/svg";

function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function svg(cls, path) {
  const node = document.createElementNS(SVG_NS, "svg");
  if (cls) node.setAttribute("class", cls);
  node.setAttribute("viewBox", "0 0 24 24");
  node.setAttribute("aria-hidden", "true");
  const stroke = document.createElementNS(SVG_NS, "path");
  stroke.setAttribute("d", path || "");
  node.append(stroke);
  return node;
}

const line = (name) => svg("li", ICONS.line[name]);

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


// A scored item's own icon in its glass tile (tiles.css), drawn from the shared sprite (icons.js).
function itemTile(icon) {
  const node = document.createElementNS(SVG_NS, "svg");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#i-${icon || "file"}`);
  node.setAttribute("class", "it");
  node.append(use);
  return h("span", { class: "it-tile", "data-item": (icon || "").replace(/^it-/, ""), "aria-hidden": "true" }, node);
}

function statusIcon(name) {
  const box = h("i", { class: `ico ${name}`, "aria-hidden": "true" });
  box.append(svg("", ICONS.status[name] || ICONS.status.na));
  return box;
}

const chip = (name, label) => h("span", { class: `chip ${name}` }, statusIcon(name), label || ICONS.labels[name] || name);
const heading = (icon, text) => h("h2", { class: "ih" }, line(icon), text);
const fromTemplate = (id) => document.getElementById(id)?.content.cloneNode(true) ?? null;

// Shimmer placeholders while data loads; the same classes as report_look.skeleton on the server side.
const shimmer = (cls) => h("span", { class: `sk ${cls}`, "aria-hidden": "true" });
const shimmerCards = (count) => Array.from({ length: count }, () =>
  h("div", { class: "card sk-card", "aria-hidden": "true" }, shimmer("sk-title"), shimmer("sk-line"), shimmer("sk-line short")));
