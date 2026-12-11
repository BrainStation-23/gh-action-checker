// On narrow screens the report is a sheet: it follows the finger 1:1 from its grip, keeps the finger's speed when
// let go, and settles open or closed by where the flick would have come to rest.
(() => {
const { calm, project, rubberband, spring } = window.gac;
const narrow = window.matchMedia("(max-width: 1180px)");

function createSheet({ sheet, grip, scrim, close, onClosed }) {
  let offset = 0;
  let stop = () => {};
  let opener = null;
  let isOpen = false;

  const height = () => sheet.getBoundingClientRect().height || window.innerHeight;

  function paint(value) {
    offset = value;
    sheet.style.transform = `translateY(${value}px)`;
    scrim.style.opacity = String(Math.max(0, 1 - value / height()));
  }

  function settle(target, velocity = 0) {
    stop();
    sheet.classList.add("moving");
    if (calm.matches) { paint(target); done(target); return; }
    stop = spring({ from: offset, to: target, velocity, response: 0.32, damping: velocity > 600 ? 0.86 : 1, onUpdate: paint, onDone: () => done(target) });
  }

  function done(target) {
    sheet.classList.remove("moving");
    if (target !== 0) finishClose();
  }

  function open(trigger) {
    if (!narrow.matches) return;
    opener = trigger || document.activeElement;
    if (!isOpen) paint(offset || height());
    isOpen = true;
    sheet.classList.add("open");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    scrim.classList.add("on");
    document.body.style.overflow = "hidden";
    settle(0);
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
  }

  function hide(velocity = 0) {
    if (!isOpen) return;
    isOpen = false;
    scrim.classList.remove("on");
    settle(height(), velocity);
  }

  function finishClose() {
    sheet.classList.remove("open");
    sheet.removeAttribute("role");
    sheet.removeAttribute("aria-modal");
    document.body.style.overflow = "";
    opener?.focus?.({ preventScroll: true });
    onClosed?.();
  }

  let track = null;
  grip.addEventListener("pointerdown", (event) => {
    if (!isOpen) return;
    stop();
    grip.setPointerCapture(event.pointerId);
    track = { start: event.clientY - offset, points: [{ y: event.clientY, time: event.timeStamp }] };
    sheet.classList.add("moving");
  });
  grip.addEventListener("pointermove", (event) => {
    if (!track) return;
    const raw = event.clientY - track.start;
    paint(raw < 0 ? rubberband(raw, height()) : raw);
    track.points.push({ y: event.clientY, time: event.timeStamp });
    if (track.points.length > 6) track.points.shift();
  });
  const release = () => {
    if (!track) return;
    const first = track.points[0];
    const last = track.points[track.points.length - 1];
    const velocity = last.time > first.time ? ((last.y - first.y) / (last.time - first.time)) * 1000 : 0;
    track = null;
    const landing = offset + project(velocity);
    if (landing > height() * 0.4) hide(velocity);
    else settle(0, velocity);
  };
  grip.addEventListener("pointerup", release);
  grip.addEventListener("pointercancel", release);

  scrim.addEventListener("click", () => hide());
  close.addEventListener("click", () => hide());
  sheet.addEventListener("keydown", (event) => { if (event.key === "Escape" && isOpen) hide(); });
  narrow.addEventListener("change", () => {
    stop();
    isOpen = false;
    sheet.classList.remove("open", "moving");
    sheet.style.transform = "";
    scrim.classList.remove("on");
    scrim.style.opacity = "";
    document.body.style.overflow = "";
  });

  return { open, hide, get narrow() { return narrow.matches; } };
}
Object.assign(window.gac, { createSheet });
})();
