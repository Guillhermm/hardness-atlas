import { h } from "./dom.js";
import sources from "../data/sources.js";
import { resolveSources } from "./panel.js";
import { MATH_PATTERN, renderMath } from "./math.js";

// A locale string marks the phrase a source supports with {cite:id} (or {cite:id,id} for several).
// The braces hold a colon, which the \w+ placeholders of i18n.js never match, so the token survives t().
const CITE = "\\{cite:([A-Za-z0-9]+(?:,[A-Za-z0-9]+)*)\\}";
// A {math:...} formula can share the string; js/math.js owns its notation.
const TOKEN = new RegExp(`${CITE}|${MATH_PATTERN}`, "g");

export const hasCite = (text) => new RegExp(CITE).test(text);

// "A.{cite:a} B{cite:b,c}" -> ["A.", { ids: ["a"] }, " B", { ids: ["b", "c"] }]; "{math:n^2}" -> { math: "n^2" }
export const parseCites = (text) => {
  const parts = [];
  let last = 0;
  for (const match of String(text).matchAll(TOKEN)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(match[1] === undefined ? { math: match[2] } : { ids: match[1].split(",") });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
};

const timers = new WeakMap();

// What sticks to the top of the window and would hide the target: the header, and on a phone the Impact stage, which
// is only stuck while the journey is on screen but will be by the time the scroll lands inside it.
const stickyClearance = (target) => {
  let bottom = 0;
  const topbar = document.querySelector?.(".topbar");
  if (topbar) bottom = topbar.getBoundingClientRect().bottom;
  const stage = document.querySelector?.(".imp-stage");
  if (stage && target.closest?.(".imp-journey") && stage.getBoundingClientRect().width > (globalThis.innerWidth ?? 0) * 0.6) {
    bottom = Math.max(bottom, (parseFloat(getComputedStyle(stage).top) || 0) + stage.offsetHeight);
  }
  return bottom;
};

// The panel's own scroll box, when the target sits in one (the page scrolls everywhere else).
const scroller = (target) => {
  for (let el = target.parentElement; el; el = el.parentElement) {
    if (el.classList?.contains("panel-in")) return el;
  }
  return null;
};

// The page address is the router's, so the link never changes it: it opens any closed "Learn more" around the target,
// moves focus, scrolls clear of what sticks to the top, and lights the target for a moment.
export const jumpTo = (id) => (event) => {
  event.preventDefault();
  const target = document.getElementById(id);
  if (!target) return;
  for (let box = target.closest?.("details"); box; box = box.parentElement?.closest("details")) box.open = true;
  target.focus({ preventScroll: true });
  const top = target.getBoundingClientRect().top;
  const box = scroller(target);
  const calm = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (box) {
    // The map panel scrolls on its own, so the page must stay where it is.
    const { top: boxTop, bottom: boxBottom } = box.getBoundingClientRect();
    if (top < boxTop + 16 || top > boxBottom - 16) box.scrollBy?.({ top: top - boxTop - 24, behavior: calm ? "auto" : "smooth" });
  } else {
    const clear = stickyClearance(target) + 16;
    if (top < clear || top > (globalThis.innerHeight ?? Infinity) - 16) globalThis.scrollBy?.({ top: top - clear - 8, behavior: calm ? "auto" : "smooth" });
  }
  clearTimeout(timers.get(target));
  target.classList.add("is-hit");
  timers.set(target, setTimeout(() => target.classList.remove("is-hit"), 1800));
};

let cards = 0;

// One per scope that shows its own References: a view page (every card's text, numbers running through the page, a
// source keeps one number however often it is cited) or a block in a dialog or panel. `ids` is that scope's source
// list: a marker for anything else is a mistake and throws. Render the text through text() in reading order, then ask
// for entries(): numbers follow first appearance, and sources the text never marks come last.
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

  const text = (value) => parseCites(value).map((part) => (typeof part === "string" ? part : part.math === undefined ? marker(part.ids) : renderMath(part.math, ctx.lang)));

  const entries = () => resolveSources(listed)
    .map((item) => ({ ...item, n: numberOf(item.id), refId: refId(item.id), backId: backs.get(item.id) ?? null }))
    .sort((a, b) => a.n - b.n);

  return { text, entries, marked: () => [...backs.keys()] };
};

export const unionIds = (...lists) => [...new Set(lists.flat())];
