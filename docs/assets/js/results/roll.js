// Figures that move: a number whose digits roll to their next value, and a tick ruler that fills to a share.
(() => {
const { el } = window.gac;
const DIGITS = "0 1 2 3 4 5 6 7 8 9";
// Each digit's width as a share of the zero's, from Schibsted Grotesk: the slot takes the width of the digit it shows.
const WIDTHS = [1, 0.56, 0.94, 0.94, 0.96, 0.95, 0.97, 0.87, 0.95, 0.97];

/* Show `text` in `node`: at once the first time, so a figure is never wrong while the page loads. After that digits keep their place from the right, so 46.1 to 64.1 rolls instead of redrawing. */
function roll(node, text) {
  const chars = [...String(text)];
  const shape = chars.map((char) => (/\d/.test(char) ? "0" : char)).join("");
  const first = node.dataset.shape !== shape;
  node.classList.toggle("live", !first);
  if (first) {
    node.dataset.shape = shape;
    node.classList.add("roll");
    node.replaceChildren(el("span", { class: "sr" }), ...chars.map((char, index) => (/\d/.test(char)
      ? el("i", { "aria-hidden": "true", style: `--to:${char};--w:${WIDTHS[char]};--i:${index}` }, el("span", { text: DIGITS }))
      : el("i", { "aria-hidden": "true", class: "still", text: char }))));
  }
  node.firstChild.textContent = text;
  chars.forEach((char, index) => {
    if (!/\d/.test(char)) return;
    const slot = node.children[index + 1].style;
    slot.setProperty("--to", char);
    slot.setProperty("--w", WIDTHS[char]);
  });
}

const TICKS = 50;
function ruler(share) {
  const box = el("div", { class: "ruler", "aria-hidden": "true" }, ...Array.from({ length: TICKS + 1 }, (_, index) => el("i", { style: `--i:${index}` })), el("b"));
  setRuler(box, share);
  return box;
}
function setRuler(box, share) {
  box.style.setProperty("--v", share.toFixed(4));
  [...box.querySelectorAll("i")].forEach((tick, index) => tick.classList.toggle("on", index / TICKS <= share));
}
Object.assign(window.gac, { DIGIT_WIDTHS: WIDTHS, roll, ruler, setRuler });
})();
