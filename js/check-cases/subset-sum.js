import { INSTANCE, describePick, maskToIndices, scan, subsetCount, sumOfMask } from "../subset-sum.js";
import { runSearch } from "./util.js";

const { numbers, target } = INSTANCE;
const total = subsetCount(numbers);
const search = { total, score: (mask) => (sumOfMask(numbers, mask) === target ? 0 : null) };
const solved = runSearch(search);

export default {
  id: "subset-sum",
  problemId: "subset-sum",
  sources: ["karp1972"],
  display: { type: "numbers", numbers, target },
  input: { mode: "set", items: numbers.map((value) => ({ label: String(value), value })) },
  facts: { count: numbers.length, target, subsets: total, solutions: solved.found, extra: 60, extraAdditions: 59 },
  // Additions needed to check a pick of k numbers.
  verify: (cert) => {
    const mask = cert.reduce((m, i) => m | (1 << i), 0);
    const sum = sumOfMask(numbers, mask);
    const pick = describePick(sum, target, cert.length);
    if (pick.key === "idle") return { ok: false, key: "idle", params: {}, steps: 0 };
    return { ok: pick.key === "solved", key: pick.key, params: { ...pick.params, sum }, steps: cert.length - 1 };
  },
  example: () => maskToIndices(numbers, scan(numbers, target, 0, total).first),
  search,
  searchCert: (state) => maskToIndices(numbers, state.first),
  searchParams: (state) => ({ total, found: state.found, target, tests: state.first + 1 }),
};
