export const NARROW_QUERY = "(max-width: 44rem)";
// Height of the sticky header the field must not hide under.
export const TOP_INSET_REM = 4.5;

// A rect is "already visible" when all of it sits between the header and the bottom of the viewport.
export const isVisible = (rect, viewportHeight, topInset) => rect.top >= topInset && rect.bottom <= viewportHeight;

// On a phone the field sits far below the buttons that drive it, so a press scrolls it into view unless it is already there.
export const shouldReveal = ({ narrow, rect, viewportHeight, topInset }) => Boolean(narrow) && !isVisible(rect, viewportHeight, topInset);

export const revealField = (el, win = globalThis) => {
  if (!el?.getBoundingClientRect || !win.matchMedia?.(NARROW_QUERY).matches) return;
  const rem = Number.parseFloat(win.getComputedStyle?.(win.document.documentElement).fontSize) || 16;
  if (!shouldReveal({ narrow: true, rect: el.getBoundingClientRect(), viewportHeight: win.innerHeight, topInset: TOP_INSET_REM * rem })) return;
  const reduced = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView?.({ block: "center", behavior: reduced ? "auto" : "smooth" });
};
