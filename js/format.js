const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";

export const superscript = (k) => String(k).split("").map((c) => SUPERSCRIPT[Number(c)] ?? c).join("");

export const formatNumber = (lang, value, options = { maximumSignificantDigits: 3 }) => new Intl.NumberFormat(lang, options).format(value);

// humanize() output -> sentence fragment. universePower carries an exponent, shown as a superscript.
export const durationText = (t, lang, { key, value }) => {
  const shown = key === "universePower" ? superscript(value) : formatNumber(lang, value);
  return t(`ui.views.growth.units.${key}`, { value: shown });
};

// Problems carry either a formula or a key the locale translates.
export const boundText = (t, problem) => problem.bound ?? t(`bounds.${problem.boundKey}`);
