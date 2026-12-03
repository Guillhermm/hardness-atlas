import { adjacencySet, circleLayout, edgeKey, letter } from "./util.js";

export const N = 8;
export const EDGES = [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 6], [6, 7], [7, 0], [1, 4], [2, 7]];
const adjacent = adjacencySet(EDGES);
const nodes = circleLayout(N).map((p, i) => ({ ...p, label: letter(i) }));

// Breadth-first search. One step is visiting a vertex or looking along one edge from one end, so a full
// run costs n + 2m steps (O(n + m)). Returns null for the colors if an odd cycle is found.
export const bfsColor = (n = N, edges = EDGES) => {
  const neighbors = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    neighbors[a].push(b);
    neighbors[b].push(a);
  }
  const color = Array(n).fill(null);
  let steps = 0;
  for (let start = 0; start < n; start++) {
    if (color[start] !== null) continue;
    color[start] = 0;
    const queue = [start];
    while (queue.length) {
      const v = queue.shift();
      steps++;
      for (const w of neighbors[v]) {
        steps++;
        if (color[w] === null) {
          color[w] = 1 - color[v];
          queue.push(w);
        } else if (color[w] === color[v]) return { colors: null, steps };
      }
    }
  }
  return { colors: color, steps };
};

const solved = bfsColor();

export default {
  id: "two-coloring",
  problemId: "2-coloring",
  sources: ["cormen2009"],
  display: { type: "graph", nodes, edges: EDGES },
  input: { mode: "colors", items: nodes.map((n) => ({ label: n.label })), colorCount: 2 },
  facts: { vertices: N, edges: EDGES.length, colorings: 2 ** N, bfsSteps: solved.steps },
  verify: (cert) => {
    const missing = cert.filter((c) => c === null || c === undefined).length;
    if (missing) return { ok: false, key: "incomplete", params: { missing }, steps: 0 };
    for (let i = 0; i < EDGES.length; i++) {
      const [a, b] = EDGES[i];
      if (cert[a] === cert[b]) return { ok: false, key: "clash", params: { a: letter(a), b: letter(b) }, steps: i + 1 };
    }
    return { ok: true, key: "ok", params: { edges: EDGES.length }, steps: EDGES.length };
  },
  example: () => solved.colors,
  // P: finding is as cheap as checking, so there is a method to run instead of a brute-force search.
  solve: () => ({ cert: solved.colors, params: { steps: solved.steps, vertices: N, edges: EDGES.length, colorings: 2 ** N } }),
};
