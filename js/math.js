// Formulas are written in a plain ASCII-friendly notation and drawn as native MathML (no library, nothing parsed as HTML).
//   numbers 12 1.308 | letters n m k W | words log exp poly sqrt O o | Otilde (drawn Õ, O with a tilde over it) α ε | operators + - · / , !
//   parentheses, |x|, x^y and x_y (y is a (group), a number, a letter, or a word with its (call)), O* for the star.
// Whitespace is meaningful: "n log n" is spaced, "nm" is not. Anything else throws, so a typo in the data fails a test.

const MATHML = "http://www.w3.org/1998/Math/MathML";

// Longest first, so "poly" is never read as p-o-l-y.
const WORDS = ["Otilde", "poly", "sqrt", "log", "exp", "Õ", "O", "o", "α"];
const OPERATORS = { "+": "+", "-": "−", "−": "−", "·": "·", "/": "/", ",": ",", "!": "!" };
// A slash between two operands is a division, so it takes no infix padding.
const OP_ATTRS = { "!": { form: "postfix" }, "/": { form: "infix", lspace: "0", rspace: "0" } };
const SOFT_O = ["Otilde", "Õ"];

// The braces hold a colon, which the \w+ placeholders of i18n.js never match, so the token survives t().
export const MATH_PATTERN = "\\{math:([^{}]+)\\}";

const tokenize = (source) => {
  const tokens = [];
  let i = 0;
  let space = false;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { space = true; i += 1; continue; }
    const at = { space, pos: i };
    space = false;
    const number = /^\d+(\.\d+)?/.exec(source.slice(i));
    if (number) { tokens.push({ ...at, type: "num", value: number[0] }); i += number[0].length; continue; }
    const word = WORDS.find((w) => source.startsWith(w, i));
    if (word) { tokens.push({ ...at, type: "word", value: word }); i += word.length; continue; }
    if (/\p{L}/u.test(ch)) { tokens.push({ ...at, type: "id", value: ch }); i += 1; continue; }
    if (Object.hasOwn(OPERATORS, ch)) { tokens.push({ ...at, type: "op", value: OPERATORS[ch] }); i += 1; continue; }
    const punct = { "(": "open", ")": "close", "|": "bar", "^": "sup", _: "sub", "*": "star" }[ch];
    if (punct) { tokens.push({ ...at, type: punct, value: ch }); i += 1; continue; }
    throw new Error(`math: unexpected "${ch}" at ${i} in "${source}"`);
  }
  return tokens;
};

export const parseMath = (source) => {
  const tokens = tokenize(String(source));
  let p = 0;
  const fail = (message) => {
    const tok = tokens[p];
    throw new Error(`math: ${message} at ${tok ? tok.pos : source.length} in "${source}"`);
  };
  const peek = () => tokens[p];
  const eat = (type) => {
    if (peek()?.type !== type) fail(`expected ${type}`);
    return tokens[p++];
  };

  // Items of one level, up to a closing parenthesis or bar (left for the caller) or the end.
  const sequence = (stop) => {
    const items = [];
    for (;;) {
      const tok = peek();
      if (!tok || tok.type === "close" || (tok.type === "bar" && stop === "bar")) break;
      items.push(item());
    }
    if (!items.length) fail("empty expression");
    return items;
  };

  const group = () => {
    eat("open");
    const body = sequence("close");
    eat("close");
    return { k: "group", body };
  };

  // The exponent or subscript: a (group) without its parentheses, or one token (a word keeps a tight "(call)").
  const script = () => {
    const tok = peek();
    if (!tok) fail("missing exponent");
    if (tok.type === "open") {
      p += 1;
      const body = sequence("close");
      eat("close");
      return body;
    }
    if (tok.type === "num") { p += 1; return [{ k: "num", v: tok.value }]; }
    if (tok.type === "id") { p += 1; return [{ k: "id", v: tok.value }]; }
    if (tok.type === "word" && tok.value !== "sqrt") {
      p += 1;
      const node = { k: "fn", v: tok.value };
      return peek()?.type === "open" && !peek().space ? [node, group()] : [node];
    }
    return fail("bad exponent");
  };

  const atom = () => {
    const tok = peek();
    switch (tok.type) {
      case "num": p += 1; return { k: "num", v: tok.value };
      case "id": p += 1; return { k: "id", v: tok.value };
      case "word":
        p += 1;
        if (tok.value === "sqrt") {
          if (peek()?.type !== "open") fail("sqrt needs a (group)");
          return { k: "sqrt", body: group().body };
        }
        return { k: "fn", v: tok.value };
      case "open": return group();
      case "bar": {
        p += 1;
        const body = sequence("bar");
        eat("bar");
        return { k: "abs", body };
      }
      default: return fail(`unexpected ${tok.value}`);
    }
  };

  const item = () => {
    const first = peek();
    if (first.type === "op") { p += 1; return { k: "op", v: first.value, space: first.space }; }
    let node = atom();
    node.space = first.space;
    for (;;) {
      const next = peek();
      if (next?.type === "sup" || next?.type === "sub") {
        p += 1;
        node = { k: next.type, base: node, exp: script(), space: first.space };
      } else if (next?.type === "star" && (node.k === "fn" || node.k === "id")) {
        p += 1;
        node = { k: "sup", base: node, exp: [{ k: "op", v: "∗" }], space: first.space };
      } else break;
    }
    return node;
  };

  const items = sequence("end");
  if (p < tokens.length) fail("unbalanced )");
  return items;
};

const node = (name, attrs = {}, ...children) => {
  const el = document.createElementNS(MATHML, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.append(...children);
  return el;
};

const text = (name, value, attrs) => {
  const el = node(name, attrs);
  el.textContent = value;
  return el;
};

const row = (items) => (items.length === 1 ? items[0] : node("mrow", {}, ...items));
const fence = (value) => text("mo", value, { fence: "true", stretchy: "false" });

// pt and es write 1,308, en writes 1.308. The source notation always uses the point.
export const localNumber = (value, lang = "en") => {
  const mark = new Intl.NumberFormat(lang).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  return String(value).replace(".", mark);
};

const build = (items, lang) => {
  const out = [];
  items.forEach((n, i) => {
    if (i && n.k !== "op" && items[i - 1].k !== "op" && n.space) out.push(node("mspace", { width: "0.2em" }));
    out.push(draw(n, lang));
  });
  return out;
};

const draw = (n, lang) => {
  switch (n.k) {
    case "num": return text("mn", localNumber(n.v, lang));
    case "id": return text("mi", n.v);
    case "fn":
      if (SOFT_O.includes(n.v)) return node("mover", { accent: "true" }, text("mi", "O", { mathvariant: "normal" }), text("mo", "~"));
      return text("mi", n.v, { mathvariant: "normal" });
    case "op": return text("mo", n.v, OP_ATTRS[n.v] ?? {});
    case "group": return node("mrow", {}, fence("("), ...build(n.body, lang), fence(")"));
    case "abs": return node("mrow", {}, fence("|"), ...build(n.body, lang), fence("|"));
    case "sqrt": return node("msqrt", {}, ...build(n.body, lang));
    case "sup": return node("msup", {}, draw(n.base, lang), row(build(n.exp, lang)));
    case "sub": return node("msub", {}, draw(n.base, lang), row(build(n.exp, lang)));
    default: throw new Error(`math: cannot draw ${n.k}`);
  }
};

// What a screen reader gets in aria-label, since support for MathML itself is uneven.
const SPOKEN_OPS = { "+": "plus", "−": "minus", "·": "times", "/": "over", ",": "comma", "∗": "star", "!": "factorial" };

const sayScript = (exp, lang) => (exp.length > 1 ? `(${say(exp, lang)})` : say(exp, lang));

const say = (items, lang) => items.map((n) => {
  switch (n.k) {
    case "num": return localNumber(n.v, lang);
    case "id": return n.v;
    case "fn": return SOFT_O.includes(n.v) ? "soft O" : n.v;
    case "op": return SPOKEN_OPS[n.v] ?? n.v;
    case "group": return `(${say(n.body, lang)})`;
    case "abs": return `absolute value of ${say(n.body, lang)}`;
    case "sqrt": return `square root of ${say(n.body, lang)}`;
    case "sup": return `${say([n.base], lang)} to the ${sayScript(n.exp, lang)}`;
    case "sub": return `${say([n.base], lang)} sub ${sayScript(n.exp, lang)}`;
    default: return "";
  }
}).join(" ");

export const spokenMath = (source, lang) => say(parseMath(source), lang);

// One inline <math> for one formula. Throws on a formula it cannot parse.
export const renderMath = (source, lang = "en") => {
  const items = parseMath(source);
  return node("math", { display: "inline", class: "formula", "aria-label": say(items, lang) },
    node("semantics", {}, node("mrow", {}, ...build(items, lang)), text("annotation", String(source), { encoding: "text/plain" })));
};

// "A {math:O(n^2)} B" -> ["A ", <math>, " B"]
export const mathText = (value, lang = "en") => {
  const parts = [];
  let last = 0;
  for (const match of String(value).matchAll(new RegExp(MATH_PATTERN, "g"))) {
    if (match.index > last) parts.push(value.slice(last, match.index));
    parts.push(renderMath(match[1], lang));
    last = match.index + match[0].length;
  }
  if (last < value.length) parts.push(value.slice(last));
  return parts;
};

export const formulasIn = (value) => [...String(value).matchAll(new RegExp(MATH_PATTERN, "g"))].map((m) => m[1]);

// For a tooltip or a title attribute, which cannot hold MathML.
export const plainMath = (value) => String(value).replace(new RegExp(MATH_PATTERN, "g"), "$1");
