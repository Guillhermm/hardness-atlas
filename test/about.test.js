import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { El, byClass, installDom } from "./fake-dom.js";

installDom();
const { ABOUT_SECTIONS, ABOUT_SOURCES, aboutBody, createAbout } = await import("../js/about.js");
const { default: SOURCES } = await import("../data/sources.js");
const { loadLocale, translateOr, LANGUAGES } = await import("../js/i18n.js");

for (const code of LANGUAGES) await loadLocale(code);
const tr = (lang) => (key) => translateOr(lang, key, key);

test("every About source is a known source", () => {
  for (const id of ABOUT_SOURCES) assert.ok(SOURCES[id], id);
});

test("every About string exists in every language", () => {
  const keys = ["open", "close", "done", "title.a", "title.em", "title.b", "lede",
    ...ABOUT_SECTIONS.flatMap((k) => [`${k}.title`, `${k}.text`])].map((k) => `ui.about.${k}`);
  for (const lang of LANGUAGES) for (const key of keys) assert.notEqual(tr(lang)(key), key, `${lang} ${key}`);
});

test("the About body has the lede, one part per section and the sources line", () => {
  const root = new El("div");
  root.append(...aboutBody(tr("en")));
  assert.equal(byClass(root, "about-lede").length, 1);
  assert.equal(byClass(root, "about-part").length, ABOUT_SECTIONS.length);
  assert.match(byClass(root, "sources")[0].textContent, /Cook 1971/);
});

test("the About dialog opens from its button, closes on Escape and gives focus back", () => {
  const trigger = new El("button");
  const about = createAbout({ trigger, t: tr("en") });
  trigger.click();
  assert.ok(about.isOpen());
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  const dialog = byClass(document.body, "modal")[0];
  assert.equal(dialog.getAttribute("role"), "dialog");
  assert.equal(dialog.getAttribute("aria-modal"), "true");
  for (const fn of document.listeners.keydown) fn({ key: "Escape", preventDefault() {} });
  assert.ok(!about.isOpen());
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, trigger);
});

test("the header carries the About button next to the gear, and the page a footer", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="about"[^>]*aria-haspopup="dialog"[\s\S]*id="settings"/);
  assert.match(html, /<footer class="site-foot">[\s\S]*data-i18n="ui\.footer\.about"[\s\S]*data-i18n="ui\.footer\.fonts"[\s\S]*data-i18n="ui\.footer\.license"/);
});

test("the repo carries both licenses and every language states them in the footer", () => {
  assert.match(readFileSync(new URL("../LICENSE", import.meta.url), "utf8"), /^MIT License/);
  assert.match(readFileSync(new URL("../LICENSE-CONTENT.md", import.meta.url), "utf8"), /creativecommons\.org\/licenses\/by\/4\.0/);
  for (const lang of LANGUAGES) assert.match(tr(lang)("ui.footer.license"), /MIT[\s\S]*CC BY 4\.0/, lang);
});
