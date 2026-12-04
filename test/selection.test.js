import { test } from "node:test";
import assert from "node:assert/strict";

import { infoState } from "../js/panel.js";
import {
  clearTwin, closeTwins, getSelected, getSlot, getTwin, isPanelOpen, openTwins, requestTwins, setPanelOpen, setSelected, takeTwinsRequest, toggleTwin,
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
  assert.equal(isPanelOpen(), false);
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

test("info button: disabled with no selection, pressed only while the panel is open", () => {
  assert.deepEqual(infoState({ selected: null, panelOpen: true }), { disabled: true, pressed: false, dot: false });
  assert.deepEqual(infoState({ selected: "sat", panelOpen: true }), { disabled: false, pressed: true, dot: true });
  assert.deepEqual(infoState({ selected: "sat", panelOpen: false }), { disabled: false, pressed: false, dot: true });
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
  assert.equal(getSlot(), "twins", "info cannot open without a selection");
  closeTwins();
});
