// Halting is a demonstration, not a verifier: no certificate can be checked to settle "does it halt".
// Observing a halt is the only certificate there is, and not seeing one proves nothing.
export const STEP_CAP = 100000;
export const DEFAULT_STEPS = 50;

// Program A: n = 6; while n > 0: n = n - 1. One step is one pass through the loop.
export const COUNTDOWN_START = 6;
export const runCountdown = (steps) => {
  const budget = clampSteps(steps);
  let n = COUNTDOWN_START;
  let used = 0;
  while (n > 0 && used < budget) {
    n--;
    used++;
  }
  return n === 0 ? { halted: true, steps: used, budget } : { halted: false, steps: used, budget };
};

const isPrime = (k) => {
  if (k < 2) return false;
  for (let d = 2; d * d <= k; d++) if (k % d === 0) return false;
  return true;
};

// The smallest prime p with k - p also prime, or null if k is not a sum of two primes.
export const goldbachPair = (k) => {
  for (let p = 2; p <= k / 2; p++) if (isPrime(p) && isPrime(k - p)) return [p, k - p];
  return null;
};

// Program B: for k = 4, 6, 8, ...: if k is not a sum of two primes, halt. One step tests one even number.
// It halts exactly when Goldbach's conjecture is false.
export const runGoldbachSearch = (steps) => {
  const budget = clampSteps(steps);
  let used = 0;
  let k = 4;
  let pair = null;
  while (used < budget) {
    pair = goldbachPair(k);
    used++;
    if (pair === null) return { halted: true, steps: used, budget, counterexample: k };
    k += 2;
  }
  return { halted: false, steps: used, budget, lastTested: k - 2, pair };
};

export const clampSteps = (value) => {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, STEP_CAP);
};

// Reads the step field. Empty, non-numeric and below-one input is rejected so the view can keep the previous value;
// anything above the cap is clamped to it.
export const parseSteps = (raw) => {
  const text = String(raw ?? "").trim();
  const n = text === "" ? NaN : Number(text);
  if (!Number.isFinite(n) || n < 1) return { ok: false };
  return { ok: true, steps: clampSteps(n) };
};

// The copy key for a result: "halted" or "running", with the "One" form where the language's plural rule says
// the count is singular. Halted results of program B carry no count, so they never switch.
export const resultKey = (lang, group, result) => {
  const outcome = result.halted ? "halted" : "running";
  const counted = !(group === "resultB" && result.halted);
  const one = counted && new Intl.PluralRules(lang).select(result.steps) === "one";
  return `${group}.${outcome}${one ? "One" : ""}`;
};

export default {
  id: "halting",
  problemId: "halting",
  kind: "demo",
  sources: ["turing1936", "oliveira2014"],
  facts: { start: COUNTDOWN_START, cap: STEP_CAP, steps: DEFAULT_STEPS },
};
