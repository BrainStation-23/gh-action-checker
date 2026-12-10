// The question paper as data, built at the moment of a download from window.GAC.guide: blocks for the PDF and the
// text file, sheets for the Excel workbook. Same order as docs/paper.html and the module's problem-statements.md.
window.gac = window.gac || {};
(() => {
const { wrap } = window.gac;
const SECTIONS = { story: "The brief", task: "Your task", start: "How to start", needs: "What they ask for", ui: "How it should feel to use", decide: "You decide, and write it in your SRS", out: "Not in scope" };
const ORDER = ["must", "should", "good"];

function line(item) {
  return typeof item === "string" ? { text: item } : item || {};
}

function rulesOf(guide, module, key) {
  return [...(guide.rules?.[key] || []), ...(module.rules?.[key] || [])].map(line).filter((rule) => rule.text);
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

function head(story, number) {
  return [`Project ${number}`, story.level, story.time].filter(Boolean).join(" · ");
}

function storyBlocks(story, number, link) {
  const blocks = [{ kind: "break" }, { kind: "h1", text: head(story, number) }, { kind: "h2", text: story.title }];
  if (story.who) blocks.push({ kind: "meta", text: `For: ${story.who}` });
  blocks.push({ kind: "meta", text: `Project key: ${story.project} (write it in SUBMISSION.md)` });
  const items = (key, numbered) => (story[key] || []).map(line).forEach((item, index) => blocks.push({ kind: "item", label: numbered ? `${index + 1}.` : "-", text: item.text, note: item.example ? `For example: ${item.example}` : "" }));
  if (story.story?.length) blocks.push({ kind: "h3", text: SECTIONS.story }, ...story.story.map((text) => ({ kind: "p", text })));
  if (story.task) blocks.push({ kind: "h3", text: SECTIONS.task }, { kind: "p", text: story.task });
  if (story.start) blocks.push({ kind: "h3", text: SECTIONS.start }, { kind: "p", text: story.start });
  if (story.needs?.length) { blocks.push({ kind: "h3", text: SECTIONS.needs }); items("needs", true); }
  if (story.ui?.length) { blocks.push({ kind: "h3", text: SECTIONS.ui }); items("ui", false); }
  if (story.decide?.length) { blocks.push({ kind: "h3", text: SECTIONS.decide }); items("decide", false); }
  if (story.out) blocks.push({ kind: "h3", text: SECTIONS.out }, { kind: "p", text: story.out });
  if (link) blocks.push({ kind: "rule" }, { kind: "meta", text: `Detailed spec: ${link}` });
  return blocks;
}

/* options: { stories: [story], date, deadline, include: { instructions, marking, rules, words }, links: { key: url } } */
function blocks(guide, module, options) {
  const paper = guide.paper || {};
  const out = [
    { kind: "title", text: `${module.title} · ${paper.title || "Project question paper"}` },
    { kind: "meta", text: [module.week, options.date && `Date: ${options.date}`, `Deadline: ${options.deadline || "________________"}`].filter(Boolean).join(" · ") },
    { kind: "rule" },
    { kind: "field", text: "Name: ________________________________ · Project key: ____________" },
    { kind: "field", text: "Repo: https://github.com/__________________________________________" },
    { kind: "rule" },
  ];
  if (paper.lede) out.push({ kind: "p", text: paper.lede });
  if (options.include.instructions && paper.instructions?.length) {
    out.push({ kind: "h1", text: "Instructions" });
    paper.instructions.map(line).forEach((item, index) => out.push({ kind: "item", label: `${String(index + 1).padStart(2, " ")}.`, text: item.text, note: item.example ? `For example: ${item.example}` : "" }));
  }
  if (options.include.instructions && module.common?.length) {
    out.push({ kind: "h1", text: "Every project" });
    module.common.map(line).forEach((item) => out.push({ kind: "item", label: "-", text: item.text }));
  }
  if (options.include.marking) {
    const marks = marking(module);
    out.push({ kind: "h1", text: "How it is marked" }, { kind: "p", text: marks.rule });
    marks.lines.forEach((entry) => out.push({ kind: "item", label: "-", text: `${entry.title}: ${entry.text}`, note: entry.note }));
  }
  if (options.include.rules) {
    for (const [key, title] of [["must", "Must"], ["must_not", "Must not"]]) {
      const rules = rulesOf(guide, module, key);
      if (!rules.length) continue;
      out.push({ kind: "h1", text: title });
      rules.forEach((rule) => out.push({ kind: "item", label: "-", text: rule.text, note: rule.example ? `For example: ${rule.example}` : "" }));
    }
  }
  options.stories.forEach((story) => out.push(...storyBlocks(story, story.number, options.links[story.project])));
  const words = wordsOf(guide, module);
  if (options.include.words && words.length) {
    out.push({ kind: "break" }, { kind: "h1", text: "Words used in this paper" });
    words.forEach((word) => out.push({ kind: "pair", term: word.term, means: word.means }));
  }
  return out;
}

const WIDTH = 78;

function textLines(block) {
  if (block.kind === "break") return ["", "=".repeat(WIDTH), ""];
  if (block.kind === "rule") return ["-".repeat(WIDTH)];
  if (block.kind === "title") return [block.text.toUpperCase(), "=".repeat(Math.min(WIDTH, block.text.length))];
  if (block.kind === "h1") return ["", block.text.toUpperCase(), "-".repeat(Math.min(WIDTH, block.text.length))];
  if (block.kind === "h2") return [block.text];
  if (block.kind === "h3") return ["", `${block.text}:`];
  if (block.kind === "pair") return [block.term, ...wrap(block.means, WIDTH - 4).map((text) => `    ${text}`)];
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

/* The same paper as workbook sheets: one row per thing, with empty columns a trainer fills in. */
function sheets(guide, module, options) {
  const paper = guide.paper || {};
  const marks = marking(module);
  const front = [
    [{ value: `${module.title} · ${paper.title || "Project question paper"}`, style: "title" }],
    [{ value: "Week", style: "bold" }, module.week || ""],
    [{ value: "Date", style: "bold" }, options.date || ""],
    [{ value: "Deadline", style: "bold" }, options.deadline || ""],
    [{ value: "Name", style: "bold" }, ""],
    [{ value: "Repo", style: "bold" }, ""],
    [{ value: "Project key", style: "bold" }, ""],
    [],
  ];
  if (options.include.instructions) {
    front.push([{ value: "Instructions", style: "head" }, { value: "", style: "head" }, { value: "For example", style: "head" }]);
    (paper.instructions || []).map(line).forEach((item, index) => front.push([index + 1, item.text, item.example || ""]));
    front.push([], [{ value: "Every project", style: "head" }, { value: "", style: "head" }, { value: "", style: "head" }]);
    (module.common || []).map(line).forEach((item) => front.push(["-", item.text, ""]));
    front.push([]);
  }
  if (options.include.marking) {
    front.push([{ value: "How it is marked", style: "head" }, { value: marks.rule, style: "head" }, { value: "", style: "head" }]);
    marks.lines.forEach((entry) => front.push([entry.title, entry.text, entry.note]));
  }
  const list = [
    { name: "Paper", widths: [16, 80, 44], rows: front },
    { name: "Projects", header: true, widths: [12, 10, 14, 24, 30, 80, 60, 60, 40, 50],
      rows: [["Key", "Level", "Time", "Title", "For", "The brief", "Your task", "How to start", "Not in scope", "Detailed spec"],
        ...options.stories.map((story) => [story.project, story.level || "", story.time || "", story.title, story.who || "", (story.story || []).join("\n\n"), story.task || "", story.start || "", story.out || "", options.links[story.project] || ""])] },
    { name: "Needs", header: true, widths: [12, 6, 18, 60, 44, 10, 30],
      rows: [["Project", "No.", "Kind", "What they ask for", "For example", "Done (Y/N)", "Notes"],
        ...options.stories.flatMap((story) => [["needs", "Need"], ["ui", "UI and UX"]].flatMap(([key, kind]) => (story[key] || []).map(line).map((item, index) => [story.project, index + 1, kind, item.text, item.example || "", "", ""])))] },
    { name: "You decide", header: true, widths: [12, 50, 50, 50],
      rows: [["Project", "Decision", "For example", "Your choice and reason"],
        ...options.stories.flatMap((story) => (story.decide || []).map(line).map((item) => [story.project, item.text, item.example || "", ""]))] },
  ];
  if (options.include.rules) {
    list.push({ name: "Rules", header: true, widths: [12, 70, 50],
      rows: [["Kind", "Rule", "For example"], ...[["must", "Must"], ["must_not", "Must not"]].flatMap(([key, title]) => rulesOf(guide, module, key).map((rule) => [title, rule.text, rule.example || ""]))] });
  }
  if (options.include.words) {
    list.push({ name: "Words", header: true, widths: [18, 90], rows: [["Word", "Meaning"], ...wordsOf(guide, module).map((word) => [word.term, word.means || ""])] });
  }
  return list;
}

window.gac.paper = { blocks, text, sheets, marking, wordsOf, rulesOf, SECTIONS };
})();
