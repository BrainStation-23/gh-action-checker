// Marks and points: an item's marks are shared equally by its parts, so every part has a worth. The strip draws all
// of them, the panel explains one item, and ticking a lost part shows what the total would be with it fixed.
(() => {
const { avatar, categories, category, choice, el, glyph, icon, itemGlyph, items, markOf, number, plural, reasons, state, word } = window.gac;
const fixed = new Set();
let showing = "lost";

const points = (value) => String(Number(value.toFixed(2)));
const idOf = (item, part) => `${item.key}/${part.name}`;

function checkedParts(learner, item) {
  if (item.key === "quality") return Object.entries(learner.quality_parts || {}).map(([name, part]) => ({ name, ...part }));
  return (learner.checks[item.check]?.items || []).filter((part) => (!item.only || item.only.includes(part.name)) && !item.except?.includes(part.name));
}

/* The parts of an item with what each is worth. `even` is false when the marks did not come from the parts: a check
   that never finished, or an item judged as a whole. */
function partsOf(learner, item) {
  const mark = markOf(learner, item.key);
  const found = checkedParts(learner, item);
  const counted = found.filter((part) => part.status !== "na");
  const passed = counted.filter((part) => part.status === "pass").length;
  const even = counted.length > 0 && Math.abs(passed / counted.length - mark.share) < 0.001;
  if (even) return { mark, even, passed, parts: found.map((part) => ({ ...part, worth: part.status === "na" ? 0 : mark.marks / counted.length })) };
  return { mark, even, passed, seen: found, parts: [{ name: item.title, status: mark.status, detail: mark.detail, worth: mark.marks }] };
}

const isLost = (part) => part.status !== "pass" && part.worth > 0;

function projected(learner) {
  let extra = 0;
  let passes = true;
  for (const item of items()) {
    const { parts } = partsOf(learner, item);
    const open = parts.filter((part) => isLost(part) && !fixed.has(idOf(item, part)));
    extra += parts.filter((part) => isLost(part) && fixed.has(idOf(item, part))).reduce((sum, part) => sum + part.worth, 0);
    if (category(item.category).required && open.length) passes = false;
  }
  return { percent: Math.min(100, ((learner.earned + extra) / (learner.total || 100)) * 100), fixes: fixed.size, passes, extra };
}

function strip(learner, linkTo) {
  return el("nav", { class: "strip", "aria-label": "Marks by item" }, ...items().map((item) => {
    const { mark, parts } = partsOf(learner, item);
    const cells = [...parts].sort((one, two) => isLost(one) - isLost(two)).filter((part) => part.worth > 0);
    return el("a", { href: linkTo(item.key), "data-key": item.key, style: `--w:${mark.marks}`, "data-testid": `learner-strip-${item.key}`, "aria-label": `${item.title}: ${number(mark.earned)} of ${number(mark.marks)} marks` },
      el("span", { class: "cells", "aria-hidden": "true" }, ...cells.map((part) => el("i", { class: isLost(part) ? "lost" : "won", "data-id": idOf(item, part), "data-tip": part.name, "data-worth": points(part.worth) }))),
      el("span", { class: "tag", "aria-hidden": "true" }, glyphOf(item), el("b", { text: item.short }), el("small", { text: `${number(mark.earned)}/${number(mark.marks)}` })));
  }));
}
const glyphOf = (item) => itemGlyph(item.key);

function paintStrip(box, open) {
  for (const cell of box.querySelectorAll("i")) cell.classList.toggle("tried", fixed.has(cell.dataset.id));
  for (const link of box.children) link.toggleAttribute("aria-current", link.dataset.key === open);
}

const PATHS = /`[^`]+`|(?:[\w.@-]+\/)+[\w.@-]*[\w@-]|\b[\w-]+\.(?:md|ya?ml|json|toml|lock|cs|ts|tsx|js|jsx|py|java|kt|go|php|css|scss|html|sql|sh|xml|csproj|sln)\b/g;
/* A file named as evidence opens in the Code tab; a file reported missing stays plain text. */
function linkFiles(node, codeLink) {
  if (!node) return node;
  for (const line of node.querySelectorAll("li")) {
    if (/missing|does not cover|not found|no heading/i.test(line.textContent)) continue;
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const text of texts) {
      const found = [...text.data.matchAll(PATHS)].filter((match) => !match[0].startsWith("home/") && text.data[match.index - 1] !== "/");
      if (!found.length) continue;
      const out = [];
      let last = 0;
      for (const match of found) {
        const [name] = match;
        out.push(text.data.slice(last, match.index), name[0] === "`" ? el("code", { text: name.slice(1, -1) }) : el("a", { href: codeLink(name), class: "file-link", text: name }));
        last = match.index + match[0].length;
      }
      text.replaceWith(...out, text.data.slice(last));
    }
  }
  return node;
}

function testNumbers(part) {
  if (part.passed === undefined) return null;
  const cells = [["passed", part.passed], ["failed", part.failed], ["skipped", part.skipped], ["coverage", part.coverage === null || part.coverage === undefined ? null : `${part.coverage}%`], ["to run", part.seconds ? `${part.seconds}s` : null]];
  return el("p", { class: "facts" }, ...cells.filter(([, value]) => value !== null && value !== undefined).map(([name, value]) => el("span", {}, el("b", { text: String(value) }), ` ${name}`)), part.command ? el("code", { text: part.command }) : null);
}

function partRow(item, part, index, tools) {
  const lost = isLost(part);
  const id = idOf(item, part);
  const row = el("li", { class: `point ${part.status}`, style: `--i:${Math.min(index, 12)}`, "data-id": id },
    icon(part.status, `ic ${part.status}`),
    el("div", { class: "said" }, el("b", { text: part.name }), linkFiles(reasons(part.detail), tools.codeLink), testNumbers(part),
      part.path ? el("a", { class: "open-code", href: tools.codeLink(part.path) }, glyph("dir"), `Open ${part.path}`) : null),
    el("div", { class: "worth" }, el("strong", { text: lost ? `\u2212${points(part.worth)}` : part.worth ? `+${points(part.worth)}` : word("na") })));
  if (!lost) return row;
  const tick = el("button", { type: "button", class: "try", "aria-pressed": String(fixed.has(id)), "data-testid": "learner-try-fix" }, glyph("s-pass"), el("span", { text: "Try it fixed" }));
  tick.addEventListener("click", () => {
    if (fixed.has(id)) fixed.delete(id); else fixed.add(id);
    tick.setAttribute("aria-pressed", String(fixed.has(id)));
    tools.onTry();
  });
  row.lastChild.append(tick);
  return row;
}

function sentence(item, { mark, even, passed, parts }) {
  const count = parts.filter((part) => part.worth > 0).length;
  if (!even) return el("p", { class: "sum" }, mark.status === "pass" ? "This item is judged as a whole, and it passed." : `This item gave no marks: ${word(mark.status).toLowerCase()}. It is judged as a whole.`);
  if (count === 1) return el("p", { class: "sum" }, `One part carries all ${number(mark.marks)} marks.`);
  return el("p", { class: "sum" }, `${passed} of ${count} parts passed. Each part is worth `, el("b", { text: `${points(mark.marks / count)} marks` }), `, so ${passed} \u00d7 ${points(mark.marks / count)} gives ${number(mark.earned)}.`);
}

function group(item) {
  const list = state.module.learners;
  const mean = list.reduce((sum, learner) => sum + markOf(learner, item.key).earned, 0) / list.length;
  return { mean, count: list.length };
}

function itemPanel(learner, item, tools) {
  const info = partsOf(learner, item);
  const kind = category(item.category);
  const lost = info.parts.filter(isLost);
  const kept = info.parts.filter((part) => !isLost(part));
  const views = { lost, won: kept, all: [...lost, ...kept] };
  const view = views[showing].length ? showing : "all";
  const average = group(item);
  const list = el("ol", { class: "points" });
  const paint = (name) => list.replaceChildren(...views[name].map((part, index) => partRow(item, part, index, tools)));
  paint(view);
  const filter = el("div");
  if (lost.length && kept.length) {
    choice(filter, { label: "Parts to show", value: view, testid: `learner-parts-${item.key}`, onPick(name) { showing = name; paint(name); },
      options: [{ value: "lost", label: `Lost ${lost.length}`, icon: "s-fail" }, { value: "won", label: `Earned ${kept.length}`, icon: "s-pass" }, { value: "all", label: "All", icon: "list" }] });
  }
  return el("section", { class: `item-panel tone-${kind.tone || "grey"}`, "aria-label": item.title, "data-item-panel": item.key },
    el("header", {}, itemGlyph(item.key), el("div", {}, el("h2", { text: item.title }), el("p", { text: `${kind.title}. ${kind.note || ""}` })),
      el("p", { class: "of" }, el("b", { text: number(info.mark.earned) }), el("span", { text: `of ${number(info.mark.marks)}` }))),
    el("div", { class: "scale", "aria-hidden": "true" }, el("i", { class: info.mark.status, style: `--v:${info.mark.marks ? (info.mark.earned / info.mark.marks).toFixed(3) : 0}` }), el("u", { style: `--v:${(average.mean / info.mark.marks).toFixed(3)}` })),
    sentence(item, info), el("p", { class: "avg" }, `Average of ${plural(average.count, "learner")}: ${number(average.mean)} of ${number(info.mark.marks)}, the thin mark on the bar.`),
    filter, list,
    info.seen?.length ? el("details", { class: "seen" }, el("summary", {}, `What the check saw before it stopped (${info.seen.length})`), el("ul", { class: "points" }, ...info.seen.map((part, index) => partRow(item, { ...part, worth: 0 }, index, tools)))) : null);
}

function itemList(learner, open, linkTo) {
  return el("nav", { class: "item-list", "aria-label": "Items" }, ...Object.entries(categories()).flatMap(([key, kind]) => {
    const mine = items().filter((item) => item.category === key);
    if (!mine.length) return [];
    return [el("h3", { class: `tone-${kind.tone || "grey"}`, text: kind.title }), ...mine.map((item) => {
      const mark = markOf(learner, item.key);
      return el("a", { href: linkTo(item.key), "aria-current": item.key === open ? "true" : null, "data-testid": `learner-item-${item.key}` }, itemGlyph(item.key), el("span", { text: item.title }),
        el("em", { class: mark.status }, el("b", { text: number(mark.earned) }), `/${number(mark.marks)}`));
    })];
  }));
}

/* Without a choice, the item with the most to win back. */
function firstItem(learner) {
  return [...items()].sort((one, two) => { const a = markOf(learner, one.key); const b = markOf(learner, two.key); return (b.marks - b.earned) * (b.status !== "na") - (a.marks - a.earned) * (a.status !== "na"); })[0]?.key;
}

function marksView(learner, { item, all, linkTo, codeLink, onTry }) {
  const tools = { codeLink, onTry };
  const chosen = all ? items() : items().filter((one) => one.key === item);
  return el("div", { class: "marks-grid" }, itemList(learner, all ? "" : item, linkTo), el("div", { class: "item-panels" }, ...chosen.map((one) => itemPanel(learner, one, tools))));
}

Object.assign(window.gac, { avatar, firstItem, fixed, marksView, paintStrip, projected, strip });
})();
