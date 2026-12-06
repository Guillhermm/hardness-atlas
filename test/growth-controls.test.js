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

test("on the real scale both axes follow the slider: every curve ends at the right edge, inside the plot", () => {
  const root = mount("en", { classN: 10 });
  scaleSwitch(root).children[1].click();
  const layout = growth.classLayout(640, 400);
  const right = layout.m.left + layout.plotW;
  const bottom = layout.m.top + layout.plotH;
  const paths = byClass(root, "cg-path");
  const last = (path) => path.attrs.points.split(" ").at(-1).split(",").map(Number);
  paths.forEach((path, i) => {
    const xs = path.attrs.points.split(" ").map((pt) => Number(pt.split(",")[0]));
    assert.ok(xs.length > 100, `curve ${i} is sampled densely`);
    assert.ok(Math.max(...xs) <= right + 0.05, `curve ${i} runs to n = 10 and no further`);
    const [x, y] = last(path);
    assert.equal(x, right);
    assert.ok(y >= layout.m.top && y <= bottom + 0.1, `curve ${i} ends inside the plot`);
  });
  const dots = byClass(root, "cg-marker-dot");
  assert.ok(Math.abs(last(paths[6])[1] - Number(dots[6].attrs.cy)) < 0.1, "the marker sits on the end of n!");
  slider(root).value = "20";
  slider(root).dispatch("input");
  assert.ok(paths[5].attrs.points.split(" ").length > 100);
  assert.ok(bottom - last(paths[5])[1] < 1, "2ⁿ at n = 20 is flat against the bottom");
  assert.ok(last(paths[6])[1] - layout.m.top < 0.15 * layout.plotH, "n! reaches the top");
});

test("at rest exactly one set of gridlines is drawn, all at full opacity, after any move, scale switch or zoom", () => {
  const root = mount("en", { classN: 10 });
  const ticksOf = () => root.find((el) => el.tag === "g" && el.isConnected && el.children.some((c) => (c.attrs.class ?? "") === "cg-tick"));
  const check = (what) => {
    const groups = ticksOf();
    assert.ok(groups.length > 0, what);
    for (const g of groups) assert.equal(g.attrs.opacity, "1.000", `${what}: ${g.textContent}`);
    const y = groups.filter((g) => g.children.length === 2).map((g) => g.textContent);
    assert.equal(new Set(y).size, y.length, `${what}: no label twice`);
  };
  check("log");
  scaleSwitch(root).children[1].click();
  check("real n = 10");
  for (const n of [3, 7, 13, 18, 20]) {
    slider(root).value = String(n);
    slider(root).dispatch("input");
    check(`real n = ${n}`);
  }
  zoomGroup(root).children[0].click();
  check("zoomed");
  scaleSwitch(root).children[0].click();
  check("back to log");
  assert.deepEqual(ticksOf().filter((g) => g.children.length === 2).map((g) => g.textContent), ["1", "10⁶", "10¹²", "10¹⁸"]);
});

test("the x axis labels follow the right edge on the real scale", () => {
  const root = mount("en", { classN: 20 });
  const xs = () => root.find((el) => el.tag === "g" && el.isConnected && el.children.length === 1 && (el.children[0].attrs.class ?? "") === "cg-tick").map((g) => g.textContent).sort((a, b) => a - b);
  assert.deepEqual(xs(), ["1", "5", "10", "15", "20"]);
  scaleSwitch(root).children[1].click();
  slider(root).value = "5";
  slider(root).dispatch("input");
  assert.deepEqual(xs(), ["1", "2", "3", "4", "5"]);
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
  for (let i = 0; i < 20; i++) zoomIn.click();
  assert.notEqual(paths[2].attrs.points, flat, "at the deepest zoom O(n) has left the floor");
  assert.equal(zoomIn.attrs["aria-disabled"], "true", "stops before the floor");
  slider(root).value = "5";
  slider(root).dispatch("input");
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["true", "false", "false"], "at n = 5 only one zoom level fits above the floor, so the deep zoom is pulled back to it");
  slider(root).value = "20";
  slider(root).dispatch("input");
  assert.deepEqual([zoomIn, zoomOut, zoomReset].map((b) => b.attrs["aria-disabled"]), ["false", "false", "false"]);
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

test("a scale change fades the old gridlines out and the new ones in with the tween, and leaves one set", () => {
  let clock = 0;
  const queue = [];
  const host = h("div");
  const motion = { reduced: () => false, now: () => clock, raf: (fn) => queue.push(fn), cancel: () => {}, duration: 400 };
  const chart = growth.drawClassChart(host, ctxFor("en"), 10, { motion });
  const yGroups = () => host.find((el) => el.tag === "g" && el.isConnected && el.children.length === 2 && (el.children[1].attrs.class ?? "") === "cg-tick");
  const opacityOf = (text) => Number(yGroups().find((g) => g.textContent === text).attrs.opacity);
  assert.ok(yGroups().every((g) => g.attrs.opacity === "1.000"));
  chart.setScale("linear");
  clock = 100;
  queue.shift()();
  const old = opacityOf("10¹⁸");
  const fresh = opacityOf("0");
  assert.ok(old > 0.05 && old < 0.95, "the old set is mid-fade");
  assert.ok(Math.abs(old + fresh - 1) < 1e-6, "out and in move together, on the same progress");
  clock = 1000;
  queue.shift()();
  assert.ok(yGroups().every((g) => g.attrs.opacity === "1.000"));
  assert.equal(yGroups().some((g) => g.textContent === "10¹⁸"), false, "the log gridlines are gone");
});
