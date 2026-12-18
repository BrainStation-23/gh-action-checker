// Short names of tools and ideas (Trivy, CodeQL, AI-DLC…) get a card that says what they are, on hover, focus or tap.
// The words live in config/site/glossary.json (bundled into docs/data/site.js). Only text inside [data-glossary] is read, one card per term in each block,
// and content drawn later by a page's own script is read when it appears.
(() => {
  "use strict";
  const SKIP = "a, button, input, select, textarea, option, code, kbd, svg, script, style, th, label, h1, h2, h3, h4, h5, h6, b, strong, summary, .term, .pop, .bone, .chip, .pill, [data-no-gloss]";
  const BLOCK = "p, li, th, td, dd, dt, h1, h2, h3, caption, small, .name, div";
  const scopes = [...document.querySelectorAll("[data-glossary]")];
  if (!scopes.length) return;

  const entries = new Map();
  let pattern = null;
  const card = Object.assign(document.createElement("div"), { className: "pop", id: "gloss", role: "tooltip" });
  card.hidden = true;
  document.body.append(card);

  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function textNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (!node.nodeValue.trim() || node.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    return found;
  }

  function fresh(block, entry, taken) {
    if (taken.has(entry.term) || block.querySelector(`.term[data-entry="${CSS.escape(entry.term)}"]`)) return false;
    taken.add(entry.term);
    return true;
  }

  function mark(node) {
    const text = node.nodeValue;
    pattern.lastIndex = 0;
    if (!pattern.test(text)) return;
    pattern.lastIndex = 0;
    const block = node.parentElement.closest(BLOCK) || node.parentElement;
    const parts = document.createDocumentFragment();
    let at = 0;
    let changed = false;
    const taken = new Set();
    for (const match of text.matchAll(pattern)) {
      const entry = entries.get(match[1]);
      if (!entry || !fresh(block, entry, taken)) continue;
      parts.append(text.slice(at, match.index));
      const term = Object.assign(document.createElement("span"), { className: "term", tabIndex: 0, textContent: match[1] });
      term.dataset.term = match[1];
      term.dataset.entry = entry.term;
      parts.append(term);
      at = match.index + match[1].length;
      changed = true;
    }
    if (!changed) return;
    parts.append(text.slice(at));
    node.replaceWith(parts);
  }

  function read(root) {
    if (pattern) textNodes(root).forEach(mark);
  }

  /* The card sits above the term, or below it near the top of the window. */
  function show(term) {
    const entry = entries.get(term.dataset.term);
    if (!entry) return;
    const head = Object.assign(document.createElement("b"), { textContent: entry.term });
    const kind = Object.assign(document.createElement("small"), { textContent: entry.kind || "" });
    const what = Object.assign(document.createElement("p"), { textContent: entry.what });
    card.replaceChildren(head, kind, what);
    const box = term.getBoundingClientRect();
    const below = box.top < 150;
    card.hidden = false;
    card.classList.toggle("below", below);
    card.style.left = `${Math.min(innerWidth - 162, Math.max(162, box.left + box.width / 2))}px`;
    card.style.top = `${below ? box.bottom : box.top}px`;
    document.querySelector(".term[aria-describedby]")?.removeAttribute("aria-describedby");
    term.setAttribute("aria-describedby", "gloss");
    requestAnimationFrame(() => card.classList.add("on"));
  }

  function hide() {
    card.classList.remove("on");
    document.querySelector(".term[aria-describedby]")?.removeAttribute("aria-describedby");
  }

  document.addEventListener("pointerover", (event) => {
    const term = event.target.closest?.(".term");
    if (term) show(term); else if (card.classList.contains("on")) hide();
  });
  document.addEventListener("focusin", (event) => { if (event.target.classList?.contains("term")) show(event.target); });
  document.addEventListener("focusout", (event) => { if (event.target.classList?.contains("term")) hide(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); });
  window.addEventListener("scroll", hide, { passive: true });

  /* Mutation records arrive batched after each render; the marks made here are dropped from the next batch. */
  const watcher = new MutationObserver((records) => {
    const roots = new Set();
    for (const record of records) for (const node of record.addedNodes) roots.add(node.nodeType === 3 ? node.parentElement : node);
    for (const node of roots) if (node?.nodeType === 1 && node.isConnected) read(node);
    watcher.takeRecords();
  });

  const data = window.GAC?.glossary || {};
  for (const entry of data.terms || []) for (const name of [entry.term, ...(entry.aliases || [])]) entries.set(name, entry);
  if (entries.size) {
    const names = [...entries.keys()].sort((one, two) => two.length - one.length).map(escape);
    pattern = new RegExp(`(?<![\\w-])(${names.join("|")})(?![\\w-])`, "g");
    for (const scope of scopes) {
      read(scope);
      watcher.observe(scope, { childList: true, subtree: true });
    }
  }
})();
