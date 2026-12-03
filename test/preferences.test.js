import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES } from "../js/i18n.js";
import { STORAGE_KEY, loadPreferences, savePreferences, setGrowthTab, setTheme } from "../js/preferences.js";

const fakeStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    clear() {
      throw new Error("clear() must never be called");
    },
  };
};

test("the single key is hardness-atlas", () => {
  assert.equal(STORAGE_KEY, "hardness-atlas");
});

test("a stored object round-trips", () => {
  const storage = fakeStorage();
  savePreferences(storage, { language: "es", introSeen: true });
  assert.deepEqual([...storage.data.keys()], ["hardness-atlas"]);
  assert.deepEqual(loadPreferences(storage, LANGUAGES), { language: "es", introSeen: true });
});

test("stored values are untrusted", () => {
  const load = (raw) => loadPreferences(fakeStorage({ [STORAGE_KEY]: raw }), LANGUAGES);
  assert.deepEqual(load("not json"), {});
  assert.deepEqual(load("null"), {});
  assert.deepEqual(load("[1,2]"), {});
  assert.deepEqual(load('"pt"'), {});
  assert.deepEqual(load('{"language":"de","introSeen":"yes"}'), {});
  assert.deepEqual(load('{"language":{"x":1},"introSeen":1}'), {});
  assert.deepEqual(load('{"language":"pt","evil":"<script>","__proto__":{"a":1}}'), { language: "pt" });
});

test("missing or throwing storage degrades quietly", () => {
  assert.deepEqual(loadPreferences(null, LANGUAGES), {});
  assert.deepEqual(loadPreferences({ getItem() { throw new Error("blocked"); } }, LANGUAGES), {});
  assert.doesNotThrow(() => savePreferences(null, {}));
  assert.doesNotThrow(() => savePreferences({ setItem() { throw new Error("full"); } }, {}));
});

test("theme: only light and dark are kept, system is the absence of a value", () => {
  const load = (raw) => loadPreferences(fakeStorage({ [STORAGE_KEY]: raw }), LANGUAGES);
  assert.deepEqual(load('{"theme":"dark"}'), { theme: "dark" });
  assert.deepEqual(load('{"theme":"light"}'), { theme: "light" });
  for (const bad of ['"system"', '"auto"', "1", "null", '{"a":1}']) assert.deepEqual(load(`{"theme":${bad}}`), {}, bad);
});

test("setTheme: system removes the override and the key leaves storage", () => {
  const storage = fakeStorage();
  const prefs = { language: "pt" };
  setTheme(prefs, "dark");
  savePreferences(storage, prefs);
  assert.equal(JSON.parse(storage.data.get(STORAGE_KEY)).theme, "dark");
  setTheme(prefs, "system");
  savePreferences(storage, prefs);
  assert.deepEqual(JSON.parse(storage.data.get(STORAGE_KEY)), { language: "pt" });
  setTheme(prefs, "nope");
  assert.ok(!("theme" in prefs));
});

test("growthTab accepts raw and cls only", () => {
  const load = (raw) => loadPreferences(fakeStorage({ [STORAGE_KEY]: raw }), LANGUAGES);
  assert.deepEqual(load('{"growthTab":"raw"}'), { growthTab: "raw" });
  assert.deepEqual(load('{"growthTab":"cls"}'), { growthTab: "cls" });
  assert.deepEqual(load('{"growthTab":"other"}'), {});
  assert.deepEqual(load('{"growthTab":["raw"]}'), {});
});

test("setGrowthTab stores a known tab, survives a save and load, and refuses anything else", () => {
  const storage = fakeStorage();
  const prefs = {};
  setGrowthTab(prefs, "cls");
  savePreferences(storage, prefs);
  assert.deepEqual(loadPreferences(storage, LANGUAGES), { growthTab: "cls" });
  assert.throws(() => setGrowthTab(prefs, "other"), /unknown growth tab/);
  assert.equal(prefs.growthTab, "cls");
});
