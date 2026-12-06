import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CLASS_AXIS_MAX, CLASS_CURVES, LINEAR_FLOOR, classFrac, classPeak, classSteps, classView, clampZoom, curveFrac, curveSamples, lerpClassView, log10Fact, log10Gamma1p, linearFit,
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

test("log10Gamma1p is log10 of x! at the integers, smooth and increasing between them", () => {
  for (const n of [0, 1, 2, 5, 10, 19, 20, 50]) assert.ok(Math.abs(log10Gamma1p(n) - log10Fact(n)) < 1e-10, `n = ${n}`);
  assert.ok(Math.abs(log10Gamma1p(0.5) - Math.log10(Math.sqrt(Math.PI) / 2)) < 1e-10, "0.5! is sqrt(pi)/2");
  let prev = log10Gamma1p(1);
  for (let x = 1.05; x <= 20; x += 0.05) {
    const v = log10Gamma1p(x);
    assert.ok(v > prev, `rising at ${x}`);
    prev = v;
  }
});

test("curveFrac on the log scale rides the integer segments exactly, so the log chart is unchanged", () => {
  const view = classView("log", 10, 0);
  for (const curve of CLASS_CURVES) {
    for (let n = 1; n <= 20; n++) assert.ok(Math.abs(curveFrac(view, curve, n) - classFrac(view, classSteps(curve, n))) < 1e-9, `${curve.id} ${n}`);
    const mid = (curveFrac(view, curve, 7) + curveFrac(view, curve, 8)) / 2;
    assert.ok(Math.abs(curveFrac(view, curve, 7.5) - mid) < 1e-12, `${curve.id} is straight between 7 and 8`);
  }
});

test("curveFrac on the real scale is the formula itself between whole n: 2ⁿ is exponential, n! follows Γ", () => {
  const view = classView("linear", 20, 0);
  const two = CLASS_CURVES.find((c) => c.id === "o-two-to-n");
  const fact = CLASS_CURVES.find((c) => c.id === "o-n-factorial");
  const top = 10 ** view.lt;
  assert.ok(Math.abs(curveFrac(view, two, 12.5) - 2 ** 12.5 / top) < 1e-12);
  assert.ok(curveFrac(view, two, 12.5) < (curveFrac(view, two, 12) + curveFrac(view, two, 13)) / 2, "convex between samples");
  assert.ok(curveFrac(view, fact, 19.5) < (curveFrac(view, fact, 19) + curveFrac(view, fact, 20)) / 2, "n! is convex too");
});

test("curveSamples ends exactly where the formula crosses the cap, with no chord across the take-off", () => {
  const two = CLASS_CURVES.find((c) => c.id === "o-two-to-n");
  const view = classView("linear", 20, 13);
  const frac = (x) => curveFrac(view, two, x);
  const out = curveSamples(frac, view.nx, 1.03, 320);
  const last = out[out.length - 1];
  assert.equal(last.f, 1.03);
  assert.ok(Math.abs(frac(last.n) - 1.03) < 1e-9, "the exit is on the curve");
  assert.ok(Math.abs(last.n - Math.log2(1.03 * 10 ** view.lt)) < 1e-6, "and at the x where 2^n reaches the cap");
  assert.ok(out.every((p) => p.f <= 1.03));
  const bend = out.filter((p) => p.f > 0.05 && p.f < 0.95);
  assert.ok(bend.length >= 6, `the take-off is sampled (${bend.length} points between 5% and 95%)`);
});

test("n! on the real scale at n = 20 bends through its take-off instead of one chord from 19 to 20", () => {
  const fact = CLASS_CURVES.find((c) => c.id === "o-n-factorial");
  const view = classView("linear", 20, 0);
  const out = curveSamples((x) => curveFrac(view, fact, x), view.nx, 1.03, 400);
  assert.equal(out[out.length - 1].n, 20, "it fits, so it runs to the right edge");
  const rising = out.filter((p) => p.n > 18 && p.f > 0.02);
  assert.ok(rising.length >= 10, `${rising.length} points on the steep part`);
  const slopes = out.slice(1).map((p, i) => (p.f - out[i].f) / (p.n - out[i].n));
  for (let i = 1; i < slopes.length; i++) assert.ok(slopes[i] >= slopes[i - 1] - 1e-9, "convex: slopes never fall");
});

test("a curve that fits is kept whole, and one that starts above the cap is a single point on it", () => {
  const out = curveSamples((x) => x / 10, 5, 1.03, 8);
  assert.equal(out.length, 9);
  assert.equal(out[8].n, 5);
  assert.deepEqual(curveSamples(() => 2, 5, 1.03, 8), [{ n: 1, f: 1.03 }]);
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
