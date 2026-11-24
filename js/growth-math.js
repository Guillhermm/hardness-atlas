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
