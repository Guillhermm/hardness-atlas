import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { VIEWS } from "../js/router.js";
import { LANGUAGES, isReviewed, languageName, pickLanguage, registerLocale, translate, translateOr } from "../js/i18n.js";

const catalogs = {};
for (const code of LANGUAGES) {
  catalogs[code] = (await import(`../locales/${code}/ui.js`)).default;
  registerLocale(code, catalogs[code]);
}

const leaves = (tree, prefix = "") =>
  Object.entries(tree).flatMap(([key, value]) =>
    value !== null && typeof value === "object" && !Array.isArray(value) ? leaves(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const get = (tree, path) => path.split(".").reduce((node, part) => node[part], tree);
const englishKeys = leaves(catalogs.en).sort();
// Draft-only: the Impact views are English until their copy is sourced; pt and es fall back to it.
const DRAFT_ONLY = /^ui\.(impact\.|nav\.impact$|views\.impact-)/;
const translatable = englishKeys.filter((key) => !DRAFT_ONLY.test(key));
const englishContent = (await import("../locales/en/content.js")).default;

test("English is first and reviewed; pt and es are marked unreviewed", () => {
  assert.deepEqual([...LANGUAGES], ["en", "pt", "es"]);
  assert.equal(isReviewed("en"), true);
  assert.equal(isReviewed("pt"), false);
  assert.equal(isReviewed("es"), false);
  assert.equal(languageName("pt"), "Português");
});

for (const code of LANGUAGES) {
  test(`${code} has exactly the English ui and classes keys`, () => {
    assert.deepEqual(leaves(catalogs[code]).sort(), code === "en" ? englishKeys : translatable);
  });

  test(`${code} keeps the English placeholders and value types`, () => {
    for (const key of translatable) {
      const english = get(catalogs.en, key);
      const own = get(catalogs[code], key);
      assert.equal(typeof own, typeof english, key);
      if (typeof english === "string") assert.deepEqual(placeholders(own), placeholders(english), key);
    }
  });
}

test("placeholders are filled and unknown ones are left alone", () => {
  registerLocale("en", { probe: { greet: "Hi {n}" } });
  assert.equal(translate("en", "probe.greet", { n: 3 }), "Hi 3");
  assert.equal(translate("en", "probe.greet"), "Hi {n}");
});

test("an unknown language falls back to English; an unknown key throws", () => {
  assert.equal(translate("xx", "ui.nav.map"), "Map");
  assert.throws(() => translate("en", "ui.noSuchKey"), /Missing translation key/);
  assert.throws(() => translate("en", "ui.nav.map.deeper"), /Missing translation key/);
});

test("a key a locale lacks falls back to English, a key nobody has to the caller's text", () => {
  const original = catalogs.pt.ui.nav.map;
  delete catalogs.pt.ui.nav.map;
  try {
    assert.equal(translate("pt", "ui.nav.map"), "Map");
    assert.equal(translate("pt", "ui.nav.growth"), "Crescimento");
  } finally {
    catalogs.pt.ui.nav.map = original;
  }
  assert.equal(translateOr("en", "ui.noSuchKey", "kept"), "kept");
  assert.equal(translateOr("en", "__proto__.x", "kept"), "kept");
});

test("every literal key index.html and the scripts ask for exists in English", () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const scripts = ["js/main.js", "js/settings.js", ...["map", "growth", "check", "history", "plate"].map((v) => `js/views/${v}.js`)];
  const keys = [
    ...[...read("index.html").matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)].map(([, k]) => k),
    ...scripts.flatMap((file) => [...read(file).matchAll(/\bt\("([^"]+)"/g)].map(([, k]) => k)),
  ];
  assert.ok(keys.includes("ui.views.history.major") && keys.includes("ui.map.svgLabel"));
  const contentKeys = leaves(englishContent);
  for (const key of keys) assert.ok(englishKeys.includes(key) || contentKeys.includes(key), key);
});

test("every view has a title key English has", () => {
  for (const name of ["map", "growth", "check", "history"]) {
    assert.ok(englishKeys.includes(`ui.views.${name}.title`), name);
  }
});

test("language pick: stored, then browser base subtag, then English", () => {
  assert.equal(pickLanguage({ stored: "es", navigatorLanguages: ["pt-BR"] }), "es");
  assert.equal(pickLanguage({ stored: "de", navigatorLanguages: ["pt-BR"] }), "pt");
  assert.equal(pickLanguage({ stored: { x: 1 }, navigatorLanguages: ["es-MX"] }), "es");
  assert.equal(pickLanguage({ navigatorLanguages: ["pt-PT"] }), "pt");
  assert.equal(pickLanguage({ navigatorLanguages: ["PT_br"] }), "pt");
  assert.equal(pickLanguage({ navigatorLanguages: ["de-DE", "en-GB"] }), "en");
  assert.equal(pickLanguage({ navigatorLanguages: ["de-DE", "es-AR"] }), "es");
  assert.equal(pickLanguage({ navigatorLanguages: ["fr", null, 7] }), "en");
  assert.equal(pickLanguage({}), "en");
  assert.equal(pickLanguage(), "en");
});

test("the product name is never translated", () => {
  for (const code of LANGUAGES) {
    assert.equal(catalogs[code].ui.brand, "Hardness Atlas", code);
    assert.match(catalogs[code].ui.title, /^Hardness Atlas · /, code);
  }
});

test("nav and view keys name only the views the router knows, in every locale", () => {
  for (const code of LANGUAGES) {
    // The Impact views are English-only drafts for now: pt and es fall back, so only English must carry their keys.
    const own = VIEWS.filter((v) => code === "en" || !v.startsWith("impact"));
    const nav = [...VIEWS.filter((v) => !v.startsWith("impact")), ...(code === "en" ? ["impact"] : [])];
    assert.deepEqual(Object.keys(catalogs[code].ui.nav).sort(), ["label", ...nav].sort(), code);
    assert.deepEqual(Object.keys(catalogs[code].ui.views).sort(), ["back", "sources", ...own].sort(), code);
  }
});
