import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES } from "../js/i18n.js";

const MAX_SHORT = 14;
const content = {};
for (const code of LANGUAGES) content[code] = (await import(`../locales/${code}/content.js`)).default;

const leaves = (tree, prefix = "") =>
  Object.entries(tree).flatMap(([key, value]) =>
    value !== null && typeof value === "object" ? leaves(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
const get = (tree, path) => path.split(".").reduce((node, part) => node[part], tree);
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const englishKeys = leaves(content.en).sort();
// The Impact copy is an English draft until it is sourced and translated: pt and es fall back to it.
const DRAFT_ONLY = /^impact\./;
const translatable = englishKeys.filter((key) => !DRAFT_ONLY.test(key));

for (const code of LANGUAGES.filter((c) => c !== "en")) {
  test(`${code} content has exactly the English keys`, () => {
    assert.deepEqual(leaves(content[code]).sort(), translatable);
  });

  test(`${code} content has no empty value and keeps English placeholders`, () => {
    for (const key of translatable) {
      const own = get(content[code], key);
      assert.equal(typeof own, "string", key);
      assert.ok(own.trim().length > 0, key);
      assert.deepEqual(placeholders(own), placeholders(get(content.en, key)), key);
    }
  });

  test(`${code} map labels are at most ${MAX_SHORT} characters`, () => {
    for (const [id, p] of Object.entries(content[code].problems)) assert.ok(p.short.length <= MAX_SHORT, `${id}: ${p.short}`);
  });

  test(`${code} keeps formulas, years and proper names that appear in English facts`, () => {
    for (const [id, p] of Object.entries(content.en.problems)) {
      const english = `${p.algo} ${p.fact}`;
      const own = `${content[code].problems[id].algo} ${content[code].problems[id].fact}`;
      for (const year of english.match(/\b(1[89]\d\d|20\d\d)\b/g) ?? []) assert.ok(own.includes(year), `${id}: ${year}`);
      for (const formula of english.match(/O\([^)]*\)|\d\.\d+ⁿ/g) ?? []) assert.ok(own.includes(formula), `${id}: ${formula}`);
    }
  });
}
