// The report's learner cards: each body is fetched from learners/<id>.json the first time it opens, with a
// shimmer meanwhile. Hovering or focusing a name starts the fetch early, so opening is usually instant.
const cardLoads = new Map();

function loadLearner(id) {
  if (!cardLoads.has(id)) {
    const loading = location.protocol === "file:"
      ? Promise.reject(fromDisk())
      : getJson(`learners/${id}.json`, `learners/${id}.json`).then((one) => checkShape(one, id));
    loading.catch(() => cardLoads.delete(id));
    cardLoads.set(id, loading);
  }
  return cardLoads.get(id);
}

async function fillCard(card) {
  const body = card.querySelector("[data-lazy]");
  if (!body || body.dataset.state === "done" || body.dataset.state === "loading") return;
  const id = body.dataset.lazy;
  body.dataset.state = "loading";
  body.setAttribute("aria-busy", "true");
  try {
    if (!SAFE_ID.test(id)) throw new PageProblem({ title: "Not a learner id", message: `"${id}" is not a learner id.`, kind: "address" });
    body.replaceChildren(...cardBodyView(await loadLearner(id)).filter(Boolean));
    body.dataset.state = "done";
  } catch (error) {
    if (!(error instanceof PageProblem)) console.error(error);
    const problem = error instanceof PageProblem ? error : unexpected("card");
    const retry = h("button", { type: "button", class: "retry" }, line("clock"), "Try again");
    retry.addEventListener("click", () => fillCard(card));
    body.replaceChildren(inlineProblemView(problem), retry);
    body.dataset.state = "failed";
  } finally {
    body.removeAttribute("aria-busy");
  }
}

for (const card of document.querySelectorAll("details.learner")) {
  const id = card.querySelector("[data-lazy]")?.dataset.lazy;
  card.addEventListener("toggle", () => { if (card.open) fillCard(card); });
  const early = () => { if (id && SAFE_ID.test(id)) loadLearner(id).catch(() => {}); };
  card.querySelector("summary")?.addEventListener("pointerenter", early, { once: true, passive: true });
  card.querySelector("summary")?.addEventListener("focus", early, { once: true });
  if (card.open) fillCard(card);
}

// The stacks chart: drawn from learners/index.json when it comes near the screen, over a shimmer.
async function stackChart() {
  const holder = document.querySelector("[data-stack-chart]");
  if (!holder) return;
  try {
    const learners = await learnerList();
    if (!learners.length && location.protocol === "file:") throw fromDisk();
    if (!learners.length) throw new PageProblem({ title: "No learner list", message: "learners/index.json is missing or empty.", hint: WRITE, icon: "info" });
    const count = new Map();
    for (const one of learners) for (const part of one.stacks || []) count.set(part.stack, (count.get(part.stack) || 0) + 1);
    const rows = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const most = Math.max(1, ...rows.map(([, value]) => value));
    holder.replaceChildren(h("ul", { class: "bars stacks" }, rows.map(([stack, value]) => h("li", { "data-tip": `${value} of ${learners.length} learner(s) use ${ICONS.stacks[stack]?.title || stack}` },
      h("span", { class: "bar-label" }, stackLogo(stack), ICONS.stacks[stack]?.title || stack),
      h("span", { class: "bar-track" }, h("i", { class: "bar brand", style: `--v:${((value / most) * 100).toFixed(1)}%;--brand:#${HEX.test(ICONS.stacks[stack]?.hex || "") ? ICONS.stacks[stack].hex : "888888"}` })),
      h("span", { class: "bar-value num" }, h("b", {}, value), ` of ${learners.length}`)))));
  } catch (error) {
    if (!(error instanceof PageProblem)) console.error(error);
    holder.replaceChildren(inlineProblemView(error instanceof PageProblem ? error : unexpected("stacks chart")));
  } finally {
    holder.setAttribute("aria-busy", "false");
  }
}

const chartHolder = document.querySelector("[data-stack-chart]");
if (chartHolder && "IntersectionObserver" in window) {
  const watch = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watch.disconnect();
    stackChart();
  }, { rootMargin: "400px 0px" });
  watch.observe(chartHolder);
} else {
  stackChart();
}
