import { test } from "node:test";
import assert from "node:assert/strict";
import { createLanguageSwitch } from "../js/i18n.js";

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

const setup = (start = "en") => {
  let lang = start;
  const pending = {};
  const applied = [];
  const switchTo = createLanguageSwitch({
    load: (code) => (pending[code] = deferred()).promise,
    current: () => lang,
    apply: (code) => { lang = code; applied.push(code); },
  });
  return { switchTo, pending, applied, lang: () => lang };
};

test("the last language clicked wins even when an earlier load finishes later", async () => {
  const s = setup();
  const pt = s.switchTo("pt");
  const es = s.switchTo("es");
  s.pending.es.resolve();
  await es;
  s.pending.pt.resolve();
  await pt;
  assert.equal(s.lang(), "es");
  assert.deepEqual(s.applied, ["es"]);
});

test("going back to the current language cancels a pending switch", async () => {
  const s = setup();
  const pt = s.switchTo("pt");
  await s.switchTo("en");
  s.pending.pt.resolve();
  await pt;
  assert.equal(s.lang(), "en");
  assert.deepEqual(s.applied, []);
});

test("a failed load leaves the language unchanged", async (t) => {
  t.mock.method(console, "error", () => {});
  const s = setup();
  const pt = s.switchTo("pt");
  s.pending.pt.reject(new Error("offline"));
  await pt;
  assert.equal(s.lang(), "en");
});

test("unknown codes are ignored", async () => {
  const s = setup();
  await s.switchTo("fr");
  assert.equal(s.lang(), "en");
  assert.equal(Object.keys(s.pending).length, 0);
});
