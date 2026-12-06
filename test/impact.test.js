import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { parseLocation } from "../js/router.js";
import sources from "../data/sources.js";
import {
  CATCH, CLAIMS, CLOSING, DOMAINS, MATRIX, NEQ, POLLS, POLL_NOTE, SCENES, STATES, TODAY, WORLDS,
  pagePairs, scenePairs, sourcesOf, worldRow, worldSpot, GATES,
} from "../data/impact.js";
import { resolveSources } from "../js/panel.js";
import { El, byClass, installDom } from "./fake-dom.js";

for (const code of LANGUAGES) await loadLocale(code);

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const tr = (code) => (key, params) => translate(code, key, params);
const en = tr("en");

const allPairs = [
  ...TODAY, ...CATCH.main, ...CATCH.more, ...NEQ.main, ...NEQ.more, ...CLOSING, ...POLL_NOTE,
  ...DOMAINS.flatMap(scenePairs),
];
const slots = [...new Set(allPairs.map(([slot]) => slot))];

// Rows the research table marks "do not claim": none may be cited or worded.
const DO_NOT_CLAIM = ["impact-drugs", "impact-pow", "impact-mining", "impact-alphafold", "impact-signatures"];
const FORBIDDEN_TOPICS = /bitcoin|nakamoto|cryptocurrenc|criptomoeda|criptomoneda|proof.of.work|prova de trabalho|prueba de trabajo|alphafold|\bdrug|f[aá]rmaco|medicament|crew pairing|chip placement|\bVLSI\b|chip layout|useless|in[uú]til/i;

test("Impact is one route with a section, a renderer and a nav item; the two draft routes are gone", () => {
  assert.deepEqual(parseLocation({ pathname: "/impact" }, "/"), { view: "impact", known: true, path: "/impact" });
  for (const old of ["/impact-a", "/impact-b"]) assert.equal(parseLocation({ pathname: old }, "/").known, false, old);
  const html = read("index.html");
  assert.match(html, /<section id="view-impact"/);
  assert.match(html, /href="impact" data-nav="impact"><i aria-hidden="true">05<\/i>/);
  assert.doesNotMatch(html, /impact-[ab]/);
  assert.match(read("js/main.js"), /impact: \(\) => import\("\.\/views\/impact\.js"\)/);
  assert.doesNotMatch(read("js/main.js"), /impact-[ab]|NAV_OF/);
  for (const code of LANGUAGES) {
    assert.ok(translate(code, "ui.nav.impact"));
    assert.ok(translate(code, "ui.views.impact.title"));
    assert.ok(translate(code, "ui.views.impact.intro"));
  }
});

test("every world fixes a valid state for every domain, and the worlds step from easy to secret", () => {
  assert.deepEqual(Object.keys(MATRIX), [...WORLDS]);
  for (const world of WORLDS) {
    assert.deepEqual(Object.keys(MATRIX[world]), [...DOMAINS], world);
    for (const d of DOMAINS) assert.ok(STATES[d].includes(MATRIX[world][d]), `${world}.${d}`);
  }
  for (const world of WORLDS) {
    const index = (d) => STATES[d].indexOf(MATRIX[world][d]);
    assert.ok(index("routes") === index("proofs") && index("proofs") === index("learning"), `${world}: finding moves as one axis`);
  }
});

test("on the plane the worlds make one path, one step per hardness assumption, and the secret-without-hardness corner stays empty", () => {
  const spots = WORLDS.map(worldSpot);
  assert.deepEqual(spots, [{ find: 0, hide: 0 }, { find: 1, hide: 0 }, { find: 2, hide: 0 }, { find: 2, hide: 1 }, { find: 2, hide: 2 }]);
  for (let i = 1; i < spots.length; i++) {
    assert.equal(Math.abs(spots[i].find - spots[i - 1].find) + Math.abs(spots[i].hide - spots[i - 1].hide), 1, WORLDS[i]);
  }
  assert.equal(GATES.length, WORLDS.length - 1);
  assert.ok(spots.every((s) => s.hide === 0 || s.find === 2), "a secret only where finding is hard");
});

test("every claim row resolves to real sources, and none is a do-not-claim row", () => {
  for (const [row, ids] of Object.entries(CLAIMS)) {
    assert.match(row, /^(about-stakes|impact(-[a-z0-9]+)+)$/, row);
    assert.ok(ids.length > 0, row);
    assert.equal(resolveSources(ids).length, new Set(ids).size, row);
  }
  for (const row of DO_NOT_CLAIM) assert.ok(!(row in CLAIMS), row);
  for (const [, row] of allPairs) assert.ok(row in CLAIMS, `${row} is not a known claim row`);
  for (const w of WORLDS) assert.ok(worldRow(w) in CLAIMS, w);
  for (const p of POLLS) assert.ok(p.row in CLAIMS, p.row);
  const unused = ["nakamoto2008", "jumper2021", "fortnow2013"];
  for (const id of unused) assert.ok(!(id in sources), `${id} backs only a do-not-claim row`);
  assert.deepEqual(sourcesOf([["x", "impact-num-clay"], ["y", "impact-num-clay"]]), ["clay2000"]);
});

test("every source the rows cite is used by at least one row, and the Clay source has a short label", () => {
  const cited = new Set(Object.values(CLAIMS).flat());
  for (const id of ["impagliazzo1995", "cook2000", "hartmanis1989", "fortnow2009", "aaronson2016", "aaronson2006", "gasarch2002", "gasarch2012", "gasarch2019", "lipton2010", "knuth2014", "pitt1988", "berger1998", "lathrop1994", "holland2017", "thompson2025"]) {
    assert.ok(id in sources, id);
    assert.ok(cited.has(id), `${id} is in sources.js but no claim row cites it`);
  }
  assert.equal(resolveSources(["clay2000"])[0].label, "Clay Institute 2000");
  assert.equal(resolveSources(["claymath2026"])[0].label, "Clay Institute 2026");
});

test("every slot has copy in every language, and no copy is left unused", () => {
  for (const code of LANGUAGES) {
    const t = tr(code);
    for (const slot of slots) assert.ok(t(`impact.text.${slot}`).length > 20, `${code}.${slot}`);
    for (const world of WORLDS) for (const k of ["name", "blurb", "more"]) assert.ok(t(`impact.worlds.${world}.${k}`), `${code}.${world}.${k}`);
    for (const d of DOMAINS) {
      assert.ok(t(`impact.domains.${d}.name`), `${code}.${d}`);
      for (const state of STATES[d]) for (const k of ["chip", "text"]) assert.ok(t(`impact.states.${d}.${state}.${k}`), `${code}.${d}.${state}.${k}`);
    }
    for (const key of ["today", "catch", "neq"]) assert.ok(t(`impact.${key}.title`), `${code}.${key}`);
  }
  const copy = read("locales/en/content.js");
  const written = [...copy.slice(copy.indexOf("  impact: {"), copy.indexOf("    worlds: {")).matchAll(/^ {6}(\w+): "/gm)].map(([, k]) => k);
  assert.deepEqual([...written].sort(), [...slots].sort());
});

test("the copy never touches a do-not-claim topic, in any language", () => {
  for (const code of LANGUAGES) {
    const t = tr(code);
    const text = [
      ...slots.map((s) => t(`impact.text.${s}`)),
      ...WORLDS.flatMap((w) => [t(`impact.worlds.${w}.blurb`), t(`impact.worlds.${w}.more`)]),
      ...DOMAINS.flatMap((d) => STATES[d].flatMap((s) => [t(`impact.states.${d}.${s}.chip`), t(`impact.states.${d}.${s}.text`)])),
    ].join("\n");
    assert.doesNotMatch(text, FORBIDDEN_TOPICS, code);
  }
});

test("quotes are verbatim and the corrected claims are in the English copy", () => {
  const t = en;
  assert.ok(t("impact.worlds.heuristica.blurb").includes("“for all practical purposes this world is indistinguishable from Algorithmica”"));
  assert.ok(t("impact.worlds.algorithmica.more").includes("“P = NP or some moral equivalent, e.g., NP ⊆ BPP”"));
  assert.ok(!t("impact.worlds.algorithmica.more").includes("Occam's razor”"));
  assert.ok(t("impact.text.catchPractical").includes("“Technically we could have P = NP but not have practical algorithms for most NP-complete problems.”"));
  assert.match(t("impact.worlds.algorithmica.blurb"), /every code that relies on a hard problem can be broken/);
  assert.match(t("impact.states.crypto.broken.text"), /one-time pad/);
  assert.match(t("impact.text.learningPitt"), /rule of that same kind/);
  assert.match(t("impact.text.neqConfirms"), /far faster than exponential/);
  assert.match(t("impact.text.routesUpsMore"), /expects to save/);
  assert.match(t("impact.text.pollCaveat"), /did not really allow other answers/);
  assert.match(t("timelineEnd.text"), /not been independently verified/);
});

test("the caveats the research table asks for are in the English copy", () => {
  const t = en;
  const all = (...slotNames) => slotNames.map((s) => t(`impact.text.${s}`)).join(" ");
  // Both halves of the Heuristica quote, or neither.
  const heuristica = t("impact.worlds.heuristica.blurb");
  assert.match(heuristica, /indistinguishable from Algorithmica/);
  assert.match(heuristica, /Or is it\?/);
  // The P != NP side: heuristics keep working, and no one-way functions follow.
  assert.match(all("neqPractice", "routesNeq"), /rules of thumb/i);
  assert.match(all("neqCrypto"), /still not give one-way functions/);
  assert.match(all("cryptoNeqMore"), /does not give one-way functions or secure public-key cryptography/);
  // Galactic: Lipton suggested, Regan named. Knuth doubts it helps, and nobody says useless.
  assert.match(t("impact.text.catchGalactic"), /Lipton suggested.*Regan named/);
  assert.match(t("impact.text.catchKnuth"), /nonconstructive/);
  assert.match(t("impact.text.catchNonconstructive"), /nonconstructive/);
  // Mozart is Aaronson's own quoted opinion, dated and hedged.
  assert.match(t("impact.text.catchCreativity"), /In 2006 Aaronson argued.*“Everyone who could appreciate a symphony would be Mozart.*By 2016 he hedged/);
  // UPS is what heuristics already deliver; HTTPS is Chrome page loads; the crypto break carries its practical condition.
  assert.match(t("impact.text.routesUpsMore"), /not what P = NP would add/);
  assert.match(t("impact.text.cryptoHttps"), /Chrome page loads/);
  assert.match(t("impact.text.cryptoBreak"), /worked in practice/);
  // The "most theorists" claim is the polled one, never "scientists".
  assert.match(t("impact.text.introGap"), /theorists polled/);
  assert.doesNotMatch(allCopyEn(), /scientists (believe|agree|think)/i);
  assert.match(t("impact.text.worldsUnknown"), /not known/);
  assert.doesNotMatch(allCopyEn(), /we live in Cryptomania/i);
});

const allCopyEn = () => slots.map((s) => en(`impact.text.${s}`)).join("\n");

test("the poll counts are the printed ones and add up", () => {
  assert.deepEqual(POLLS.map((p) => [p.year, p.total, p.neq, p.eq]), [[2002, 100, 61, 9], [2012, 152, 126, 12], [2019, 124, 109, 15]]);
  for (const p of POLLS) assert.ok(p.neq + p.eq <= p.total, p.year);
  assert.equal(en("ui.impact.pollRow", { neq: 61, total: 100, eq: 9 }), "61 of 100 said P ≠ NP, 9 said P = NP");
  assert.match(en("impact.text.pollCaveat"), /self-selected/);
});

test("every literal key the Impact views ask for exists in every language", () => {
  const src = ["impact", "impact-worlds", "impact-shared"].map((n) => read(`js/views/${n}.js`)).join("\n");
  const literal = [...src.matchAll(/\bt\("([\w.]+)"/g)].map(([, k]) => k);
  assert.ok(literal.length > 20);
  for (const code of LANGUAGES) {
    for (const key of literal) assert.doesNotThrow(() => translate(code, key, { n: 1, total: 4, name: "x", neq: 1, eq: 1 }), `${code}: ${key}`);
  }
});

test("the views carry claim ids and per-scene sources, no draft notice, and stay inside the CSP rules", () => {
  const view = read("js/views/impact.js");
  const shared = read("js/views/impact-shared.js");
  assert.match(shared, /"data-claim": row/);
  assert.match(view, /pageReferences\(ctx, cites\)/);
  for (const n of ["impact", "impact-worlds", "impact-shared"]) {
    const src = read(`js/views/${n}.js`);
    assert.doesNotMatch(src, /draft/i, n);
    assert.doesNotMatch(src, /\bstyle:/, n);
    assert.doesNotMatch(src, /innerHTML/, n);
    assert.doesNotMatch(src, /'[^'\n]*'/, n);
    assert.doesNotMatch(src, /\bfunction\b/, n);
  }
  assert.match(shared, /prefers-reduced-motion: reduce/);
  assert.match(view, /reducedMotion\(\)/);
  assert.match(read("css/impact.css"), /prefers-reduced-motion: reduce/);
  for (const code of LANGUAGES) assert.throws(() => translate(code, "ui.impact.draft"), /Missing/);
});

test("the Impact stylesheet uses rem except for hairlines and drawing units", () => {
  const css = read("css/impact.css");
  const offenders = [...css.matchAll(/(\d+(?:\.\d+)?)px/g)].map(([m, n]) => ({ m, n })).filter(({ n }) => !["1", "2"].includes(n));
  const allowed = ["10px", "14px", "141px", "76px", "60px", "40px"];
  for (const { m } of offenders) assert.ok(allowed.includes(m), `px outside a hairline or drawing unit: ${m}`);
});

const mount = async (code) => {
  installDom();
  globalThis.document.querySelector = () => null;
  globalThis.innerWidth = 1200;
  El.prototype.scrollIntoView = function scroll() { globalThis.scrolled = this; };
  const { render } = await import("../js/views/impact.js");
  const root = new El("section");
  render(root, { lang: code, t: tr(code), prefs: {}, savePrefs() {} });
  return root;
};

test("the view renders in every language with one References list for the page, and only known claim ids", async () => {
  for (const code of LANGUAGES) {
    const root = await mount(code);
    const claims = root.find((el) => "data-claim" in el.attrs).map((el) => el.attrs["data-claim"]);
    assert.ok(claims.length > 40, code);
    for (const id of claims) assert.ok(id in CLAIMS, `${code}: ${id}`);
    const cards = root.find((el) => el.tag === "article" && (el.attrs.class ?? "") === "imp-card");
    assert.equal(cards.length, 7, code);
    for (const card of cards) assert.equal(byClass(card, "sources").length, 0, code);
    assert.equal(byClass(root, "sources").length, 1, code);
    assert.ok(root.find((el) => el.attrs.class === "sources page-refs").length === 1, code);
    assert.ok(byClass(root, "imp-close").length === 1, code);
    assert.ok(root.find((el) => (el.attrs.class ?? "") === "imp-poll").length === POLLS.length, code);
  }
});

test("the page's References list every source its claims rest on, once each, numbered 1 to n", async () => {
  const root = await mount("en");
  const list = byClass(root, "sources")[0];
  const expected = resolveSources(sourcesOf(pagePairs())).map((s) => s.label);
  const items = byClass(list, "src-item");
  assert.equal(items.length, expected.length);
  for (const label of expected) assert.ok(list.textContent.includes(label), label);
  assert.deepEqual(items.map((li) => byClass(li, "src-n")[0].textContent), items.map((_, i) => String(i + 1)));
  const plate = root.children[0];
  assert.ok(plate.children.at(-2) === list, "the list sits right before the plate foot");
});

test("the arrows step the scenes, the last one leads to the worlds, and the first has no previous", async () => {
  const root = await mount("en");
  const [prev, next] = byClass(root, "imp-arrow");
  assert.equal(prev.disabled, true);
  next.click();
  assert.equal(globalThis.scrolled.attrs["data-step"], "crypto");
  assert.equal(byClass(root, "imp-dot").length, 7);
});

test("each step dot's accessible name starts with its visible number (WCAG 2.5.3), in every language", async () => {
  for (const code of LANGUAGES) {
    const dots = byClass(await mount(code), "imp-dot");
    assert.equal(dots.length, 7);
    dots.forEach((dot, i) => assert.ok(dot.attrs["aria-label"].startsWith(`${dot.textContent}.`) && dot.textContent === String(i + 1), `${code} ${dot.attrs["aria-label"]}`));
  }
});

test("the world selector is a tablist: arrows move and select, Home and End jump, a click selects", async () => {
  const root = await mount("en");
  const tabs = root.find((el) => el.attrs.role === "tab");
  assert.equal(tabs.length, WORLDS.length);
  const selected = () => tabs.findIndex((tab) => tab.attrs["aria-selected"] === "true");
  const panel = () => root.find((el) => el.attrs.role === "tabpanel")[0];
  assert.equal(selected(), 0);
  assert.equal(tabs[0].attrs.tabindex, "0");
  assert.equal(tabs[1].attrs.tabindex, "-1");
  tabs[0].dispatch("keydown", { key: "ArrowRight" });
  assert.equal(selected(), 1);
  assert.equal(globalThis.document.activeElement, tabs[1]);
  assert.equal(panel().attrs["aria-labelledby"], "imp-tab-heuristica");
  tabs[1].dispatch("keydown", { key: "End" });
  assert.equal(selected(), 4);
  tabs[4].dispatch("keydown", { key: "ArrowRight" });
  assert.equal(selected(), 0);
  tabs[0].dispatch("keydown", { key: "ArrowLeft" });
  assert.equal(selected(), 4);
  tabs[2].click();
  assert.equal(selected(), 2);
  const on = (cls) => byClass(root, cls).map((el) => el.classList.contains("on"));
  assert.deepEqual(on("imp-leg"), [true, true, false, false], "the path is lit up to Pessiland");
  assert.deepEqual(on("imp-gate"), [true, true, false, false], "P ≠ NP and hard typical cases hold there, nothing more");
  const panelClaims = new Set(panel().find((el) => "data-claim" in el.attrs).map((el) => el.attrs["data-claim"]));
  assert.deepEqual([...panelClaims], ["impact-pessiland"]);
  assert.equal(root.find((el) => (el.attrs.class ?? "").split(" ").includes("imp-tile")).length, 0, "no second copy of the scene drawings");
});

const words = (text) => text.trim().split(/\s+/).length;
const insideDetails = (root) => root.find((el) => el.tag === "details").flatMap((d) => d.find(() => true));

test("the main If P = NP and If P ≠ NP blocks stay short in English", () => {
  const counts = DOMAINS.flatMap((d) => [SCENES[d].eq, SCENES[d].neq].map((pairs) => words(pairs.map(([slot]) => en(`impact.text.${slot}`)).join(" "))));
  assert.equal(counts.length, 8);
  for (const n of counts) assert.ok(n <= 40, `a main block has ${n} words`);
  const average = counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(average <= 32, `average ${average}`);
});

test("every card with qualifications has a native Learn more, and the References stay outside it", async () => {
  for (const code of LANGUAGES) {
    const root = await mount(code);
    const cards = root.find((el) => el.tag === "article" && (el.attrs.class ?? "") === "imp-card");
    const withMore = cards.filter((c) => c.find((el) => el.tag === "details").length);
    assert.equal(withMore.length, 6, code);
    for (const card of withMore) {
      const [details] = card.find((el) => el.tag === "details");
      const summary = details.children.find((c) => c.tag === "summary");
      assert.equal(summary.textContent, tr(code)("ui.impact.more"), code);
      assert.equal(details.find((el) => (el.attrs.class ?? "") === "sources").length, 0, code);
      assert.equal(byClass(card, "sources").length, 0, code);
    }
    assert.equal(root.find((el) => el.tag === "details").length, 6 + 1, code);
  }
});

test("technical terms live only inside Learn more, in every card and in the world selector", async () => {
  const root = await mount("en");
  const inside = new Set(insideDetails(root));
  const outside = root.find((el) => !inside.has(el) && el.tag !== "details" && el.children.some((c) => !(c instanceof El)))
    .map((el) => el.children.filter((c) => !(c instanceof El)).map((c) => c.textContent).join(" ")).join("\n");
  assert.doesNotMatch(outside, /BPP|Occam|n¹⁰⁰|polynomial-time algorithm|\bRP\b/);
  for (const w of WORLDS) assert.doesNotMatch(en(`impact.worlds.${w}.blurb`), /BPP|Occam|samplable|n¹⁰⁰/, w);
  assert.match(en("impact.worlds.algorithmica.more"), /BPP/);
  assert.match(en("impact.worlds.algorithmica.more"), /Occam/);
  assert.match(en("impact.worlds.algorithmica.blurb"), /fast method that is allowed to flip coins/);
  assert.match(en("impact.states.learning.smallest.text"), /simplest explanation that fits the data/);
});

test("the map link in the P ≠ NP card opens the map in that same world, and the catch card has none", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../js/views/impact.js", import.meta.url), "utf8");
  assert.match(src, /href: hrefFor\("map"\), onclick: \(\) => requestWorld\("neq"\)/);
  assert.doesNotMatch(src, /requestWorld\("eq"\)/);
});
