import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { countText } from "../js/stage.js";
import { Field, GL_MAX_BITS, capBits, cellOf, extent, parseColor, spread } from "../js/field.js";

for (const code of LANGUAGES) await loadLocale(code);
const t = (lang) => (key, params) => translate(lang, key, params);

test("countText writes exact counts below a quadrillion and a power of ten above", () => {
  assert.equal(countText("en", 1024), "1,024");
  assert.equal(countText("en", 2 ** 20), "1,048,576");
  assert.match(countText("en", 2 ** 64), /1\.84 × 10¹⁹/);
});

test("cellOf deinterleaves the bits of a candidate: even bits go to x, odd bits to y", () => {
  assert.deepEqual(cellOf(0), [0, 0]);
  assert.deepEqual(cellOf(1), [1, 0]);
  assert.deepEqual(cellOf(2), [0, 1]);
  assert.deepEqual(cellOf(3), [1, 1]);
  assert.deepEqual(cellOf(0b1101), [0b11, 0b10]);
});

test("spread opens a gap after every block of 4, 16, 64 and 256 cells and never reorders", () => {
  assert.equal(spread(0), 0);
  assert.equal(spread(3), 3);
  assert.ok(spread(4) - spread(3) > 1);
  let last = -1;
  for (let c = 0; c < 600; c++) {
    assert.ok(spread(c) > last);
    last = spread(c);
  }
});

test("extent splits the bits between the two axes, x taking the odd one", () => {
  const e = extent(5);
  assert.equal(e.xBits, 3);
  assert.equal(e.yBits, 2);
  assert.ok(e.w > e.h);
  assert.equal(extent(4).xBits, extent(4).yBits);
});

test("capBits stays within one dot per device pixel and the backend limit", () => {
  assert.equal(capBits({ cssW: 4000, cssH: 4000, dpr: 2, backend: "gl", weak: false }), GL_MAX_BITS);
  assert.equal(capBits({ cssW: 4000, cssH: 4000, dpr: 2, backend: "2d", weak: false }), 16);
  assert.equal(capBits({ cssW: 4000, cssH: 4000, dpr: 2, backend: "2d", weak: true }), 14);
  assert.ok(capBits({ cssW: 100, cssH: 100, dpr: 1, backend: "gl", weak: false }) < 11);
  assert.equal(capBits({ cssW: 0, cssH: 0, dpr: 1, backend: "gl", weak: false }), 1);
});

test("parseColor reads hex, rgb and rgba, and falls back to opaque black", () => {
  assert.deepEqual(parseColor("#FF0000"), [1, 0, 0, 1]);
  assert.deepEqual(parseColor("rgb(255, 255, 255)"), [1, 1, 1, 1]);
  assert.deepEqual(parseColor("rgba(0, 0, 255, 0.5)"), [0, 0, 1, 0.5]);
  assert.deepEqual(parseColor(""), [0, 0, 0, 1]);
});

test("Field.dispose releases the WebGL context and leaves nothing to draw", () => {
  let lost = 0;
  const field = Object.create(Field.prototype);
  field.gl = { getExtension: (name) => (name === "WEBGL_lose_context" ? { loseContext: () => { lost += 1; } } : null) };
  field.backend = "gl";
  field.dispose();
  assert.equal(lost, 1);
  assert.equal(field.gl, null);
  assert.equal(field.backend, "none");
  field.dispose();
  assert.equal(lost, 1);
});

test("a check that interrupts the field's draw-in completes it, so no dot is left undrawn", async () => {
  const { El, installDom } = await import("./fake-dom.js");
  installDom();
  globalThis.location = { search: "" };
  globalThis.devicePixelRatio = 1;
  const queued = [];
  globalThis.requestAnimationFrame = (fn) => queued.push(fn);
  const ctx2d = new Proxy({}, { get: (target, key) => (key in target ? target[key] : () => ({ addColorStop() {} })), set: (target, key, v) => { target[key] = v; return true; } });
  const getContext = El.prototype.getContext;
  const rect = El.prototype.getBoundingClientRect;
  El.prototype.getContext = (kind) => (kind === "2d" ? ctx2d : null);
  El.prototype.getBoundingClientRect = () => ({ width: 400, height: 400, top: 0, left: 0 });
  const reveals = [];
  const setState = Field.prototype.setState;
  Field.prototype.setState = function (next = {}) {
    if (next.reveal !== undefined) reveals.push(next.reveal);
    return setState.call(this, next);
  };
  try {
    const { createStage } = await import("../js/stage.js");
    const stage = createStage({ t: t("en"), lang: "en" });
    stage.setSpec({ total: 64, bitsTotal: 6, exactCount: true, solutionDots: () => [], sentence: "" }, { animate: true });
    assert.equal(reveals.at(-1), 0, "the draw-in starts from nothing");
    stage.showThread({ candidate: 5, steps: 8, ok: true, animate: true });
    assert.equal(reveals.at(-1), 64, "interrupting it draws every dot");
  } finally {
    El.prototype.getContext = getContext;
    El.prototype.getBoundingClientRect = rect;
    Field.prototype.setState = setState;
  }
});
