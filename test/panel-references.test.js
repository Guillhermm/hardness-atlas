import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import { byClass, iconLabelOf, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const { default: problems } = await import("../data/problems.js");
const map = await import("../js/views/map.js");
const selection = await import("../js/selection.js");

const ctx = { lang: "en", t: (key, params, fallback) => (fallback === undefined ? translate("en", key, params) : translate("en", key, params) ?? fallback), prefs: { introSeen: true }, savePrefs() {} };

const mount = () => {
  const root = h("section");
  map.render(root, ctx);
  const pick = (id) => root.find((el) => el.tag === "g" && iconLabelOf(translate("en", `problems.${id}.name`), el.attrs["aria-label"] ?? ""))[0].click();
  return { root, pick, pane: root.find((el) => el.attrs["data-pane"] === "info")[0] };
};

const refs = (pane) => {
  const items = byClass(pane, "src-item");
  const markers = byClass(pane, "cite").flatMap((sup) => sup.find((el) => el.tag === "a").map((a) => a.attrs.href.slice(1)));
  return { items, markers, ids: items.map((li) => li.attrs.id) };
};

test("every problem panel numbers its references, and markers and list agree both ways", () => {
  assert.equal(problems.length, 34);
  const m = mount();
  for (const problem of problems) {
    m.pick(problem.id);
    const { items, markers, ids } = refs(m.pane);
    assert.ok(items.length > 0, `${problem.id} has references`);
    assert.deepEqual(items.map((li) => byClass(li, "src-n")[0].textContent), items.map((_, i) => String(i + 1)), `${problem.id} numbering`);
    assert.equal(new Set(ids).size, ids.length, `${problem.id} list is deduplicated`);
    assert.deepEqual([...new Set(markers)].sort(), [...ids].sort(), `${problem.id} markers and list agree`);
    for (const li of items) assert.equal(byClass(li, "src-back").length, 1, `${problem.id} back link`);
    const text = m.pane.textContent;
    for (const label of ["Class:", "Cost:", "Fact:"]) assert.ok(!text.includes(label), `${problem.id} still shows ${label}`);
  }
  selection.setSelected(null);
});

test("a source cited for class, bound and fact gets one number with a marker at each place", () => {
  const m = mount();
  const shared = problems.find((p) => new Set(["cls", "bound", "fact"].flatMap((k) => p.sources[k] ?? [])).size < ["cls", "bound", "fact"].reduce((n, k) => n + (p.sources[k] ?? []).length, 0));
  assert.ok(shared, "some problem repeats a source across claims");
  m.pick(shared.id);
  const { items, markers } = refs(m.pane);
  assert.ok(markers.length > items.length);
  const where = byClass(m.pane, "where")[0];
  assert.equal(byClass(where, "cite").length, shared.sources.cls?.length ? 1 : 0);
  assert.equal(byClass(byClass(m.pane, "fact")[0], "cite").length, shared.sources.fact?.length ? 1 : 0);
  selection.setSelected(null);
});

test("switching problems renumbers from 1 with fresh ids", () => {
  const m = mount();
  m.pick(problems[0].id);
  const first = refs(m.pane).ids;
  m.pick(problems[1].id);
  const second = refs(m.pane);
  assert.equal(byClass(second.items[0], "src-n")[0].textContent, "1");
  assert.ok(second.ids.every((id) => !first.includes(id)));
  selection.setSelected(null);
});

test("self-evident bounds carry no marker, and a bound note sits under the running time", () => {
  const m = mount();
  m.pick("sat");
  const dd = byClass(m.pane, "mono")[0];
  assert.equal(byClass(dd, "cite").length, 0);
  assert.equal(byClass(m.pane, "bound-note")[0].textContent, "each extra variable doubles the work; n · m is the cost of checking one setting");
  m.pick("sorting");
  assert.equal(byClass(m.pane, "bound-note").length, 0);
  m.pick("vertex-cover");
  const note = byClass(m.pane, "bound-note")[0];
  assert.equal(note.textContent, "each extra camera multiplies the work by about 1.25; the result is then multiplied by a polynomial in n");
  assert.ok(byClass(m.pane, "bound-status").length >= 2);
  selection.setSelected(null);
});
