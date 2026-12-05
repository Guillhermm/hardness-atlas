import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CONTENT, FIT, ZOOM_MAX, ZOOM_MIN, canZoomIn, canZoomOut, clampView, easeOut, isDoubleTap, isDrag, isFit, layoutMode, lerpView,
  panBy, revealPoints, viewBoxOf, viewSize, zoomTo,
} from "../js/map-view.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test("the breakpoints read the map's container: stacked below 59rem, fitted with zoom below 44rem", () => {
  assert.deepEqual(layoutMode(1400, 16), { stacked: false, zoom: false });
  assert.deepEqual(layoutMode(943, 16), { stacked: true, zoom: false });
  assert.deepEqual(layoutMode(944, 16), { stacked: false, zoom: false });
  assert.deepEqual(layoutMode(703, 16), { stacked: true, zoom: true });
  assert.deepEqual(layoutMode(704, 16), { stacked: true, zoom: false });
  assert.deepEqual(layoutMode(358, 16), { stacked: true, zoom: true });
  assert.deepEqual(layoutMode(704, 20), { stacked: true, zoom: true }, "rem follows the user's font size");
  assert.deepEqual(layoutMode(Number.NaN), { stacked: false, zoom: false }, "no measure yet means the wide layout");
});

test("the fit is the whole drawing and the viewBox keeps its aspect at every zoom", () => {
  assert.equal(viewBoxOf(FIT), "0 0 1000 640");
  for (const z of [1, 1.5, 2.25, 3]) {
    const { w, h } = viewSize(z);
    near(w / h, CONTENT.w / CONTENT.h);
  }
  assert.equal(viewBoxOf({ x: 100, y: 50, z: 2 }), "100 50 500 320");
  assert.ok(isFit(FIT));
  assert.ok(!isFit({ x: 0, y: 0, z: 1.5 }));
});

test("zoom is clamped to 1x to 3x and the buttons know their limits", () => {
  assert.equal(clampView({ x: 0, y: 0, z: 9 }).z, ZOOM_MAX);
  assert.equal(clampView({ x: 0, y: 0, z: 0.2 }).z, ZOOM_MIN);
  assert.ok(canZoomIn(FIT) && !canZoomOut(FIT));
  const max = { x: 0, y: 0, z: ZOOM_MAX };
  assert.ok(!canZoomIn(max) && canZoomOut(max));
  assert.equal(zoomTo(max, 99).z, ZOOM_MAX);
  assert.equal(zoomTo(FIT, 0.1).z, ZOOM_MIN);
});

test("zooming about a point keeps that point of the drawing where it was", () => {
  const view = { x: 200, y: 100, z: 2 };
  const anchor = { x: 0.25, y: 0.75 };
  const before = { x: view.x + anchor.x * viewSize(2).w, y: view.y + anchor.y * viewSize(2).h };
  const next = zoomTo(view, 3, anchor);
  near(next.x + anchor.x * viewSize(3).w, before.x);
  near(next.y + anchor.y * viewSize(3).h, before.y);
  const out = zoomTo({ x: 300, y: 200, z: 3 }, 1);
  assert.deepEqual(out, FIT, "zooming all the way out lands on the fit, whatever the anchor");
});

test("a pinch can move its midpoint: the point under the fingers follows them", () => {
  const start = { x: 100, y: 80, z: 1.5 };
  const anchor = { x: 0.4, y: 0.5 };
  const target = { x: 0.6, y: 0.5 };
  const grabbed = { x: start.x + anchor.x * viewSize(1.5).w, y: start.y + anchor.y * viewSize(1.5).h };
  const next = zoomTo(start, 2.5, anchor, target);
  near(next.x + target.x * viewSize(2.5).w, grabbed.x);
  near(next.y + target.y * viewSize(2.5).h, grabbed.y);
});

test("pan is clamped to the drawing on every side and never moves the fit", () => {
  const view = { x: 100, y: 100, z: 2 };
  assert.deepEqual(panBy(view, -500, -500), { x: 0, y: 0, z: 2 });
  assert.deepEqual(panBy(view, 9999, 9999), { x: 500, y: 320, z: 2 });
  assert.deepEqual(panBy(view, 30, -20), { x: 130, y: 80, z: 2 });
  assert.deepEqual(panBy(FIT, 50, 50), FIT);
  assert.deepEqual(clampView({ x: 900, y: 0, z: 3 }), { x: 1000 - 1000 / 3, y: 0, z: 3 });
});

test("a drag needs to leave the threshold; anything shorter is a tap", () => {
  assert.equal(isDrag(0, 0), false);
  assert.equal(isDrag(3, 4), false, "5 px");
  assert.equal(isDrag(6, 0), false, "exactly the threshold");
  assert.equal(isDrag(5, 5), true, "7 px along the diagonal");
  assert.equal(isDrag(0, -7), true);
});

test("two taps count as a double tap only when close in time and place", () => {
  const first = { t: 1000, x: 100, y: 100 };
  assert.equal(isDoubleTap(null, first), false);
  assert.equal(isDoubleTap(first, { t: 1250, x: 110, y: 105 }), true);
  assert.equal(isDoubleTap(first, { t: 1400, x: 100, y: 100 }), false);
  assert.equal(isDoubleTap(first, { t: 1100, x: 160, y: 100 }), false);
});

test("revealing a point pans only when it is out of view, and never zooms in", () => {
  const view = { x: 0, y: 0, z: 2 };
  assert.equal(revealPoints(view, [{ x: 200, y: 150 }]), view, "already in view: the same object back");
  const moved = revealPoints(view, [{ x: 800, y: 500 }]);
  assert.equal(moved.z, 2);
  assert.ok(moved.x + 500 >= 800 + 50 && moved.y + 320 >= 500 + 50);
  assert.deepEqual(revealPoints(FIT, [{ x: 800, y: 500 }]), FIT);
  assert.equal(revealPoints(view, []), view);
});

test("revealing two points that do not fit zooms out just enough to hold both", () => {
  const view = { x: 0, y: 0, z: 3 };
  const next = revealPoints(view, [{ x: 100, y: 100 }, { x: 900, y: 500 }], 50);
  const { w, h } = viewSize(next.z);
  assert.ok(next.z < 3 && next.z >= 1);
  assert.ok(next.x <= 50 && next.x + w >= 950 && next.y <= 50 && next.y + h >= 550);
});

test("the camera eases with the site curve: starts at 0, ends at 1, front-loaded and monotone", () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(0.2) > 0.4, "cubic-bezier(0.22, 1, 0.36, 1) is mostly done early");
  let last = 0;
  for (let p = 0.05; p <= 1; p += 0.05) {
    const e = easeOut(p);
    assert.ok(e >= last);
    last = e;
  }
  assert.deepEqual(lerpView({ x: 0, y: 0, z: 1 }, { x: 100, y: 40, z: 3 }, 0.5), { x: 50, y: 20, z: 2 });
});

test("the hit radius keeps 44px across at any scale and never drops below the drawn disc", async () => {
  const { DISC_R, hitRadius } = await import("../js/map-view.js");
  assert.equal(hitRadius(1), DISC_R);
  assert.equal(hitRadius(2), DISC_R);
  near(hitRadius(0.33), 22 / 0.33, 1e-9);
  near(hitRadius(0.1) * 2 * 0.1, 44, 1e-9);
  assert.equal(hitRadius(0), DISC_R);
  assert.equal(hitRadius(Number.NaN), DISC_R);
});

test("nearestWithin picks the closest center inside reach and nothing outside it", async () => {
  const { nearestWithin } = await import("../js/map-view.js");
  const items = [{ id: "a", x: 0, y: 0 }, { id: "b", x: 80, y: 0 }];
  assert.equal(nearestWithin(items, 48, 0, 55).id, "b");
  assert.equal(nearestWithin(items, 30, 0, 55).id, "a");
  assert.equal(nearestWithin(items, 40, 100, 55), null);
  assert.equal(nearestWithin([], 0, 0, 55), null);
});
