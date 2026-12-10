// A spring that starts from the current value and velocity, so any motion can be grabbed and turned around.
// response: seconds to get close to the target; damping: 1 settles without overshoot, below 1 bounces a little.
(() => {
function spring({ from, to, velocity = 0, response = 0.35, damping = 1, onUpdate, onDone }) {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  let value = from;
  let speed = velocity;
  let last = performance.now();
  let frame = 0;

  function step(now) {
    let left = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (left > 0) {
      const slice = Math.min(left, 1 / 240);
      speed += (-stiffness * (value - to) - friction * speed) * slice;
      value += speed * slice;
      left -= slice;
    }
    if (Math.abs(speed) < 2 && Math.abs(value - to) < 0.5) {
      onUpdate(to, 0);
      onDone?.();
      return;
    }
    onUpdate(value, speed);
    frame = requestAnimationFrame(step);
  }

  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/* Where a flick would come to rest, the way a scroll view decelerates. */
function project(velocity, rate = 0.998) {
  return ((velocity / 1000) * rate) / (1 - rate);
}

/* Past an edge, the sheet follows less and less instead of stopping hard. */
function rubberband(overshoot, size, constant = 0.55) {
  return (overshoot * size * constant) / (size + constant * Math.abs(overshoot));
}
Object.assign(window.gac, { spring, project, rubberband });
})();
