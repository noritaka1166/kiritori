// Run before first paint, including when opening a preview directly.
(() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const key = "interfaceTheme";
  function refresh() {
    const saved = localStorage.getItem(key);
    const mode = saved === "light" || saved === "dark" ? saved : "system";
    const systemTheme = system.matches ? "dark" : "light";
    document.documentElement.dataset.theme = mode === "system" ? systemTheme : mode;
    const picker = document.querySelector("#interface-theme");
    if (picker) picker.value = mode;
  }
  refresh();
  system.addEventListener("change", refresh);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) refresh();
  });
  document.addEventListener("DOMContentLoaded", () => {
    refresh();
    document.querySelector("#interface-theme")?.addEventListener("change", event => {
      localStorage.setItem(key, event.target.value);
      refresh();
    });
  });
})();
