import { test } from "node:test";
import assert from "node:assert/strict";
import { El, byClass, installDom } from "./fake-dom.js";

installDom();
const { GLOSSARY_TERMS, createGlossary, glossaryBody } = await import("../js/glossary.js");
const { formulasIn, renderMath } = await import("../js/math.js");
const { LANGUAGES, loadLocale, translate, translateOr } = await import("../js/i18n.js");
const { h } = await import("../js/dom.js");
const growth = await import("../js/views/growth.js");

for (const code of LANGUAGES) await loadLocale(code);
const tr = (lang) => (key, params) => translate(lang, key, params);

test("every term has a name, a definition and an example in every language, and the same formulas in each", () => {
  for (const { id } of GLOSSARY_TERMS) {
    for (const part of ["name", "def", "eg"]) {
      for (const lang of LANGUAGES) assert.notEqual(translateOr(lang, `ui.glossary.terms.${id}.${part}`, null), null, `${lang} ${id}.${part}`);
    }
    const shapes = LANGUAGES.map((lang) => formulasIn(translate(lang, `ui.glossary.terms.${id}.eg`)).length);
    assert.equal(new Set(shapes).size, 1, `${id} example has the same number of formulas in each language`);
  }
});

test("every formula in the glossary, headings and prose, parses in every language", () => {
  for (const { id, formula } of GLOSSARY_TERMS) {
    if (formula) assert.doesNotThrow(() => renderMath(formula), `${id} heading`);
    for (const lang of LANGUAGES) {
      for (const part of ["def", "eg"]) {
        for (const f of formulasIn(translate(lang, `ui.glossary.terms.${id}.${part}`))) assert.doesNotThrow(() => renderMath(f, lang), `${lang} ${id}.${part}: ${f}`);
      }
    }
  }
});

test("the glossary covers the notation the app and the owner asked for, and leaves out Ω and Θ, which nothing uses", () => {
  const ids = GLOSSARY_TERMS.map((term) => term.id);
  for (const id of ["n", "worstCase", "bigO", "polynomial", "exponential", "factorial", "log", "quasi", "subexp", "softO", "oStar", "littleO", "alpha", "randomized", "heuristic"]) {
    assert.ok(ids.includes(id), id);
  }
  const formulas = GLOSSARY_TERMS.map((term) => term.formula ?? "").join(" ");
  assert.doesNotMatch(formulas, /[ΩΘ]/);
});

test("the soft O is drawn as an O with a tilde over it, and O-star keeps its star", () => {
  const body = glossaryBody(tr("en"), "en");
  const items = byClass(body, "gl-item");
  assert.equal(items.length, GLOSSARY_TERMS.length);
  const soft = items[GLOSSARY_TERMS.findIndex((term) => term.id === "softO")];
  const heading = soft.find((el) => el.tag === "dt")[0];
  const over = heading.find((el) => el.tag === "mover")[0];
  assert.deepEqual(over.children.map((c) => c.textContent), ["O", "~"]);
  assert.equal(over.attrs.accent, "true");
});

test("each entry puts the example under its own label, in every language", () => {
  for (const lang of LANGUAGES) {
    const body = glossaryBody(tr(lang), lang);
    for (const tag of byClass(body, "gl-tag")) assert.equal(tag.textContent, translate(lang, "ui.glossary.example"));
    assert.equal(byClass(body, "gl-eg").length, GLOSSARY_TERMS.length);
  }
});

test("the dialog opens from its button, closes on Escape and returns focus", () => {
  const trigger = new El("button");
  const dialog = createGlossary({ trigger, t: tr("en"), lang: "en" });
  trigger.click();
  assert.ok(dialog.isOpen());
  const modal = byClass(document.body, "modal").at(-1);
  assert.equal(modal.getAttribute("role"), "dialog");
  assert.equal(modal.getAttribute("aria-modal"), "true");
  assert.match(modal.textContent, /Glossary of notation/);
  for (const fn of document.listeners.keydown) fn({ key: "Escape", preventDefault() {} });
  assert.ok(!dialog.isOpen());
  assert.equal(document.activeElement, trigger);
});

test("By complexity carries the glossary button under the table, in every language", () => {
  for (const lang of LANGUAGES) {
    const root = h("section");
    growth.render(root, { lang, t: tr(lang), prefs: { classN: 10 }, savePrefs() {} });
    const side = byClass(root, "cls-side")[0];
    assert.equal(side.children[0].tag, "table");
    const button = side.children[1];
    assert.equal(button.tag, "button");
    assert.equal(button.textContent, translate(lang, "ui.glossary.title"));
    assert.equal(button.getAttribute("aria-haspopup"), "dialog");
  }
  assert.equal(translate("pt", "ui.glossary.title"), "Glossário da notação");
  assert.equal(translate("es", "ui.glossary.title"), "Glosario de notación");
});
