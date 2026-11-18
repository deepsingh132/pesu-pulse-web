// Resolve the saved theme before the first paint so light mode never flashes
// a dark shell. Kept as an external file so a strict CSP can disallow inline
// scripts.
(function () {
  try {
    var embedded = new URLSearchParams(location.search).has("embed");
    var saved = localStorage.getItem("pesu-pulse-theme") || "system";
    var dark =
      embedded ||
      saved === "dark" ||
      (saved === "system" &&
        !window.matchMedia("(prefers-color-scheme: light)").matches);
    var theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      .setAttribute("content", dark ? "#08090b" : "#f5f7f1");
  } catch (error) {}
})();
