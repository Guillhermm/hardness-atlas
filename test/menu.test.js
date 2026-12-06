import { test } from "node:test";
import assert from "node:assert/strict";
import { El, byClass, installDom } from "./fake-dom.js";

installDom();
globalThis.matchMedia = () => ({ matches: true });
const { createMenu } = await import("../js/menu.js");
const { ROUTE_EVENT, VIEWS, hrefFor } = await import("../js/router.js");
const { loadLocale, translateOr, LANGUAGES } = await import("../js/i18n.js");

for (const code of LANGUAGES) await loadLocale(code);
const tr = (lang) => (key) => translateOr(lang, key, key);

const setup = (view = "growth") => {
  const trigger = new El("button");
  document.body.append(trigger);
  let current = view;
  const menu = createMenu({ trigger, t: tr("en"), getView: () => current });
  return { trigger, menu, setView: (v) => { current = v; } };
};
const live = (cls) => byClass(document.body, cls).filter((el) => el.isConnected).at(-1);
const escape = () => { for (const fn of document.listeners.keydown ?? []) fn({ key: "Escape", preventDefault() {} }); };

test("the hamburger opens a labelled dialog with the five views, the current one marked", () => {
  const { trigger, menu } = setup("growth");
  trigger.click();
  assert.ok(menu.isOpen());
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  const dialog = live("modal");
  assert.equal(dialog.getAttribute("role"), "dialog");
  assert.equal(dialog.getAttribute("aria-modal"), "true");
  const links = byClass(dialog, "menu-link");
  assert.deepEqual(links.map((a) => a.getAttribute("href")), VIEWS.map(hrefFor));
  assert.deepEqual(links.map((a) => a.getAttribute("aria-current")), [null, "page", null, null, null]);
  assert.match(links[0].textContent, /^01Map$/);
  assert.equal(byClass(dialog, "modal-foot").length, 0, "no Done row in the menu");
  menu.close();
});

test("the page cannot scroll while the menu is open", () => {
  const { trigger, menu } = setup();
  trigger.click();
  assert.ok(document.body.classList.contains("scroll-locked"));
  menu.close();
  assert.ok(!document.body.classList.contains("scroll-locked"));
});

test("Escape closes it and puts focus back on the hamburger", () => {
  const { trigger, menu } = setup();
  trigger.click();
  escape();
  assert.ok(!menu.isOpen());
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, trigger);
});

test("the close button closes it and returns focus", () => {
  const { trigger, menu } = setup();
  trigger.click();
  assert.equal(document.activeElement, live("modal-x"), "focus starts on the close button");
  live("modal-x").click();
  assert.ok(!menu.isOpen());
  assert.equal(document.activeElement, trigger);
});

test("choosing a view closes the menu", () => {
  const { trigger, menu } = setup();
  trigger.click();
  byClass(live("modal"), "menu-link")[3].click();
  assert.ok(!menu.isOpen());
  assert.ok(!document.body.classList.contains("scroll-locked"));
});

test("Tab wraps inside the menu", () => {
  const { trigger, menu } = setup();
  trigger.click();
  const dialog = live("modal");
  const links = byClass(dialog, "menu-link");
  links.at(-1).focus();
  const event = dialog.dispatch("keydown", { key: "Tab", shiftKey: false });
  assert.ok(event.defaultPrevented);
  assert.equal(document.activeElement, byClass(dialog, "modal-x")[0]);
  menu.close();
});

test("every language has the menu strings", () => {
  for (const lang of LANGUAGES) for (const key of ["open", "title", "close"]) assert.notEqual(tr(lang)(`ui.menu.${key}`), `ui.menu.${key}`, `${lang} ${key}`);
});

test("going back or forward closes the menu and frees the page", () => {
  const listeners = [];
  const saved = globalThis.addEventListener;
  globalThis.addEventListener = (type, fn) => { if (type === ROUTE_EVENT) listeners.push(fn); };
  try {
    const { trigger, menu } = setup();
    trigger.click();
    assert.ok(menu.isOpen());
    for (const fn of listeners) fn();
    assert.ok(!menu.isOpen());
    assert.ok(!document.body.classList.contains("scroll-locked"));
  } finally {
    globalThis.addEventListener = saved;
  }
});
