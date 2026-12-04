import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CLASS_AXIS_MAX, CLASS_CURVES, LINEAR_FLOOR, classFrac, classPeak, classSteps, classView, clampZoom, clipRising, lerpClassView, linearFit,
  linearTickText, linearTopExp, maxZoom, nTicks, niceStep, niceTicks,
} from "../js/growth-math.js";
import { createMotion } from "../js/motion.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);

test("scale mapping: the log view is lg over the axis top, the linear view is steps over the height, and 1 step is the floor", () => {
  const log = classView("log", 10, 0);
  assert.equal(log.mix, 0);
  near(classFrac(log, 1), 0);
  near(classFrac(log, 1e6), 6 / CLASS_AXIS_MAX);
  near(classFrac(log, 10 ** 19), 1);
  const lin = { mix: 1, lt: 3, nx: 20 };
  near(classFrac(lin, 0), 0);
  near(classFrac(lin, 500), 0.5);
  near(classFrac(lin, 1000), 1);
  near(classFrac({ mix: 0.5, lt: 3, nx: 20 }, 1000), 0.5 * (3 / CLASS_AXIS_MAX) + 0.5);
});

test("a view blend hits both ends exactly and moves monotonically between them", () => {
  const a = classView("log", 5, 0);
  const b = classView("linear", 20, 0);
  assert.deepEqual(lerpClassView(a, b, 0), a);
  assert.deepEqual(lerpClassView(a, b, 1), b);
  let last = -1;
  for (let i = 0; i <= 10; i++) {
    const v = lerpClassView(a, b, i / 10);
    assert.ok(v.mix >= last);
    last = v.mix;
  }
});

test("the linear height follows n: it fits the tallest curve with headroom and never shrinks as n grows", () => {
  near(linearFit(20), classSteps(CLASS_CURVES[6], 20) * 1.1, 1e6);
  assert.equal(classPeak(10), 3628800);
  let last = 0;
  for (let n = 1; n <= 20; n++) {
    const top = linearTopExp(n, 0);
    assert.ok(top >= last, `n = ${n}`);
    assert.ok(10 ** top >= classPeak(n), `n = ${n}: every curve fits at the marker`);
    last = top;
  }
});

test("honest flatness: at n = 20 on the real scale every curve but n! sits under a millionth of the height", () => {
  const view = classView("linear", 20, 0);
  CLASS_CURVES.slice(0, 6).forEach((c) => assert.ok(classFrac(view, classSteps(c, 20)) < 1e-6, c.label));
  assert.ok(classFrac(view, classSteps(CLASS_CURVES[6], 20)) > 0.9);
});

test("zoom divides the height by 10 a level, stops above the floor, and clamps when n shrinks", () => {
  assert.equal(maxZoom(20), 17);
  near(linearTopExp(20, 1), linearTopExp(20, 0) - 1);
  assert.ok(10 ** linearTopExp(20, maxZoom(20)) > LINEAR_FLOOR);
  assert.equal(clampZoom(20, 99), 17);
  assert.equal(clampZoom(20, -3), 0);
  assert.equal(maxZoom(1), maxZoom(5), "below n = 5 the height is the one of n = 5");
  assert.equal(clampZoom(7, 17), maxZoom(7), "a deep zoom is pulled back at a small n");
  const deep = classView("linear", 20, maxZoom(20));
  assert.ok(classFrac(deep, classSteps(CLASS_CURVES[2], 20)) > 0.01, "at the deepest zoom O(n) is no longer flat");
});

test("the real view's right edge is n, never below 5, and the height fits the tallest curve at that edge", () => {
  assert.equal(classView("linear", 12, 0).nx, 12);
  assert.equal(classView("linear", 2, 0).nx, 5);
  assert.equal(classView("log", 12, 0).nx, 20);
  for (let n = 1; n <= 20; n++) {
    const view = classView("linear", n, 0);
    for (const c of CLASS_CURVES) assert.ok(classFrac(view, classSteps(c, view.nx)) <= 1 / 1.1 + 1e-9, `${c.label} at n = ${n} ends inside the plot`);
  }
  const mid = lerpClassView(classView("log", 5, 0), classView("linear", 5, 0), 0.5);
  assert.equal(mid.nx, 12.5);
});

test("one nice step per axis: the step nearest four lines, and ticks that all fit under the top", () => {
  assert.equal(niceStep(20), 5);
  assert.equal(niceStep(1.1), 1);
  assert.equal(niceStep(3.6e6 * 1.1), 1e6);
  assert.deepEqual(niceTicks(20), [0, 5, 10, 15, 20]);
  for (let lt = 0; lt <= 19; lt += 0.07) {
    const top = 10 ** lt;
    const ticks = niceTicks(top);
    assert.equal(ticks[0], 0);
    assert.ok(ticks.length >= 2 && ticks.length <= 7, `lt ${lt.toFixed(2)}: ${ticks.length}`);
    assert.ok(ticks.every((v) => v <= top * 1.0001));
  }
  assert.deepEqual(nTicks(20), [1, 5, 10, 15, 20]);
  assert.deepEqual(nTicks(5), [1, 2, 3, 4, 5]);
  assert.equal(nTicks(13)[0], 1);
});

test("gridline labels: plain up to a million, then powers of ten", () => {
  assert.equal(linearTickText("en", 0), "0");
  assert.equal(linearTickText("en", 200000), "200,000");
  assert.equal(linearTickText("en", 1e12), "10¹²");
  assert.equal(linearTickText("en", 5e17), "5 × 10¹⁷");
  assert.equal(linearTickText("en", 2.5e18), "2.5 × 10¹⁸");
});

test("clipRising ends a curve exactly on the cap, on the true segment, and leaves a curve that fits alone", () => {
  const pts = [{ n: 1, f: 0.2 }, { n: 2, f: 0.6 }, { n: 3, f: 5 }, { n: 4, f: 9 }];
  const out = clipRising(pts, 1);
  assert.equal(out.length, 3);
  assert.deepEqual(out[2], { n: 2 + (1 - 0.6) / (5 - 0.6), f: 1 });
  assert.deepEqual(clipRising(pts.slice(0, 2), 1), pts.slice(0, 2));
});

const fakeEnv = (reduced = false) => {
  let clock = 0;
  const queue = [];
  return {
    env: { reduced: () => reduced, now: () => clock, raf: (fn) => queue.push(fn), cancel: (id) => queue.splice(id - 1, 1), duration: 400 },
    advance(ms) {
      clock += ms;
      const fn = queue.shift();
      fn?.();
    },
    pending: () => queue.length,
  };
};

test("motion: eases from the value on screen to the target, ends exactly on it and stops asking for frames", () => {
  const { env, advance, pending } = fakeEnv();
  const seen = [];
  const progress = [];
  const motion = createMotion({ mix: 0, lt: 3, nx: 20 }, (v, e) => { seen.push(v); progress.push(e); }, lerpClassView, env);
  motion.goTo({ mix: 1, lt: 9, nx: 8 });
  assert.equal(pending(), 1);
  for (const ms of [0, 100, 100, 100, 100]) advance(ms);
  const mixes = seen.map((v) => v.mix);
  assert.equal(mixes[0], 0);
  assert.deepEqual(seen.at(-1), { mix: 1, lt: 9, nx: 8 });
  assert.equal(progress.at(-1), 1);
  assert.deepEqual(progress, [...progress].sort((a, b) => a - b), "progress only grows");
  assert.deepEqual(mixes, [...mixes].sort((a, b) => a - b), "never backs up");
  assert.ok(mixes[1] > 0.25, "the site easing starts fast");
  assert.equal(pending(), 0);
  assert.equal(motion.busy(), false);
});

test("motion: a new target mid-flight starts from where the value is, not from the old start", () => {
  const { env, advance } = fakeEnv();
  const motion = createMotion({ mix: 0, lt: 0, nx: 20 }, () => {}, lerpClassView, env);
  motion.goTo({ mix: 1, lt: 0, nx: 20 });
  advance(100);
  const mid = motion.value().mix;
  assert.ok(mid > 0 && mid < 1);
  motion.goTo({ mix: 0, lt: 0, nx: 20 });
  advance(0);
  near(motion.value().mix, mid);
});

test("motion: instant targets and reduced motion jump straight there with no frame queued", () => {
  const first = fakeEnv();
  const a = createMotion({ mix: 0, lt: 0, nx: 20 }, () => {}, lerpClassView, first.env);
  a.goTo({ mix: 1, lt: 2, nx: 20 }, true);
  assert.deepEqual(a.value(), { mix: 1, lt: 2, nx: 20 });
  assert.equal(first.pending(), 0);
  const second = fakeEnv(true);
  const painted = [];
  const b = createMotion({ mix: 0, lt: 0, nx: 20 }, (v) => painted.push(v), lerpClassView, second.env);
  b.goTo({ mix: 1, lt: 5, nx: 20 });
  assert.deepEqual(painted, [{ mix: 1, lt: 5, nx: 20 }]);
  assert.equal(second.pending(), 0);
});

test("dodge takes a gap per pair, so one boundary can be wider than the rest", async () => {
  const { dodge } = await import("../js/growth-math.js");
  assert.deepEqual(dodge([0, 0, 0], (upper) => (upper === 1 ? 30 : 10), 0, 100), [0, 10, 40]);
  assert.deepEqual(dodge([0, 0, 0], 10, 0, 100), [0, 10, 20]);
});
