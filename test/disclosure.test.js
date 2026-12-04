import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { DURATION_MS, EASING, END_EVENT, enhanceDisclosures, onClick } from "../js/disclosure.js";

// A <details> with a summary and a body, rects driven by `open`, and a Web Animations stand-in that records its keyframes.
const makeDetails = () => {
  const classes = new Set();
  const events = [];
  const animations = [];
  const makeAnimation = (keyframes, options) => {
    const handlers = {};
    const a = { keyframes, options, cancelled: false, addEventListener: (type, fn) => { handlers[type] = fn; }, cancel() { a.cancelled = true; }, finish: () => handlers.finish?.() };
    animations.push(a);
    return a;
  };
  const summary = { tagName: "SUMMARY", getBoundingClientRect: () => ({ top: 10, bottom: 50, height: 40 }), closest(sel) { return sel === "summary" ? this : null; } };
  const body = { tagName: "DIV", animate: makeAnimation };
  const details = {
    tagName: "DETAILS",
    open: false,
    children: [summary, body],
    classList: { add: (...n) => n.forEach((x) => classes.add(x)), remove: (...n) => n.forEach((x) => classes.delete(x)), toggle: (n, on) => (on ? classes.add(n) : classes.delete(n)), has: (n) => classes.has(n) },
    querySelector: (sel) => (sel === "summary" ? summary : null),
    getBoundingClientRect: () => ({ top: 10, bottom: details.open ? 210 : 60, height: details.open ? 200 : 50 }),
    dispatchEvent: (event) => events.push(event),
    animate: makeAnimation,
  };
  summary.parentElement = details;
  return { details, summary, body, animations, events, classes };
};

const click = (summary) => {
  const event = { target: summary, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
  onClick(event);
  return event;
};

globalThis.getComputedStyle = () => ({ paddingBottom: "0px", borderBottomWidth: "0px" });
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };

test("opening animates the height from collapsed to full with the site easing, and fades the body in", () => {
  const { details, summary, animations, classes } = makeDetails();
  const event = click(summary);
  assert.ok(event.defaultPrevented, "the native toggle is replaced");
  assert.ok(details.open);
  const [height, fade] = animations;
  assert.deepEqual(height.keyframes, [{ height: "50px" }, { height: "200px" }]);
  assert.deepEqual(fade.keyframes, [{ opacity: 0 }, { opacity: 1 }]);
  assert.equal(height.options.duration, DURATION_MS);
  assert.equal(height.options.easing, EASING);
  assert.ok(classes.has("disclosure-run"));
});

test("opening ends with the animations removed, the run class gone and one end event", () => {
  const { details, summary, animations, events, classes } = makeDetails();
  click(summary);
  animations[0].finish();
  assert.ok(details.open);
  assert.ok(animations.every((a) => a.cancelled), "no fill left behind, so no jump at the end");
  assert.ok(!classes.has("disclosure-run"));
  assert.deepEqual(events.map((e) => [e.type, e.detail.open]), [[END_EVENT, true]]);
});

test("closing keeps the content until the animation ends, then drops the open attribute", () => {
  const { details, summary, animations, events, classes } = makeDetails();
  details.open = true;
  click(summary);
  assert.ok(details.open, "still open while it collapses");
  assert.ok(classes.has("disclosure-closing"));
  assert.deepEqual(animations[0].keyframes, [{ height: "200px" }, { height: "40px" }]);
  assert.deepEqual(animations[1].keyframes, [{ opacity: 1 }, { opacity: 0 }]);
  animations[0].finish();
  assert.ok(!details.open);
  assert.ok(!classes.has("disclosure-closing"));
  assert.deepEqual(events.map((e) => e.detail.open), [false]);
});

test("a second click mid-run turns around instead of stacking", () => {
  const { details, summary, animations, events } = makeDetails();
  click(summary);
  click(summary);
  assert.ok(animations.slice(0, 2).every((a) => a.cancelled));
  assert.deepEqual(animations[2].keyframes[1], { height: "40px" });
  animations[0].finish();
  assert.equal(events.length, 0, "the cancelled run reports nothing");
  animations[2].finish();
  assert.ok(!details.open);
  assert.equal(events.length, 1);
});

test("reduced motion leaves the native toggle alone", () => {
  const { summary, animations } = makeDetails();
  globalThis.matchMedia = () => ({ matches: true });
  try {
    const event = click(summary);
    assert.ok(!event.defaultPrevented);
    assert.equal(animations.length, 0);
  } finally {
    delete globalThis.matchMedia;
  }
});

test("a browser without the Web Animations API, and clicks outside a disclosure, are ignored", () => {
  const { details, summary } = makeDetails();
  delete details.animate;
  assert.ok(!click(summary).defaultPrevented);
  const stray = { target: { closest: () => null }, preventDefault() { throw new Error("must not run"); } };
  assert.doesNotThrow(() => onClick(stray));
});

test("one delegated listener is installed and can be removed", () => {
  const calls = [];
  const root = { addEventListener: (...a) => calls.push(["add", ...a]), removeEventListener: (...a) => calls.push(["remove", ...a]) };
  const stop = enhanceDisclosures(root);
  stop();
  assert.deepEqual(calls.map((c) => [c[0], c[1]]), [["add", "click"], ["remove", "click"]]);
  assert.equal(calls[0][2], onClick);
});

test("the stylesheets prepare the run and the marker, and Impact re-syncs when the animation ends", () => {
  const atlas = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  const impactCss = readFileSync(new URL("../css/impact.css", import.meta.url), "utf8");
  const impact = readFileSync(new URL("../js/views/impact.js", import.meta.url), "utf8");
  assert.match(atlas, /\.disclosure-run \{ overflow: hidden; \}/);
  assert.match(impactCss, /\.imp-more summary::before \{[^}]*transition: background 0\.35s cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  assert.match(impactCss, /\.imp-more\[open\]:not\(\.disclosure-closing\)/);
  assert.match(impact, /addEventListener\(END_EVENT/);
  assert.match(readFileSync(new URL("../js/main.js", import.meta.url), "utf8"), /enhanceDisclosures\(\)/);
});
