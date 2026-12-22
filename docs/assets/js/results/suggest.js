// Search suggestions: as the trainer types, a glass list under the field shows the matching learners with their
// picture, repo and marks. Arrow keys move, Enter opens the report, Escape closes. The list lives in the top layer
// (popover), so the table's clipped pane never cuts it.
(() => {
const { avatar, el, number, state } = window.gac;
const LIMIT = 6;

function matches(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return state.module.learners.filter((learner) => {
    const text = [learner.name, learner.repo, learner.project, ...learner.stacks.map((part) => part.stack)].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  }).slice(0, LIMIT);
}

// The typed words in the name, bold; everything else as plain text.
function marked(text, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const lower = text.toLowerCase();
  const hits = new Array(text.length).fill(false);
  for (const word of words) {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1)) hits.fill(true, at, at + word.length);
  }
  const parts = [];
  let run = "";
  let hit = hits[0];
  [...text].forEach((letter, index) => {
    if (hits[index] !== hit) { parts.push(hit ? el("mark", { text: run }) : run); run = ""; hit = hits[index]; }
    run += letter;
  });
  if (run) parts.push(hit ? el("mark", { text: run }) : run);
  return parts;
}

function option(learner, query, index) {
  const tone = learner.passed ? "pass" : learner.percent >= 50 ? "part" : "fail";
  return el("li", { role: "option", id: `suggest-${learner.id}`, class: "sg-row", "aria-selected": "false", style: `--i:${index}`,
    "data-id": learner.id, "data-testid": `results-suggest-${learner.id}` },
    avatar(learner.name, learner.repo, "sg-ava"),
    el("span", { class: "sg-text" }, el("b", {}, ...marked(learner.name, query)), el("small", { text: learner.repo || "" })),
    el("span", { class: `sg-score tone-${tone}`, style: `--v:${(learner.percent / 100).toFixed(3)}` }, `${number(learner.percent)}%`));
}

function attach(onOpen) {
  const field = document.getElementById("q");
  if (!field || field.dataset.suggest) return;
  field.dataset.suggest = "1";
  const list = el("ul", { class: "suggest", id: "suggest", role: "listbox", popover: "manual", "aria-label": "Matching learners" });
  document.body.append(list);
  field.setAttribute("role", "combobox");
  field.setAttribute("aria-controls", "suggest");
  field.setAttribute("aria-autocomplete", "list");
  field.setAttribute("aria-expanded", "false");
  let active = -1;

  const place = () => {
    const box = field.getBoundingClientRect();
    list.style.left = `${box.left}px`;
    list.style.top = `${box.bottom + 8}px`;
    list.style.width = `${Math.max(box.width, 320)}px`;
  };
  const rows = () => [...list.querySelectorAll(".sg-row")];
  const choose = (index) => {
    active = index;
    rows().forEach((row, at) => row.setAttribute("aria-selected", String(at === index)));
    const current = rows()[index];
    if (current) { field.setAttribute("aria-activedescendant", current.id); current.scrollIntoView({ block: "nearest" }); }
    else field.removeAttribute("aria-activedescendant");
  };
  const close = () => {
    if (list.matches(":popover-open")) list.hidePopover();
    field.setAttribute("aria-expanded", "false");
    field.removeAttribute("aria-activedescendant");
    active = -1;
  };
  const open = () => {
    const found = matches(field.value);
    if (!found.length || document.activeElement !== field) { close(); return; }
    list.replaceChildren(...found.map((learner, index) => option(learner, field.value, index)));
    place();
    if (!list.matches(":popover-open")) list.showPopover();
    field.setAttribute("aria-expanded", "true");
    choose(-1);
  };
  const pickRow = (row) => {
    if (!row) return;
    close();
    onOpen(row.dataset.id, field);
  };

  field.addEventListener("input", open);
  field.addEventListener("focus", open);
  field.addEventListener("blur", () => setTimeout(close, 120));
  field.addEventListener("keydown", (event) => {
    const count = rows().length;
    if (!count) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      choose((active + step + count) % count);
      return;
    }
    if (event.key === "Enter" && active >= 0) { event.preventDefault(); pickRow(rows()[active]); return; }
    if (event.key === "Escape" && list.matches(":popover-open")) { event.preventDefault(); event.stopPropagation(); close(); }
  });
  list.addEventListener("pointerdown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => pickRow(event.target.closest(".sg-row")));
  list.addEventListener("pointermove", (event) => {
    const row = event.target.closest(".sg-row");
    if (row) choose(rows().indexOf(row));
  });
  addEventListener("resize", () => list.matches(":popover-open") && place(), { passive: true });
  addEventListener("scroll", () => list.matches(":popover-open") && place(), { passive: true, capture: true });
}

Object.assign(window.gac, { attachSuggest: attach });
})();
