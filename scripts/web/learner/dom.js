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
