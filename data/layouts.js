// Where everything sits on the map, once per layout: region shapes, label anchors and one [x, y] per problem id.
// The landscape drawing (1000 x 640) is the wide map; the portrait one (480 x 1250) stacks the same regions top
// to bottom for narrow screens: P, the gray zone, NP-complete, then the NP-hard band with the undecidable box.
const ellipse = (cx, cy, rx, ry) => ({ kind: 'ellipse', cx, cy, rx, ry });
const rect = (x, y, width, height, rx) => ({ kind: 'rect', x, y, width, height, rx });
const scaled = (e, k) => ellipse(e.cx, e.cy, e.rx * k, e.ry * k);
const inset = (r, d) => rect(r.x + d, r.y + d, r.width - 2 * d, r.height - 2 * d, r.rx - d);

const landscapeNp = ellipse(390, 330, 370, 290);
const portraitNp = rect(14, 10, 452, 935, 80);

const landscape = {
  width: 1000,
  height: 640,
  shapes: {
    np: landscapeNp,
    p: ellipse(195, 330, 150, 225),
    gray: ellipse(397, 330, 40, 150),
    nph: rect(450, 15, 535, 610, 36),
    undec: rect(790, 440, 180, 165, 20),
  },
  contours: { np: [scaled(landscapeNp, 0.92), scaled(landscapeNp, 0.82)], p: [ellipse(195, 330, 150 * 0.88, 225 * 0.88)] },
  labels: {
    p: [195, 138], np: [300, 594], gray: [397, 165], npc: [520, 588], nph: [880, 52],
    optimization: [880, 186], games: [880, 336], undecidable: [880, 470],
  },
  edgeLabel: { minLength: 100, minDy: 0, dy: -4 },
  pos: {
      'sorting': [120, 210],
      'minimum-spanning-tree': [120, 300],
      'primality': [120, 390],
      '2-sat': [195, 170],
      '2-coloring': [195, 260],
      'matching': [195, 350],
      'linear-programming': [195, 440],
      'eulerian-circuit': [270, 210],
      'shortest-path': [270, 300],
      'min-cut': [270, 390],
      'factoring': [397, 230],
      'graph-isomorphism': [397, 330],
      'discrete-log': [397, 430],
      'sat': [495, 110],
      '3-sat': [495, 190],
      '3-coloring': [495, 270],
      'clique': [495, 350],
      'vertex-cover': [495, 430],
      'hamiltonian-cycle': [495, 510],
      'integer-programming': [575, 130],
      'minesweeper': [575, 210],
      'sudoku': [575, 290],
      '3d-matching': [575, 370],
      'longest-path': [575, 450],
      'tsp-decision': [575, 530],
      'knapsack': [655, 190],
      'subset-sum': [655, 270],
      'max-cut': [655, 350],
      'tetris': [655, 430],
      'tsp-optimal': [830, 110],
      'vrp': [930, 110],
      'chess': [830, 260],
      'go': [930, 260],
      'halting': [880, 520],
  },
};

const portraitNpHalf = inset(portraitNp, 14);
const portrait = {
  width: 480,
  height: 1250,
  shapes: {
    np: portraitNp,
    p: rect(40, 76, 400, 296, 56),
    gray: rect(40, 392, 400, 96, 48),
    nph: rect(4, 508, 472, 734, 30),
    undec: rect(130, 1108, 220, 124, 20),
  },
  contours: { np: [portraitNpHalf, inset(portraitNp, 28)], p: [inset(rect(40, 76, 400, 296, 56), 14)] },
  labels: {
    p: [240, 116], np: [240, 54], gray: [74, 448], npc: [240, 538], nph: [240, 976],
    optimization: [140, 1000], games: [340, 1000], undecidable: [240, 1134],
  },
  edgeLabel: { minLength: 40, minDy: 40, dy: 8 },
  pos: {
    // P: three rows, 3 / 4 / 3
    'eulerian-circuit': [140, 168], 'shortest-path': [240, 168], 'min-cut': [340, 168],
    'sorting': [105, 246], 'minimum-spanning-tree': [195, 246], 'primality': [285, 246], 'linear-programming': [375, 246],
    '2-sat': [140, 324], '2-coloring': [240, 324], 'matching': [340, 324],
    // gray zone
    'factoring': [140, 436], 'graph-isomorphism': [240, 436], 'discrete-log': [340, 436],
    // NP-complete: a 4 x 4 grid, reductions flowing downward
    'integer-programming': [90, 600], 'sat': [190, 600], '3-sat': [290, 600], 'sudoku': [390, 600],
    'clique': [90, 696], 'minesweeper': [190, 696], '3-coloring': [290, 696], 'subset-sum': [390, 696],
    'vertex-cover': [90, 792], 'max-cut': [190, 792], '3d-matching': [290, 792], 'knapsack': [390, 792],
    'longest-path': [90, 888], 'hamiltonian-cycle': [190, 888], 'tsp-decision': [290, 888], 'tetris': [390, 888],
    // NP-hard: optimization and games side by side, undecidable below
    'vrp': [90, 1050], 'tsp-optimal': [190, 1050], 'chess': [290, 1050], 'go': [390, 1050],
    'halting': [240, 1176],
  },
};

export const LAYOUTS = { landscape, portrait };
export default LAYOUTS;
