import problems from "../data/problems.js";
import { LAYOUTS } from "../data/layouts.js";

// The map switches to the portrait drawing when its box is narrower than PORTRAIT_REM and back to the landscape one
// once it is at least LANDSCAPE_REM wide; the gap between the two keeps a box resting on the line from flip-flopping.
export const PORTRAIT_REM = 40;
export const LANDSCAPE_REM = 41;

export const pickLayout = (widthPx, remPx, current = "landscape") => {
  if (!(widthPx > 0) || !(remPx > 0)) return current;
  const rem = widthPx / remPx;
  if (rem < PORTRAIT_REM) return "portrait";
  if (rem >= LANDSCAPE_REM) return "landscape";
  return current;
};

// The portrait drawing may not grow past this scale; a wider box shows more graph paper at the sides instead.
export const PORTRAIT_MAX_SCALE = 1.15;

// The viewBox of a layout for a box of the given width. Portrait: full height, widened and centered when the box is wide.
export const portraitViewBox = (widthPx) => {
  const { width, height } = LAYOUTS.portrait;
  const vw = widthPx > 0 ? Math.max(width, widthPx / PORTRAIT_MAX_SCALE) : width;
  const r = (n) => Math.round(n * 100) / 100;
  return `${r((width - vw) / 2)} 0 ${r(vw)} ${height}`;
};

// Attributes of a region shape and the SVG element that draws it.
export const shapeTag = (shape) => (shape.kind === "ellipse" ? "ellipse" : "rect");
export const shapeAttrs = ({ kind, ...attrs }) => attrs;

export const contains = (shape, x, y) => {
  if (shape.kind === "ellipse") return ((x - shape.cx) / shape.rx) ** 2 + ((y - shape.cy) / shape.ry) ** 2 <= 1;
  const dx = Math.max(Math.abs(x - (shape.x + shape.width / 2)) - (shape.width / 2 - shape.rx), 0);
  const dy = Math.max(Math.abs(y - (shape.y + shape.height / 2)) - (shape.height / 2 - shape.rx), 0);
  return dx * dx + dy * dy <= shape.rx * shape.rx;
};

const ring = (x, y, r) => Array.from({ length: 24 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);

// The icon's disc, not just its center, sits inside the shape (or entirely outside it).
export const discInside = (shape, x, y, r) => contains(shape, x, y) && ring(x, y, r).every(([px, py]) => contains(shape, px, py));
export const discOutside = (shape, x, y, r) => !contains(shape, x, y) && ring(x, y, r).every(([px, py]) => !contains(shape, px, py));

// Does the problem's disc (radius r) sit in its own region of the layout?
export const regionFits = (layout, problem, r = 0) => {
  const [x, y] = layout.pos[problem.id];
  const { p, gray, np, nph, undec } = layout.shapes;
  if (problem.undecidable) return discInside(undec, x, y, r);
  if (problem.cls === "p") return discInside(p, x, y, r);
  if (problem.cls === "gray") return discInside(gray, x, y, r);
  if (problem.cls === "npc") return discInside(nph, x, y, r) && discInside(np, x, y, r) && discOutside(gray, x, y, r) && discOutside(undec, x, y, r);
  return discInside(nph, x, y, r) && discOutside(np, x, y, r) && discOutside(undec, x, y, r);
};

export const allFit = (layout, r = 0) => problems.filter((p) => !regionFits(layout, p, r)).map((p) => p.id);
