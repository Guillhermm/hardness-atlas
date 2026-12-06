import { FALLBACK_LANGUAGE, LANGUAGES, createLanguageSwitch, ensureLocale, languageName, pickLanguage, translateOr } from "./i18n.js";
import { createAbout } from "./about.js";
import { createGlossary } from "./glossary.js";
import { enhanceDisclosures } from "./disclosure.js";
import { createMenu } from "./menu.js";
import { browserStorage, loadPreferences, savePreferences, setTheme } from "./preferences.js";
import { ROUTE_EVENT, VIEWS, parseLocation } from "./router.js";
import { requestTwins } from "./selection.js";
import { DARK_QUERY, applyTheme, createSettings, watchSystemTheme } from "./settings.js";
import { canonicalUrl, documentTitle, isRouteClick, pageDescription } from "./shell.js";

// Views load on demand: the start view's modules are preloaded from index.html, the rest arrive when visited.
const RENDERERS = {
  map: () => import("./views/map.js"),
  growth: () => import("./views/growth.js"),
  check: () => import("./views/check.js"),
  history: () => import("./views/history.js"),
  impact: () => import("./views/impact.js"),
};

const $ = (id) => document.getElementById(id);
const storage = browserStorage();
const prefs = loadPreferences(storage);
applyTheme(document, prefs.theme);
let lang = FALLBACK_LANGUAGE;
let currentView = null;

const t = (key, params, fallback = key) => translateOr(lang, key, fallback, params);

const applyStatic = () => {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n, {}, el.textContent);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria, {}, el.getAttribute("aria-label")));
};

// `moved` is true when the view changed, so a language switch re-renders in place without jumping to the top.
let renderSeq = 0;
const renderView = async ({ moved = true } = {}) => {
  const { view, twins, path } = parseLocation(location);
  if (twins) requestTwins();
  if (path !== location.pathname || location.hash) globalThis.history.replaceState(null, "", `${path}${location.search}`);
  const seq = ++renderSeq;
  let renderer;
  try {
    renderer = await RENDERERS[view]();
  } catch (error) {
    console.error(`View ${view} failed to load`, error);
    return;
  }
  if (seq !== renderSeq) return;
  const changed = view !== currentView;
  currentView = view;
  for (const name of VIEWS) {
    const section = $(`view-${name}`);
    section.hidden = name !== view;
    if (name !== view) continue;
    section.replaceChildren();
    renderer.render(section, { lang, t, prefs, savePrefs: () => savePreferences(storage, prefs) });
  }
  document.title = documentTitle(view, t);
  document.querySelector('meta[name="description"]')?.setAttribute("content", pageDescription(view, t));
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonicalUrl(view));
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

const setLanguage = createLanguageSwitch({
  load: ensureLocale,
  current: () => lang,
  apply: (code) => {
    lang = code;
    prefs.language = lang;
    savePreferences(storage, prefs);
    applyStatic();
    renderView({ moved: false });
  },
});

enhanceDisclosures();

createAbout({ trigger: $("about"), t: (key, params) => t(key, params) });

createGlossary({ trigger: $("glossary"), t: (key, params) => t(key, params), getLang: () => lang });

createMenu({ trigger: $("menu"), t: (key, params) => t(key, params), getView: () => currentView });

createSettings({
  gear: $("settings"),
  t: (key, params) => t(key, params),
  languages: LANGUAGES,
  getLanguage: () => lang,
  setLanguage: (code) => setLanguage(code),
  nameOf: languageName,
  getTheme: () => prefs.theme ?? "system",
  setTheme: (theme) => {
    setTheme(prefs, theme);
    savePreferences(storage, prefs);
    applyTheme(document, prefs.theme);
  },
});

watchSystemTheme(globalThis.matchMedia?.(DARK_QUERY), () => prefs.theme ?? "system", (dark) => applyTheme(document, prefs.theme, dark));

const boot = async () => {
  lang = pickLanguage({
    stored: prefs.language,
    navigatorLanguages: navigator.languages?.length ? navigator.languages : [navigator.language],
  });
  try {
    await ensureLocale(lang);
  } catch (error) {
    console.error(`Locale ${lang} failed`, error);
    lang = FALLBACK_LANGUAGE;
    await ensureLocale(lang).catch((e) => console.error(`Locale ${lang} failed`, e));
  }
  applyStatic();
  addEventListener(ROUTE_EVENT, () => renderView());
  addEventListener("popstate", () => dispatchEvent(new Event(ROUTE_EVENT)));
  // Same-origin links to a view change the address without a page load; anything else is left to the browser.
  document.addEventListener("click", (event) => {
    const link = isRouteClick(event, location);
    if (!link) return;
    event.preventDefault();
    if (link.pathname === location.pathname) return;
    globalThis.history.pushState(null, "", link.pathname);
    dispatchEvent(new Event(ROUTE_EVENT));
  });
  renderView({ moved: false });
};

boot();
