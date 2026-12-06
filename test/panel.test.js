import { test } from "node:test";
import assert from "node:assert/strict";

import problems from "../data/problems.js";
import sources from "../data/sources.js";
import { panelModel, resolveSources, sourceHref, sourceLabel } from "../js/panel.js";
import { ICONS } from "../js/icons.js";
import { documentTitle, introVisible, languageButtons } from "../js/shell.js";
import { VIEWS } from "../js/router.js";

test("source labels: one, two and many authors, with suffixes dropped", () => {
  assert.equal(sourceLabel({ authors: "Stephen A. Cook", year: 1971 }), "Cook 1971");
  assert.equal(sourceLabel({ authors: "Michael R. Garey, David S. Johnson", year: 1979 }), "Garey & Johnson 1979");
  assert.equal(sourceLabel({ authors: "Joseph B. Kruskal Jr.", year: 1956 }), "Kruskal 1956");
  assert.equal(sourceLabel({ authors: "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest", year: 2009 }), "Cormen et al. 2009");
  assert.equal(sourceLabel({ authors: "Armin Biere, et al. (eds.)", year: 2009 }), "Biere et al. 2009");
  assert.equal(sourceLabel(sources.oliveira2014), "Oliveira e Silva et al. 2014");
});

test("source links: DOI, URL, or none; never another scheme", () => {
  assert.equal(sourceHref("10.4007/annals.2004.160.781"), "https://doi.org/10.4007/annals.2004.160.781");
  assert.equal(sourceHref("https://arxiv.org/abs/1512.03547"), "https://arxiv.org/abs/1512.03547");
  assert.equal(sourceHref("ISBN 978-0-262-04630-5"), null);
  assert.equal(sourceHref("javascript:alert(1)"), null);
});

test("every cited source of every problem resolves", () => {
  for (const p of problems) assert.doesNotThrow(() => panelModel(p.id), p.id);
  assert.throws(() => resolveSources(["nobody1999"]), /unknown source id/);
});

test("every icon the data names has a spec", () => {
  for (const p of problems) assert.ok(ICONS[p.icon], p.icon);
  assert.ok(ICONS.bag);
});

test("panel model: class, bound status and links", () => {
  const sat = panelModel("sat");
  assert.equal(sat.classKey, "npc");
  assert.deepEqual(sat.from, []);
  assert.ok(sat.to.includes("3-sat"));
  assert.equal(panelModel("sorting").boundStatus, "best-known");
  assert.equal(panelModel("primality").boundStatus, "classical");
  assert.equal(panelModel("chess").boundStatus, null);
  assert.equal(panelModel("chess").boundKey, "exponential-proved");
  assert.equal(panelModel("halting").classKey, "undecidable");
  assert.equal(panelModel("2-sat").twinOf, "3-sat");
  assert.equal(panelModel("tsp-decision").sources.map((g) => g.claim).join(), "cls,bound,fact");
});

test("in the P = NP world every problem in NP shows as P, and only the others say so", () => {
  const eq = (id) => panelModel(id, { collapsed: true });
  assert.equal(eq("sat").badgeClass, "p");
  assert.equal(eq("sat").inPHere, true);
  assert.equal(eq("sat").inPHereKey, "inPHere");
  assert.equal(eq("tsp-optimal").inPHereKey, "solvableHere");
  assert.equal(eq("sorting").inPHere, false);
  assert.equal(eq("chess").badgeClass, "nph");
  assert.equal(eq("chess").inPHere, false);
  assert.equal(panelModel("sat").badgeClass, "npc");
});

test("P = NP makes the optimization versions polynomial; chess, Go and halting stay out of reach", () => {
  for (const id of ["tsp-optimal", "vrp"]) {
    assert.equal(panelModel(id).badgeClass, "nph", id);
    assert.equal(panelModel(id, { collapsed: true }).badgeClass, "p", id);
    assert.equal(panelModel(id, { collapsed: true }).inPHere, true, id);
  }
  for (const id of ["chess", "go", "halting"]) assert.equal(panelModel(id, { collapsed: true }).badgeClass, "nph", id);
  assert.deepEqual(problems.filter((p) => p.collapsesIfPEqNP).map((p) => p.id), ["tsp-optimal", "vrp"]);
});

test("document title names the view first, for every view", () => {
  const t = (key) => ({ "ui.title": "Hardness Atlas" })[key] ?? key.split(".")[2].toUpperCase();
  const titles = VIEWS.map((v) => documentTitle(v, t));
  assert.equal(new Set(titles).size, VIEWS.length);
  assert.equal(documentTitle("map", t), "MAP | Hardness Atlas");
});

test("intro: shown on a first visit and through re-renders, gone after Got it or on a later visit", () => {
  assert.equal(introVisible({}, { shown: false, dismissed: false }), true);
  assert.equal(introVisible({ introSeen: true }, { shown: true, dismissed: false }), true);
  assert.equal(introVisible({ introSeen: true }, { shown: false, dismissed: false }), false);
  assert.equal(introVisible({ introSeen: true }, { shown: true, dismissed: true }), false);
  assert.equal(introVisible({}, { shown: false, dismissed: true }), false);
});

test("language buttons: pressed follows the language", () => {
  const buttons = languageButtons({
    languages: ["en", "pt", "es"],
    current: "pt",
    nameOf: (code) => ({ en: "English", pt: "Português", es: "Español" })[code],
  });
  assert.deepEqual(buttons.map((b) => b.label), ["EN", "PT", "ES"]);
  assert.deepEqual(buttons.map((b) => b.pressed), [false, true, false]);
  assert.equal(buttons[0].name, "EN, English");
  assert.equal(buttons[1].name, "PT, Português");
});

test("every language keeps the product name and puts P vs NP in the title", async () => {
  for (const lang of ["en", "pt", "es"]) {
    const { default: ui } = await import(`../locales/${lang}/ui.js`);
    assert.equal(ui.ui.title, "Hardness Atlas · P vs NP", lang);
  }
});
