// The Code tab: branches, folders, files with highlighting, README and "Go to file", all from one list of paths.
(() => {
const { allowance, ago, bones, bytes, choice, copyButton, dirGlyph, el, fileGlyph, github, glyph, kindOf, learnerDefaults, markdown, option, paintText, plural, refMenu } = window.gac;
const CHUNK = 200;
const openDirs = new Set();

/* Folder path to its entries, folders first. */
function indexOf(files) {
  const dirs = new Map([["", []]]);
  for (const [path, size] of files) {
    const cut = path.lastIndexOf("/");
    const parent = path.slice(0, Math.max(cut, 0));
    if (!dirs.has(parent)) dirs.set(parent, []);
    dirs.get(parent).push({ path, name: path.slice(cut + 1), size, dir: size === -1 });
    if (size === -1 && !dirs.has(path)) dirs.set(path, []);
  }
  for (const list of dirs.values()) list.sort((one, two) => two.dir - one.dir || one.name.localeCompare(two.name));
  return dirs;
}

/* Evidence names files loosely ("requirements/srs.md"): the exact path, else the one file that ends with it. */
function locate(files, wanted) {
  if (!wanted || files.some(([path]) => path === wanted)) return wanted;
  const ends = files.filter(([path]) => path.endsWith(`/${wanted}`));
  return ends.length ? ends.sort((one, two) => one[0].length - two[0].length)[0][0] : null;
}

function treeView(dirs, current, linkTo) {
  const parents = current.split("/").map((_, index, all) => all.slice(0, index + 1).join("/"));
  parents.forEach((path) => { if (dirs.has(path)) openDirs.add(path); });
  const level = (parent) => el("ul", {}, ...dirs.get(parent).map((entry) => {
    if (!entry.dir) return el("li", {}, el("a", { href: linkTo(entry.path), "aria-current": entry.path === current ? "true" : null }, fileGlyph(entry.path), el("span", { text: entry.name })));
    const fold = el("details", { open: openDirs.has(entry.path) }, el("summary", { class: entry.path === current ? "here" : null }, glyph("next", "i turn"), dirGlyph(), el("span", { text: entry.name })));
    const fill = () => { if (fold.open && fold.children.length === 1) fold.append(level(entry.path)); };
    fold.addEventListener("toggle", () => { if (fold.open) openDirs.add(entry.path); else openDirs.delete(entry.path); fill(); });
    fill();
    return el("li", {}, fold);
  }));
  return level("");
}

/* Letters in order, best when they sit together in the file's name. */
function score(path, query) {
  const text = path.toLowerCase();
  const at = text.lastIndexOf(query);
  if (at >= 0) return 1000 - (text.length - at - query.length) - text.length / 100;
  let from = 0;
  for (const char of query) { from = text.indexOf(char, from) + 1; if (!from) return -1; }
  return 100 - text.length / 10;
}
function marked(path, query) {
  const at = path.toLowerCase().lastIndexOf(query);
  if (at < 0) return [path];
  return [path.slice(0, at), el("mark", { text: path.slice(at, at + query.length) }), path.slice(at + query.length)];
}
function finder(files, side, tree, linkTo) {
  const field = el("input", { type: "search", placeholder: "Go to file", "aria-label": "Go to file", "data-find": true, "data-testid": "learner-find-file", autocomplete: "off", spellcheck: "false" });
  field.addEventListener("input", () => {
    const query = field.value.trim().toLowerCase().replace(/\s+/g, "");
    if (!query) { side.replaceChildren(tree); return; }
    const found = files.filter(([, size]) => size >= 0).map(([path]) => [score(path, query), path]).filter(([rank]) => rank >= 0).sort((one, two) => two[0] - one[0]).slice(0, learnerDefaults.maxFound);
    side.replaceChildren(found.length ? el("ul", { class: "found" }, ...found.map(([, path]) => el("li", {}, el("a", { href: linkTo(path) }, fileGlyph(path), el("span", {}, ...marked(path, query)))))) : el("p", { class: "none", text: "No file has that name." }));
  });
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter") side.querySelector(".found a")?.click();
    if (event.key === "Escape") { field.value = ""; side.replaceChildren(tree); }
  });
  return el("label", { class: "find" }, glyph("search"), field, el("kbd", { text: "/" }));
}

function crumbs(repo, path, linkTo) {
  const parts = path ? path.split("/") : [];
  return el("nav", { class: "crumbs", "aria-label": "Folder" }, el("a", { href: linkTo(""), text: repo.split("/")[1] }),
    ...parts.flatMap((part, index) => [el("i", { "aria-hidden": "true", text: "/" }), index === parts.length - 1 ? el("b", { text: part }) : el("a", { href: linkTo(parts.slice(0, index + 1).join("/")), text: part })]));
}

function codeLines(text, grammar, start, pickLine) {
  const box = el("div", { class: "code", tabindex: "0", role: "region", "aria-label": "Code" });
  const lines = paintText(text.replace(/\r\n?/g, "\n").replace(/\n$/, ""), grammar);
  box.style.setProperty("--digits", String(lines.length).length);
  const chunk = (from) => el("div", { class: "chunk", style: `--rows:${Math.min(CHUNK, lines.length - from)}` }, ...lines.slice(from, from + CHUNK).map((pieces, index) => el("div", { class: from + index + 1 === start ? "ln here" : "ln", "data-n": from + index + 1 },
    ...(pieces.length ? pieces.map(([cls, part]) => (cls ? el("span", { class: `x-${cls}`, text: part }) : part)) : ["\n"]))));
  let at = 0;
  const more = (until) => { while (at < lines.length && at < until) { box.append(chunk(at)); at += CHUNK; } };
  more(Math.max(CHUNK * 2, start + CHUNK));
  const rest = () => { if (at >= lines.length || (!box.isConnected && at > CHUNK * 2)) return; more(at + CHUNK * 2); setTimeout(rest, 16); };
  setTimeout(rest, 60);
  box.addEventListener("click", (event) => {
    const line = event.target.closest(".ln");
    if (!line || event.target !== line || event.clientX - box.getBoundingClientRect().left > 64) return;
    box.querySelector(".ln.here")?.classList.remove("here");
    line.classList.add("here");
    pickLine(line.dataset.n);
  });
  if (start) setTimeout(() => box.querySelector(".ln.here")?.scrollIntoView({ block: "center" }), 80);
  return { box, count: lines.length };
}

function repoLink(repo, ref, base, linkTo) {
  return (url) => {
    if (url.startsWith("#")) return { href: linkTo(base) };
    if (/^https?:/i.test(url)) return { href: url, rel: "noopener noreferrer", target: "_blank" };
    if (/^[a-z][\w+.-]*:/i.test(url)) return {};
    const parts = url.startsWith("/") ? [] : base.split("/").slice(0, -1);
    for (const part of url.split("#")[0].split("/")) { if (part === "..") parts.pop(); else if (part && part !== ".") parts.push(part); }
    return { href: linkTo(parts.join("/")) };
  };
}

async function readText(repo, ref, path) {
  const buffer = await github.file(repo, ref, path);
  const bytesOf = new Uint8Array(buffer);
  return bytesOf.subarray(0, 8000).includes(0) ? null : new TextDecoder().decode(bytesOf);
}

async function fileView({ learner, ref, path, size, line, linkTo, historyLink, pickLine }) {
  const { repo } = learner;
  const kind = kindOf(path);
  const github_ = github.page(repo, "blob", ref, path);
  const body = el("div", { class: "file-body" });
  const tools = el("div", { class: "file-tools" });
  const facts = el("small", { text: `${kind.title}, ${bytes(size)}` });
  const out = el("article", { class: "file" }, el("header", {}, fileGlyph(path), el("div", {}, el("b", { text: path.split("/").pop() }), facts), tools), body);
  const links = [el("a", { class: "mini", href: historyLink(path), title: "History of this file", "aria-label": "History of this file" }, glyph("clock")), el("a", { class: "mini", href: github_, rel: "noopener", title: "Open on GitHub", "aria-label": "Open on GitHub" }, glyph("out"))];
  tools.append(...links);
  const plain = (text) => { body.replaceChildren(el("p", { class: "none" }, text, " ", el("a", { href: github_, rel: "noopener", text: "Open it on GitHub." }))); return out; };
  if (kind.image) { body.append(el("img", { class: "picture", src: github.rawUrl(repo, ref, path), alt: path.split("/").pop(), referrerpolicy: "no-referrer" })); return out; }
  if (size > learnerDefaults.maxFileKb * 1024) return plain(`This file is ${bytes(size)}, too long to show here.`);
  const text = await readText(repo, ref, path);
  if (text === null) return plain("This is not a text file.");
  if (!text) return plain("This file is empty.");
  const { box, count } = codeLines(text, kind.grammar, line, pickLine);
  facts.textContent = `${kind.title}, ${plural(count, "line")}, ${bytes(size)}`;
  tools.prepend(copyButton(text, "Copy the file"));
  body.append(box);
  if (kind.title !== "Markdown") return out;
  const page = el("div", { class: "md" }, ...markdown(text, repoLink(repo, ref, path, linkTo)));
  const show = (view) => body.replaceChildren(view === "code" ? box : page);
  const flip = el("div");
  choice(flip, { label: "Show as", value: line ? "code" : "page", testid: "learner-md", onPick: show, options: [{ value: "page", label: "Page", icon: "eye" }, { value: "code", label: "Code", icon: "code" }] });
  tools.prepend(flip);
  show(line ? "code" : "page");
  return out;
}

function dirView(dirs, path, linkTo) {
  const up = path ? [el("a", { class: "row up", href: linkTo(path.split("/").slice(0, -1).join("/")) }, el("span", { class: "file-ico" }, glyph("undo")), el("span", { text: "Up one folder" }))] : [];
  return el("div", { class: "listing" }, ...up, ...dirs.get(path).map((entry) => el("a", { class: "row", href: linkTo(entry.path) }, entry.dir ? dirGlyph() : fileGlyph(entry.path), el("span", { text: entry.name }),
    el("small", { text: entry.dir ? plural(dirs.get(entry.path).length, "item") : entry.size === -2 ? "Submodule" : bytes(entry.size) }))));
}

function languageBar(list) {
  const total = list.reduce((sum, [, size]) => sum + size, 0);
  if (!total) return null;
  const named = { TypeScript: 255, JavaScript: 90, "C#": 145, HTML: 35, CSS: 290, SCSS: 350, Shell: 140, Dockerfile: 225, Python: 245, PLpgSQL: 60, TSQL: 60 };
  const top = list.slice(0, 5).map(([name, size], index) => [name, size, named[name] ?? (index * 67 + 20) % 360]);
  const rest = total - top.reduce((sum, [, size]) => sum + size, 0);
  if (rest > 0) top.push(["Other", rest, null]);
  const paint = (hue) => (hue === null ? "--hue:262;--c:0.02" : `--hue:${hue}`);
  return el("div", { class: "langs" }, el("div", { class: "lang-bar", "aria-hidden": "true" }, ...top.map(([, size, hue]) => el("i", { style: `flex:${size};${paint(hue)}` }))),
    el("ul", {}, ...top.map(([name, size, hue]) => el("li", { style: paint(hue) }, el("b", { text: name }), ` ${((size / total) * 100).toFixed(1)}%`))));
}

async function about(learner, box) {
  const [repo, languages] = await Promise.all([github.repo(learner.repo), github.languages(learner.repo)]);
  box.replaceChildren(repo.about ? el("p", { text: repo.about }) : "", languageBar(languages) || "",
    el("p", { class: "facts" }, el("span", {}, "Last push ", ago(repo.pushed)), el("span", { text: plural(repo.stars, "star") }), el("span", { text: plural(repo.forks, "fork") }), repo.license ? el("span", { text: repo.license }) : null));
}

const markedRef = (learner) => (option("ref") === "checked" ? learner.commit : "");
const mainOf = (repo) => github.repo(repo).then((info) => info.main);
/* The two answers the code tab opens with, asked for ahead of the click. */
function warmCode(learner) {
  const ref = markedRef(learner);
  github.branches(learner.repo).catch(() => {});
  if (ref) github.tree(learner.repo, ref).catch(() => {});
}

async function codeView({ learner, route, href, go }) {
  const { repo } = learner;
  const known = route.ref || markedRef(learner);
  const [branches, ref, { files, cut }] = await Promise.all([github.branches(repo), known || mainOf(repo), known ? github.tree(repo, known) : mainOf(repo).then((name) => github.tree(repo, name))]);
  const dirs = indexOf(files);
  const linkTo = (path, extra = {}) => href({ tab: "code", ref: route.ref, path, ...extra });
  const path = locate(files, (route.path || "").replace(/\/$/, ""));
  const main = el("div", { class: "code-main" });
  const side = el("div", { class: "tree" });
  const tree = treeView(dirs, path || "", linkTo);
  side.append(tree);
  const intro = el("div", { class: "about" });
  const page = el("div", { class: "code-view" },
    el("div", { class: "gh-bar" }, refMenu(learner, branches, ref, (value) => go({ tab: "code", ref: value, path: path || "" })), crumbs(repo, path || "", linkTo),
      el("a", { class: "btn", href: github.page(repo, "tree", ref), rel: "noopener" }, el("span", { text: "GitHub" }), glyph("out"))),
    path === "" ? intro : "",
    ref === learner.commit ? "" : el("p", { class: "ref-note" }, glyph("clock"), `You are reading ${/^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref}. The marks belong to `, el("a", { href: href({ tab: "code", ref: learner.commit, path: path || "" }), text: learner.commit }), "."),
    el("div", { class: "code-grid" }, el("aside", {}, finder(files, side, tree, linkTo), side), main), cut ? el("p", { class: "none", text: "This repo is very large, so GitHub sent only part of the file list." }) : "", allowance());
  if (path === "") about(learner, intro).catch(() => intro.remove());
  if (path === null) { main.append(el("div", { class: "gh-note" }, glyph("s-missing"), el("div", {}, el("b", { text: `${route.path} is not in this version` }), el("p", { text: "Pick another branch, or look for it with Go to file." })))); return page; }
  if (!dirs.has(path)) {
    const size = files.find(([one]) => one === path)[1];
    main.append(await fileView({ learner, ref, path, size, line: Number(route.line) || 0, linkTo, historyLink: (one) => href({ tab: "commits", path: one }), pickLine: (line) => go({ tab: "code", ref: route.ref, path, line }, true) }));
    return page;
  }
  main.append(dirView(dirs, path, linkTo));
  const readme = dirs.get(path).find((entry) => /^readme(\.md)?$/i.test(entry.name));
  if (readme) {
    const shell = el("article", { class: "file" }, el("header", {}, fileGlyph(readme.path), el("div", {}, el("b", { text: readme.name }))), bones(5));
    main.append(shell);
    readText(repo, ref, readme.path).then((text) => shell.lastChild.replaceWith(el("div", { class: "md" }, ...markdown(text || "", repoLink(repo, ref, readme.path, linkTo))))).catch(() => shell.remove());
  }
  return page;
}
window.gac.warmCode = warmCode;
window.gac.learnerViews = { ...window.gac.learnerViews, code: codeView };
})();
