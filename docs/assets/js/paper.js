// Question paper page: each project as a brief the way a product owner receives it, the shared instructions and words,
// and the same paper as a PDF, Excel, text or Markdown download, built from window.GAC.guide when a button is pressed.
(() => {
const { el, glyph, choice, paper, pdf, xlsx } = window.gac;
const guide = window.GAC?.guide || {};
const modules = guide.modules || [];
let current = modules.find((module) => module.key === location.hash.slice(1)) || modules.find((module) => module.active) || modules[0];
let chosen = new Set();

function line(item) {
  return typeof item === "string" ? { text: item } : item || {};
}

function stories() {
  return (current?.stories || []).map((story, index) => ({ ...story, number: index + 1 }));
}

function briefHref(story) {
  return story.brief ? `read.html?doc=${story.brief}&from=paper` : "";
}

function toggle(label, on, testid, onChange) {
  const input = el("input", { type: "checkbox", "data-testid": testid });
  input.checked = on;
  input.addEventListener("change", () => onChange(input.checked));
  return el("label", { class: "toggle" }, input, el("span", { text: label }));
}

function section(title, ...children) {
  return el("section", { class: "pane part" }, el("h2", { text: title }), ...children);
}

function list(items, tag = "ol") {
  return el(tag, { class: "lines" }, ...items.map(line).map((item) => el("li", {},
    el("span", { text: item.text }),
    item.example ? el("small", { class: "eg", text: `For example: ${item.example}` }) : null,
    item.code ? el("pre", { class: "sample", "data-no-gloss": true }, el("code", { text: item.code })) : null,
    item.table?.rows?.length ? table(item.table) : null)));
}

function table(data) {
  return el("div", { class: "grid-wrap" }, el("table", { class: "grid", "data-no-gloss": true },
    el("thead", {}, el("tr", {}, ...(data.head || []).map((cell) => el("th", { scope: "col", text: cell })))),
    el("tbody", {}, ...data.rows.map((row) => el("tr", {}, ...row.map((cell, index) => (index ? el("td", { text: cell }) : el("td", {}, el("code", { text: cell })))))))));
}

function project(story) {
  const names = paper.SECTIONS;
  const needs = (story.needs || []).map(line);
  const ui = (story.ui || []).map(line);
  const decide = (story.decide || []).map(line);
  const brief = briefHref(story);
  return el("article", { class: "pane project", id: story.project, "aria-labelledby": `${story.project}-title` },
    el("div", { class: "tags", "data-no-gloss": true },
      el("span", { class: "chip tag", text: `Project ${story.number}` }),
      story.time ? el("span", { class: "chip tag", text: story.time }) : null,
      el("code", { class: "key", text: story.project })),
    el("h2", { id: `${story.project}-title`, text: story.title }),
    story.who ? el("p", { class: "who" }, glyph("people"), el("span", { text: `For: ${story.who}` })) : null,
    story.story?.length ? el("h3", { text: names.story }) : null,
    story.story?.length ? el("div", { class: "telling" }, ...story.story.map((text) => el("p", { text }))) : null,
    story.task ? el("div", { class: "task" }, el("h3", { text: names.task }), el("p", { text: story.task })) : null,
    story.start ? el("div", { class: "start" }, el("h3", { text: names.start }), el("p", { text: story.start })) : null,
    needs.length ? el("h3", { text: names.needs }) : null,
    needs.length ? el("ol", { class: "needs" }, ...needs.map((item, index) => el("li", {},
      el("span", { class: "num", text: String(index + 1).padStart(2, "0") }),
      el("div", {}, el("p", { text: item.text }), item.example ? el("small", { class: "eg", text: `For example: ${item.example}` }) : null)))) : null,
    ui.length ? el("h3", { text: names.ui }) : null,
    ui.length ? list(ui, "ul") : null,
    el("div", { class: "ends" },
      decide.length ? el("div", { class: "decide" }, el("h3", {}, glyph("fork"), el("span", { text: "You decide" })), list(decide, "ul"), el("small", { class: "eg", text: paper.DECIDE_NOTE })) : null,
      story.out ? el("div", { class: "out" }, el("h3", { text: names.out }), el("p", { text: story.out })) : null),
    brief ? el("a", { class: "btn", href: brief, "data-testid": `paper-brief-${story.number}` }, glyph("file"), el("span", { text: "Read the detailed spec" })) : null);
}

function renderSheet() {
  const shown = stories().filter((story) => chosen.has(story.project));
  const parts = [];
  const groups = paper.groupsOf(guide, current);
  if (groups.length) parts.push(section("Instructions", ...groups.flatMap((group) => [el("h3", { text: group.title }), list(group.items)])));
  const marks = paper.marking(current);
  parts.push(section("How it is marked", el("p", { text: marks.rule }), el("ul", { class: "lines" }, ...marks.lines.map((entry) => el("li", {}, el("span", { text: `${entry.title}: ${entry.text}` }), el("small", { class: "eg", text: entry.note }))))));
  parts.push(...shown.map(project));
  if (!shown.length) parts.push(el("p", { class: "pane empty", text: "Pick at least one project to see it here and download it." }));
  const words = paper.wordsOf(guide, current);
  if (words.length) {
    parts.push(section("Words used in this paper", el("dl", { class: "words" }, ...words.flatMap((word) => [el("dt", { text: word.term }), el("dd", { text: word.means })]))));
  }
  document.getElementById("sheet").replaceChildren(...parts);
  document.querySelectorAll('[data-what="projects"]').forEach((button) => { button.disabled = !shown.length; });
}

function renderMaker() {
  document.getElementById("picks").replaceChildren(...stories().map((story) => toggle(`${story.number} · ${story.title}`, chosen.has(story.project), `paper-pick-${story.number}`, (on) => {
    if (on) chosen.add(story.project); else chosen.delete(story.project);
    renderSheet();
  })));
}

function readable(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value || "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function options() {
  const shown = stories().filter((story) => chosen.has(story.project));
  return {
    stories: shown,
    deadline: readable(document.getElementById("paper-deadline").value),
    links: Object.fromEntries(shown.map((story) => [story.project, story.brief ? new URL(`read.html?doc=${story.brief}`, location.href).href : ""])),
  };
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = el("a", { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const WRITERS = {
  projects: { blocks: (opts) => paper.blocks(guide, current, opts), sheets: (opts) => paper.sheets(guide, current, opts) },
  instructions: { blocks: (opts) => paper.instructionBlocks(guide, current, opts), sheets: (opts) => paper.instructionSheets(guide, current, opts) },
};

function fileName(what, chosenOptions) {
  if (what === "instructions") return `${current.key}-instructions`;
  const keys = chosenOptions.stories.length === stories().length ? "" : `-${chosenOptions.stories.map((story) => story.project).join("-")}`;
  return `${current.key}-question-paper${keys}`;
}

function download(format, what) {
  const chosenOptions = options();
  const writer = WRITERS[what];
  const name = fileName(what, chosenOptions);
  const text = (body, type) => new Blob([body], { type: `${type};charset=utf-8` });
  const files = {
    pdf: () => pdf(writer.blocks(chosenOptions), paper.titles(guide, current)[what]),
    xlsx: () => xlsx(writer.sheets(chosenOptions)),
    txt: () => text(paper.text(writer.blocks(chosenOptions)), "text/plain"),
    md: () => text(paper.markdown(writer.blocks(chosenOptions)), "text/markdown"),
  };
  save(files[format](), `${name}.${format}`);
  document.getElementById("maker-note").textContent = `Saved ${name}.${format}. Made in your browser; nothing is sent anywhere.`;
}

function renderModule() {
  chosen = new Set(stories().map((story) => story.project));
  document.getElementById("module-name").replaceChildren(glyph("layers"), el("b", { text: current?.title || "" }), current?.week ? el("small", { text: ` · ${current.week}` }) : "");
  document.getElementById("module-name").hidden = modules.length > 1;
  renderMaker();
  renderSheet();
}

function start() {
  if (!current) {
    document.getElementById("paper-lede").textContent = "No module has stories yet.";
    return;
  }
  if (guide.paper?.title) window.site.title(document.getElementById("paper-title"), guide.paper.title);
  document.getElementById("paper-lede").textContent = guide.paper?.lede || "";
  document.querySelectorAll("[data-format]").forEach((button) => button.addEventListener("click", () => download(button.dataset.format, button.dataset.what)));
  choice(document.getElementById("modules"), {
    label: "Module",
    options: modules.map((module) => ({ value: module.key, label: module.title, icon: "layers" })),
    value: current.key,
    testid: "paper-module",
    onPick: (key) => { current = modules.find((module) => module.key === key) || current; history.replaceState(null, "", `#${key}`); renderModule(); },
  });
  renderModule();
}

start();
})();
