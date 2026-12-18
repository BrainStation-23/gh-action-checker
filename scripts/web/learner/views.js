// One function per block of the learner's page; each takes the part of the JSON it shows.
const learnerHref = (id) => (MODE.static ? `${id}.html` : `learner.html?id=${encodeURIComponent(id)}`);
const backLink = () => h("a", { class: "repo", href: MODE.report }, line("back"), h("span", {}, "Back to the report"));

function navView(one) {
  const links = [];
  if (one.before) links.push(h("a", { class: "repo", href: learnerHref(one.before.id) }, line("back"), h("span", {}, one.before.name)));
  if (one.after) links.push(h("a", { class: "repo", href: learnerHref(one.after.id) }, h("span", {}, one.after.name), line("next")));
  return [h("div", { class: "top" }, backLink(), h("nav", {}, links)), h("p", { class: "sub" }, `Rank ${one.rank} of ${one.count}`)];
}

function repoView(one) {
  if (!one.repo) return "-";
  const set = h("span", { class: "repo-set" },
    h("a", { class: "repo", href: one.repo_url, target: "_blank", rel: "noopener noreferrer", "data-tip": "Open the repo at the checked commit in a new tab" },
      line("repo"), h("span", {}, one.repo), line("external")));
  if (one.branch) {
    set.append(h("a", { class: "pill", href: `https://github.com/${one.repo}/tree/${encodeURI(one.branch)}`, target: "_blank", rel: "noopener noreferrer",
      "data-tip": "The branch the checker read; opens its latest state" }, line("branch"), one.branch));
  }
  if (one.commit) set.append(h("span", { class: "pill", "data-tip": "The commit the checker read" }, line("commit"), one.commit));
  return set;
}

function needsView(names, icons) {
  if (!names.length) return h("span", { class: "detail" }, "-");
  return h("div", { class: "needs" }, names.map((name, place) => h("span", { class: "chip item" }, itemTile(icons?.[place]), name)));
}

function sourceView(one) {
  const when = one.checked_on ? ` of ${one.checked_on}` : "";
  if (!one.run) return h("small", { class: "source" }, line("repo"), `GitHub check report${when}`);
  return h("a", { class: "source", href: one.run, target: "_blank", rel: "noopener" }, line("repo"), `GitHub check report${when}`);
}

function statsView(one) {
  const result = one.passed
    ? h("div", { class: "card stat result" }, chip("pass", "Passed"), h("span", {}, "every must-pass item passed"))
    : h("div", { class: "card stat result" }, chip("fail", "Not passed yet"), h("span", {}, "Must-pass items still open:"), needsView(one.needs, one.need_icons));
  return h("div", { class: "stats" },
    h("div", { class: "card stat lead" }, line("percent"), h("b", {}, `${one.percent}%`), h("span", {}, "score")),
    h("div", { class: "card stat" }, line("sum"), h("b", {}, `${one.earned} / ${one.total}`), h("span", {}, "marks"), sourceView(one)),
    h("div", { class: "card stat" }, line("star"), h("b", { class: "small" }, one.band || "-"), h("span", {}, "band")),
    result);
}

function calcView(table) {
  const rows = table.rows.map((row) => h("tr", {},
    h("td", {}, h("b", {}, row.title), h("span", { class: `cat ${row.category}` }, row.category_title), row.line ? h("span", { class: "how" }, row.line) : null),
    h("td", {}, chip(row.status)),
    h("td", { class: "num" }, row.sum),
    h("td", { class: "num" }, h("b", {}, row.earned), ` / ${row.marks}`)));
  return h("div", { class: "scroll" }, h("table", { class: "calc", "data-table": "items" },
    h("thead", {}, h("tr", {}, ["Item", "Result", "Marks × share passed", "Earned"].map((name) => h("th", {}, name)))),
    h("tbody", {}, rows),
    h("tfoot", {}, h("tr", {}, h("td", { colspan: "3" }, table.total_text), h("td", { class: "num" }, `${table.earned} / ${table.total}`)))));
}

function fixView(items) {
  if (!items.length) return h("p", { class: "empty" }, "Nothing left to fix.");
  return h("div", { class: "card" }, h("ul", { class: "fix" }, items.map((item) => h("li", {},
    chip(item.status), h("div", {}, h("b", {}, item.title), reasons(item.detail)),
    h("span", { class: "lost", "data-tip": "Marks lost on this item" }, `−${item.lost}`)))));
}

function partsView(list) {
  if (!list.length) return null;
  return h("table", { class: "parts" }, h("tbody", {}, list.map((part) => h("tr", {},
    h("td", {}, chip(part.status)), h("td", {}, h("b", {}, part.name)),
    h("td", {}, reasons(part.detail), part.extra.length
      ? h("p", { class: "extra" }, part.extra.map((bit, index) => [index ? " · " : "", bit.code ? h("code", {}, bit.text) : bit.text]))
      : null)))));
}

function checkView(item) {
  return h("section", { class: "card check" },
    h("header", {}, h("h3", { class: "ih" }, ICONS.line[item.key] ? line(item.key) : null, item.title), chip(item.status)),
    reasons(item.detail), partsView(item.parts));
}

function stoppedView(stopped) {
  if (!stopped) return null;
  return h("p", { class: "warn" }, line("clock"), h("span", {},
    `Not checked, the run stopped first: ${stopped.names.join(", ")}. On the items that were checked: ${stopped.checked}. Re-run before judging.`));
}

function goodView(names) {
  return h("div", {}, h("h4", {}, line("done"), "Done well"), h("div", { class: "tags" },
    names.length ? names.map((name) => chip("pass", name)) : h("span", { class: "detail" }, "Nothing passed in full yet.")));
}

// The report's learner card, filled when it is first opened.
function cardBodyView(one) {
  return [
    h("p", {}, h("a", { class: "repo more", href: learnerHref(one.id) }, line("page"), h("span", {}, "Open the full scoring page"), line("next"))),
    stoppedView(one.stopped),
    goodView(one.good),
    h("div", {}, h("h4", {}, line("sum"), "How the score adds up"), h("p", { class: "sub" }, one.band_line), calcView(one.calc)),
    h("div", {}, h("h4", {}, line("wrench"), "What to fix first"), fixView(one.fix)),
  ];
}

function inlineProblemView(problem) {
  return h("div", { class: "warn problem", role: "alert" }, line(problem.icon), h("div", {},
    h("p", {}, h("b", {}, `${problem.title}. `), problem.message),
    problem.hint ? h("p", { class: "hint" }, "Fix: ", h("code", {}, problem.hint)) : null));
}

// A stack as its own logo on a tile of its colour, then its name and the folder it lives in.
const HEX = /^[0-9a-f]{6}$/i;
function stackLogo(key) {
  const mark = ICONS.stacks[key];
  if (!mark) return h("span", { class: "stk-logo plain", "aria-hidden": "true" }, line("code"));
  const hex = HEX.test(mark.hex) ? mark.hex : "888888";
  const value = parseInt(hex, 16);
  const light = 0.2126 * (value >> 16) + 0.7152 * ((value >> 8) & 255) + 0.0722 * (value & 255);
  const tile = h("span", { class: `stk-logo${light < 40 ? " ink" : ""}`, style: `--brand:#${hex}`, "aria-hidden": "true" });
  tile.append(svg(mark.stroke ? "stroke" : "", mark.path));
  return tile;
}

function stackChip(part, compact = false) {
  const title = ICONS.stacks[part.stack]?.title || part.stack;
  return h("span", { class: `stk${compact ? " compact" : ""}`, "data-tip": `${title}${part.path && part.path !== "." ? ` in ${part.path}/` : ""}` },
    stackLogo(part.stack), compact ? null : h("span", {}, part.stack), !compact && part.path && part.path !== "." ? h("small", {}, part.path) : null);
}

const stackRow = (parts, compact = false) => h("span", { class: "stk-row" }, parts.map((part) => stackChip(part, compact)));

// Earned against full marks, one bar per item that counts; n/a items leave the chart; they earn 0 of the total 100.
function itemChartView(rows) {
  const counted = rows.filter((row) => row.status !== "na");
  return h("div", { class: "card chart" }, h("ul", { class: "bars" }, counted.map((row) => {
    const earned = Number.parseFloat(row.earned) || 0;
    const full = Number.parseFloat(row.marks) || 0;
    const share = full ? Math.max(0, Math.min(1, earned / full)) : 0;
    return h("li", { "data-tip": `${row.title}: ${row.earned} of ${row.marks} (${row.status})` },
      h("span", { class: "bar-label" }, itemTile(row.icon), row.title, statusIcon(row.status)),
      h("span", { class: "bar-track" }, h("i", { class: `bar ${row.status}`, style: `--v:${(share * 100).toFixed(1)}%` })),
      h("span", { class: "bar-value num" }, h("b", {}, row.earned), ` / ${row.marks}`));
  })));
}

function learnerView(one) {
  return [
    ...navView(one),
    h("div", { class: "title-row" }, avatar(one.name, one.repo, "lg"), h("h1", {}, one.name)),
    h("p", { class: "who" }, h("span", {}, line("folder"), one.project), h("span", {}, stackRow(one.stack_list || [])), h("span", {}, repoView(one))),
    statsView(one),
    heading("chart", "Marks by item"), itemChartView(one.calc.rows),
    heading("sum", "How the score adds up"), h("p", { class: "sub" }, one.band_line), fromTemplate("legend"), calcView(one.calc),
    heading("wrench", "What to fix first"), h("p", { class: "sub" }, "Must-pass items first, then by marks lost."), fixView(one.fix),
    stoppedView(one.stopped),
    heading("list", "Each check in full"), h("div", { class: "checks", "data-lazy-checks": "" }, shimmerCards(Math.min(one.checks.length, 3))),
    fromTemplate("rules"),
  ];
}

// The outage card, after the app's Shell Console card: a tinted lead mark, what is wrong, each step on the way to the
// data with its mark, the fix command, a ring that drains to the next check when the server is away, and the actions.
const STEP_MARK = { ok: "pass", bad: "fail", skip: "na" };

function copyButton(text, label) {
  const button = h("button", { type: "button", class: "quiet", "data-tip": "Copy to the clipboard" }, line("copy"), h("span", {}, label));
  button.addEventListener("click", async () => {
    const word = button.querySelector("span");
    try {
      await navigator.clipboard.writeText(text);
      word.textContent = "Copied";
    } catch {
      word.textContent = "Select and copy by hand";
    }
    setTimeout(() => { word.textContent = label; }, 1800);
  });
  return button;
}

function problemView(problem, learners) {
  const steps = problem.steps.length
    ? h("ul", { class: "steps" }, problem.steps.map(([label, state, note]) =>
        h("li", { class: `step ${state}` }, statusIcon(STEP_MARK[state] || "na"), h("span", { class: "step-label" }, label), h("span", { class: "step-note" }, note))))
    : null;
  const details = [problem.title, problem.message, problem.hint ? `Fix: ${problem.hint}` : "",
    ...problem.steps.map(([label, state, note]) => `${state.toUpperCase()} ${label}: ${note}`), `Page: ${location.href}`, `Time: ${new Date().toISOString()}`]
    .filter(Boolean).join("\n");
  const retry = h("button", { type: "button", class: "primary", "data-action": "retry" }, line("retry"), h("span", {}, "Check again"));
  const card = h("section", { class: `outage tone-${problem.kind}`, role: "alert", "aria-live": "assertive" },
    h("span", { class: "lead" }, line(problem.icon)),
    h("h1", {}, problem.title),
    h("p", { class: "why" }, problem.message),
    steps,
    problem.hint ? h("div", { class: "fixcmd" }, line("code"), h("code", {}, problem.hint), copyButton(problem.hint, "Copy")) : null,
    problem.kind === "offline"
      ? h("div", { class: "wait" }, h("span", { class: "ring", "aria-hidden": "true" }), h("span", { "data-next": "" }, "Checking again soon"))
      : null,
    h("div", { class: "actions" }, problem.kind === "pick" ? null : retry, copyButton(details, "Copy details")),
    h("p", { class: "rid" }, line("clock"), new Date().toLocaleTimeString()));
  const pick = learners.length
    ? [heading("users", problem.kind === "pick" ? "Learners" : "Or pick a learner"), h("ul", { class: "pick" }, learners.map((one) => h("li", {},
        h("a", { class: "card pick-card", href: learnerHref(one.id) },
          h("span", { class: "pick-rank" }, `#${one.rank}`), avatar(one.name, one.repo),
          h("span", { class: "pick-name" }, h("b", {}, one.name), h("small", {}, one.project), stackRow(one.stacks || [], true)),
          h("span", { class: "pick-score" }, `${one.percent}%`), line("next")))))]
    : [];
  return [h("div", { class: "top" }, backLink()), card, ...pick];
}
