import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./fake-dom.js";

installDom();
const { parseMath, renderMath, mathText, formulasIn, plainMath, spokenMath, localNumber } = await import("../js/math.js");
const { default: problems } = await import("../data/problems.js");
const { default: sources } = await import("../data/sources.js");
const { LANGUAGES, loadLocale, translate } = await import("../js/i18n.js");
const { parseCites } = await import("../js/cite.js");
const { readFileSync } = await import("node:fs");

for (const code of LANGUAGES) await loadLocale(code);

const shape = (items) => items.map((n) => {
  switch (n.k) {
    case "num": case "id": case "fn": case "op": return n.v;
    case "group": return `(${shape(n.body).join(" ")})`;
    case "abs": return `|${shape(n.body).join(" ")}|`;
    case "sqrt": return `sqrt[${shape(n.body).join(" ")}]`;
    case "sup": return `${shape([n.base])}^[${shape(n.exp).join(" ")}]`;
    case "sub": return `${shape([n.base])}_[${shape(n.exp).join(" ")}]`;
    default: return "?";
  }
});

test("exp((log n)^O(1)) is a call whose argument is a power with an O(1) exponent", () => {
  assert.deepEqual(shape(parseMath("exp((log n)^O(1))")), ["exp", "((log n)^[O (1)])"]);
});

test("superscripts nest and bind to the atom before them", () => {
  assert.deepEqual(shape(parseMath("2^(n^2)")), ["2^[n^[2]]"]);
  assert.deepEqual(shape(parseMath("m^(1+o(1))")), ["m^[1 + o (1)]"]);
  assert.deepEqual(shape(parseMath("O(m log^(2/3) n)")), ["O", "(m log^[2 / 3] n)"]);
  assert.deepEqual(shape(parseMath("n^k · k^2")), ["n^[k]", "·", "k^[2]"]);
  assert.deepEqual(shape(parseMath("x_i")), ["x_[i]"]);
});

test("sqrt, absolute value, star, decimals and Greek words", () => {
  assert.deepEqual(shape(parseMath("sqrt(|V|) |E|")), ["sqrt[|V|]", "|E|"]);
  assert.deepEqual(shape(parseMath("O*(1.25284^k)")), ["O^[∗]", "(1.25284^[k])"]);
  assert.deepEqual(shape(parseMath("O(m α(m, n))")), ["O", "(m α (m , n))"]);
  assert.deepEqual(shape(parseMath("Õ((log N)^6)")), ["Õ", "((log N)^[6])"]);
  assert.deepEqual(shape(parseMath("n^(1-ε)")), ["n^[1 − ε]"]);
});

test("Otilde and Õ draw an O with a tilde accent; the factorial sign is a postfix operator", () => {
  for (const source of ["Otilde(n)", "Õ(n)"]) {
    const math = renderMath(source);
    const over = math.find((el) => el.tag === "mover")[0];
    assert.equal(over.attrs.accent, "true");
    assert.deepEqual(over.children.map((c) => c.textContent), ["O", "~"]);
    assert.equal(math.attrs["aria-label"], "soft O (n)");
  }
  assert.deepEqual(shape(parseMath("(n - 1)!/2")), ["(n − 1)", "!", "/", "2"]);
  const bang = renderMath("n!").find((el) => el.tag === "mo")[0];
  assert.equal(bang.textContent, "!");
  assert.equal(bang.attrs.form, "postfix");
  assert.equal(spokenMath("n!"), "n factorial");
});

test("a hyphen is drawn as a minus, juxtaposed letters are separate identifiers", () => {
  assert.deepEqual(shape(parseMath("O(nm)")), ["O", "(n m)"]);
});

test("bad input throws with the position", () => {
  for (const bad of ["", "O(", "n^", "n)", "a ? b", "|x", "sqrt n", "2 * 3", "^2", "n^(", "x__"]) {
    assert.throws(() => parseMath(bad), /^Error: math:/, JSON.stringify(bad));
  }
});

test("renderMath builds MathML nodes with a text fallback", () => {
  const math = renderMath("O(n^2)");
  assert.equal(math.tag, "math");
  assert.equal(math.attrs.display, "inline");
  assert.equal(math.attrs["aria-label"], "O (n to the 2)");
  const note = math.find((el) => el.tag === "annotation")[0];
  assert.equal(note.textContent, "O(n^2)");
  assert.ok(math.find((el) => el.tag === "msup").length === 1);
  assert.equal(spokenMath("m^(1+o(1))"), "m to the (1 plus o (1))");
  assert.equal(spokenMath("sqrt(|V|)"), "square root of absolute value of V");
});

test("a space in the source becomes an mspace, a tight run does not", () => {
  assert.equal(renderMath("n log n").find((el) => el.tag === "mspace").length, 2);
  assert.equal(renderMath("nm").find((el) => el.tag === "mspace").length, 0);
});

test("markup in a formula or its surrounding text is never parsed as HTML", () => {
  assert.throws(() => renderMath("<b>n</b>"));
  const parts = mathText("<img src=x onerror=alert(1)> {math:n^2} & <b>");
  assert.equal(parts[0], "<img src=x onerror=alert(1)> ");
  assert.equal(parts[2], " & <b>");
  const root = renderMath("n");
  assert.ok(!("innerHTML" in root) || root.innerHTML === undefined);
});

test("mathText and parseCites handle both tokens in one string", () => {
  assert.deepEqual(parseCites("a {math:n^2} b{cite:x1} {math:O(1)}"),
    ["a ", { math: "n^2" }, " b", { ids: ["x1"] }, " ", { math: "O(1)" }]);
  assert.deepEqual(formulasIn("{math:a} and {math:b^2}"), ["a", "b^2"]);
  assert.equal(plainMath("in time {math:O(n^2)} now"), "in time O(n^2) now");
});

test("every bound in data/problems.js parses", () => {
  const formulas = problems.filter((p) => p.bound).map((p) => p.bound);
  assert.ok(formulas.length >= 20);
  for (const f of formulas) assert.doesNotThrow(() => renderMath(f), f);
  assert.ok(!formulas.some((f) => /[²³⁰¹⁴-⁹ⁿᵏ√]/.test(f)), "bounds use the ASCII notation, not Unicode superscripts");
});

test("every formula in the locales and source titles parses", () => {
  let count = 0;
  const walk = (value) => {
    if (typeof value === "string") for (const f of formulasIn(value)) { renderMath(f); count += 1; }
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(sources);
  for (const lang of LANGUAGES) walk(translate(lang, "bounds")), walk(translate(lang, "problems")), walk(translate(lang, "timeline"));
  assert.ok(count > 20, `found ${count}`);
});

test("a formula token has the same formulas in every language, key by key", () => {
  const flat = (value, path = "", out = {}) => {
    if (typeof value === "string") { const f = formulasIn(value); if (f.length) out[path] = f; }
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flat(v, `${path}.${k}`, out);
    return out;
  };
  for (const root of ["bounds", "problems", "timeline", "twins", "cases", "impact"]) {
    const en = flat(translate("en", root));
    for (const lang of LANGUAGES) assert.deepEqual(flat(translate(lang, root)), en, `${lang} ${root}`);
  }
});

test("a source title keeps its formula as plain text for the tooltip", () => {
  assert.equal(plainMath(sources.beigel2005.title), "3-coloring in time O(1.3289^n)");
});

test("the CSP stays self-only: no inline style in math.js", () => {
  assert.doesNotMatch(readFileSync(new URL("../js/math.js", import.meta.url), "utf8"), /style|innerHTML/);
});

test("numbers take the locale's decimal mark, the source keeps the point", () => {
  const marks = (lang) => renderMath("O(1.308^n)", lang).find((el) => el.tag === "mn").map((el) => el.textContent);
  assert.deepEqual(marks("en"), ["1.308"]);
  assert.deepEqual(marks("pt"), ["1,308"]);
  assert.deepEqual(marks("es"), ["1,308"]);
  assert.equal(renderMath("1.308^n", "pt").find((el) => el.tag === "annotation")[0].textContent, "1.308^n");
  assert.equal(spokenMath("1.5^n", "es"), "1,5 to the n");
  assert.equal(localNumber("12", "pt"), "12");
  const parts = mathText("limite {math:O(n^3.5 · L)}", "pt");
  assert.deepEqual(parts[1].find((el) => el.tag === "mn").map((el) => el.textContent), ["3,5"]);
});

test("the new panel bounds parse and read as plain notation", () => {
  for (const f of ["O(2^n · n · m)", "(log n)^(c·n)", "2^((log n)^c)", "O(n^3.5 · L)", "O(m^(1+ε))", "O(m · (log n)^(2/3))", "O((log N)^7)", "O(1.732^n)", "O(1.25284^k)"]) {
    assert.doesNotThrow(() => renderMath(f), f);
  }
});
