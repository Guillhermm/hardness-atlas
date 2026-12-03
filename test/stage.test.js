import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { RATE, countText, timeText } from "../js/stage.js";
import { Field, GL_MAX_BITS, capBits, cellOf, extent, parseColor, spread } from "../js/field.js";

for (const code of LANGUAGES) await loadLocale(code);
const t = (lang) => (key, params) => translate(lang, key, params);

test("countText writes exact counts below a quadrillion and a power of ten above", () => {
  assert.equal(countText("en", 1024), "1,024");
  assert.equal(countText("en", 2 ** 20), "1,048,576");
  assert.match(countText("en", 2 ** 64), /1\.84 × 10¹⁹/);
});

test("timeText assumes a billion steps a second", () => {
  assert.equal(RATE, 1e9);
  assert.equal(timeText(t("en"), "en", 0), "0 ns");
  assert.equal(timeText(t("en"), "en", 2), "2 ns");
  assert.match(timeText(t("en"), "en", 1e9 * 3600 * 24 * 365 * 10), /years/);
});

test("timeText is translated", () => {
  const steps = 2 ** 40;
  assert.notEqual(timeText(t("pt"), "pt", steps), timeText(t("en"), "en", steps));
  assert.notEqual(timeText(t("es"), "es", steps), timeText(t("en"), "en", steps));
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
