// The learner page: the chosen learner's JSON (or the one inside a static page), drawn over the shimmer.
const main = document.getElementById("page");

function draw(nodes, busy = false) {
  main.replaceChildren(...nodes.flat().filter(Boolean));
  main.toggleAttribute("aria-busy", busy);
}

const RETRY_SECONDS = 15;
let retryTimer = 0;

// Draws the outage card, then the learner list under it once that list arrives. A server that is away is checked
// again by itself on a draining ring; "Check again" runs the same load at once, without reloading the page.
async function showProblem(error) {
  const problem = error instanceof PageProblem ? error : unexpected("learner page");
  if (!(error instanceof PageProblem)) console.error(error);
  document.title = problem.title;
  const wire = () => {
    main.querySelector("[data-action=retry]")?.addEventListener("click", run);
    if (problem.kind === "offline") countdown();
  };
  draw(problemView(problem, []));
  wire();
  const learners = await learnerList();
  if (!learners.length || !main.querySelector(".outage")) return;
  clearInterval(retryTimer);
  draw(problemView(problem, learners));
  wire();
}

function countdown() {
  clearInterval(retryTimer);
  const label = main.querySelector("[data-next]");
  const ring = main.querySelector(".ring");
  if (!label || !ring) return;
  let left = RETRY_SECONDS;
  ring.style.setProperty("--wait", `${RETRY_SECONDS}s`);
  label.textContent = `Checking again in ${left} s`;
  retryTimer = setInterval(() => {
    left -= 1;
    if (left > 0) { label.textContent = `Checking again in ${left} s`; return; }
    clearInterval(retryTimer);
    run();
  }, 1000);
}

// The checks are the long tail of the page: drawn when they come near the screen, not on first paint.
function lazyChecks(checks) {
  const holder = main.querySelector("[data-lazy-checks]");
  if (!holder) return;
  const fill = () => {
    try {
      holder.replaceChildren(...checks.map(checkView));
    } catch (error) {
      console.error(error);
      holder.replaceChildren(inlineProblemView(unexpected("list of checks")));
    }
  };
  if (!("IntersectionObserver" in window)) { fill(); return; }
  const watch = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watch.disconnect();
    fill();
  }, { rootMargin: "600px 0px" });
  watch.observe(holder);
}

async function start() {
  if (CONFIG.learner) return checkShape(CONFIG.learner, "");
  const id = chosenId();
  if (location.protocol === "file:") throw fromDisk();
  return checkShape(await getJson(`learners/${id}.json`, `learners/${id}.json`), id);
}

function run() {
  clearInterval(retryTimer);
  main.setAttribute("aria-busy", "true");
  main.querySelector(".outage")?.classList.add("checking");
  return start()
    .then((one) => {
      document.title = one.title || one.name;
      draw(learnerView(one));
      lazyChecks(one.checks);
    })
    .catch(showProblem);
}

run();
