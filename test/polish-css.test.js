import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
const rule = (selector) => css.split("\n").find((line) => line.startsWith(`${selector} {`)) ?? "";

test("footnote links are underlined at rest and keep their tap area out of the layout", () => {
  const link = rule(".cite a");
  assert.match(link, /text-decoration: underline/);
  assert.match(link, /text-decoration-thickness: 1px/);
  assert.match(link, /color: var\(--ink\)/);
  assert.match(rule(".cite a:hover"), /color: var\(--witness-ink\)/);
  assert.doesNotMatch(rule(".cite a:hover"), /text-decoration: none/);
});

test("grouped footnote markers sit tight: small link padding cancelled by the same negative margin, bare separator", () => {
  const group = rule(".cite a:not(:only-child)");
  const pad = group.match(/padding-inline: ([\d.]+)rem/)[1];
  assert.equal(group.match(/margin-inline: -([\d.]+)rem/)[1], pad);
  assert.ok(Number(pad) <= 0.15);
  assert.doesNotMatch(rule(".cite span"), /padding/);
});

test("the input-size and method-shown text is as large as the description paragraph above it", () => {
  const shared = css.split("\n").find((line) => line.startsWith(".where, .kv dd:not(.mono) {"));
  assert.ok(shared, "one rule sizes both");
  assert.match(shared, /font-size: 0\.88rem; line-height: 1\.55/);
});
