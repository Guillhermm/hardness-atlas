import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES } from "../js/i18n.js";
import { STORAGE_KEY, loadPreferences, savePreferences } from "../js/preferences.js";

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
