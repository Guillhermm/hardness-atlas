import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { parseHash } from "../js/router.js";
import { DOMAINS, DRAFT_SOURCES, MATRIX, STATES, WORLDS, claimId, stateArt } from "../data/impact.js";
import { resolveSources } from "../js/panel.js";

for (const code of LANGUAGES) await loadLocale(code);

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const en = (key, params) => translate("en", key, params);

test("both Impact directions are routes, and each has a section and a renderer", () => {
  for (const name of ["impact-a", "impact-b"]) {
    assert.deepEqual(parseHash(`#${name}`), { view: name, known: true });
    assert.match(read("index.html"), new RegExp(`<section id="view-${name}"`));
    assert.match(read("js/main.js"), new RegExp(`"${name}": impact`));
    assert.doesNotThrow(() => en(`ui.views.${name}.title`));
    assert.doesNotThrow(() => en(`ui.views.${name}.intro`));
  }
});

test("the nav carries one Impact item that opens direction A", () => {
  const html = read("index.html");
  assert.match(html, /href="#impact-a" data-nav="impact-a"><i aria-hidden="true">05<\/i>/);
  assert.doesNotMatch(html, /data-nav="impact-b"/);
  assert.equal(en("ui.nav.impact"), "Impact");
});

test("every world fixes a valid state for every domain, and the worlds step from easy to secret", () => {
  assert.deepEqual(Object.keys(MATRIX), [...WORLDS]);
  for (const world of WORLDS) {
    assert.deepEqual(Object.keys(MATRIX[world]), [...DOMAINS], world);
    for (const d of DOMAINS) assert.ok(STATES[d].includes(MATRIX[world][d]), `${world}.${d}`);
  }
  assert.ok(DOMAINS.every((d) => stateArt(d, MATRIX.algorithmica[d]) === "easy"));
  assert.ok(DOMAINS.every((d) => stateArt(d, MATRIX.cryptomania[d]) === "hard"));
  assert.equal(stateArt("crypto", "secret"), "hard");
  assert.throws(() => stateArt("crypto", "nope"), /unknown state/);
});

test("every string the two views ask for exists in English", () => {
  for (const world of WORLDS) for (const k of ["name", "tag", "blurb"]) assert.ok(en(`impact.worlds.${world}.${k}`), `${world}.${k}`);
  for (const d of DOMAINS) {
    for (const k of ["name", "today", "ifEq", "ifNeq"]) assert.ok(en(`impact.domains.${d}.${k}`), `${d}.${k}`);
    for (const state of STATES[d]) for (const k of ["chip", "text"]) assert.ok(en(`impact.states.${d}.${state}.${k}`), `${d}.${state}.${k}`);
  }
  for (const key of ["intro.title", "intro.text", "neq.title", "neq.text", "neq.caveat", "live"]) assert.ok(en(`impact.${key}`), key);
  const src = ["impact-a", "impact-b", "impact-shared"].map((n) => read(`js/views/${n}.js`)).join("\n");
  const literal = [...src.matchAll(/\bt\("([\w.]+)"/g)].map(([, k]) => k);
  assert.ok(literal.length > 15);
  for (const key of literal) assert.doesNotThrow(() => translate("en", key, { n: 1, total: 4, name: "x" }), key);
});

test("Impact copy is English only for now: pt and es fall back to it", () => {
  assert.equal(translate("pt", "impact.worlds.algorithmica.name"), "Algorithmica");
  assert.equal(translate("es", "ui.impact.draft"), "Draft");
});

test("the placeholder sources resolve, and claim ids follow one pattern", () => {
  assert.ok(resolveSources(DRAFT_SOURCES).length === DRAFT_SOURCES.length);
  for (const id of [claimId("crypto", "eq"), claimId("world", "heuristica"), claimId("learning", "minicrypt")]) assert.match(id, /^impact(-[a-z]+)+$/);
});

test("the views mark every sentence of draft copy, carry the sources line and the draft notice", () => {
  const a = read("js/views/impact-a.js");
  const b = read("js/views/impact-b.js");
  const shared = read("js/views/impact-shared.js");
  assert.match(shared, /"data-claim": id/);
  assert.match(shared, /sourceLine\(ctx, DRAFT_SOURCES\)/);
  assert.match(shared, /data-sources": "draft"/);
  for (const src of [a, b]) {
    assert.match(src, /draftNotice\(ctx\)/);
    assert.match(src, /impactSources\(ctx\)/);
    assert.match(src, /claim\(/);
  }
});

test("the views honor reduced motion and stay inside the CSP rules", () => {
  assert.match(read("js/views/impact-shared.js"), /prefers-reduced-motion: reduce/);
  assert.match(read("js/views/impact-a.js"), /reducedMotion\(\)/);
  assert.match(read("css/impact.css"), /prefers-reduced-motion: reduce/);
  for (const n of ["impact-a", "impact-b", "impact-shared"]) {
    const src = read(`js/views/${n}.js`);
    assert.doesNotMatch(src, /\bstyle:/, n);
    assert.doesNotMatch(src, /innerHTML/, n);
    assert.doesNotMatch(src, /'[^'\n]*'/, n);
    assert.doesNotMatch(src, /\bfunction\b/, n);
  }
});

test("the Impact stylesheet uses rem except for hairlines and drawing units", () => {
  const css = read("css/impact.css");
  const offenders = [...css.matchAll(/(\d+(?:\.\d+)?)px/g)].map(([m, n]) => ({ m, n })).filter(({ n }) => !["1", "2"].includes(n));
  const allowed = ["10px", "12px", "34px", "14px", "141px", "76px", "60px", "40px"];
  for (const { m } of offenders) assert.ok(allowed.includes(m), `px outside a hairline or drawing unit: ${m}`);
});

test("direction B keeps the Impact nav item marked", async () => {
  const { NAV_OF } = await import("../js/router.js");
  assert.equal(NAV_OF["impact-b"], "impact-a");
});
