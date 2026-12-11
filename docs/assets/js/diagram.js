// A Mermaid block drawn without the Mermaid library (no outside script): a straight chain becomes a row of steps,
// anything else a numbered list of its links. The source stays one click away.
window.gac = window.gac || {};
(() => {
const { el, glyph } = window.gac;

const KINDS = { flowchart: "Flow", graph: "Flow", sequenceDiagram: "Messages", stateDiagram: "States", "stateDiagram-v2": "States", erDiagram: "Data model" };
const SKIP = /^\s*(%%|subgraph\b|end\b|classDef\b|class\b|style\b|linkStyle\b|direction\b|click\b|autonumber\b|note\b|loop\b|alt\b|else\b|opt\b|par\b|and\b|rect\b|activate\b|deactivate\b)/;
const ARROW = /\s*(?:<?[-=.]{2,}[>ox]?|[-=]{2,}[>ox])(?:\|([^|]*)\|)?\s*/;
const NODE = /^([\w.$-]+)\s*(?:\[\[(.+?)\]\]|\[\((.+?)\)\]|\(\((.+?)\)\)|\[\/(.+?)\/\]|\[(.+?)\]|\((.+?)\)|\{\{(.+?)\}\}|\{(.+?)\}|>(.+?)\])?/;

function clean(label) {
  return String(label || "").replace(/^"|"$/g, "").replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
}

function flow(lines) {
  const names = new Map();
  const edges = [];
  const node = (token) => {
    const match = token.trim().replace(/:::\w+$/, "").match(NODE);
    if (!match) return null;
    const label = match.slice(2).find((part) => part !== undefined);
    if (label !== undefined || !names.has(match[1])) names.set(match[1], clean(label ?? match[1]));
    return match[1];
  };
  for (const raw of lines) {
    const line = raw.replace(/--\s+([^->|]+?)\s+-->/g, "-->|$1|");
    const parts = line.split(new RegExp(ARROW.source));
    const groups = [];
    for (let index = 0; index < parts.length; index += 2) groups.push({ ids: parts[index].split("&").map(node).filter(Boolean), label: clean(parts[index + 1]) });
    groups.forEach((group, index) => {
      const next = groups[index + 1];
      if (!next) return;
      for (const from of group.ids) for (const to of next.ids) edges.push({ from, to, label: group.label });
    });
  }
  return { names, edges };
}

function sequence(lines) {
  const names = new Map();
  const edges = [];
  for (const line of lines) {
    const actor = line.match(/^\s*(?:participant|actor)\s+(\S+)(?:\s+as\s+(.+))?$/);
    if (actor) { names.set(actor[1], clean(actor[2] || actor[1])); continue; }
    const message = line.match(/^\s*([^\s-]+)\s*(-{1,2}>>|-{1,2}>|-{1,2}x|-{1,2}\))\s*[+-]?([^\s:]+)\s*:\s*(.*)$/);
    if (!message) continue;
    for (const id of [message[1], message[3]]) if (!names.has(id)) names.set(id, id);
    edges.push({ from: message[1], to: message[3], label: clean(message[4]), back: message[2].startsWith("--") });
  }
  return { names, edges };
}

function states(lines) {
  const names = new Map([["[*]", "Start"]]);
  const edges = [];
  for (const line of lines) {
    const alias = line.match(/^\s*state\s+"(.+?)"\s+as\s+(\S+)/);
    if (alias) { names.set(alias[2], clean(alias[1])); continue; }
    const move = line.match(/^\s*(\S+)\s*-->\s*(\S+)\s*(?::\s*(.*))?$/);
    if (!move) continue;
    const to = move[2] === "[*]" ? "[*]end" : move[2];
    for (const id of [move[1], to]) if (!names.has(id)) names.set(id, id === "[*]end" ? "End" : id);
    edges.push({ from: move[1], to, label: clean(move[3]) });
  }
  return { names, edges };
}

function relations(lines) {
  const names = new Map();
  const edges = [];
  for (const line of lines) {
    const link = line.match(/^\s*([\w-]+)\s+[|}o][|o]?(?:--|\.\.)[|o]?[|{o]\s+([\w-]+)\s*:\s*(.*)$/);
    if (!link) continue;
    for (const id of [link[1], link[2]]) if (!names.has(id)) names.set(id, id.replace(/_/g, " ").toLowerCase());
    edges.push({ from: link[1], to: link[2], label: clean(link[3]) });
  }
  return { names, edges };
}

function chainOf({ names, edges }) {
  if (edges.length < 2 || edges.length !== names.size - 1) return null;
  const next = new Map(edges.map((edge) => [edge.from, edge]));
  if (next.size !== edges.length || new Set(edges.map((edge) => edge.to)).size !== edges.length) return null;
  const first = [...names.keys()].find((id) => !edges.some((edge) => edge.to === id));
  const order = [first];
  while (next.has(order[order.length - 1])) order.push(next.get(order[order.length - 1]).to);
  return order.length === names.size ? order : null;
}

/* Links of a flow, state or data model grouped by where they start, in the order they first appear. */
function grouped(edges) {
  const groups = new Map();
  for (const edge of edges) groups.set(edge.from, [...(groups.get(edge.from) || []), edge]);
  return [...groups];
}

function chip(text) {
  return el("span", { class: "node", text });
}

function diagram(code) {
  const lines = code.split("\n").filter((line) => line.trim());
  const kind = (lines.shift() || "").trim().split(/\s+/)[0];
  const body = lines.filter((line) => !SKIP.test(line) && !/^\s*[\w-]+\s*\{\s*$|^\s*\}\s*$|^\s+\w+\s+\w+(\s+(PK|FK|UK))*\s*$/.test(line));
  const parse = { sequenceDiagram: sequence, stateDiagram: states, "stateDiagram-v2": states, erDiagram: relations }[kind] || flow;
  const graph = parse(body);
  const chain = parse === flow ? chainOf(graph) : null;
  const name = (id) => graph.names.get(id) || id;
  let drawing = null;
  if (chain) drawing = el("ol", { class: "md-flow" }, ...chain.map((id) => el("li", {}, chip(name(id)))));
  else if (parse === sequence) {
    drawing = el("ol", { class: "md-links" }, ...graph.edges.map((edge) => el("li", { class: edge.back ? "back" : null },
      chip(name(edge.from)), glyph("next", "i arrow"), chip(name(edge.to)), edge.label ? el("span", { class: "label", text: edge.label }) : null)));
  } else if (graph.edges.length) {
    drawing = el("ol", { class: "md-links" }, ...grouped(graph.edges).map(([from, edges]) => el("li", {},
      chip(name(from)), glyph("next", "i arrow"),
      el("span", { class: "targets" }, ...edges.map((edge) => el("span", { class: "node" }, name(edge.to), edge.label ? el("small", { text: ` · ${edge.label}` }) : null))))));
  }
  return el("figure", { class: "md-diagram" },
    el("figcaption", {}, el("span", { text: KINDS[kind] || "Diagram" })),
    drawing,
    el("details", {}, el("summary", { text: "Mermaid source" }), el("pre", {}, el("code", { text: code }))));
}

Object.assign(window.gac, { diagram });
})();
