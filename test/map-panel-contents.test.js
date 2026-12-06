import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { byClass, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const map = await import("../js/views/map.js");
const selection = await import("../js/selection.js");

const ctx = { lang: "en", t: (key, params, fallback) => (fallback === undefined ? translate("en", key, params) : translate("en", key, params) ?? fallback), prefs: { introSeen: true }, savePrefs() {} };
const label = (key) => translate("en", key);

const mount = () => {
  const root = h("section");
  map.render(root, ctx);
  return {
    root,
    dock: byClass(root, "dock")[0],
    panel: byClass(root, "panel")[0],
    close: byClass(root, "panel-close")[0],
    pane: (name) => root.find((el) => el.attrs["data-pane"] === name)[0],
    edges: () => root.find((el) => el.attrs.id === "map")[0].find((el) => el.tag === "line" && (el.attrs.class ?? "").split(" ").includes("edge") && !(el.attrs.class ?? "").includes("twin")),
    infoButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.info.button"))[0],
    twinsButton: root.find((el) => el.attrs["aria-label"] === label("ui.map.twins.button"))[0],
    reductionsButton: root.find((el) => el.tag === "button" && el.textContent === label("ui.map.showAll"))[0],
    pick: (id) => root.find((el) => el.attrs["data-twin"] === id)[0],
    icon: (id) => root.find((el) => el.tag === "g" && (el.attrs["aria-label"] ?? "").startsWith(`${translate("en", `problems.${id}.name`)}:`))[0],
  };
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
  delete document.fullscreenEnabled;
  delete document.fullscreenElement;
};

const REDUCTIONS = 16;

test("the reductions button opens the explainer and draws every edge; pressing it again turns both off", () => {
  reset();
  const m = mount();
  assert.equal(m.reductionsButton.attrs["aria-pressed"], "false");
  assert.equal(m.edges().length, 0);
  m.reductionsButton.click();
  assert.equal(selection.getSlot(), "reductions");
  assert.equal(m.dock.attrs["data-content"], "reductions");
  assert.equal(m.dock.hasAttribute("data-open"), true);
  assert.equal(m.pane("reductions").hidden, false);
  assert.equal(m.pane("info").hidden, true);
  assert.equal(m.reductionsButton.attrs["aria-pressed"], "true");
  assert.equal(m.edges().length, REDUCTIONS);
  assert.ok(m.panel.contains(document.activeElement), "focus moves into the panel");
  m.reductionsButton.click();
  assert.equal(selection.getSlot(), null);
  assert.equal(m.dock.hasAttribute("data-open"), false);
  assert.equal(m.reductionsButton.attrs["aria-pressed"], "false");
  assert.equal(m.edges().length, 0);
});

test("the explainer has the plain-language text, the legend, a Learn more disclosure and the Cook and Karp sources", () => {
  reset();
  const m = mount();
  const body = m.pane("reductions");
  const text = body.textContent;
  for (const key of ["title", "lede", "direction", "chain", "legend.title", "legend.arrow", "legend.via", "more.poly", "more.pass", "more.nph", "more.collapse"]) {
    for (const part of label(`ui.map.reductions.${key}`).split(/\{cite:[^}]*\}/).filter(Boolean)) assert.ok(text.includes(part), key);
  }
  assert.equal(byClass(body, "red-sample").length, 1);
  assert.equal(byClass(body, "imp-more").length, 1, "the same disclosure the Impact view uses");
  assert.equal(byClass(body, "imp-more")[0].tag, "details");
  const sources = byClass(body, "sources")[0].textContent;
  assert.match(sources, /Cook 1971/);
  assert.match(sources, /Karp 1972/);
});

test("closing the reductions content by any route clears the edges and returns focus to its button", () => {
  for (const close of [(m) => press("Escape"), (m) => m.close.click(), (m) => m.reductionsButton.click()]) {
    reset();
    const m = mount();
    m.reductionsButton.click();
    close(m);
    assert.equal(m.edges().length, 0);
    assert.equal(selection.getSlot(), null);
    assert.equal(document.activeElement, m.reductionsButton);
    m.reductionsButton.click();
    assert.equal(m.edges().length, REDUCTIONS, "it opens again");
  }
});

test("closing info clears the selected problem and its edges; the icon gets focus back when focus was in the panel", () => {
  for (const close of [(m) => press("Escape"), (m) => m.close.click(), (m) => m.infoButton.click()]) {
    reset();
    const m = mount();
    m.icon("sat").click();
    assert.ok(m.edges().length > 0);
    m.close.focus();
    close(m);
    assert.equal(selection.getSelected(), null);
    assert.equal(m.edges().length, 0);
    assert.equal(m.icon("sat").attrs["aria-pressed"], "false");
    assert.equal(m.dock.hasAttribute("data-open"), false);
  }
  reset();
  const m = mount();
  m.icon("sat").click();
  m.close.focus();
  m.close.click();
  assert.equal(document.activeElement, m.icon("sat"));
});

test("closing twins clears the ringed pair on every route and returns focus to the twins button", () => {
  for (const close of [(m) => press("Escape"), (m) => m.close.click(), (m) => m.twinsButton.click()]) {
    reset();
    const m = mount();
    m.twinsButton.click();
    m.pick("lp-ip").click();
    assert.ok(m.icon("linear-programming").classList.contains("is-twin"));
    close(m);
    assert.equal(selection.getTwin(), null);
    assert.equal(m.icon("linear-programming").classList.contains("is-twin"), false);
    assert.equal(m.twinsButton.hasAttribute("data-dot"), false);
    assert.equal(document.activeElement, m.twinsButton);
  }
});

test("switching content clears what the previous content put on the map", () => {
  reset();
  const m = mount();
  m.reductionsButton.click();
  m.twinsButton.click();
  assert.equal(m.edges().length, 0, "reductions to twins: edges off");
  assert.equal(m.reductionsButton.attrs["aria-pressed"], "false");
  m.pick("lp-ip").click();
  m.reductionsButton.click();
  assert.equal(selection.getTwin(), null, "twins to reductions: ring off");
  assert.equal(m.icon("linear-programming").classList.contains("is-twin"), false);
  assert.equal(m.edges().length, REDUCTIONS);
  m.icon("sat").click();
  assert.equal(selection.getSlot(), "info");
  assert.equal(m.reductionsButton.attrs["aria-pressed"], "false");
  assert.ok(m.edges().length < REDUCTIONS, "reductions to info: only the selection's edges");
  m.twinsButton.click();
  assert.equal(selection.getSelected(), null, "info to twins: selection off");
  assert.equal(m.edges().length, 0);
  m.icon("sat").click();
  m.reductionsButton.click();
  assert.equal(selection.getSelected(), null, "info to reductions: selection off");
  assert.equal(m.edges().length, REDUCTIONS);
  m.infoButton.click();
  assert.equal(m.edges().length, 0, "reductions to info: edges off");
  assert.equal(m.dock.attrs["data-content"], "empty");
});

test("picking another problem inside the info content keeps the panel open", () => {
  reset();
  const m = mount();
  m.icon("sat").click();
  m.icon("clique").click();
  assert.equal(selection.getSelected(), "clique");
  assert.equal(selection.getSlot(), "info");
});

test("the reductions explainer survives a re-render with its edges on", () => {
  reset();
  mount().reductionsButton.click();
  const again = mount();
  assert.equal(again.dock.attrs["data-content"], "reductions");
  assert.equal(again.reductionsButton.attrs["aria-pressed"], "true");
  assert.equal(again.edges().length, REDUCTIONS);
});

test("every reductions string exists in every language, and the panel never names a reduction the data lacks", () => {
  const keys = ["title", "lede", "direction", "chain", "legend.title", "legend.arrow", "legend.via", "more.poly", "more.pass", "more.nph", "more.collapse"];
  for (const lang of LANGUAGES) {
    for (const key of keys) {
      const value = translate(lang, `ui.map.reductions.${key}`);
      assert.ok(value && value !== `ui.map.reductions.${key}`, `${lang} ${key}`);
    }
  }
  assert.match(translate("pt", "ui.map.reductions.title"), /redução/);
  assert.match(translate("es", "ui.map.reductions.title"), /reducción/);
});

test("the switch slides: the stylesheet puts the pressed block on a transform driven by data attributes, and reduced motion has no glide", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.switch::before \{[^}]*transform: translateX\(calc\(var\(--sw-i\)/);
  assert.match(css, /\.switch\[data-active="1"\] \{ --sw-i: 1; \}/);
  const motion = css.match(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.switch::before \{([^}]*)\}/);
  assert.ok(motion, "the transition lives inside no-preference, so reduced motion gets none");
  assert.match(motion[1], /cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  assert.doesNotMatch(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.switch::before \{[^}]*\}/, ""), /\.switch::before \{[^}]*transition/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \* \{ transition: none !important; \} \}/);
});

test("the world switch carries the sliding indicator state and follows the pressed option", () => {
  reset();
  const m = mount();
  const sw = byClass(m.root, "switch")[0];
  assert.equal(sw.attrs["data-count"], "2");
  assert.equal(sw.attrs["data-active"], "0");
  const [neq, eq] = sw.children;
  eq.click();
  assert.equal(sw.attrs["data-active"], "1");
  assert.equal(eq.attrs["aria-pressed"], "true");
  neq.click();
  assert.equal(sw.attrs["data-active"], "0");
});

test("the stacked phone rule keeps the switch a full-width grid with the indicator", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width: 44rem\) \{\s*\.switch \{ display: grid; width: 100%; grid-auto-columns: 1fr; \}/);
  assert.match(css, /\.toolbar \.switch \{ --sw-pad: 0\.125rem; --sw-gap: 0\.125rem; \}/);
});

test("the dialog close button draws the same SVG X as the panel close", async () => {
  const { createModal } = await import("../js/modal.js");
  const trigger = h("button");
  const modal = createModal({ trigger, id: "x", title: () => "t", closeLabel: () => "Close", doneLabel: () => "Done", body: () => [] });
  modal.open();
  const x = byClass(document.body, "modal-x")[0];
  assert.equal(x.find((el) => el.tag === "path")[0].attrs.d, "M6 6l12 12M18 6L6 18");
  assert.doesNotMatch(x.textContent, /×/);
  const m = mount();
  assert.equal(m.close.find((el) => el.tag === "path")[0].attrs.d, "M6 6l12 12M18 6L6 18");
  modal.close();
});

test("the footer sets the product name in bold italic through markup, credits the author with three safe links, in every language", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<em><strong data-i18n="ui\.footer\.name">The Hardness Atlas<\/strong><\/em>, <span data-i18n="ui\.footer\.about">/);
  assert.match(html, /<symbol id="i-github"/);
  assert.match(html, /<symbol id="i-linkedin"/);
  const links = [...html.matchAll(/<a [^>]*href="(https:\/\/[^"]+)"[^>]*>/g)];
  assert.deepEqual(links.map((l) => l[1]), ["https://github.com/Guillhermm/hardness-atlas", "https://www.linkedin.com/in/guilherme-zeni/", "https://guilherme.zenus.systems/"]);
  for (const [tag] of links) {
    assert.match(tag, /target="_blank" rel="noopener noreferrer"/);
    assert.match(tag, /aria-label="[^"]*\(opens in a new tab\)"/);
  }
  const sentence = { en: "The Hardness Atlas, an illustrated atlas of P vs NP.", pt: "The Hardness Atlas, um atlas ilustrado de P vs NP.", es: "The Hardness Atlas, un atlas ilustrado de P vs NP." };
  const made = { en: "Made by", pt: "Feito por", es: "Hecho por" };
  for (const lang of LANGUAGES) {
    assert.equal(`${translate(lang, "ui.footer.name")}, ${translate(lang, "ui.footer.about")}`, sentence[lang], lang);
    assert.equal(translate(lang, "ui.footer.madeBy"), made[lang], lang);
    for (const key of ["github", "linkedin", "website"]) assert.match(translate(lang, `ui.footer.${key}`), /\(/, `${lang} ${key}`);
  }
  assert.equal(translate("en", "ui.footer.github"), "Source code on GitHub (opens in a new tab)");
});

test("the footer mark scales to the text block beside it", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.site-foot \.brand \{[^}]*align-self: stretch/);
  assert.match(css, /\.site-foot \.brand-mark \{[^}]*height: 100%/);
});

test("once laid out, the sliding block takes the pressed option's own offset and width", async () => {
  const { syncSwitch } = await import("../js/switch.js");
  const style = {}; const attrs = {};
  const button = (pressed, left, width) => ({ offsetLeft: left, offsetWidth: width, getAttribute: () => String(pressed) });
  const group = {
    children: [button(false, 4, 300), button(true, 306, 180)],
    style: { setProperty: (k, v) => { style[k] = v; } },
    setAttribute: (k, v) => { attrs[k] = v; },
    getAttribute: (k) => attrs[k],
  };
  syncSwitch(group);
  assert.equal(attrs["data-active"], "1");
  assert.equal(style["--sw-x"], "306px");
  assert.equal(style["--sw-w"], "180px");
  assert.ok("data-measured" in attrs);
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.switch\[data-measured\]::before \{ left: 0; width: var\(--sw-w\); transform: translateX\(var\(--sw-x\)\); \}/);
  assert.match(css, /\[tabindex="-1"\]:focus \{ outline: none; \}/);
});

test("the problem panel's running-time block links to the notation glossary", () => {
  reset();
  selection.setSelected("graph-isomorphism");
  const { panel } = mount();
  const links = panel.find((el) => el.tag === "button" && (el.attrs.class ?? "").split(" ").includes("gl-open"));
  assert.equal(links.length, 1);
  assert.equal(links[0].textContent, label("ui.glossary.title"));
  assert.equal(links[0].attrs["aria-haspopup"], "dialog");
  reset();
});
