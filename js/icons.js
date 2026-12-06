import { svg } from "./dom.js";

// The X every close button uses (panel, dialogs), so they match.
export const closeIcon = () => svg("svg", { viewBox: "0 0 24 24", class: "ico", "aria-hidden": "true" }, svg("path", { d: "M6 6l12 12M18 6L6 18" }));

// Icon specs on a 24 x 24 grid. p: paths ("#" prefix = filled), d: dashed paths, c: circles [cx, cy, r, fill 1|2|0], t: text, sw: stroke width class from css/atlas.css.
export const ICONS = {
  sort: { p: ["M5 20v-5", "M10 20v-8", "M15 20v-11", "M20 20v-15"], sw: "sw-2-6" },
  spath: { p: ["M4.5 19.5C9 19.5 8 12 12 12s3-7.5 7.5-7.5"], c: [[4.5, 19.5, 2], [19.5, 4.5, 2]] },
  lpath: { p: ["M4.5 19.5V13.5H10V8H15V14H19.5V4.5"], c: [[4.5, 19.5, 2], [19.5, 4.5, 2]] },
  tree: { p: ["M12 5L6.5 12M12 5L17.5 12M6.5 12L4.5 19M6.5 12L9.5 19M17.5 12V19"], c: [[12, 5], [6.5, 12], [17.5, 12], [4.5, 19], [9.5, 19], [17.5, 19]] },
  match: { p: ["M6 6H18", "M6 12L18 18", "M6 18L18 12"], c: [[6, 6], [18, 6], [6, 12], [18, 12], [6, 18], [18, 18]] },
  match3: { p: ["M4 6L12 4L20 7Z", "M4 13L12 11L20 13Z", "M4 20L12 18L20 19Z"], c: [[4, 6, 1.3], [12, 4, 1.3], [20, 7, 1.3], [4, 13, 1.3], [12, 11, 1.3], [20, 13, 1.3], [4, 20, 1.3], [12, 18, 1.3], [20, 19, 1.3]] },
  house: { p: ["M6 20V11L12 4.5L18 11V20Z", "M6 11H18", "M6 11L18 20", "M18 11L6 20"] },
  dodeca: { p: ["M12 3L20.6 9.2L17.3 19.3H6.7L3.4 9.2Z", "M12 8L15.8 10.8L14.4 15.2H9.6L8.2 10.8Z", "M12 3V8M20.6 9.2L15.8 10.8M17.3 19.3L14.4 15.2M6.7 19.3L9.6 15.2M3.4 9.2L8.2 10.8"] },
  sat: { t: "∧∨" }, sat2: { t: "2∧" }, sat3: { t: "3∧" },
  col2: { p: ["M9.6 12H14.4"], c: [[6, 12, 3.6, 1], [18, 12, 3.6, 0]] },
  col3: { p: ["M12 5.5L5.5 17.5H18.5Z"], c: [[12, 5.5, 3.2, 1], [5.5, 17.5, 3.2, 0], [18.5, 17.5, 3.2, 2]] },
  mincut: { p: ["M5 7L8 13L4 17Z", "M16 7L20 12L16 17Z", "M8 13L16 12"], d: ["M12 3V21"], c: [[5, 7, 1.4], [8, 13, 1.4], [4, 17, 1.4], [16, 7, 1.4], [20, 12, 1.4], [16, 17, 1.4]] },
  maxcut: { p: ["M5 6L19 12M5 6L19 18M5 12L19 6M5 12L19 18M5 18L19 6M5 18L19 12"], d: ["M12 3V21"], c: [[5, 6, 1.4], [5, 12, 1.4], [5, 18, 1.4], [19, 6, 1.4], [19, 12, 1.4], [19, 18, 1.4]], sw: "sw-1-1" },
  prime: { t: "17" }, factor: { t: "3·5" }, iso: { t: "≅" }, dlog: { t: "log" }, sum: { t: "Σ" }, halt: { t: "∞" },
  lp: { p: ["M5 18L6.5 8L14 4.5L20 11L16 19Z", "M10 14L17 6.5"], c: [[17, 6.5, 1.8]] },
  ip: { p: ["M5 18L6.5 8L14 4.5L20 11L16 19Z"], c: [[9, 10, 1.1], [12, 10, 1.1], [15, 10, 1.1], [9, 14, 1.1], [12, 14, 1.1], [15, 14, 1.1]] },
  clique: { p: ["M5 5H19V19H5Z", "M5 5L19 19", "M19 5L5 19"], c: [[5, 5], [19, 5], [19, 19], [5, 19]] },
  cover: { p: ["M4 18L9 8L15 16L20 6", "M9 8L20 6"], c: [[4, 18, 1.6, 1], [9, 8, 3, 0], [15, 16, 3, 0], [20, 6, 1.6, 1]] },
  sudoku: { p: ["M4 4H20V20H4Z", "M9.33 4V20", "M14.67 4V20", "M4 9.33H20", "M4 14.67H20"], c: [[6.7, 6.7, 1.2], [12, 12, 1.2], [17.3, 17.3, 1.2], [17.3, 6.7, 1.2]] },
  mine: { p: ["M12 3v4", "M12 17v4", "M3 12h4", "M17 12h4", "M5.6 5.6l2.8 2.8", "M15.6 15.6l2.8 2.8", "M18.4 5.6l-2.8 2.8", "M8.4 15.6l-2.8 2.8"], c: [[12, 12, 4.4, 1]] },
  tetris: { p: ["#M4 15H9V20H4Z", "#M9.5 15H14.5V20H9.5Z", "#M9.5 9.5H14.5V14.5H9.5Z", "M15 15H20V20H15Z", "M15 4H20V9H15Z", "M15 9.5H20V14.5H15Z"] },
  chess: { p: ["M4 4H20V20H4Z", "#M4 4H8V8H4ZM12 4H16V8H12ZM8 8H12V12H8ZM16 8H20V12H16ZM4 12H8V16H4ZM12 12H16V16H12ZM8 16H12V20H8ZM16 16H20V20H16Z"] },
  go: { p: ["M4 6H20", "M4 12H20", "M4 18H20", "M6 4V20", "M12 4V20", "M18 4V20"], c: [[12, 12, 2.8, 1], [6, 6, 2.8, 1], [18, 12, 2.8, 0], [12, 18, 2.8, 0]], sw: "sw-1" },
  route: { p: ["M5 7L12 4L19 9L16 19L7 17Z"], c: [[5, 7], [12, 4], [19, 9], [16, 19], [7, 17]] },
  routeopt: { p: ["M5 7L12 4L19 9L16 19L7 17Z"], d: ["M5 7L16 19M12 4L7 17"], c: [[5, 7], [12, 4], [19, 9], [16, 19], [7, 17]] },
  vrp: { p: ["M12 12L5 5L3.5 13Z", "M12 12L19 4.5L21 13L16 19.5Z", "#M10.4 10.4H13.6V13.6H10.4Z"], c: [[5, 5, 1.5], [3.5, 13, 1.5], [19, 4.5, 1.5], [21, 13, 1.5], [16, 19.5, 1.5]] },
  bag: { p: ["M8 8V6a4 4 0 0 1 8 0v2", "M5 8h14l-1.2 12H6.2z", "M9 13h6"] },
};

// "#"-prefixed paths are filled, circles are [cx, cy, r, fill mode]; the stroke width class goes on the group.
export const drawIcon = (spec, parent) => {
  const g = svg("g", { transform: "scale(1.05) translate(-12 -12)", class: spec.sw });
  for (const d of spec.p ?? []) {
    const filled = d.startsWith("#");
    g.append(svg("path", { d: filled ? d.slice(1) : d, class: filled ? "ifill" : "istroke" }));
  }
  for (const d of spec.d ?? []) g.append(svg("path", { d, class: "idash" }));
  for (const [cx, cy, r = 1.7, fill = 1] of spec.c ?? []) {
    g.append(svg("circle", { cx, cy, r, class: fill === 1 ? "ifill" : fill === 2 ? "ihalf" : "isurf" }));
  }
  if (spec.t) g.append(svg("use", { href: `#${glyphId(spec.t)}` }));
  parent.append(g);
};

// A glyph such as "17" or "log" is drawn through <use>, so it is not text inside the icon's button: otherwise
// it joins the button's visible text and its accessible name would have to read "17Primality".
const glyphs = new Map();
let glyphDefs = null;
const glyphId = (text) => {
  if (glyphs.has(text)) return glyphs.get(text);
  const id = `glyph-${glyphs.size}`;
  glyphs.set(text, id);
  if (!glyphDefs?.isConnected) {
    glyphDefs = svg("svg", { class: "glyph-defs", width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    document.body.append(glyphDefs);
    for (const [t, i] of glyphs) if (i !== id) glyphDefs.append(glyphSymbol(t, i));
  }
  glyphDefs.append(glyphSymbol(text, id));
  return id;
};
const glyphSymbol = (text, id) =>
  svg("symbol", { id, viewBox: "0 0 24 24", width: 24, height: 24, overflow: "visible" }, svg("text", { x: 12, y: 12.5, class: "itext" }, text));
