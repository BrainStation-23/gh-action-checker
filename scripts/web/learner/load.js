// Fetching and checking learner JSON, shared by the learner page and the report's cards.
// Every failure becomes a PageProblem: a title, a plain message, the fix command where there is one, a tone, and the
// steps on the way to the data (page, address, server, file, version), each ok, failed or not reached.
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,120}$/;
const FETCH_TIMEOUT_MS = 10000;
const REQUIRED = ["id", "name", "rank", "count", "percent", "earned", "total", "calc", "fix", "checks", "needs", "good"];
const SERVE = "python3 -m http.server 8765 --bind 127.0.0.1";
const WRITE = "python3 scripts/summary.py";

// kind: "pick" (nothing wrong, choose someone), "offline" (worth checking again by itself), "data", "address" or "page".
class PageProblem extends Error {
  constructor({ title, message, hint = "", icon = "alert", kind = "data", steps = [] }) {
    super(message);
    this.title = title;
    this.hint = hint;
    this.icon = icon;
    this.kind = kind;
    this.steps = steps;
  }
}

// One step on the way to the data: [label, state, note], state "ok" | "bad" | "skip".
const step = (label, state, note) => [label, state, note];
const PAGE_OK = step("This page", "ok", "loaded");

function unexpected(where) {
  return new PageProblem({
    title: "Something went wrong", message: `The ${where} could not be drawn. The browser console has the details.`,
    hint: WRITE, kind: "page", steps: [step("This page", "bad", "drawing failed")],
  });
}

async function getJson(path, label) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), FETCH_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(path, { cache: "no-cache", signal: stop.signal });
  } catch (error) {
    const slow = error?.name === "AbortError";
    throw new PageProblem({
      title: slow ? "The server is too slow" : "The server is not answering",
      message: slow ? `${label} did not arrive within ${FETCH_TIMEOUT_MS / 1000} seconds.` : `${label} could not be fetched: the local server may have stopped.`,
      hint: SERVE, icon: slow ? "clock" : "server", kind: "offline",
      steps: [PAGE_OK, step("Local server", "bad", slow ? "too slow" : "not answering"), step(label, "skip", "not reached")],
    });
  } finally {
    clearTimeout(timer);
  }
  const served = step("Local server", "ok", `answered ${response.status}`);
  if (response.status === 404) {
    throw new PageProblem({
      title: "No data for this learner", icon: "info", hint: WRITE,
      message: `${label} does not exist yet. Learner data files are written by the report script and are not kept in git.`,
      steps: [PAGE_OK, served, step(label, "bad", "not found")],
    });
  }
  if (!response.ok) {
    throw new PageProblem({
      title: "The server refused", message: `${label} answered ${response.status} ${response.statusText}.`, kind: "offline", icon: "server",
      steps: [PAGE_OK, step("Local server", "bad", `answered ${response.status}`), step(label, "skip", "not reached")],
    });
  }
  try {
    return await response.json();
  } catch {
    throw new PageProblem({
      title: "Broken data file", message: `${label} is not valid JSON: it was cut short or edited by hand.`, hint: WRITE,
      steps: [PAGE_OK, served, step(label, "bad", "not valid JSON")],
    });
  }
}

function checkShape(one, id) {
  const file = id ? `learners/${id}.json` : "The learner's data";
  const read = [PAGE_OK, step("Local server", "ok", "answered"), step(file, "ok", "read")];
  if (!one || typeof one !== "object") {
    throw new PageProblem({ title: "Broken data file", message: "The learner's data is empty.", hint: WRITE, steps: [...read.slice(0, 2), step(file, "bad", "empty")] });
  }
  const missing = REQUIRED.filter((key) => !(key in one));
  if (missing.length) {
    throw new PageProblem({
      title: "Data from an older version", message: `The learner's data misses: ${missing.join(", ")}. Write it again with the current scripts.`,
      hint: WRITE, icon: "layers", steps: [...read, step("Data version", "bad", `${missing.length} field(s) missing`)],
    });
  }
  if (id && one.id !== id) {
    throw new PageProblem({ title: "Wrong data file", message: `Asked for ${id} but the file holds ${one.id}.`, hint: WRITE, steps: [...read, step("Learner", "bad", "another learner")] });
  }
  return one;
}

function chosenId() {
  const raw = new URLSearchParams(location.search).get("id");
  if (raw === null || raw === "") {
    throw new PageProblem({
      title: "Choose a learner", message: "No learner is named in the address. Pick one below or open a name from the report.",
      icon: "users", kind: "pick", steps: [PAGE_OK, step("Learner in the address", "skip", "none chosen")],
    });
  }
  if (!SAFE_ID.test(raw)) {
    throw new PageProblem({
      title: "Not a learner id", message: `"${raw}" is not a learner id: ids use only small letters, digits and dashes, like hr--learner-1.`,
      icon: "alert", kind: "address", steps: [PAGE_OK, step("Learner in the address", "bad", "not an id")],
    });
  }
  return raw;
}

function fromDisk() {
  return new PageProblem({
    title: "Opened from disk", icon: "info", hint: SERVE,
    message: "A page opened from disk cannot read learner data. Serve the folder, or write a page per learner with its data inside (summary.py --static).",
    steps: [PAGE_OK, step("Local server", "skip", "not used (file://)")],
  });
}

async function learnerList() {
  if (CONFIG.index) return CONFIG.index;
  if (MODE.static || location.protocol === "file:") return [];
  try {
    const list = await getJson("learners/index.json", "learners/index.json");
    return Array.isArray(list) ? list.filter((one) => one && SAFE_ID.test(String(one.id))) : [];
  } catch {
    return [];
  }
}
