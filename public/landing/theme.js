// Loaded before the page is drawn, so it never flashes in the wrong theme: the one chosen in the app, else the system's.
(() => {
  let theme = null;
  try {
    theme = localStorage.getItem("topoflow-theme");
  } catch {
    /* Storage unavailable: the system's theme. */
  }
  if (theme !== "light" && theme !== "dark") theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
})();
