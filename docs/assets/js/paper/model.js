// The question paper as data, built at the moment of a download from window.GAC.guide: blocks for the PDF and the
// text and Markdown files, sheets for the Excel workbook. A projects download holds the title and the chosen
// projects, as docs/paper.html shows them; an instructions download holds what every project shares: the
// grouped instructions and the module's common list.
window.gac = window.gac || {};
(() => {
const { wrap } = window.gac;
const DECIDE_NOTE = "Write the choice and the reason in your SRS.";
const SECTIONS = { story: "The brief", task: "Your task", start: "How to start", needs: "What they ask for", ui: "How it should feel to use", decide: "You decide", out: "Not in scope" };
const ORDER = ["must", "should", "good"];

function line(item) {
  return typeof item === "string" ? { text: item } : item || {};
}

/* The shared instruction groups, with the module's common list as its own group where config/guide.yml puts it. */
function groupsOf(guide, module) {
  const own = module.common?.length ? { group: `Every ${module.title.replace(/\s*module$/i, "")} project`, items: module.common } : null;
  const list = guide.paper?.instructions || [];
  const placed = list.some((entry) => entry.module) ? list : [...list, { module: true }];
  return placed.map((entry) => (entry.module ? own : entry)).filter((group) => group?.items?.length).map((group) => ({ title: group.group, items: group.items.map(line) }));
}

function wordsOf(guide, module) {
  return [...(guide.paper?.words || []), ...(module.words || [])].filter((word) => word.term);
}

/* "You pass when ..." and one line per category, from the module's scoring rules. */
function marking(module) {
  const rules = module.scoring || {};
  const categories = rules.categories || {};
  const items = rules.items || [];
  const needed = items.filter((item) => categories[item.category]?.required).map((item) => item.title);
  const named = needed.length > 1 ? `${needed.slice(0, -1).join(", ")} and ${needed[needed.length - 1]}` : needed[0] || "every required item";
  const keys = [...ORDER.filter((key) => categories[key]), ...Object.keys(categories).filter((key) => !ORDER.includes(key))];
  return {
    rule: `You pass when ${named} all pass in full. The other items add marks but cannot fail you.`,
    lines: keys.map((key) => {
      const mine = items.filter((item) => item.category === key);
      return { title: categories[key].title || key, text: mine.map((item) => `${item.title} ${item.marks}`).join(", ") || "-", note: categories[key].note || "" };
    }).filter((entry) => entry.text !== "-"),
  };
}

function head(number) {
  return `Project ${number}`;
}

function storyBlocks(story, number, link) {
  const blocks = [{ kind: "h1", text: head(number) }, { kind: "h2", text: story.title }];
  blocks.push({ kind: "meta", text: [story.who && `For: ${story.who}`, story.project].filter(Boolean).join(" · ") });
  const items = (key, numbered) => (story[key] || []).map(line).forEach((item, index) => blocks.push({ kind: "item", label: numbered ? String(index + 1).padStart(2, "0") : "-", text: item.text, note: item.example ? `For example: ${item.example}` : "" }));
  if (story.story?.length) blocks.push({ kind: "h3", text: SECTIONS.story }, ...story.story.map((text) => ({ kind: "p", text })));
  if (story.task) blocks.push({ kind: "h3", text: SECTIONS.task }, { kind: "p", text: story.task });
  if (story.start) blocks.push({ kind: "h3", text: SECTIONS.start }, { kind: "p", text: story.start });
  if (story.needs?.length) { blocks.push({ kind: "h3", text: SECTIONS.needs }); items("needs", true); }
  if (story.ui?.length) { blocks.push({ kind: "h3", text: SECTIONS.ui }); items("ui", false); }
  if (story.decide?.length) { blocks.push({ kind: "h3", text: SECTIONS.decide }); items("decide", false); blocks.push({ kind: "p", text: DECIDE_NOTE }); }
  if (story.out) blocks.push({ kind: "h3", text: SECTIONS.out }, { kind: "p", text: story.out });
  if (link) blocks.push({ kind: "meta", text: `Read the detailed spec: ${link}` });
  return blocks;
}

function opening(title, options) {
  return [{ kind: "title", text: title }, ...(options.deadline ? [{ kind: "meta", text: `Deadline: ${options.deadline}` }] : [])];
}

function titles(guide, module) {
  const paper = guide.paper || {};
  return { projects: `${module.title} · ${paper.title || "Project question paper"}`, instructions: `${module.title} · Instructions for every project` };
}

/* options: { stories: [story], deadline, links: { key: url } } */
function blocks(guide, module, options) {
  const out = opening(titles(guide, module).projects, options);
  options.stories.forEach((story, index) => {
    out.push({ kind: index ? "split" : "rule" }, ...storyBlocks(story, story.number, options.links[story.project]));
  });
  return out;
}

function instructionBlocks(guide, module, options) {
  const out = [...opening(titles(guide, module).instructions, options), { kind: "rule" }];
  groupsOf(guide, module).forEach((group) => {
    out.push({ kind: "h1", text: group.title });
    group.items.forEach((item, index) => {
      out.push({ kind: "item", label: `${index + 1}.`, text: item.text, note: item.example ? `For example: ${item.example}` : "" });
      if (item.code) out.push({ kind: "code", text: item.code });
      if (item.table?.rows?.length) out.push({ kind: "table", head: item.table.head || [], rows: item.table.rows });
    });
  });
  return out;
}

const WIDTH = 78;

/* A table row as one line for the PDF and the text file: "name: Your name ... · Example: Learner One". */
function rowText(head, row) {
  return `${row[0]}: ${row.slice(1).map((cell, index) => (index && head[index + 1] ? `${head[index + 1]}: ${cell}` : cell)).join(" · ")}`;
}

function textLines(block) {
  if (block.kind === "split") return ["", "=".repeat(WIDTH)];
  if (block.kind === "code") return ["", ...String(block.text).split("\n").map((text) => `    ${text}`.trimEnd()), ""];
  if (block.kind === "table") return [`    ${block.head.join(" · ")}`, ...block.rows.flatMap((row) => wrap(rowText(block.head, row), WIDTH - 6).map((text, at) => `${at ? "      " : "    - "}${text}`))];
  if (block.kind === "rule") return ["-".repeat(WIDTH)];
  if (block.kind === "title") return [block.text.toUpperCase(), "=".repeat(Math.min(WIDTH, block.text.length))];
  if (block.kind === "h1") return ["", block.text.toUpperCase()];
  if (block.kind === "h2") return [block.text];
  if (block.kind === "h3") return ["", `${block.text}:`];
  if (block.kind === "item") {
    const label = `${block.label} `;
    const pad = " ".repeat(label.length);
    const lines = wrap(block.text, WIDTH - label.length).map((text, at) => `${at ? pad : label}${text}`);
    if (block.note) lines.push(...wrap(block.note, WIDTH - label.length).map((text) => `${pad}${text}`));
    return lines;
  }
  return [...wrap(block.text, WIDTH), ...(block.kind === "p" ? [""] : [])];
}

function text(list) {
  return list.flatMap(textLines).join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

const ESCAPE = /([\\`*_[\]<>|])/g;

function markdownLines(block) {
  const plain = (value) => String(value).replace(ESCAPE, "\\$1");
  if (block.kind === "title") return [`# ${plain(block.text)}`, ""];
  if (block.kind === "meta") return [`${plain(block.text)}  `];
  if (block.kind === "rule" || block.kind === "split") return ["", "---", ""];
  if (block.kind === "code") return ["", "~~~~markdown", ...String(block.text).split("\n"), "~~~~", ""];
  if (block.kind === "table") {
    const cells = (row) => `| ${row.map((cell) => plain(cell)).join(" | ")} |`;
    return ["", cells(block.head), `|${block.head.map(() => "---").join("|")}|`, ...block.rows.map(cells), ""];
  }
  if (block.kind === "h1") return [`## ${plain(block.text)}`, ""];
  if (block.kind === "h2") return [`### ${plain(block.text)}`, ""];
  if (block.kind === "h3") return ["", `#### ${plain(block.text)}`, ""];
  if (block.kind === "item") {
    const pad = " ".repeat(block.label.length + 1);
    return [`${block.label} ${plain(block.text)}`, ...(block.note ? [`${pad}*${plain(block.note)}*`] : [])];
  }
  return [plain(block.text), ""];
}

function markdown(list) {
  return list.flatMap(markdownLines).join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

/* The same paper as workbook sheets: one row per thing, with empty columns a trainer fills in. */
function sheets(guide, module, options) {
  const front = [
    [{ value: `${module.title} · ${guide.paper?.title || "Project question paper"}`, style: "title" }],
    ...(options.deadline ? [[{ value: "Deadline", style: "bold" }, options.deadline]] : []),
  ];
  const list = [
    { name: "Paper", widths: [16, 80], rows: front },
    { name: "Projects", header: true, widths: [12, 14, 24, 30, 80, 60, 60, 40, 50],
      rows: [["Key", "Title", "For", "The brief", "Your task", "How to start", "Not in scope", "Detailed spec"],
        ...options.stories.map((story) => [story.project, story.title, story.who || "", (story.story || []).join("\n\n"), story.task || "", story.start || "", story.out || "", options.links[story.project] || ""])] },
    { name: "Needs", header: true, widths: [12, 6, 18, 60, 44, 10, 30],
      rows: [["Project", "No.", "Kind", "What they ask for", "For example", "Done (Y/N)", "Notes"],
        ...options.stories.flatMap((story) => [["needs", "Need"], ["ui", "UI and UX"]].flatMap(([key, kind]) => (story[key] || []).map(line).map((item, index) => [story.project, index + 1, kind, item.text, item.example || "", "", ""])))] },
    { name: "You decide", header: true, widths: [12, 50, 50, 50],
      rows: [["Project", "Decision", "For example", "Your choice and reason"],
        ...options.stories.flatMap((story) => (story.decide || []).map(line).map((item) => [story.project, item.text, item.example || "", ""]))] },
  ];
  return list;
}

function instructionSheets(guide, module, options) {
  const rows = [
    [{ value: titles(guide, module).instructions, style: "title" }],
    ...(options.deadline ? [[{ value: "Deadline", style: "bold" }, options.deadline]] : []),
    [],
    [{ value: "Group", style: "head" }, { value: "No.", style: "head" }, { value: "Instruction", style: "head" }, { value: "For example", style: "head" }],
    ...groupsOf(guide, module).flatMap((group) => group.items.flatMap((item, index) => [
      [group.title, index + 1, item.text, item.code || item.example || ""],
      ...(item.table?.rows || []).map((row) => ["", "", row[0], row.slice(1).join(" · ")]),
    ])),
  ];
  return [{ name: "Instructions", widths: [20, 6, 90, 60], rows }];
}

window.gac.paper = { DECIDE_NOTE, rowText, groupsOf, blocks, instructionBlocks, text, markdown, sheets, instructionSheets, titles, marking, wordsOf, SECTIONS };
})();
