import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { CLASS_CURVES, classFrac, classSteps, classView } from "../js/growth-math.js";
import { byClass, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const growth = await import("../js/views/growth.js");

const ctxFor = (lang = "en", prefs = {}) => ({ lang, t: (key, params) => translate(lang, key, params), prefs, savePrefs() {} });
const mount = (lang = "en", prefs = { classN: 10 }) => {
  const root = h("section");
  growth.render(root, ctxFor(lang, prefs));
  return root;
};
const scaleSwitch = (root) => byClass(root, "cg-tools")[0].children[0];
const zoomGroup = (root) => byClass(root, "cg-zoom")[0];
const slider = (root) => root.find((el) => el.attrs.id === "cls-n-slider")[0];
const chartNode = (root) => root.find((el) => el.tag === "svg" && el.attrs.role === "img")[0];
const lastY = (path) => Number(path.attrs.points.split(" ").at(-1).split(",")[1]);

test("scale toggle is the shared switch with Log and Real, log pressed first, in every language", () => {
  for (const lang of LANGUAGES) {
    const root = mount(lang);
    const sw = scaleSwitch(root);
    assert.match(sw.attrs.class, /\bswitch\b/);
    assert.equal(sw.attrs.role, "group");
    assert.equal(sw.attrs["aria-label"], translate(lang, "ui.views.growth.cls.scale.label"));
    assert.deepEqual(sw.children.map((b) => b.textContent), [translate(lang, "ui.views.growth.cls.scale.log"), translate(lang, "ui.views.growth.cls.scale.linear")]);
    assert.deepEqual(sw.children.map((b) => b.attrs["aria-pressed"]), ["true", "false"], lang);
    assert.equal(sw.attrs["data-active"], "0");
  }
});

test("a fresh render opens on the log scale, whatever the last one was left on", () => {
  scaleSwitch(mount()).children[1].click();
  assert.equal(zoomGroup(mount()).hidden, true);
});

test("the zoom buttons are hidden on the log scale, and appear with Real", () => {
  const root = mount();
  assert.equal(zoomGroup(root).hidden, true);
  scaleSwitch(root).children[1].click();
  assert.equal(zoomGroup(root).hidden, false);
  assert.deepEqual(scaleSwitch(root).children.map((b) => b.attrs["aria-pressed"]), ["false", "true"]);
  assert.equal(scaleSwitch(root).attrs["data-active"], "1");
  scaleSwitch(root).children[0].click();
  assert.equal(zoomGroup(root).hidden, true);
});

test("the caption and the chart name follow the scale", () => {
  const root = mount();
  const caption = byClass(root, "cls-cap")[0];
  assert.equal(caption.textContent, translate("en", "ui.views.growth.cls.caption"));
  assert.equal(chartNode(root).attrs["aria-label"], translate("en", "ui.views.growth.cls.chartLabel"));
  scaleSwitch(root).children[1].click();
  assert.equal(caption.textContent, translate("en", "ui.views.growth.cls.captionLinear"));
  assert.equal(chartNode(root).attrs["aria-label"], translate("en", "ui.views.growth.cls.chartLabelLinear"));
});

test("on the real scale the height follows the slider: n! leaves the top at n = 10, 2ⁿ lies flat at n = 20", () => {
  const root = mount("en", { classN: 10 });
  scaleSwitch(root).children[1].click();
  const layout = growth.classLayout(640, 400);
  const paths = byClass(root, "cg-path");
  const bottom = layout.m.top + layout.plotH;
  assert.ok(lastY(paths[6]) < layout.m.top, "n! is cut at the top");
  assert.ok(paths[6].attrs.points.split(" ").length < 20, "and does not run on past it");
  assert.equal(paths[0].attrs.points.split(" ").length, 20);
  const dots = byClass(root, "cg-marker-dot");
  assert.ok(Number(dots[6].attrs.cy) >= layout.m.top - 0.01, "the marker dot of the tallest curve is inside the chart");
  slider(root).value = "20";
  slider(root).dispatch("input");
  assert.ok(bottom - lastY(paths[5]) < 1, "2ⁿ at n = 20 is flat against the bottom");
  assert.ok(Number(dots[6].attrs.cy) >= layout.m.top - 0.01);
});

test("zoom steps in and out, aria-disabled marks the limits, and a deep zoom is pulled back when n shrinks", () => {
  const root = mount("en", { classN: 20 });
  scaleSwitch(root).children[1].click();
  const [zoomIn, zoomOut, zoomReset] = zoomGroup(root).children;
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["false", "true", "true"]);
  for (const b of [zoomIn, zoomOut, zoomReset]) assert.ok(b.attrs["aria-label"].length > 3);
  const paths = byClass(root, "cg-path");
  const flat = paths[2].attrs.points;
  zoomIn.click();
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["false", "false", "false"]);
  for (let i = 0; i < 12; i++) zoomIn.click();
  assert.notEqual(paths[2].attrs.points, flat, "at the deepest zoom O(n) has left the floor");
  assert.equal(zoomIn.attrs["aria-disabled"], "true", "stops before the floor");
  slider(root).value = "5";
  slider(root).dispatch("input");
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["true", "true", "true"], "at n = 5 the height is already at its floor, so the deep zoom is pulled back to none");
  slider(root).value = "20";
  slider(root).dispatch("input");
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["false", "true", "true"]);
});

test("back on the log scale the chart is the fixed frame again, whatever n and zoom were", () => {
  const root = mount("en", { classN: 10 });
  const paths = byClass(root, "cg-path");
  const before = paths.map((p) => p.attrs.points);
  scaleSwitch(root).children[1].click();
  zoomGroup(root).children[0].click();
  slider(root).value = "17";
  slider(root).dispatch("input");
  slider(root).value = "10";
  slider(root).dispatch("input");
  scaleSwitch(root).children[0].click();
  assert.deepEqual(paths.map((p) => p.attrs.points), before);
});

test("the chart carries a clip path and one gridline group per log tick, with no arrow", () => {
  const root = mount();
  assert.equal(root.find((el) => el.tag === "clipPath").length, 1);
  assert.equal(byClass(root, "cg-arrow").length, 0);
  assert.equal(byClass(root, "cg-tick").filter((t) => t.attrs["text-anchor"] === "end").length, 4);
});

test("labels keep clear of each other on the real scale at every n, narrow and wide", () => {
  const overlap = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  for (const [width, height] of [[960, 460], [356, 360]]) {
    const layout = growth.classLayout(width, height);
    for (let n = 1; n <= 20; n++) {
      const view = classView("linear", n, 0);
      const ends = CLASS_CURVES.map((c, i) => layout.yf(Math.max(0, Math.min(1, classFrac(view, classSteps(c, 20))))) - i * 1e-3);
      const { items, words } = growth.placeLabels(layout, { poly: "polynomial", hot: "exponential" }, ends);
      const boxes = [...items, ...words].map((it) => it.box);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b), `${width} n ${n}`)));
    }
  }
});
