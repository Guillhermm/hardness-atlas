import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { LANGUAGES, ensureLocale, languageName, translate } from "../js/i18n.js";
import { START_VIEW } from "../js/router.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const html = read("index.html");
const preloaded = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);

// Static imports only: dynamic import() is how views and locales are deferred.
const staticImports = (file) => {
  const src = readFileSync(file, "utf8");
  return [...src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*["'](\.[^"']+)["']|^\s*import\s*["'](\.[^"']+)["']/gm)].map((m) => resolve(dirname(file), m[1] ?? m[2]));
};
const closure = (entries) => {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    staticImports(file).forEach(visit);
  };
  entries.forEach(visit);
  return seen;
};
const startViewFile = () => {
  const entry = read("js/main.js").match(new RegExp(`${START_VIEW}: \\(\\) => import\\("\\./([^"]+)"\\)`));
  assert.ok(entry, "main.js lazy-loads the start view");
  return resolve(ROOT, "js", entry[1]);
};
const isDefaultLocale = (href) => /^locales\/en\/(ui|content)\.js$/.test(href);

test("every modulepreload path exists", () => {
  assert.ok(preloaded.length > 10);
  for (const href of preloaded) assert.ok(existsSync(resolve(ROOT, href)), href);
  assert.equal(new Set(preloaded).size, preloaded.length, "no duplicates");
});

test("modulepreload lists exactly what main.js and the start view import at startup", () => {
  const main = resolve(ROOT, "js/main.js");
  const needed = [...closure([main, startViewFile()])].filter((f) => f !== main).map((f) => relative(ROOT, f)).sort();
  const listed = preloaded.filter((href) => !isDefaultLocale(href)).sort();
  assert.deepEqual(listed, needed);
});

test("only the default language catalogs are preloaded, and the other views are not imported statically", () => {
  assert.deepEqual(preloaded.filter((href) => href.startsWith("locales/")).sort(), ["locales/en/content.js", "locales/en/ui.js"]);
  const startup = [...closure([resolve(ROOT, "js/main.js")])].map((f) => relative(ROOT, f));
  for (const view of ["growth", "check", "history", "impact"]) assert.ok(!startup.includes(`js/views/${view}.js`), view);
  assert.ok(!startup.some((f) => f.startsWith("locales/")));
});

test("the preload links keep the CSP as it is (same-origin only)", () => {
  assert.match(html, /script-src 'self';/);
  assert.ok(preloaded.every((href) => !/^[a-z]+:|^\/\//i.test(href)));
});

test("language names are available before any catalog loads and match the catalogs", async () => {
  assert.deepEqual(LANGUAGES.map(languageName), ["English", "Português", "Español"]);
  for (const code of LANGUAGES) assert.equal((await import(`../locales/${code}/ui.js`)).default.meta.name, languageName(code));
});

test("ensureLocale loads a language once and a repeat call reuses the load", async () => {
  const first = ensureLocale("pt");
  assert.equal(ensureLocale("pt"), first);
  await first;
  assert.equal(translate("pt", "ui.nav.map"), "Mapa");
  await assert.rejects(ensureLocale("xx"), /Unknown language/);
});

test("boot loads only the active language", () => {
  const main = read("js/main.js");
  assert.doesNotMatch(main, /LANGUAGES\.map\(\(code\) => loadLocale/);
  assert.match(main, /ensureLocale\(lang\)/);
  assert.match(main, /await ensureLocale\(code\)/);
});
