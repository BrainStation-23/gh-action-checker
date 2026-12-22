// Runs before the first paint, so the page never flashes the other theme or language.
(() => {
  const root = document.documentElement;
  const asked = new URLSearchParams(location.search);
  let theme = asked.get("theme");
  let lang = asked.get("lang");
  try {
    theme ??= localStorage.getItem("gac-theme");
    lang ??= localStorage.getItem("gac-lang");
  } catch { /* private mode */ }
  const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "dark" : "light";
  root.lang = (lang ?? navigator.language).startsWith("bn") ? "bn" : "en";
})();
