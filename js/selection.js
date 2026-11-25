import { byId } from "./graph.js";

// The problem the map shows in its panel. Other views set it before sending the reader to #map;
// it lives in memory only, so a reload starts from the default.
export const DEFAULT_SELECTION = "tsp-decision";

let selected = DEFAULT_SELECTION;

export const getSelected = () => selected;

export const setSelected = (id) => {
  byId(id);
  selected = id;
};
