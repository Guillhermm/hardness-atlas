import { h } from "./dom.js";

export const HINT_MS = 9000;
export const HINT_DELAY_MS = 600;
export const HINT_FADE_MS = 200;

// The first-visit coach mark laid over the map. It closes by itself after `ms`, or through dismiss(). The count
// pauses while the pointer is over it, focus is inside it or the tab is hidden, and resumes from where it stopped.
// `onDismiss` runs once, on a real dismissal only: destroy() takes the hint away without counting it as seen, for a
// re-render or a move to another view.
// options: text, closeLabel, onDismiss, ms, reduced (no fade), timers (setTimeout, clearTimeout, now) and doc.
export const createHint = ({ text, closeLabel, onDismiss, ms = HINT_MS, reduced = false, timers = globalThis, doc = globalThis.document }) => {
  const now = () => timers.now?.() ?? performance.now();
  let timer = null;
  let fade = null;
  let holds = 0;
  let remaining = ms;
  let since = 0;
  let state = "open";

  // The bar under the text drains over the same time and freezes with the count.
  const bar = h("span", { class: "hint-time", "aria-hidden": "true" });
  bar.style.setProperty("--hint-ms", `${ms}ms`);

  const counting = () => state === "open" && holds === 0 && !doc?.hidden;
  const sync = () => {
    if (timer) {
      remaining -= now() - since;
      timers.clearTimeout(timer);
      timer = null;
    }
    if (counting()) {
      since = now();
      timer = timers.setTimeout(() => dismiss(), Math.max(0, remaining));
    }
    bar.classList.toggle("paused", !counting());
  };
  const start = () => {
    bar.classList.add("run");
    sync();
  };
  const pause = () => {
    holds += 1;
    sync();
  };
  const resume = () => {
    holds = Math.max(0, holds - 1);
    sync();
  };
  const onVisibility = () => sync();

  const close = h("button", { type: "button", class: "hint-x", "aria-label": closeLabel, onclick: () => dismiss() }, "×");
  const el = h("div", { class: "hint", role: "status" }, h("p", {}, text), close, bar);
  el.addEventListener("pointerenter", pause);
  el.addEventListener("pointerleave", resume);
  el.addEventListener("focusin", pause);
  el.addEventListener("focusout", resume);
  doc?.addEventListener?.("visibilitychange", onVisibility);

  // The bar is left as it was, so a hint fading out does not jump.
  const teardown = () => {
    timers.clearTimeout(timer);
    timer = null;
    doc?.removeEventListener?.("visibilitychange", onVisibility);
  };

  const destroy = () => {
    if (state === "gone") return;
    state = "gone";
    teardown();
    timers.clearTimeout(fade);
    el.remove();
  };

  const dismiss = () => {
    if (state !== "open") return;
    state = "leaving";
    teardown();
    onDismiss?.();
    if (reduced) {
      destroy();
      return;
    }
    el.classList.add("leaving");
    fade = timers.setTimeout(destroy, HINT_FADE_MS);
  };

  return {
    el,
    start,
    dismiss,
    destroy,
    isOpen: () => state === "open",
  };
};
