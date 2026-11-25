import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import { h, svg } from "../js/dom.js";
import { VIEWS } from "../js/router.js";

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
  assert.match(html, /<title>Hardness Atlas · P vs NP<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]*P vs NP/);
  assert.match(html, /Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval/);
});

test("index.html has no inline style, inline script or absolute URL", () => {
  assert.doesNotMatch(html, /\sstyle=|<style|<script(?![^>]*\ssrc=)/);
  assert.doesNotMatch(html, /(?:href|src)="(?:https?:)?\/\//);
  assert.doesNotMatch(html, /(?:href|src)="\//);
});

test("one nav link and one section per view", () => {
  for (const name of VIEWS) {
    assert.match(html, new RegExp(`href="#${name}" data-nav="${name}"`));
    assert.match(html, new RegExp(`<section id="view-${name}"`));
  }
  assert.equal([...html.matchAll(/<section /g)].length, VIEWS.length);
});

test("the stylesheet loads only local fonts and each exists", () => {
  assert.doesNotMatch(css, /https?:|@import|style=/);
  const files = [...css.matchAll(/url\("\.\.\/(fonts\/[^"]+)"\)/g)].map(([, f]) => f);
  assert.equal(files.length, 6);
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
