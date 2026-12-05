import { test } from "node:test";
import assert from "node:assert/strict";

import problems from "../data/problems.js";
import { resolveSources } from "../js/panel.js";
import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { CASES, caseById } from "../js/check-cases/index.js";
import { CLAUSES, VARIABLES } from "../js/check-cases/three-sat.js";
import { EDGES as HAM_EDGES, N as HAM_N } from "../js/check-cases/hamiltonian.js";
import { EDGES as COLOR_EDGES, N as COLOR_N, bfsColor } from "../js/check-cases/two-coloring.js";
import { N as COMPOSITE } from "../js/check-cases/factoring.js";
import { COORDS, dist } from "../js/check-cases/tsp.js";
import { DEFAULT_STEPS, STEP_CAP, clampSteps, goldbachPair, parseSteps, resultKey, runCountdown, runGoldbachSearch } from "../js/check-cases/halting.js";
import { factorial, newSearch, permutationAt, runSearch, stepSearch } from "../js/check-cases/util.js";
import { INSTANCE } from "../js/subset-sum.js";

for (const code of LANGUAGES) await loadLocale(code);

const isPrime = (k) => {
  if (k < 2) return false;
  for (let d = 2; d * d <= k; d++) if (k % d === 0) return false;
  return true;
};

test("registry: ids are unique, every case maps to a problem and its sources resolve", () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  assert.deepEqual(CASES.map((c) => c.id), ["subset-sum", "three-sat", "hamiltonian-cycle", "two-coloring", "factoring", "tsp-optimal", "halting"]);
  for (const c of CASES) {
    assert.ok(problems.some((p) => p.id === c.problemId), c.id);
    assert.ok(resolveSources(c.sources).length > 0, c.id);
    assert.equal(caseById(c.id), c);
  }
  assert.deepEqual(CASES.map((c) => problems.find((p) => p.id === c.problemId).cls), ["npc", "npc", "npc", "p", "gray", "nph", "nph"]);
});

test("permutationAt enumerates every permutation exactly once", () => {
  const seen = new Set(Array.from({ length: factorial(5) }, (_, i) => permutationAt(5, i).join()));
  assert.equal(seen.size, 120);
  assert.deepEqual(permutationAt(4, 0), [0, 1, 2, 3]);
  assert.deepEqual(permutationAt(4, 23), [3, 2, 1, 0]);
});

test("stepSearch in chunks agrees with one big step", () => {
  const search = { total: 100, score: (i) => (i % 7 === 3 ? 100 - i : null) };
  let state = newSearch();
  while (!state.done) state = stepSearch(search, state, 9);
  assert.deepEqual(state, runSearch(search));
  assert.equal(state.found, 14);
  assert.equal(state.first, 3);
  assert.equal(state.bestIndex, 94);
});

test("subset sum: 12 numbers, 4,096 subsets, 19 solutions, each count recomputed here", () => {
  const c = caseById("subset-sum");
  const { numbers, target } = INSTANCE;
  let solutions = 0;
  for (let mask = 0; mask < 2 ** numbers.length; mask++) {
    const sum = numbers.reduce((s, v, i) => s + ((mask >> i) & 1 ? v : 0), 0);
    if (sum === target) solutions++;
  }
  assert.deepEqual(c.facts, { count: 12, target: 222, subsets: 4096, solutions, extra: 60, extraAdditions: 59 });
  assert.equal(solutions, 19);
  assert.equal(c.search.total, c.facts.subsets);
  const r = c.verify(c.example());
  assert.deepEqual([r.ok, r.key, r.steps], [true, "solved", c.example().length - 1]);
  assert.equal(c.verify([]).key, "idle");
  assert.deepEqual(c.verify([0]).params, { diff: 188, sum: 34 });
  assert.equal(c.verify([0]).key, "short");
  assert.equal(c.verify([2, 7, 9]).key, "over");
  assert.equal(c.verify([2, 7, 9]).params.diff, 81 + 95 + 61 - 222);
  // The note's figures: 2^60 subsets, at a billion per second.
  const subsets = 2 ** 60;
  assert.ok(subsets > 1.15e18 && subsets < 1.16e18);
  const years = subsets / 1e9 / (365.25 * 24 * 3600);
  assert.ok(years > 36 && years < 37, String(years));
});

test("3-SAT: satisfying count and clause checks match an independent evaluation", () => {
  const c = caseById("three-sat");
  const satisfies = (mask) => CLAUSES.every((clause) => clause.some((lit) => ((mask >> (Math.abs(lit) - 1)) & 1) === (lit > 0 ? 1 : 0)));
  const count = Array.from({ length: 2 ** VARIABLES }, (_, m) => m).filter(satisfies).length;
  assert.deepEqual(c.facts, { variables: 6, clauses: 8, assignments: 64, satisfying: count });
  assert.equal(count, 20);
  assert.deepEqual(c.verify(c.example()), { ok: true, key: "ok", params: { clauses: 8 }, steps: 8 });
  const none = c.verify([]);
  assert.equal(none.ok, satisfies(0));
  const bad = c.verify([0, 1, 2, 3, 4, 5]);
  assert.equal(bad.ok, satisfies(63));
  if (!bad.ok) assert.match(bad.params.clause, /^\(.* ∨ .* ∨ .*\)$/);
});

test("Hamiltonian cycle: 8 corners, 5,040 orders, 12 distinct cycles by independent search", () => {
  const c = caseById("hamiltonian-cycle");
  const adj = Array.from({ length: HAM_N }, () => new Set());
  for (const [a, b] of HAM_EDGES) {
    adj[a].add(b);
    adj[b].add(a);
  }
  let closedOrders = 0;
  const walk = (path, used) => {
    if (path.length === HAM_N) {
      if (adj[path.at(-1)].has(0)) closedOrders++;
      return;
    }
    for (const next of adj[path.at(-1)]) if (!used.has(next)) walk([...path, next], new Set([...used, next]));
  };
  walk([0], new Set([0]));
  assert.deepEqual(c.facts, { vertices: 8, edges: 14, orderings: factorial(7), cycles: closedOrders / 2 });
  assert.equal(c.facts.orderings, 5040);
  assert.equal(c.facts.cycles, 12);
  assert.deepEqual(c.verify(c.example()).key, "ok");
  assert.equal(c.verify([0, 1]).key, "incomplete");
  const broken = c.verify([0, 2, 4, 6, 1, 3, 5, 7]);
  assert.equal(broken.ok, false);
  assert.ok(["noEdge", "noReturn"].includes(broken.key));
});

test("2-coloring: breadth-first search takes n + 2m steps, far fewer than the 2^n colorings", () => {
  const c = caseById("two-coloring");
  assert.deepEqual(c.facts, { vertices: 8, edges: 10, colorings: 256, bfsSteps: COLOR_N + 2 * COLOR_EDGES.length });
  assert.equal(c.facts.bfsSteps, 28);
  assert.equal(c.facts.colorings, 2 ** 8);
  const { cert } = c.solve();
  assert.deepEqual(c.verify(cert), { ok: true, key: "ok", params: { edges: 10 }, steps: 10 });
  const proper = Array.from({ length: 256 }, (_, m) => m).filter((m) => COLOR_EDGES.every(([a, b]) => ((m >> a) & 1) !== ((m >> b) & 1)));
  assert.equal(proper.length, 2);
  assert.equal(c.verify(Array(COLOR_N).fill(0)).key, "clash");
  assert.equal(c.verify(Array(COLOR_N).fill(null)).key, "incomplete");
  // An odd cycle has no 2-coloring and the search says so.
  assert.equal(bfsColor(3, [[0, 1], [1, 2], [2, 0]]).colors, null);
});

test("factoring: 8,633 = 89 x 97, trial division reaches 89 after 88 tries out of 91", () => {
  const c = caseById("factoring");
  assert.equal(89 * 97, COMPOSITE);
  assert.equal(isPrime(89) && isPrime(97), true);
  assert.deepEqual(c.facts, { n: 8633, limit: Math.floor(Math.sqrt(8633)), candidates: 91, p: 89, q: 97 });
  assert.equal(c.facts.limit, 92);
  let tries = 0;
  let factor = 0;
  for (let d = 2; d <= 92 && !factor; d++) {
    tries++;
    if (COMPOSITE % d === 0) factor = d;
  }
  const state = runSearch(c.search);
  assert.deepEqual([state.first + 1, state.first + 2, state.found], [tries, factor, 1]);
  assert.equal(tries, 88);
  assert.deepEqual(c.searchCert(state), [89, 97]);
  assert.deepEqual(c.verify([89, 97]).params, { a: 89, b: 97, product: 8633, n: 8633 });
  assert.equal(c.verify([89, 97]).ok, true);
  assert.equal(c.verify([89, 96]).ok, false);
  assert.equal(c.verify([89, 96]).params.product, 8544);
  assert.equal(c.verify([1, 8633]).key, "invalid");
  assert.equal(c.verify([NaN, 3]).key, "invalid");
});

test("TSP: 7 cities, 720 orders, shortest 251 by independent brute force; a valid route is not proof of optimality", () => {
  const c = caseById("tsp-optimal");
  const n = COORDS.length;
  const cost = (order) => order.reduce((s, v, i) => s + Math.round(Math.hypot(COORDS[v][0] - COORDS[order[(i + 1) % n]][0], COORDS[v][1] - COORDS[order[(i + 1) % n]][1])), 0);
  let shortest = Infinity;
  let longest = 0;
  let orders = 0;
  const walk = (path, rest) => {
    if (!rest.length) {
      orders++;
      shortest = Math.min(shortest, cost(path));
      longest = Math.max(longest, cost(path));
      return;
    }
    rest.forEach((v, i) => walk([...path, v], rest.filter((_, k) => k !== i)));
  };
  walk([0], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(c.facts, { cities: 7, orderings: orders, tours: orders / 2, shortest, longest });
  assert.deepEqual([orders, shortest], [720, 251]);
  const state = runSearch(c.search);
  assert.equal(state.best, shortest);
  assert.equal(cost(c.searchCert(state)), shortest);
  const r = c.verify(c.example());
  assert.equal(r.ok, true);
  assert.equal(r.partial, true, "a feasible route is not presented as a solved instance");
  assert.equal(r.params.cost, cost(c.example()));
  assert.ok(r.params.cost > shortest, "the example route is valid but not the shortest");
  assert.equal(r.params.legs.split(" + ").map(Number).reduce((a, b) => a + b, 0), r.params.cost);
  assert.equal(dist(0, 1), Math.round(Math.hypot(20, 60)));
  assert.equal(c.verify([0, 1]).key, "incomplete");
});

test("halting: the countdown stops after exactly 6 steps and a short run does not", () => {
  assert.deepEqual(runCountdown(6), { halted: true, steps: 6, budget: 6 });
  assert.equal(runCountdown(10).steps, 6);
  assert.equal(runCountdown(5).halted, false);
  assert.equal(runCountdown(0).halted, false, "zero steps is raised to one");
});

test("halting: the step count is capped and bad input is clamped", () => {
  assert.equal(STEP_CAP, 100000);
  assert.equal(clampSteps(1e9), STEP_CAP);
  assert.equal(clampSteps(-4), 1);
  assert.equal(clampSteps("abc"), 1);
  assert.equal(clampSteps("12.9"), 12);
  assert.equal(clampSteps(DEFAULT_STEPS), DEFAULT_STEPS);
  assert.equal(runGoldbachSearch(1e12).steps, STEP_CAP);
});

test("halting: the Goldbach search tests 4, 6, 8, ... one even number per step and, within the cap, does not stop", () => {
  const first = runGoldbachSearch(1);
  assert.deepEqual([first.halted, first.lastTested, first.pair], [false, 4, [2, 2]]);
  const run = runGoldbachSearch(STEP_CAP);
  assert.equal(run.halted, false);
  assert.equal(run.steps, STEP_CAP);
  assert.equal(run.lastTested, 2 * STEP_CAP + 2);
  const [p, q] = run.pair;
  assert.equal(p + q, run.lastTested);
  assert.ok(isPrime(p) && isPrime(q));
  // Every even number the run covered is a sum of two primes, recomputed here without goldbachPair.
  for (let k = 4; k <= 2000; k += 2) assert.ok(Array.from({ length: k }, (_, p) => p).some((p) => isPrime(p) && isPrime(k - p)), String(k));
  assert.equal(goldbachPair(6)[0] + goldbachPair(6)[1], 6);
  assert.equal(goldbachPair(11), null, "11 is not a sum of two primes: only even numbers are expected to be");
});

const samples = (c) => ({
  set: () => [[], [0], [2, 7, 9], c.example()],
  order: () => [[], [0, 1], [0, 2, 4, 6, 1, 3, 5, 7].slice(0, c.input.items.length), c.example()],
  colors: () => [Array(8).fill(null), Array(8).fill(0), c.example()],
  fields: () => [[89, 96], [1, 2], [NaN, 3], c.example()],
}[c.input.mode]());

// Every placeholder in a case's copy must be something the code computes.
const leaves = (tree, prefix = "") => Object.entries(tree).flatMap(([k, v]) => (typeof v === "object" ? leaves(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]));
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

test("every placeholder in every language's case copy is a number the code computes", () => {
  const supplied = (c) => {
    const names = new Set(Object.keys(c.facts));
    if (c.kind === "demo") for (const k of ["steps", "k", "last", "p", "q", "value"]) names.add(k);
    else {
      for (const cert of samples(c)) for (const k of Object.keys(c.verify(cert).params)) names.add(k);
      if (c.solve) for (const k of Object.keys(c.solve().params)) names.add(k);
      else for (const k of Object.keys(c.searchParams(runSearch(c.search)))) names.add(k);
    }
    return names;
  };
  for (const code of LANGUAGES) {
    for (const c of CASES) {
      const names = supplied(c);
      for (const [key, text] of leaves(translate(code, `cases.${c.id}`))) {
        for (const name of placeholders(text)) assert.ok(names.has(name), `${code} cases.${c.id}.${key}: {${name}}`);
      }
    }
  }
});

test("every result key a case can emit has copy in every language", () => {
  for (const code of LANGUAGES) {
    for (const c of CASES.filter((x) => x.kind !== "demo")) {
      for (const cert of samples(c)) assert.doesNotThrow(() => translate(code, `cases.${c.id}.result.${c.verify(cert).key}`), `${code} ${c.id}`);
    }
  }
});

test("numbers written into the English copy are the ones the code backs", () => {
  const allowed = new Map([
    ["subset-sum", ["1.15", "36", "1972"]],
    ["three-sat", ["1971", "1972"]],
    ["hamiltonian-cycle", ["1972"]],
    ["factoring", ["2", "3", "4", "1", "10", "3.16"]],
    ["two-coloring", ["1", "2"]],
    ["halting", ["0", "1", "4", "6", "8", "2", "1936"]],
  ]);
  for (const c of CASES) {
    for (const [key, text] of leaves(translate("en", `cases.${c.id}`))) {
      const bare = text.replace(/\{cite:[^}]*\}/g, "").replace(/\{\w+\}/g, "").replace(/\b3-SAT\b|\b2-coloring\b/g, "");
      for (const token of bare.match(/\d[\d.]*\d|\d/g) ?? []) assert.ok((allowed.get(c.id) ?? []).includes(token), `${c.id}.${key}: ${token}`);
    }
  }
  assert.equal(TextForCheck.halting.includes("4, 6, 8"), true);
  assert.equal(Math.sqrt(10).toFixed(2), "3.16");
  assert.equal(runGoldbachSearch(3).lastTested, 8);
  assert.ok(translate("en", "cases.halting.note").includes("1936"));
  assert.ok(translate("en", "cases.two-coloring.certificate").includes("color 1") && translate("en", "cases.two-coloring.certificate").includes("color 2"));
});
const TextForCheck = { halting: translate("en", "cases.halting.codeB") };

test("copy stays honest: halting never claims non-termination, TSP never claims a check proves optimality, factoring says membership is unresolved", () => {
  const all = (id) => leaves(translate("en", `cases.${id}`)).map(([, t]) => t).join(" ");
  assert.doesNotMatch(all("halting"), /\b(never|does not|will not|won't|doesn't|cannot|can't) (halt|stop)\b/i);
  assert.doesNotMatch(all("halting"), /\bruns? forever\b|\bdoes not terminate\b/i);
  assert.match(translate("en", "cases.halting.resultB.running"), /does not say whether it ever will/);
  assert.match(translate("en", "cases.halting.note"), /proves nothing/);
  assert.match(translate("en", "cases.halting.aboutB"), /exactly when Goldbach's conjecture is false/);
  assert.match(translate("en", "cases.tsp-optimal.result.ok"), /does not show that it is the shortest/);
  assert.match(translate("en", "cases.tsp-optimal.note"), /does not prove that no shorter route exists/);
  assert.match(translate("en", "cases.factoring.note"), /whether it is in P is unresolved/);
  assert.match(translate("en", "cases.two-coloring.note"), /in P/);
});

test("the result keys a case can emit are exactly the ones its copy defines", () => {
  const keysOf = (c, certs) => new Set(certs.map((cert) => c.verify(cert).key));
  const copyKeys = (id) => new Set(Object.keys(translate("en", `cases.${id}.result`)));
  const masks = (n) => Array.from({ length: 2 ** n }, (_, m) => Array.from({ length: n }, (_, i) => i).filter((i) => (m >> i) & 1));
  const prefixes = (n) => Array.from({ length: n + 1 }, (_, k) => Array.from({ length: k }, (_, i) => i));
  const orders = Array.from({ length: factorial(7) }, (_, i) => [0, ...permutationAt(7, i).map((v) => v + 1)]);
  const colorings = Array.from({ length: 3 ** 8 }, (_, m) => Array.from({ length: 8 }, (_, i) => [null, 0, 1][Math.floor(m / 3 ** i) % 3]));
  const cases = {
    "subset-sum": masks(12),
    "three-sat": masks(6),
    "hamiltonian-cycle": [...orders, [0, 1]],
    "two-coloring": colorings,
    factoring: [[89, 97], [89, 96], [1, 2], [NaN, 3]],
    "tsp-optimal": [...prefixes(6), [0, 1, 2, 3, 4, 5, 6]],
  };
  for (const [id, certs] of Object.entries(cases)) assert.deepEqual([...keysOf(caseById(id), certs)].sort(), [...copyKeys(id)].sort(), id);
});

test("halting: step input is parsed, empty and non-positive input is rejected, large input is capped", () => {
  assert.deepEqual(parseSteps("25"), { ok: true, steps: 25 });
  assert.deepEqual(parseSteps(" 7 "), { ok: true, steps: 7 });
  assert.deepEqual(parseSteps("1e9"), { ok: true, steps: STEP_CAP });
  for (const bad of ["abc", "-5", "", "   ", "0", undefined, null, "NaN"]) assert.equal(parseSteps(bad).ok, false, String(bad));
});

test("halting: the result copy is singular for one step in every language and plural otherwise", () => {
  for (const lang of ["en", "pt", "es"]) {
    assert.equal(resultKey(lang, "resultA", { halted: false, steps: 1 }), "resultA.runningOne");
    assert.equal(resultKey(lang, "resultA", { halted: true, steps: 1 }), "resultA.haltedOne");
    assert.equal(resultKey(lang, "resultB", { halted: false, steps: 1 }), "resultB.runningOne");
    assert.equal(resultKey(lang, "resultB", { halted: true, steps: 1, counterexample: 4 }), "resultB.halted");
    assert.equal(resultKey(lang, "resultA", { halted: false, steps: 2 }), "resultA.running");
    assert.equal(resultKey(lang, "resultB", { halted: false, steps: 50 }), "resultB.running");
    for (const key of ["resultA.haltedOne", "resultA.runningOne", "resultB.runningOne"]) {
      assert.match(translate(lang, `cases.halting.${key}`, { p: 2, q: 2 }), /\b1 (step|paso|passo)\b/, `${lang} ${key}`);
    }
    assert.doesNotMatch(translate(lang, "cases.halting.resultA.runningOne"), /steps|pasos|passos/);
  }
});

test("indexOfCertificate maps each solution's certificate back to its candidate, in every mode", async () => {
  const { installDom } = await import("./fake-dom.js");
  installDom();
  const { indexOfCertificate, solutionsOf } = await import("../js/views/check.js");
  for (const c of CASES.filter((x) => x.search)) {
    const list = solutionsOf(c);
    assert.ok(list.length > 0, c.id);
    for (const i of list) assert.equal(indexOfCertificate(c, c.searchCert({ first: i, bestIndex: i })), i, `${c.id} ${i}`);
  }
  const colors = caseById("two-coloring");
  for (const m of solutionsOf(colors)) assert.equal(indexOfCertificate(colors, colors.input.items.map((_, i) => (m >> i) & 1)), m);
});

test("indexOfCertificate answers -1 for a certificate that names no candidate", async () => {
  const { indexOfCertificate } = await import("../js/views/check.js");
  assert.equal(indexOfCertificate(caseById("hamiltonian-cycle"), [0, 1, 2]), -1);
  assert.equal(indexOfCertificate(caseById("two-coloring"), [0, null, 1, 1, 0, 0, 1, 0]), -1);
  assert.equal(indexOfCertificate(caseById("factoring"), [2, 3]), -1);
  assert.equal(indexOfCertificate(caseById("factoring"), [1, COMPOSITE]), -1);
  assert.equal(indexOfCertificate(caseById("subset-sum"), []), 0);
});

test("solutionsOf lists exactly the candidates the search accepts, and the one best tour", async () => {
  const { solutionsOf } = await import("../js/views/check.js");
  for (const [id, count] of [["subset-sum", 19], ["three-sat", 20], ["factoring", 1], ["tsp-optimal", 1]]) assert.equal(solutionsOf(caseById(id)).length, count, id);
  const sat = caseById("three-sat");
  assert.deepEqual(solutionsOf(sat), Array.from({ length: sat.search.total }, (_, i) => i).filter((i) => sat.search.score(i) !== null));
  assert.equal(solutionsOf(caseById("two-coloring")).length, 2);
  assert.equal(solutionsOf(sat), solutionsOf(sat), "cached");
});
