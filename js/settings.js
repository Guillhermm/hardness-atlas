import { h } from "./dom.js";
import { THEMES } from "./preferences.js";
import { createModal } from "./modal.js";
import { languageButtons } from "./shell.js";
import { syncSwitch } from "./switch.js";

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

// options: gear (the button that opens it), t, languages, getLanguage, setLanguage, nameOf, isReviewed, getTheme, setTheme.
// A language switch re-renders the whole page behind the dialog; the dialog redraws in place and keeps focus on the choice.
export const createSettings = (options) => {
  const { gear } = options;

  const radio = (value, checked, content, onPick, cls = "opt") => h("button", {
    type: "button",
    role: "radio",
    class: cls,
    "aria-checked": String(checked),
    tabindex: checked ? "0" : "-1",
    "data-value": value,
    onclick: () => onPick(value),
  }, content);

  // segmented: a few short options as the shared `.switch`. Picking one moves the choice in place, so the block glides
  // instead of the dialog redrawing.
  const group = (labelId, label, name, items, segmented = false) => {
    const box = h("div", { class: segmented ? "switch" : "opts", role: "radiogroup", "aria-labelledby": labelId, "data-group": name }, items);
    if (segmented) {
      items.forEach((item) => item.addEventListener("click", () => {
        items.forEach((other) => {
          other.setAttribute("aria-checked", String(other === item));
          other.tabIndex = other === item ? 0 : -1;
        });
        syncSwitch(box);
      }));
      syncSwitch(box);
    }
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
      group("set-theme", t("ui.settings.theme"), "theme", THEMES.map((value) => radio(value, value === theme, t(`ui.settings.themes.${value}`), (picked) => options.setTheme(picked), null)), true),
    ];
  };

  const modal = createModal({
    trigger: gear,
    id: "set",
    title: () => options.t("ui.settings.title"),
    closeLabel: () => options.t("ui.settings.close"),
    doneLabel: () => options.t("ui.settings.done"),
    body,
    focus: '[data-group="language"] [aria-checked="true"]',
  });
  const redraw = (selector) => modal.redraw(selector);

  return { open: modal.open, close: modal.close, isOpen: modal.isOpen };
};
