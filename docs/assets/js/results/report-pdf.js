// Learner reports as an A4 PDF: a summary page for a group, then every learner from the top of a page. Set in
// Helvetica, which every PDF reader has, with its real letter widths, so lines wrap where they should.
(() => {
const { number, pdfFile, pdfText } = window.gac;
const PAGE = { width: 595.28, height: 841.89, side: 48, top: 54, bottom: 62 };
const WIDE = PAGE.width - PAGE.side * 2;
const INK = "0.10 0.11 0.15";
const SOFT = "0.38 0.40 0.47";
const LINE = "0.86 0.87 0.90";
const TRACK = "0.92 0.93 0.95";
const ACCENT = "0.04 0.40 0.78";
const FILL = { pass: "0.16 0.62 0.29", partial: "0.93 0.68 0.05", fail: "0.86 0.20 0.17", missing: "0.93 0.52 0.10", na: "0.72 0.74 0.78" };
/* The band colours the page uses, by their names in the module's scoring. */
Object.assign(FILL, { green: FILL.pass, amber: FILL.partial, red: FILL.fail, blue: "0.15 0.43 0.87", grey: FILL.na });
const WORD = { pass: "0.10 0.44 0.19", partial: "0.52 0.32 0.00", fail: "0.70 0.05 0.05", missing: "0.58 0.28 0.00", na: SOFT };
/* Letter widths of the two faces, characters 32 to 126, in thousandths of the size. */
const WIDTHS = {
  F1: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  F2: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
};

const widthOf = (text, font, size) => [...String(text)].reduce((sum, char) => sum + (WIDTHS[font][char.codePointAt(0) - 32] ?? 556), 0) * size / 1000;

/* Words onto lines no wider than `room`; a word longer than a line (a path) is cut where it must be. */
function wrapTo(text, font, size, room) {
  const lines = [];
  let line = "";
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && widthOf(`${line} ${word}`, font, size) <= room) { line += ` ${word}`; continue; }
    if (line) lines.push(line);
    while (widthOf(word, font, size) > room) {
      let cut = word.length - 1;
      while (cut > 1 && widthOf(word.slice(0, cut), font, size) > room) cut -= 1;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

/* A pen that writes down the page and starts a new one when the next piece does not fit. */
function createPen() {
  const pages = [[]];
  const pen = { pages, y: PAGE.height - PAGE.top };
  const put = (operator) => pages[pages.length - 1].push(operator);
  pen.fresh = () => { pages.push([]); pen.y = PAGE.height - PAGE.top; };
  pen.room = (height) => { if (pen.y - height < PAGE.bottom) pen.fresh(); };
  pen.text = (text, x, { font = "F1", size = 9.5, color = INK, right = false } = {}) => {
    const left = right ? x - widthOf(text, font, size) : x;
    put(`BT /${font} ${size} Tf ${color} rg ${left.toFixed(2)} ${pen.y.toFixed(2)} Td (${pdfText(text)}) Tj ET`);
  };
  pen.box = (x, y, width, height, color) => put(`${color} rg ${x.toFixed(2)} ${y.toFixed(2)} ${Math.max(0, width).toFixed(2)} ${height} re f`);
  pen.rule = () => pen.box(PAGE.side, pen.y, WIDE, 0.6, LINE);
  pen.lines = (text, x, room, style = {}, lead = 13) => {
    for (const line of wrapTo(text, style.font || "F1", style.size || 9.5, room)) { pen.room(lead); pen.y -= lead; pen.text(line, x, style); }
  };
  pen.title = (text) => { pen.room(60); pen.y -= 30; pen.text(text, PAGE.side, { font: "F2", size: 12.5 }); pen.y -= 8; };
  return pen;
}

function summary(pen, reports, head) {
  const right = PAGE.width - PAGE.side;
  pen.lines(head.title, PAGE.side, WIDE, { font: "F2", size: 20 }, 24);
  pen.lines(`${head.module}. ${head.updated}.`, PAGE.side, WIDE, { color: SOFT }, 16);
  const mean = reports.reduce((sum, one) => sum + one.percent, 0) / reports.length;
  pen.lines(`${reports.filter((one) => one.passed).length} of ${reports.length} passed. Average ${number(mean)}% of the marks.`, PAGE.side, WIDE, { size: 11 }, 22);
  pen.y -= 14;
  for (const one of reports) {
    const needs = one.needs.length ? `Still needs ${one.needs.join(", ")}` : "Every must-pass item passed in full";
    pen.room(30 + wrapTo(needs, "F1", 8.5, 330).length * 11);
    pen.rule();
    pen.y -= 17;
    pen.text(one.name, PAGE.side, { font: "F2", size: 10.5 });
    pen.text(`${number(one.percent)}%`, right, { font: "F2", size: 12, right: true });
    pen.text(one.result, right - 50, { size: 9, color: WORD[one.passed ? "pass" : "fail"], right: true });
    const from = pen.y;
    pen.lines(needs, PAGE.side, 330, { size: 8.5, color: SOFT }, 11);
    bar(pen, right - 110, from - 12, 110, one.percent / 100, window.gac.bandTone(one.band));
    pen.y -= 9;
  }
}

function bar(pen, x, y, width, share, status) {
  pen.box(x, y, width, 3.5, TRACK);
  pen.box(x, y, width * Math.min(1, share), 3.5, FILL[status] || FILL.na);
}

function front(pen, one, head) {
  const right = PAGE.width - PAGE.side;
  const top = pen.y;
  pen.lines(one.name, PAGE.side, WIDE - 130, { font: "F2", size: 18 }, 22);
  pen.lines(one.project, PAGE.side, WIDE - 130, { color: SOFT }, 14);
  pen.lines(`${one.repo}${one.commit ? ` at ${one.commit}` : ""}`, PAGE.side, WIDE - 130, { size: 8.5, color: SOFT }, 12);
  pen.lines(`${head.module}. ${head.updated}.`, PAGE.side, WIDE - 130, { size: 8.5, color: SOFT }, 12);
  const under = pen.y;
  pen.y = top - 28;
  const unit = widthOf("%", "F1", 13);
  pen.text("%", right, { size: 13, color: SOFT, right: true });
  pen.text(number(one.percent), right - unit - 2, { font: "F2", size: 30, right: true });
  pen.y -= 17;
  pen.text(one.result, right, { font: "F2", size: 9.5, color: WORD[one.passed ? "pass" : "fail"], right: true });
  pen.y -= 13;
  pen.text([`${number(one.earned)} of ${number(one.total)} marks`, one.band].filter(Boolean).join(", "), right, { size: 8.5, color: SOFT, right: true });
  pen.y = Math.min(under, pen.y) - 14;
  pen.rule();
}

function fixes(pen, one) {
  if (!one.fix.length) return;
  pen.title("Fix first");
  one.fix.forEach((row, index) => {
    pen.room(44);
    pen.y -= 14;
    pen.text(`${index + 1}.`, PAGE.side, { font: "F2", color: ACCENT });
    pen.text(row.title, PAGE.side + 18, { font: "F2" });
    pen.text(`${number(row.lost)} marks to win back`, PAGE.width - PAGE.side, { size: 9, color: SOFT, right: true });
    for (const reason of row.reasons) pen.lines(reason, PAGE.side + 18, WIDE - 30, { size: 8.5, color: SOFT }, 11);
    pen.y -= 6;
  });
}

function table(pen, one) {
  const right = PAGE.width - PAGE.side;
  pen.title("Marks");
  for (const row of one.rows) {
    pen.room(24);
    pen.y -= 14;
    pen.text(row.title, PAGE.side);
    pen.text(row.kind, PAGE.side + 190, { size: 8.5, color: SOFT });
    pen.text(row.word, PAGE.side + 282, { size: 8.5, color: WORD[row.status] || SOFT });
    bar(pen, PAGE.side + 340, pen.y + 1.5, 95, row.marks ? row.earned / row.marks : 0, row.status);
    pen.text(`${number(row.earned)} of ${number(row.marks)}`, right, { font: "F2", size: 9, right: true });
    pen.y -= 6;
    pen.rule();
  }
}

function tests(pen, one) {
  if (!one.tests.length) return;
  pen.title("Unit tests");
  for (const part of one.tests) {
    pen.room(18);
    pen.y -= 14;
    pen.text(part.name, PAGE.side);
    pen.text(part.word, PAGE.side + 190, { size: 8.5, color: SOFT });
    pen.text([`${part.passed} passed, ${part.failed} failed, ${part.skipped} skipped`, part.coverage === null ? "" : `${part.coverage}% covered`].filter(Boolean).join(", "), PAGE.width - PAGE.side, { size: 8.5, right: true });
  }
}

function reportPdf(reports, head) {
  const pen = createPen();
  if (reports.length > 1) summary(pen, reports, head);
  reports.forEach((one, index) => {
    if (index || reports.length > 1) pen.fresh();
    front(pen, one, head);
    fixes(pen, one);
    table(pen, one);
    tests(pen, one);
  });
  const total = pen.pages.length;
  const streams = pen.pages.map((ops, index) => {
    const count = `Page ${index + 1} of ${total}`;
    const foot = (text, x) => `BT /F1 8 Tf ${SOFT} rg ${x.toFixed(2)} 34 Td (${pdfText(text)}) Tj ET`;
    return [...ops, foot(head.title, PAGE.side), foot(count, PAGE.width - PAGE.side - widthOf(count, "F1", 8))].join("\n");
  });
  return pdfFile(streams, { title: head.title, fonts: ["Helvetica", "Helvetica-Bold"], width: PAGE.width, height: PAGE.height });
}

Object.assign(window.gac, { reportPdf });
})();
