import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LAYOUTS } from "../data/layouts.js";

import { fitViewBox, showEdgeLabel } from "../js/views/map.js";

const parse = (box) => box.split(" ").map(Number);

test("fitViewBox keeps the drawing centered and its aspect equal to the box", () => {
  assert.equal(fitViewBox(0, 0), "0 0 1000 640");
  assert.equal(fitViewBox(1000, 640), "0 0 1000 640");
  const [x, y, w, h] = parse(fitViewBox(1200, 600));
  assert.equal(y, 0);
  assert.equal(h, 640);
  assert.ok(Math.abs(w / h - 2) < 0.01);
  assert.ok(Math.abs(x + w / 2 - 500) < 0.01);
  const [x2, y2, w2, h2] = parse(fitViewBox(500, 500));
  assert.equal(x2, 0);
  assert.equal(w2, 1000);
  assert.ok(Math.abs(y2 + h2 / 2 - 320) < 0.01);
});

test("the map stylesheet animates the dock for 420 ms and dims the rest to 45 percent", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /transition: grid-template-columns 0\.42s cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  assert.match(css, /\.has-focus \.ic:not\(\.is-sel\):not\(\.is-rel\):not\(\.is-twin\) \{ opacity: 0\.45; \}/);
  assert.match(css, /\.scrim \{[^}]*transition: opacity 0\.2s/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \* \{ transition: none !important; \} \}/);
});

test("an edge label is kept for a long edge of the selection and skipped on a short edge or with every edge drawn", () => {
  const edge = (len) => ({ x1: 0, y1: 0, x2: len, y2: 0 });
  assert.equal(showEdgeLabel(edge(200), false), true);
  assert.equal(showEdgeLabel(edge(100), false), true);
  assert.equal(showEdgeLabel(edge(99), false), false);
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 60, y2: 70 }, false), false, "length is Euclidean: about 92 units");
  assert.equal(showEdgeLabel(edge(400), true), false);
});

test("the dock stacks below 59rem (a 23rem panel would leave the map under 36rem) and nothing scrolls sideways", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /@container \(max-width: 59rem\) \{\s*\.frame \{ height: auto; \}\s*\.dock \{[^}]*grid-template-rows: auto 0/);
  assert.doesNotMatch(css, /\.map-area \{[^}]*overflow-x/);
  assert.doesNotMatch(css, /\.map-area svg \{[^}]*min-width/);
  assert.doesNotMatch(css, /swipe-hint|data-more/);
});

test("the swipe hint and its scroll cue are gone from the view and the locales", () => {
  const view = readFileSync(new URL("../js/views/map.js", import.meta.url), "utf8");
  assert.doesNotMatch(view, /swipe|scrollCue|scrollLeft/i);
  for (const lang of ["en", "pt", "es"]) {
    assert.doesNotMatch(readFileSync(new URL(`../locales/${lang}/ui.js`, import.meta.url), "utf8"), /swipeHint/);
  }
});

test("a portrait edge label needs an edge that runs across rows, a landscape one only length", () => {
  const portrait = LAYOUTS.portrait.edgeLabel;
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 150, y2: 0 }, false, portrait), false, "sideways edges land on the discs");
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 0, y2: 44 }, false, portrait), true);
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 80, y2: 70 }, false, portrait), true);
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 80, y2: 70 }, true, portrait), false);
  assert.equal(showEdgeLabel({ x1: 0, y1: 0, x2: 150, y2: 0 }, false), true, "landscape default");
});

test("full screen grows the toolbar by the map's own growth, within 1x to 1.15x", async () => {
  const { drawingScale, fullscreenZoom } = await import("../js/views/map.js");
  assert.equal(drawingScale(1000, 640), 1);
  assert.equal(drawingScale(2000, 640), 1);
  assert.equal(drawingScale(0, 640), 0);
  assert.equal(fullscreenZoom(1, 1.1), 1.1);
  assert.equal(fullscreenZoom(0.8, 1.2), 1.15);
  assert.equal(fullscreenZoom(1, 0.9), 1);
  assert.equal(fullscreenZoom(0.5, 2), 1.15);
  assert.equal(fullscreenZoom(0, 2), 1);
  assert.equal(fullscreenZoom(1, 1.6, 1.05), 1.05);
  assert.equal(fullscreenZoom(1, 1.6, 0.9), 1);
});

test("the map toolbar's P = NP switch is as tall as the buttons beside it, and the bar keeps its padding", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.toolbar \.switch button \{ min-height: calc\(2\.5rem - 0\.25rem - 2 \* var\(--bw\)\)/);
  assert.match(css, /\.toolbar \{ padding-block: 0\.765rem; \}/);
  assert.match(css, /\.dock-host:fullscreen \.toolbar \{ zoom: var\(--fs-zoom, 1\); \}/);
});
