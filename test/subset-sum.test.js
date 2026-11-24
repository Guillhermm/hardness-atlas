import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSTANCE, sumOfMask, maskToIndices, subsetCount, scan, countSolutions } from '../js/subset-sum.js';

const { numbers, target } = INSTANCE;

test('prototype instance has 12 numbers and target 222', () => {
  assert.equal(numbers.length, 12);
  assert.equal(target, 222);
  assert.equal(subsetCount(numbers), 4096);
});

test('countSolutions finds 19 subsets summing to 222, the first being 81 + 46 + 95', () => {
  const r = countSolutions(numbers, target);
  assert.equal(r.total, 4096);
  assert.equal(r.found, 19);
  assert.deepEqual(maskToIndices(numbers, r.first).map((i) => numbers[i]), [81, 46, 95]);
  assert.equal(sumOfMask(numbers, r.first), 222);
});

test('chunked scans add up to the full count', () => {
  let found = 0;
  let mask = 0;
  while (mask < subsetCount(numbers)) {
    const r = scan(numbers, target, mask, mask + 48);
    found += r.found;
    mask = r.next;
  }
  assert.equal(found, 19);
});

test('edge cases: empty set, impossible target', () => {
  assert.deepEqual(countSolutions([], 0), { total: 1, found: 1, first: 0 });
  assert.equal(countSolutions([2, 4, 6], 5).found, 0);
  assert.equal(countSolutions([2, 4, 6], 5).first, -1);
});
