import { factorial, letter, permutationAt, runSearch } from "./util.js";

export const COORDS = [[10, 20], [30, 80], [55, 35], [70, 90], [88, 50], [45, 8], [18, 55]];
const N = COORDS.length;
export const dist = (a, b) => Math.round(Math.hypot(COORDS[a][0] - COORDS[b][0], COORDS[a][1] - COORDS[b][1]));
const nodes = COORDS.map(([x, y], i) => ({ x, y, label: letter(i) }));

export const tourCost = (order) => order.reduce((sum, v, i) => sum + dist(v, order[(i + 1) % order.length]), 0);
const orderAt = (index) => [0, ...permutationAt(N - 1, index).map((v) => v + 1)];
const search = { total: factorial(N - 1), score: (i) => tourCost(orderAt(i)) };
const solved = runSearch(search);

const costs = Array.from({ length: search.total }, (_, i) => tourCost(orderAt(i)));
// The example is a valid route of median cost: it checks out and is plainly not the shortest.
const middleIndex = costs.map((c, i) => [c, i]).sort((x, y) => x[0] - y[0])[Math.floor(search.total / 2)][1];

export default {
  id: "tsp-optimal",
  problemId: "tsp-optimal",
  sources: ["papadimitriou1984", "krentel1986", "garey1979"],
  display: { type: "cities", nodes, distance: dist },
  input: { mode: "order", items: nodes.map((n) => ({ label: n.label })) },
  facts: { cities: N, orderings: search.total, tours: search.total / 2, shortest: solved.best, longest: Math.max(...costs) },
  // Verifying reads one distance per leg: it shows the route is a tour and what it costs, nothing more.
  verify: (cert) => {
    if (cert.length < N) return { ok: false, key: "incomplete", params: { picked: cert.length, needed: N }, steps: 0 };
    const legs = cert.map((v, i) => dist(v, cert[(i + 1) % N]));
    const cost = legs.reduce((a, b) => a + b, 0);
    // partial: the route checks out, but that is not a claim of success the view should celebrate.
    return { ok: true, partial: true, key: "ok", params: { cost, legs: legs.join(" + "), stops: N }, steps: N };
  },
  example: () => orderAt(middleIndex),
  search,
  searchCert: (state) => orderAt(state.bestIndex),
  searchParams: (state) => ({ total: search.total, tours: search.total / 2, shortest: state.best }),
};
