import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

import { h, svg } from "../js/dom.js";
import { VIEWS, hrefFor } from "../js/router.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const css = read("css/atlas.css");

test("the dom helpers refuse style attributes and string handlers before touching the document", () => {
  assert.throws(() => h("div", { style: "color:red" }), /CSP/);
  assert.throws(() => svg("g", { style: "--sw:1" }), /CSP/);
  assert.throws(() => h("button", { onclick: "alert(1)" }), /CSP/);
  assert.throws(() => svg("a", { onClick: "x()" }), /CSP/);
  assert.throws(() => h("a", { href: () => {} }), /cannot take a function/);
});

test("index.html has the title, a P vs NP description and a self-only CSP", () => {
  assert.match(html, /<title>The map of hardness \| Hardness Atlas · P vs NP<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]*P vs NP/);
  assert.match(html, /Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval/);
});

test("index.html has no inline style, inline script or absolute URL", () => {
  // JSON-LD is data, not script: browsers never run it and the CSP does not apply to it.
  assert.doesNotMatch(html, /\sstyle=|<style|<script(?![^>]*\ssrc=)(?! type="application\/ld\+json">)/);
  // The footer credit (GitHub, LinkedIn, personal website) is the only place the page points off-site, and each such link opens a new tab without opener or referrer.
  const external = [...html.matchAll(/<a [^>]*href="(?:https?:)?\/\/[^>]*>/g)].map(([tag]) => tag);
  assert.equal(external.length, 3);
  assert.deepEqual(external.map((tag) => tag.match(/href="([^"]+)"/)[1]), [
    "https://github.com/Guillhermm/hardness-atlas",
    "https://www.linkedin.com/in/guilherme-zeni/",
    "https://guilherme.zenus.systems/",
  ]);
  for (const tag of external) assert.match(tag, /href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer"/);
  // The head's canonical and social tags must be absolute, since crawlers read them outside the page.
  const body = html.slice(html.indexOf("<body>"));
  assert.doesNotMatch(body.replace(/<a [^>]*href="https:\/\/[^>]*>/g, ""), /(?:href|src)="(?:https?:)?\/\//);
  assert.doesNotMatch(html, /(?:href|src)="\//);
});

test("one nav link and one section per view", () => {
  for (const name of VIEWS) {
    assert.match(html, new RegExp(`href="${hrefFor(name)}" data-nav="${name}"`));
    assert.match(html, new RegExp(`<section id="view-${name}"`));
  }
  assert.equal([...html.matchAll(/<section /g)].length, VIEWS.length);
});

test("the stylesheet loads only local fonts and each exists", () => {
  assert.doesNotMatch(css, /https?:|@import|style=/);
  const files = [...css.matchAll(/url\("\.\.\/(fonts\/[^"]+)"\)/g)].map(([, f]) => f);
  assert.equal(files.length, 2);
  for (const f of files) assert.ok(readdirSync(new URL("../fonts", import.meta.url)).includes(f.slice(6)), f);
});

test("no source file writes a style attribute or innerHTML", () => {
  const scan = (dir) =>
    readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? scan(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
    );
  for (const file of scan("js").filter((f) => f !== "js/dom.js")) {
    assert.doesNotMatch(read(file), /setAttribute\(\s*["']style|innerHTML|outerHTML|insertAdjacentHTML/, file);
  }
});

test("css sizes are rem, except hairlines and SVG text drawn in user units", () => {
  const svgRules = /^\.(rlabel|itext|ilabel|moved-dot|elabel)\b/;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [value] of body.matchAll(/\b\d+(?:\.\d+)?px/g)) {
      const allowed = ["0px", "1px", "2px"].includes(value) || svgRules.test(selector.trim());
      assert.ok(allowed, `${selector.trim()}: ${value}`);
    }
  }
});

test("the theme boot script is a classic script in <head>, ahead of the stylesheet", () => {
  const head = html.slice(0, html.indexOf("</head>"));
  const boot = head.indexOf('<script src="js/theme-boot.js"></script>');
  assert.ok(boot > 0, "a classic script tag, no type=module, no defer or async");
  assert.ok(boot < head.indexOf('<link rel="stylesheet"'));
});

test("the theme boot script applies a stored override and ignores anything else", () => {
  const code = read("js/theme-boot.js");
  const run = (stored) => {
    const attrs = {};
    const localStorage = { getItem: (key) => (key === "hardness-atlas" ? stored : null) };
    const document = { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } };
    vm.runInNewContext(code, { localStorage, document, JSON });
    return attrs["data-theme"];
  };
  assert.equal(run('{"theme":"dark","language":"pt"}'), "dark");
  assert.equal(run('{"theme":"light"}'), "light");
  assert.equal(run('{"theme":"system"}'), undefined);
  assert.equal(run('{"theme":"<b>"}'), undefined);
  assert.equal(run("not json"), undefined);
  assert.equal(run("null"), undefined);
  assert.equal(run(null), undefined);
  const throwing = { getItem: () => { throw new Error("denied"); } };
  assert.doesNotThrow(() => vm.runInNewContext(code, { localStorage: throwing, document: {}, JSON }));
});

test("the footer stacks the logo above its text on a phone and keeps the row on desktop", () => {
  assert.match(css, /\.foot-in \{[^}]*grid-template-columns: auto minmax\(0, 1fr\) auto/);
  const phone = css.match(/@media \(max-width: 44rem\) \{\s*\.foot-in \{([^}]*)\}([\s\S]*?)\n\}/);
  assert.ok(phone, "a phone block that starts with .foot-in");
  assert.match(phone[1], /grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(phone[2], /grid-column/);
  const order = [...html.slice(html.indexOf('<footer class="site-foot">')).matchAll(/class="(brand|foot-text|foot-side)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ["brand", "foot-text", "foot-side"]);
});

test("the credit has the three links, each with a label in every language", async () => {
  const credit = html.slice(html.indexOf('<p class="foot-credit">'));
  assert.deepEqual([...credit.matchAll(/<use href="#(i-[a-z]+)"/g)].map((m) => m[1]), ["i-github", "i-linkedin", "i-profile"]);
  assert.match(html, /<symbol id="i-profile"/);
  assert.match(credit, /data-i18n-aria="ui\.footer\.website" aria-label="Personal website \(opens in a new tab\)"/);
  const { loadLocale, translateOr, LANGUAGES } = await import("../js/i18n.js");
  for (const lang of LANGUAGES) {
    await loadLocale(lang);
    assert.notEqual(translateOr(lang, "ui.footer.website", "?"), "?", lang);
  }
});

test("the phone header swaps the nav for the hamburger, and desktop hides the hamburger", () => {
  assert.match(html, /id="gear"|id="settings"[\s\S]*id="menu"[^>]*aria-expanded="false"/);
  assert.match(css, /\n\.menu-btn \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 44rem\) \{[^@]*\.nav \{ display: none; \}/);
});
