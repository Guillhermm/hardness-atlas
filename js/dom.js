const NS = "http://www.w3.org/2000/svg";

// The page CSP has no unsafe-inline, so a style attribute or a string handler is silently dropped. Fail early instead.
const assertNoInline = (attrs) => {
  if ("style" in attrs) throw new Error("style attributes are blocked by the CSP; use a class or el.style.setProperty()");
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    const handler = /^on/i.test(name);
    if (handler && typeof value !== "function") throw new Error(`${name} must be a function: inline handlers are blocked by the CSP`);
    if (!handler && typeof value === "function") throw new Error(`${name} is not an on* attribute and cannot take a function`);
  }
};

const apply = (node, attrs, children) => {
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === "function") node.addEventListener(name.slice(2).toLowerCase(), value);
    else node.setAttribute(name, value === true ? "" : String(value));
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

// Builds HTML nodes. Strings become text nodes; `onclick`-style attributes become listeners.
export const h = (tag, attrs = {}, ...children) => {
  assertNoInline(attrs);
  return apply(document.createElement(tag), attrs, children);
};

export const svg = (tag, attrs = {}, ...children) => {
  assertNoInline(attrs);
  return apply(document.createElementNS(NS, tag), attrs, children);
};
