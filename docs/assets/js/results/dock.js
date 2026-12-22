// The section dock marks the section the reader has reached; the thumb is the shared chip control's (site.js).
(() => {
  "use strict";
  const dock = document.getElementById("jump");
  const links = new Map([...dock.querySelectorAll("a")].map((link) => [document.querySelector(link.hash), link]));
  const [first] = links.values();

  // The thumb moves once the page rests, so scrolling past sections costs nothing.
  let resting = 0;
  function markSoon(link) {
    clearTimeout(resting);
    const scrolling = document.documentElement.classList.contains("scrolling");
    resting = setTimeout(scrolling ? markSoon : mark, scrolling ? 160 : 0, link);
  }

  function mark(link) {
    if (link.hasAttribute("aria-current")) return;
    dock.querySelector("[aria-current]")?.removeAttribute("aria-current");
    link.setAttribute("aria-current", "location");
    window.site.glide(dock);
  }

  // Everything above the middle of the screen counts as reached; the last one reached is where the reader is.
  const reached = new Set();
  const middle = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) reached[isIntersecting ? "add" : "delete"](target);
    markSoon([...links].filter(([section]) => reached.has(section)).at(-1)?.[1] ?? first);
  }, { rootMargin: "99999px 0px -50% 0px" });
  for (const section of links.keys()) middle.observe(section);
  mark(first);
})();
