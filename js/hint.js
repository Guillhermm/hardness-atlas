import { h } from "./dom.js";

export const HINT_MS = 9000;
export const HINT_DELAY_MS = 600;
export const HINT_FADE_MS = 200;

// The first-visit coach mark laid over the map. It closes by itself after `ms`, counted again in full after a pause
// (pointer over it, focus inside it, tab hidden), or through dismiss(). `onDismiss` runs once, on a real dismissal
// only: destroy() takes the hint away without counting it as seen, for a re-render or a move to another view.
// options: text, closeLabel, onDismiss, ms, reduced (no fade), timers and doc (injected by the tests).
export const createHint = ({ text, closeLabel, onDismiss, ms = HINT_MS, reduced = false, timers = globalThis, doc = globalThis.document }) => {
  let timer = null;
  let fade = null;
  let paused = 0;
  let state = "open";

  // The bar under the text drains over the time left; a pause refills it, as the count starts again in full.
  const bar = h("span", { class: "hint-time", "aria-hidden": "true" });
  bar.style.setProperty("--hint-ms", `${ms}ms`);

  const stop = () => {
    timers.clearTimeout(timer);
    timer = null;
    bar.classList.remove("run");
  };
  const run = () => {
    stop();
    if (state !== "open" || paused > 0 || doc?.hidden) return;
    // Reading the width between the two class changes restarts the CSS animation from full.
    void bar.offsetWidth;
    bar.classList.add("run");
    timer = timers.setTimeout(() => dismiss(), ms);
  };
  const pause = () => {
    paused += 1;
    stop();
  };
  const resume = () => {
    paused = Math.max(0, paused - 1);
    run();
  };
  const onVisibility = () => (doc.hidden ? stop() : run());

  const close = h("button", { type: "button", class: "hint-x", "aria-label": closeLabel, onclick: () => dismiss() }, "×");
  const el = h("div", { class: "hint", role: "status" }, h("p", {}, text), close, bar);
  el.addEventListener("pointerenter", pause);
  el.addEventListener("pointerleave", resume);
  el.addEventListener("focusin", pause);
  el.addEventListener("focusout", resume);
  doc?.addEventListener?.("visibilitychange", onVisibility);

  // The bar is left as it was, so a hint fading out does not flash a full bar.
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
    start: run,
    dismiss,
    destroy,
    isOpen: () => state === "open",
  };
};
