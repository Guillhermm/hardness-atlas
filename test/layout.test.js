import { test } from "node:test";
import assert from "node:assert/strict";

import { LAYOUTS } from "../data/layouts.js";
import problems from "../data/problems.js";
import reductions from "../data/reductions.js";
import twins from "../data/twins.js";
import { edgeEnds } from "../js/graph.js";
import { LANDSCAPE_REM, PORTRAIT_REM, PORTRAIT_MAX_SCALE, allFit, contains, pickLayout, portraitViewBox, regionFits } from "../js/layout.js";

const DISC = 27;

test("every problem sits inside its own region of the landscape and of the portrait drawing", () => {
  assert.deepEqual(allFit(LAYOUTS.landscape), []);
  assert.deepEqual(allFit(LAYOUTS.portrait), []);
});

test("in portrait the whole icon disc stays inside its region, clear of the others", () => {
  assert.deepEqual(allFit(LAYOUTS.portrait, DISC), []);
});

test("the regions stack top to bottom in portrait: P, the gray zone, NP-complete, NP-hard, undecidable", () => {
  const y = (cls) => {
    const ys = problems.filter((p) => (cls === "undecidable" ? p.undecidable : p.cls === cls && !p.undecidable)).map((p) => LAYOUTS.portrait.pos[p.id][1]);
    return [Math.min(...ys), Math.max(...ys)];
  };
  const order = ["p", "gray", "npc", "nph", "undecidable"].map(y);
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1][1] < order[i][0], `band ${i}`);
});

test("P and the gray zone lie inside NP, NP-hard problems outside it, in both drawings", () => {
  for (const layout of Object.values(LAYOUTS)) {
    const { np, nph } = layout.shapes;
    const inside = (id) => contains(np, ...layout.pos[id]);
    for (const p of problems) {
      if (p.cls === "nph") assert.equal(inside(p.id), false, p.id);
      else assert.equal(inside(p.id), true, p.id);
      if (p.cls === "npc") assert.ok(contains(nph, ...layout.pos[p.id]), p.id);
    }
  }
});

test("the P shape and the NP shape have the same kind, so P can grow into NP", () => {
  for (const { shapes } of Object.values(LAYOUTS)) assert.equal(shapes.p.kind, shapes.np.kind);
});

test("portrait reductions and twins connect the problems at their portrait positions, and no edge crosses another icon", () => {
  const layout = LAYOUTS.portrait;
  for (const r of [...reductions, ...twins.map((t) => ({ from: t.a, to: t.b }))]) {
    const e = edgeEnds(r.from, r.to, layout);
    const [ax, ay] = layout.pos[r.from];
    const [bx, by] = layout.pos[r.to];
    assert.ok(Math.hypot(e.x1 - ax, e.y1 - ay) < Math.hypot(bx - ax, by - ay));
  }
  for (const r of reductions) {
    const [ax, ay] = layout.pos[r.from];
    const [bx, by] = layout.pos[r.to];
    for (const p of problems) {
      if (p.id === r.from || p.id === r.to) continue;
      const [x, y] = layout.pos[p.id];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      assert.ok(Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) > DISC + 4, `${r.from} -> ${r.to} crosses ${p.id}`);
    }
  }
});

test("the layout is portrait below 40rem, landscape from 41rem, and keeps its pick in between", () => {
  const px = (rem) => rem * 16;
  assert.equal(PORTRAIT_REM, 40);
  assert.equal(LANDSCAPE_REM, 41);
  assert.equal(pickLayout(px(24), 16), "portrait");
  assert.equal(pickLayout(px(39.9), 16, "landscape"), "portrait");
  assert.equal(pickLayout(px(40.5), 16, "landscape"), "landscape");
  assert.equal(pickLayout(px(40.5), 16, "portrait"), "portrait");
  assert.equal(pickLayout(px(41), 16, "portrait"), "landscape");
  assert.equal(pickLayout(px(90), 16, "portrait"), "landscape");
  assert.equal(pickLayout(390, 16), "portrait", "a 390 px phone");
  assert.equal(pickLayout(360, 20), "portrait", "a larger root font counts in rem");
  assert.equal(pickLayout(0, 16, "portrait"), "portrait", "an unmeasured box keeps the current drawing");
});

test("the portrait viewBox is the whole drawing, widened and centered only past the scale cap", () => {
  const { width, height } = LAYOUTS.portrait;
  assert.equal(portraitViewBox(0), `0 0 ${width} ${height}`);
  assert.equal(portraitViewBox(360), `0 0 ${width} ${height}`);
  const [x, y, w, h] = portraitViewBox(640).split(" ").map(Number);
  assert.equal(y, 0);
  assert.equal(h, height);
  assert.ok(Math.abs(640 / w - PORTRAIT_MAX_SCALE) < 0.01);
  assert.ok(Math.abs(x + w / 2 - width / 2) < 0.01);
});

test("regionFits rejects a problem moved into the wrong region", () => {
  const layout = { shapes: LAYOUTS.portrait.shapes, pos: { sat: LAYOUTS.portrait.pos.sorting } };
  assert.equal(regionFits(layout, problems.find((p) => p.id === "sat")), false);
});
