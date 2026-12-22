// The results file, the page state and the questions every view asks of a learner. Items, categories, marks,
// bands and status words come from each module's `scoring` (config/scoring.yml), never from this file.
(() => {
const state = {
  data: null,
  module: null,
  open: null,
  picked: new Set(),
  compare: false,
  show: "all",
  query: "",
  project: [],
  level: [],
  stack: [],
  band: [],
  needs: [],
  group: false,
  sort: "result",
  filter: null,
};

const FALLBACK_STATUSES = { pass: { title: "Pass" }, partial: { title: "Partial" }, fail: { title: "Fail" }, missing: { title: "No result" }, na: { title: "Not run" } };

/* data/site.js (written by scripts/site_data.py) sets window.GAC before this script runs. */
function load() {
  return window.GAC?.results || null;
}

function rules() {
  return state.module?.scoring || {};
}

function items() {
  return rules().items || [];
}

function categories() {
  return rules().categories || {};
}

function category(key) {
  return categories()[key] || { title: key, tone: "grey" };
}

function statuses() {
  return Object.keys(rules().statuses || FALLBACK_STATUSES);
}

function word(status) {
  return ((rules().statuses || FALLBACK_STATUSES)[status] || { title: status }).title;
}

function bands() {
  return [...(rules().bands || [])].sort((one, two) => two.min - one.min);
}

function bandOf(learner) {
  return bands().find((band) => learner.band === band.title) || null;
}

function projectTitle(module, key) {
  return (module.projects || {})[key] || key;
}

function projectShort(module, key) {
  const title = projectTitle(module, key);
  const level = (module.levels || {})[key];
  const plain = level && title.startsWith(`${level}:`) ? title.slice(level.length + 1).trim() : title;
  return plain.split(" (")[0].split(" with ")[0];
}

function levels() {
  const found = Object.values(state.module?.levels || {});
  for (const learner of state.module?.learners || []) if (learner.level) found.push(learner.level);
  return [...new Set(found)];
}

function stackText(learner) {
  return learner.stacks.map((part) => part.stack).join(", ") || "-";
}

const STACK_NAMES = { node: "Node.js", dotnet: ".NET", php: "PHP", ios: "iOS", "react-native": "React Native", static: "HTML and CSS" };
const stackName = (key) => STACK_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1);
const stackLogo = (key) => `assets/stacks/${key}.svg`;

function share(learner) {
  return (learner.percent || 0) / 100;
}

function number(value) {
  // toFixed rounds the stored float the way the Python scorer does, so 55.15 reads 55.1 in both.
  return String(Number((value || 0).toFixed(1)));
}

function markOf(learner, key) {
  const marks = (items().find((item) => item.key === key) || {}).marks || 0;
  return (learner.marks || []).find((mark) => mark.key === key) || { key, status: "na", share: 0, earned: 0, marks, detail: "" };
}

function statusOf(learner, key) {
  return (learner.checks[key] || {}).status || "na";
}

function coverageOf(learner) {
  const match = /coverage ([\d.]+)%/.exec((learner.checks.test || {}).detail || "");
  return match ? Number(match[1]) : null;
}

function average(list, pick) {
  return list.length ? list.reduce((sum, item) => sum + pick(item), 0) / list.length : 0;
}

const BUCKETS = [[0, 0.5], [0.5, 0.7], [0.7, 0.85], [0.85, 0.95], [0.95, 1.01]];

function bucketOf(learner) {
  return BUCKETS.findIndex(([low, high]) => share(learner) >= low && share(learner) < high);
}

function matchesFilter(learner, filter) {
  if (!filter) return true;
  if (filter.kind === "item") return markOf(learner, filter.key).status === filter.status;
  if (filter.kind === "bucket") return bucketOf(learner) === filter.index;
  if (filter.kind === "band") return learner.band === filter.band;
  if (filter.kind === "level") return learner.level === filter.level;
  return ((learner.checks.test || {}).items || []).some((item) => item.stack === filter.stack);
}

/* The filter menus: what each one reads from a learner. A learner stays when any picked value is among them. */
const OPEN = new Set(["partial", "fail", "missing"]);
const FACETS = {
  level: (learner) => [learner.level],
  stack: (learner) => learner.stacks.map((part) => part.stack),
  project: (learner) => [learner.project],
  band: (learner) => [learner.band],
  needs: (learner) => items().map((item) => item.key).filter((key) => OPEN.has(markOf(learner, key).status)),
};
const matchesFacet = (learner, name) => !state[name].length || FACETS[name](learner).some((value) => state[name].includes(value));
const countOf = (name, value) => state.module.learners.filter((learner) => FACETS[name](learner).includes(value)).length;
const noFacets = () => Object.fromEntries(Object.keys(FACETS).map((name) => [name, []]));

const BY_NAME = (one, two) => one.name.localeCompare(two.name);
const ORDER = {
  result: (one, two) => (two.passed - one.passed) || (two.percent - one.percent) || BY_NAME(one, two),
  score: (one, two) => (two.percent - one.percent) || BY_NAME(one, two),
  name: BY_NAME,
};

function visible() {
  const query = state.query.trim().toLowerCase();
  const order = levels();
  return state.module.learners
    .filter((learner) => state.show === "all" || (state.show === "yes") === learner.passed)
    .filter((learner) => Object.keys(FACETS).every((name) => matchesFacet(learner, name)))
    .filter((learner) => matchesFilter(learner, state.filter))
    .filter((learner) => !query || [learner.name, learner.repo, stackText(learner), ...FACETS.stack(learner).map(stackName), learner.project, learner.level].join(" ").toLowerCase().includes(query))
    .sort((one, two) => (state.group ? order.indexOf(one.level) - order.indexOf(two.level) : 0) || ORDER[state.sort](one, two));
}
Object.assign(window.gac, { state, load, rules, items, categories, category, statuses, word, bands, bandOf, projectTitle, projectShort, levels, FACETS, countOf, noFacets, stackText, stackName, stackLogo, share, number, markOf, statusOf, coverageOf, average, BUCKETS, bucketOf, visible });
})();
