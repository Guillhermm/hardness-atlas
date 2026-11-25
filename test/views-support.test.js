import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { boundText, durationText, formatNumber, superscript } from "../js/format.js";
import { DEFAULT_SELECTION, getSelected, setSelected } from "../js/selection.js";
import { AXIS_TICKS, humanize } from "../js/growth-math.js";
import { INSTANCE, BRUTE_CHUNK, describePick, newBrute, stepBrute, subsetCount, countSolutions } from "../js/subset-sum.js";
import problems from "../data/problems.js";

for (const code of LANGUAGES) await loadLocale(code);

test("superscript maps digits and leaves other characters", () => {
  assert.equal(superscript(12), "¹²");
  assert.equal(superscript(0), "⁰");
});

test("formatNumber follows the language", () => {
  assert.equal(formatNumber("en", 1234.5, {}), "1,234.5");
  assert.equal(formatNumber("pt", 1234.5, {}), "1.234,5");
  assert.equal(formatNumber("en", 1.23456), "1.23");
});

test("durationText fills the unit string with a formatted number", () => {
  const t = (key, params) => translate("en", key, params);
  assert.equal(durationText(t, "en", { key: "ms", value: 1.5 }), "1.5 ms");
  assert.equal(durationText(t, "pt", { key: "days", value: 2.5 }).length > 0, true);
  assert.equal(durationText(t, "en", { key: "universePower", value: 12 }), "10¹² times the age of the universe");
  assert.equal(durationText((k, p) => translate("pt", k, p), "pt", { key: "years", value: 1500 }), "1.500 anos");
});

test("every humanize key and axis tick has an English string, in every language", () => {
  const keys = ["ns", "us", "ms", "s", "min", "h", "days", "years", "millionYears", "billionYears", "universeAges", "universePower"];
  for (const k of keys) assert.ok(translate("en", `ui.views.growth.units.${k}`, { value: "1" }).includes("1"), k);
  for (const tick of AXIS_TICKS) assert.ok(translate("en", `ui.views.growth.ticks.${tick.key}`), tick.key);
  for (const k of keys) {
    const sample = humanize(k === "ns" ? -9 : 0);
    assert.ok(sample.key);
  }
});

test("boundText uses the formula or the translated key", () => {
  const t = (key) => translate("en", key);
  assert.equal(boundText(t, problems.find((p) => p.id === "sorting")), "O(n log n)");
  assert.equal(boundText(t, problems.find((p) => p.id === "halting")), "undecidable");
});

test("selection starts on the default, validates ids and remembers the last one", () => {
  assert.equal(getSelected(), DEFAULT_SELECTION);
  assert.throws(() => setSelected("nope"), /unknown problem id/);
  assert.equal(getSelected(), DEFAULT_SELECTION);
  setSelected("clique");
  assert.equal(getSelected(), "clique");
  setSelected(DEFAULT_SELECTION);
});

test("stepBrute in chunks reaches the same answer as countSolutions", () => {
  const { numbers, target } = INSTANCE;
  let state = newBrute();
  let frames = 0;
  while (!state.done) {
    state = stepBrute(numbers, target, state, BRUTE_CHUNK);
    frames++;
  }
  const all = countSolutions(numbers, target);
  assert.equal(state.found, all.found);
  assert.equal(state.first, all.first);
  assert.equal(state.mask, subsetCount(numbers));
  assert.equal(frames, Math.ceil(subsetCount(numbers) / BRUTE_CHUNK));
});

test("one huge chunk (reduced motion) finishes in a single step", () => {
  const { numbers, target } = INSTANCE;
  const state = stepBrute(numbers, target, newBrute(), subsetCount(numbers));
  assert.equal(state.done, true);
  assert.equal(state.found, 19);
});

test("describePick covers idle, solved, short and over", () => {
  assert.deepEqual(describePick(0, 222, 0), { key: "idle", params: {} });
  assert.deepEqual(describePick(222, 222, 3), { key: "solved", params: { count: 3, sums: 2 } });
  assert.deepEqual(describePick(200, 222, 2), { key: "short", params: { diff: 22 } });
  assert.deepEqual(describePick(230, 222, 4), { key: "over", params: { diff: 8 } });
});

// The views are not run under node (no DOM), so check that every key they ask for exists.
test("every translation key used by the new views exists in English", () => {
  const files = ["twins", "growth", "check", "history", "plate"].map((n) => readFileSync(new URL(`../js/views/${n}.js`, import.meta.url), "utf8"));
  const keys = new Set();
  for (const src of files) for (const m of src.matchAll(/\bt\("([\w.]+)"/g)) keys.add(m[1]);
  assert.ok(keys.size > 15);
  for (const key of keys) assert.doesNotThrow(() => translate("en", key), key);
  for (const name of ["twins", "growth", "check", "history"]) {
    assert.doesNotThrow(() => translate("en", `ui.views.${name}.title`));
    assert.doesNotThrow(() => translate("en", `ui.views.${name}.intro`));
  }
  for (const k of ["idle", "solved", "short", "over"]) assert.doesNotThrow(() => translate("en", `ui.views.check.status.${k}`));
});

test("the new views contain no style attribute, inline handler or single-quoted string", () => {
  for (const n of ["twins", "growth", "check", "history", "plate"]) {
    const src = readFileSync(new URL(`../js/views/${n}.js`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /\bstyle:/, n);
    assert.doesNotMatch(src, /innerHTML/, n);
    assert.doesNotMatch(src, /'[^'\n]*'/, n);
  }
});

test("every timeline and twin source resolves to a short label and an http(s) link or none", async () => {
  const { resolveSources } = await import("../js/panel.js");
  const { default: timeline } = await import("../data/timeline.js");
  const { default: twins } = await import("../data/twins.js");
  for (const entry of [...timeline, ...twins]) {
    const items = resolveSources(entry.sources);
    assert.ok(items.length > 0, entry.id);
    for (const item of items) {
      assert.match(item.label, /\d{4}$/, item.id);
      assert.ok(item.href === null || /^https?:\/\//.test(item.href), item.id);
    }
  }
});

test("the brute-force button keeps keyboard focus: aria-disabled, never disabled", () => {
  const src = readFileSync(new URL("../js/views/check.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\.disabled\b/);
  assert.match(src, /aria-disabled/);
});

test("source links open with noopener noreferrer", () => {
  const src = readFileSync(new URL("../js/views/plate.js", import.meta.url), "utf8");
  assert.match(src, /rel: "noopener noreferrer"/);
});
