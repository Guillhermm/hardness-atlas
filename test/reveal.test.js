import { test } from "node:test";
import assert from "node:assert/strict";

import { isVisible, revealField, shouldReveal } from "../js/reveal.js";

const rect = (top, bottom) => ({ top, bottom });

test("a field fully between the header and the bottom of the screen is visible", () => {
  assert.ok(isVisible(rect(100, 400), 740, 72));
  assert.ok(!isVisible(rect(50, 400), 740, 72), "under the header");
  assert.ok(!isVisible(rect(600, 900), 740, 72), "cut by the bottom");
  assert.ok(!isVisible(rect(2000, 2300), 740, 72), "far below, as on a phone");
});

test("only narrow screens reveal, and only when the field is not already in view", () => {
  const far = rect(2000, 2300);
  assert.equal(shouldReveal({ narrow: true, rect: far, viewportHeight: 740, topInset: 72 }), true);
  assert.equal(shouldReveal({ narrow: false, rect: far, viewportHeight: 740, topInset: 72 }), false);
  assert.equal(shouldReveal({ narrow: true, rect: rect(100, 400), viewportHeight: 740, topInset: 72 }), false);
});

const fakeWindow = ({ narrow, reduced, top, bottom }) => {
  const calls = [];
  const el = { getBoundingClientRect: () => rect(top, bottom), scrollIntoView: (options) => calls.push(options) };
  const win = {
    innerHeight: 740,
    document: { documentElement: {} },
    getComputedStyle: () => ({ fontSize: "16px" }),
    matchMedia: (query) => ({ matches: query.includes("max-width") ? narrow : reduced }),
  };
  return { el, win, calls };
};

test("revealField scrolls smoothly on a phone, instantly under reduced motion, and not at all on desktop or when visible", () => {
  let t = fakeWindow({ narrow: true, reduced: false, top: 2000, bottom: 2300 });
  revealField(t.el, t.win);
  assert.deepEqual(t.calls, [{ block: "center", behavior: "smooth" }]);

  t = fakeWindow({ narrow: true, reduced: true, top: 2000, bottom: 2300 });
  revealField(t.el, t.win);
  assert.deepEqual(t.calls, [{ block: "center", behavior: "auto" }]);

  t = fakeWindow({ narrow: false, reduced: false, top: 2000, bottom: 2300 });
  revealField(t.el, t.win);
  assert.equal(t.calls.length, 0);

  t = fakeWindow({ narrow: true, reduced: false, top: 150, bottom: 450 });
  revealField(t.el, t.win);
  assert.equal(t.calls.length, 0);
});

test("revealField ignores a missing element", () => {
  assert.doesNotThrow(() => revealField(null, {}));
});
