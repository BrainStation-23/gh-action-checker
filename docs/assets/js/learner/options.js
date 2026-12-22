// The learner page's options: defaults.js under the visitor's own choices, applied as data attributes on the page.
(() => {
const { calm, choice, el, glyph, learnerDefaults } = window.gac;
const KEY = "gac-learner";
const FIELDS = [
  { key: "tab", label: "Start on", options: [["marks", "Marks", "medal"], ["code", "Code", "code"], ["commits", "Commits", "commit"]] },
  { key: "marks", label: "Marks show", options: [["one", "One item", "file"], ["all", "Every item", "list"]] },
  { key: "ref", label: "Code opens at", options: [["checked", "Marked version", "medal"], ["default", "Latest", "clock"]] },
  { key: "size", label: "Text size", options: [["s", "Small"], ["m", "Medium"], ["l", "Large"]] },
  { key: "wrap", label: "Long lines", options: [["off", "Scroll"], ["on", "Wrap"]] },
  { key: "numbers", label: "Line numbers", options: [["on", "Show"], ["off", "Hide"]] },
  { key: "motion", label: "Motion", options: [["full", "Full"], ["calm", "Calm"], ["off", "Off"]] },
];

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
let mine = read();

function option(key) {
  const field = FIELDS.find((one) => one.key === key);
  const known = !field || field.options.some(([value]) => value === mine[key]);
  return key in mine && known ? mine[key] : learnerDefaults[key];
}

function keep() {
  try {
    if (Object.keys(mine).length) localStorage.setItem(KEY, JSON.stringify(mine)); else localStorage.removeItem(KEY);
  } catch { /* private mode keeps the choice for this page only */ }
}

function apply() {
  for (const key of ["size", "wrap", "numbers", "motion"]) document.documentElement.dataset[key] = option(key);
}

/* "off" stands still, "calm" only fades; the system's reduced motion always wins. */
const motion = () => (calm.matches ? "off" : option("motion"));

function optionsPanel(box, onChange) {
  const rows = FIELDS.map((field) => {
    const holder = el("div");
    choice(holder, { label: field.label, value: option(field.key), testid: `learner-option-${field.key}`,
      options: field.options.map(([value, label, icon]) => ({ value, label, icon })),
      onPick(value) {
        if (value === learnerDefaults[field.key]) delete mine[field.key]; else mine[field.key] = value;
        keep(); apply(); reset.disabled = !Object.keys(mine).length; onChange(field.key);
      } });
    return el("div", { class: "opt" }, el("span", { text: field.label }), holder);
  });
  const reset = el("button", { type: "button", class: "btn", "data-testid": "learner-options-reset" }, glyph("undo"), "Back to defaults");
  reset.disabled = !Object.keys(mine).length;
  reset.addEventListener("click", () => { mine = {}; keep(); apply(); optionsPanel(box, onChange); onChange("all"); });
  box.replaceChildren(...rows, reset);
}

apply();
Object.assign(window.gac, { option, motion, optionsPanel });
})();
