import { runSearch } from "./util.js";

export const N = 8633;
const P = 89;
const Q = 97;
const LIMIT = Math.floor(Math.sqrt(N));
// Candidate i is the trial divisor i + 2, up to the square root of N.
const search = { total: LIMIT - 1, score: (i) => (N % (i + 2) === 0 ? 0 : null) };
const solved = runSearch(search);

export default {
  id: "factoring",
  problemId: "factoring",
  sources: ["lenstra1993", "pratt1975"],
  display: { type: "number", value: N },
  input: { mode: "fields", fields: [{ min: 2, max: N }, { min: 2, max: N }] },
  facts: { n: N, limit: LIMIT, candidates: search.total, p: P, q: Q },
  verify: (cert) => {
    const [a, b] = cert;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 2 || b < 2) return { ok: false, key: "invalid", params: {}, steps: 0 };
    const product = a * b;
    return product === N
      ? { ok: true, key: "ok", params: { a, b, product, n: N }, steps: 1 }
      : { ok: false, key: "wrong", params: { a, b, product, n: N }, steps: 1 };
  },
  example: () => [P, Q],
  search,
  searchCert: (state) => [state.first + 2, N / (state.first + 2)],
  searchParams: (state) => ({ total: search.total, tests: state.first + 1, factor: state.first + 2, other: N / (state.first + 2), n: N }),
};
