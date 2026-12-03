import subsetSum from "./subset-sum.js";
import threeSat from "./three-sat.js";
import hamiltonian from "./hamiltonian.js";
import twoColoring from "./two-coloring.js";
import factoring from "./factoring.js";
import tsp from "./tsp.js";
import halting from "./halting.js";

// Order is the order of the chips.
export const CASES = [subsetSum, threeSat, hamiltonian, twoColoring, factoring, tsp, halting];

export const caseById = (id) => CASES.find((c) => c.id === id);
export const DEFAULT_CASE = CASES[0].id;
