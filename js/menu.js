import { h } from "./dom.js";
import { createModal } from "./modal.js";
import { ROUTE_EVENT, VIEWS, hrefFor } from "./router.js";

export const PHONE_QUERY = "(max-width: 44rem)";
export const MENU_FADE_MS = 400;

// The phone menu: a full-screen layer with the five views as large entries. It is the modal with its footer dropped,
// so the focus trap, the capture-phase Escape and the focus return come from js/modal.js.
// options: trigger (the hamburger), t, getView (the current view name).
export const createMenu = ({ trigger, t, getView }) => {
  let menu = null;

  const entries = () => VIEWS.map((view, i) => h("a", {
    href: hrefFor(view),
    class: "menu-link",
    "aria-current": view === getView() ? "page" : null,
    onclick: () => menu.close(),
  }, h("i", { "aria-hidden": "true" }, String(i + 1).padStart(2, "0")), h("span", {}, t(`ui.nav.${view}`))));

  menu = createModal({
    trigger,
    id: "menu",
    className: "menu",
    scrimClass: "menu-scrim",
    footer: false,
    lockScroll: true,
    fadeMs: MENU_FADE_MS,
    title: () => t("ui.menu.title"),
    closeLabel: () => t("ui.menu.close"),
    doneLabel: () => t("ui.menu.close"),
    body: () => h("nav", { class: "menu-nav", "aria-label": t("ui.nav.label") }, entries()),
  });

  // Rotating to a wide screen hides the hamburger, so the layer must not stay behind.
  const wide = globalThis.matchMedia?.(PHONE_QUERY);
  wide?.addEventListener?.("change", (event) => { if (!event.matches) menu.close(); });
  // Back and forward change the view without a menu link, so the menu must not stay over the new view.
  globalThis.addEventListener?.(ROUTE_EVENT, () => menu.close());

  return menu;
};
