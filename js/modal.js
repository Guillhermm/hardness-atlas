import { h } from "./dom.js";
import { closeIcon } from "./icons.js";

const FADE_MS = 200;
const SCROLL_LOCK = "scroll-locked";

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Tab inside a modal: where focus must jump to, or null when the browser can move it by itself.
// index is the position of the focused element among the focusable ones, -1 when focus is outside.
export const trapTarget = (count, index, shift) => {
  if (count <= 0) return null;
  if (index < 0) return shift ? count - 1 : 0;
  if (!shift && index === count - 1) return 0;
  if (shift && index === 0) return count - 1;
  return null;
};

const FOCUSABLE = "button:not([tabindex='-1']), a[href]";

// Keeps Tab inside `container`: call it from the container's keydown handler.
export const trapTab = (container, event) => {
  if (event.key !== "Tab") return;
  const focusable = [...container.querySelectorAll(FOCUSABLE)];
  const target = trapTarget(focusable.length, focusable.indexOf(document.activeElement), event.shiftKey);
  if (target === null) return;
  event.preventDefault();
  focusable[target].focus();
};

// The page behind a full-screen layer must not scroll.
export const lockPageScroll = (locked) => document.body.classList.toggle(SCROLL_LOCK, locked);

// options: trigger (the button that opens it), id (prefix for the title id), className, title(), closeLabel(),
// doneLabel(), body(), focus (selector of what gets focus on open; the close button when absent), footer (false drops the
// Done row), scrimClass, fadeMs (how long the closing transition runs before the layer is removed), lockScroll.
// Strings are functions so a redraw after a language switch reads the new language.
export const createModal = (options) => {
  const { trigger, id } = options;
  let scrim = null;

  const build = () => {
    const titleId = `${id}-title`;
    const closeButton = h("button", { type: "button", class: "icon-btn modal-x", "aria-label": options.closeLabel(), onclick: () => close() }, closeIcon());
    const dialog = h("div", { class: `modal ${options.className ?? ""}`.trim(), role: "dialog", "aria-modal": "true", "aria-labelledby": titleId },
      h("div", { class: "modal-head" }, h("h2", { id: titleId }, options.title()), closeButton),
      h("div", { class: "modal-body" }, options.body()),
      options.footer === false ? null : h("div", { class: "modal-foot" }, h("button", { type: "button", class: "primary", onclick: () => close() }, options.doneLabel())));
    dialog.addEventListener("keydown", (event) => trapTab(dialog, event));
    return dialog;
  };

  // Rebuilds the dialog (language changed, or a choice moved) and puts focus back on `focusSelector`.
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
    scrim = h("div", { class: `scrim ${options.scrimClass ?? ""}`.trim(), onclick: (event) => { if (event.target === scrim) close(); } });
    scrim.append(build());
    document.body.append(scrim);
    if (options.lockScroll) lockPageScroll(true);
    trigger.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKeydown, true);
    // Two frames: the first paints the hidden state so the fade and the rise have something to start from.
    requestAnimationFrame(() => requestAnimationFrame(() => scrim?.classList.add("open")));
    (scrim.querySelector(options.focus ?? ".modal-x") ?? scrim.querySelector(".modal-x"))?.focus();
  };

  const close = () => {
    if (!scrim) return;
    const leaving = scrim;
    scrim = null;
    document.removeEventListener("keydown", onKeydown, true);
    trigger.setAttribute("aria-expanded", "false");
    if (options.lockScroll) lockPageScroll(false);
    trigger.focus();
    leaving.classList.remove("open");
    if (prefersReducedMotion()) leaving.remove();
    else setTimeout(() => leaving.remove(), options.fadeMs ?? FADE_MS);
  };

  trigger.addEventListener("click", () => (scrim ? close() : open()));

  return { open, close, redraw, isOpen: () => scrim !== null };
};
