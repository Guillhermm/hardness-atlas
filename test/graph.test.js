import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, related, edgeEnds, TAIL_GAP, HEAD_GAP } from '../js/graph.js';
import problems from '../data/problems.js';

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
  const a = byId('sat');
  const b = byId('3-sat');
  const e = edgeEnds('sat', '3-sat');
  const full = Math.hypot(b.x - a.x, b.y - a.y);
  assert.ok(Math.abs(Math.hypot(e.x2 - e.x1, e.y2 - e.y1) - (full - TAIL_GAP - HEAD_GAP)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(e.x1 - a.x, e.y1 - a.y) - TAIL_GAP) < 1e-9);
  assert.ok(Math.abs(Math.hypot(e.x2 - b.x, e.y2 - b.y) - HEAD_GAP) < 1e-9);
});

test('edgeEnds is collinear and directed from tail to head', () => {
  const a = byId('3-coloring');
  const b = byId('subset-sum');
  const e = edgeEnds('3-coloring', 'subset-sum');
  const cross = (e.x2 - e.x1) * (b.y - a.y) - (e.y2 - e.y1) * (b.x - a.x);
  assert.ok(Math.abs(cross) < 1e-6);
  assert.ok((e.x2 - e.x1) * (b.x - a.x) > 0);
});

test('every problem can be looked up', () => {
  for (const p of problems) assert.equal(byId(p.id), p);
});
