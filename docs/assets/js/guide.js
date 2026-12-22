// Candidate guide: every word comes from window.GAC.guide (config/guide.yml, each module's guide.yml) and the
// module's scoring rules, so a new module needs data only.
(() => {
const { el, glyph, choice, calm } = window.gac;
const guide = window.GAC?.guide || {};
const modules = guide.modules || [];
const SVG_NS = "http://www.w3.org/2000/svg";
const ORDER = ["must", "should", "good"];
let current = modules.find((module) => module.key === location.hash.slice(1)) || modules.find((module) => module.active) || modules[0];

function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

/* A rule or a story line: plain text, or { text, example }. */
function asRule(rule) {
  return typeof rule === "string" ? { text: rule } : rule || {};
}

function rulesOf(key) {
  return [...(guide.rules?.[key] || []), ...(current?.rules?.[key] || [])].map(asRule).filter((rule) => rule.text);
}

/* Up to two lines of at most `width` characters, broken at spaces. */
function body(rule) {
  return el("span", { class: "rule" }, el("span", { text: rule.text }), rule.example ? el("small", { class: "eg", text: rule.example }) : null);
}

function lines(text, width = 26) {
  const found = [""];
  for (const word of String(text).split(" ")) {
    const last = found.length - 1;
    if (!found[last] || (found[last] + " " + word).length <= width) found[last] = found[last] ? `${found[last]} ${word}` : word;
    else found.push(word);
  }
  return found;
}

/* The path as a steps diagram: one segmented rail, a medallion per step, one focal step in the accent. */
function stepsFigure(steps) {
  const count = steps.length;
  const stage = Math.min(224, 4 * Math.floor(1120 / (4 * count)));
  const start = (1280 - count * stage) / 2;
  const chart = svg("svg", { viewBox: "0 0 1280 330", role: "img", "aria-labelledby": "steps-title steps-desc", class: "steps-svg" },
    svg("title", { id: "steps-title" }, "The path of one submission"),
    svg("desc", { id: "steps-desc" }, steps.map((step, index) => `${index + 1}. ${step.title}: ${step.text}`).join(" ")));
  steps.forEach((step, index) => {
    const left = start + index * stage;
    const middle = left + stage / 2;
    const group = svg("g", { class: `step${step.focal ? " focal" : ""}`, style: `--i:${index}` });
    group.append(
      svg("text", { x: middle, y: 44, class: "num", "text-anchor": "middle" }, String(index + 1).padStart(2, "0")),
      svg("line", { x1: middle, x2: middle, y1: 60, y2: 92, class: "tick" }),
      svg("rect", { x: left, y: 100, width: stage, height: 48, class: `rail${index % 2 ? " alt" : ""}` }),
      svg("circle", { cx: middle, cy: 124, r: 34, class: "medal" }),
      svg("use", { href: `#i-${step.icon || "s-pass"}`, x: middle - 13, y: 111, width: 26, height: 26, class: "glyph" }),
      svg("text", { x: middle, y: 214, class: "title", "text-anchor": "middle" }, step.title));
    lines(step.text, 20).slice(0, 3).forEach((line, row) => group.append(svg("text", { x: middle, y: 242 + row * 22, class: "text", "text-anchor": "middle" }, line)));
    chart.append(group);
  });
  const list = el("ol", { class: "steps-list" }, ...steps.map((step, index) => el("li", { class: step.focal ? "focal" : "" },
    el("span", { class: "medal" }, glyph(step.icon || "s-pass")),
    el("div", {}, el("b", { text: `${String(index + 1).padStart(2, "0")} · ${step.title}` }), el("span", { text: step.text })))));
  return [el("div", { class: "steps-scroll" }, chart), list];
}

function storySlide(story, index) {
  const brief = story.brief ? `read.html?doc=${story.brief}&from=guide` : null;
  const done = (story.needs || story.done || []).map((item) => ({ text: asRule(item).text }));
  const decide = (story.decide || []).map(asRule);
  return el("section", { class: "slide story", id: `story-${index + 1}`, "data-title": story.title, "aria-labelledby": `story-${index + 1}-title` },
    el("div", { class: "story-text" },
      el("h2", { id: `story-${index + 1}-title`, text: story.title }),
      story.who ? el("p", { class: "who" }, glyph("people"), el("span", { text: story.who })) : null,
      story.problem ? el("p", { class: "problem", text: story.problem }) : null,
      el("div", { class: "story-links" },
        brief ? el("a", { class: "btn", href: brief, "data-testid": `guide-brief-${index + 1}` }, glyph("file"), el("span", { text: "Read the detailed spec" })) : null,
        story.needs ? el("a", { class: "btn", href: `paper.html#${current.key}`, "data-testid": `guide-paper-${index + 1}` }, glyph("paper"), el("span", { text: "Open the question paper" })) : null)),
    el("div", { class: "story-side" },
      done.length ? el("div", { class: "pane done" }, el("h3", { text: "Done when" }),
        el("ul", {}, ...done.map((rule) => el("li", {}, glyph("s-pass"), body(rule))))) : null,
      decide.length ? el("div", { class: "decide" }, el("h3", {}, glyph("fork"), el("span", { text: "Your call" })),
        el("ul", {}, ...decide.map((rule) => el("li", {}, body(rule))))) : null));
}

function renderStories() {
  const stories = current?.stories || [];
  document.getElementById("stories").replaceChildren(...stories.map((story, index) => storySlide(story, index)));
  document.getElementById("story-picks").replaceChildren(...stories.map((story, index) => el("a", { class: "pick", href: `#story-${index + 1}`, "data-testid": `guide-story-${index + 1}` },
    el("b", { text: story.title }), story.who ? el("span", { text: story.who }) : null, glyph("next"))));
}

function renderMarks() {
  const rules = current?.scoring || {};
  const categories = rules.categories || {};
  const items = rules.items || [];
  const keys = [...ORDER.filter((key) => categories[key]), ...Object.keys(categories).filter((key) => !ORDER.includes(key))];
  const needed = items.filter((item) => categories[item.category]?.required).map((item) => item.title);
  const named = needed.length > 1 ? `${needed.slice(0, -1).join(", ")} and ${needed[needed.length - 1]}` : needed[0] || "every required item";
  document.getElementById("pass-rule").textContent = `You pass when ${named} all pass in full. Nothing else can fail you: the other items only add marks, and the total is always 100, and an item that does not apply to your project earns 0.`;
  document.getElementById("stack").replaceChildren(...keys.map((key) => {
    const category = categories[key];
    const mine = items.filter((item) => item.category === key);
    const total = mine.reduce((sum, item) => sum + Number(item.marks || 0), 0);
    return el("div", { class: `layer tone-${category.tone || "grey"}` },
      el("div", { class: "layer-head" }, el("b", { text: category.title || key }), el("span", { text: category.note || "" })),
      mine.length
        ? el("div", { class: "layer-bar" }, ...mine.map((item) => el("span", { class: "part", style: `flex-grow:${Number(item.marks || 1)}`, title: `${item.title}: ${item.marks} marks` },
          el("b", { text: item.short || item.title }), el("small", { text: String(item.marks) }))))
        : el("p", { class: "empty-layer", text: "No item in this module yet." }),
      el("span", { class: "layer-total", text: total ? `${total} marks` : "-" }));
  }));
  document.getElementById("band-line").replaceChildren(el("span", { class: "band-label", text: "Bands, by percent of the total 100" }),
    ...(rules.bands || []).map((band) => el("span", { class: `band tone-${band.tone || "grey"}`, text: `${band.title} ${band.min}%+` })));
}

function tagged(list, tag, tone) {
  return list.map((rule) => el("li", {}, el("span", { class: `band tone-${tone}`, text: tag }), body(rule)));
}

function renderRules() {
  document.getElementById("do-list").replaceChildren(...tagged(rulesOf("must"), "Must", "red"), ...tagged(rulesOf("should"), "Should", "amber"));
  document.getElementById("dont-list").replaceChildren(...tagged(rulesOf("must_not"), "Must not", "red"), ...tagged(rulesOf("should_not"), "Should not", "amber"));
  document.getElementById("good-list").replaceChildren(...rulesOf("good").map((rule) => el("li", {}, body(rule))));
  document.getElementById("calls").replaceChildren(...rulesOf("yours").map((rule) => el("li", {}, glyph("fork"), body(rule))));
  document.getElementById("links").replaceChildren(el("h3", { text: "Read next" }),
    ...(guide.links || []).map((link) => el("a", { href: link.href?.startsWith("read.html") ? `${link.href}&from=guide` : link.href }, glyph(link.icon || "file"), el("span", { text: link.title }), glyph("next", "i go"))));
}

function renderModule() {
  document.getElementById("module-name").replaceChildren(glyph("layers"), el("b", { text: current?.title || "" }), current?.week ? el("small", { text: ` · ${current.week}` }) : "");
  document.getElementById("module-name").hidden = modules.length > 1;
  renderStories();
  renderMarks();
  renderRules();
  buildDots();
}

/* The dot rail: one dot per slide, the one in view is marked; the arrow keys and Page keys step through them. */
let slides = [];
const seen = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("seen");
    const index = slides.indexOf(entry.target);
    document.querySelectorAll("#dots a").forEach((dot, at) => dot.toggleAttribute("aria-current", at === index));
  }
}, { threshold: 0.45 });

function buildDots() {
  seen.disconnect();
  slides = [...document.querySelectorAll(".slide")];
  document.getElementById("dots").replaceChildren(...slides.map((slide) => el("a", { href: `#${slide.id}`, "aria-label": slide.dataset.title },
    el("span", { class: "tip", text: slide.dataset.title }))));
  slides.forEach((slide) => seen.observe(slide));
}

function step(by) {
  const top = window.scrollY + 120;
  const index = slides.findIndex((slide) => slide.offsetTop + slide.offsetHeight > top);
  const next = slides[Math.min(slides.length - 1, Math.max(0, (index < 0 ? 0 : index) + by))];
  next?.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.("input, select, textarea, [contenteditable]")) return;
  const forward = ["ArrowRight", "ArrowDown", "PageDown", "j"].includes(event.key);
  const back = ["ArrowLeft", "ArrowUp", "PageUp", "k"].includes(event.key);
  if (!forward && !back) return;
  event.preventDefault();
  step(forward ? 1 : -1);
});

function start() {
  if (!current) {
    document.getElementById("cover-lede").textContent = "No module has a guide yet.";
    return;
  }
  if (guide.title) window.site.title(document.getElementById("cover-title"), guide.title);
  document.getElementById("cover-lede").textContent = guide.lede || "";
  const path = guide.path || [];
  const focal = path.find((item) => item.focal);
  document.querySelector("#path .sub").textContent = `The same ${path.length} steps for every story and every stack.${focal ? ` Get "${focal.title}" right before anything else.` : ""}`;
  document.getElementById("steps").replaceChildren(...stepsFigure(path));
  choice(document.getElementById("modules"), {
    label: "Module",
    options: modules.map((module) => ({ value: module.key, label: module.title, icon: "layers" })),
    value: current.key,
    testid: "guide-module",
    onPick: (key) => { current = modules.find((module) => module.key === key) || current; history.replaceState(null, "", `#${key}`); renderModule(); },
  });
  renderModule();
}

start();
})();
