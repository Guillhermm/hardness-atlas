// { from, to }: an efficient algorithm for `to` would give one for `from`.
// `via` names an intermediate problem; the locale translates it (via.<key>).
const reductions = [
  { from: 'sat', to: '3-sat', sources: ['cook1971', 'karp1972'] },
  { from: 'sat', to: 'clique', sources: ['karp1972'] },
  { from: 'sat', to: 'integer-programming', sources: ['karp1972'] },
  { from: 'sat', to: 'minesweeper', sources: ['kaye2000'] },
  { from: 'clique', to: 'vertex-cover', sources: ['karp1972'] },
  { from: 'vertex-cover', to: 'hamiltonian-cycle', sources: ['karp1972'] },
  { from: 'hamiltonian-cycle', to: 'tsp-decision', sources: ['garey1979'] },
  { from: 'hamiltonian-cycle', to: 'longest-path', sources: ['garey1979'] },
  { from: '3-sat', to: '3-coloring', sources: ['garey1976'] },
  { from: '3-coloring', to: '3d-matching', via: 'exact-cover', sources: ['karp1972'] },
  { from: '3-coloring', to: 'subset-sum', via: 'exact-cover', sources: ['karp1972'] },
  { from: 'subset-sum', to: 'knapsack', sources: ['karp1972'] },
  { from: 'subset-sum', to: 'max-cut', via: 'partition', sources: ['karp1972', 'garey1976'] },
  { from: '3d-matching', to: 'tetris', via: '3-partition', sources: ['demaine2003', 'garey1975'] },
  { from: 'tsp-decision', to: 'tsp-optimal', sources: ['garey1979'] },
  { from: 'tsp-optimal', to: 'vrp', sources: ['dantzig1959'] },
];

export default reductions;
