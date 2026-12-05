import { h } from "./dom.js";
import sources from "../data/sources.js";
import { resolveSources } from "./panel.js";

// A locale string marks the phrase a source supports with {cite:id} (or {cite:id,id} for several).
// The braces hold a colon, which the \w+ placeholders of i18n.js never match, so the token survives t().
const TOKEN = /\{cite:([A-Za-z0-9]+(?:,[A-Za-z0-9]+)*)\}/g;

export const hasCite = (text) => new RegExp(TOKEN.source).test(text);

// "A.{cite:a} B{cite:b,c}" -> ["A.", { ids: ["a"] }, " B", { ids: ["b", "c"] }]
export const parseCites = (text) => {
  const parts = [];
  let last = 0;
  for (const match of String(text).matchAll(TOKEN)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ ids: match[1].split(",") });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
};

const timers = new WeakMap();

// The page address is the router's, so the link never changes it: it moves focus and lights the target for a moment.
export const jumpTo = (id) => (event) => {
  event.preventDefault();
  const target = document.getElementById(id);
  if (!target) return;
  target.focus();
  clearTimeout(timers.get(target));
  target.classList.add("is-hit");
  timers.set(target, setTimeout(() => target.classList.remove("is-hit"), 1800));
};

let cards = 0;

// One per card (the notes sit beside the card, so numbering restarts at 1). `ids` is the card's source list: a marker
// for anything else is a mistake and throws. Render the card's text through text() in reading order, then ask for
// entries(): numbers follow first appearance, and sources the text never marks come last.
export const createCites = (ctx, ids) => {
  const card = `cite-${++cards}`;
  const listed = [...new Set(ids)];
  const numbers = new Map();
  const backs = new Map();
  const refId = (id) => `${card}-${id}`;
  const numberOf = (id) => {
    if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
    return numbers.get(id);
  };

  const link = (id) => {
    if (!Object.hasOwn(sources, id)) throw new Error(`unknown source id in a cite marker: ${id}`);
    if (!listed.includes(id)) throw new Error(`cite marker ${id} is not in this card's sources (${listed.join(", ")})`);
    const n = numberOf(id);
    const first = !backs.has(id);
    if (first) backs.set(id, `${refId(id)}-back`);
    return h("a", {
      href: `#${refId(id)}`,
      id: first ? backs.get(id) : null,
      "aria-label": ctx.t("ui.cite.ref", { n }),
      onclick: jumpTo(refId(id)),
    }, String(n));
  };

  const marker = (markerIds) => h("sup", { class: "cite" },
    markerIds.flatMap((id, i) => (i ? [h("span", { "aria-hidden": "true" }, ","), link(id)] : [link(id)])));

  const text = (value) => parseCites(value).map((part) => (typeof part === "string" ? part : marker(part.ids)));

  const entries = () => resolveSources(listed)
    .map((item) => ({ ...item, n: numberOf(item.id), refId: refId(item.id), backId: backs.get(item.id) ?? null }))
    .sort((a, b) => a.n - b.n);

  return { text, entries, marked: () => [...backs.keys()] };
};
