// Same flavor of question, opposite sides of the P / NP-complete border.
const twins = [
  { id: 'euler-hamilton', a: 'eulerian-circuit', b: 'hamiltonian-cycle', sources: ['euler1741', 'karp1972'] },
  { id: 'shortest-longest', a: 'shortest-path', b: 'longest-path', sources: ['dijkstra1959', 'garey1979'] },
  { id: 'two-three-sat', a: '2-sat', b: '3-sat', sources: ['aspvall1979', 'karp1972'] },
  { id: 'two-three-coloring', a: '2-coloring', b: '3-coloring', sources: ['cormen2009', 'garey1976'] },
  { id: 'min-max-cut', a: 'min-cut', b: 'max-cut', sources: ['ford1956', 'karp1972'] },
  { id: 'pairs-triples', a: 'matching', b: '3d-matching', sources: ['edmonds1965', 'karp1972'] },
  { id: 'lp-ip', a: 'linear-programming', b: 'integer-programming', sources: ['khachiyan1979', 'karp1972'] },
];

export default twins;
