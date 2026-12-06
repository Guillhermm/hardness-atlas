import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { El, installDom } from "./fake-dom.js";

installDom();
const { HINT_FADE_MS, HINT_MS, createHint } = await import("../js/hint.js");
const { LANGUAGES, loadLocale, translate } = await import("../js/i18n.js");

const fakeTimers = () => {
  let now = 0;
  let id = 0;
  const pending = new Map();
  return {
    setTimeout: (fn, ms) => {
      pending.set(++id, { fn, at: now + ms });
      return id;
    },
    clearTimeout: (key) => pending.delete(key),
    now: () => now,
    tick(ms) {
      now += ms;
      for (const [key, { fn, at }] of [...pending]) {
        if (at <= now && pending.delete(key)) fn();
      }
    },
  };
};

const fakeDoc = () => ({
  hidden: false,
  listeners: {},
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); },
  fire(type) { for (const fn of this.listeners[type] ?? []) fn(); },
});

const mount = (options = {}) => {
  const timers = fakeTimers();
  const doc = fakeDoc();
  const seen = [];
  const host = new El("div");
  const hint = createHint({ text: "Each icon is a real problem.", closeLabel: "Dismiss hint", onDismiss: () => seen.push(1), timers, doc, ...options });
  host.append(hint.el);
  hint.start();
  return { hint, timers, doc, seen };
};

test("the hint is a status message with its text and a labeled close button", () => {
  const { hint } = mount();
  assert.equal(hint.el.attrs.role, "status");
  assert.match(hint.el.textContent, /Each icon is a real problem\./);
  const [close] = hint.el.find((el) => el.tag === "button");
  assert.equal(close.attrs["aria-label"], "Dismiss hint");
});

test("it closes by itself after the full time, fades out, and counts as seen once", () => {
  const { hint, timers, seen } = mount();
  timers.tick(HINT_MS - 1);
  assert.ok(hint.isOpen());
  timers.tick(1);
  assert.ok(!hint.isOpen());
  assert.deepEqual(seen, [1]);
  assert.ok(hint.el.classList.contains("leaving"));
  assert.notEqual(hint.el.isConnected, false, "still fading");
  timers.tick(HINT_FADE_MS);
  assert.equal(hint.el.isConnected, false);
  hint.dismiss();
  assert.deepEqual(seen, [1]);
});

test("the close button dismisses it; under reduced motion it goes at once", () => {
  const { hint, seen } = mount({ reduced: true });
  hint.el.find((el) => el.tag === "button")[0].click();
  assert.deepEqual(seen, [1]);
  assert.equal(hint.el.isConnected, false);
});

test("pointer over it, focus inside it or a hidden tab pause the count, which resumes from where it stopped", () => {
  for (const [enter, leave] of [["pointerenter", "pointerleave"], ["focusin", "focusout"]]) {
    const { hint, timers } = mount();
    timers.tick(HINT_MS - 1000);
    hint.el.dispatch(enter);
    timers.tick(HINT_MS * 3);
    assert.ok(hint.isOpen(), enter);
    hint.el.dispatch(leave);
    timers.tick(999);
    assert.ok(hint.isOpen(), leave);
    timers.tick(1);
    assert.ok(!hint.isOpen(), `${leave}: closes when the time left runs out`);
  }
  const { hint, timers, doc } = mount();
  timers.tick(4000);
  doc.hidden = true;
  doc.fire("visibilitychange");
  timers.tick(HINT_MS * 3);
  assert.ok(hint.isOpen());
  doc.hidden = false;
  doc.fire("visibilitychange");
  timers.tick(HINT_MS - 4001);
  assert.ok(hint.isOpen());
  timers.tick(1);
  assert.ok(!hint.isOpen());
  assert.equal(doc.listeners.visibilitychange.length, 0, "the listener goes with the hint");
});

test("pointer and focus together hold the count until both have left", () => {
  const { hint, timers } = mount();
  hint.el.dispatch("pointerenter");
  hint.el.dispatch("focusin");
  hint.el.dispatch("pointerleave");
  timers.tick(HINT_MS * 2);
  assert.ok(hint.isOpen());
  hint.el.dispatch("focusout");
  timers.tick(HINT_MS);
  assert.ok(!hint.isOpen());
});

test("a bar drains over the same time and freezes while the count is paused", () => {
  const { hint, timers } = mount();
  const [bar] = hint.el.find((el) => (el.attrs.class ?? "").split(" ").includes("hint-time"));
  assert.equal(bar.attrs["aria-hidden"], "true");
  assert.equal(bar.style["--hint-ms"], `${HINT_MS}ms`);
  assert.ok(bar.classList.contains("run"));
  assert.ok(!bar.classList.contains("paused"));
  hint.el.dispatch("pointerenter");
  assert.ok(bar.classList.contains("run") && bar.classList.contains("paused"), "frozen, not refilled");
  hint.el.dispatch("pointerleave");
  assert.ok(!bar.classList.contains("paused"));
  timers.tick(HINT_MS);
  assert.ok(bar.classList.contains("run"), "stays drained while the hint fades out");
});

test("destroy takes it away without counting it as seen", () => {
  const { hint, timers, seen } = mount();
  hint.destroy();
  timers.tick(HINT_MS * 2);
  assert.deepEqual(seen, []);
  assert.equal(hint.el.isConnected, false);
});

test("the hint never takes space in the layout, and its motion stops under reduced motion", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.hint \{ position: absolute;/);
  assert.match(css, /\.hint-time\.run \{ animation: hint-time var\(--hint-ms\) linear forwards; \}/);
  assert.match(css, /\.hint-time\.paused \{ animation-play-state: paused; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\n  \.hint \{ animation:/);
  assert.doesNotMatch(css, /\.got-it|\.intro \{/);
});

test("every language has the hint text and its close label, and the old Got it is gone", async () => {
  for (const code of LANGUAGES) {
    await loadLocale(code);
    for (const key of ["ui.map.intro", "ui.map.hintClose"]) assert.notEqual(translate(code, key), key, `${code} ${key}`);
    assert.throws(() => translate(code, "ui.map.gotIt"), /Missing translation key/, code);
  }
});
