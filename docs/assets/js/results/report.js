// One learner's full report: verdict and percent, marks by category (from the module's scoring), then every part.
(() => {
const { avatar, bandTone, categories, el, reasons, glyph, icon, items, markOf, number, projectTitle, replay, ring, share, state, statusOf, visible, word } = window.gac;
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

function verdict(learner) {
  const tone = bandTone(learner.band);
  return el("div", { class: `verdict ${learner.passed ? "yes" : "no"}` },
    el("div", { class: `dial tone-${tone}` }, ring(share(learner), { size: 88, stroke: 8, label: `${number(learner.percent)}% of the marks` }),
      el("b", {}, number(learner.percent), el("small", { text: "%" }))),
    el("div", { class: "says" },
      el("span", { class: `chip ${learner.passed ? "pass" : "fail"}` }, icon(learner.passed ? "pass" : "fail"), learner.passed ? "Passed" : "Not passed yet"),
      el("strong", { text: `${number(learner.earned)} of ${number(learner.total)} marks` }),
      el("span", { text: learner.passed ? "Every must-pass item passed in full." : `Needs ${learner.needs.join(", ")}.` }),
      learner.band ? el("span", { class: `band tone-${tone}` }, glyph("medal"), learner.band) : null));
}

function markRow(learner, item) {
  const mark = markOf(learner, item.key);
  // Every item is out of its own marks, a skipped one too: it earns 0 and still counts in the total.
  const share = mark.marks ? mark.earned / mark.marks : 0;
  return el("li", { class: `mrow ${mark.status}` },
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
    return section("Unit tests", "", itemList([{ name: word(check.status), status: check.status, detail: check.detail }]));
  }
  return section("Unit tests", check.detail.split(";")[0], ...parts.map((item) => el("div", { class: "part" },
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
  return section(title, check.detail, itemList(list.length ? list : [{ name: word(check.status), status: check.status, detail: check.detail }]));
}

function quality(learner) {
  const parts = Object.entries(learner.quality_parts || {}).map(([name, part]) => ({ name, status: part.status, detail: part.detail }));
  return parts.length ? section("Code quality", word(statusOf(learner, "quality")), itemList(parts)) : [];
}

function others(learner) {
  const list = ["docker", "sonar"].filter((key) => statusOf(learner, key) !== "na")
    .map((key) => ({ name: key === "docker" ? "Docker" : "SonarCloud", status: statusOf(learner, key), detail: learner.checks[key].detail }));
  return list.length ? section("Docker and SonarCloud", "", itemList(list)) : [];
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

function renderReport({ animate = false } = {}) {
  const body = document.getElementById("report-body");
  const learner = state.module.learners.find((item) => item.id === state.open) || visible()[0];
  if (!learner) { body.replaceChildren(el("p", { class: "line", text: "Pick a learner to see the full report." })); return; }
  body.replaceChildren(
    el("div", { class: "sheet-who" }, avatar(learner.name, learner.repo, "lg"), el("h2", { text: learner.name })),
    el("p", { class: "line" }, [learner.level, projectTitle(state.module, learner.project).replace(/^[^:]+:\s*/, ""), `${learner.track} track`].filter(Boolean).join(" · ")),
    verdict(learner),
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
  if (animate) replay(body, "swap");
}
Object.assign(window.gac, { renderReport });
})();
