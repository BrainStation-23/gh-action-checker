// One learner's result as plain data, and the files made from it. The report panel, the PDF, the workbook, the
// Markdown and the text file all read describe(), so they can never disagree.
(() => {
const { categories, category, items, markOf, number, plural, projectTitle, state, stackText, when, word } = window.gac;

/* A check's detail as separate reasons: "a; b: x, y" is two. */
function reasonsOf(detail) {
  return String(detail || "").split("; ").map((part) => part.trim()).filter(Boolean);
}

function rowOf(learner, item) {
  const mark = markOf(learner, item.key);
  const kind = category(item.category);
  return { key: item.key, title: item.title, kind: kind.title, required: Boolean(kind.required), tone: kind.tone, status: mark.status, word: word(mark.status),
    earned: mark.earned, marks: mark.marks, lost: Math.max(0, mark.marks - mark.earned), reasons: reasonsOf(mark.detail) };
}

/* What to fix, the most marks first. An item that was not run is left out: the learner cannot win it back. */
function toFix(learner) {
  return items().map((item) => rowOf(learner, item)).filter((row) => row.status !== "na" && row.lost >= 0.05).sort((one, two) => two.lost - one.lost);
}

function describe(learner) {
  const order = Object.keys(categories());
  return {
    id: learner.id, name: learner.name, repo: learner.repo, commit: learner.commit, stacks: stackText(learner), band: learner.band || "", passed: learner.passed,
    project: projectTitle(state.module, learner.project).replace(/^[^:]+:\s*/, ""),
    result: learner.passed ? "Passed" : "Not passed yet", needs: learner.needs, earned: learner.earned, total: learner.total, percent: learner.percent,
    rows: items().map((item) => rowOf(learner, item)).sort((one, two) => order.indexOf(items().find((item) => item.key === one.key).category) - order.indexOf(items().find((item) => item.key === two.key).category)),
    fix: toFix(learner),
    tests: ((learner.checks.test || {}).items || []).map((part) => ({ name: `${part.stack} · ${part.path}`, word: word(part.status), passed: part.passed ?? "-", failed: part.failed ?? "-", skipped: part.skipped ?? "-", coverage: part.coverage ?? null })),
  };
}

function heading(reports) {
  return {
    title: reports.length === 1 ? reports[0].name : `${state.module.title}: ${plural(reports.length, "learner report")}`,
    module: [state.module.title, state.module.week].filter(Boolean).join(" · "),
    updated: `Checked ${when(state.module.updated || state.data.generated)}`,
  };
}

const outOf = (row) => `${number(row.earned)} of ${number(row.marks)}`;
const meanOf = (reports) => reports.reduce((sum, one) => sum + one.percent, 0) / reports.length;

/* Blocks for the text and Markdown writers of the question paper (paper/model.js). */
function learnerBlocks(one, level) {
  return [
    { kind: level, text: "Result" },
    { kind: "p", text: `${one.result}: ${number(one.earned)} of ${number(one.total)} marks${one.band ? ` (${one.band})` : ""}.${one.needs.length ? ` Still needs ${one.needs.join(", ")}.` : ""}` },
    { kind: "p", text: `Project: ${one.project}. Stack: ${one.stacks}. Repo: ${one.repo}${one.commit ? ` at ${one.commit}` : ""}.` },
    ...(one.fix.length ? [{ kind: level, text: "Fix first" }, ...one.fix.map((row, index) => ({ kind: "item", label: `${index + 1}.`, text: `${row.title}: ${number(row.lost)} marks to win back`, note: row.reasons.join("; ") }))] : []),
    { kind: level, text: "Marks" },
    { kind: "table", head: ["Item", "Marks", "Result", "Category"], rows: one.rows.map((row) => [row.title, outOf(row), row.word, row.kind]) },
    ...(one.tests.length ? [{ kind: level, text: "Unit tests" },
      { kind: "table", head: ["Part", "Result", "Passed", "Failed", "Skipped", "Coverage"], rows: one.tests.map((part) => [part.name, part.word, part.passed, part.failed, part.skipped, part.coverage === null ? "-" : `${part.coverage}%`]) }] : []),
  ];
}

function blocks(reports) {
  const head = heading(reports);
  const front = [{ kind: "title", text: head.title }, { kind: "meta", text: head.module }, { kind: "meta", text: head.updated }];
  if (reports.length === 1) return [...front, ...learnerBlocks(reports[0], "h1")];
  return [...front, { kind: "h1", text: "Summary" },
    { kind: "p", text: `${reports.filter((one) => one.passed).length} of ${reports.length} passed. Average ${number(meanOf(reports))}%.` },
    { kind: "table", head: ["Learner", "Marks", "Result", "Still needs"], rows: reports.map((one) => [one.name, `${number(one.percent)}%`, one.result, one.needs.join(", ") || "-"]) },
    ...reports.flatMap((one) => [{ kind: "split" }, { kind: "h1", text: one.name }, ...learnerBlocks(one, "h2")])];
}

/* Three sheets that filter and sort: a row per learner, a row per learner and item, a row per test run. */
function sheets(reports) {
  const round = (value) => Number(number(value));
  const list = items();
  const made = [
    { name: "Summary", header: true, filter: true, widths: [32, 16, 10, 12, 44, ...list.map(() => 11), 34, 26, 36, 12],
      rows: [["Learner", "Result", "Marks %", "Band", "Still needs", ...list.map((item) => `${item.short || item.title} (${number(item.marks)})`), "Project", "Stack", "Repo", "Commit"],
        ...reports.map((one) => [{ value: one.name, style: "bold" }, one.result, round(one.percent), one.band, one.needs.join(", "),
          ...list.map((item) => round(one.rows.find((row) => row.key === item.key).earned)), one.project, one.stacks, one.repo, one.commit || ""])] },
    { name: "Marks", header: true, filter: true, widths: [32, 30, 16, 12, 10, 10, 10, 90],
      rows: [["Learner", "Item", "Category", "Result", "Earned", "Out of", "Lost", "Why"],
        ...reports.flatMap((one) => one.rows.map((row) => [one.name, row.title, row.kind, row.word, round(row.earned), round(row.marks), round(row.lost), row.reasons.join("\n")]))] },
  ];
  const tests = reports.flatMap((one) => one.tests.map((part) => [one.name, part.name, part.word, part.passed, part.failed, part.skipped, part.coverage ?? ""]));
  if (tests.length) made.push({ name: "Unit tests", header: true, filter: true, widths: [32, 30, 12, 10, 10, 10, 13], rows: [["Learner", "Part", "Result", "Passed", "Failed", "Skipped", "Coverage %"], ...tests] });
  return made;
}

const FORMATS = [
  { value: "pdf", label: "PDF", icon: "print" },
  { value: "xlsx", label: "Excel", icon: "sheet" },
  { value: "md", label: "Markdown", icon: "md" },
  { value: "txt", label: "Text", icon: "txt" },
];

function fileName(reports, format) {
  const base = reports.length === 1 ? `${reports[0].id.replace(/-{2,}/g, "-")}-report` : `${state.module.key}-${reports.length}-reports`;
  return `${base}.${format}`;
}

/* One file for the learners given, in the order given. */
function reportFile(learners, format) {
  const reports = learners.map(describe);
  const text = (body, type) => new Blob([body], { type: `${type};charset=utf-8` });
  const writers = {
    pdf: () => window.gac.reportPdf(reports, heading(reports)),
    xlsx: () => window.gac.xlsx(sheets(reports)),
    md: () => text(window.gac.paper.markdown(blocks(reports)), "text/markdown"),
    txt: () => text(window.gac.paper.text(blocks(reports)), "text/plain"),
  };
  return { blob: writers[format](), name: fileName(reports, format) };
}

Object.assign(window.gac, { describe, toFix, reportFile, FORMATS });
})();
