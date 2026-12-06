import { START_VIEW, hrefFor, parseLocation } from "./router.js";

export const SITE_URL = "https://guillhermm.github.io/hardness-atlas/";

// The map is "P vs NP | The Hardness Atlas"; the other views put their nav label first, so tabs and history entries tell them apart.
export const documentTitle = (view, t) => (view === START_VIEW ? t("ui.title") : `${t(`ui.nav.${view}`)} · ${t("ui.title")}`);

// The map is the home page and carries the site's own description; every other view has its own.
export const pageDescription = (view, t) => t(view === START_VIEW ? "ui.description" : `ui.views.${view}.description`);

export const canonicalUrl = (view) => new URL(hrefFor(view), SITE_URL).href;

// The link a plain left click on a view should follow inside the app, or null when the browser should handle it:
// modified clicks, new tabs, downloads, other origins, in-page anchors and addresses that are not a view's own.
export const isRouteClick = (event, location) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target?.closest?.("a[href]");
  if (!link || link.target || link.hasAttribute("download")) return null;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.hash || url.search) return null;
  const route = parseLocation(url);
  return route.known && route.path === url.pathname ? url : null;
};

// The map's first-visit hint shows until it is dismissed, by the visitor or by its timer; the dismissal stores
// introSeen, so it never shows again. Re-renders before that (a language switch, a visit to another view) show it again.
export const introVisible = (prefs, state) => !state.dismissed && !prefs.introSeen;

export const languageButtons = ({ languages, current, nameOf }) =>
  languages.map((code) => ({
    code,
    label: code.toUpperCase(),
    pressed: code === current,
    name: `${code.toUpperCase()}, ${nameOf(code)}`,
  }));
