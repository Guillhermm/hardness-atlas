// The map's camera: a view is {x, y, z}, the corner of the visible rectangle in drawing units and its zoom. The
// rectangle always keeps the drawing's own aspect, so changing it changes the viewBox and never the box's height.
export const CONTENT = { w: 1000, h: 640 };

// Below STACK_REM the side panel no longer fits beside the map (it would leave it under 36rem) and becomes a sheet;
// below ZOOM_REM the whole drawing is fitted to the box width and the zoom controls appear.
export const STACK_REM = 59;
export const ZOOM_REM = 44;

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 1.5;
export const DRAG_PX = 6;
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_PX = 30;
export const ZOOM_MS = 350;
export const FIT = Object.freeze({ x: 0, y: 0, z: 1 });

// Widths come from the map's container, the same box the stylesheet's container queries read.
export const layoutMode = (hostWidth, rem = 16) => ({
  stacked: hostWidth < STACK_REM * rem,
  zoom: hostWidth < ZOOM_REM * rem,
});

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const viewSize = (z) => ({ w: CONTENT.w / z, h: CONTENT.h / z });

export const clampView = ({ x, y, z }) => {
  const zoom = clamp(z, ZOOM_MIN, ZOOM_MAX);
  const { w, h } = viewSize(zoom);
  return { x: clamp(x, 0, CONTENT.w - w), y: clamp(y, 0, CONTENT.h - h), z: zoom };
};

export const viewBoxOf = (view) => {
  const { w, h } = viewSize(view.z);
  const r = (n) => Math.round(n * 100) / 100;
  return `${r(view.x)} ${r(view.y)} ${r(w)} ${r(h)}`;
};

export const isFit = (view) => view.z <= ZOOM_MIN;
export const canZoomIn = (view) => view.z < ZOOM_MAX - 1e-9;
export const canZoomOut = (view) => view.z > ZOOM_MIN + 1e-9;

// Zoom to z so that the drawing point now under `anchor` (a fraction of the visible rectangle, 0 to 1 each way) ends up
// under `target`. Buttons zoom about the center (anchor = target); a pinch moves its midpoint, so target differs.
export const zoomTo = (view, z, anchor = { x: 0.5, y: 0.5 }, target = anchor) => {
  const next = clamp(z, ZOOM_MIN, ZOOM_MAX);
  const from = viewSize(view.z);
  const to = viewSize(next);
  const px = view.x + anchor.x * from.w;
  const py = view.y + anchor.y * from.h;
  return clampView({ x: px - target.x * to.w, y: py - target.y * to.h, z: next });
};

// Moves the visible rectangle by (dx, dy) drawing units.
export const panBy = (view, dx, dy) => clampView({ ...view, x: view.x + dx, y: view.y + dy });

// Keeps every point visible with `pad` units around it: a pan when the points fit at this zoom, a zoom out when they
// do not, and the view itself when they are already in. Never zooms in.
export const revealPoints = (view, points, pad = 50) => {
  if (!points.length) return view;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) - pad;
  const x1 = Math.max(...xs) + pad;
  const y0 = Math.min(...ys) - pad;
  const y1 = Math.max(...ys) + pad;
  const { w, h } = viewSize(view.z);
  if (x0 >= view.x && x1 <= view.x + w && y0 >= view.y && y1 <= view.y + h) return view;
  const z = clamp(Math.min(view.z, CONTENT.w / (x1 - x0), CONTENT.h / (y1 - y0)), ZOOM_MIN, ZOOM_MAX);
  const size = viewSize(z);
  return clampView({ x: (x0 + x1) / 2 - size.w / 2, y: (y0 + y1) / 2 - size.h / 2, z });
};

export const isDrag = (dx, dy, threshold = DRAG_PX) => Math.hypot(dx, dy) > threshold;

export const isDoubleTap = (previous, tap) =>
  Boolean(previous) && tap.t - previous.t <= DOUBLE_TAP_MS && Math.hypot(tap.x - previous.x, tap.y - previous.y) <= DOUBLE_TAP_PX;

// The site easing, cubic-bezier(0.22, 1, 0.36, 1), solved for the curve's x by bisection.
export const easeOut = (p) => {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const bez = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (bez(0.22, 0.36, mid) < p) lo = mid;
    else hi = mid;
  }
  return bez(1, 1, (lo + hi) / 2);
};

export const lerpView = (a, b, e) => ({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e });

// Touch targets: the drawn disc has radius 22 drawing units; the invisible hit circle behind it keeps at least HIT_MIN_PX
// across on screen, whatever the scale (the radius is in drawing units, so it grows as the drawing shrinks).
export const DISC_R = 22;
export const HIT_MIN_PX = 44;
export const hitRadius = (pxPerUnit) => (pxPerUnit > 0 ? Math.max(DISC_R, HIT_MIN_PX / 2 / pxPerUnit) : DISC_R);

// Where several hit circles overlap, a tap belongs to the icon whose center is nearest, as long as it is inside reach.
export const nearestWithin = (items, x, y, reach) => {
  let best = null;
  let bestDist = reach;
  for (const item of items) {
    const dist = Math.hypot(item.x - x, item.y - y);
    if (dist <= bestDist) {
      best = item;
      bestDist = dist;
    }
  }
  return best;
};
