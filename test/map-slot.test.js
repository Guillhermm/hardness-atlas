import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate, translateOr } from "../js/i18n.js";
import { byClass, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const map = await import("../js/views/map.js");
const selection = await import("../js/selection.js");

const ctx = { lang: "en", t: (key, params, fallback) => (fallback === undefined ? translate("en", key, params) : translateOr("en", key, fallback, params)), prefs: { introSeen: true }, savePrefs() {} };
const label = (key) => translate("en", key);

const mount = () => {
  const root = h("section");
  map.render(root, ctx);
  const dock = byClass(root, "dock")[0];
  return {
    root,
    dock,
    frame: byClass(root, "frame")[0],
    toolbar: byClass(root, "toolbar")[0],
    panel: byClass(root, "panel")[0],
    info: root.find((el) => el.attrs["data-pane"] === "info")[0],
    twinPane: root.find((el) => el.attrs["data-pane"] === "twins")[0],
    infoButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.info.button"))[0],
    twinsButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.twins.button"))[0],
    close: byClass(root, "panel-close")[0],
    icon: (id) => root.find((el) => el.tag === "g" && (el.attrs["aria-label"] ?? "").startsWith(`${translate("en", `problems.${id}.name`)}:`))[0],
  };
};

const press = (key) => {
  for (const fn of document.listeners.keydown ?? []) fn({ key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
};

const reset = () => {
  selection.setSelected(null);
  selection.closeTwins();
  selection.clearTwin();
  document.listeners.keydown = [];
};

test("the toolbar sits above the dock inside the frame, so no side content can reach it", () => {
  reset();
  const m = mount();
  assert.deepEqual(m.frame.children.map((c) => c.attrs.class), ["toolbar", "dock"]);
  assert.ok(!m.dock.contains(m.toolbar));
  assert.ok(m.dock.contains(m.panel));
  assert.ok(m.toolbar.contains(m.twinsButton) && m.toolbar.contains(m.infoButton));
});

test("selecting a problem opens the info content; twins and info replace each other in the one panel", () => {
  reset();
  const m = mount();
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(m.panel.hasAttribute("inert"), true);
  m.icon("sat").click();
  assert.equal(m.dock.hasAttribute("data-open"), true);
  assert.equal(m.dock.attrs["data-content"], "info");
  assert.equal(m.info.hidden, false);
  assert.equal(m.twinPane.hidden, true);
  assert.equal(m.infoButton.attrs["aria-pressed"], "true");
  assert.equal(m.twinsButton.attrs["aria-expanded"], "false");

  m.twinsButton.click();
  assert.equal(m.dock.attrs["data-content"], "twins");
  assert.equal(m.dock.hasAttribute("data-open"), true);
  assert.equal(m.info.hidden, true);
  assert.equal(m.twinPane.hidden, false);
  assert.equal(m.infoButton.attrs["aria-pressed"], "false");
  assert.equal(m.twinsButton.attrs["aria-expanded"], "true");
  assert.equal(selection.getSelected(), "sat", "the selection survives while twins show");

  m.infoButton.click();
  assert.equal(m.dock.attrs["data-content"], "info");
  assert.equal(m.infoButton.attrs["aria-pressed"], "true");
  assert.equal(m.twinsButton.attrs["aria-expanded"], "false");
});

test("selecting a problem while twins are open swaps to its info", () => {
  reset();
  const m = mount();
  m.twinsButton.click();
  assert.equal(selection.getSlot(), "twins");
  m.icon("clique").click();
  assert.equal(selection.getSlot(), "info");
  assert.equal(m.twinsButton.attrs["aria-expanded"], "false");
});

test("pressing the active button closes the panel, and the info button does nothing without a selection", () => {
  reset();
  const m = mount();
  m.infoButton.click();
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(m.infoButton.attrs["aria-disabled"], "true");
  m.twinsButton.click();
  assert.equal(m.dock.hasAttribute("data-open"), true);
  m.twinsButton.click();
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(m.panel.hasAttribute("inert"), true);
  assert.equal(m.twinsButton.attrs["aria-expanded"], "false");
  m.icon("sat").click();
  m.infoButton.click();
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(selection.getSelected(), "sat", "info toggles without losing the selection");
  m.infoButton.click();
  assert.equal(m.dock.hasAttribute("data-open"), true);
});

test("Escape closes twins and returns focus to the twins button; the close button does the same", () => {
  reset();
  const m = mount();
  m.twinsButton.click();
  assert.notEqual(document.activeElement, m.twinsButton, "focus moves into the panel on open");
  assert.ok(m.panel.contains(document.activeElement));
  press("Escape");
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(document.activeElement, m.twinsButton);
  m.twinsButton.click();
  m.close.click();
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(document.activeElement, m.twinsButton);
});

test("Escape closes the info panel and clears the selection", () => {
  reset();
  const m = mount();
  m.icon("sat").click();
  press("Escape");
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(selection.getSelected(), null);
  press("Escape");
});

test("picking a twin pair rings it on the map and keeps the panel open", () => {
  reset();
  const m = mount();
  m.twinsButton.click();
  const pick = m.root.find((el) => el.attrs["data-twin"] === "lp-ip")[0];
  pick.click();
  assert.equal(selection.getTwin(), "lp-ip");
  assert.equal(pick.attrs["aria-pressed"], "true");
  assert.ok(m.icon("linear-programming").classList.contains("is-twin"));
  assert.ok(m.icon("integer-programming").classList.contains("is-twin"));
  assert.equal(m.dock.hasAttribute("data-open"), true);
  assert.equal(m.twinsButton.hasAttribute("data-dot"), true);
  pick.click();
  assert.equal(selection.getTwin(), null);
});

test("the #twins request renders the map with the twin content open", () => {
  reset();
  selection.requestTwins();
  const m = mount();
  assert.equal(m.dock.attrs["data-content"], "twins");
  assert.equal(m.dock.hasAttribute("data-open"), true);
  assert.equal(m.twinsButton.attrs["aria-expanded"], "true");
});

test("both buttons control the one panel, and the stylesheet gives it one transition for both contents", () => {
  const src = readFileSync(new URL("../js/views/map.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /twin-pop/);
  assert.equal(src.match(/"aria-controls": "panel"/g).length, 2);
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /\.pop\b/);
  assert.match(css, /\.frame \{[^}]*flex-direction: column/);
  assert.match(css, /\.panel-body\[hidden\] \{ display: none; \}/);
  assert.match(css, /\.tool\[aria-expanded="true"\]/);
  assert.match(css, /@container \(max-width: 59rem\) \{\s*\.frame \{ height: auto; \}/);
});
