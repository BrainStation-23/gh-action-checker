// Shared by the code, commit, branch and pull request views: placeholders, GitHub's refusals in plain words, dates,
// people and the branch menu.
(() => {
const { avatar, choice, el, github, glyph, kindOf } = window.gac;

function bones(rows = 8) {
  return el("div", { class: "gh-bones", role: "status", "aria-label": "Loading from GitHub" }, ...Array.from({ length: rows }, (_, index) => el("span", { class: "bone", style: `width:${92 - ((index * 17) % 46)}%` })));
}

const REASONS = {
  limit: (error) => ["GitHub's hourly limit is used up", `Your network can ask again at ${new Date(error.resetAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. The marks above still work.`],
  missing: () => ["GitHub did not find this", "The branch or file may have been renamed or removed, or the repo is private now."],
  empty: () => ["This repo has no commits yet", "Code shows up here after the first push."],
  offline: () => ["GitHub did not answer", "Check the connection, then try again."],
};
function trouble(error, repo, retry) {
  const [title, text] = (REASONS[error.kind] || (() => ["Something went wrong while loading", "Try again, or open the repo on GitHub."]))(error);
  const again = el("button", { type: "button", class: "btn", "data-testid": "learner-retry" }, glyph("undo"), "Try again");
  again.addEventListener("click", retry);
  if (!error.kind) console.error(error);
  return el("div", { class: "gh-note", role: "alert" }, glyph("s-missing"), el("div", {}, el("b", { text: title }), el("p", { text })), again, el("a", { class: "btn", href: `https://github.com/${repo}`, rel: "noopener" }, "Open on GitHub", glyph("out")));
}

const UNITS = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function ago(stamp) {
  const seconds = (new Date(stamp) - Date.now()) / 1000;
  const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) || ["minute", 60];
  return el("time", { datetime: stamp, title: new Date(stamp).toLocaleString("en-GB"), text: relative.format(Math.round(seconds / size), unit) });
}
function bytes(size) {
  if (size < 1024) return `${size} B`;
  return size < 1048576 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1048576).toFixed(1)} MB`;
}
const face = (one, size = "sm") => avatar(one.name || one.login || "?", one.login ? `${one.login}/x` : "", size);
const fileGlyph = (path) => { const kind = kindOf(path); return el("span", { class: "file-ico", style: `--hue:${kind.hue}`, "aria-hidden": "true" }, glyph(kind.icon)); };
const dirGlyph = () => el("span", { class: "file-ico dir", "aria-hidden": "true" }, glyph("dir"));

function copyButton(text, label) {
  const button = el("button", { type: "button", class: "mini", "aria-label": label, title: label, "data-testid": "learner-copy" }, glyph("copy"));
  button.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(typeof text === "function" ? text() : text); } catch { return; }
    button.replaceChildren(glyph("s-pass"));
    button.classList.add("done");
    setTimeout(() => { button.replaceChildren(glyph("copy")); button.classList.remove("done"); }, 1400);
  });
  return button;
}

/* The marked version first, then every branch. */
function refMenu(learner, branches, value, onPick, { marked = true } = {}) {
  const box = el("div", { class: "ref" });
  const options = branches.map((branch) => ({ value: branch.name, label: branch.name, icon: "branch" }));
  if (marked) options.unshift({ value: learner.commit, label: `Marked version, ${learner.commit}`, icon: "medal" });
  if (!options.some((one) => one.value === value)) options.push({ value, label: /^[0-9a-f]{40}$/.test(value) ? value.slice(0, 7) : value, icon: "commit" });
  choice(box, { label: "At", options, value, onPick, testid: "learner-ref", menu: "branch" });
  box.hidden = false;
  return box;
}

function allowance() {
  const left = github.left();
  return el("p", { class: "allowance", text: left ? `Read live from GitHub. ${left.rest} of ${left.of} free requests left this hour.` : "Read live from GitHub, kept for a while in this browser." });
}
Object.assign(window.gac, { ago, allowance, bones, bytes, copyButton, dirGlyph, face, fileGlyph, refMenu, trouble });
})();
