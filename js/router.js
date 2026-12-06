export const VIEWS = Object.freeze(["map", "growth", "check", "history", "impact"]);
export const START_VIEW = "map";

// Fired on window after the address changes to another view (a link click or back and forward).
export const ROUTE_EVENT = "atlas:route";

// The app's root path: "/hardness-atlas/" on GitHub Pages, "/" on the dev server. Every module sits one folder down.
export const APP_BASE = new URL("../", import.meta.url).pathname;

// Link target relative to the app root, valid from any view page since they all sit at the root: the map is the
// root itself ("./"), every other view its own name ("growth").
export const hrefFor = (view) => (view === START_VIEW ? "./" : view);

export const pathFor = (view, base = APP_BASE) => (view === START_VIEW ? base : `${base}${view}`);

// Reads a location ({ pathname, hash }) into the view it shows. `path` is the address that view should have:
// when it differs from the pathname, or a hash is present, the caller replaces the address with it.
// "/growth" is the growth view; "/" and "/map" are the map. Hash addresses from before path routing
// ("/#growth") still open their view, and "#twins" opens the map with the twin pairs in the side panel.
// Anything else lands on the map with known: false.
export const parseLocation = ({ pathname = "", hash = "" } = {}, base = APP_BASE) => {
  const decode = (s) => {
    try {
      return decodeURIComponent(String(s ?? ""));
    } catch {
      return null;
    }
  };
  const land = (view, extra = {}) => ({ view, known: true, path: pathFor(view, base), ...extra });
  const unknown = { view: START_VIEW, known: false, path: base };

  const path = String(pathname ?? "");
  if (!path.startsWith(base)) return unknown;
  const name = decode(path.slice(base.length).replace(/\.html$/, ""));
  if (name === null) return unknown;

  if (name === "" || name === "index") {
    const old = decode(String(hash ?? "").replace(/^#/, ""));
    if (old === "") return land(START_VIEW);
    if (old === "twins") return land(START_VIEW, { twins: true });
    return VIEWS.includes(old) ? land(old) : unknown;
  }
  return VIEWS.includes(name) ? land(name) : unknown;
};

export const currentView = (location = globalThis.location) => parseLocation(location ?? {}).view;
