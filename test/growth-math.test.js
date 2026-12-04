import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanize, log10Fact, GROWTH, logSeconds, pos, YEAR, UNIVERSE_YEARS, outOfScale, CLASS_CURVES, CLASS_N_MAX, CLASS_N_MIN, classAxisMax, classExit, classGridExponents, classSteps, dodge, gridLabel, stepsText } from '../js/growth-math.js';
import problems from '../data/problems.js';
import { LANGUAGES, loadLocale, translate } from '../js/i18n.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

test('log10Fact matches known factorials', () => {
  close(log10Fact(0), 0);
  close(log10Fact(5), Math.log10(120));
  close(log10Fact(10), Math.log10(3628800));
});

test('humanize picks the unit at each breakpoint', () => {
  const key = (lg) => humanize(lg).key;
  assert.equal(key(-9), 'ns');
  assert.equal(key(-6.01), 'ns');
  assert.equal(key(-6), 'us');
  assert.equal(key(-3), 'ms');
  assert.equal(key(-0.001), 'ms');
  assert.equal(key(0), 's');
  assert.equal(key(Math.log10(60)), 'min');
  assert.equal(key(Math.log10(3600)), 'h');
  assert.equal(key(Math.log10(86400)), 'days');
  assert.equal(key(Math.log10(YEAR)), 'years');
  assert.equal(key(Math.log10(YEAR) + 6), 'millionYears');
  assert.equal(key(Math.log10(YEAR) + 9.001), 'billionYears');
  assert.equal(key(Math.log10(YEAR * UNIVERSE_YEARS)), 'universeAges');
  assert.equal(key(Math.log10(YEAR * UNIVERSE_YEARS) + 6), 'universePower');
});

test('humanize values', () => {
  close(humanize(0).value, 1);
  close(humanize(Math.log10(120)).value, 2);
  close(humanize(Math.log10(YEAR * 5)).value, 5);
  close(humanize(Math.log10(YEAR) + 7.5).value, 10 ** 1.5);
  close(humanize(Math.log10(YEAR * UNIVERSE_YEARS * 2)).value, 2);
  assert.deepEqual(humanize(Math.log10(YEAR * UNIVERSE_YEARS) + 12.5), { key: 'universePower', value: 12 });
});

test('humanize of -Infinity is zero nanoseconds', () => {
  assert.deepEqual(humanize(-Infinity), { key: 'ns', value: 0 });
});

test('growth functions at n = 10', () => {
  const f = Object.fromEntries(GROWTH.map((g) => [g.id, g.log10]));
  close(f.n(10), 1);
  close(f['n-squared'](10), 2);
  close(f['n-cubed'](10), 3);
  close(f['two-to-n'](10), Math.log10(1024));
  close(f['n-factorial'](10), Math.log10(3628800));
  close(f['n-log-n'](8), Math.log10(24));
  close(f['log-n'](8), Math.log10(3));
});

test('exponential rows overtake polynomial ones', () => {
  const [, , , sq, , exp, fact] = GROWTH;
  assert.ok(exp.log10(4) <= sq.log10(4));
  assert.ok(exp.log10(100) > sq.log10(100));
  assert.ok(fact.log10(20) > exp.log10(20));
});

test('logSeconds treats one operation as one nanosecond', () => {
  const n = GROWTH.find((g) => g.id === 'n');
  close(logSeconds(n, 1e9), 0);
  assert.equal(humanize(logSeconds(n, 1e9)).key, 's');
});

test('pos clamps to the axis and outOfScale flags overflow', () => {
  assert.equal(pos(-100), 0);
  assert.equal(pos(100), 100);
  close(pos(-9), 0);
  close(pos(30), 100);
  assert.equal(outOfScale(30), false);
  assert.equal(outOfScale(30.1), true);
});

test('by-class curves match the textbook values at n = 10 and n = 20', () => {
  const at = (n) => Object.fromEntries(CLASS_CURVES.map((c) => [c.id, classSteps(c, n)]));
  const ten = at(10);
  const twenty = at(20);
  assert.equal(ten.o1, 1);
  close(ten['o-log-n'], Math.log2(10));
  assert.equal(ten['o-n'], 10);
  close(ten['o-n-log-n'], 10 * Math.log2(10));
  assert.equal(ten['o-n-squared'], 100);
  assert.equal(ten['o-two-to-n'], 1024);
  assert.equal(ten['o-n-factorial'], 3628800);
  close(twenty['o-log-n'], Math.log2(20));
  assert.equal(twenty['o-n-squared'], 400);
  assert.equal(twenty['o-two-to-n'], 1048576);
  close(twenty['o-n-factorial'], 2432902008176640000, 1e-12);
  assert.equal(CLASS_N_MAX, 20);
});

test('by-class curves are floored at one step so they fit a log axis, and are non-decreasing', () => {
  for (const c of CLASS_CURVES) {
    let last = 0;
    for (let n = 1; n <= CLASS_N_MAX; n++) {
      const lg = c.log10(n);
      assert.ok(Number.isFinite(lg) && lg >= 0, `${c.id} at ${n}`);
      assert.ok(lg >= last - 1e-12, `${c.id} at ${n}`);
      last = lg;
    }
  }
});

test('by-class labels are the seven growth rates and never carry a complexity class name', () => {
  assert.deepEqual(CLASS_CURVES.map((c) => c.label), ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(2ⁿ)', 'O(n!)']);
  for (const c of CLASS_CURVES) assert.doesNotMatch(c.label, /NP|P\b/);
});

test('log axis is capped at 10⁶ with a gridline every three decades', () => {
  assert.equal(classAxisMax(), 6);
  assert.deepEqual(classGridExponents(), [0, 3, 6]);
  assert.equal(gridLabel(0), '1');
  assert.equal(gridLabel(6), '10⁶');
  const inside = CLASS_CURVES.filter((c) => classExit(c) === null).map((c) => c.id);
  assert.deepEqual(inside, ['o1', 'o-log-n', 'o-n', 'o-n-log-n', 'o-n-squared'], 'the five polynomial curves stay in the plot');
  assert.ok(CLASS_CURVES[4].log10(CLASS_N_MAX) / classAxisMax() > 0.4, 'n² reaches over 40% of the height, so the polynomial band has room');
});

test('classExit finds where 2ⁿ and n! cross the cap, on the same straight segments the polyline draws', () => {
  const two = classExit(CLASS_CURVES[5]);
  assert.ok(two > 19 && two < CLASS_N_MAX, `2ⁿ leaves between n = 19 and 20, got ${two}`);
  assert.ok(Math.abs(two - 6 / Math.log10(2)) < 0.05, 'close to the exact crossing of 2ⁿ = 10⁶');
  const fact = classExit(CLASS_CURVES[6]);
  assert.ok(fact > 9 && fact < 10, `n! leaves between n = 9 and 10, got ${fact}`);
  const lo = CLASS_CURVES[6].log10(9);
  const hi = CLASS_CURVES[6].log10(10);
  assert.ok(Math.abs(lo + (fact - 9) * (hi - lo) - 6) < 1e-9);
  assert.ok(CLASS_N_MIN < fact);
});

test('step counts print whole numbers in full and huge ones in powers of ten', () => {
  assert.equal(stepsText('en', 1024), '1,024');
  assert.equal(stepsText('pt', 1048576), '1.048.576');
  assert.equal(stepsText('en', 33.2193), '33.2');
  assert.equal(stepsText('en', 2432902008176640000), '2.43 × 10¹⁸');
  assert.equal(stepsText('en', 355687428096000, 1e7), '3.56 × 10¹⁴');
  assert.equal(stepsText('en', 1048576, 1e7), '1,048,576');
});

test('dodge keeps order, enforces the gap and stays inside the bounds', () => {
  const ys = [300, 292, 283, 274, 264, 150, 10];
  const out = dodge(ys, 14, 0, 300);
  const sorted = [...out.keys()].sort((a, b) => ys[a] - ys[b]);
  for (let i = 1; i < sorted.length; i++) assert.ok(out[sorted[i]] - out[sorted[i - 1]] >= 14 - 1e-9);
  for (const y of out) assert.ok(y >= 0 && y <= 300);
  assert.equal(out[5], 150);
  assert.equal(out[6], 10);
  assert.deepEqual(dodge([5, 100], 14, 0, 300), [5, 100]);
});

test('the by-class text keeps the n! row and the salesman count, and has no slider hint', async () => {
  for (const code of LANGUAGES) await loadLocale(code);
  assert.equal(translate('en', 'growth.n-factorial'), 'every ordering of n cities');
  assert.ok(translate('en', 'ui.views.growth.rawNote').includes('(n − 1)!/2'));
  for (const code of LANGUAGES) {
    assert.throws(() => translate(code, 'ui.views.growth.cls.sliderHint'), /Missing translation key/, `${code} sliderHint is gone`);
    assert.ok(translate(code, 'ui.views.growth.cls.note').includes('(n − 1)!/2'), `${code} note`);
    assert.doesNotMatch(translate(code, 'ui.views.growth.cls.note'), /O\(n \+ m\)/, `${code} note drops the undefined m`);
  }
  assert.match(translate('en', 'ui.views.growth.cls.caption'), /each gridline is a thousand times the one below it/);
  for (const code of LANGUAGES) assert.doesNotMatch(translate(code, 'ui.views.growth.cls.note'), /classes|classes de complexidade|clases de complejidad/, `${code} note does not contradict the tab`);
});

test('chart size: capped at 960 with height 460 above 760, 400 up to 760, 360 when narrow, and floored at 280', async () => {
  const { chartSize } = await import('../js/views/growth.js');
  assert.deepEqual(chartSize(1200), { width: 960, height: 460 });
  assert.deepEqual(chartSize(900), { width: 900, height: 460 });
  assert.deepEqual(chartSize(760), { width: 760, height: 400 });
  assert.deepEqual(chartSize(600), { width: 600, height: 400 });
  assert.deepEqual(chartSize(356), { width: 356, height: 360 });
  assert.deepEqual(chartSize(100), { width: 280, height: 360 });
  assert.deepEqual(chartSize(0), { width: 640, height: 400 }, 'an unmeasured host falls back to 640');
});

test('dot rows: lit dots follow the bar position, from none to all 39', async () => {
  const { DOT_COUNT, litDots, isHot, LMIN, LMAX } = await import('../js/growth-math.js');
  assert.equal(DOT_COUNT, 39);
  assert.equal(litDots(LMIN - 5), 0);
  assert.equal(litDots(LMAX + 5), 39);
  assert.equal(litDots((LMIN + LMAX) / 2), Math.round(19.5));
  const lit = GROWTH.map((fn) => litDots(logSeconds(fn, 30)));
  assert.deepEqual([...lit].sort((a, b) => a - b), lit, 'faster growth never lights fewer dots');
  assert.deepEqual(GROWTH.filter(isHot).map((f) => f.id), ['two-to-n', 'n-factorial']);
});
