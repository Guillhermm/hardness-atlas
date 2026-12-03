import twins from "../data/twins.js";
import { byId } from "./graph.js";

// What the map is showing, in memory only: a reload starts clean. It lives here and not in the view so a
// language switch (which re-renders the map) keeps the selection, the open panel and the ringed twin pair.
let selected = null;
let panelOpen = false;
let twin = null;
let twinsRequested = false;

export const getSelected = () => selected;

// Selecting a problem opens its panel; null clears both.
export const setSelected = (id) => {
  if (id !== null) byId(id);
  selected = id;
  panelOpen = id !== null;
};

export const isPanelOpen = () => selected !== null && panelOpen;

// The info button hides the panel and brings it back without losing the selection.
export const setPanelOpen = (open) => {
  panelOpen = selected !== null && Boolean(open);
};

export const getTwin = () => twin;

// Choosing the pair that is already shown clears it. Returns the new value.
export const toggleTwin = (id) => {
  if (!twins.some((pair) => pair.id === id)) throw new Error(`unknown twin pair: ${id}`);
  twin = twin === id ? null : id;
  return twin;
};

export const clearTwin = () => {
  twin = null;
};

// The "#twins" alias asks the map to open its twin pairs on the next render.
export const requestTwins = () => {
  twinsRequested = true;
};

export const takeTwinsRequest = () => {
  const requested = twinsRequested;
  twinsRequested = false;
  return requested;
};
