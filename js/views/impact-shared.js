import { h, svg } from "../dom.js";
import { DOMAINS, sourcesOf } from "../../data/impact.js";
import { createCites } from "../cite.js";
import { sourceLine } from "./plate.js";

export const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Every sentence carries the id of the claim row it rests on, so the page can be checked against the research table.
export const claim = (row, text) => h("span", { "data-claim": row }, text);

// The sentences of one block, as spans joined by spaces. Each slot's copy sits under impact.text.<slot>.
export const prose = (t, pairs, cites) => pairs.flatMap(([slot, row], i) => {
  const span = claim(row, cites.text(t(`impact.text.${slot}`)));
  return i ? [" ", span] : [span];
});

// The card's native disclosure. The summary is a real button for the keyboard; the body holds the qualifications and technical terms.
export const learnMore = (t, ...parts) => h("details", { class: "imp-more" },
  h("summary", {}, t("ui.impact.more")),
  h("div", { class: "imp-more-body" }, parts.flat(2)));

// The footnotes of a card: every source the claims in its blocks rest on. Render the card's text through
// cites.text() (prose does) before building its References line.
export const citesFor = (ctx, ...blocks) => createCites(ctx, sourcesOf(blocks.flat()));
export const referencesFor = (ctx, cites) => sourceLine(ctx, cites);

const FIELD = Array.from({ length: 12 * 6 }, (_, i) => ({ x: 14 + (i % 12) * 19.5, y: 14 + Math.floor(i / 12) * 19 }));
const KEY_AT = 44;

const lock = () => svg("g", { class: "sc-lock" },
  svg("g", { class: "sc-field" }, FIELD.map((d, i) => (i === KEY_AT ? null : svg("circle", { cx: d.x, cy: d.y, r: 1.7 })))),
  svg("circle", { class: "sc-key", cx: FIELD[KEY_AT].x, cy: FIELD[KEY_AT].y, r: 3.2 }),
  svg("path", { class: "sc-beam", d: `M${FIELD[KEY_AT].x} ${FIELD[KEY_AT].y}L120 100`, pathLength: 1 }),
  svg("g", { class: "sc-shackle" }, svg("path", { d: "M99 76V58a21 21 0 0 1 42 0V76" })),
  svg("rect", { class: "sc-body", x: 88, y: 76, width: 64, height: 50, rx: 3 }),
  svg("circle", { class: "sc-hole", cx: 120, cy: 98, r: 5 }),
  svg("path", { class: "sc-hole", d: "M120 100v12" }),
  svg("g", { class: "sc-pk" },
    svg("rect", { x: 172, y: 100, width: 34, height: 26, rx: 2 }),
    svg("path", { d: "M180 100V92a9 9 0 0 1 18 0V100" })));

const CITIES = [[30, 40], [95, 22], [170, 42], [208, 108], [128, 134], [48, 116]];
const TANGLED = [0, 2, 5, 3, 1, 4].map((i) => CITIES[i]);
const route = (pts, close = true) => `M${pts.map((p) => p.join(" ")).join("L")}${close ? "Z" : ""}`;

const routes = () => svg("g", { class: "sc-routes" },
  svg("path", { class: "sc-tangle", d: route(TANGLED) }),
  svg("path", { class: "sc-loop", d: route(CITIES), pathLength: 1 }),
  CITIES.map(([cx, cy]) => svg("circle", { class: "sc-city", cx, cy, r: 6 })));

const BARS = [150, 120, 138, 100, 130, 84];
const proofs = () => svg("g", { class: "sc-proofs" },
  svg("rect", { class: "sc-page", x: 52, y: 10, width: 136, height: 140, rx: 2 }),
  BARS.map((w, i) => {
    const bar = svg("rect", { class: "sc-line", x: 66, y: 28 + i * 17, width: w * 0.72, height: 6, rx: 1 });
    bar.style.setProperty("--d", String(i * 0.2));
    return bar;
  }),
  svg("text", { class: "sc-q", x: 120, y: 142, "text-anchor": "middle", "font-size": 34 }, "?"),
  svg("rect", { class: "sc-qed", x: 161, y: 126, width: 14, height: 14 }));

const PTS = [[26, 112], [50, 92], [74, 102], [98, 72], [122, 84], [146, 54], [170, 62], [194, 34], [214, 40]];
const learning = () => svg("g", { class: "sc-learning" },
  svg("path", { class: "sc-axis", d: "M16 140H224M16 140V16" }),
  svg("path", { class: "sc-wiggle", d: "M26 112C34 60 42 130 50 92S66 140 74 102S90 36 98 72S114 118 122 84S138 22 146 54S162 98 170 62S186 6 194 34S206 70 214 40" }),
  svg("path", { class: "sc-fit", d: "M20 124L222 28", pathLength: 1 }),
  PTS.map(([cx, cy]) => svg("circle", { class: "sc-pt", cx, cy, r: 3.6 })));

const ART = { crypto: lock, routes, proofs, learning };

// One drawing per domain. It reads the custom property --flip from its ancestors: 0 is the hard world, 1 the easy one.
export const scene = (domain, label) => {
  if (!DOMAINS.includes(domain)) throw new Error(`unknown domain: ${domain}`);
  return svg("svg", { class: `imp-scene sc-${domain}`, viewBox: "0 0 240 160", role: label ? "img" : null, "aria-label": label || null, "aria-hidden": label ? null : "true", focusable: "false" }, ART[domain]());
};

export const clamp01 = (n) => Math.min(1, Math.max(0, n));
