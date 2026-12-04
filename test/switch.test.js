import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { El, installDom } from "./fake-dom.js";

installDom();
const { bindTabs, selectTab, syncSwitch, tabTarget } = await import("../js/switch.js");

// A switch with measurable buttons: 100 wide each, side by side, and a style that records what is set on it.
const makeSwitch = (attr, count = 3) => {
  const group = new El("div");
  group.style = { vars: {}, setProperty(name, value) { this.vars[name] = value; } };
  for (let i = 0; i < count; i++) {
    const button = new El("button");
    button.offsetLeft = i * 110;
    button.offsetWidth = 100 + i;
    button.setAttribute(attr, String(i === 1));
    group.append(button);
  }
  return group;
};

test("syncSwitch follows aria-pressed, aria-selected and aria-checked alike", () => {
  for (const attr of ["aria-pressed", "aria-selected", "aria-checked"]) {
    const group = makeSwitch(attr);
    syncSwitch(group);
    assert.equal(group.attrs["data-active"], "1", attr);
    assert.equal(group.attrs["data-count"], "3", attr);
    assert.deepEqual([group.style.vars["--sw-x"], group.style.vars["--sw-w"]], ["110px", "101px"], attr);
    assert.ok(group.hasAttribute("data-measured"), attr);
  }
});

test("syncSwitch skips measuring while the switch is not laid out", () => {
  const group = makeSwitch("aria-selected");
  group.children.forEach((b) => { b.offsetWidth = 0; });
  syncSwitch(group);
  assert.equal(group.hasAttribute("data-measured"), false);
  assert.equal(group.attrs["data-active"], "1");
});

test("tabTarget wraps the arrows and jumps with Home and End", () => {
  assert.equal(tabTarget("ArrowRight", 2, 3), 0);
  assert.equal(tabTarget("ArrowLeft", 0, 3), 2);
  assert.equal(tabTarget("Home", 2, 3), 0);
  assert.equal(tabTarget("End", 0, 3), 2);
  assert.equal(tabTarget("a", 0, 3), null);
  assert.equal(tabTarget("ArrowRight", 0, 0), null);
});

test("selectTab sets aria-selected and a roving tabindex, re-measures, and focuses on request", () => {
  const group = makeSwitch("aria-selected");
  selectTab(group, 2, true);
  assert.deepEqual(group.children.map((b) => b.attrs["aria-selected"]), ["false", "false", "true"]);
  assert.deepEqual(group.children.map((b) => b.attrs.tabindex), ["-1", "-1", "0"]);
  assert.equal(group.style.vars["--sw-x"], "220px");
  assert.equal(globalThis.document.activeElement, group.children[2]);
});

test("bindTabs sends clicks and keys to onPick and leaves other keys alone", () => {
  const group = makeSwitch("aria-selected");
  const picks = [];
  bindTabs(group, (index, byKeyboard) => picks.push([index, byKeyboard]));
  group.children[2].click();
  const arrow = group.children[2].dispatch("keydown", { key: "ArrowRight" });
  const other = group.children[0].dispatch("keydown", { key: "x" });
  assert.deepEqual(picks, [[2, false], [0, true]]);
  assert.equal(arrow.defaultPrevented, true);
  assert.equal(other.defaultPrevented, undefined);
});

test("the growth tabs no longer have styles of their own, and motion is off under reduced motion", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /growth-tabs/);
  assert.match(css, /\.switch button\[aria-selected="true"\]/);
  assert.match(css, /\.switch button\[aria-checked="true"\]/);
  const motion = css.match(/@media \(prefers-reduced-motion: no-preference\) \{[^}]*\.switch::before \{ transition[^}]*\}/);
  assert.ok(motion, "the glide is declared only for no-preference");
  assert.match(motion[0], /cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  for (const file of ["js/views/growth.js", "js/settings.js", "js/views/map.js"]) {
    assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /growth-tabs/, file);
  }
});
