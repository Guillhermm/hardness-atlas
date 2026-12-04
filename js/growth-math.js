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
  { id: 'o-n-factorial', label: 'O(n!)', log10: log10Fact },
];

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

// Scale of the by-complexity chart. "log" is the fixed 1 to 10¹⁹ axis. "linear" is the real one: its height follows the
// slider, fitting the tallest curve at n (with headroom), so the exponentials visibly take over as n grows. Each zoom
// step shows a hundredth of that height, which is the only way to see the small curves next to n!.
export const CLASS_SCALES = Object.freeze(['log', 'linear']);
export const LINEAR_HEADROOM = 1.1;
export const LINEAR_FLOOR = 10;
export const ZOOM_FACTOR = 100;

export const classPeak = (n) => Math.max(...CLASS_CURVES.map((c) => classSteps(c, n)));
export const linearFit = (n) => classPeak(n) * LINEAR_HEADROOM;

// Deepest zoom level at which the height is still above the floor.
export const maxZoom = (n) => {
  let k = 0;
  while (linearFit(n) / ZOOM_FACTOR ** (k + 1) > LINEAR_FLOOR) k++;
  return k;
};
export const clampZoom = (n, k) => Math.max(0, Math.min(k, maxZoom(n)));

// log10 of the linear axis height at input size n and zoom level k.
export const linearTopExp = (n, k) => Math.log10(Math.max(linearFit(n) / ZOOM_FACTOR ** clampZoom(n, k), k > 0 ? LINEAR_FLOOR : 0));

// A chart view is {mix, lt}: mix runs from 0 (log) to 1 (linear), lt is log10 of the linear height. Position of a step
// count along the axis, 0 at the bottom and 1 at the top, blends the two scales so a curve can morph between them.
export const classView = (scale, n, k) => ({ mix: scale === 'linear' ? 1 : 0, lt: linearTopExp(n, k) });
export const classFrac = (view, steps) => {
  const logPos = steps > 1 ? Math.log10(steps) / CLASS_AXIS_MAX : 0;
  return (1 - view.mix) * logPos + view.mix * (steps / 10 ** view.lt);
};
export const lerpClassView = (a, b, e) => ({ mix: a.mix + (b.mix - a.mix) * e, lt: a.lt + (b.lt - a.lt) * e });

// Gridlines of the linear axis at 1, 2 and 5 times a power of ten. A step is fully drawn while it gives 3 to 7 lines and
// fades out toward 2 and 10, so ticks come and go gradually as the height changes. Weight is 0 to 1; 0 is always there.
const LINEAR_STEPS = [1, 2, 5];
const stepWeight = (count, step) => Math.min(step > 1 ? Math.max(0, count - 2) : 1, Math.max(0, (8 - count) / 2), 1);
export const linearTicks = (lt) => {
  const top = 10 ** lt;
  const found = new Map([[0, 1]]);
  for (let e = Math.max(0, Math.floor(lt) - 2); e <= Math.floor(lt); e++) {
    for (const m of LINEAR_STEPS) {
      const step = m * 10 ** e;
      const weight = stepWeight(top / step, step);
      if (weight < 0.02) continue;
      for (let i = 1; i * step <= top * 1.0001; i++) {
        const value = Number((i * step).toPrecision(12));
        found.set(value, Math.max(found.get(value) ?? 0, weight));
      }
    }
  }
  return [...found].map(([value, weight]) => ({ value, weight }));
};

// The label of a linear gridline: whole numbers up to a million, then 5 × 10¹².
export const linearTickText = (lang, value) => {
  if (value === 0) return '0';
  const exponent = Math.floor(Math.log10(value));
  if (exponent >= 6 && Math.abs(value / 10 ** exponent - 1) < 1e-9) return gridLabel(exponent);
  return stepsText(lang, Math.round(value), 1e6);
};

// The curve as drawn: points (n, position) up to where it leaves the chart at `cap`, cut exactly where it crosses so a
// curve that shoots off the top does not change slope. Curves only rise, so the first crossing ends the line.
export const clipRising = (points, cap) => {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.f <= cap) {
      out.push(p);
      continue;
    }
    if (i > 0) {
      const q = points[i - 1];
      const at = (cap - q.f) / (p.f - q.f);
      out.push({ n: q.n + (p.n - q.n) * at, f: cap });
    }
    break;
  }
  return out;
};
