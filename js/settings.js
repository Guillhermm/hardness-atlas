import { h } from "./dom.js";
import { THEMES } from "./preferences.js";
import { languageButtons } from "./shell.js";

// Same values as --paper in css/atlas.css and the two theme-color metas in index.html; a test keeps them equal.
export const THEME_COLORS = Object.freeze({ light: "#FAFAF7", dark: "#050505" });

export const DARK_QUERY = "(prefers-color-scheme: dark)";

const systemIsDark = () => globalThis.matchMedia?.(DARK_QUERY).matches ?? false;

// An override sets both metas to its color. "System" resolves to the scheme the OS reports now, so the
// metas never depend on a browser honoring media on theme-color; watchSystemTheme re-applies on a flip.
export const themeColorPlan = (theme, systemDark = false) => {
  const resolved = theme === "light" || theme === "dark" ? theme : systemDark ? "dark" : "light";
  return [{ content: THEME_COLORS[resolved], media: "all" }, { content: THEME_COLORS[resolved], media: "all" }];
};

// With no data-theme the stylesheet follows prefers-color-scheme by itself; only the metas need script.
export const applyTheme = (doc, theme, systemDark = systemIsDark()) => {
  const root = doc.documentElement;
  if (theme === "light" || theme === "dark") root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
  const metas = doc.querySelectorAll('meta[name="theme-color"]');
  themeColorPlan(theme, systemDark).forEach((plan, i) => {
    metas[i]?.setAttribute("content", plan.content);
    metas[i]?.setAttribute("media", plan.media);
  });
};

// While on System, an OS flip re-applies the theme so the metas follow it live. An override ignores it.
export const watchSystemTheme = (query, getTheme, apply) => {
  if (!query?.addEventListener) return;
  query.addEventListener("change", (event) => {
    if (getTheme() === "system") apply(event.matches);
  });
};

// Radiogroup keys: the index to move to, or null when the key is not one of ours.
export const radioTarget = (key, index, count) => {
  if (count <= 0) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
};

// Tab inside a modal: where focus must jump to, or null when the browser can move it by itself.
// index is the position of the focused element among the focusable ones, -1 when focus is outside.
export const trapTarget = (count, index, shift) => {
  if (count <= 0) return null;
  if (index < 0) return shift ? count - 1 : 0;
  if (!shift && index === count - 1) return 0;
  if (shift && index === 0) return count - 1;
  return null;
};

const FADE_MS = 200;

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// options: gear (the button that opens it), t, languages, getLanguage, setLanguage, nameOf, isReviewed, getTheme, setTheme.
// A language switch re-renders the whole page behind the dialog; the dialog redraws in place and keeps focus on the choice.
export const createSettings = (options) => {
  const { gear } = options;
  let scrim = null;

  const radio = (value, checked, content, onPick) => h("button", {
    type: "button",
    role: "radio",
    class: "opt",
    "aria-checked": String(checked),
    tabindex: checked ? "0" : "-1",
    "data-value": value,
    onclick: () => onPick(value),
  }, content);

  const group = (labelId, label, name, items) => {
    const box = h("div", { class: "opts", role: "radiogroup", "aria-labelledby": labelId, "data-group": name }, items);
    box.addEventListener("keydown", (event) => {
      const radios = [...box.querySelectorAll('[role="radio"]')];
      const next = radioTarget(event.key, radios.indexOf(document.activeElement), radios.length);
      if (next === null) return;
      event.preventDefault();
      radios[next].focus();
      radios[next].click();
    });
    return h("section", { class: "set-group" }, h("h3", { id: labelId, class: "eyebrow" }, label), box);
  };

  const body = () => {
    const t = options.t;
    const current = options.getLanguage();
    const buttons = languageButtons({
      languages: options.languages,
      current,
      reviewed: options.isReviewed,
      nameOf: options.nameOf,
      suffix: t("ui.language.unreviewedSuffix"),
    });
    const theme = options.getTheme();
    return [
      group("set-lang", t("ui.settings.language"), "language", buttons.map((b) => radio(b.code, b.pressed, [
        h("span", { class: "opt-code" }, b.label),
        h("span", {}, options.nameOf(b.code)),
        b.reviewed ? null : h("small", { class: "opt-draft" }, t("ui.language.unreviewedSuffix")),
      ], (code) => {
        options.setLanguage(code);
        redraw(`[data-group="language"] [aria-checked="true"]`);
      }))),
      options.isReviewed(current) ? null : h("p", { class: "unreviewed", role: "note" }, t("ui.unreviewed")),
      group("set-theme", t("ui.settings.theme"), "theme", THEMES.map((value) => radio(value, value === theme, t(`ui.settings.themes.${value}`), (picked) => {
        options.setTheme(picked);
        redraw(`[data-group="theme"] [aria-checked="true"]`);
      }))),
    ];
  };

  const build = () => {
    const t = options.t;
    const closeButton = h("button", { type: "button", class: "icon-btn", "aria-label": t("ui.settings.close"), onclick: () => close() }, "×");
    const dialog = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "set-title" },
      h("div", { class: "modal-head" }, h("h2", { id: "set-title" }, t("ui.settings.title")), closeButton),
      h("div", { class: "modal-body" }, body()),
      h("div", { class: "modal-foot" }, h("button", { type: "button", class: "primary", onclick: () => close() }, t("ui.settings.done"))));
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const focusable = [...dialog.querySelectorAll("button:not([tabindex='-1'])")];
      const target = trapTarget(focusable.length, focusable.indexOf(document.activeElement), event.shiftKey);
      if (target === null) return;
      event.preventDefault();
      focusable[target].focus();
    });
    return dialog;
  };

  // Rebuilds the dialog text and controls (language changed, or a choice moved) and puts focus back on `focusSelector`.
  const redraw = (focusSelector) => {
    if (!scrim) return;
    scrim.replaceChildren(build());
    scrim.querySelector(focusSelector)?.focus();
  };

  // Capture phase, so Escape is claimed before the map's own handler can read it as "deselect".
  const onKeydown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close();
  };

  const open = () => {
    if (scrim) return;
    scrim = h("div", { class: "scrim", onclick: (event) => { if (event.target === scrim) close(); } });
    scrim.append(build());
    document.body.append(scrim);
    gear.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKeydown, true);
    // Two frames: the first paints the hidden state so the fade and the rise have something to start from.
    requestAnimationFrame(() => requestAnimationFrame(() => scrim?.classList.add("open")));
    scrim.querySelector('[data-group="language"] [aria-checked="true"]')?.focus();
  };

  const close = () => {
    if (!scrim) return;
    const leaving = scrim;
    scrim = null;
    document.removeEventListener("keydown", onKeydown, true);
    gear.setAttribute("aria-expanded", "false");
    gear.focus();
    leaving.classList.remove("open");
    if (prefersReducedMotion()) leaving.remove();
    else setTimeout(() => leaving.remove(), FADE_MS);
  };

  gear.addEventListener("click", () => (scrim ? close() : open()));

  return { open, close, isOpen: () => scrim !== null };
};
