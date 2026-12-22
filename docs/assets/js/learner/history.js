// Commits (with the marked one flagged), one commit's changes, branches against the default one, and pull requests.
(() => {
const { ago, allowance, copyButton, el, face, fileGlyph, github, glyph, learnerDefaults, plural, refMenu } = window.gac;
const dayOf = (stamp) => new Date(stamp).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const isMarked = (learner, sha) => Boolean(learner.commit) && sha.startsWith(learner.commit);
const nameOf = (one) => one.login || one.name || "Unknown";

function commitRow(learner, commit, href) {
  const [title, ...rest] = commit.message.split("\n");
  const marked = isMarked(learner, commit.sha);
  return el("li", { class: marked ? "commit marked" : "commit" }, face(commit),
    el("div", {}, el("a", { class: "title", href: href({ tab: "commits", commit: commit.sha }), text: title }), marked ? el("span", { class: "flag" }, glyph("medal"), "Marked here") : null,
      el("p", {}, `${nameOf(commit)}, `, ago(commit.at), commit.parents > 1 ? ", merge" : "", rest.join(" ").trim() ? ", has notes" : "")),
    el("div", { class: "sha" }, el("code", { text: commit.sha.slice(0, 7) }), copyButton(commit.sha, "Copy the commit id"),
      el("a", { class: "mini", href: href({ tab: "code", ref: commit.sha }), title: "Code at this commit", "aria-label": "Code at this commit" }, glyph("code"))));
}

function addCommits(box, learner, commits, href) {
  for (const commit of commits) {
    const day = dayOf(commit.at);
    let block = box.lastElementChild;
    if (block?.dataset.day !== day) {
      block = el("section", { "data-day": day }, el("h3", { text: day }), el("ol", { class: "commits" }));
      box.append(block);
    }
    block.lastChild.append(commitRow(learner, commit, href));
  }
}

async function commitsView({ learner, route, href, go }) {
  if (route.commit) return commitView({ learner, route, href });
  const { repo } = learner;
  const [branches, info] = await Promise.all([github.branches(repo), github.repo(repo)]);
  const ref = route.ref || info.main;
  const path = route.path || "";
  let page = 1;
  const first = await github.commits(repo, { ref, page, path });
  const box = el("div", { class: "days" });
  addCommits(box, learner, first, href);
  const at = first.findIndex((commit) => isMarked(learner, commit.sha));
  const after = at > 0 && !path ? `${plural(at, "commit")} came after the marked version.` : "";
  const more = el("button", { type: "button", class: "btn more-commits", "data-testid": "learner-more-commits" }, glyph("down"), "Older commits");
  more.hidden = first.length < learnerDefaults.commitsPerPage;
  more.addEventListener("click", async () => {
    more.disabled = true;
    try {
      const next = await github.commits(repo, { ref, page: page + 1, path });
      page += 1;
      addCommits(box, learner, next, href);
      more.hidden = next.length < learnerDefaults.commitsPerPage;
    } catch { more.lastChild.data = "GitHub did not answer. Try again"; }
    more.disabled = false;
  });
  return el("div", {}, el("div", { class: "gh-bar" }, refMenu(learner, branches, ref, (value) => go({ tab: "commits", ref: value, path }), { marked: false }),
    path ? el("p", { class: "crumbs" }, "Commits that changed ", el("b", { text: path }), el("a", { href: href({ tab: "commits", ref: route.ref }), text: "Show all" })) : el("p", { class: "crumbs", text: after })),
  first.length ? box : el("p", { class: "none", text: "No commits here." }), more, allowance());
}

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/;
function diffLines(patch) {
  let before = 0;
  let after = 0;
  return el("div", { class: "code diff", tabindex: "0", role: "region", "aria-label": "Changes" }, ...patch.split("\n").map((line) => {
    const hunk = HUNK.exec(line);
    if (hunk) { before = Number(hunk[1]); after = Number(hunk[2]); return el("div", { class: "ln hunk", "data-o": "", "data-n": "", text: hunk[3].trim() || "\u2026" }); }
    const kind = { "+": "add", "-": "cut" }[line[0]] || "";
    const row = el("div", { class: `ln ${kind}`, "data-o": kind === "add" ? "" : before, "data-n": kind === "cut" ? "" : after, text: line.slice(1) || "\n" });
    if (kind !== "add") before += 1;
    if (kind !== "cut") after += 1;
    return row;
  }));
}
const change = (one) => el("span", { class: "change" }, el("b", { class: "add", text: `+${one.added}` }), el("b", { class: "cut", text: `\u2212${one.removed}` }));

function changedFile(learner, commit, file, href, open) {
  const long = file.added + file.removed > learnerDefaults.openDiffLines;
  const fold = el("details", { class: "file", open: open && !long && Boolean(file.patch) }, el("summary", {}, glyph("next", "i turn"), fileGlyph(file.path),
    el("div", {}, el("b", { text: file.path }), file.from ? el("small", { text: `was ${file.from}` }) : file.status === "modified" ? null : el("small", { text: file.status })), change(file)));
  const fill = () => {
    if (!fold.open || fold.children.length > 1) return;
    fold.append(file.patch ? diffLines(file.patch) : el("p", { class: "none", text: "GitHub sends no line changes for this file (binary or too long)." }),
      ...(file.status === "removed" ? [] : [el("a", { class: "whole", href: href({ tab: "code", ref: commit.sha, path: file.path }) }, "See the whole file", glyph("next"))]));
  };
  fold.addEventListener("toggle", fill);
  fill();
  return fold;
}

async function commitView({ learner, route, href }) {
  const commit = await github.commit(learner.repo, route.commit);
  const [title, ...rest] = commit.message.split("\n");
  const notes = rest.join("\n").trim();
  return el("div", { class: "one-commit" }, el("a", { class: "btn back", href: href({ tab: "commits" }) }, glyph("prev"), "All commits"),
    el("header", {}, el("h2", { text: title }), notes ? el("pre", { text: notes }) : null,
      el("p", {}, face(commit), el("b", { text: nameOf(commit) }), ago(commit.at), el("code", { text: commit.sha.slice(0, 7) }), copyButton(commit.sha, "Copy the commit id"), isMarked(learner, commit.sha) ? el("span", { class: "flag" }, glyph("medal"), "Marked here") : null),
      el("p", {}, `${plural(commit.files.length, "file")} changed`, change(commit), el("a", { href: href({ tab: "code", ref: commit.sha }) }, "Code at this commit"), el("a", { href: github.page(learner.repo, "commit", commit.sha), rel: "noopener" }, "GitHub"))),
    ...commit.files.map((file, index) => changedFile(learner, commit, file, href, index < 6)), allowance());
}

async function branchesView({ learner, href }) {
  const { repo } = learner;
  const [branches, info] = await Promise.all([github.branches(repo), github.repo(repo)]);
  const others = branches.filter((branch) => branch.name !== info.main);
  const row = (branch) => {
    const main = branch.name === info.main;
    const gap = el("div", { class: "gap" });
    const compare = async () => {
      gap.replaceChildren(el("span", { class: "bone", style: "width:160px;height:14px" }));
      try {
        const { ahead, behind } = await github.compare(repo, info.main, branch.name);
        const most = Math.max(ahead, behind, 1);
        gap.replaceChildren(el("span", { class: "behind-by" }, el("small", { text: `${behind} behind` }), el("i", { style: `--v:${behind / most}` })), el("span", { class: "ahead-by" }, el("small", { text: `${ahead} ahead` }), el("i", { style: `--v:${ahead / most}` })));
      } catch { gap.replaceChildren(el("small", { text: "GitHub did not answer" })); }
    };
    if (main) gap.append(el("small", { text: "Default branch" }));
    else if (others.indexOf(branch) < learnerDefaults.compareBranches) compare();
    else { const ask = el("button", { type: "button", class: "btn" }, "Compare"); ask.addEventListener("click", compare); gap.append(ask); }
    return el("li", { class: "branch-row" }, el("span", { class: "file-ico", style: `--hue:${main ? 40 : 255}` }, glyph("branch")),
      el("div", {}, el("a", { class: "title", href: href({ tab: "code", ref: branch.name }), text: branch.name }), isMarked(learner, branch.sha) ? el("span", { class: "flag" }, glyph("medal"), "Marked here") : null, el("p", {}, "Latest ", el("a", { href: href({ tab: "commits", commit: branch.sha }) }, el("code", { text: branch.sha.slice(0, 7) })))),
      gap, el("a", { class: "btn", href: href({ tab: "commits", ref: branch.name }) }, glyph("commit"), "Commits"));
  };
  return el("div", {}, el("p", { class: "lead-line", text: `${plural(branches.length, "branch").replace("branchs", "branches")}. Ahead and behind count commits against ${info.main}.` }),
    el("ul", { class: "commits" }, ...[...branches.filter((branch) => branch.name === info.main), ...others].map(row)), allowance());
}

const PULL = { open: ["pull", "Open", "pass"], merged: ["merged", "Merged", "merged"], closed: ["close", "Closed", "fail"] };
async function pullsView({ learner }) {
  const pulls = await github.pulls(learner.repo);
  if (!pulls.length) return el("div", {}, el("div", { class: "gh-note" }, glyph("pull"), el("div", {}, el("b", { text: "No pull requests yet" }), el("p", { text: "This learner pushed straight to a branch. Pull requests show up here once one is opened." }))), allowance());
  return el("div", {}, el("p", { class: "lead-line", text: `${plural(pulls.length, "pull request")}, newest first.` }), el("ul", { class: "commits" }, ...pulls.map((pull) => {
    const [icon, word, tone] = PULL[pull.state];
    return el("li", { class: "branch-row" }, el("span", { class: `chip ${tone}` }, glyph(icon), pull.draft ? "Draft" : word),
      el("div", {}, el("a", { class: "title", href: `https://github.com/${learner.repo}/pull/${pull.number}`, rel: "noopener", text: pull.title }), el("p", {}, `#${pull.number} by ${pull.by}, `, ago(pull.at))),
      el("p", { class: "route" }, el("code", { text: pull.head }), glyph("next"), el("code", { text: pull.base })));
  })), allowance());
}
window.gac.learnerViews = { ...window.gac.learnerViews, commits: commitsView, branches: branchesView, pulls: pullsView };
})();
