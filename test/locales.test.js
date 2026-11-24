import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";

const parts = {};
for (const code of LANGUAGES) {
  parts[code] = {
    ui: (await import(`../locales/${code}/ui.js`)).default,
    content: (await import(`../locales/${code}/content.js`)).default,
  };
}

// registerLocale merges the two files shallowly, so a shared top-level key would let content.js replace ui.js.
test("ui.js and content.js of each language share no top-level key", () => {
  for (const code of LANGUAGES) {
    const shared = Object.keys(parts[code].ui).filter((key) => Object.hasOwn(parts[code].content, key));
    assert.deepEqual(shared, [], code);
  }
});

test("content.js only uses top-level keys English content has", () => {
  const english = Object.keys(parts.en.content);
  for (const code of LANGUAGES) {
    for (const key of Object.keys(parts[code].content)) assert.ok(english.includes(key), `${code}: ${key}`);
  }
});

test("after loading, ui and content keys resolve together and fall back to English", async () => {
  for (const code of LANGUAGES) await loadLocale(code);
  assert.equal(translate("en", "ui.nav.map"), "Map");
  assert.equal(translate("en", "problems.sat.short"), "SAT");
  assert.equal(translate("pt", "ui.nav.map"), "Mapa");
  assert.equal(translate("pt", "problems.knapsack.name"), parts.en.content.problems.knapsack.name);
  assert.equal(translate("es", "bounds.undecidable"), parts.en.content.bounds.undecidable);
});

test("no locale uses an em dash or an en dash as punctuation", () => {
  for (const code of LANGUAGES) {
    for (const file of ["ui.js", "content.js"]) {
      const text = readFileSync(new URL(`../locales/${code}/${file}`, import.meta.url), "utf8");
      assert.doesNotMatch(text.replace(/\d\u2013\d/g, ""), /[\u2013\u2014]/, `${code}/${file}`);
    }
  }
});

test("English copy never claims every bound is the best known or every NP-complete problem comes from SAT", () => {
  const text = JSON.stringify({ ...parts.en.ui, ...parts.en.content });
  assert.doesNotMatch(text, /inherit/i);
  assert.doesNotMatch(text, /\b(all|every)\b[^."]*\bbest known\b/i);
  assert.doesNotMatch(text, /\bbest known\b[^."]*\bworst case\b/i);
});
