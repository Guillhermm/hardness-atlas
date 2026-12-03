export const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));

// The index-th permutation of 0..n-1 in lexicographic order (factoradic unranking).
export const permutationAt = (n, index) => {
  const pool = Array.from({ length: n }, (_, i) => i);
  const out = [];
  let rest = index;
  for (let k = n; k >= 1; k--) {
    const f = factorial(k - 1);
    out.push(pool.splice(Math.floor(rest / f), 1)[0]);
    rest %= f;
  }
  return out;
};

export const newSearch = () => ({ next: 0, found: 0, first: -1, best: null, bestIndex: -1, done: false });

// A search enumerates candidates 0..total-1. score(i) is null for a non-solution and a number for a
// solution (lower is better), so one loop serves "find any" and "find the cheapest".
export const stepSearch = (search, state, chunk) => {
  const end = Math.min(search.total, state.next + chunk);
  let { found, first, best, bestIndex } = state;
  for (let i = state.next; i < end; i++) {
    const s = search.score(i);
    if (s === null) continue;
    found++;
    if (first < 0) first = i;
    if (best === null || s < best) {
      best = s;
      bestIndex = i;
    }
  }
  return { next: end, found, first, best, bestIndex, done: end >= search.total };
};

export const runSearch = (search) => stepSearch(search, newSearch(), search.total);

export const SEARCH_FRAMES = 90;
export const chunkFor = (total) => Math.max(1, Math.ceil(total / SEARCH_FRAMES));

export const letter = (i) => String.fromCharCode(65 + i);

// Vertices on a circle, starting at the top, clockwise. Coordinates in a 0..100 box.
export const circleLayout = (n) => Array.from({ length: n }, (_, i) => {
  const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return { x: 50 + 38 * Math.cos(angle), y: 50 + 38 * Math.sin(angle) };
});

export const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const adjacencySet = (edges) => new Set(edges.map(([a, b]) => edgeKey(a, b)));
