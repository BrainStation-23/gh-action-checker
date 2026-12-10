// A PDF written in the browser, no library: A4 pages in Courier (one of the fonts every PDF reader has), so a
// character is always 0.6 of the font size wide and lines wrap by count. Text outside Windows-1252 shows as "?".
// blocks: the paper model from paper/model.js; footer: the line printed at the foot of every page.
window.gac = window.gac || {};
(() => {
const PAGE = { width: 595.28, height: 841.89, left: 56, right: 56, top: 64, bottom: 72 };
const WIDE = PAGE.width - PAGE.left - PAGE.right;
const INK = "0.11 0.12 0.16";
const SOFT = "0.36 0.38 0.45";
const ACCENT = "0.76 0.30 0.10";
const LINE = "0.80 0.81 0.85";
const FONT = { regular: "F1", bold: "F2", italic: "F3" };
const LOOK = {
  title: { font: "bold", size: 17, lead: 22, before: 0, after: 6, color: INK },
  meta: { font: "regular", size: 9, lead: 13, before: 0, after: 0, color: SOFT },
  field: { font: "regular", size: 10, lead: 20, before: 0, after: 0, color: INK },
  h1: { font: "bold", size: 10.5, lead: 14, before: 20, after: 8, color: ACCENT, upper: true, rule: true },
  h2: { font: "bold", size: 15, lead: 19, before: 4, after: 4, color: INK },
  h3: { font: "bold", size: 10, lead: 14, before: 12, after: 3, color: INK },
  p: { font: "regular", size: 10, lead: 14, before: 0, after: 6, color: INK },
  item: { font: "regular", size: 10, lead: 14, before: 0, after: 2, color: INK },
  note: { font: "italic", size: 9, lead: 12.5, before: 0, after: 4, color: SOFT },
  term: { font: "bold", size: 10, lead: 14, before: 2, after: 0, color: INK },
};
const MAP = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153, "→": 0 };

function byte(char) {
  if (char === "→") return "->";
  const code = char.codePointAt(0);
  if (code < 128 || (code >= 160 && code < 256)) return char;
  return MAP[char] ? String.fromCharCode(MAP[char]) : "?";
}

function pdfText(text) {
  return [...String(text)].map(byte).join("").replace(/[\\()]/g, (char) => `\\${char}`);
}

function wrap(text, width) {
  const lines = [];
  for (const part of String(text).split("\n")) {
    let line = "";
    for (const word of part.split(/\s+/).filter(Boolean)) {
      let rest = word;
      while (rest.length > width) {
        if (line) { lines.push(line); line = ""; }
        lines.push(rest.slice(0, width));
        rest = rest.slice(width);
      }
      if (!line) line = rest;
      else if (line.length + 1 + rest.length <= width) line += ` ${rest}`;
      else { lines.push(line); line = rest; }
    }
    lines.push(line);
  }
  return lines;
}

function chars(size, indent) {
  return Math.max(10, Math.floor((WIDE - indent) / (size * 0.6)));
}

/* Lays the blocks out on pages: each page is a list of drawing operators. */
function layout(blocks) {
  const pages = [[]];
  let y = PAGE.height - PAGE.top;
  const page = () => pages[pages.length - 1];
  const fresh = () => { pages.push([]); y = PAGE.height - PAGE.top; };
  const room = (height) => { if (y - height < PAGE.bottom) fresh(); };
  const draw = (look, text, x) => page().push(`BT /${FONT[look.font]} ${look.size} Tf ${look.color} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfText(text)}) Tj ET`);
  const rule = (at, color = LINE) => page().push(`${color} RG 0.6 w ${PAGE.left} ${at.toFixed(2)} m ${(PAGE.width - PAGE.right).toFixed(2)} ${at.toFixed(2)} l S`);
  const write = (kind, text, indent = 0, hang = 0) => {
    const look = LOOK[kind];
    const lines = wrap(look.upper ? String(text).toUpperCase() : text, chars(look.size, indent + hang));
    y -= look.before;
    room(look.lead * Math.min(lines.length, 3) + (look.rule ? 6 : 0));
    lines.forEach((line, at) => {
      room(look.lead);
      y -= look.lead;
      draw(look, line, PAGE.left + indent + (at ? hang : 0));
    });
    if (look.rule) { y -= 5; rule(y, ACCENT); }
    y -= look.after;
  };
  for (const block of blocks) {
    if (block.kind === "break") {
      if (page().length && y - PAGE.bottom < (PAGE.height - PAGE.top - PAGE.bottom) * 0.6) fresh();
      continue;
    }
    if (block.kind === "rule") { y -= 6; rule(y); y -= 10; continue; }
    if (block.kind === "item") {
      const label = `${block.label} `;
      const look = LOOK.item;
      const indent = label.length * look.size * 0.6;
      room(look.lead * 2);
      y -= look.before;
      const lines = wrap(block.text, chars(look.size, indent));
      lines.forEach((line, at) => {
        room(look.lead);
        y -= look.lead;
        if (!at) draw({ ...look, color: SOFT }, label, PAGE.left);
        draw(look, line, PAGE.left + indent);
      });
      y -= look.after;
      if (block.note) write("note", block.note, indent);
      continue;
    }
    if (block.kind === "pair") {
      write("term", block.term);
      write("p", block.means, 24);
      continue;
    }
    write(block.kind, block.text);
  }
  return pages;
}

function pdf(blocks, footer) {
  const pages = layout(blocks);
  const total = pages.length;
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const catalog = add("");
  const tree = add("");
  const fonts = ["Courier", "Courier-Bold", "Courier-Oblique"].map((name) => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
  const kids = pages.map((ops, index) => {
    const foot = LOOK.meta;
    const number = `Page ${index + 1} of ${total}`;
    const footY = PAGE.bottom - 36;
    const stream = [
      ...ops,
      `${LINE} RG 0.6 w ${PAGE.left} ${footY + 14} m ${(PAGE.width - PAGE.right).toFixed(2)} ${footY + 14} l S`,
      `BT /F1 ${foot.size} Tf ${SOFT} rg ${PAGE.left} ${footY} Td (${pdfText(footer)}) Tj ET`,
      `BT /F1 ${foot.size} Tf ${SOFT} rg ${(PAGE.width - PAGE.right - number.length * foot.size * 0.6).toFixed(2)} ${footY} Td (${number}) Tj ET`,
    ].join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 ${fonts[0]} 0 R /F2 ${fonts[1]} 0 R /F3 ${fonts[2]} 0 R >> >> /Contents ${content} 0 R >>`);
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${total} >>`;
  const info = add(`<< /Title (${pdfText(footer)}) /Producer (GitHub Action Checker) >>`);
  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets = objects.map((body, index) => {
    const at = out.length;
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let index = 0; index < out.length; index += 1) bytes[index] = out.charCodeAt(index) & 0xff;
  return new Blob([bytes], { type: "application/pdf" });
}

Object.assign(window.gac, { pdf, wrap });
})();
