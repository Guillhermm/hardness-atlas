import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate, translateOr } from "../js/i18n.js";
import problems from "../data/problems.js";
import { APP_BASE, ROUTE_EVENT } from "../js/router.js";
import { byClass, iconLabelOf, installDom } from "./fake-dom.js";

installDom();
globalThis.matchMedia = () => ({ matches: true });
const observers = [];
globalThis.ResizeObserver = class { constructor(fn) { observers.push(fn); } observe() {} disconnect() {} };
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const map = await import("../js/views/map.js");
const selection = await import("../js/selection.js");

const ctx = { lang: "en", t: (key, params, fallback) => (fallback === undefined ? translate("en", key, params) : translateOr("en", key, fallback, params)), prefs: { introSeen: true }, savePrefs() {} };
const label = (key) => translate("en", key);

const mount = (width) => {
  observers.length = 0;
  const root = h("section");
  map.render(root, ctx);
  const host = byClass(root, "dock-host")[0];
  const svg = root.find((el) => el.attrs.id === "map")[0];
  svg.closest = () => null;
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 256 });
  const m = {
    root, host, svg,
    area: byClass(root, "map-area")[0],
    controls: byClass(root, "zoom-controls")[0],
    sheet: () => byClass(root, "panel-sheet")[0],
    panel: byClass(root, "panel")[0],
    dock: byClass(root, "dock")[0],
    infoButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.info.button"))[0],
    twinsButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.twins.button"))[0],
    close: byClass(root, "panel-close")[0],
    btn: (key) => root.find((el) => el.attrs["aria-label"] === label(`ui.map.zoom.${key}`))[0],
    icon: (id) => root.find((el) => el.tag === "g" && iconLabelOf(translate("en", `problems.${id}.name`), el.attrs["aria-label"] ?? ""))[0],
    resize(w) { host.clientWidth = w; for (const fn of observers) fn(); },
    box: () => svg.attrs.viewBox.split(" ").map(Number),
    pointer(type, id, x, y, extra = {}) { return svg.dispatch(type, { pointerId: id, pointerType: "touch", button: 0, clientX: x, clientY: y, timeStamp: 0, ...extra }); },
  };
  m.resize(width);
  return m;
};

const press = (key) => {
  for (const fn of document.listeners.keydown ?? []) fn({ key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
};

const reset = () => {
  selection.setSelected(null);
  selection.closeTwins();
  selection.closeReductions();
  selection.clearTwin();
  document.listeners.keydown = [];
  document.listeners.fullscreenchange = [];
  document.body.classList.remove("scroll-locked");
};

test("below 44rem the whole drawing is fitted and the three zoom controls show; above it they are gone", () => {
  reset();
  const m = mount(400);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  assert.equal(m.controls.hidden, false);
  assert.deepEqual([m.btn("in"), m.btn("out"), m.btn("reset")].map((b) => b.tag), ["button", "button", "button"]);
  for (const key of ["in", "out", "reset"]) assert.ok(m.btn(key).attrs["aria-label"].length > 3);
  m.resize(900);
  assert.equal(m.controls.hidden, true);
  m.resize(1400);
  assert.equal(m.controls.hidden, true);
  assert.equal(m.area.hasAttribute("data-zoomed"), false);
});

test("the buttons zoom 1x to 3x and disable at the limits; reset returns to the fit", () => {
  reset();
  const m = mount(400);
  assert.equal(m.btn("out").attrs["aria-disabled"], "true");
  assert.equal(m.btn("reset").attrs["aria-disabled"], "true");
  assert.equal(m.btn("in").attrs["aria-disabled"], "false");
  m.btn("out").click();
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640", "a disabled button does nothing");
  m.btn("in").click();
  assert.equal(m.area.hasAttribute("data-zoomed"), true);
  assert.equal(m.btn("out").attrs["aria-disabled"], "false");
  assert.equal(m.btn("reset").attrs["aria-disabled"], "false");
  for (let i = 0; i < 6; i += 1) m.btn("in").click();
  const [, , w, hgt] = m.box();
  assert.ok(Math.abs(w - 1000 / 3) < 0.02 && Math.abs(hgt - 640 / 3) < 0.02);
  assert.equal(m.btn("in").attrs["aria-disabled"], "true");
  m.btn("reset").click();
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  assert.equal(m.area.hasAttribute("data-zoomed"), false);
});

test("crossing the breakpoint in either direction starts again from the fit", () => {
  reset();
  const m = mount(400);
  m.btn("in").click();
  m.btn("in").click();
  assert.notEqual(m.svg.attrs.viewBox, "0 0 1000 640");
  m.resize(900);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  m.resize(400);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  assert.equal(m.btn("out").attrs["aria-disabled"], "true");
});

test("a drag past the threshold pans the zoomed map, clamped, and swallows the click that follows", () => {
  reset();
  const m = mount(400);
  m.btn("in").click();
  m.btn("in").click();
  const before = m.box();
  m.pointer("pointerdown", 1, 200, 100);
  m.pointer("pointermove", 1, 150, 90);
  m.pointer("pointerup", 1, 150, 90);
  const after = m.box();
  assert.ok(after[0] > before[0] && after[1] > before[1], "dragging left and up reveals the right and bottom");
  const click = m.svg.dispatch("click", { stopImmediatePropagation() { this.stopped = true; } });
  assert.equal(click.stopped, true);
  m.pointer("pointerdown", 1, 0, 0);
  m.pointer("pointermove", 1, 4000, 4000);
  const [x, y] = m.box();
  assert.ok(x >= 0 && y >= 0, "dragging far right and down stops at the left and top edges");
});

test("a tap, or a move under the threshold, is not a drag: the view stays and the click goes through", () => {
  reset();
  const m = mount(400);
  m.btn("in").click();
  const before = m.svg.attrs.viewBox;
  m.pointer("pointerdown", 1, 200, 100);
  m.pointer("pointermove", 1, 203, 102);
  m.pointer("pointerup", 1, 203, 102);
  assert.equal(m.svg.attrs.viewBox, before);
  const click = m.svg.dispatch("click", { stopImmediatePropagation() { this.stopped = true; } });
  assert.notEqual(click.stopped, true);
  m.icon("sat").click();
  assert.equal(selection.getSelected(), "sat", "selecting an icon while zoomed works");
});

test("at the fit one finger does not pan, so the page keeps its vertical scroll", () => {
  reset();
  const m = mount(400);
  m.pointer("pointerdown", 1, 200, 100);
  m.pointer("pointermove", 1, 100, 20);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.map-area svg \{ touch-action: pan-y/);
});

test("two fingers pinch: spreading zooms in, pinching zooms out, within 1x to 3x", () => {
  reset();
  const m = mount(400);
  m.pointer("pointerdown", 1, 150, 100);
  m.pointer("pointerdown", 2, 250, 100);
  m.pointer("pointermove", 2, 350, 100);
  const [, , w] = m.box();
  assert.ok(w < 1000 && w >= 1000 / 3 - 0.02);
  m.pointer("pointermove", 2, 5000, 100);
  assert.ok(Math.abs(m.box()[2] - 1000 / 3) < 0.02, "capped at 3x");
  m.pointer("pointermove", 2, 151, 100);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640", "pinched in past the fit lands on the fit");
});

test("a double tap zooms in on the spot, and another at the limit goes back to the fit", () => {
  reset();
  const m = mount(400);
  const tap = (t) => { m.pointer("pointerdown", 1, 300, 150, { timeStamp: t }); m.pointer("pointerup", 1, 300, 150, { timeStamp: t + 40 }); };
  tap(1000);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640");
  tap(1200);
  assert.ok(m.box()[2] < 1000);
  tap(5000);
  tap(5200);
  tap(9000);
  tap(9200);
  assert.equal(m.svg.attrs.viewBox, "0 0 1000 640", "from 2x past 3x the second pair resets");
});

test("selecting a problem while zoomed pans it into view, and one already in view leaves the camera alone", () => {
  reset();
  const m = mount(400);
  for (let i = 0; i < 4; i += 1) m.btn("in").click();
  const dist = (p) => Math.hypot(p.x - 500, p.y - 320);
  const byDistance = [...problems].sort((a, b) => dist(a) - dist(b));
  const near = byDistance[0];
  const far = byDistance.at(-1);
  const start = m.box();
  m.icon(near.id).click();
  assert.deepEqual(m.box(), start, "already in view: no move");
  m.icon(far.id).click();
  const [x, y, w, hgt] = m.box();
  assert.ok(far.x >= x && far.x <= x + w && far.y >= y && far.y <= y + hgt, "the selected icon is inside the view");
  assert.ok(w < 1000, "still zoomed");
});

test("below 59rem the panel is a full-screen sheet: focus moves in, the page is locked, Escape closes and returns focus", () => {
  reset();
  const m = mount(800);
  assert.equal(m.controls.hidden, true, "800 is above the zoom breakpoint");
  assert.equal(m.sheet() !== undefined, true);
  assert.equal(m.sheet().classList.contains("open"), false);
  m.twinsButton.click();
  assert.ok(m.sheet().classList.contains("open"));
  assert.ok(m.sheet().contains(m.panel));
  assert.equal(m.panel.attrs.role, "dialog");
  assert.equal(m.panel.attrs["aria-modal"], "true");
  assert.ok(document.body.classList.contains("scroll-locked"));
  assert.ok(m.panel.contains(document.activeElement));
  press("Escape");
  assert.equal(m.sheet().classList.contains("open"), false);
  assert.ok(!document.body.classList.contains("scroll-locked"));
  assert.equal(document.activeElement, m.twinsButton);
  assert.equal(selection.getSlot(), null);
});

test("the sheet traps Tab inside itself", () => {
  reset();
  const m = mount(800);
  m.infoButton.click();
  const focusable = m.panel.querySelectorAll("button");
  focusable.at(-1).focus();
  const event = m.sheet().dispatch("keydown", { key: "Tab", shiftKey: false });
  assert.equal(event.defaultPrevented, true);
  assert.equal(document.activeElement, focusable[0]);
});

test("the slot rules hold in the sheet: one content at a time, closing clears what it put on the map", () => {
  reset();
  const m = mount(800);
  m.icon("sat").click();
  assert.equal(selection.getSlot(), "info");
  assert.equal(m.infoButton.attrs["aria-pressed"], "true");
  assert.ok(m.sheet().classList.contains("open"));
  m.close.click();
  assert.equal(selection.getSelected(), null);
  assert.equal(m.sheet().classList.contains("open"), false);
  assert.equal(m.infoButton.attrs["aria-pressed"], "false");
  m.twinsButton.click();
  assert.equal(m.dock.attrs["data-content"], "twins");
  assert.equal(m.twinsButton.attrs["aria-expanded"], "true");
});

test("a twin pair picked in the sheet closes it and stays ringed on the map; Escape then clears the ring", () => {
  reset();
  const m = mount(800);
  m.twinsButton.click();
  const pick = m.root.find((el) => el.attrs["data-twin"] === "lp-ip")[0];
  pick.click();
  assert.equal(m.sheet().classList.contains("open"), false);
  assert.equal(selection.getSlot(), null);
  assert.equal(selection.getTwin(), "lp-ip");
  assert.ok(m.icon("linear-programming").classList.contains("is-twin"));
  assert.ok(m.icon("integer-programming").classList.contains("is-twin"));
  assert.equal(m.twinsButton.hasAttribute("data-dot"), true);
  assert.ok(!document.body.classList.contains("scroll-locked"));
  m.twinsButton.click();
  assert.equal(pick.attrs["aria-pressed"], "true", "reopening shows the ringed pair as picked");
  press("Escape");
  assert.equal(selection.getTwin(), null, "closing the content clears its ring, as before");
  m.twinsButton.click();
  pick.click();
  press("Escape");
  m.icon("sat").click();
  assert.equal(selection.getTwin(), null);
});

test("a ringed pair left on the map yields to the next thing opened", () => {
  reset();
  const m = mount(800);
  m.twinsButton.click();
  m.root.find((el) => el.attrs["data-twin"] === "lp-ip")[0].click();
  m.icon("sat").click();
  assert.equal(selection.getTwin(), null);
  assert.equal(selection.getSlot(), "info");
});

test("above 59rem nothing changes: the panel stays docked, no sheet, no scroll lock, and the twin pick keeps the panel open", () => {
  reset();
  const m = mount(1400);
  assert.equal(m.sheet(), undefined);
  m.twinsButton.click();
  assert.ok(m.dock.contains(m.panel));
  assert.ok(!document.body.classList.contains("scroll-locked"));
  assert.equal(m.panel.hasAttribute("role"), false);
  m.root.find((el) => el.attrs["data-twin"] === "lp-ip")[0].click();
  assert.equal(selection.getSlot(), "twins");
  assert.equal(selection.getTwin(), "lp-ip");
});

test("widening past 59rem with the sheet open docks the panel again and frees the page", () => {
  reset();
  const m = mount(800);
  m.infoButton.click();
  assert.ok(document.body.classList.contains("scroll-locked"));
  m.resize(1400);
  assert.ok(m.dock.contains(m.panel));
  assert.ok(!document.body.classList.contains("scroll-locked"));
  assert.equal(m.dock.hasAttribute("data-open"), true);
});

test("every language names the zoom controls and none keeps the swipe hint", async () => {
  for (const code of LANGUAGES) {
    for (const key of ["label", "in", "out", "reset"]) assert.ok(translate(code, `ui.map.zoom.${key}`).length > 2, `${code} ${key}`);
    assert.equal(translateOr(code, "ui.map.swipeHint", "gone"), "gone");
  }
});

test("every problem has an invisible hit circle under the icons, at least 44px across on a phone, and the drawing is unchanged", () => {
  const m = mount(358);
  const hits = byClass(m.root, "ic-hit");
  assert.equal(hits.length, problems.length);
  const [, , boxWidth] = m.box();
  const pxPerUnit = 400 / boxWidth;
  for (const hit of hits) {
    assert.ok(Number(hit.attrs.r) * 2 * pxPerUnit >= 44 - 0.5, `r=${hit.attrs.r}`);
    assert.equal(hit.attrs["data-id"] !== undefined, true);
  }
  const order = m.svg.children;
  const layerIndex = order.findIndex((el) => el.children?.includes(hits[0]));
  assert.ok(layerIndex >= 0 && layerIndex < order.indexOf(m.icon(problems[0].id)), "hit layer is drawn before the icons");
  assert.equal(m.icon(problems[0].id).children.filter((el) => el.attrs.class === "disc")[0].attrs.r, "22");
});

const tap = (m, circle, x, y) => {
  const layer = m.svg.children.find((el) => el.children?.includes(circle));
  layer.dispatch("click", { target: circle, clientX: x * 0.4, clientY: y * 0.4 });
};

test("tapping an isolated hit circle selects its problem", () => {
  reset();
  const m = mount(358);
  const hit = byClass(m.root, "ic-hit")[0];
  const p = problems.find((q) => q.id === hit.attrs["data-id"]);
  tap(m, hit, p.x + 10, p.y - 8);
  assert.equal(selection.getSelected(), p.id);
});

test("where hit circles overlap, a tap goes to the icon whose center is nearest, not to the circle that caught it", () => {
  reset();
  const m = mount(358);
  let pair = null;
  for (const a of problems) for (const b of problems) if (a !== b && (!pair || Math.hypot(a.x - b.x, a.y - b.y) < Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y))) pair = [a, b];
  const [a, b] = pair;
  const circleA = byClass(m.root, "ic-hit").find((el) => el.attrs["data-id"] === a.id);
  assert.ok(Number(circleA.attrs.r) > Math.hypot(a.x - b.x, a.y - b.y) / 2, "the two circles overlap");
  tap(m, circleA, a.x + (b.x - a.x) * 0.6, a.y + (b.y - a.y) * 0.6);
  assert.equal(selection.getSelected(), b.id);
  tap(m, circleA, a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3);
  assert.equal(selection.getSelected(), a.id);
});

test("the zoom buttons are 2.75rem and the tool row keeps its buttons at least that tall", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.zoom-controls \.zoom-btn \{ width: 2\.75rem; height: 2\.75rem;/);
  assert.match(css, /\.toolbar \.tools \.ghost \{[^}]*min-height: 2\.75rem/);
});

test("leaving the map with a problem open never locks the next view's scroll", () => {
  reset();
  const hashListeners = [];
  const savedAdd = globalThis.addEventListener;
  globalThis.addEventListener = (type, fn) => { if (type === ROUTE_EVENT) hashListeners.push(fn); };
  globalThis.location = { pathname: APP_BASE, hash: "" };
  try {
    // Wide screen: a hidden view measures 0 wide, which must not read as a phone and open the sheet.
    const wide = mount(1280);
    selection.setSelected("sorting");
    wide.resize(1280);
    assert.equal(document.body.classList.contains("scroll-locked"), false);
    wide.root.hidden = true;
    wide.resize(0);
    assert.equal(document.body.classList.contains("scroll-locked"), false);

    // Phone: the open sheet locks the page, and moving to another view releases it even while the map is still showing.
    reset();
    hashListeners.length = 0;
    const phone = mount(360);
    selection.setSelected("sorting");
    phone.resize(360);
    assert.equal(document.body.classList.contains("scroll-locked"), true);
    globalThis.location.pathname = `${APP_BASE}growth`;
    for (const fn of hashListeners) fn();
    assert.equal(document.body.classList.contains("scroll-locked"), false);
    // A slow lazy load keeps the map showing after the address moved on; a resize then must not lock again.
    phone.resize(360);
    assert.equal(document.body.classList.contains("scroll-locked"), false);
  } finally {
    globalThis.addEventListener = savedAdd;
    delete globalThis.location;
    reset();
  }
});

test("each map icon's accessible name starts with its visible caption, and its glyph is not text inside the button (WCAG 2.5.3), in every language", () => {
  for (const code of LANGUAGES) {
    const tt = (key, params, fallback) => (fallback === undefined ? translate(code, key, params) : translateOr(code, key, fallback, params));
    const root = h("section");
    map.render(root, { ...ctx, lang: code, t: tt });
    const icons = root.find((el) => el.tag === "g" && (el.attrs.class ?? "").split(" ").includes("ic"));
    assert.equal(icons.length, problems.length);
    for (const g of icons) {
      const caption = byClass(g, "ilabel")[0].textContent;
      assert.equal(g.find((el) => el.tag === "text" && el !== byClass(g, "ilabel")[0]).length, 0, "glyphs are drawn by reference");
      assert.ok(g.attrs["aria-label"].startsWith(caption), `${code}: "${g.attrs["aria-label"]}" vs "${caption}"`);
    }
  }
});
