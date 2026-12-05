import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { trapTarget } from "../js/modal.js";
import { THEME_COLORS, applyTheme, radioTarget, themeColorPlan, watchSystemTheme } from "../js/settings.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The smallest document applyTheme touches: a root with attributes and two metas.
const fakeDoc = () => {
  const el = () => {
    const attrs = new Map();
    return { attrs, setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  };
  const root = el();
  const metas = [el(), el()];
  return { root, metas, documentElement: root, querySelectorAll: () => metas };
};

test("radiogroup keys wrap around and jump to the ends", () => {
  assert.equal(radioTarget("ArrowDown", 0, 3), 1);
  assert.equal(radioTarget("ArrowRight", 2, 3), 0);
  assert.equal(radioTarget("ArrowUp", 0, 3), 2);
  assert.equal(radioTarget("ArrowLeft", 1, 3), 0);
  assert.equal(radioTarget("Home", 2, 3), 0);
  assert.equal(radioTarget("End", 0, 3), 2);
  assert.equal(radioTarget("a", 0, 3), null);
  assert.equal(radioTarget("ArrowDown", 0, 0), null);
});

test("Tab wraps inside the dialog and leaves the middle to the browser", () => {
  assert.equal(trapTarget(4, 3, false), 0);
  assert.equal(trapTarget(4, 0, true), 3);
  assert.equal(trapTarget(4, 1, false), null);
  assert.equal(trapTarget(4, 2, true), null);
  assert.equal(trapTarget(4, -1, false), 0);
  assert.equal(trapTarget(4, -1, true), 3);
  assert.equal(trapTarget(0, -1, false), null);
});

test("system theme sets no data-theme and points both metas at the scheme the OS reports", () => {
  const doc = fakeDoc();
  applyTheme(doc, "dark", false);
  applyTheme(doc, undefined, true);
  assert.equal(doc.root.attrs.has("data-theme"), false);
  assert.deepEqual(doc.metas.map((m) => m.attrs.get("content")), [THEME_COLORS.dark, THEME_COLORS.dark]);
  applyTheme(doc, undefined, false);
  assert.deepEqual(doc.metas.map((m) => m.attrs.get("content")), [THEME_COLORS.light, THEME_COLORS.light]);
  assert.deepEqual(doc.metas.map((m) => m.attrs.get("media")), ["all", "all"]);
});

test("an OS flip re-applies the theme on System and is ignored under an override", () => {
  let listener = null;
  const query = { addEventListener: (type, fn) => { if (type === "change") listener = fn; } };
  let theme = "system";
  const applied = [];
  watchSystemTheme(query, () => theme, (dark) => applied.push(dark));
  listener({ matches: true });
  listener({ matches: false });
  theme = "light";
  listener({ matches: true });
  assert.deepEqual(applied, [true, false]);
  assert.doesNotThrow(() => watchSystemTheme(undefined, () => theme, () => {}));
});

test("an override sets data-theme and both metas to its color", () => {
  const doc = fakeDoc();
  applyTheme(doc, "dark");
  assert.equal(doc.root.attrs.get("data-theme"), "dark");
  assert.deepEqual(themeColorPlan("dark"), [{ content: THEME_COLORS.dark, media: "all" }, { content: THEME_COLORS.dark, media: "all" }]);
  applyTheme(doc, "light");
  assert.deepEqual(doc.metas.map((m) => m.attrs.get("content")), [THEME_COLORS.light, THEME_COLORS.light]);
  applyTheme(doc, "garbage");
  assert.equal(doc.root.attrs.has("data-theme"), false);
});

test("theme-color values match --paper and the metas in index.html", () => {
  const css = read("css/atlas.css");
  const html = read("index.html");
  assert.match(css, new RegExp(`:root \\{\\s*--paper: ${THEME_COLORS.light}`));
  assert.match(css, new RegExp(`:root\\[data-theme="dark"\\] \\{\\s*--paper: ${THEME_COLORS.dark}`));
  assert.ok(html.includes(`content="${THEME_COLORS.light}" media="(prefers-color-scheme: light)"`));
  assert.ok(html.includes(`content="${THEME_COLORS.dark}" media="(prefers-color-scheme: dark)"`));
});

test("the gear is a dialog trigger and the stacked language buttons are gone", () => {
  const html = read("index.html");
  assert.match(html, /id="settings"[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"/);
  assert.match(html, /id="settings"[^>]*aria-label=/);
  assert.doesNotMatch(html, /id="languages"/);
  assert.doesNotMatch(html.replace(/<link rel="modulepreload"[^>]*>/g, ""), /twins/);
});

test("main applies the theme before anything else runs", () => {
  const main = read("js/main.js");
  const body = main.slice(main.lastIndexOf("\nimport"));
  const statements = body.split("\n").filter((line) => line && !line.startsWith("import") && !line.startsWith("//") && !line.startsWith("const RENDERERS") && !/^( |\};)/.test(line) && !/^const (\$|storage|prefs) /.test(line));
  assert.match(statements[0], /^applyTheme\(document, prefs\.theme\)/);
});

test("settings opens through the shared modal, which owns the dialog semantics", () => {
  assert.match(read("js/settings.js"), /createModal\(\{\s*trigger: gear/);
  const src = read("js/modal.js");
  assert.match(src, /role: "dialog"/);
  assert.match(src, /"aria-modal": "true"/);
  assert.match(src, /trigger\.focus\(\)/);
  assert.match(src, /"Escape"/);
});
