// Shared by every page: the theme switch, the top bar's scroll edge, the gliding thumb of every chip control and the
// local-file hint. A classic script wrapped in a function, so it also runs from disk and keeps its names to itself.
(() => {
  "use strict";
  const root = document.documentElement;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function apply(theme) {
    root.dataset.theme = theme;
    for (const button of document.querySelectorAll("[data-theme-toggle]")) {
      button.setAttribute("aria-pressed", String(theme === "dark"));
      button.setAttribute("aria-label", theme === "dark" ? "Use the light theme" : "Use the dark theme");
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue("--ground").trim();
    root.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
  }

  /* The new theme opens as a circle from the switch, so the change has a source. */
  function toggle(event) {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("gac-theme", next); } catch { /* private mode keeps it for this page only */ }
    if (!document.startViewTransition || calm.matches) { apply(next); return; }
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => apply(next)).ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => {});
  }

  for (const button of document.querySelectorAll("[data-theme-toggle]")) button.addEventListener("click", toggle);
  apply(root.dataset.theme || "light");

  /* A chip control's thumb glides to the chosen chip; the first placement and a resize jump straight there. */
  function glide(seg, instant = false) {
    const chosen = seg.querySelector('[aria-pressed="true"], [aria-current]');
    let thumb = seg.querySelector(":scope > .thumb");
    if (!thumb) {
      thumb = document.createElement("span");
      thumb.className = "thumb";
      thumb.setAttribute("aria-hidden", "true");
      seg.prepend(thumb);
      instant = true;
    }
    thumb.style.opacity = chosen ? "1" : "0";
    if (!chosen) return;
    if (instant) seg.classList.add("still");
    thumb.style.width = `${chosen.offsetWidth}px`;
    thumb.style.height = `${chosen.offsetHeight}px`;
    const place = `${chosen.offsetLeft}px ${chosen.offsetTop - 2}px`;
    const moved = thumb.style.translate !== place;
    thumb.style.translate = place;
    if (moved && !instant && !calm.matches) thumb.animate({ scale: ["1 1", "1.1 0.9", "1 1"] }, { duration: 420, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.remove("still")));
  }
  const sized = new ResizeObserver((entries) => { for (const entry of entries) glide(entry.target, true); });
  function watch(seg) {
    if (seg.dataset.glide) return;
    seg.dataset.glide = "1";
    sized.observe(seg);
  }
  document.querySelectorAll(".seg").forEach((seg) => { watch(seg); glide(seg, true); });
  document.addEventListener("click", (event) => {
    const seg = event.target.closest?.(".seg");
    if (seg) requestAnimationFrame(() => glide(seg));
  });
  /* A page title from the data: its last two words take the accent voice (base.css). */
  function title(node, text) {
    const words = text.trim().split(/\s+/);
    const tail = Object.assign(document.createElement("i"), { className: "voice", textContent: words.slice(-2).join(" ") });
    node.replaceChildren(words.slice(0, -2).join(" "), words.length > 2 ? " " : "", tail);
  }

  window.site = { title, glide: (seg, instant = false) => { watch(seg); glide(seg, instant); } };

  /* The light on a glass bar follows the pointer (tiles.css draws it); one write a frame, only for the bar under it. */
  if (matchMedia("(hover: hover)").matches && !calm.matches) {
    for (const glass of document.querySelectorAll(".bar-in, .dock, .pickbar")) {
      let spot = null;
      glass.addEventListener("pointermove", (event) => {
        if (!spot) requestAnimationFrame(() => {
          const box = glass.getBoundingClientRect();
          glass.style.setProperty("--lx", `${Math.round(spot.x - box.left)}px`);
          glass.style.setProperty("--ly", `${Math.round(spot.y - box.top)}px`);
          spot = null;
        });
        spot = { x: event.clientX, y: event.clientY };
      }, { passive: true });
      glass.addEventListener("pointerleave", () => { glass.style.removeProperty("--lx"); glass.style.removeProperty("--ly"); });
    }
  }

  const bar = document.querySelector(".bar");
  if (bar) {
    const edge = () => bar.classList.toggle("scrolled", window.scrollY > 4);
    window.addEventListener("scroll", edge, { passive: true });
    edge();
  }

  /* No hover effects while the page scrolls: the pointer passing over cards would repaint them every frame. */
  let still = 0;
  window.addEventListener("scroll", () => {
    if (!still) root.classList.add("scrolling");
    clearTimeout(still);
    still = setTimeout(() => { root.classList.remove("scrolling"); still = 0; }, 140);
  }, { passive: true });

  /* "/" moves to the page's search field, as on most sites that have one. */
  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    const field = document.querySelector("[data-find]");
    if (!field) return;
    event.preventDefault();
    field.focus();
  });

})();
