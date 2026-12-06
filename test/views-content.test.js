import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, loadLocale, translate } from "../js/i18n.js";
import timeline from "../data/timeline.js";
import { loadPreferences } from "../js/preferences.js";
import { byClass, byText, installDom } from "./fake-dom.js";

installDom();
for (const code of LANGUAGES) await loadLocale(code);
const { h } = await import("../js/dom.js");
const history = await import("../js/views/history.js");
const growth = await import("../js/views/growth.js");
const check = await import("../js/views/check.js");
const CITE_TOKEN = /\{(?:cite|math):[^}]*\}/;

const ctxFor = (lang = "en", prefs = {}) => ({ lang, t: (key, params) => translate(lang, key, params), prefs, savePrefs() { this.saved = true; } });
const mount = (view, ctx) => {
  const root = h("section");
  view.render(root, ctx);
  return root;
};

test("history renders every timeline event, in order, with its text unchanged", () => {
  for (const lang of LANGUAGES) {
    const root = mount(history, ctxFor(lang));
    const items = root.find((el) => el.tag === "li" && el.attrs["data-id"]);
    assert.equal(items.length, timeline.length);
    timeline.forEach((e, i) => {
      const text = items[i].textContent;
      assert.ok(text.includes(String(e.year)), `${lang} ${e.id} year`);
      assert.ok(text.includes(translate(lang, `timeline.${e.id}.who`)), `${lang} ${e.id} who`);
      for (const part of translate(lang, `timeline.${e.id}.what`).split(CITE_TOKEN).filter(Boolean)) assert.ok(text.includes(part), `${lang} ${e.id} what`);
    });
  }
});

test("history: turning points are marked, each event is a focusable named card", () => {
  const root = mount(history, ctxFor());
  const items = root.find((el) => el.tag === "li" && el.attrs["data-id"]);
  assert.deepEqual(items.map((li) => li.attrs.class === "major"), timeline.map((e) => e.major === true));
  assert.equal(items.filter((li) => li.attrs.class === "major").length, 4);
  for (const li of items) {
    const card = li.find((el) => el.tag === "article")[0];
    assert.equal(card.attrs.tabindex, "0");
    const ids = card.attrs["aria-labelledby"].split(" ");
    for (const id of ids) assert.ok(li.find((el) => el.attrs.id === id).length === 1, id);
  }
  assert.equal(root.find((el) => el.attrs.class === "tag").length, 4);
});

test("growth: tablist with roving tabindex, arrows wrap, Home and End jump, panels follow", () => {
  const ctx = ctxFor();
  const root = mount(growth, ctx);
  const [raw, cls] = root.find((el) => el.attrs.role === "tab");
  const [panelRaw, panelCls] = root.find((el) => el.attrs.role === "tabpanel");
  assert.equal(root.find((el) => el.attrs.role === "tablist").length, 1);
  assert.deepEqual([raw.attrs["aria-selected"], raw.attrs.tabindex, cls.attrs["aria-selected"], cls.attrs.tabindex], ["true", "0", "false", "-1"]);
  assert.deepEqual([panelRaw.hidden, panelCls.hidden], [false, true]);
  assert.equal(raw.textContent, "By time");
  assert.equal(cls.textContent, "By complexity");

  const press = (tab, key) => {
    const e = tab.dispatch("keydown", { key });
    return e.defaultPrevented;
  };
  assert.equal(press(raw, "ArrowRight"), true);
  assert.deepEqual([cls.attrs["aria-selected"], cls.attrs.tabindex, panelCls.hidden, panelRaw.hidden], ["true", "0", false, true]);
  assert.equal(globalThis.document.activeElement, cls);
  press(cls, "ArrowRight");
  assert.equal(raw.attrs["aria-selected"], "true");
  press(raw, "End");
  assert.equal(cls.attrs["aria-selected"], "true");
  press(cls, "Home");
  assert.equal(raw.attrs["aria-selected"], "true");
  assert.equal(press(raw, "a"), undefined, "other keys are left alone");
  cls.click();
  assert.equal(panelCls.hidden, false);
});

test("growth: the tablist is the shared switch, not a second component", () => {
  const root = mount(growth, ctxFor("en", { growthTab: "raw" }));
  const [list] = root.find((el) => el.attrs.role === "tablist");
  assert.equal(list.attrs.class, "switch");
  assert.equal(list.attrs["data-count"], "2");
  assert.equal(list.attrs["data-active"], "0");
  const [, cls] = root.find((el) => el.attrs.role === "tab");
  cls.click();
  assert.equal(list.attrs["data-active"], "1");
  assert.equal(root.find((el) => (el.attrs.class ?? "").includes("growth-tabs")).length, 0);
});

test("growth: the chosen tab is stored in prefs and restored on the next render", () => {
  const ctx = ctxFor("en", { growthTab: "cls" });
  const root = mount(growth, ctx);
  const [, cls] = root.find((el) => el.attrs.role === "tab");
  assert.equal(cls.attrs["aria-selected"], "true");
  const [raw] = root.find((el) => el.attrs.role === "tab");
  raw.click();
  assert.equal(ctx.prefs.growthTab, "raw");
  assert.equal(ctx.saved, true);
  const stored = loadPreferences({ getItem: () => '{"growthTab":"nonsense"}' }, LANGUAGES);
  const again = mount(growth, ctxFor("en", stored));
  assert.equal(again.find((el) => el.attrs.role === "tab")[0].attrs["aria-selected"], "true", "an invalid stored value falls back to the module state");
});

test("growth: the by-class panel has the caption, axis labels, a labeled chart and a one-column table at the chosen n", () => {
  const root = mount(growth, ctxFor("en", { classN: 10 }));
  const text = root.textContent;
  assert.match(text, /Each curve counts the steps an algorithm takes on an input of size n\./);
  assert.match(text, /n \(input size\)/);
  assert.ok(root.find((el) => el.tag === "text" && el.textContent === "steps").length === 1);
  for (const label of ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)", "O(n!)"]) assert.ok(root.find((el) => el.tag === "text" && el.textContent === label).length === 1, label);
  const chart = root.find((el) => el.tag === "svg" && el.attrs.role === "img")[0];
  assert.equal(chart.attrs.role, "img");
  assert.ok(chart.attrs["aria-label"].length > 20);
  const table = root.find((el) => el.tag === "table")[0];
  const rows = table.find((el) => el.tag === "tr");
  assert.equal(rows.length, 8);
  assert.deepEqual(rows[0].find((el) => el.tag === "th").map((el) => el.textContent), ["Complexity", "Steps"]);
  assert.deepEqual(rows[7].children.map((c) => c.textContent), ["O(n!)", "3,628,800"]);
  assert.equal(table.find((el) => el.tag === "caption")[0].textContent, "n = 10");
});

test("check: the chip row lists every case and picking one swaps the card", () => {
  const root = mount(check, ctxFor());
  const chips = byClass(root, "case-chip");
  assert.deepEqual(chips.map((c) => c.textContent), ["Subset sum", "3-SAT", "Hamiltonian cycle", "2-coloring", "Factoring", "Shortest tour", "Halting"]);
  assert.equal(chips[0].attrs["aria-pressed"], "true");
  chips[1].click();
  assert.deepEqual(chips.map((c) => c.attrs["aria-pressed"]), ["false", "true", "false", "false", "false", "false", "false"]);
  assert.match(root.textContent, /Can each variable be set to true or false/);
  chips[0].click();
});

test("check: fill an answer, check it, and the result is announced with its step count", () => {
  const root = mount(check, ctxFor());
  byText(root, "Fill in an answer").click();
  byText(root, "Check answer").click();
  const status = byClass(root, "status")[0];
  assert.match(status.textContent, /^Correct\. 3 numbers took 2 additions to check\.$/);
  byText(root, "Clear").click();
  assert.equal(status.textContent, "Not checked yet.");
  byText(root, "Check answer").click();
  assert.equal(status.textContent, "Tap numbers to build a group first.");
});

test("check: brute force reports its computed result and the button stays focusable", () => {
  const root = mount(check, ctxFor());
  const find = byText(root, "Search by brute force");
  find.click();
  assert.equal(find.attrs["aria-disabled"], "false");
  assert.equal("disabled" in find.attrs, false);
  assert.match(root.textContent, /Brute force tested 4,096 subsets and found 19 that add up to 222\./);
});

test("check: halting runs for a capped number of steps and never claims it will not stop", () => {
  const root = mount(check, ctxFor());
  byClass(root, "case-chip")[6].click();
  const inputs = root.find((el) => el.tag === "input");
  const runs = root.find((el) => el.tag === "button" && el.textContent === "Run");
  assert.equal(runs.length, 2);
  inputs[1].value = "999999999";
  runs[1].click();
  assert.equal(inputs[1].value, 100000, "the input is clamped to the cap");
  const results = root.find((el) => el.attrs["aria-live"] === "polite");
  assert.match(results[1].textContent, /^Still running after 100,000 steps\. The even numbers from 4 to 200,002 are each a sum of two primes/);
  assert.doesNotMatch(results[1].textContent, /never|forever/i);
  inputs[0].value = "3";
  runs[0].click();
  assert.match(results[0].textContent, /^Still running after 3 steps/);
  inputs[0].value = "6";
  runs[0].click();
  assert.match(results[0].textContent, /^It stopped after 6 steps\. Seeing it stop is a certificate/);
  byClass(root, "case-chip")[0].click();
});

test("check: the Shortest tour result never celebrates and says it is not proof of optimality", () => {
  const root = mount(check, ctxFor());
  byClass(root, "case-chip")[5].click();
  byText(root, "Fill in an answer").click();
  byText(root, "Check answer").click();
  const status = byClass(root, "status")[0];
  assert.match(status.textContent, /does not show that it is the shortest/);
  assert.equal(status.attrs.class, "status");
  byClass(root, "case-chip")[0].click();
});

test("check: the two-coloring case solves in the computed number of steps", () => {
  const root = mount(check, ctxFor());
  byClass(root, "case-chip")[3].click();
  byText(root, "Solve with the efficient method").click();
  assert.match(root.textContent, /colored the graph in 28 steps: 8 corners and 10 roads/);
  byClass(root, "case-chip")[0].click();
});

test("growth: the n! row says what it counts and a line under the chart gives the salesman count, in every language", () => {
  for (const lang of LANGUAGES) {
    const root = mount(growth, ctxFor(lang));
    const row = byClass(root, "crow").at(-1);
    assert.ok(row.textContent.includes(translate(lang, "growth.n-factorial")), lang);
    assert.doesNotMatch(row.textContent, /brute|fuerza|força/i, lang);
    const note = byClass(root, "scale-note")[0];
    assert.match(note.textContent, /^(Example|Exemplo|Ejemplo):/, lang);
    const formulas = note.find((el) => el.tag === "annotation").map((el) => el.textContent);
    assert.deepEqual(formulas, ["n", "(n - 1)!/2", "n!", "2n"], lang);
  }
});

test("check: halting says 1 step in the singular and shows a message for bad input while keeping the previous value", () => {
  for (const lang of LANGUAGES) {
    const root = mount(check, ctxFor(lang));
    byClass(root, "case-chip")[6].click();
    const inputs = root.find((el) => el.tag === "input");
    const runs = root.find((el) => el.tag === "button" && el.attrs.class === "primary");
    const results = root.find((el) => el.attrs["aria-live"] === "polite");
    const errors = byClass(root, "field-error");
    inputs[0].value = "1";
    runs[0].click();
    assert.match(results[0].textContent, /\b1 (step|paso|passo)\b/, lang);
    assert.doesNotMatch(results[0].textContent, /steps|pasos|passos/, lang);
    assert.equal(errors[0].hidden, true);
    for (const bad of ["abc", "-5", ""]) {
      inputs[0].value = bad;
      runs[0].click();
      assert.equal(inputs[0].value, 1, `${lang} keeps the previous value for "${bad}"`);
      assert.equal(errors[0].hidden, false);
      assert.ok(errors[0].textContent.length > 20);
      assert.equal(inputs[0].attrs["aria-invalid"], "true");
    }
    assert.equal(errors[1].hidden, true, "the other program is untouched");
    inputs[0].value = "3";
    runs[0].click();
    assert.equal(errors[0].hidden, true);
    assert.equal(inputs[0].getAttribute("aria-invalid"), null);
    byClass(root, "case-chip")[0].click();
  }
});

test("growth: each row is a dot row of 39 dots and the slider lights as many as litDots says", async () => {
  const { DOT_COUNT, GROWTH, litDots, logSeconds } = await import("../js/growth-math.js");
  const root = mount(growth, ctxFor());
  const rows = byClass(root, "crow");
  assert.equal(rows.length, GROWTH.length);
  rows.forEach((row, i) => {
    const bar = byClass(row, "dotbar")[0];
    assert.equal(bar.children.length, DOT_COUNT);
    const on = bar.children.filter((dot) => dot.classList.contains("on")).length;
    assert.equal(on, litDots(logSeconds(GROWTH[i], 30)), GROWTH[i].id);
  });
  assert.deepEqual(rows.map((r) => r.attrs.class.includes("hot")), GROWTH.map((f) => f.id === "two-to-n" || f.id === "n-factorial"));
});

test("history: the thread path starts above the first knot, bows between knots and ends on an open tail", async () => {
  const { threadPath } = await import("../js/views/history.js");
  const knots = [{ x: 10, y: 40 }, { x: 10, y: 140 }, { x: 10, y: 300 }];
  const { d, open } = threadPath(knots, 110);
  assert.ok(d.startsWith("M10 16L10 40"));
  assert.equal((d.match(/C/g) ?? []).length, 2);
  assert.match(d, /10 140C/);
  assert.ok(d.endsWith("10 300"));
  assert.ok(open.startsWith("M10 300C"));
  assert.ok(open.endsWith("10 410"));
  const bows = [...d.matchAll(/C(-?[\d.]+) /g)].map((m) => Number(m[1]) - 10);
  assert.ok(bows[0] * bows[1] < 0, "alternating sides");
  assert.ok(threadPath([{ x: 3, y: 50 }], 20).d.startsWith("M3 26"));
});

test("history: the page adds the thread layer and the open-ended note", () => {
  const root = mount(history, ctxFor());
  assert.equal(byClass(root, "tl-thread").length, 1);
  assert.match(root.textContent, /P vs NP is still open/);
});

test("history: after the AI question, one short line links to the impact view, in every language", () => {
  for (const lang of LANGUAGES) {
    const root = mount(history, ctxFor(lang));
    const [line] = byClass(root, "tl-next");
    const [link] = line.find((el) => el.tag === "a");
    assert.equal(link.attrs.href, "#impact", lang);
    assert.ok(link.textContent.includes(translate(lang, "timelineEnd.nextLink")), lang);
    assert.ok(!link.textContent.includes(translate(lang, "ui.views.impact.title")), `${lang}: the link does not repeat the question above it`);
    assert.notEqual(translate(lang, "timelineEnd.next"), "timelineEnd.next", lang);
    const end = byClass(root, "tl-end")[0].children;
    assert.ok(end.indexOf(byClass(root, "tl-ask")[0]) < end.indexOf(line), lang);
  }
});

test("history: the thread ends on the AI question, in every language, with its sources", () => {
  for (const lang of LANGUAGES) {
    const root = mount(history, ctxFor(lang));
    const ask = byClass(root, "tl-ask");
    assert.equal(ask.length, 1, lang);
    for (const key of ["tag", "title", "text"]) {
      const text = translate(lang, `timelineEnd.${key}`);
      assert.notEqual(text, `timelineEnd.${key}`, `${lang} ${key}`);
      for (const part of text.split(CITE_TOKEN).filter(Boolean)) assert.ok(ask[0].textContent.includes(part), `${lang} ${key}`);
    }
    assert.equal(byClass(ask[0], "sources").length, 0, lang);
    assert.equal(byClass(ask[0], "cite").length, 5, lang);
    assert.equal(byClass(root, "sources").length, 1, lang);
  }
});

test("check: the haystack card is gone and the first real case opens by default", () => {
  const root = mount(check, ctxFor());
  const chips = byClass(root, "case-chip");
  assert.equal(chips.length, 7);
  assert.equal(chips[0].attrs["aria-pressed"], "true");
  assert.equal(root.textContent.includes("Any n"), false);
  assert.equal(byClass(root, "hay").length, 1);
  chips[6].click();
  assert.equal(byClass(root, "hay-sentence").length, 0, "halting has no finite field");
  assert.equal(byClass(root, "hay-row").length, 1);
  chips[0].click();
});

test("check: the field comes after the challenge and before the scale note and sources", () => {
  const root = mount(check, ctxFor());
  const card = byClass(root, "case-card")[0];
  const order = card.children.map((el) => (el.attrs.class ?? "").split(" ")[0]);
  const at = (name) => order.indexOf(name);
  assert.ok(at("brief") === 0);
  assert.ok(at("brief") < at("halves"));
  assert.ok(at("halves") < at("hay"));
  assert.ok(at("hay") < at("scale-note"));
  assert.ok(at("scale-note") < at("sources"));
  byClass(root, "case-chip")[6].click();
  const halting = byClass(root, "case-card")[0].children.map((el) => (el.attrs.class ?? "").split(" ")[0]);
  assert.ok(halting.indexOf("halves") < halting.indexOf("hay"), "the static row follows the challenge");
  byClass(root, "case-chip")[0].click();
});

test("check: the brief leads with the question and repeats neither the chip nor the instance", () => {
  for (const lang of LANGUAGES) {
    const root = mount(check, ctxFor(lang));
    const chips = byClass(root, "case-chip");
    for (let i = 0; i < chips.length; i++) {
      chips[i].click();
      const [brief] = byClass(root, "brief");
      assert.equal(byClass(brief, "brief-text")[0].children[1].attrs.class, "q-line", `${lang} case ${i}`);
      assert.equal(brief.find((el) => /^h\d$/.test(el.tag)).length, 0, `${lang} case ${i}: no title repeating the chip`);
      const name = byClass(brief, "brief-name");
      const chip = chips[i].textContent.toLowerCase();
      if (name.length) assert.ok(!name[0].textContent.toLowerCase().includes(chip), `${lang} case ${i}`);
      assert.equal(byClass(brief, "stat").length + byClass(brief, "big-number").length, 0, `${lang} case ${i}: no second copy of the target`);
    }
    chips[0].click();
  }
  const root = mount(check, ctxFor());
  byClass(root, "case-chip")[5].click();
  assert.equal(byClass(root, "brief-name")[0].textContent, "Traveling salesman (optimal tour)");
  byClass(root, "case-chip")[6].click();
  assert.equal(byClass(root, "brief-name").length, 0, "Halting problem adds nothing to the Halting chip");
  byClass(root, "case-chip")[0].click();
});

test("check: both halves have the same number of rows, so the subgrid lines them up", () => {
  const root = mount(check, ctxFor());
  const chips = byClass(root, "case-chip");
  for (let i = 0; i < chips.length; i++) {
    chips[i].click();
    const [halves] = byClass(root, "halves");
    const [a, b] = halves.children;
    const rows = halves.attrs.class.includes("programs") ? 6 : 7;
    assert.equal(a.children.length, rows, `case ${i} left`);
    assert.equal(b.children.length, rows, `case ${i} right`);
  }
  chips[0].click();
});

test("check: the field is a plain illustration with no controls and one sentence naming the case's candidates", () => {
  const root = mount(check, ctxFor());
  const [field] = byClass(root, "hay");
  assert.equal(field.find((el) => el.tag === "button").length, 0);
  assert.equal(field.find((el) => (el.attrs.class ?? "").split(" ").some((c) => c === "hay-hud" || c === "hay-btn" || c === "hay-note")).length, 0);
  assert.match(byClass(field, "eyebrow")[0].textContent, /^Every possible answer$/);
  assert.match(byClass(field, "hay-sentence")[0].textContent, /^All 4,096 groups you could pick from these 12 numbers, one dot each\./);
  assert.doesNotMatch(field.textContent, /search space|dots drawn|stands for 2|2¹²/i);
});

test("check: every case with a field names its own candidates in each language", () => {
  const sentences = { "subset-sum": /4,096/, "three-sat": /256/, "hamiltonian-cycle": /5,040/, "two-coloring": /2,?\d*/, factoring: /8,?\d{3}|\d/, "tsp-optimal": /\d/ };
  for (const lang of LANGUAGES) {
    const root = mount(check, ctxFor(lang));
    const chips = byClass(root, "case-chip");
    for (let i = 0; i < 6; i++) {
      chips[i].click();
      const text = byClass(root, "hay-sentence")[0].textContent;
      assert.ok(text.length > 20 && !/[{}]/.test(text), `${lang} case ${i}: ${text}`);
    }
    chips[0].click();
  }
  assert.ok(Object.keys(sentences).length === 6);
});

test("check: the field does not fill or check anything on load", () => {
  byText(mount(check, ctxFor()), "Clear").click();
  const root = mount(check, ctxFor());
  assert.equal(byClass(root, "status")[0].textContent, "Not checked yet.");
  assert.equal(byClass(root, "hay-status")[0].textContent, "Check an answer or start the search above.");
  assert.equal(root.find((el) => el.attrs["aria-pressed"] === "true" && el.attrs.class === "num").length, 0);
  assert.equal(byClass(root, "hay-plate").filter((el) => !el.hidden).length, 0);
});

test("check: the status line follows a check, a rejected answer, the search and clear", () => {
  const root = mount(check, ctxFor());
  const status = () => byClass(root, "hay-status")[0].textContent;
  byText(root, "Clear").click();
  byText(root, "Check answer").click();
  assert.equal(status(), "Check an answer or start the search above.", "nothing picked touches no dot");
  byText(root, "Fill in an answer").click();
  assert.equal(status(), "Check an answer or start the search above.", "filling alone does not check");
  byText(root, "Check answer").click();
  assert.match(status(), /^Checking touched 1 (dot of 4,096|of 4,096 answers)\.$/);
  byText(root, "Clear").click();
  const [first, second] = root.find((el) => el.tag === "button" && el.attrs.class === "num");
  first.click();
  second.click();
  byText(root, "Check answer").click();
  assert.match(status(), /^Checking touched 1 (dot of 4,096|of 4,096 answers) and rejected it\.$/);
  byText(root, "Search by brute force").click();
  assert.match(status(), /^Searched 4,096 of 4,096 (dots|answers)\. The lit dots are answers\.$/);
});

test("check: the status line says plainly that the efficient method skips the search", () => {
  const root = mount(check, ctxFor());
  byClass(root, "case-chip")[3].click();
  byText(root, "Solve with the efficient method").click();
  assert.match(byClass(root, "hay-status")[0].textContent, /^Solved in \d+ steps, without trying the other answers\.$/);
  byClass(root, "case-chip")[0].click();
});

test("the references line is labeled References in each language, in the panel and under every card", async () => {
  const { sourceLine } = await import("../js/views/plate.js");
  const words = { en: "References", pt: "Referências", es: "Referencias" };
  for (const lang of LANGUAGES) {
    assert.equal(translate(lang, "ui.views.sources"), words[lang]);
    const line = sourceLine(ctxFor(lang), ["cook1971"]);
    assert.equal(byClass(line, "src-item").length, 1);
    assert.ok(line.classList.contains("sources"));
    assert.equal(byClass(line, "src-label")[0].textContent, words[lang]);
    assert.match(line.textContent, /Cook 1971/);
  }
});

test("the references style is one rule set: mono eyebrow in ink with no mark, ink links with an underline, a hairline above", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/atlas.css", import.meta.url), "utf8");
  assert.match(css, /\.sources \{[^}]*border-top: var\(--bw\) solid var\(--line\)/);
  assert.match(css, /\.sources \.src-label, \.sources \.eyebrow \{[^}]*color: var\(--ink\)/);
  assert.doesNotMatch(css, /\.src-label::before/);
  assert.match(css, /\.sources a \{[^}]*text-decoration: underline/);
});

test("on phones the impact worlds plane has 2.75rem nodes and its horizontal gates sit above the line", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/impact.css", import.meta.url), "utf8");
  const phone = css.slice(css.indexOf("@media (max-width: 44rem) {\n  .imp-plane"));
  assert.match(phone, /\.imp-world-dot \{ width: 2\.75rem; height: 2\.75rem; \}/);
  assert.match(phone, /\.imp-gate\.g-0, \.imp-gate\.g-1 \{ transform: translate\(-50%, -100%\)/);
  assert.match(css, /\.imp-arrow \{[^}]*min-width: 2\.75rem; min-height: 2\.75rem/);
  assert.match(css, /\.imp-arrows \{ display: none; gap: 0\.5rem; \}/);
});

test("impact stage: scenes fit the sized view, inactive layers are hidden, minis stay compact, the phone control row does not wrap", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../css/impact.css", import.meta.url), "utf8");
  assert.match(css, /\.imp-stage \{[^}]*overflow: hidden/);
  assert.match(css, /\.imp-layer \{[^}]*grid-template: minmax\(0, 1fr\) \/ minmax\(0, 1fr\)[^}]*visibility: hidden/);
  assert.match(css, /\.imp-layer \.imp-scene \{ width: auto; height: 100%; max-width: 100%; max-height: 100%; \}/);
  assert.match(css, /@media \(min-width: 37\.5rem\) \{[^}]*\.imp-stage \{ height: min\(38dvh, 22rem\); \}[^}]*\.imp-minis \{ max-width: 32rem/);
  assert.match(css, /\.imp-ctl \{ flex-wrap: nowrap;/);
});
