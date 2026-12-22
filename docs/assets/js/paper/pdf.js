// A PDF written in the browser, no library: A4 pages in Courier (one of the fonts every PDF reader has), so a
// character is always 0.6 of the font size wide and lines wrap by count. Text outside Windows-1252 shows as "?".
// blocks: the paper model from paper/model.js; footer: the line printed at the foot of every page.
window.gac = window.gac || {};
(() => {
const PAGE = { width: 595.28, height: 841.89, left: 50, right: 50, top: 52, bottom: 64 };
const WIDE = PAGE.width - PAGE.left - PAGE.right;
const INK = "0.11 0.12 0.16";
const SOFT = "0.36 0.38 0.45";
const ACCENT = "0.04 0.40 0.78";
const LINE = "0.80 0.81 0.85";
const FONT = { regular: "F1", bold: "F2", italic: "F3" };
const LOOK = {
  title: { font: "bold", size: 15, lead: 19, before: 0, after: 2, color: INK },
  meta: { font: "regular", size: 9, lead: 12, before: 0, after: 0, color: SOFT },
  h1: { font: "bold", size: 9.5, lead: 12, before: 10, after: 2, color: ACCENT, upper: true },
  h2: { font: "bold", size: 14, lead: 17, before: 0, after: 1, color: INK },
  h3: { font: "bold", size: 10, lead: 13, before: 8, after: 1, color: INK },
  p: { font: "regular", size: 10, lead: 13, before: 0, after: 3, color: INK },
  item: { font: "regular", size: 10, lead: 13, before: 0, after: 1, color: INK },
  note: { font: "italic", size: 9, lead: 11.5, before: 0, after: 2, color: SOFT },
  code: { font: "regular", size: 8.5, lead: 10.5, before: 0, after: 0, color: INK },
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
    y -= look.after;
  };
  for (const block of blocks) {
    if (block.kind === "rule" || block.kind === "split") {
      y -= block.kind === "split" ? 10 : 6;
      room(80);
      rule(y, block.kind === "split" ? ACCENT : LINE);
      y -= 8;
      continue;
    }
    if (block.kind === "table") {
      room(LOOK.item.lead * 2);
      y -= LOOK.item.lead;
      draw({ ...LOOK.item, color: SOFT }, block.head.join(" · "), PAGE.left + 30);
      block.rows.forEach((row) => {
        const look = LOOK.item;
        const indent = 30;
        room(look.lead * 2);
        wrap(window.gac.paper.rowText(block.head, row), chars(look.size, indent)).forEach((text, at) => {
          room(look.lead);
          y -= look.lead;
          if (!at) draw({ ...look, color: SOFT }, "-", PAGE.left + indent - 12);
          draw(look, text, PAGE.left + indent);
        });
        y -= 2;
      });
      y -= 4;
      continue;
    }
    if (block.kind === "code") {
      const look = LOOK.code;
      const indent = 24;
      const width = chars(look.size, indent + 10);
      const lines = String(block.text).split("\n").flatMap((text) => {
        const lead = text.match(/^ */)[0];
        return text.trim() ? wrap(text.slice(lead.length), width - lead.length).map((part) => lead + part) : [""];
      });
      y -= 4;
      room(look.lead * Math.min(lines.length, 8));
      lines.forEach((text) => {
        room(look.lead);
        y -= look.lead;
        page().push(`${LINE} RG 1.2 w ${PAGE.left + indent - 8} ${(y - 3).toFixed(2)} m ${PAGE.left + indent - 8} ${(y + look.lead - 3).toFixed(2)} l S`);
        if (text) draw(look, text, PAGE.left + indent);
      });
      y -= 8;
      continue;
    }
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
    write(block.kind, block.text);
  }
  return pages;
}

/* The question paper: every page with its footer line. */
function pdf(blocks, footer) {
  const pages = layout(blocks);
  const streams = pages.map((ops, index) => {
    const foot = LOOK.meta;
    const number = `Page ${index + 1} of ${pages.length}`;
    const footY = PAGE.bottom - 36;
    return [
      ...ops,
      `${LINE} RG 0.6 w ${PAGE.left} ${footY + 14} m ${(PAGE.width - PAGE.right).toFixed(2)} ${footY + 14} l S`,
      `BT /F1 ${foot.size} Tf ${SOFT} rg ${PAGE.left} ${footY} Td (${pdfText(footer)}) Tj ET`,
      `BT /F1 ${foot.size} Tf ${SOFT} rg ${(PAGE.width - PAGE.right - number.length * foot.size * 0.6).toFixed(2)} ${footY} Td (${number}) Tj ET`,
    ].join("\n");
  });
  return pdfFile(streams, { title: footer, fonts: ["Courier", "Courier-Bold", "Courier-Oblique"], width: PAGE.width, height: PAGE.height });
}

/* Drawing operators, one string per page, as a PDF file; fonts are standard ones, used in the operators as F1, F2... */
function pdfFile(streams, { title, fonts: names, width, height }) {
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const catalog = add("");
  const tree = add("");
  const fonts = names.map((name) => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
  const faces = fonts.map((font, index) => `/F${index + 1} ${font} 0 R`).join(" ");
  const kids = streams.map((stream) => {
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << ${faces} >> >> /Contents ${content} 0 R >>`);
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${pdfText(title)}) /Producer (GitHub Action Checker) >>`);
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

Object.assign(window.gac, { pdf, pdfFile, pdfText, wrap });
})();
