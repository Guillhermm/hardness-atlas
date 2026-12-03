// A classic script in <head>, so a stored Light or Dark override applies before the first paint;
// the CSP forbids inline script. js/settings.js takes over (theme-color metas, live changes) once modules run.
(() => {
  try {
    const { theme } = JSON.parse(localStorage.getItem("hardness-atlas") ?? "{}") ?? {};
    if (theme === "light" || theme === "dark") document.documentElement.setAttribute("data-theme", theme);
  } catch {
    // No storage or a damaged value: the page follows the system setting.
  }
})();
