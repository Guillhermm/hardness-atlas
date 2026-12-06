import { formatNumber, superscript } from './format.js';

// Everything is in log10 of seconds unless stated otherwise, so 13.8 billion years
// and 100! both fit in a float.
export const YEAR = 3.156e7;
export const UNIVERSE_YEARS = 13.8e9;
export const LMIN = -9;
export const LMAX = 30;

export const log10Fact = (n) => {
  let s = 0;
  for (let k = 2; k <= n; k++) s += Math.log10(k);
  return s;
};

// ln Γ(x) by the Lanczos approximation (g = 7, nine terms), good to about 1e-15 for x >= 0.5.
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const lnGamma = (x) => {
  const z = x - 1;
  let a = LANCZOS[0];
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
};

// log10 of x! for any real x >= 0, through Γ(x + 1). Equal to log10Fact at the integers; between them the curve is smooth.
export const log10Gamma1p = (x) => lnGamma(x + 1) / Math.LN10;

// log10 of the operation count for input size n. One operation takes one nanosecond.
export const GROWTH = [
  { id: 'log-n', label: 'log n', cls: 'p', log10: (n) => Math.log10(Math.log2(n)) },
  { id: 'n', label: 'n', cls: 'p', log10: (n) => Math.log10(n) },
  { id: 'n-log-n', label: 'n log n', cls: 'p', log10: (n) => Math.log10(n * Math.log2(n)) },
  { id: 'n-squared', label: 'n²', cls: 'p', log10: (n) => 2 * Math.log10(n) },
  { id: 'n-cubed', label: 'n³', cls: 'p', log10: (n) => 3 * Math.log10(n) },
  { id: 'two-to-n', label: '2ⁿ', cls: 'npc', log10: (n) => n * Math.log10(2) },
  { id: 'n-factorial', label: 'n!', cls: 'nph', log10: log10Fact },
];

export const NS_EXPONENT = 9;

// log10 of the running time in seconds, at one nanosecond per operation.
export const logSeconds = (fn, n) => fn.log10(n) - NS_EXPONENT;

// Bar position in percent along the axis.
export const pos = (lg) => Math.max(0, Math.min(100, ((lg - LMIN) / (LMAX - LMIN)) * 100));

// The dot row: one lit dot per 1/39 of the axis; the two exponential-and-worse rows turn orange.
export const DOT_COUNT = 39;
export const litDots = (lg) => Math.round((pos(lg) / 100) * DOT_COUNT);
export const isHot = (fn) => fn.id === 'two-to-n' || fn.id === 'n-factorial';

export const AXIS_TICKS = [
  { key: 'microsecond', lg: -6 },
  { key: 'second', lg: 0 },
  { key: 'year', lg: Math.log10(YEAR) },
  { key: 'universe', lg: Math.log10(YEAR * UNIVERSE_YEARS) },
];

// Turns log10(seconds) into {key, value}. Views translate the key and format the value.
// Keys: ns, us, ms, s, min, h, days, years, millionYears, billionYears, universeAges,
// universePower (value is the exponent: 10^value universe ages).
export const humanize = (lg) => {
  if (lg < -6) return { key: 'ns', value: 10 ** (lg + 9) };
  if (lg < -3) return { key: 'us', value: 10 ** (lg + 6) };
  if (lg < 0) return { key: 'ms', value: 10 ** (lg + 3) };
  if (lg < Math.log10(60)) return { key: 's', value: 10 ** lg };
  if (lg < Math.log10(3600)) return { key: 'min', value: 10 ** lg / 60 };
  if (lg < Math.log10(86400)) return { key: 'h', value: 10 ** lg / 3600 };
  if (lg < Math.log10(YEAR)) return { key: 'days', value: 10 ** lg / 86400 };
  const ly = lg - Math.log10(YEAR);
  if (ly < 6) return { key: 'years', value: 10 ** ly };
  if (ly < Math.log10(UNIVERSE_YEARS)) {
    return ly >= 9
      ? { key: 'billionYears', value: 10 ** (ly - 9) }
      : { key: 'millionYears', value: 10 ** (ly - 6) };
  }
  const k = ly - Math.log10(UNIVERSE_YEARS);
  if (k < 6) return { key: 'universeAges', value: 10 ** k };
  return { key: 'universePower', value: Math.floor(k) };
};

export const outOfScale = (lg) => lg > LMAX;

// A count past one day of work at one step per nanosecond is out of practical reach. 16! (about 5.8 hours) is the
// largest count on the by-complexity table below it, and its 17 characters fit the steps column down to a 320px phone.
export const DAY_OF_STEPS = 86400 * 10 ** NS_EXPONENT;
export const infeasible = (steps) => steps > DAY_OF_STEPS;

// "By complexity" chart: step counts, not times. Each curve is the formula itself, floored at one step
// so a curve that is 0 at n = 1 (log n, n log n) can sit on a logarithmic axis.
export const CLASS_N_MIN = 1;
export const CLASS_N_MAX = 20;
export const CLASS_N_DEFAULT = 10;

export const CLASS_CURVES = [
  { id: 'o1', label: 'O(1)', log10: () => 0 },
  { id: 'o-log-n', label: 'O(log n)', log10: (n) => Math.max(0, Math.log10(Math.log2(n))) },
  { id: 'o-n', label: 'O(n)', log10: (n) => Math.log10(n) },
  { id: 'o-n-log-n', label: 'O(n log n)', log10: (n) => Math.max(0, Math.log10(n * Math.log2(n))) },
  { id: 'o-n-squared', label: 'O(n²)', log10: (n) => 2 * Math.log10(n) },
  { id: 'o-two-to-n', label: 'O(2ⁿ)', log10: (n) => n * Math.log10(2) },
  { id: 'o-n-factorial', label: 'O(n!)', log10: log10Fact, real: log10Gamma1p },
];

// The formula at a non-integer n, for the real scale: the same as log10 everywhere but n!, which needs Γ.
export const curveLog10 = (curve, x) => (curve.real ?? curve.log10)(x);

// 10 ** log10 drifts in the last digits (2^10 comes out as 1019.99...), so snap to a whole number when it is one.
export const classSteps = (curve, n) => {
  const value = 10 ** curve.log10(n);
  const whole = Math.round(value);
  return Math.abs(value - whole) < 1e-9 * value ? whole : value;
};

// The axis runs from 1 step to 10¹⁹, so every curve stays whole up to n = 20 (20! is about 2.4 × 10¹⁸), with a gridline
// every six decades: 1, 10⁶, 10¹², 10¹⁸, each a million times the one below.
export const CLASS_AXIS_MAX = 19;
export const CLASS_GRID_STEP = 6;
export const classAxisMax = () => CLASS_AXIS_MAX;
export const classGridExponents = () => Array.from({ length: Math.floor(CLASS_AXIS_MAX / CLASS_GRID_STEP) + 1 }, (_, i) => i * CLASS_GRID_STEP);

// Moves labels apart so neighbors are at least `gap` apart, keeping their order, inside [min, max]. `gap` is a number, or
// a function (upper, lower) => number of the indexes of two neighbors, for a wider gap between some pairs.
// Input and output are positions in the same order.
export const dodge = (ys, gap, min, max) => {
  const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]);
  const spacing = (upper, lower) => (typeof gap === 'function' ? gap(upper, lower) : gap);
  const out = [...ys];
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    out[i] = Math.max(ys[i], min, k ? out[order[k - 1]] + spacing(order[k - 1], i) : min);
  }
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    out[i] = Math.min(out[i], max, k < order.length - 1 ? out[order[k + 1]] - spacing(i, order[k + 1]) : max);
  }
  return out;
};

// A step count for the table: whole numbers in full up to a quadrillion, then 2.43 × 10¹⁸.
// sciFrom: where the count switches to a × 10ᵏ; narrow tables pass a lower one so long integers do not break them.
export const stepsText = (lang, value, sciFrom = 1e15) => {
  if (value >= sciFrom) {
    const exponent = Math.floor(Math.log10(value));
    return `${formatNumber(lang, value / 10 ** exponent)} × 10${superscript(exponent)}`;
  }
  return Number.isInteger(value) ? formatNumber(lang, value, {}) : formatNumber(lang, value);
};

export const gridLabel = (exponent) => (exponent === 0 ? '1' : `10${superscript(exponent)}`);

// Scale of the by-complexity chart. "log" is the fixed frame: n = 1 to 20, 1 step to 10¹⁹. "linear" is the real scale, and
// both of its axes follow the slider: x runs from 1 to n and y from 0 to the tallest curve at n (with headroom), so every
// curve ends inside the plot and dragging n makes the exponentials take off. Each zoom step shows a tenth of that height,
// down to a floor, which is the only way to see the small curves next to n!.
export const CLASS_SCALES = Object.freeze(['log', 'linear']);
export const LINEAR_HEADROOM = 1.1;
export const LINEAR_FLOOR = 10;
export const ZOOM_FACTOR = 10;
// Below n = 5 the real x axis stays at 1 to 5: 2ⁿ and n! are not yet above n², and the labels at the right edge rely on
// the exponential curves ending above the polynomial ones.
export const LINEAR_N_MIN = 5;

export const classPeak = (n) => Math.max(...CLASS_CURVES.map((c) => classSteps(c, n)));
export const linearFit = (n) => classPeak(Math.max(n, LINEAR_N_MIN)) * LINEAR_HEADROOM;

// Deepest zoom level at which the height is still above the floor.
export const maxZoom = (n) => {
  let k = 0;
  while (linearFit(n) / ZOOM_FACTOR ** (k + 1) > LINEAR_FLOOR) k++;
  return k;
};
export const clampZoom = (n, k) => Math.max(0, Math.min(k, maxZoom(n)));

// log10 of the linear axis height at input size n and zoom level k.
export const linearTopExp = (n, k) => Math.log10(Math.max(linearFit(n) / ZOOM_FACTOR ** clampZoom(n, k), k > 0 ? LINEAR_FLOOR : 0));

// A chart view is {mix, lt, nx}: mix runs from 0 (log) to 1 (linear), lt is log10 of the linear height and nx is the n at
// the right edge. Position of a step count along the axis, 0 at the bottom and 1 at the top, blends the two scales so a
// curve can morph between them.
export const classView = (scale, n, k) => (scale === 'linear'
  ? { mix: 1, lt: linearTopExp(n, k), nx: Math.max(n, LINEAR_N_MIN) }
  : { mix: 0, lt: linearTopExp(n, k), nx: CLASS_N_MAX });
export const classFrac = (view, steps) => {
  const logPos = steps > 1 ? Math.log10(steps) / CLASS_AXIS_MAX : 0;
  return (1 - view.mix) * logPos + view.mix * (steps / 10 ** view.lt);
};
export const lerpClassView = (a, b, e) => ({ mix: a.mix + (b.mix - a.mix) * e, lt: a.lt + (b.lt - a.lt) * e, nx: a.nx + (b.nx - a.nx) * e });

// One set of gridlines for an axis running from 0 to `top`: the step (1, 2 or 5 times a power of ten, at least 1) that
// gives the count nearest to four lines.
export const niceStep = (top) => {
  let best = 1;
  let bestGap = Infinity;
  for (let e = 0; 10 ** e <= top * 10; e++) {
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** e;
      const gap = Math.abs(Math.log(top / step / 4));
      if (gap < bestGap) {
        best = step;
        bestGap = gap;
      }
    }
  }
  return best;
};
export const niceTicks = (top) => {
  const step = niceStep(top);
  const out = [0];
  for (let i = 1; i * step <= top * 1.0001; i++) out.push(Number((i * step).toPrecision(12)));
  return out;
};
// The n labels under the x axis: n = 1 and the multiples of a nice step up to the right edge.
export const nTicks = (nx) => [1, ...niceTicks(nx).filter((v) => v > 1.5)];

// The label of a linear gridline: whole numbers up to a million, then 5 × 10¹².
export const linearTickText = (lang, value) => {
  if (value === 0) return '0';
  const exponent = Math.floor(Math.log10(value));
  if (exponent >= 6 && Math.abs(value / 10 ** exponent - 1) < 1e-9) return gridLabel(exponent);
  return stepsText(lang, Math.round(value), 1e6);
};

// Where a curve sits on the chart at input size x (0 at the bottom, 1 at the top). The log part follows the straight
// segments between whole n that the log chart has always drawn; the real part is the formula itself at any x, so 2ⁿ bends
// and n! follows Γ. The two blend with view.mix, so a scale switch morphs one into the other.
const interpLog10 = (curve, x) => {
  const lo = Math.floor(x);
  if (lo === x || lo >= CLASS_N_MAX) return curve.log10(Math.min(x, CLASS_N_MAX));
  const a = curve.log10(lo);
  return a + (curve.log10(lo + 1) - a) * (x - lo);
};
export const curveFrac = (view, curve, x) => {
  let frac = 0;
  if (view.mix < 1) {
    const lg = interpLog10(curve, x);
    frac += (1 - view.mix) * (lg > 0 ? lg / CLASS_AXIS_MAX : 0);
  }
  if (view.mix > 0) frac += view.mix * (10 ** (curveLog10(curve, x) - view.lt));
  return frac;
};

// The curve as drawn: `count` + 1 evenly spaced points (n, position) from n = 1 to nx, cut where it crosses `cap`. Curves
// only rise, so the first crossing ends the line, and it is found by bisection on the formula itself: a curve that shoots
// off the top leaves at the true x with no straight chord across the take-off.
export const curveSamples = (frac, nx, cap, count) => {
  const out = [];
  for (let i = 0; i <= count; i++) {
    const n = i === count ? nx : CLASS_N_MIN + ((nx - CLASS_N_MIN) * i) / count;
    const f = frac(n);
    if (f <= cap) {
      out.push({ n, f });
      continue;
    }
    if (!out.length) {
      out.push({ n, f: cap });
      break;
    }
    let lo = out[out.length - 1].n;
    let hi = n;
    for (let k = 0; k < 48; k++) {
      const mid = (lo + hi) / 2;
      if (frac(mid) <= cap) lo = mid;
      else hi = mid;
    }
    out.push({ n: hi, f: cap });
    break;
  }
  return out;
};
