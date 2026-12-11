// Reader page: one of the repo's markdown files (bundled in docs/data/site.js) in the site's own look, with its
// sections on the side and a way back to the page that opened it.
(() => {
const { el, glyph, markdown, calm } = window.gac;

const docs = window.GAC?.guide?.docs || {};
const params = new URLSearchParams(location.search);
const key = params.get("doc") || "";
const ORIGINS = { guide: { href: "guide.html", label: "Back to the guide" }, paper: { href: "paper.html", label: "Back to the question paper" } };
const from = Object.hasOwn(ORIGINS, params.get("from") || "") ? params.get("from") : "";
const doc = docs[key];
const byPath = new Map(Object.entries(docs).map(([name, item]) => [item.path, name]));

function normalise(path) {
  const parts = [];
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

/* Where a file of the repo opens: on GitHub when the site is on GitHub Pages, else the file next to docs/. */
function repoHref(path) {
  const owner = location.hostname.endsWith(".github.io") ? location.hostname.split(".")[0] : "";
  const repo = location.pathname.split("/").filter(Boolean)[0];
  return owner && repo ? `https://github.com/${owner}/${repo}/blob/main/${path}` : `../${path}`;
}

function resolve(url) {
  if (url.startsWith("#")) return { href: url };
  if (/^[a-z][\w+.-]*:/i.test(url)) return { href: url, rel: "noopener noreferrer", target: "_blank" };
  const [path, fragment] = url.split("#");
  const target = normalise(`${doc.path.split("/").slice(0, -1).join("/")}/${path}`);
  const name = byPath.get(target);
  if (name) return { href: `read.html?doc=${name}${from ? `&from=${from}` : ""}${fragment ? `#${fragment}` : ""}` };
  return { href: repoHref(target), rel: "noopener noreferrer" };
}

/* Opened from the guide or the paper: going back returns to the same place. Otherwise the link opens that page. */
function goBack(event) {
  if (history.length < 2 || !from) return;
  event.preventDefault();
  history.back();
}

function contents(article) {
  const headings = [...article.querySelectorAll("h2")];
  const nav = document.getElementById("toc");
  if (headings.length < 2) { nav.hidden = true; return; }
  const links = headings.map((heading) => el("a", { href: `#${heading.id}`, "data-testid": "read-toc-link" }, el("span", { text: heading.textContent })));
  nav.replaceChildren(el("h2", { text: "On this page" }), ...links);
  const mark = (id) => links.forEach((link) => link.toggleAttribute("aria-current", link.getAttribute("href") === `#${id}`));
  const seen = new IntersectionObserver((entries) => {
    const top = entries.filter((entry) => entry.isIntersecting).sort((one, two) => one.boundingClientRect.top - two.boundingClientRect.top)[0];
    if (top) mark(top.target.id);
  }, { rootMargin: "-96px 0px -70% 0px" });
  headings.forEach((heading) => seen.observe(heading));
  mark(headings[0].id);
}

function start() {
  const article = document.getElementById("doc");
  const back = document.getElementById("back");
  back.addEventListener("click", goBack);
  if (from) {
    back.href = ORIGINS[from].href;
    back.querySelector("span").textContent = ORIGINS[from].label;
  }
  if (!doc) {
    article.replaceChildren(el("h1", { text: "This page is not here" }), el("p", { text: "Go back to the guide and open it from there." }));
    document.getElementById("toc").hidden = true;
    return;
  }
  article.replaceChildren(...markdown(doc.text, resolve));
  const title = article.querySelector("h1")?.textContent || doc.path;
  document.title = `${title} · GitHub Action Checker`;
  document.getElementById("source").replaceChildren(glyph("file"), el("span", { text: doc.path }));
  document.getElementById("source").href = repoHref(doc.path);
  contents(article);
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: calm.matches ? "auto" : "instant" });
  document.documentElement.classList.add("ready");
}

start();
})();
