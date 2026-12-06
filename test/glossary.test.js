import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { El, byClass, installDom } from "./fake-dom.js";

installDom();
const { GLOSSARY_GROUPS, GLOSSARY_TERMS, createGlossary, glossaryBody } = await import("../js/glossary.js");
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
  const dialog = createGlossary({ trigger, t: tr("en"), getLang: () => "en" });
  trigger.click();
  assert.ok(dialog.isOpen());
  const modal = byClass(document.body, "modal").at(-1);
  assert.equal(modal.getAttribute("role"), "dialog");
  assert.equal(modal.getAttribute("aria-modal"), "true");
  assert.match(modal.textContent, /Complexity glossary/);
  for (const fn of document.listeners.keydown) fn({ key: "Escape", preventDefault() {} });
  assert.ok(!dialog.isOpen());
  assert.equal(document.activeElement, trigger);
});

test("the dialog title and the header button name are localized", () => {
  assert.equal(translate("en", "ui.glossary.title"), "Complexity glossary");
  assert.equal(translate("pt", "ui.glossary.title"), "Glossário da complexidade");
  assert.equal(translate("es", "ui.glossary.title"), "Glosario de complejidad");
  for (const lang of LANGUAGES) assert.equal(translate(lang, "ui.glossary.open"), translate(lang, "ui.glossary.title"));
});

test("By complexity has no glossary trigger", () => {
  for (const lang of LANGUAGES) {
    const root = h("section");
    growth.render(root, { lang, t: tr(lang), prefs: { classN: 10 }, savePrefs() {} });
    assert.equal(byClass(root, "cls-side")[0].find((el) => el.tag === "button").length, 0);
    assert.equal(root.find((el) => el.attrs["aria-haspopup"] === "dialog").length, 0);
  }
});

test("the header carries the glossary icon button after About and before the gear, and main.js wires it", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="about"[\s\S]*id="glossary"[^>]*aria-haspopup="dialog"[^>]*data-i18n-aria="ui\.glossary\.open"[^>]*aria-label="Complexity glossary"[\s\S]*id="settings"/);
  const main = readFileSync(new URL("../js/main.js", import.meta.url), "utf8");
  assert.match(main, /createGlossary\(\{ trigger: \$\("glossary"\)/);
});

test("terms sit in four titled groups, each term once, growth ordered slowest to fastest", () => {
  assert.deepEqual(GLOSSARY_GROUPS.map((g) => g.id), ["basics", "growth", "notation", "methods"]);
  assert.deepEqual(GLOSSARY_GROUPS[0].terms.map((t) => t.id), ["n", "worstCase", "log"]);
  assert.deepEqual(GLOSSARY_GROUPS[1].terms.map((t) => t.id), ["polynomial", "quasi", "subexp", "exponential", "factorial"]);
  assert.deepEqual(GLOSSARY_GROUPS[2].terms.map((t) => t.id), ["bigO", "softO", "oStar", "littleO", "alpha"]);
  assert.deepEqual(GLOSSARY_GROUPS[3].terms.map((t) => t.id), ["randomized", "heuristic"]);
  const ids = GLOSSARY_TERMS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(GLOSSARY_TERMS.length, 15);
});

test("the dialog renders one titled section per group, in every language, with the same entry layout", () => {
  for (const lang of LANGUAGES) {
    const body = glossaryBody(tr(lang), lang);
    const sections = byClass(body, "gl-group");
    assert.equal(sections.length, GLOSSARY_GROUPS.length);
    sections.forEach((section, i) => {
      const title = byClass(section, "gl-group-title")[0];
      assert.equal(title.tag, "h3");
      assert.equal(title.textContent, translate(lang, `ui.glossary.groups.${GLOSSARY_GROUPS[i].id}`));
      const items = byClass(section, "gl-item");
      assert.equal(items.length, GLOSSARY_GROUPS[i].terms.length);
      items.forEach((item, k) => {
        const { formula, id } = GLOSSARY_GROUPS[i].terms[k];
        const dt = item.find((el) => el.tag === "dt")[0];
        assert.equal(byClass(dt, "gl-sym").length, 1, `${lang} ${id} has one heading`);
        assert.equal(byClass(dt, "gl-name").length, formula ? 1 : 0, `${lang} ${id} name beside a symbol only`);
        if (!formula) assert.equal(byClass(dt, "gl-term")[0].textContent, translate(lang, `ui.glossary.terms.${id}.name`));
        assert.equal(item.find((el) => el.tag === "dd")[0].find((el) => el.tag === "p").length, 2);
      });
    });
  }
});

test("the glossary is not offered from inside content", () => {
  for (const file of ["../js/views/map.js", "../js/views/growth.js", "../js/glossary.js"]) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /glossaryButton|gl-open/, file);
  }
});
