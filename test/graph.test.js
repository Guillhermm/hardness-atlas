import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, related, edgeEnds, TAIL_GAP, HEAD_GAP } from '../js/graph.js';
import problems from '../data/problems.js';
import { LAYOUTS } from '../data/layouts.js';

test('byId returns the problem and throws on unknown ids', () => {
  assert.equal(byId('sat').cls, 'npc');
  assert.throws(() => byId('nope'), /unknown problem id/);
});

test('related splits incoming and outgoing reductions', () => {
  const r = related('hamiltonian-cycle');
  assert.deepEqual(r.from.map((e) => e.from), ['vertex-cover']);
  assert.deepEqual(r.to.map((e) => e.to).sort(), ['longest-path', 'tsp-decision']);
});

test('related finds the twin from either side', () => {
  assert.equal(related('eulerian-circuit').twinOf, 'hamiltonian-cycle');
  assert.equal(related('hamiltonian-cycle').twinOf, 'eulerian-circuit');
  assert.equal(related('sat').twinOf, null);
});

test('edgeEnds trims the segment between the icons by the tail and head gaps', () => {
  for (const layout of Object.values(LAYOUTS)) {
    const [ax, ay] = layout.pos.sat;
    const [bx, by] = layout.pos['3-sat'];
    const e = edgeEnds('sat', '3-sat', layout);
    const full = Math.hypot(bx - ax, by - ay);
    assert.ok(Math.abs(Math.hypot(e.x2 - e.x1, e.y2 - e.y1) - (full - TAIL_GAP - HEAD_GAP)) < 1e-9);
    assert.ok(Math.abs(Math.hypot(e.x1 - ax, e.y1 - ay) - TAIL_GAP) < 1e-9);
    assert.ok(Math.abs(Math.hypot(e.x2 - bx, e.y2 - by) - HEAD_GAP) < 1e-9);
  }
});

test('edgeEnds is collinear and directed from tail to head', () => {
  for (const layout of Object.values(LAYOUTS)) {
    const [ax, ay] = layout.pos['3-coloring'];
    const [bx, by] = layout.pos['subset-sum'];
    const e = edgeEnds('3-coloring', 'subset-sum', layout);
    const cross = (e.x2 - e.x1) * (by - ay) - (e.y2 - e.y1) * (bx - ax);
    assert.ok(Math.abs(cross) < 1e-6);
    assert.ok((e.x2 - e.x1) * (bx - ax) + (e.y2 - e.y1) * (by - ay) > 0);
  }
});

test('every problem can be looked up', () => {
  for (const p of problems) assert.equal(byId(p.id), p);
});
