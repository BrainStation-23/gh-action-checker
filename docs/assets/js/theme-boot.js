// Runs in <head> before paint, so a saved dark theme never flashes light.
(function () {
  var saved = new URLSearchParams(location.search).get("theme");
  if (saved !== "dark" && saved !== "light") {
    try { saved = localStorage.getItem("gac-theme"); } catch (error) { saved = null; }
  }
  var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
