// Runs in <head> before paint: light unless the reader chose dark, which never flashes light.
(function () {
  var saved = new URLSearchParams(location.search).get("theme");
  if (saved !== "dark" && saved !== "light") {
    try { saved = localStorage.getItem("gac-theme"); } catch (error) { saved = null; }
  }
  var dark = saved === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
