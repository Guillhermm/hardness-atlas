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

// The axis runs from 1 step to 10⁶, with a gridline every three decades. 10⁶ keeps the five polynomial curves apart
// (n² ends at 400, a little over 40% of the height) and the gridline labels at 1, 10³ and 10⁶, so each line is a
// thousand times the one below. 2ⁿ (1,048,576 at n = 20) and n! (3,628,800 at n = 10) leave the top.
export const CLASS_AXIS_MAX = 6;
export const classAxisMax = () => CLASS_AXIS_MAX;
export const classGridExponents = () => Array.from({ length: Math.floor(CLASS_AXIS_MAX / 3) + 1 }, (_, i) => i * 3);

// Where a curve leaves the top of the chart: the n at which the polyline (straight between whole n, as it is drawn)
// crosses the axis maximum, or null when the curve stays inside for the whole range.
export const classExit = (curve) => {
  if (curve.log10(CLASS_N_MAX) <= CLASS_AXIS_MAX) return null;
  let n = CLASS_N_MIN;
  while (curve.log10(n + 1) <= CLASS_AXIS_MAX) n++;
  const lo = curve.log10(n);
  return n + (CLASS_AXIS_MAX - lo) / (curve.log10(n + 1) - lo);
};

// Moves labels apart so neighbors are at least `gap` apart, keeping their order, inside [min, max].
// Input and output are positions in the same order.
export const dodge = (ys, gap, min, max) => {
  const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = [...ys];
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    out[i] = Math.max(ys[i], min, k ? out[order[k - 1]] + gap : min);
  }
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    out[i] = Math.min(out[i], max, k < order.length - 1 ? out[order[k + 1]] - gap : max);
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
