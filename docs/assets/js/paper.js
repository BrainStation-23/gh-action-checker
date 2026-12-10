// Question paper page: each project as a brief the way a product owner receives it, the shared instructions and words,
// and the same paper as a PDF, Excel or text download, built from window.GAC.guide when the button is pressed.
(() => {
const { el, glyph, choice, paper, pdf, xlsx } = window.gac;
const guide = window.GAC?.guide || {};
const modules = guide.modules || [];
const PARTS = [
  { key: "instructions", label: "Instructions" },
  { key: "marking", label: "How it is marked" },
  { key: "rules", label: "Must and must not" },
  { key: "words", label: "Words" },
];
let current = modules.find((module) => module.key === location.hash.slice(1)) || modules.find((module) => module.active) || modules[0];
const include = Object.fromEntries(PARTS.map((part) => [part.key, true]));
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
  return el(tag, { class: "lines" }, ...items.map(line).map((item) => el("li", {}, el("span", { text: item.text }), item.example ? el("small", { class: "eg", text: `For example: ${item.example}` }) : null)));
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
      story.level ? el("span", { class: "chip tag level", text: story.level }) : null,
      story.time ? el("span", { class: "chip tag", text: story.time }) : null,
      el("code", { class: "key", text: story.project })),
    el("h2", { id: `${story.project}-title`, text: story.title }),
    story.who ? el("p", { class: "who" }, glyph("people"), el("span", { text: story.who })) : null,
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
      decide.length ? el("div", { class: "decide" }, el("h3", {}, glyph("fork"), el("span", { text: "You decide" })), list(decide, "ul"), el("small", { class: "eg", text: "Write the choice and the reason in your SRS." })) : null,
      story.out ? el("div", { class: "out" }, el("h3", { text: names.out }), el("p", { text: story.out })) : null),
    brief ? el("a", { class: "btn", href: brief, "data-testid": `paper-brief-${story.number}` }, glyph("file"), el("span", { text: "Read the detailed spec" })) : null);
}

function renderSheet() {
  const shown = stories().filter((story) => chosen.has(story.project));
  const parts = [];
  const lead = guide.paper || {};
  if (include.instructions && lead.instructions?.length) {
    parts.push(section("Instructions", list(lead.instructions), current.common?.length ? el("h3", { text: "Every project" }) : null, current.common?.length ? list(current.common, "ul") : null));
  }
  if (include.marking) {
    const marks = paper.marking(current);
    parts.push(section("How it is marked", el("p", { text: marks.rule }), el("ul", { class: "lines" }, ...marks.lines.map((entry) => el("li", {}, el("span", { text: `${entry.title}: ${entry.text}` }), el("small", { class: "eg", text: entry.note }))))));
  }
  if (include.rules) {
    const must = paper.rulesOf(guide, current, "must");
    const mustNot = paper.rulesOf(guide, current, "must_not");
    parts.push(section("Must and must not", el("h3", { text: "Must" }), list(must, "ul"), el("h3", { text: "Must not" }), list(mustNot, "ul")));
  }
  parts.push(...shown.map(project));
  if (!shown.length) parts.push(el("p", { class: "pane empty", text: "Pick at least one project to see it here and download it." }));
  const words = paper.wordsOf(guide, current);
  if (include.words && words.length) {
    parts.push(section("Words used in this paper", el("dl", { class: "words" }, ...words.flatMap((word) => [el("dt", { text: word.term }), el("dd", { text: word.means })]))));
  }
  document.getElementById("sheet").replaceChildren(...parts);
  document.querySelectorAll("[data-format]").forEach((button) => { button.disabled = !shown.length; });
}

function renderMaker() {
  document.getElementById("picks").replaceChildren(...stories().map((story) => toggle(`${story.number} · ${story.title}${story.level ? ` · ${story.level}` : ""}`, chosen.has(story.project), `paper-pick-${story.number}`, (on) => {
    if (on) chosen.add(story.project); else chosen.delete(story.project);
    renderSheet();
  })));
  document.getElementById("parts").replaceChildren(...PARTS.map((part) => toggle(part.label, include[part.key], `paper-part-${part.key}`, (on) => {
    include[part.key] = on;
    renderSheet();
  })));
}

function readable(value, withTime) {
  if (!value) return "";
  const date = new Date(withTime ? value : `${value}T00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return withTime ? `${day}, ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : day;
}

function options() {
  const shown = stories().filter((story) => chosen.has(story.project));
  return {
    stories: shown,
    date: readable(document.getElementById("paper-date").value, false),
    deadline: readable(document.getElementById("paper-deadline").value, true),
    include: { ...include },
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

function download(format) {
  const chosenOptions = options();
  const day = document.getElementById("paper-date").value || new Date().toISOString().slice(0, 10);
  const keys = chosenOptions.stories.length === stories().length ? "" : `-${chosenOptions.stories.map((story) => story.project).join("-")}`;
  const name = `${current.key}-question-paper${keys}-${day}`;
  const title = `${current.title} · ${guide.paper?.title || "Project question paper"}`;
  if (format === "pdf") save(pdf(paper.blocks(guide, current, chosenOptions), title), `${name}.pdf`);
  if (format === "xlsx") save(xlsx(paper.sheets(guide, current, chosenOptions)), `${name}.xlsx`);
  if (format === "txt") save(new Blob([paper.text(paper.blocks(guide, current, chosenOptions))], { type: "text/plain;charset=utf-8" }), `${name}.txt`);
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
  if (guide.paper?.title) document.getElementById("paper-title").textContent = guide.paper.title;
  document.getElementById("paper-lede").textContent = guide.paper?.lede || "";
  document.getElementById("paper-date").value = new Date().toLocaleDateString("en-CA");
  document.querySelectorAll("[data-format]").forEach((button) => button.addEventListener("click", () => download(button.dataset.format)));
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
