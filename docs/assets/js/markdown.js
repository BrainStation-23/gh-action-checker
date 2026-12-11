// Markdown to DOM for the reader page: headings, paragraphs, lists, tables, quotes, code, links and Mermaid
// diagrams. Every word goes in as text, never as HTML, so a document cannot inject markup.
window.gac = window.gac || {};
(() => {
const { el } = window.gac;

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*(?![\s*])(.+?)\*(?![\w*])|(?<![\w_])_(?![\s_])(.+?)_(?![\w_])|<br\s*\/?>/g;
const FENCE = /^\s*(`{3,})\s*([\w-]*)\s*$/;
const HEADING = /^(#{1,4})\s+(.+?)\s*#*$/;
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function inline(text, resolve) {
  const out = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const [whole, code, bold, label, url, starred, underlined] = match;
    if (code !== undefined) out.push(el("code", { text: code }));
    else if (bold !== undefined) out.push(el("strong", {}, ...inline(bold, resolve)));
    else if (label !== undefined) out.push(el("a", resolve(url), ...inline(label, resolve)));
    else if ((starred ?? underlined) !== undefined) out.push(el("em", {}, ...inline(starred ?? underlined, resolve)));
    else out.push(el("br"));
    last = match.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function plain(text) {
  return text.replace(/`([^`]+)`/g, "$1").replace(/\*\*|__|[*_]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
}

/* The id GitHub gives a heading, so links like #2-permitted-stack-names keep working. */
function slugOf(text, used) {
  const base = plain(text).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
  const count = used.get(base) || 0;
  used.set(base, count + 1);
  return count ? `${base}-${count}` : base;
}

function cells(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

/* Columns of short codes (LM-FR-01, 422) stay on one line. */
function tightColumns(body) {
  const rows = body.map(cells);
  return new Set((rows[0] || []).map((_, column) => column).filter((column) => rows.every((row) => !/\s/.test(row[column] || "") && (row[column] || "").length <= 14)));
}

function table(rows, resolve) {
  const [head, ...body] = rows;
  const tight = tightColumns(body);
  return el("div", { class: "md-table", tabindex: "0", role: "region", "aria-label": "Table" },
    el("table", {},
      el("thead", {}, el("tr", {}, ...cells(head).map((cell) => el("th", {}, ...inline(cell, resolve))))),
      el("tbody", {}, ...body.map((row) => el("tr", {}, ...cells(row).map((cell, column) => el("td", { class: tight.has(column) ? "tight" : null }, ...inline(cell, resolve))))))));
}

function codeBlock(code, lang) {
  const copy = navigator.clipboard ? el("button", { class: "copy", type: "button", "aria-label": "Copy the code", "data-testid": "read-copy" }, el("span", { text: "Copy" })) : null;
  copy?.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => {
    copy.firstChild.textContent = "Copied";
    setTimeout(() => { copy.firstChild.textContent = "Copy"; }, 1400);
  }));
  return el("figure", { class: "md-code" }, el("figcaption", {}, el("span", { text: lang || "text" }), copy), el("pre", {}, el("code", { text: code })));
}

/* A list and everything nested in it; returns the element and the next line to read. */
function list(lines, start, resolve) {
  const first = lines[start].match(ITEM);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items = [];
  let index = start;
  while (index < lines.length) {
    const line = lines[index];
    const match = line.match(ITEM);
    const depth = line.length - line.trimStart().length;
    if (!line.trim()) {
      const next = lines.slice(index + 1).find((later) => later.trim());
      if (!next || (next.length - next.trimStart().length) < indent || (next.length - next.trimStart().length === indent && !ITEM.test(next))) break;
    } else if (match && depth === indent) {
      if (/\d/.test(match[2]) !== ordered) break;
      items.push({ text: match[3], children: [] });
    } else if (depth > indent || !match) {
      if (depth <= indent && (HEADING.test(line) || FENCE.test(line) || line.trim().startsWith("|"))) break;
      const item = items[items.length - 1];
      if (depth > indent && (item.children.length || ITEM.test(line) || FENCE.test(line))) item.children.push(line.slice(Math.min(depth, indent + 2)));
      else item.text += ` ${line.trim()}`;
    } else break;
    index += 1;
  }
  const node = el(ordered ? "ol" : "ul", {}, ...items.map((item) => el("li", {}, ...inline(item.text, resolve), ...blocks(item.children, resolve))));
  return [node, index];
}

function startsBlock(line) {
  return FENCE.test(line) || HEADING.test(line) || ITEM.test(line) || RULE.test(line) || /^\s*>/.test(line) || /^\s*\|/.test(line);
}

function blocks(lines, resolve, used = new Map()) {
  const out = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }
    const fence = line.match(FENCE);
    const heading = line.match(HEADING);
    if (fence) {
      const close = new RegExp(`^\\s*${fence[1]}\`*\\s*$`);
      const end = lines.findIndex((later, at) => at > index && close.test(later));
      const stop = end === -1 ? lines.length : end;
      const code = lines.slice(index + 1, stop).join("\n");
      out.push(fence[2] === "mermaid" ? window.gac.diagram(code) : codeBlock(code, fence[2]));
      index = stop + 1;
    } else if (heading) {
      const level = heading[1].length;
      out.push(el(`h${level}`, { id: slugOf(heading[2], used) }, ...inline(heading[2], resolve)));
      index += 1;
    } else if (RULE.test(line)) {
      out.push(el("hr"));
      index += 1;
    } else if (/^\s*\|/.test(line) && TABLE_RULE.test(lines[index + 1] || "")) {
      let end = index + 2;
      while (end < lines.length && /^\s*\|/.test(lines[end])) end += 1;
      out.push(table([line, ...lines.slice(index + 2, end)], resolve));
      index = end;
    } else if (/^\s*>/.test(line)) {
      let end = index;
      while (end < lines.length && /^\s*>/.test(lines[end])) end += 1;
      out.push(el("blockquote", {}, ...blocks(lines.slice(index, end).map((quoted) => quoted.replace(/^\s*>\s?/, "")), resolve, used)));
      index = end;
    } else if (ITEM.test(line)) {
      const [node, next] = list(lines, index, resolve);
      out.push(node);
      index = next;
    } else {
      let end = index + 1;
      while (end < lines.length && lines[end].trim() && !startsBlock(lines[end])) end += 1;
      out.push(el("p", {}, ...inline(lines.slice(index, end).map((part) => part.trim()).join(" "), resolve)));
      index = end;
    }
  }
  return out;
}

/* resolve(url) returns the attributes of a link: { href, rel?, target? }. */
function markdown(text, resolve) {
  return blocks(String(text).replace(/\r\n?/g, "\n").split("\n"), resolve);
}

Object.assign(window.gac, { markdown });
})();
