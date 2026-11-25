import { h } from "./dom.js";
import { FALLBACK_LANGUAGE, LANGUAGES, isReviewed, languageName, loadLocale, pickLanguage, translateOr } from "./i18n.js";
import { browserStorage, loadPreferences, savePreferences } from "./preferences.js";
import { START_VIEW, VIEWS, parseHash } from "./router.js";
import { documentTitle, languageButtons } from "./shell.js";
import * as check from "./views/check.js";
import * as growth from "./views/growth.js";
import * as historyView from "./views/history.js";
import * as map from "./views/map.js";
import * as twins from "./views/twins.js";

const RENDERERS = { map, twins, growth, check, history: historyView };

const $ = (id) => document.getElementById(id);
const storage = browserStorage();
const prefs = loadPreferences(storage);
let lang = FALLBACK_LANGUAGE;
let currentView = null;

const t = (key, params, fallback = key) => translateOr(lang, key, fallback, params);

const renderLanguages = () => {
  const buttons = languageButtons({
    languages: LANGUAGES,
    current: lang,
    reviewed: isReviewed,
    nameOf: languageName,
    suffix: t("ui.language.unreviewedSuffix"),
  });
  const picker = $("languages");
  const hadFocus = picker.contains(document.activeElement);
  picker.replaceChildren(...buttons.map((b) => h("button", {
    type: "button",
    class: b.reviewed ? null : "draft",
    "aria-pressed": String(b.pressed),
    "aria-label": b.name,
    onclick: () => setLanguage(b.code),
  }, b.label)));
  if (hadFocus) picker.querySelector('[aria-pressed="true"]')?.focus();
};

const applyStatic = () => {
  document.documentElement.lang = lang;
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("ui.description"));
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n, {}, el.textContent);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria, {}, el.getAttribute("aria-label")));
  $("unreviewed").hidden = isReviewed(lang);
  renderLanguages();
};

// `moved` is true when the view changed, so a language switch re-renders in place without jumping to the top.
const renderView = ({ moved = true } = {}) => {
  const { view, known } = parseHash(location.hash);
  if (!known && location.hash && location.hash !== "#") globalThis.history.replaceState(null, "", `#${START_VIEW}`);
  const changed = view !== currentView;
  currentView = view;
  for (const name of VIEWS) {
    const section = $(`view-${name}`);
    section.hidden = name !== view;
    if (name !== view) continue;
    section.replaceChildren();
    RENDERERS[name].render(section, { lang, t, prefs, savePrefs: () => savePreferences(storage, prefs) });
  }
  document.title = documentTitle(view, t);
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === view) {
      link.setAttribute("aria-current", "page");
      link.scrollIntoView?.({ block: "nearest", inline: "center" });
    } else link.removeAttribute("aria-current");
  }
  if (moved && changed) {
    scrollTo(0, 0);
    const heading = $(`view-${view}`).querySelector("h1, h2");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }
};

const setLanguage = (code) => {
  if (!LANGUAGES.includes(code) || code === lang) return;
  lang = code;
  prefs.language = lang;
  savePreferences(storage, prefs);
  applyStatic();
  renderView({ moved: false });
};

const boot = async () => {
  await Promise.all(LANGUAGES.map((code) => loadLocale(code).catch((error) => console.error(`Locale ${code} failed`, error))));
  lang = pickLanguage({
    stored: prefs.language,
    navigatorLanguages: navigator.languages?.length ? navigator.languages : [navigator.language],
  });
  applyStatic();
  $("to-english").addEventListener("click", () => setLanguage(FALLBACK_LANGUAGE));
  addEventListener("hashchange", () => renderView());
  renderView({ moved: false });
};

boot();
