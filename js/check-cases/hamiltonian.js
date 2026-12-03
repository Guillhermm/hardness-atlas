import { adjacencySet, circleLayout, edgeKey, letter, permutationAt, factorial, runSearch } from "./util.js";

export const N = 8;
// The ring is not in the graph: the only guaranteed cycles use the steps-of-three edges and the chords.
export const EDGES = [[0, 3], [3, 6], [6, 1], [1, 4], [4, 7], [7, 2], [2, 5], [5, 0], [0, 1], [2, 3], [4, 5], [6, 7], [0, 4], [1, 5]];
const adjacent = adjacencySet(EDGES);
const nodes = circleLayout(N).map((p, i) => ({ ...p, label: letter(i) }));

// order[0] is fixed to vertex 0, so 7! candidates cover every cycle twice (once per direction).
const closed = (order) => order.every((v, i) => adjacent.has(edgeKey(v, order[(i + 1) % order.length])));
const orderAt = (index) => [0, ...permutationAt(N - 1, index).map((v) => v + 1)];
const search = { total: factorial(N - 1), score: (i) => (closed(orderAt(i)) ? 0 : null) };
const solved = runSearch(search);

export default {
  id: "hamiltonian-cycle",
  problemId: "hamiltonian-cycle",
  sources: ["karp1972", "hamilton1857"],
  display: { type: "graph", nodes, edges: EDGES },
  input: { mode: "order", items: nodes.map((n) => ({ label: n.label })) },
  facts: { vertices: N, edges: EDGES.length, orderings: search.total, cycles: solved.found / 2 },
  // The certificate is the order of the corners; each of the 8 steps is one edge lookup.
  verify: (cert) => {
    if (cert.length < N) return { ok: false, key: "incomplete", params: { picked: cert.length, needed: N }, steps: 0 };
    for (let i = 0; i < N; i++) {
      const a = cert[i];
      const b = cert[(i + 1) % N];
      if (!adjacent.has(edgeKey(a, b))) {
        return { ok: false, key: i === N - 1 ? "noReturn" : "noEdge", params: { from: letter(a), to: letter(b) }, steps: i + 1 };
      }
    }
    return { ok: true, key: "ok", params: { edges: N }, steps: N };
  },
  example: () => orderAt(solved.first),
  search,
  searchCert: (state) => orderAt(state.first),
  searchParams: (state) => ({ total: search.total, found: state.found, cycles: state.found / 2, tests: state.first + 1 }),
};
