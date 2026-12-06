import { test } from "node:test";
import assert from "node:assert/strict";

import { infoState } from "../js/panel.js";
import {
  clearTwin, closeReductions, closeTwins, getSelected, getSlot, getTwin, isPanelOpen, openReductions, openTwins, requestTwins, requestWorld, setPanelOpen, setSelected, takeTwinsRequest, takeWorldRequest, toggleTwin,
} from "../js/selection.js";

test("nothing is selected at first, ids are validated, and selecting opens the panel", () => {
  assert.equal(getSelected(), null);
  assert.equal(isPanelOpen(), false);
  assert.throws(() => setSelected("nope"), /unknown problem id/);
  assert.equal(getSelected(), null);
  setSelected("clique");
  assert.equal(getSelected(), "clique");
  assert.equal(isPanelOpen(), true);
});

test("the info toggle hides the panel and keeps the selection; null clears both", () => {
  setSelected("clique");
  setPanelOpen(false);
  assert.equal(isPanelOpen(), false);
  assert.equal(getSelected(), "clique");
  setPanelOpen(true);
  assert.equal(isPanelOpen(), true);
  setSelected(null);
  assert.equal(getSelected(), null);
  setPanelOpen(true);
  assert.equal(isPanelOpen(), true, "with nothing selected the panel opens to its empty state");
  setPanelOpen(false);
});

test("choosing a twin pair twice clears it; unknown pairs throw", () => {
  assert.equal(getTwin(), null);
  assert.equal(toggleTwin("two-three-sat"), "two-three-sat");
  assert.equal(toggleTwin("lp-ip"), "lp-ip");
  assert.equal(toggleTwin("lp-ip"), null);
  assert.throws(() => toggleTwin("nope"), /unknown twin pair/);
  toggleTwin("lp-ip");
  clearTwin();
  assert.equal(getTwin(), null);
});

test("the #twins request is read once", () => {
  assert.equal(takeTwinsRequest(), false);
  requestTwins();
  assert.equal(takeTwinsRequest(), true);
  assert.equal(takeTwinsRequest(), false);
});

test("info button: never disabled, pressed while the panel is open, dot only with a selection", () => {
  assert.deepEqual(infoState({ selected: null, panelOpen: true }), { pressed: true, dot: false });
  assert.deepEqual(infoState({ selected: null, panelOpen: false }), { pressed: false, dot: false });
  assert.deepEqual(infoState({ selected: "sat", panelOpen: true }), { pressed: true, dot: true });
  assert.deepEqual(infoState({ selected: "sat", panelOpen: false }), { pressed: false, dot: true });
});

test("the side slot holds one content: twins and info replace each other, null clears only the selection", () => {
  setSelected(null);
  closeTwins();
  assert.equal(getSlot(), null);
  setSelected("clique");
  assert.equal(getSlot(), "info");
  openTwins();
  assert.equal(getSlot(), "twins");
  assert.equal(getSelected(), "clique");
  setPanelOpen(true);
  assert.equal(getSlot(), "info");
  openTwins();
  setSelected("sat");
  assert.equal(getSlot(), "info");
  openTwins();
  setSelected(null);
  assert.equal(getSlot(), "twins");
  closeTwins();
  assert.equal(getSlot(), null);
  openTwins();
  setPanelOpen(true);
  assert.equal(getSlot(), "info", "info opens without a selection too, replacing the twins");
  setPanelOpen(false);
});

test("the slot has a third content, the reductions explainer, and the three replace each other", () => {
  setSelected(null);
  closeTwins();
  closeReductions();
  openReductions();
  assert.equal(getSlot(), "reductions");
  openTwins();
  assert.equal(getSlot(), "twins");
  openReductions();
  assert.equal(getSlot(), "reductions");
  setSelected("sat");
  assert.equal(getSlot(), "info");
  openReductions();
  assert.equal(getSlot(), "reductions");
  setPanelOpen(true);
  assert.equal(getSlot(), "info");
  openReductions();
  closeReductions();
  assert.equal(getSlot(), null);
  setSelected(null);
});

test("a world request from Impact is taken once, so a later visit to the map leaves the switch alone", () => {
  assert.equal(takeWorldRequest(), null);
  requestWorld("neq");
  assert.equal(takeWorldRequest(), "neq");
  assert.equal(takeWorldRequest(), null);
  assert.throws(() => requestWorld("maybe"));
});
