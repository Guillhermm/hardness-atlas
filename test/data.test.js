import { test } from 'node:test';
import assert from 'node:assert/strict';
import problems from '../data/problems.js';
import reductions from '../data/reductions.js';
import twins from '../data/twins.js';
import timeline from '../data/timeline.js';
import sources from '../data/sources.js';
import en from '../locales/en/content.js';

const ids = new Set(problems.map((p) => p.id));
const SOURCE_ID = /^[a-z]+\d{4}[a-z]?$/;
const claimIds = (s) => Object.values(s).flat();
const allSourceRefs = [
  ...problems.flatMap((p) => claimIds(p.sources)),
  ...reductions.flatMap((r) => r.sources),
  ...twins.flatMap((t) => t.sources),
  ...timeline.flatMap((t) => t.sources),
];
const cls = (id) => problems.find((p) => p.id === id).cls;

test('problem ids are unique kebab-case', () => {
  assert.equal(ids.size, problems.length);
  for (const p of problems) assert.match(p.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, p.id);
});

test('twin and timeline ids are unique', () => {
  assert.equal(new Set(twins.map((t) => t.id)).size, twins.length);
  assert.equal(new Set(timeline.map((t) => t.id)).size, timeline.length);
});

test('classes are valid and only halting is undecidable', () => {
  for (const p of problems) assert.ok(['p', 'gray', 'npc', 'nph'].includes(p.cls), p.id);
  assert.deepEqual(problems.filter((p) => p.undecidable).map((p) => p.id), ['halting']);
});

test('every problem has exactly one of bound or boundKey, and boundKey is translated', () => {
  for (const p of problems) {
    assert.equal(Boolean(p.bound) !== Boolean(p.boundKey), true, p.id);
    if (p.boundKey) assert.ok(en.bounds[p.boundKey], `${p.id}: ${p.boundKey}`);
  }
});

test('every reduction endpoint exists and via is translated', () => {
  for (const r of reductions) {
    assert.ok(ids.has(r.from), r.from);
    assert.ok(ids.has(r.to), r.to);
    assert.notEqual(r.from, r.to);
    if (r.via) assert.ok(en.via[r.via], r.via);
  }
});

test('every twin endpoint exists, with a P side and an NP-complete side', () => {
  for (const t of twins) {
    assert.ok(ids.has(t.a), t.a);
    assert.ok(ids.has(t.b), t.b);
    assert.equal(cls(t.a), 'p', t.id);
    assert.equal(cls(t.b), 'npc', t.id);
  }
});

test('no reduction starts from a problem in P', () => {
  for (const r of reductions) assert.notEqual(cls(r.from), 'p', r.from);
});

// An edge into an easier class would put its source there too.
test('no reduction points into an easier class', () => {
  const rank = { p: 0, gray: 1, npc: 2, nph: 3 };
  for (const r of reductions) assert.ok(rank[cls(r.to)] >= rank[cls(r.from)], `${r.from} -> ${r.to}`);
});

test('positions fit the 1000 x 640 map and icons do not overlap', () => {
  for (const p of problems) assert.ok(p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 640, p.id);
  for (let i = 0; i < problems.length; i++) {
    for (let j = i + 1; j < problems.length; j++) {
      const d = Math.hypot(problems[i].x - problems[j].x, problems[i].y - problems[j].y);
      assert.ok(d >= 54, `${problems[i].id} / ${problems[j].id}`);
    }
  }
});

// A bound that is just "try everything" needs no citation; no textbook in sources.js states these two.
const SELF_EVIDENT_BOUND = ['sat', 'clique'];

test('every claim cites at least one source id in the shared format', () => {
  for (const p of problems) {
    for (const k of ['cls', 'bound', 'fact']) {
      assert.ok(Array.isArray(p.sources[k]), `${p.id}.${k}`);
      if (k === 'bound' && SELF_EVIDENT_BOUND.includes(p.id)) assert.deepEqual(p.sources.bound, [], p.id);
      else assert.ok(p.sources[k].length > 0, `${p.id}.${k}`);
    }
  }
  for (const id of allSourceRefs) assert.match(id, SOURCE_ID, id);
});

test('sources.js is filled and every entry has the bibliographic fields', () => {
  assert.ok(Object.keys(sources).length > 0);
  for (const [id, e] of Object.entries(sources)) {
    assert.match(id, SOURCE_ID, id);
    for (const k of ['authors', 'title', 'venue', 'year', 'doi_or_url']) assert.ok(e[k], `${id}.${k}`);
  }
});

test('every cited source id resolves in data/sources.js', () => {
  const missing = [...new Set(allSourceRefs)].filter((id) => !(id in sources));
  assert.deepEqual(missing, []);
});

test('boundStatus is set, labeled, and coherent with the bound', () => {
  for (const p of problems) {
    assert.ok(['best-known', 'classical', 'none'].includes(p.boundStatus), p.id);
    if (p.boundStatus !== 'none') assert.ok(p.bound || p.boundKey === 'subexponential', p.id);
    if (p.boundStatus === 'none') assert.ok(p.boundKey, p.id);
  }
  assert.ok(en.boundStatus['best-known'] && en.boundStatus.classical);
});

test('no copy claims a best known bound unless the status says so', () => {
  const text = (p) => Object.values(en.problems[p.id]).join(' ') + (p.boundKey ? en.bounds[p.boundKey] : '');
  for (const p of problems) {
    if (p.boundStatus !== 'best-known') assert.doesNotMatch(text(p), /best known/i, p.id);
  }
});

test('sudoku has no incoming reduction and its copy says so', () => {
  assert.equal(reductions.filter((r) => r.to === 'sudoku').length, 0);
  assert.match(en.problems.sudoku.fact, /not from a reduction/);
});

test('every problem has english copy with the required fields', () => {
  for (const p of problems) {
    const c = en.problems[p.id];
    assert.ok(c, p.id);
    for (const k of ['name', 'short', 'q', 'n', 'algo', 'fact']) {
      assert.equal(typeof c[k], 'string', `${p.id}.${k}`);
      assert.ok(c[k].length > 0, `${p.id}.${k}`);
    }
  }
  assert.deepEqual(Object.keys(en.problems).sort(), [...ids].sort());
});

test('map labels are at most 14 characters', () => {
  for (const [id, c] of Object.entries(en.problems)) assert.ok(c.short.length <= 14, `${id}: ${c.short}`);
});

test('every twin and timeline entry has english copy, and nothing extra', () => {
  for (const t of twins) assert.ok(en.twins[t.id], t.id);
  for (const t of timeline) assert.ok(en.timeline[t.id]?.who && en.timeline[t.id]?.what, t.id);
  assert.equal(Object.keys(en.twins).length, twins.length);
  assert.equal(Object.keys(en.timeline).length, timeline.length);
});

test('every growth row has an english example', async () => {
  const { GROWTH } = await import('../js/growth-math.js');
  for (const g of GROWTH) assert.ok(en.growth[g.id], g.id);
});

test('timeline is in chronological order', () => {
  const years = timeline.map((t) => t.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
});

test('a boundNote flag matches a boundNote line in every language', async () => {
  const content = {};
  for (const code of ['en', 'pt', 'es']) content[code] = (await import(`../locales/${code}/content.js`)).default;
  for (const p of problems) {
    for (const code of Object.keys(content)) {
      assert.equal(typeof content[code].problems[p.id].boundNote === 'string', Boolean(p.boundNote), `${code} ${p.id}`);
    }
  }
  assert.deepEqual(problems.filter((p) => p.boundNote).map((p) => p.id).sort(),
    ['3-coloring', '3-sat', 'clique', 'graph-isomorphism', 'hamiltonian-cycle', 'integer-programming', 'knapsack', 'linear-programming', 'longest-path', 'max-cut', 'min-cut', 'minimum-spanning-tree', 'sat', 'subset-sum', 'tsp-decision', 'vertex-cover']);
});

test('no panel bound uses O*, a tilde, o(1), poly() or exp()', () => {
  for (const p of problems.filter((q) => q.bound)) assert.doesNotMatch(p.bound, /O\*|Õ|o\(1\)|poly|exp/, p.id);
});
