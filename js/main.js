import { FALLBACK_LANGUAGE, LANGUAGES, isReviewed, languageName, loadLocale, pickLanguage, translateOr } from "./i18n.js";
import { browserStorage, loadPreferences, savePreferences } from "./preferences.js";
import { START_VIEW, VIEWS, parseHash } from "./router.js";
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

const t = (key, params, fallback = key) => translateOr(lang, key, fallback, params);

const applyStatic = () => {
  document.documentElement.lang = lang;
  document.title = t("ui.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("ui.description"));
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n, {}, el.textContent);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria, {}, el.getAttribute("aria-label")));
  $("unreviewed").hidden = isReviewed(lang);
  $("language").value = lang;
};

const renderView = () => {
  const { view, known } = parseHash(location.hash);
  if (!known && location.hash && location.hash !== "#") globalThis.history.replaceState(null, "", `#${START_VIEW}`);
  for (const name of VIEWS) {
    const section = $(`view-${name}`);
    section.hidden = name !== view;
    if (name !== view) continue;
    section.replaceChildren();
    RENDERERS[name].render(section, {
      lang,
      t,
      prefs,
      savePrefs: () => savePreferences(storage, prefs),
    });
  }
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
};

const fillLanguages = () => {
  const select = $("language");
  select.replaceChildren(...LANGUAGES.map((code) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = languageName(code);
    return option;
  }));
};

const boot = async () => {
  await Promise.all(LANGUAGES.map((code) => loadLocale(code).catch((error) => console.error(`Locale ${code} failed`, error))));
  lang = pickLanguage({
    stored: prefs.language,
    navigatorLanguages: navigator.languages?.length ? navigator.languages : [navigator.language],
  });
  fillLanguages();
  applyStatic();
  $("language").addEventListener("change", (event) => {
    if (!LANGUAGES.includes(event.target.value)) return;
    lang = event.target.value;
    prefs.language = lang;
    savePreferences(storage, prefs);
    applyStatic();
    renderView();
  });
  addEventListener("hashchange", renderView);
  renderView();
};

boot();
