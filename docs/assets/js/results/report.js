// One learner's report, the useful part first: verdict, what to fix, marks by category (from the module's scoring),
// then every check, folded until asked for. With two or more learners picked it can show them side by side.
(() => {
const { avatar, bandTone, calm, categories, compareTable, el, reasons, glyph, icon, items, markOf, number, picked, plural, projectTitle, replay, share, shown, state, statusOf, toFix, visible, word } = window.gac;
function itemList(list) {
  return el("ul", { class: "items" }, ...list.map((item) => el("li", {},
    icon(item.status || "na", `ic ${item.status || "na"}`),
    el("div", {}, el("b", { text: item.name || item.title || "" }), reasons(item.detail)),
    item.extra ? el("em", { text: item.extra }) : el("span"))));
}

/* Each section of the sheet leads with the icon of the item it reports on. */
const SECTION_ICONS = [[/^marks/i, "medal"], [/^unit tests/i, "it-test"], [/^lint/i, "it-lint"], [/^security|secret|vulner/i, "it-vulns"],
  [/^ai-dlc|bmad/i, "it-aidlc"], [/^architecture/i, "it-arch"], [/^code quality/i, "it-quality"], [/^docker/i, "it-docker"], [/sonar/i, "it-sonar"]];
function section(title, note, ...content) {
  const icon = (SECTION_ICONS.find(([test]) => test.test(title)) || [null, "list"])[1];
  return [el("h3", {}, el("span", { class: "gt lead-ico", "aria-hidden": "true" }, glyph(icon)), el("span", { class: "t", text: title }),
    note ? el("span", { class: "note", text: note }) : null), ...content];
}

/* A part most readers skip: its title and a short note, opened by a click. */
function folded(title, note, ...content) {
  return [el("details", { class: "fold" }, el("summary", {}, ...section(title, note), glyph("next", "i turn")), el("div", { class: "fold-in" }, ...content))];
}

const firstReason = (detail) => String(detail || "").split(";")[0];

/* A number whose digits roll from the last value shown to this one. */
let lastShown = "";
function rolling(text) {
  const from = lastShown.padStart(text.length, "0");
  lastShown = text;
  return el("span", { class: "roll" }, el("span", { class: "sr", text }), ...[...text].map((char, index) => (/\d/.test(char)
    ? el("i", { "aria-hidden": "true", style: `--to:${char};--from:${/\d/.test(from[index]) ? from[index] : 0};--i:${index};--w:${window.gac.DIGIT_WIDTHS[char]}` }, el("span", { text: "0 1 2 3 4 5 6 7 8 9" }))
    : el("i", { "aria-hidden": "true", class: "still", text: char }))));
}

/* Where the marks went, the biggest loss first; a row leads to its item below. */
function fixFirst(learner) {
  const list = toFix(learner);
  if (!list.length) return [];
  const most = list[0].lost;
  const lost = list.reduce((sum, row) => sum + row.lost, 0);
  const lead = list[0];
  return section("Fix first", `${number(lost)} marks to win back`, el("ol", { class: "fixes" }, ...list.map((row, index) => {
    const button = el("button", { type: "button", class: row.status, style: `--i:${index}`, "data-testid": `report-fix-${row.key}` },
      el("span", { class: "what" }, el("b", { text: row.title }), row.reasons?.[0] ? el("small", { text: row.reasons[0] }) : null),
      el("span", { class: "loss", "aria-hidden": "true" }, el("i", { style: `--v:${(row.lost / most).toFixed(3)}` })), el("em", { text: `\u2212${number(row.lost)}` }));
    button.addEventListener("click", () => {
      const target = document.querySelector(`#report-body [data-row="${row.key}"]`);
      target?.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
      if (target) replay(target, "found");
    });
    return el("li", {}, button);
  })), el("p", { class: "behind" }, window.gac.itemGlyph(lead.key), el("span", {}, el("b", { text: `Behind most of it: ${lead.title}` }), `${number(lead.lost)} of the ${number(lost)} marks to win back are here.`)));
}

/* A long run of file or tool names shows its first few; the rest come on request. */
const FEW = 6;
function shortenLists(body) {
  for (const list of body.querySelectorAll(".toks")) {
    const extra = [...list.children].slice(FEW);
    if (extra.length < 3) continue;
    extra.forEach((node) => { node.hidden = true; });
    const more = el("button", { type: "button", class: "more", text: `${extra.length} more` });
    more.addEventListener("click", () => { extra.forEach((node) => { node.hidden = false; }); more.remove(); });
    list.append(more);
  }
}

function verdict(learner) {
  return el("div", { class: "verdict" },
    el("p", { class: "big num" }, rolling(number(learner.percent)), el("small", { text: "%" })),
    el("div", { class: "says" },
      el("strong", { text: `${number(learner.earned)} of ${number(learner.total)} marks` }),
      el("span", { text: learner.passed ? "Every must-pass item passed in full." : `Needs ${learner.needs.join(", ")}.` })),
    window.gac.ruler(share(learner)),
    el("div", { class: "seals" }, el("span", { class: "seal" }, icon(learner.passed ? "pass" : "fail"), learner.passed ? "Passed" : "Not passed yet"),
      learner.band ? el("span", { class: `seal tone-${bandTone(learner.band)}` }, learner.band) : null));
}

function markRow(learner, item) {
  const mark = markOf(learner, item.key);
  // Every item is out of its own marks, a skipped one too: it earns 0 and still counts in the total.
  const share = mark.marks ? mark.earned / mark.marks : 0;
  return el("li", { class: `mrow ${mark.status}`, "data-row": item.key },
    icon(mark.status, `ic ${mark.status}`),
    el("div", {}, el("b", { class: "with-ico" }, window.gac.itemGlyph(item.key), item.title), reasons(mark.detail),
      el("div", { class: "meter" }, el("i", { style: `--v:${share.toFixed(3)}` }))),
    el("em", {}, `${number(mark.earned)}/${number(mark.marks)}`, mark.status === "na" || mark.status === "missing" ? el("small", { text: word(mark.status) }) : null));
}

function marks(learner) {
  const blocks = [];
  for (const [key, kind] of Object.entries(categories())) {
    const mine = items().filter((item) => item.category === key);
    if (!mine.length) continue;
    const all = mine.map((item) => markOf(learner, item.key));
    const earned = all.reduce((sum, mark) => sum + mark.earned, 0);
    const total = all.reduce((sum, mark) => sum + mark.marks, 0);
    blocks.push(el("div", { class: `kindbox tone-${kind.tone || "grey"}` },
      el("header", {}, el("b", { text: kind.title || key }), el("span", { text: total ? `${number(earned)} of ${number(total)}` : word("na") })),
      kind.note ? el("p", { class: "note", text: kind.note }) : null,
      el("ul", { class: "items" }, ...mine.map((item) => markRow(learner, item)))));
  }
  return blocks;
}

function tests(learner) {
  const check = learner.checks.test || {};
  const parts = check.items || [];
  if (!parts.length) {
    if (!check.status || check.status === "na") return [];
    return folded("Unit tests", "", itemList([{ name: word(check.status), status: check.status, detail: check.detail }]));
  }
  return folded("Unit tests", firstReason(check.detail), ...parts.map((item) => el("div", { class: "part" },
    el("header", {}, el("b", { text: `${item.stack} · ${item.path}` }),
      el("span", { class: `chip ${item.status === "pass" ? "pass" : "fail"}` }, icon(item.status), word(item.status))),
    el("div", { class: "nums" },
      el("span", {}, el("b", { text: String(item.passed ?? "-") }), " passed"),
      el("span", {}, el("b", { text: String(item.failed ?? "-") }), " failed"),
      el("span", {}, el("b", { text: String(item.skipped ?? "-") }), " skipped"),
      item.seconds ? el("span", { text: `${item.seconds}s` }) : null),
    item.coverage === null || item.coverage === undefined ? null : el("div", { class: "cov" }, el("span", { text: "Coverage" }),
      el("div", { class: "meter" }, el("i", { style: `--v:${Math.min(100, item.coverage) / 100}` })), el("b", { text: `${item.coverage}%` })),
    item.command ? el("code", { text: item.command }) : null)));
}

function tool(learner, key, title) {
  const check = learner.checks[key];
  if (!check || check.status === "na") return [];
  const list = (check.items || []).map((item) => ({ ...item, extra: item.errors ? `${item.errors} errors` : "" }));
  return folded(title, firstReason(check.detail), itemList(list.length ? list : [{ name: word(check.status), status: check.status, detail: check.detail }]));
}

function quality(learner) {
  const parts = Object.entries(learner.quality_parts || {}).map(([name, part]) => ({ name, status: part.status, detail: part.detail }));
  return parts.length ? folded("Code quality", word(statusOf(learner, "quality")), itemList(parts)) : [];
}

function others(learner) {
  const list = ["docker", "sonar"].filter((key) => statusOf(learner, key) !== "na")
    .map((key) => ({ name: key === "docker" ? "Docker" : "SonarCloud", status: statusOf(learner, key), detail: learner.checks[key].detail }));
  return list.length ? folded("Docker and SonarCloud", "", itemList(list)) : [];
}

function link(href, text) {
  return el("a", { href, rel: "noopener" }, el("span", { text }), glyph("out"));
}

function links(learner) {
  const box = el("div", { class: "links" }, link(`https://github.com/${learner.repo}`, learner.repo));
  if (learner.commit) box.append(link(`https://github.com/${learner.repo}/commit/${learner.commit}`, `Commit ${learner.commit}`));
  box.append(link(`../modules/${state.module.key}/reports/${learner.id}.md`, "Report file"));
  return box;
}

/* Where this report sits in the list the table shows, with the way to the one before and after it. */
function paintPlace() {
  const list = shown();
  const at = list.findIndex((learner) => learner.id === state.open);
  document.getElementById("report-at").textContent = state.compare ? plural(state.picked.size, "learner") : at < 0 ? "" : `${at + 1} of ${list.length}`;
  document.getElementById("report-prev").disabled = state.compare || at <= 0;
  document.getElementById("report-next").disabled = state.compare || at < 0 || at === list.length - 1;
}

function renderCompare(body, animate) {
  const back = el("button", { type: "button", class: "btn", "data-testid": "compare-close" }, glyph("prev"), "Back to one report");
  back.addEventListener("click", () => window.gac.closeCompare());
  body.replaceChildren(el("h2", { text: `${plural(picked().length, "learner")} side by side` }), el("p", { class: "line", text: "Marks earned for each item. Pick a face to open that report." }),
    compareTable(window.gac.openLearner), back);
  if (animate) replay(body, "swap");
}

function renderReport({ animate = false } = {}) {
  const body = document.getElementById("report-body");
  paintPlace();
  if (state.compare) { renderCompare(body, animate); return; }
  const learner = state.module.learners.find((item) => item.id === state.open) || visible()[0];
  if (!learner) { body.replaceChildren(el("p", { class: "line", text: "Pick a learner to see the full report." })); return; }
  body.replaceChildren(
    el("div", { class: "sheet-who" }, avatar(learner.name, learner.repo, "lg"), el("h2", { text: learner.name })),
    el("p", { class: "line" }, [learner.level, projectTitle(state.module, learner.project).replace(/^[^:]+:\s*/, ""), `${learner.track} track`].filter(Boolean).join(" · ")),
    verdict(learner),
    el("a", { class: "btn full-page", href: `learner.html#id=${learner.id}`, "data-testid": "report-full-page" }, glyph("rows"), "Every point, code and commits", glyph("next")),
    ...fixFirst(learner),
    ...section("Marks", "by category"),
    ...marks(learner),
    ...tests(learner),
    ...tool(learner, "lint", "Lint, by linter"),
    ...tool(learner, "security", "Security, by tool"),
    ...tool(learner, "aidlc", "AI-DLC, BMAD and docs"),
    ...tool(learner, "architecture", "Architecture and implementation"),
    ...quality(learner),
    ...others(learner),
    links(learner));
  shortenLists(body);
  if (animate) replay(body, "swap");
}
Object.assign(window.gac, { renderReport, paintPlace });
})();
