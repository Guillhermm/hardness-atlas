import twins from "../data/twins.js";
import { byId } from "./graph.js";

// What the map is showing, in memory only: a reload starts clean. It lives here and not in the view so a
// language switch (which re-renders the map) keeps the selection, the open panel and the ringed twin pair.
let selected = null;
let panelOpen = false;
let twinsOpen = false;
let reductionsOpen = false;
let twin = null;
let twinsRequested = false;

export const getSelected = () => selected;

// Selecting a problem opens its info and takes the side slot from the other contents; null clears the selection.
export const setSelected = (id) => {
  if (id !== null) byId(id);
  selected = id;
  panelOpen = id !== null;
  if (id !== null) {
    twinsOpen = false;
    reductionsOpen = false;
  }
};

export const isPanelOpen = () => panelOpen;

// The info button hides the info and brings it back without losing the selection; showing it replaces the twin
// pairs and the reductions. With nothing selected it opens the empty state, which a later selection fills in place.
export const setPanelOpen = (open) => {
  panelOpen = Boolean(open);
  if (panelOpen) {
    twinsOpen = false;
    reductionsOpen = false;
  }
};

// The map has one side slot with three contents: problem info, twin pairs and the reductions explainer.
// Opening one closes the others. What each content puts on the map (the selection, the ringed pair, the
// all-reductions edges) is cleared by the view whenever its content leaves the slot.
export const openTwins = () => {
  twinsOpen = true;
  panelOpen = false;
  reductionsOpen = false;
};

export const closeTwins = () => {
  twinsOpen = false;
};

export const openReductions = () => {
  reductionsOpen = true;
  panelOpen = false;
  twinsOpen = false;
};

export const closeReductions = () => {
  reductionsOpen = false;
};

export const getSlot = () => (twinsOpen ? "twins" : reductionsOpen ? "reductions" : isPanelOpen() ? "info" : null);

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

// A link from Impact asks the map to show one world ("eq" or "neq") on its next render.
let worldRequested = null;

export const requestWorld = (world) => {
  if (world !== "eq" && world !== "neq") throw new Error(`unknown world: ${world}`);
  worldRequested = world;
};

export const takeWorldRequest = () => {
  const requested = worldRequested;
  worldRequested = null;
  return requested;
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
