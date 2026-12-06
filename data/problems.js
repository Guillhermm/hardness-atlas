// cls: p | gray | npc | nph.
// bound: a language-free formula (`bound`) or a keyed phrase the locale translates (`boundKey`).
// collapsesIfPEqNP: an optimization problem that becomes polynomial if P = NP (binary search on the bound plus self-reduction).
// Chess, Go and halting stay out of reach and do not carry it.
// boundNote: true when the locale has problems.<id>.boundNote, the words that sit under the formula.
// boundStatus: 'best-known' only where the research notes confirm the bound is the best known
// worst case; 'classical' for a standard or landmark algorithm that may have been beaten;
// 'none' when no specific bound is claimed.
const problems = [
  { id: 'sorting', cls: 'p', x: 120, y: 210, icon: 'sort', bound: 'O(n log n)', boundStatus: 'best-known', sources: { cls: ['cormen2009'], bound: ['cormen2009', 'knuth1970'], fact: ['knuth1998'] } },
  { id: 'minimum-spanning-tree', cls: 'p', x: 120, y: 300, icon: 'tree', bound: 'O(m α(m, n))', boundNote: true, boundStatus: 'best-known', sources: { cls: ['kruskal1956'], bound: ['chazelle2000', 'karger1995'], fact: ['kruskal1956'] } },
  { id: 'primality', cls: 'p', x: 120, y: 390, icon: 'prime', moved: true, bound: 'O((log N)^7)', boundStatus: 'classical', sources: { cls: ['agrawal2004', 'pratt1975'], bound: ['lenstra2019', 'agrawal2004'], fact: ['agrawal2004'] } },
  { id: '2-sat', cls: 'p', x: 195, y: 170, icon: 'sat2', bound: 'O(n + m)', boundStatus: 'best-known', sources: { cls: ['aspvall1979'], bound: ['aspvall1979'], fact: ['aspvall1979'] } },
  { id: '2-coloring', cls: 'p', x: 195, y: 260, icon: 'col2', bound: 'O(n + m)', boundStatus: 'best-known', sources: { cls: ['cormen2009'], bound: ['cormen2009'], fact: ['cormen2009'] } },
  { id: 'matching', cls: 'p', x: 195, y: 350, icon: 'match', bound: 'O(m sqrt(n))', boundStatus: 'classical', sources: { cls: ['edmonds1965'], bound: ['micali1980'], fact: ['edmonds1965'] } },
  { id: 'linear-programming', cls: 'p', x: 195, y: 440, icon: 'lp', moved: true, bound: 'O(n^3.5 · L)', boundNote: true, boundStatus: 'classical', sources: { cls: ['khachiyan1979'], bound: ['khachiyan1979', 'karmarkar1984'], fact: ['dantzig1951', 'klee1972', 'khachiyan1979'] } },
  { id: 'eulerian-circuit', cls: 'p', x: 270, y: 210, icon: 'house', bound: 'O(n + m)', boundStatus: 'best-known', sources: { cls: ['euler1741', 'hierholzer1873'], bound: ['hierholzer1873'], fact: ['euler1741', 'hierholzer1873'] } },
  { id: 'shortest-path', cls: 'p', x: 270, y: 300, icon: 'spath', bound: 'O(m + n log n)', boundStatus: 'classical', sources: { cls: ['dijkstra1959'], bound: ['fredman1987'], fact: ['fredman1987', 'duan2025'] } },
  { id: 'min-cut', cls: 'p', x: 270, y: 390, icon: 'mincut', bound: 'O(m^(1+ε))', boundNote: true, boundStatus: 'best-known', sources: { cls: ['ford1956', 'edmonds1972'], bound: ['chen2022'], fact: ['ford1956', 'orlin2013'] } },

  { id: 'factoring', cls: 'gray', x: 397, y: 230, icon: 'factor', boundKey: 'subexponential', boundStatus: 'classical', sources: { cls: ['pratt1975', 'lenstra1993'], bound: ['lenstra1993'], fact: ['shor1994', 'rivest1978'] } },
  { id: 'graph-isomorphism', cls: 'gray', x: 397, y: 330, icon: 'iso', bound: '2^((log n)^c)', boundNote: true, boundStatus: 'best-known', sources: { cls: ['babai2016'], bound: ['babai2015', 'babai2016'], fact: ['babai2016'] } },
  { id: 'discrete-log', cls: 'gray', x: 397, y: 430, icon: 'dlog', boundKey: 'subexponential', boundStatus: 'classical', sources: { cls: ['gordon1993'], bound: ['gordon1993'], fact: ['diffie1976', 'shor1994'] } },

  { id: 'sat', cls: 'npc', x: 495, y: 110, icon: 'sat', bound: 'O(2^n · n · m)', boundNote: true, boundStatus: 'classical', sources: { cls: ['cook1971', 'levin1973'], bound: [], fact: ['cook1971', 'levin1973', 'karp1972'] } },
  { id: '3-sat', cls: 'npc', x: 495, y: 190, icon: 'sat3', bound: 'O(1.308^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972'], bound: ['paturi2005', 'hertli2014'], fact: ['aspvall1979', 'karp1972', 'hansen2019', 'scheder2024'] } },
  { id: '3-coloring', cls: 'npc', x: 495, y: 270, icon: 'col3', bound: 'O(1.3289^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['garey1976'], bound: ['beigel2005', 'meijer2023', 'yamano2026'], fact: ['appel1977', 'garey1976'] } },
  { id: 'clique', cls: 'npc', x: 495, y: 350, icon: 'clique', bound: 'O(n^k · k^2)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972'], bound: [], fact: ['karp1972', 'hastad1999', 'zuckerman2006'] } },
  { id: 'vertex-cover', cls: 'npc', x: 495, y: 430, icon: 'cover', bound: 'O(1.25284^k)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972'], bound: ['harris2024', 'chen2010'], fact: ['downey1999'] } },
  { id: 'hamiltonian-cycle', cls: 'npc', x: 495, y: 510, icon: 'dodeca', bound: 'O(1.657^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972'], bound: ['bjorklund2010'], fact: ['hamilton1857'] } },
  { id: 'integer-programming', cls: 'npc', x: 575, y: 130, icon: 'ip', bound: '(log n)^(c·n)', boundNote: true, boundStatus: 'best-known', sources: { cls: ['karp1972', 'papadimitriou1981'], bound: ['reis2023'], fact: ['karp1972'] } },
  { id: 'minesweeper', cls: 'npc', x: 575, y: 210, icon: 'mine', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['kaye2000'], bound: ['kaye2000'], fact: ['kaye2000'] } },
  { id: 'sudoku', cls: 'npc', x: 575, y: 290, icon: 'sudoku', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['yato2003'], bound: ['yato2003'], fact: ['yato2003'] } },
  { id: '3d-matching', cls: 'npc', x: 575, y: 370, icon: 'match3', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['karp1972'], bound: ['karp1972'], fact: ['edmonds1965', 'karp1972'] } },
  { id: 'longest-path', cls: 'npc', x: 575, y: 450, icon: 'lpath', bound: 'O(n^2 · 2^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['garey1979'], bound: ['bellman1962', 'held1962'], fact: ['dijkstra1959', 'garey1979'] } },
  { id: 'tsp-decision', cls: 'npc', x: 575, y: 530, icon: 'route', bound: 'O(n^2 · 2^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['garey1979'], bound: ['held1962', 'bellman1962', 'stoian2024'], fact: ['applegate2006'] } },
  { id: 'knapsack', cls: 'npc', x: 655, y: 190, icon: 'bag', bound: 'O(n · W)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972', 'garey1979'], bound: ['bellman1957'], fact: ['garey1979'] } },
  { id: 'subset-sum', cls: 'npc', x: 655, y: 270, icon: 'sum', bound: 'O(2^(n/2))', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972'], bound: ['horowitz1974', 'chen2023'], fact: ['karp1972'] } },
  { id: 'max-cut', cls: 'npc', x: 655, y: 350, icon: 'maxcut', bound: 'O(1.732^n)', boundNote: true, boundStatus: 'classical', sources: { cls: ['karp1972', 'garey1976'], bound: ['williams2005'], fact: ['goemans1995', 'garey1976'] } },
  { id: 'tetris', cls: 'npc', x: 655, y: 430, icon: 'tetris', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['demaine2003'], bound: ['demaine2003'], fact: ['demaine2003'] } },

  { id: 'tsp-optimal', cls: 'nph', collapsesIfPEqNP: true, x: 830, y: 110, icon: 'routeopt', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['krentel1986', 'garey1979'], bound: ['applegate2006'], fact: ['papadimitriou1984', 'krentel1986'] } },
  { id: 'vrp', cls: 'nph', collapsesIfPEqNP: true, x: 930, y: 110, icon: 'vrp', boundKey: 'no-polynomial-known', boundStatus: 'none', sources: { cls: ['lenstra1981'], bound: ['uchoa2017'], fact: ['dantzig1959', 'uchoa2017'] } },
  { id: 'chess', cls: 'nph', x: 830, y: 260, icon: 'chess', boundKey: 'exponential-proved', boundStatus: 'none', sources: { cls: ['fraenkel1981'], bound: ['fraenkel1981'], fact: ['fraenkel1981', 'hartmanis1965'] } },
  { id: 'go', cls: 'nph', x: 930, y: 260, icon: 'go', boundKey: 'exponential-proved', boundStatus: 'none', sources: { cls: ['robson1983'], bound: ['robson1983'], fact: ['robson1983', 'demaine2001', 'hartmanis1965'] } },
  { id: 'halting', cls: 'nph', undecidable: true, x: 880, y: 520, icon: 'halt', boundKey: 'undecidable', boundStatus: 'none', sources: { cls: ['turing1936'], bound: ['turing1936'], fact: ['turing1936'] } },
];

export default problems;
