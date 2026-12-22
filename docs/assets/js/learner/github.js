// Public GitHub answers, read by the visitor's browser: no token, nothing sent but the repo's name. Answers are kept
// for a while (defaults.js), because GitHub allows 60 unsigned requests an hour. File contents do not count.
(() => {
const { learnerDefaults } = window.gac;
const API = "https://api.github.com/repos/";
const RAW = "https://raw.githubusercontent.com/";
const memory = new Map();
let left = null;

class GithubError extends Error {
  constructor(kind, resetAt = 0) { super(kind); this.kind = kind; this.resetAt = resetAt; }
}

function stored(key) {
  if (memory.has(key)) return memory.get(key);
  try { return JSON.parse(sessionStorage.getItem(`gac-gh:${key}`)); } catch { return null; }
}
function store(key, entry) {
  memory.set(key, entry);
  try { sessionStorage.setItem(`gac-gh:${key}`, JSON.stringify(entry)); } catch { /* full or private: memory is enough */ }
}

async function ask(url) {
  let answer;
  try { answer = await fetch(url, { referrerPolicy: "no-referrer", credentials: "omit" }); } catch { throw new GithubError("offline"); }
  const rest = answer.headers.get("x-ratelimit-remaining");
  if (rest !== null) left = { rest: Number(rest), of: Number(answer.headers.get("x-ratelimit-limit")) };
  if ((answer.status === 403 || answer.status === 429) && (rest === "0" || answer.status === 429)) throw new GithubError("limit", Number(answer.headers.get("x-ratelimit-reset")) * 1000);
  if (answer.status === 404 || answer.status === 422) throw new GithubError("missing");
  if (answer.status === 409) throw new GithubError("empty");
  if (!answer.ok) throw new GithubError("failed");
  return answer;
}

/* One answer, cut down by `keep` to what the page shows; two views asking at once share one request. */
const waiting = new Map();
function get(path, keep) {
  const entry = stored(path);
  if (entry && Date.now() - entry.at < learnerDefaults.cacheMinutes * 60000) return Promise.resolve(entry.data);
  if (waiting.has(path)) return waiting.get(path);
  const run = ask(API + path).then((answer) => answer.json()).then((data) => {
    const kept = keep(data);
    store(path, { at: Date.now(), data: kept });
    return kept;
  }).finally(() => waiting.delete(path));
  waiting.set(path, run);
  return run;
}

const person = (data) => ({ name: data.commit.author?.name || "", login: data.author?.login || "", at: data.commit.author?.date || "" });
const commitOf = (data) => ({ sha: data.sha, message: data.commit.message, parents: data.parents.length, ...person(data) });
const at = (ref) => encodeURIComponent(ref);
const pathOf = (path) => path.split("/").map(encodeURIComponent).join("/");

const github = {
  GithubError,
  left: () => left,
  repo: (repo) => get(repo, (data) => ({ about: data.description, main: data.default_branch, stars: data.stargazers_count, forks: data.forks_count, issues: data.open_issues_count, pushed: data.pushed_at, created: data.created_at, size: data.size, license: data.license?.spdx_id || "" })),
  languages: (repo) => get(`${repo}/languages`, (data) => Object.entries(data)),
  branches: (repo) => get(`${repo}/branches?per_page=100`, (data) => data.map((one) => ({ name: one.name, sha: one.commit.sha }))),
  tree: (repo, ref) => get(`${repo}/git/trees/${at(ref)}?recursive=1`, (data) => ({ cut: data.truncated, files: data.tree.map((one) => [one.path, one.type === "tree" ? -1 : one.type === "commit" ? -2 : one.size || 0]) })),
  commits: (repo, { ref, page = 1, path = "" }) => get(`${repo}/commits?sha=${at(ref)}&per_page=${learnerDefaults.commitsPerPage}&page=${page}${path ? `&path=${at(path)}` : ""}`, (data) => data.map(commitOf)),
  commit: (repo, sha) => get(`${repo}/commits/${at(sha)}`, (data) => ({ ...commitOf(data), added: data.stats?.additions || 0, removed: data.stats?.deletions || 0,
    files: (data.files || []).map((file) => ({ path: file.filename, from: file.previous_filename || "", status: file.status, added: file.additions, removed: file.deletions, patch: file.patch || "" })) })),
  compare: (repo, base, head) => get(`${repo}/compare/${at(base)}...${at(head)}?per_page=1`, (data) => ({ ahead: data.ahead_by, behind: data.behind_by })),
  pulls: (repo) => get(`${repo}/pulls?state=all&per_page=50`, (data) => data.map((one) => ({ number: one.number, title: one.title, state: one.merged_at ? "merged" : one.state, draft: one.draft, by: one.user?.login || "", at: one.created_at, head: one.head.ref, base: one.base.ref }))),
  rawUrl: (repo, ref, path) => `${RAW}${repo}/${pathOf(ref)}/${pathOf(path)}`,
  file: (repo, ref, path) => ask(github.rawUrl(repo, ref, path)).then((answer) => answer.arrayBuffer()),
  page: (repo, kind, ref, path = "") => `https://github.com/${repo}/${kind}/${pathOf(ref)}${path ? `/${pathOf(path)}` : ""}`,
};
window.gac.github = github;
})();
