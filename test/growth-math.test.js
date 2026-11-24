import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanize, log10Fact, GROWTH, logSeconds, pos, YEAR, UNIVERSE_YEARS, outOfScale } from '../js/growth-math.js';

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
