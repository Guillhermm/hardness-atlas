import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { El, byClass, installDom } from "./fake-dom.js";

installDom();
const { createCites, hasCite, parseCites } = await import("../js/cite.js");
const { sourceLine } = await import("../js/views/plate.js");
const { LANGUAGES, loadLocale, translate } = await import("../js/i18n.js");
const { default: sources } = await import("../data/sources.js");
const { default: timeline, TIMELINE_END_SOURCES } = await import("../data/timeline.js");
const { default: twins } = await import("../data/twins.js");
const { CASES } = await import("../js/check-cases/index.js");
const { ABOUT_SOURCES, aboutBody } = await import("../js/about.js");
const { REDUCTION_SOURCES } = await import("../js/views/map.js");
const impact = await import("../data/impact.js");

for (const code of LANGUAGES) await loadLocale(code);
const ctxFor = (lang = "en") => ({ lang, t: (key, params) => translate(lang, key, params) });
const TOKEN = /\{cite:([A-Za-z0-9,]+)\}/g;
const idsIn = (text) => [...String(text).matchAll(TOKEN)].flatMap((m) => m[1].split(","));
const tokensIn = (text) => [...String(text).matchAll(TOKEN)].map((m) => m[0]);

test("parseCites splits text and tokens, with several ids in one token", () => {
  assert.deepEqual(parseCites("plain"), ["plain"]);
  assert.deepEqual(parseCites("A.{cite:cook1971} B{cite:karp1972,levin1973}{cite:clay2000}"),
    ["A.", { ids: ["cook1971"] }, " B", { ids: ["karp1972", "levin1973"] }, { ids: ["clay2000"] }]);
  assert.deepEqual(parseCites("{cite:cook1971}"), [{ ids: ["cook1971"] }]);
  assert.ok(hasCite("x{cite:a}"));
  assert.ok(!hasCite("{cap} and {cite} and {cite:}"));
});

test("the token does not collide with the {name} placeholders of t()", () => {
  assert.equal(translate("en", "cases.two-coloring.note").includes("{cite:cormen2009}"), true);
  const note = translate("en", "cases.subset-sum.note", { extra: 60, extraAdditions: 59 });
  assert.match(note, /With 60 numbers/);
  assert.ok(!/\{extra\}/.test(note));
});

test("numbers follow first appearance, repeats reuse them, unmarked sources come last", () => {
  const cites = createCites(ctxFor(), ["cook1971", "karp1972", "levin1973", "clay2000"]);
  const nodes = cites.text("A.{cite:karp1972} B{cite:cook1971,karp1972}");
  assert.equal(nodes.length, 4);
  assert.equal(nodes[1].tag, "sup");
  const links = [...nodes[1].find((el) => el.tag === "a"), ...nodes[3].find((el) => el.tag === "a")];
  assert.deepEqual(links.map((a) => a.textContent), ["1", "2", "1"]);
  const entries = cites.entries();
  assert.deepEqual(entries.map((e) => [e.id, e.n]), [["karp1972", 1], ["cook1971", 2], ["levin1973", 3], ["clay2000", 4]]);
  assert.deepEqual(cites.marked(), ["karp1972", "cook1971"]);
  assert.ok(entries[0].backId && entries[1].backId);
  assert.equal(entries[2].backId, null);
});

test("only the first marker of a source carries the id the reference links back to", () => {
  const cites = createCites(ctxFor(), ["cook1971"]);
  const [first, second] = cites.text("A{cite:cook1971} B{cite:cook1971}").filter((n) => n instanceof El).map((sup) => sup.find((el) => el.tag === "a")[0]);
  assert.match(first.attrs.id, /^cite-\d+-cook1971-back$/);
  assert.equal(second.attrs.id, undefined);
  assert.equal(cites.entries()[0].backId, first.attrs.id);
});

test("an unknown id, or one the card does not list, throws", () => {
  assert.throws(() => createCites(ctxFor(), ["cook1971"]).text("x{cite:nobody1999}"), /unknown source id/);
  assert.throws(() => createCites(ctxFor(), ["cook1971"]).text("x{cite:karp1972}"), /not in this card's sources/);
  assert.throws(() => createCites(ctxFor(), ["nobody1999"]).entries(), /unknown source id/);
});

test("the superscript link has a localized accessible name and points at its reference", () => {
  const names = { en: "Reference 2", pt: "Referência 2", es: "Referencia 2" };
  for (const lang of LANGUAGES) {
    const cites = createCites(ctxFor(lang), ["cook1971", "karp1972"]);
    const [, marker] = cites.text("A{cite:cook1971} B{cite:karp1972}").filter((n) => n instanceof El);
    const link = marker.find((el) => el.tag === "a")[0];
    assert.equal(link.attrs["aria-label"], names[lang], lang);
    const entry = cites.entries().find((e) => e.id === "karp1972");
    assert.equal(link.attrs.href, `#${entry.refId}`);
    assert.equal(translate(lang, "ui.cite.back").length > 3, true);
  }
});

test("the reference list has one numbered line per source, a back link for the marked ones, in order", () => {
  const cites = createCites(ctxFor(), ["cook1971", "karp1972", "levin1973"]);
  cites.text("x{cite:levin1973}");
  const line = sourceLine(ctxFor(), cites);
  const items = byClass(line, "src-item");
  assert.deepEqual(items.map((li) => byClass(li, "src-n")[0].textContent), ["1", "2", "3"]);
  assert.match(items[0].textContent, /Levin 1973/);
  assert.equal(byClass(items[0], "src-back").length, 1);
  assert.equal(byClass(items[1], "src-back").length, 0);
  assert.ok(items.every((li) => li.attrs.id && li.attrs.tabindex === "-1"));
});

test("clicking a marker keeps the page address, focuses the reference and lights it for a moment", () => {
  const cites = createCites(ctxFor(), ["cook1971"]);
  const [marker] = cites.text("x{cite:cook1971}").filter((n) => n instanceof El);
  const line = sourceLine(ctxFor(), cites);
  const item = byClass(line, "src-item")[0];
  const real = globalThis.document.getElementById;
  globalThis.document.getElementById = (id) => (id === item.attrs.id ? item : null);
  const event = marker.find((el) => el.tag === "a")[0].click();
  globalThis.document.getElementById = real;
  assert.equal(event.defaultPrevented, true);
  assert.equal(globalThis.document.activeElement, item);
  assert.ok(item.classList.contains("is-hit"));
});

// What each card shows, in English, and the sources it lists. Every {cite:} in the catalogs must sit in one of these.
const en = { ui: (await import("../locales/en/ui.js")).default.ui, content: (await import("../locales/en/content.js")).default };
const slotRows = new Map();
const addPairs = (pairs) => pairs.forEach(([slot, row]) => slotRows.set(slot, row));
const impactCards = () => {
  const cards = [];
  const keyed = (name, pairs, extra = []) => {
    addPairs(pairs);
    cards.push({ name, sources: impact.sourcesOf(pairs), strings: pairs.map(([slot]) => [`impact.text.${slot}`, en.content.impact.text[slot]]), extra });
  };
  keyed("impact today", impact.TODAY);
  for (const d of impact.DOMAINS) keyed(`impact ${d}`, impact.scenePairs(d));
  keyed("impact catch", [...impact.CATCH.main, ...impact.CATCH.more]);
  keyed("impact neq", [...impact.NEQ.main, ...impact.NEQ.more]);
  const worldRows = impact.WORLDS.map((w) => [`world.${w}`, impact.worldRow(w)]);
  const closingPairs = [...impact.CLOSING, ...impact.POLL_NOTE];
  addPairs(closingPairs);
  const closing = {
    name: "impact worlds",
    sources: impact.sourcesOf([...impact.CLOSING, ...worldRows, ...impact.POLLS.map((p) => [p.row, p.row]), ...impact.POLL_NOTE, ["voidNote", "impact-owf-dead"]]),
    strings: closingPairs.map(([slot]) => [`impact.text.${slot}`, en.content.impact.text[slot]]),
    programmatic: impact.POLLS.map((p) => p.source),
  };
  for (const w of impact.WORLDS) for (const part of ["blurb", "more"]) {
    closing.strings.push([`impact.worlds.${w}.${part}`, en.content.impact.worlds[w][part]]);
    slotRows.set(`impact.worlds.${w}.${part}`, impact.worldRow(w));
  }
  cards.push(closing);
  return cards;
};

const cards = () => [
  { name: "about", sources: ABOUT_SOURCES, strings: ["p", "np", "question", "stakes", "atlas"].map((k) => [`ui.about.${k}.text`, en.ui.about[k].text]) },
  { name: "reductions", sources: REDUCTION_SOURCES, strings: [["ui.map.reductions.chain", en.ui.map.reductions.chain], ...Object.entries(en.ui.map.reductions.more).map(([k, v]) => [`ui.map.reductions.more.${k}`, v])] },
  ...timeline.map((e) => ({ name: `history ${e.id}`, sources: e.sources, strings: [[`timeline.${e.id}.what`, en.content.timeline[e.id].what]] })),
  { name: "history end", sources: TIMELINE_END_SOURCES, strings: [["timelineEnd.text", en.content.timelineEnd.text]] },
  ...twins.map((p) => ({ name: `twin ${p.id}`, sources: p.sources, strings: [[`twins.${p.id}`, en.content.twins[p.id]]] })),
  ...CASES.map((c) => ({ name: `case ${c.id}`, sources: c.sources, strings: Object.entries(en.content.cases[c.id]).filter(([, v]) => typeof v === "string").map(([k, v]) => [`cases.${c.id}.${k}`, v]) })),
  ...impactCards(),
];

test("every marker names a known source, and one in the card's own source list", () => {
  for (const card of cards()) {
    for (const [key, text] of card.strings) {
      for (const id of idsIn(text)) {
        assert.ok(Object.hasOwn(sources, id), `${key}: ${id} is not in sources.js`);
        assert.ok(card.sources.includes(id), `${card.name} ${key}: ${id} is not in the card's sources (${card.sources.join(", ")})`);
      }
    }
  }
});

test("an Impact sentence only cites sources its own claim row rests on", () => {
  cards();
  for (const card of impactCards()) {
    for (const [key, text] of card.strings) {
      const row = slotRows.get(key.replace(/^impact\.text\./, ""));
      for (const id of idsIn(text)) assert.ok(impact.CLAIMS[row].includes(id), `${key} (${row}): ${id}`);
    }
  }
});

test("no marker sits outside the strings a card renders through its footnotes", () => {
  const rendered = new Set(cards().flatMap((c) => c.strings.map(([key]) => key)));
  const found = [];
  const walk = (node, path) => {
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string") { if (hasCite(v)) found.push(`${path}${k}`); } else walk(v, `${path}${k}.`);
    }
  };
  walk(en.content, "");
  walk(en.ui, "ui.");
  for (const key of found) assert.ok(rendered.has(key), `${key} carries a marker but no card renders it`);
});

test("pt and es carry the same markers, in the same order, as English", async () => {
  const pick = (root, path) => path.split(".").reduce((node, part) => node?.[part], root);
  for (const lang of ["pt", "es"]) {
    const ui = (await import(`../locales/${lang}/ui.js`)).default.ui;
    const content = (await import(`../locales/${lang}/content.js`)).default;
    for (const card of cards()) {
      for (const [key, text] of card.strings) {
        assert.deepEqual(tokensIn(pick(key.startsWith("ui.") ? { ui } : content, key)), tokensIn(text), `${lang} ${key}`);
      }
    }
  }
});

// Where a References list is shown: one per view page (every card on it), or one per block in a dialog or a panel.
const scopes = () => {
  const all = cards();
  const named = (prefix) => all.filter((c) => c.name.startsWith(prefix));
  const merge = (name, group, sources = null) => ({
    name,
    sources: sources ?? [...new Set(group.flatMap((c) => c.sources))],
    strings: group.flatMap((c) => c.strings),
    programmatic: group.flatMap((c) => c.programmatic ?? []),
  });
  return [
    ...all.filter((c) => c.name === "about" || c.name === "reductions" || c.name.startsWith("twin ")),
    merge("history page", named("history")),
    merge("impact page", named("impact"), impact.sourcesOf(impact.pagePairs())),
    ...named("case "),
  ];
};

test("every page and every dialog or panel block lists exactly the sources its text marks", () => {
  for (const scope of scopes()) {
    const marked = new Set([...scope.strings.flatMap(([, text]) => idsIn(text)), ...(scope.programmatic ?? [])]);
    const listed = new Set(scope.sources);
    assert.deepEqual([...listed].filter((id) => !marked.has(id)).sort(), [], `${scope.name}: listed but never marked`);
    assert.deepEqual([...marked].filter((id) => !listed.has(id)).sort(), [], `${scope.name}: marked but not listed`);
  }
});

test("a source cited in several cards keeps one number and one reference line on the page", () => {
  const page = createCites(ctxFor(), ["cook1971", "karp1972"]);
  const first = page.text("A{cite:cook1971}");
  const second = page.text("B{cite:karp1972} C{cite:cook1971}");
  const numbers = [first, second].flat().filter((n) => n instanceof El).map((sup) => sup.textContent);
  assert.deepEqual(numbers, ["1", "2", "1"]);
  assert.equal(page.entries().length, 2);
});

test("a jump opens the closed Learn more around its target before it focuses", () => {
  const cites = createCites(ctxFor(), ["cook1971"]);
  const [marker] = cites.text("x{cite:cook1971}").filter((n) => n instanceof El);
  const item = byClass(sourceLine(ctxFor(), cites), "src-item")[0];
  const back = byClass(item, "src-back")[0];
  const target = marker.find((el) => el.tag === "a")[0];
  const outer = { open: false, parentElement: null };
  const inner = { open: false, parentElement: { closest: () => outer } };
  target.closest = () => inner;
  const real = globalThis.document.getElementById;
  globalThis.document.getElementById = (id) => (id === target.attrs.id ? target : null);
  back.click();
  globalThis.document.getElementById = real;
  assert.deepEqual([inner.open, outer.open], [true, true]);
  assert.equal(globalThis.document.activeElement, target);
});

test("rendering the About body and the markers leaves no raw token on screen", () => {
  for (const lang of LANGUAGES) {
    const root = new El("div");
    root.append(...aboutBody(ctxFor(lang).t));
    assert.ok(!root.textContent.includes("{cite"), lang);
    assert.ok(byClass(root, "cite").length >= 3, lang);
  }
});

test("the stylesheet gives the marker a tap area of at least 1.5rem and keeps the reference list small and full width", () => {
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  const rule = css.match(/^\.cite a \{([^}]*)\}/m)[1];
  const padding = rule.match(/padding: ([\d.]+)rem ([\d.]+)rem/);
  assert.ok(Number(padding[1]) * 2 >= 0.5 && Number(padding[2]) * 2 >= 1.0, "padding grows the target");
  assert.match(rule, /margin: -/, "negative margin keeps the layout");
  assert.match(css, /\.src-list \{[^}]*font-size: 0\.78rem/);
  assert.match(css, /\.sources \{[^}]*justify-self: stretch/);
  assert.match(css, /\.src-ref \{[^}]*white-space: nowrap/);
  assert.match(css, /\.src-item\.is-hit/);
});
