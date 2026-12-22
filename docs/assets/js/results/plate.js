// The hero: how many passed, what holds the rest back, the group's average marks and one square per learner.
(() => {
const { average, avatar, calm, el, glyph, levelIcon, levels, number, plural, replay, ring, state } = window.gac;
function countUp(node, target, digits = 0) {
  const show = (value) => { node.textContent = digits ? value.toFixed(digits) : String(Math.round(value)); };
  if (calm.matches || target === 0) { show(target); return; }
  cancelAnimationFrame(node.countFrame);
  const start = performance.now();
  const length = 900;
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / length);
    show(target * (1 - (1 - progress) ** 4));
    if (progress < 1) node.countFrame = requestAnimationFrame(tick);
  };
  node.countFrame = requestAnimationFrame(tick);
}

/* "Rahim Uddin" becomes RU, "Learner 04" becomes L04. */
function initials(name) {
  const words = name.trim().split(/\s+/);
  const second = words[1] || "";
  return ([...words[0]][0] + (/^\d+$/.test(second) ? second : [...second].slice(0, 1).join(""))).toUpperCase();
}

function stat(value, total, title, note, tone, enter) {
  const share = total ? value / total : 0;
  const figure = el("span", { text: enter ? "0" : number(value) });
  const box = el("div", { class: `stat tone-${tone}` },
    el("div", { class: "dial" }, ring(share, { size: 96, stroke: 9, label: `${title}: ${number(value)} of ${number(total)}` }),
      el("b", {}, figure, el("small", { text: total === 100 ? "%" : `/${total}` }))),
    el("div", {}, el("strong", { text: title }), el("span", { text: note })));
  if (enter) countUp(figure, value, total === 100 && value % 1 ? 1 : 0);
  return box;
}

function levelLine(learners) {
  const found = levels();
  if (!found.length) return null;
  return el("div", { class: "levels" }, ...found.map((level) => {
    const inside = learners.filter((learner) => learner.level === level);
    const value = average(inside, (learner) => learner.percent);
    return el("span", { class: "lvl", style: `--v:${(value / 100).toFixed(3)}` },
      el("b", {}, glyph(levelIcon(level)), level), el("i", { "aria-hidden": "true" }), `${inside.length ? number(value) + "%" : "-"}`);
  }));
}

/* The dock: tiles near the pointer grow and rise, the nearest most, like the macOS Dock. One listener on the shelf,
   one frame per pointer move, transform only; off for touch and for reduced motion. */
const reach = 110;
function dock(shelf) {
  if (shelf.dataset.dock || calm.matches || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  shelf.dataset.dock = "1";
  let frame = 0;
  let pointer = null;
  const paint = () => {
    frame = 0;
    for (const tile of shelf.querySelectorAll(".cell")) {
      const box = tile.getBoundingClientRect();
      const near = pointer ? Math.max(0, 1 - Math.abs(pointer.x - (box.left + box.width / 2)) / reach) : 0;
      const lift = pointer && Math.abs(pointer.y - (box.top + box.height / 2)) < 60 ? near * near * (3 - 2 * near) : 0;
      tile.style.setProperty("--lift", lift.toFixed(3));
    }
  };
  const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
  shelf.addEventListener("pointermove", (event) => { pointer = { x: event.clientX, y: event.clientY }; shelf.classList.add("live"); ask(); });
  shelf.addEventListener("pointerleave", () => { pointer = null; shelf.classList.remove("live"); ask(); });
}

function renderPlate(onOpen, { enter = false } = {}) {
  const learners = state.module.learners;
  const passed = learners.filter((learner) => learner.passed).length;
  const blockers = {};
  for (const learner of learners) for (const need of learner.needs) blockers[need] = (blockers[need] || 0) + 1;
  const top = Object.entries(blockers).sort((one, two) => two[1] - one[1])[0];

  const lead = el("span", { text: enter ? "0" : String(passed) });
  document.getElementById("lead").replaceChildren(el("em", {}, lead, ` of ${learners.length}`), ` passed every must-pass item in ${state.module.title}.`);
  if (enter) countUp(lead, passed);
  document.getElementById("leadsub").replaceChildren(...(top
    ? ["Most of the rest still need ", el("b", { text: top[0] }), `: ${plural(top[1], "learner")}. Pick a square to open a report.`]
    : [learners.length ? "Pick a square to open that learner's report." : "No learner has been checked in this module yet."]));

  const mean = average(learners, (learner) => learner.percent);
  document.getElementById("stats").replaceChildren(
    stat(mean, 100, "Average marks", `of 100, across ${plural(learners.length, "learner")}`, "blue", enter),
    stat(passed, learners.length, "Passed", "every must-pass item in full", "green", enter),
    levelLine(learners) || "");

  const cells = document.getElementById("cells");
  cells.replaceChildren(...learners.map((learner, index) => {
    const cell = el("button", {
      type: "button", role: "listitem", class: `cell tone-${window.gac.bandTone(learner.band)}${learner.passed ? " ok" : ""}`, style: `--i:${index};--v:${(learner.percent / 100).toFixed(3)}`,
      "aria-current": String(learner.id === state.open), "data-name": `${learner.name} · ${number(learner.percent)}%`, "data-testid": `results-cell-${learner.id}`,
      "aria-label": `${learner.name}: ${learner.passed ? "passed" : "not passed yet"}, ${number(learner.percent)}% of the marks`,
    }, avatar(learner.name, learner.repo, "fill"), el("i", { class: "meter", "aria-hidden": "true" }));
    cell.addEventListener("click", () => onOpen(learner.id, cell));
    return cell;
  }));
  dock(cells);
  if (enter) replay(cells, "enter");
  const hero = document.querySelector(".hero");
  if (enter) replay(hero, "enter");
}

function markOpen() {
  const learners = state.module.learners;
  document.querySelectorAll("#cells .cell").forEach((cell, index) => cell.setAttribute("aria-current", String(learners[index]?.id === state.open)));
}
Object.assign(window.gac, { renderPlate, markOpen, initials });
})();
