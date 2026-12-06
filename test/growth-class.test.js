import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { AXIS_TICKS, CLASS_CURVES, CLASS_N_DEFAULT, CLASS_N_MAX, CLASS_N_MIN, pos } from "../js/growth-math.js";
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
    assert.match(translate(lang, "ui.views.growth.cls.announce", { n: "7", values: "x" }), /7.*x/, lang);
  }
});

test("classLayout and classMarker put the marker on the scale: left edge at n = 1, right edge at n = 20", () => {
  const layout = growth.classLayout(640, 400);
  assert.equal(layout.x(CLASS_N_MIN), layout.m.left);
  assert.equal(layout.x(CLASS_N_MAX), layout.m.left + layout.plotW);
  assert.equal(layout.y(0), layout.m.top + layout.plotH);
  assert.equal(layout.y(layout.top), layout.m.top);
  const mid = growth.classMarker(layout, 10.5);
  assert.ok(Math.abs(mid.x - (layout.m.left + layout.plotW / 2)) < 1e-9);
  assert.deepEqual(mid.dots.map((d) => d.id), CLASS_CURVES.map((c) => c.id));
  const at20 = growth.classMarker(layout, 20);
  const ys = at20.dots.map((d) => d.y);
  assert.deepEqual([...ys].sort((a, b) => b - a), ys, "faster growth is never lower on the chart");
  for (let n = CLASS_N_MIN; n <= CLASS_N_MAX; n++) for (const d of growth.classMarker(layout, n).dots) assert.ok(d.y >= layout.m.top && d.y <= layout.m.top + layout.plotH, `no dot off the chart at n = ${n}`);
});

test("classValues at n = 12 reuse the table formulas and formatting", () => {
  const values = growth.classValues("en", 12);
  const text = Object.fromEntries(values.map((v) => [v.id, v.text]));
  assert.deepEqual(text, {
    o1: "1", "o-log-n": "3.58", "o-n": "12", "o-n-log-n": "43", "o-n-squared": "144", "o-two-to-n": "4,096", "o-n-factorial": "479,001,600",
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
  const layout = growth.classLayout(640, 400);
  assert.equal(line.attrs.x1, layout.x(12).toFixed(2));
  assert.equal(dots[6].attrs.cy, growth.classMarker(layout, 12).dots[6].y.toFixed(2), "n! at 12 sits on its own curve");
  assert.equal(dots[4].attrs.cy, growth.classMarker(layout, 12).dots[4].y.toFixed(2));
  assert.equal(byClass(root, "cg-marker-arrow").length, 0, "no arrows: every dot stays on its curve");
  const live = byClass(root, "live");
  assert.equal(live[0].textContent, "n = 12");
  assert.equal(live[live.length - 1].textContent, "479,001,600");
  assert.equal(byClass(root, "cls-readout").length, 0);
  const [first, second] = byClass(root, "cls")[0].childNodes;
  assert.match(first.attrs.class, /cls-ctl/, "the slider sits above the chart");
  assert.equal(second.attrs.class, "cg-frame", "one frame holds the controls and the chart");
  assert.deepEqual(second.childNodes.map((el) => el.attrs.class), ["cg-tools", "cg-host"], "the scale and zoom controls sit inside the frame, above the drawing");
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

test("on the log scale every curve is drawn whole: no arrow, an end dot on each of the seven, all inside the plot", () => {
  const root = mount(ctxFor("en", { classN: CLASS_N_DEFAULT }));
  assert.equal(byClass(root, "cg-arrow").length, 0);
  assert.equal(byClass(root, "cg-dot").length, 7);
  const bounds = growth.classLayout(640, 400);
  for (const dot of byClass(root, "cg-dot")) assert.ok(Number(dot.attrs.cy) >= bounds.m.top && Number(dot.attrs.cy) <= bounds.m.top + bounds.plotH + 0.05);
  for (const path of byClass(root, "cg-path")) {
    const xs = path.attrs.points.split(" ").map((pt) => Number(pt.split(",")[0]));
    assert.equal(xs[0], bounds.x(CLASS_N_MIN));
    assert.ok(Math.abs(xs.at(-1) - bounds.x(CLASS_N_MAX)) < 0.06, "every curve runs to n = 20 on the log scale");
  }
  const layout = growth.classLayout(640, 400);
  assert.ok(layout.y(CLASS_CURVES[6].log10(CLASS_N_MAX)) >= layout.m.top, "20! fits under the top of the axis");
});

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const overlap = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

test("each label sits next to its own curve end, and nothing overlaps or leaves the chart, at 960, 600 and 356", () => {
  assert.deepEqual(CLASS_CURVES.map(growth.curveKind), ["poly", "poly", "poly", "poly", "poly", "hot", "hot"]);
  for (const [width, height] of [[960, 460], [600, 400], [356, 360]]) {
    const layout = growth.classLayout(width, height);
    const { items, words, spec } = growth.placeLabels(layout, { poly: "polynomial", hot: "exponential" });
    const boxes = [...items, ...words].map((it) => it.box);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => assert.ok(!overlap(a, b), `${width}: boxes ${i} and ${i + j + 1} overlap`)));
    for (const b of boxes) {
      assert.ok(b.x1 >= 0 && b.x2 <= width && b.y1 >= 0 && b.y2 <= height, `${width}: a label leaves the chart`);
    }
    for (const it of items) {
      const reach = Math.abs(it.y - it.end.y);
      assert.ok(reach <= spec.gap * 4, `${width}: ${it.label} is ${reach.toFixed(1)} from its end`);
      assert.equal(it.leader, reach > 1.5, `${width}: ${it.label} leader`);
    }
    assert.equal(words.length, 2);
    assert.ok(layout.m.right >= spec.pad + Math.max(...items.map((it) => it.width)), `${width}: the right margin holds the labels`);
  }
});

test("the group words are the translated poly and expo strings, set in the group color, and no boxed group is left", () => {
  const root = mount(ctxFor("pt", { classN: CLASS_N_DEFAULT }));
  const words = byClass(root, "cg-word");
  assert.deepEqual(words.map((w) => w.textContent).sort(), ["exponencial", "polinomial"]);
  assert.equal(byClass(root, "cg-group").length, 0);
  assert.equal(byClass(root, "cg-label").length, 7);
  assert.equal(growth.labelBox, undefined);
  assert.equal(growth.groupLabels, undefined);
});

test("the table has a complexity and a steps column, with the chosen n under it", () => {
  const root = mount(ctxFor("en", { classN: 3 }));
  const table = root.find((el) => el.tag === "table")[0];
  const head = table.find((el) => el.tag === "th" && el.attrs.scope === "col");
  assert.deepEqual(head.map((th) => th.textContent), ["Complexity", "Steps"]);
  const caption = table.find((el) => el.tag === "caption")[0];
  assert.equal(caption.textContent, "n = 3");
  for (const row of table.find((el) => el.tag === "tr").slice(1)) assert.equal(row.children.length, 2);
  move(sliderOf(root), 19);
  assert.equal(caption.textContent, "n = 19");
  assert.equal(table.find((el) => el.tag === "tr").at(-1).children[1].textContent, "1.22 × 10¹⁷");
  assert.equal(byClass(root, "scale-note").length, 2, "the dot-row note and the by-class note");
  assert.equal(root.find((el) => el.tag === "small" && el.textContent.startsWith("Drag")).length, 0);
});

test("tab 1: every dot row carries a hairline at each axis tick, at the tick's own position", () => {
  const root = mount(ctxFor());
  const tracks = byClass(root, "track");
  assert.equal(tracks.length, 7);
  const axis = byClass(root, "tick").map((el) => el.style?.left ?? el.style?.get?.("left"));
  for (const track of tracks) {
    const lines = byClass(track, "tick-line");
    assert.equal(lines.length, AXIS_TICKS.length);
    lines.forEach((line, i) => assert.equal(line.style.left, `${pos(AXIS_TICKS[i].lg)}%`));
  }
  assert.equal(axis.length, AXIS_TICKS.length);
});

test("counts stay in full digits up to one day of work and turn red as powers past it", () => {
  assert.equal(growth.classValues("en", 16)[6].text, "20,922,789,888,000");
  assert.equal(growth.classValues("en", 16)[6].out, false);
  assert.equal(growth.classValues("en", 17)[6].text, "3.56 × 10¹⁴");
  assert.equal(growth.classValues("en", 17)[6].out, true);
  assert.ok(growth.classValues("en", 20).slice(0, 6).every((v) => !v.out), "nothing but n! leaves the day at n = 20");
  const root = mount(ctxFor("en", { classN: 16 }));
  const last = () => root.find((el) => el.tag === "tr").at(-1).children[1];
  assert.ok(!last().classList.contains("infeasible"));
  move(sliderOf(root), 17);
  assert.ok(last().classList.contains("infeasible"));
});
