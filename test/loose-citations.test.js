import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES } from "../js/i18n.js";

// Sources are carried by the numbered footnote markers, never by an author-year parenthetical in the text. A year
// stays as prose ("In 1975 Ladner proved"). Add an entry here only with a reason; the list is meant to stay empty.
const ALLOWED = [];

const leaves = (tree, prefix = "") =>
  Object.entries(tree).flatMap(([key, value]) =>
    value !== null && typeof value === "object" ? leaves(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]]);

const YEAR = /\b(1[0-9]{3}|20[0-9]{2})\b/;
// "(Edmonds)", "(Duan, Mao and Yin)": a parenthetical of names alone is an attribution too.
// Each name has a lowercase letter, so class names and acronyms such as (P) or (SAT) are not names.
const NAMES_ONLY = /^\p{Lu}\p{Ll}[\p{L}'-]*(?:(?:,\s*|\s+(?:and|e|y)\s+)\p{Lu}\p{Ll}[\p{L}'-]*)*$/u;
const INNER_PARENS = /\(([^()]*)\)/g;

for (const lang of LANGUAGES) {
  test(`${lang}: no locale string holds a year or a bare name list inside parentheses`, async () => {
    const found = [];
    for (const file of ["content", "ui"]) {
      const tree = (await import(`../locales/${lang}/${file}.js`)).default;
      for (const [key, value] of leaves(tree)) {
        if (typeof value !== "string") continue;
        for (const [, inside] of value.matchAll(INNER_PARENS)) {
          const attribution = YEAR.test(inside) || NAMES_ONLY.test(inside.trim());
          if (attribution && !ALLOWED.includes(`${lang}:${key}`)) found.push(`${file}.${key}: (${inside})`);
        }
      }
    }
    assert.deepEqual(found, []);
  });
}

test("the allowlist is empty or every entry points at a real key", () => {
  assert.deepEqual(ALLOWED, []);
});
