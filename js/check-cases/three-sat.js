import { runSearch } from "./util.js";

// Positive integer k is variable xk, negative is its negation.
export const VARIABLES = 6;
export const CLAUSES = [
  [1, -2, 3],
  [-1, 2, 4],
  [-3, -4, 5],
  [2, -5, 6],
  [-1, -2, -6],
  [3, 4, -6],
  [-2, 5, -4],
  [1, 5, 6],
];

const literalText = (lit) => `${lit < 0 ? "¬" : ""}x${Math.abs(lit)}`;
export const clauseText = (clause) => `(${clause.map(literalText).join(" ∨ ")})`;

const holds = (lit, trueVars) => trueVars.has(Math.abs(lit) - 1) === lit > 0;
const clauseHolds = (clause, trueVars) => clause.some((lit) => holds(lit, trueVars));

const assignmentAt = (mask) => new Set(Array.from({ length: VARIABLES }, (_, i) => i).filter((i) => (mask >> i) & 1));
const search = {
  total: 2 ** VARIABLES,
  score: (mask) => (CLAUSES.every((c) => clauseHolds(c, assignmentAt(mask))) ? 0 : null),
};
const solved = runSearch(search);

export default {
  id: "three-sat",
  problemId: "3-sat",
  sources: ["karp1972", "cook1971"],
  display: { type: "clauses", clauses: CLAUSES.map(clauseText) },
  input: { mode: "set", items: Array.from({ length: VARIABLES }, (_, i) => ({ label: `x${i + 1}` })) },
  facts: { variables: VARIABLES, clauses: CLAUSES.length, assignments: search.total, satisfying: solved.found },
  // The certificate is the set of variables that are true. Checking reads each clause once.
  verify: (cert) => {
    const trueVars = new Set(cert);
    const bad = CLAUSES.findIndex((c) => !clauseHolds(c, trueVars));
    if (bad >= 0) return { ok: false, key: "fail", params: { n: bad + 1, clause: clauseText(CLAUSES[bad]) }, steps: bad + 1 };
    return { ok: true, key: "ok", params: { clauses: CLAUSES.length }, steps: CLAUSES.length };
  },
  example: () => [...assignmentAt(solved.first)],
  search,
  searchCert: (state) => [...assignmentAt(state.first)],
  searchParams: (state) => ({ total: search.total, found: state.found, tests: state.first + 1 }),
};
