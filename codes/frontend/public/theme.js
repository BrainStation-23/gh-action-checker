// Runs before the first paint, so the page never flashes the other theme or language.
(() => {
  const root = document.documentElement;
  // The languages there are, the first to fall back on: build/page-langs.ts writes them here.
  const langs = (document.currentScript.dataset.langs ?? root.lang).split(" ");
  const asked = new URLSearchParams(location.search);
  let theme = asked.get("theme");
  let lang = asked.get("lang");
  try {
    theme ??= localStorage.getItem("gac-theme");
    lang ??= localStorage.getItem("gac-lang");
  } catch { /* private mode */ }
  const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "dark" : "light";
  // The bar of a phone's browser wears the ground of the page: --ground in styles/tokens.css.
  if (dark) document.querySelector('meta[name="theme-color"]').content = "#090b0f";
  root.lang = langs.find(one => (lang ?? navigator.language).startsWith(one)) ?? langs[0];
  document.querySelector('link[rel="manifest"]').href += `?lang=${root.lang}`;
  // What every page needs first and what this one needs too, asked for while the code is still on its way.
  const pages = JSON.parse(document.currentScript.dataset.pages ?? "{}");
  const { css = [], js = [], reads = [] } = pages[location.pathname.split("/")[1]] ?? {};
  // The answers wait here for src/lib/api.ts: Safari would ask again after a preload link.
  window.early = new Map();
  for (const url of ["lang", "site", ...reads].map(name => `/api/${name}?lang=${root.lang}`))
    window.early.set(url, fetch(url, { signal: AbortSignal.timeout(30000) }).catch(() => null));
  const link = parts => document.head.append(Object.assign(document.createElement("link"), { crossOrigin: "anonymous" }, parts));
  for (const file of css) link({ rel: "preload", as: "style", href: `/${file}` });
  for (const file of js) link({ rel: "modulepreload", href: `/${file}` });
})();
