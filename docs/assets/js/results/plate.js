// The hero: how many passed, what holds the rest back, the group's average marks and the flow of every mark. A group
// too large for the flow's faces also gets a tray of pictures.
(() => {
const { average, avatar, calm, el, glyph, levelIcon, levels, MOST_FACES, number, pauseFlow, plural, renderFlow, replay, ring, roll, ruler, setRuler, state } = window.gac;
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

/* The figures round the flow. They show the group, or whatever the reader points at. */
const TALLY = [["earned", "Marks earned"], ["lost", "Marks lost"], ["share", "Share earned"], ["count", "Learners passed"]];
let group = null;

function follow(target) {
  const now = target || group;
  const total = now.earned + now.lost;
  const share = total ? now.earned / total : 0;
  const names = [now.source?.title, now.item?.title].filter(Boolean).join(", ");
  roll(document.getElementById("figure"), number(share * 100));
  document.getElementById("figure-who").textContent = names || (now.outcome ? `Marks ${now.outcome}` : `Average marks of ${plural(state.module.learners.length, "learner")}`);
  setRuler(document.querySelector("#figure-ruler .ruler"), share);
  const inside = now.source ? now.source.learners : state.module.learners;
  const values = { earned: number(now.earned), lost: number(now.lost), share: `${number(share * 100)}%`, count: `${inside.filter((learner) => learner.passed).length}/${inside.length}` };
  for (const [key] of TALLY) roll(document.querySelector(`#tally [data-key="${key}"]`), values[key]);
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

/* "Rahim Uddin (BS0001) acme-leave" shows as "Rahim Uddin" on the tray; the full name stays in the title and the label. */
const shortName = (name) => name.replace(/\s*\(.*$/, "").trim() || name;

/* The dock: pictures near the pointer grow and rise, the nearest most, like the macOS Dock. One listener on the shelf,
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
  document.getElementById("lead").replaceChildren(el("em", {}, lead, ` of ${learners.length}`), " passed every ", el("span", { class: "keep", text: "must-pass" }), " item in ", el("i", { class: "voice", text: state.module.title }), ".");
  if (enter) countUp(lead, passed);
  document.getElementById("leadsub").replaceChildren(...(top
    ? [`${plural(top[1], "learner")} still ${top[1] === 1 ? "needs" : "need"} `, el("b", { text: top[0] }), ". Pick a learner to open the report."]
    : [learners.length ? "Pick a learner to open the report." : "No learner has been checked in this module yet."]));

  group = learners.flatMap((learner) => learner.marks || []).reduce((sum, mark) => ({ earned: sum.earned + mark.earned, lost: sum.lost + Math.max(0, mark.marks - mark.earned) }), { earned: 0, lost: 0 });
  document.getElementById("figure-ruler").replaceChildren(ruler(0));
  document.getElementById("tally").replaceChildren(...TALLY.map(([key, title]) => el("div", { class: key }, el("dt", { text: title }), el("dd", { class: "num", "data-key": key }))));
  requestAnimationFrame(() => follow(null));
  renderFlow(document.getElementById("flow"), { onOpen, onFocus: follow });
  document.getElementById("lead-levels").replaceChildren(levelLine(learners) || "");

  const cells = document.getElementById("cells");
  cells.hidden = learners.length <= MOST_FACES;
  cells.replaceChildren(...(cells.hidden ? [] : learners).map((learner, index) => {
    const cell = el("button", {
      type: "button", role: "listitem", "data-id": learner.id, class: `cell tone-${window.gac.bandTone(learner.band)}${learner.passed ? " ok" : ""}`, style: `--i:${index};--v:${(learner.percent / 100).toFixed(3)}`,
      "aria-current": String(learner.id === state.open), title: learner.name, "data-testid": `results-cell-${learner.id}`,
      "aria-label": `${learner.name}: ${learner.passed ? "passed" : "not passed yet"}, ${number(learner.percent)}% of the marks`,
    }, el("span", { class: "face" }, ring(learner.percent / 100, { size: 60, stroke: 3.5, label: "" }), avatar(learner.name, learner.repo)),
      el("b", { text: shortName(learner.name) }), el("small", { text: `${number(learner.percent)}%` }));
    cell.addEventListener("click", () => onOpen(learner.id, cell));
    return cell;
  }));
  dock(cells);
  if (enter) replay(cells, "enter");
  const hero = document.querySelector(".hero");
  if (enter) replay(hero, "enter");
}

function markOpen() {
  for (const node of document.querySelectorAll("#cells .cell, #flow .fl[data-id]")) node.setAttribute("aria-current", String(node.dataset.id !== "" && node.dataset.id === state.open));
}

const pause = document.getElementById("flow-pause");
pause.hidden = calm.matches;
pause.addEventListener("click", () => {
  const on = pause.getAttribute("aria-pressed") !== "true";
  pause.setAttribute("aria-pressed", String(on));
  pause.setAttribute("aria-label", on ? "Play the moving dots" : "Pause the moving dots");
  pause.querySelector("use").setAttribute("href", on ? "#i-play" : "#i-pause");
  pauseFlow(on);
});
Object.assign(window.gac, { renderPlate, markOpen, initials });
})();
