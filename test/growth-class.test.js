import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { CLASS_CURVES, CLASS_N_DEFAULT, CLASS_N_MAX, CLASS_N_MIN } from "../js/growth-math.js";
import { loadPreferences, setClassN } from "../js/preferences.js";
import { byClass, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const growth = await import("../js/views/growth.js");

const ctxFor = (lang = "en", prefs = {}) => ({ lang, t: (key, params) => translate(lang, key, params), prefs, savePrefs() { this.saved = true; } });
const mount = (ctx) => {
  const root = h("section");
  growth.render(root, ctx);
  return root;
};
const sliderOf = (root) => root.find((el) => el.attrs.id === "cls-n-slider")[0];
const move = (slider, n) => {
  slider.value = String(n);
  slider.dispatch("input");
};

test("class slider is a native range from CLASS_N_MIN to CLASS_N_MAX with a name and a label, in en, pt and es", () => {
  for (const lang of LANGUAGES) {
    const root = mount(ctxFor(lang, { classN: CLASS_N_MIN }));
    const slider = sliderOf(root);
    assert.equal(slider.attrs.type, "range");
    assert.deepEqual([slider.attrs.min, slider.attrs.max, slider.attrs.step], [String(CLASS_N_MIN), String(CLASS_N_MAX), "1"], lang);
    assert.equal(slider.attrs["aria-label"], translate(lang, "ui.views.growth.cls.sliderName"), lang);
    assert.ok(slider.attrs["aria-label"].length > 3, lang);
    assert.equal(root.find((el) => el.tag === "label" && el.attrs.for === "cls-n-slider").length, 1, lang);
    assert.ok(translate(lang, "ui.views.growth.cls.sliderHint").length > 5, lang);
    assert.match(translate(lang, "ui.views.growth.cls.announce", { n: "7", values: "x" }), /7.*x/, lang);
  }
});

test("classLayout and classMarker put the marker on the scale: left edge at n = 1, right edge at n = 20", () => {
  const layout = growth.classLayout(640, 340);
  assert.equal(layout.x(CLASS_N_MIN), layout.m.left);
  assert.equal(layout.x(CLASS_N_MAX), layout.m.left + layout.plotW);
  assert.equal(layout.y(0), layout.m.top + layout.plotH);
  assert.equal(layout.y(layout.top), layout.m.top);
  const mid = growth.classMarker(layout, 10.5);
  assert.ok(Math.abs(mid.x - (layout.m.left + layout.plotW / 2)) < 1e-9);
  assert.deepEqual(mid.dots.map((d) => d.id), CLASS_CURVES.map((c) => c.id));
  const at20 = growth.classMarker(layout, 20);
  const top = layout.m.top + layout.plotH - (CLASS_CURVES[6].log10(20) / layout.top) * layout.plotH;
  assert.ok(Math.abs(at20.dots[6].y - top) < 1e-9, "n! at 20 sits where the curve ends");
  const ys = at20.dots.map((d) => d.y);
  assert.deepEqual([...ys].sort((a, b) => b - a), ys, "faster growth is never lower on the chart");
});

test("classValues at n = 12 reuse the table formulas and formatting", () => {
  const values = growth.classValues("en", 12);
  const text = Object.fromEntries(values.map((v) => [v.id, v.text]));
  assert.deepEqual(text, {
    o1: "1", "o-log-n": "3.58", "o-n": "12", "o-n-log-n": "43", "o-n-squared": "144", "o-two-to-n": "4,096", "o-n-factorial": "4.79 × 10⁸",
  });
  assert.equal(growth.classValues("en", 20)[6].text, "2.43 × 10¹⁸");
});

test("moving the slider moves the marker and the live column, with no second readout; n is remembered", () => {
  const ctx = ctxFor("en", { classN: CLASS_N_DEFAULT });
  const root = mount(ctx);
  const slider = sliderOf(root);
  assert.equal(slider.attrs.value, String(CLASS_N_DEFAULT));
  const line = root.find((el) => (el.attrs.class ?? "") === "cg-marker-line")[0];
  const dots = byClass(root, "cg-marker-dot");
  assert.equal(dots.length, 7);
  const before = line.attrs.x1;
  move(slider, 12);
  assert.notEqual(line.attrs.x1, before);
  const layout = growth.classLayout(640, 340);
  assert.equal(line.attrs.x1, layout.x(12).toFixed(2));
  assert.equal(dots[6].attrs.cy, growth.classMarker(layout, 12).dots[6].y.toFixed(2));
  const live = byClass(root, "live");
  assert.equal(live[0].textContent, "n = 12");
  assert.equal(live[live.length - 1].textContent, "4.79 × 10⁸");
  assert.equal(byClass(root, "cls-readout").length, 0);
  const [first, second] = byClass(root, "cls")[0].childNodes;
  assert.match(first.attrs.class, /cls-ctl/, "the slider sits above the chart");
  assert.equal(second.attrs.class, "cg-host");
  assert.equal(root.find((el) => el.tag === "output" && el.attrs.for === "cls-n-slider")[0].textContent, "12");
  assert.equal(ctx.prefs.classN, 12);
  assert.equal(ctx.saved, true);
  const again = mount(ctxFor("en", ctx.prefs));
  assert.equal(sliderOf(again).attrs.value, "12");
});

test("the spoken readout is polite, hidden and throttled to the last value", async () => {
  const root = mount(ctxFor());
  const live = root.find((el) => el.attrs["aria-live"] === "polite")[0];
  assert.match(live.attrs.class, /visually-hidden/);
  assert.equal(live.textContent, "");
  const slider = sliderOf(root);
  for (const n of [3, 4, 5, 6]) move(slider, n);
  assert.equal(live.textContent, "", "nothing is spoken while the burst runs");
  await new Promise((resolve) => setTimeout(resolve, growth.LIVE_MS + 60));
  assert.match(live.textContent, /^With n = 6: O\(1\) 1, O\(log n\) 2\.58, O\(n\) 6, O\(n log n\) 15\.5, O\(n²\) 36, O\(2ⁿ\) 64, O\(n!\) 720\.$/);
});

test("classN preference accepts whole numbers inside the slider bounds only", () => {
  const load = (json) => loadPreferences({ getItem: () => json }, LANGUAGES);
  assert.deepEqual(load('{"classN":7}'), { classN: 7 });
  for (const bad of ["0", "21", "7.5", '"7"', "null", "[7]"]) assert.deepEqual(load(`{"classN":${bad}}`), {}, bad);
  const prefs = {};
  setClassN(prefs, 20);
  assert.equal(prefs.classN, 20);
  assert.throws(() => setClassN(prefs, 21), /out of range/);
});

test("a line in the label column splits polynomial from exponential, with room on both sides", () => {
  assert.deepEqual(CLASS_CURVES.map(growth.curveKind), ["poly", "poly", "poly", "poly", "poly", "hot", "hot"]);
  const { ys, divider } = growth.splitLabels([300, 280, 260, 240, 220, 210, 50], 20, 44);
  assert.equal(ys[5], 176);
  assert.equal(ys[6], 50);
  assert.equal(divider, 198);
  assert.ok(ys[4] - divider >= 20 && divider - ys[5] >= 20);
  const root = mount(ctxFor("en", { classN: CLASS_N_DEFAULT }));
  assert.equal(root.find((el) => /cg-curve poly/.test(el.attrs.class ?? "")).length, 5);
  assert.equal(byClass(root, "cg-split").length, 1);
  assert.equal(byClass(root, "cg-legend").length, 0);
  for (const lang of ["en", "pt", "es"]) for (const key of ["poly", "expo"]) {
    const k = `ui.views.growth.cls.${key}`;
    assert.notEqual(translate(lang, k), k, `${lang} ${key}`);
  }
});
