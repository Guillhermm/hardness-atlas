import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { fitViewBox } from "../js/views/map.js";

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
