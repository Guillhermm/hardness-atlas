import problems from "../../data/problems.js";
import reductions from "../../data/reductions.js";
import twins from "../../data/twins.js";
import { h, svg } from "../dom.js";
import { byId, edgeEnds, related } from "../graph.js";
import { ICONS, closeIcon, drawIcon } from "../icons.js";
import { miniIcon } from "../mini-icon.js";
import { CONTENT, FIT, ZOOM_MS, hitRadius, nearestWithin, ZOOM_STEP, canZoomIn, canZoomOut, clampView, easeOut, isDoubleTap, isDrag, isFit, layoutMode, lerpView, panBy, revealPoints, viewBoxOf, viewSize, zoomTo } from "../map-view.js";
import { lockPageScroll, trapTab } from "../modal.js";
import { infoState, panelModel } from "../panel.js";
import { clearTwin, closeReductions, closeTwins, getSelected, getSlot, getTwin, openReductions, openTwins, setPanelOpen, setSelected, takeTwinsRequest, takeWorldRequest, toggleTwin } from "../selection.js";
import { introVisible } from "../shell.js";
import { HINT_DELAY_MS, createHint } from "../hint.js";
import { syncSwitch } from "../switch.js";
import { learnMore } from "./impact-shared.js";
import { createCites } from "../cite.js";
import { mathText, renderMath } from "../math.js";
import { sourceLine } from "./plate.js";
import { ROUTE_EVENT, currentView } from "../router.js";

const GEO = {
  np: { cx: 390, cy: 330, rx: 370, ry: 290 },
  pSmall: { cx: 195, cy: 330, rx: 150, ry: 225 },
};

// The selection, the open panel, the ringed twin pair and the all-reductions mode live in js/selection.js (the
// last is simply "the reductions content is in the slot"); the world switch survives re-renders (a language
// switch, a trip to another view and back).
const state = { collapsed: false };
export const REDUCTION_SOURCES = ["cook1971", "karp1972"];
const intro = { dismissed: false };
let hint = null;
let hintDelay = null;
let frame = 0;
let observer = null;
let onKey = null;
let onFullscreen = null;
let onRoute = null;

const SHORT_EDGE = 100;
// Room around a point the camera keeps clear when it pans to it: the icon, its label below and a little air.
const REVEAL_PAD = 56;

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// The viewBox that centers the 1000 x 640 drawing in a w x h box, so the extra room shows more of the
// graph paper instead of an empty strip.
export const fitViewBox = (w, hgt) => {
  if (!(w > 0) || !(hgt > 0)) return `0 0 ${CONTENT.w} ${CONTENT.h}`;
  const box = w / hgt;
  const drawing = CONTENT.w / CONTENT.h;
  const vw = box > drawing ? CONTENT.h * box : CONTENT.w;
  const vh = box > drawing ? CONTENT.h : CONTENT.w / box;
  const r = (n) => Math.round(n * 100) / 100;
  return `${r((CONTENT.w - vw) / 2)} ${r((CONTENT.h - vh) / 2)} ${r(vw)} ${r(vh)}`;
};

// Drawing scale of the map in a w x h box, as fitViewBox lays it out.
export const drawingScale = (w, hgt) => (w > 0 && hgt > 0 ? Math.min(w / CONTENT.w, hgt / CONTENT.h) : 0);

// A nudge, not a match: past this the toolbar reads oversized next to the page it came from.
export const FULLSCREEN_ZOOM_MAX = 1.15;

// In full screen the map grows; the toolbar grows by the same ratio so the two keep the proportion they had on the page,
// but never past widthRoom (screen width over the toolbar's one-line width), where it would wrap to two lines.
export const fullscreenZoom = (pageScale, screenScale, widthRoom = Infinity) =>
  pageScale > 0 && screenScale > 0 ? Math.max(1, Math.min(FULLSCREEN_ZOOM_MAX, widthRoom, screenScale / pageScale)) : 1;

// Width the toolbar needs on one line at zoom 1: its children, the gaps between them and its side padding.
const oneLineWidth = (bar) => {
  const style = getComputedStyle(bar);
  const kids = [...bar.children];
  const gap = Number.parseFloat(style.columnGap) || 0;
  return kids.reduce((sum, kid) => sum + kid.offsetWidth, 0) + gap * Math.max(0, kids.length - 1)
    + (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
};

// A "via ..." label needs room: on a short edge it lands on the nodes, and with every edge drawn the labels pile up.
export const showEdgeLabel = ({ x1, y1, x2, y2 }, showAll) => !showAll && Math.hypot(x2 - x1, y2 - y1) >= SHORT_EDGE;

const expandIcon = () => icon(svg("path", { d: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" }));
const collapseIcon = () => icon(svg("path", { d: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" }));

// The empty state's lesson: a cursor glides onto a problem icon and taps it, a ring pulses, and it repeats.
const pickDemo = (problem) => h("div", { class: "pick-demo", "aria-hidden": "true" },
  miniIcon(problem),
  h("span", { class: "pick-ring" }),
  svg("svg", { viewBox: "0 0 24 24", class: "pick-cursor" }, svg("path", { d: "M5 3l13 7.5-5.6 1.6L9.8 18z" })));

const icon = (...children) => svg("svg", { viewBox: "0 0 24 24", class: "ico", "aria-hidden": "true" }, ...children);

export const render = (root, ctx) => {
  const t = (key, params, fallback) => ctx.t(key, params, fallback);
  cancelAnimationFrame(frame);
  observer?.disconnect();
  if (onKey) document.removeEventListener("keydown", onKey);
  clearTimeout(hintDelay);
  hint?.destroy();
  hint = null;
  if (onFullscreen) document.removeEventListener("fullscreenchange", onFullscreen);
  if (onRoute) globalThis.removeEventListener(ROUTE_EVENT, onRoute);

  const nodes = {};
  const map = svg("svg", {
    id: "map",
    viewBox: fitViewBox(0, 0),
    role: "group",
    "aria-label": t("ui.map.svgLabel"),
  });

  const clip = svg("clipPath", { id: "clip-np" }, svg("ellipse", GEO.np));
  const marker = svg("marker", { id: "arr", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, svg("path", { d: "M0 0L10 5L0 10z", class: "arrowhead" }));
  map.append(svg("defs", {}, clip, marker));

  const grat = svg("g", { "aria-hidden": "true" });
  for (let x = -950; x < 1950; x += 50) grat.append(svg("path", { d: `M${x} -1000V1640`, class: "grat" }));
  for (let y = -960; y < 1640; y += 50) grat.append(svg("path", { d: `M-1000 ${y}H2000`, class: "grat" }));
  map.append(grat);

  const nphRect = { x: 450, y: 15, width: 535, height: 610, rx: 36 };
  map.append(svg("rect", { ...nphRect, class: "reg reg-nph" }));
  map.append(svg("ellipse", { ...GEO.np, class: "reg reg-np" }));
  map.append(svg("rect", { ...nphRect, class: "reg reg-npc", "clip-path": "url(#clip-np)" }));
  for (const k of [0.92, 0.82]) {
    map.append(svg("ellipse", { cx: GEO.np.cx, cy: GEO.np.cy, rx: GEO.np.rx * k, ry: GEO.np.ry * k, class: "contour contour-np", "clip-path": "url(#clip-np)" }));
  }
  const pEllipse = svg("ellipse", { ...(state.collapsed ? GEO.np : GEO.pSmall), class: "reg reg-p" });
  map.append(pEllipse);
  map.append(svg("ellipse", { cx: 195, cy: 330, rx: 150 * 0.88, ry: 225 * 0.88, class: "contour contour-p hide-when-collapsed" }));
  map.append(svg("ellipse", { cx: 397, cy: 330, rx: 40, ry: 150, class: "gray-zone" }));
  map.append(svg("rect", { x: 790, y: 440, width: 180, height: 165, rx: 20, class: "undec" }));

  const pLabel = svg("text", { x: 195, y: 138, "text-anchor": "middle", class: "rlabel big rl-p", opacity: state.collapsed ? 0 : 1 }, "P");
  const npLabel = svg("text", { x: 300, y: 594, "text-anchor": "middle", class: `rlabel big ${state.collapsed ? "rl-p" : "rl-np"}` }, state.collapsed ? "P = NP" : "NP");
  map.append(svg("g", { "aria-hidden": "true" },
    pLabel,
    npLabel,
    svg("text", { x: 397, y: 165, "text-anchor": "middle", class: "rlabel big rl-gray hide-when-collapsed" }, "?"),
    svg("text", { x: 520, y: 588, "text-anchor": "middle", class: "rlabel rl-npc" }, t("ui.map.label.npc")),
    svg("text", { x: 880, y: 52, "text-anchor": "middle", class: "rlabel rl-nph" }, t("ui.map.label.nph")),
    svg("text", { x: 880, y: 186, "text-anchor": "middle", class: "rlabel rl-nph sub" }, t("ui.map.label.optimization")),
    svg("text", { x: 880, y: 336, "text-anchor": "middle", class: "rlabel rl-nph sub" }, t("ui.map.label.games")),
    svg("text", { x: 880, y: 470, "text-anchor": "middle", class: "rlabel rl-nph" }, t("ui.map.label.undecidable")),
  ));

  const edgeLayer = svg("g", { "aria-hidden": "true" });
  const twinLayer = svg("g", { "aria-hidden": "true" });
  const hitLayer = svg("g", { "aria-hidden": "true" });
  map.append(edgeLayer, twinLayer, hitLayer);

  for (const p of problems) {
    const classKey = p.undecidable ? "undecidable" : p.cls;
    const name = t(`problems.${p.id}.name`);
    const short = t(`problems.${p.id}.short`, {}, name);
    // WCAG 2.5.3: the accessible name carries the visible caption; an abbreviated caption is followed by the full name.
    const spelled = name === short || (name.startsWith(short) && /^[\s(]/.test(name.slice(short.length)));
    const label = spelled ? name : `${short} (${name})`;
    const g = svg("g", {
      class: p.collapsesIfPEqNP ? `ic ${p.cls} collapses` : `ic ${p.cls}`,
      transform: `translate(${p.x} ${p.y})`,
      tabindex: 0,
      role: "button",
      "aria-pressed": "false",
      "aria-label": `${label}: ${t(`classes.${classKey}`)}`,
      onclick: () => select(p.id, "mouse"),
      onkeydown: (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        select(p.id, "keyboard");
      },
    }, svg("circle", { r: 27, class: "halo" }), svg("circle", { r: 22, class: "disc" }));
    hitLayer.append(svg("circle", { cx: p.x, cy: p.y, r: 22, class: "ic-hit", "data-id": p.id }));
    drawIcon(ICONS[p.icon], g);
    if (p.moved) g.append(svg("circle", { cx: 16, cy: -16, r: 4.5, class: "moved-dot" }));
    g.append(svg("text", { y: 39, class: "ilabel" }, short));
    map.append(g);
    nodes[p.id] = g;
  }

  const showAll = () => getSlot() === "reductions";

  const drawEdge = (from, to, kind, via) => {
    const ends = edgeEnds(from, to);
    const { x1, y1, x2, y2 } = ends;
    const line = svg("line", { x1, y1, x2, y2, class: kind ? `edge ${kind}` : "edge", "marker-end": kind === "twin" ? null : "url(#arr)" });
    edgeLayer.append(line);
    if (via && showEdgeLabel(ends, showAll())) edgeLayer.append(svg("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, class: "elabel" }, t(`via.${via}`)));
  };

  const renderEdges = () => {
    const selected = getSelected();
    const pair = twins.find((entry) => entry.id === getTwin());
    edgeLayer.replaceChildren();
    twinLayer.replaceChildren();
    for (const [id, node] of Object.entries(nodes)) {
      node.classList.remove("is-sel", "is-rel", "is-twin");
      node.setAttribute("aria-pressed", String(id === selected));
    }
    if (pair) {
      const { x1, y1, x2, y2 } = edgeEnds(pair.a, pair.b);
      twinLayer.append(svg("line", { x1, y1, x2, y2, class: "edge twin-link" }));
      nodes[pair.a].classList.add("is-twin");
      nodes[pair.b].classList.add("is-twin");
    }
    map.classList.toggle("has-focus", (!showAll() && Boolean(selected)) || Boolean(pair));
    if (selected) nodes[selected].classList.add("is-sel");
    if (showAll()) {
      for (const r of reductions) drawEdge(r.from, r.to, "", r.via);
      return;
    }
    if (!selected) return;
    const { from, to, twinOf } = related(selected);
    for (const r of [...from, ...to]) {
      drawEdge(r.from, r.to, "", r.via);
      nodes[r.from].classList.add("is-rel");
      nodes[r.to].classList.add("is-rel");
    }
    nodes[selected].classList.remove("is-rel");
    if (twinOf) {
      drawEdge(selected, twinOf, "twin");
      nodes[twinOf].classList.add("is-rel");
    }
  };

  const status = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const panelBody = h("div", { class: "panel-body", "data-pane": "info" });
  const twinBody = h("div", { class: "panel-body", "data-pane": "twins", hidden: true });
  const legendRow = (sample, text) => h("div", { class: "red-row" }, sample, h("p", {}, text));
  const redCites = createCites(ctx, REDUCTION_SOURCES);
  const reductionsBody = h("div", { class: "panel-body", "data-pane": "reductions", hidden: true },
    h("h3", { tabindex: -1 }, t("ui.map.reductions.title")),
    h("p", { class: "q" }, t("ui.map.reductions.lede")),
    h("p", { class: "where" }, t("ui.map.reductions.direction")),
    h("p", { class: "where" }, redCites.text(t("ui.map.reductions.chain"))),
    h("div", { class: "red-legend" },
      h("span", { class: "eyebrow" }, t("ui.map.reductions.legend.title")),
      legendRow(svg("svg", { viewBox: "0 0 40 12", class: "red-sample", "aria-hidden": "true" },
        svg("line", { x1: 2, y1: 6, x2: 31, y2: 6, class: "edge" }), svg("path", { d: "M30 2L38 6L30 10z", class: "arrowhead" })), t("ui.map.reductions.legend.arrow")),
      legendRow(h("span", { class: "red-via", "aria-hidden": "true" }, t("via.partition")), t("ui.map.reductions.legend.via")),
      h("p", { class: "where" }, t("ui.map.notes.arrows"))),
    learnMore(t, ["poly", "pass", "nph", "collapse"].map((key) => h("p", {}, redCites.text(t(`ui.map.reductions.more.${key}`))))),
    sourceLine(ctx, redCites));
  const emptyBody = h("div", { class: "panel-body", "data-pane": "empty", hidden: true },
    h("h3", { tabindex: -1 }, t("ui.map.info.emptyTitle")),
    h("p", { class: "q" }, t("ui.map.info.emptyText")),
    pickDemo(byId("sat")));
  const panelClose = h("button", { type: "button", class: "icon-btn panel-close", "aria-label": t("ui.map.closePanel"), onclick: () => closeSlot() },
    closeIcon());
  const panelIn = h("div", { class: "panel-in" },
    panelClose,
    panelBody, twinBody, reductionsBody, emptyBody);
  const panel = h("aside", { class: "panel", id: "panel", "aria-label": t("ui.map.panelLabel") }, panelIn);

  const linkButton = (id) => h("button", { type: "button", class: "link", onclick: () => select(id, "panel") }, t(`problems.${id}.name`));
  const linkGroup = (label, ids) => ids.length
    ? h("div", { class: "linkgroup" }, h("span", { class: "eyebrow" }, label), h("div", { class: "links" }, ids.map(linkButton)))
    : null;

  // After a close the panel keeps its last content while it slides away.
  const renderPanel = () => {
    const selected = getSelected();
    if (!selected) return;
    const m = panelModel(selected, { collapsed: state.collapsed });
    const name = t(`problems.${m.id}.name`);
    const badgeText = t(`classes.${m.classKey}`) + (m.inPHere ? ` · ${t(`ui.map.${m.inPHereKey}`)}` : "");
    // Markers go after what each source supports, in reading order, so the numbers follow the panel top to bottom.
    const cites = createCites(ctx, m.sources.flatMap((group) => group.items.map((item) => item.id)));
    const mark = (claim) => {
      const group = m.sources.find((g) => g.claim === claim);
      return group ? cites.text(`{cite:${group.items.map((item) => item.id).join(",")}}`) : null;
    };
    const bound = m.boundText ? renderMath(m.boundText, ctx.lang) : mathText(t(`bounds.${m.boundKey}`), ctx.lang);
    const boundNote = m.hasBoundNote ? t(`problems.${m.id}.boundNote`) : null;
    panelBody.replaceChildren(...[
      h("span", { class: `badge ${m.badgeClass}` }, badgeText),
      h("h3", { tabindex: -1 }, name),
      h("p", { class: "q" }, t(`problems.${m.id}.q`)),
      h("p", { class: "where" }, t(`ui.map.where.${m.classKey}`), mark("cls")),
      h("dl", { class: "kv" },
        h("div", {}, h("dt", {}, t("ui.panel.input")), h("dd", {}, t(`problems.${m.id}.n`))),
        h("div", {}, h("dt", {}, t("ui.panel.algorithm")), h("dd", {}, mathText(t(`problems.${m.id}.algo`), ctx.lang))),
        h("div", {}, h("dt", {}, t("ui.panel.cost")),
          h("dd", { class: "mono" }, bound, mark("bound")),
          boundNote ? h("small", { class: "bound-status bound-note" }, mathText(boundNote, ctx.lang)) : null,
          m.boundStatus ? h("small", { class: "bound-status" }, t(`boundStatus.${m.boundStatus}`)) : null),
      ),
      h("p", { class: "fact" }, mathText(t(`problems.${m.id}.fact`), ctx.lang), mark("fact")),
      linkGroup(t("ui.panel.reducesFrom"), m.from),
      linkGroup(t("ui.panel.reducesTo"), m.to),
      linkGroup(t("ui.panel.twin"), m.twinOf ? [m.twinOf] : []),
      m.from.length || m.to.length ? h("p", { class: "where" }, t("ui.panel.arrowNote")) : null,
      cites.entries().length ? sourceLine(ctx, cites, "panel-refs") : null,
    ].filter(Boolean));
  };

  const hostWidth = () => host.clientWidth;
  const remPx = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  // The camera. Above the zoom breakpoint the viewBox follows the map box (see fitViewBox); below it the whole drawing is
  // fitted to the box width and `view` takes over: zoom 1 is that fit, and a zoomed view never changes the box's height.
  let view = FIT;
  let zoomMode = false;
  let sheetMode = false;
  let zoomFrame = 0;

  const syncZoomControls = () => {
    zoomControls.hidden = !zoomMode;
    zoomIn.setAttribute("aria-disabled", String(!canZoomIn(view)));
    zoomOut.setAttribute("aria-disabled", String(!canZoomOut(view)));
    zoomReset.setAttribute("aria-disabled", String(isFit(view)));
    mapArea.toggleAttribute("data-zoomed", zoomMode && !isFit(view));
  };

  // The hit circles sit under the icons (so an icon's own disc always wins) and grow as the drawing shrinks, to stay
  // 44px across on a phone. Nothing visible changes.
  const syncHits = () => {
    const width = map.getBoundingClientRect?.().width;
    const box = Number(map.getAttribute("viewBox")?.split(" ")[2]);
    const r = hitRadius(width / box);
    for (const circle of hitLayer.children) circle.setAttribute("r", String(Math.round(r * 10) / 10));
  };

  // Taps on the hit layer go to the icon whose center is nearest, so overlapping circles never hand a tap to a farther icon.
  const drawingPoint = (event) => {
    const ctm = map.getScreenCTM?.();
    if (ctm && typeof DOMPoint === "function") {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
      return { x: p.x, y: p.y };
    }
    const rect = map.getBoundingClientRect();
    const [x0, y0, w] = map.getAttribute("viewBox").split(" ").map(Number);
    const scale = rect.width / w;
    return { x: x0 + (event.clientX - rect.left) / scale, y: y0 + (event.clientY - rect.top) / scale };
  };
  hitLayer.addEventListener("click", (event) => {
    const circle = event.target.closest?.(".ic-hit") ?? event.target;
    let id = circle?.getAttribute?.("data-id") ?? null;
    if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      const at = drawingPoint(event);
      const reach = Number(circle?.getAttribute?.("r")) || 22;
      id = nearestWithin(problems, at.x, at.y, reach)?.id ?? id;
    }
    if (id) select(id, "mouse");
  });

  const applyView = () => {
    map.setAttribute("viewBox", viewBoxOf(view));
    syncZoomControls();
    syncHits();
  };

  // Buttons, double tap and the pan to a selection animate with the site easing; a drag or a pinch follows the finger.
  const setView = (next, animate = false) => {
    cancelAnimationFrame(zoomFrame);
    const target = clampView(next);
    if (!animate || prefersReducedMotion()) {
      view = target;
      applyView();
      return;
    }
    const from = view;
    const start = performance.now();
    const step = (now = performance.now()) => {
      const p = Math.min(1, (now - start) / ZOOM_MS);
      view = p < 1 ? lerpView(from, target, easeOut(p)) : target;
      applyView();
      if (p < 1) zoomFrame = requestAnimationFrame(step);
    };
    zoomFrame = requestAnimationFrame(step);
  };

  // Pans (and zooms out if it must) so the problems stay in view; only while zoomed, since the fit shows them all.
  const reveal = (ids) => {
    if (!zoomMode || isFit(view)) return;
    const next = revealPoints(view, ids.map((id) => byId(id)), REVEAL_PAD);
    if (next !== view) setView(next, true);
  };

  // Fitted on every size change of the map box, including each frame of the panel slide: the drawing scale is
  // min(width / 1000, height / 640) at every step, so it holds while there is room and only then shrinks, never
  // dipping below its final size and jumping back. Crossing the zoom breakpoint starts from the fit again.
  const fit = () => {
    // A hidden view measures 0 wide, which would read as a phone and open the sheet, locking the page's scroll on
    // whatever view is showing instead.
    if (root.hidden || hostWidth() === 0) return;
    const mode = layoutMode(hostWidth(), remPx());
    if (mode.zoom !== zoomMode) {
      zoomMode = mode.zoom;
      cancelAnimationFrame(zoomFrame);
      view = FIT;
      pointers.clear();
      gesture = null;
    }
    sheetMode = mode.stacked;
    if (zoomMode) applyView();
    else {
      map.setAttribute("viewBox", mode.stacked ? fitViewBox(0, 0) : fitViewBox(mapArea.clientWidth, mapArea.clientHeight));
      syncZoomControls();
      syncHits();
    }
    syncSheet();
  };

  const infoButton = h("button", {
    type: "button",
    class: "icon-btn tool",
    "aria-controls": "panel",
    "aria-pressed": "false",
    "aria-label": t("ui.map.info.button"),
    title: t("ui.map.info.button"),
    onclick: () => (getSlot() === "info" ? closeSlot() : showInfo()),
  }, icon(svg("circle", { cx: 12, cy: 12, r: 9 }), svg("path", { d: "M12 11v5.5" }), svg("circle", { cx: 12, cy: 7.8, r: 0.7, class: "ico-fill" })));

  // The slot, both buttons and the two panes all follow from selection.js; this is the one place that reflects it.
  // The last content stays in the panel while it slides shut, so a close never shows an empty box.
  let shown = "info";

  // Below the stack breakpoint the panel is not docked: it moves into a full-screen sheet that slides up over the page,
  // with the focus trap and the scroll lock of the phone menu (js/modal.js). The slot rules stay as they are; this only
  // decides where the one panel lives and whether that place is showing. The sheet sits in the view (in the full-screen
  // host while the map is full screen, which is all the browser shows then), outside the dock's layout containment.
  const sheet = h("div", { class: "panel-sheet" });
  sheet.addEventListener("keydown", (event) => trapTab(sheet, event));
  let sheetOpen = false;
  let sheetParent = null;
  let panelInSheet = false;
  const bodies = () => ({ info: panelBody, twins: twinBody, reductions: reductionsBody, empty: emptyBody });
  const syncSheet = () => {
    if (!sheetMode) {
      if (sheetParent) {
        sheet.remove();
        sheetParent = null;
      }
      if (panelInSheet) {
        dock.append(panel);
        panelInSheet = false;
      }
      if (sheetOpen) {
        sheetOpen = false;
        sheet.classList.remove("open");
        lockPageScroll(false);
      }
      panel.removeAttribute("role");
      panel.removeAttribute("aria-modal");
      return;
    }
    const parent = document.fullscreenElement === host ? host : root;
    if (sheetParent !== parent) {
      parent.append(sheet);
      sheetParent = parent;
    }
    if (!panelInSheet) {
      sheet.append(panel);
      panelInSheet = true;
    }
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    // The address, not root.hidden, says whether the map is the page: a lazily loaded view leaves the map showing
    // for a moment after the address has moved on, and a resize in that moment must not lock the next view.
    const open = getSlot() !== null && !root.hidden && currentView() === "map";
    if (open === sheetOpen) return;
    sheetOpen = open;
    sheet.classList.toggle("open", open);
    lockPageScroll(open);
    if (open) (bodies()[shown].querySelector("h3") ?? panelClose).focus({ preventScroll: true });
  };

  const syncDock = () => {
    const slot = getSlot();
    const info = infoState({ selected: getSelected(), panelOpen: slot === "info" });
    const content = slot === "info" && !getSelected() ? "empty" : slot;
    if (content && content !== shown) {
      shown = content;
      panelIn.scrollTop = 0;
    }
    dock.toggleAttribute("data-open", slot !== null);
    dock.setAttribute("data-content", shown);
    panelBody.hidden = shown !== "info";
    twinBody.hidden = shown !== "twins";
    reductionsBody.hidden = shown !== "reductions";
    emptyBody.hidden = shown !== "empty";
    panel.setAttribute("aria-label", shown === "twins" ? t("ui.map.twins.title") : shown === "reductions" ? t("ui.map.reductions.title") : t("ui.map.panelLabel"));
    panel.toggleAttribute("inert", slot === null);
    infoButton.setAttribute("aria-pressed", String(info.pressed));
    infoButton.toggleAttribute("data-dot", info.dot);
    twinsButton.setAttribute("aria-expanded", String(slot === "twins"));
    allEdges.setAttribute("aria-pressed", String(slot === "reductions"));
    syncSheet();
  };

  // `how` is absent for the initial render and re-renders, which announce nothing and move no focus.
  // A panel link replaces the clicked button, so focus follows the selection onto the map; a keyboard
  // activation on an icon moves focus to the panel heading, a mouse click leaves it where it is.
  const select = (id, how) => {
    hint?.dismiss();
    if (getSlot() !== "info") clearContent();
    setSelected(id);
    renderEdges();
    renderPanel();
    syncDock();
    syncTwins();
    if (!how) return;
    reveal([id]);
    status.textContent = t("ui.map.selected", { name: t(`problems.${id}.name`), class: t(`classes.${panelModel(id).classKey}`) });
    if (how === "panel") nodes[id].focus({ preventScroll: true });
    else if (how === "keyboard") panel.querySelector("h3")?.focus();
  };

  // A tap on bare paper clears the selection; with the panel shut it also clears a ringed twin pair left on the map.
  const deselect = () => {
    const previous = getSelected();
    if (!previous) {
      if (getTwin() && !getSlot()) {
        clearTwin();
        renderEdges();
        syncTwins();
      }
      return;
    }
    const inPanel = panel.contains(document.activeElement);
    setSelected(null);
    renderEdges();
    syncDock();
    if (inPanel) nodes[previous].focus({ preventScroll: true });
  };

  const note = h("p", { class: "collapse-note" });
  const worldButtons = {};
  const animateP = (to) => {
    cancelAnimationFrame(frame);
    const from = Object.fromEntries(["cx", "cy", "rx", "ry"].map((k) => [k, Number(pEllipse.getAttribute(k))]));
    const start = performance.now();
    const duration = prefersReducedMotion() ? 0 : 750;
    const step = (now) => {
      const p = duration ? Math.min(1, (now - start) / duration) : 1;
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      for (const k of Object.keys(from)) pEllipse.setAttribute(k, from[k] + (to[k] - from[k]) * e);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const renderNote = () => {
    const world = state.collapsed ? "eq" : "neq";
    note.replaceChildren(h("strong", {}, t(`ui.map.world.${world}.title`)), ` ${t(`ui.map.world.${world}.text`)}`);
  };

  const setWorld = (collapsed, animate = true) => {
    state.collapsed = collapsed;
    map.classList.toggle("collapsed", collapsed);
    worldButtons.eq.setAttribute("aria-pressed", String(collapsed));
    worldButtons.neq.setAttribute("aria-pressed", String(!collapsed));
    syncSwitch(worldSwitch);
    if (animate) animateP(collapsed ? GEO.np : GEO.pSmall);
    pLabel.setAttribute("opacity", collapsed ? 0 : 1);
    npLabel.textContent = collapsed ? "P = NP" : "NP";
    npLabel.setAttribute("class", `rlabel big ${collapsed ? "rl-p" : "rl-np"}`);
    renderNote();
    renderPanel();
  };

  const worldButton = (key, onclick) => {
    const button = h("button", { type: "button", "aria-pressed": "false", onclick },
      t(`ui.map.world.${key}.label`), " ", h("small", {}, t(`ui.map.world.${key}.hint`)));
    worldButtons[key] = button;
    return button;
  };

  const allEdges = h("button", {
    type: "button",
    class: "ghost",
    "aria-pressed": "false",
    "aria-controls": "panel",
    onclick: () => (getSlot() === "reductions" ? closeSlot() : showReductions()),
  }, t("ui.map.showAll"));

  // Twin pairs: the second content of the side slot. Picking a pair rings both problems and links them; picking it again clears.
  const twinPicks = [];
  const twinsButton = h("button", {
    type: "button",
    class: "icon-btn tool",
    "aria-expanded": "false",
    "aria-controls": "panel",
    "aria-label": t("ui.map.twins.button"),
    title: t("ui.map.twins.button"),
    onclick: () => (getSlot() === "twins" ? closeSlot() : showTwins()),
  }, icon(svg("circle", { cx: 7.5, cy: 12, r: 4.5 }), svg("circle", { cx: 16.5, cy: 12, r: 4.5, class: "dashed" })));

  const syncTwins = () => {
    const current = getTwin();
    for (const pick of twinPicks) pick.setAttribute("aria-pressed", String(pick.dataset.twin === current));
    twinsButton.toggleAttribute("data-dot", Boolean(current));
  };

  // In the full-screen sheet the map is out of sight, so a picked pair closes the sheet and stays ringed on the map
  // (panned into view if the map is zoomed); the twins button carries a dot until the ring is cleared.
  const pickTwin = (id) => {
    const now = toggleTwin(id);
    renderEdges();
    syncTwins();
    const pair = twins.find((entry) => entry.id === id);
    status.textContent = now
      ? t("ui.map.twins.shown", { a: t(`problems.${pair.a}.name`), b: t(`problems.${pair.b}.name`) })
      : t("ui.map.twins.cleared");
    if (!now || !sheetMode) return;
    reveal([pair.a, pair.b]);
    closeSlot({ keepTwin: true });
  };

  twinBody.append(
    h("h3", { tabindex: -1 }, t("ui.map.twins.title")),
    h("p", { class: "where" }, t("ui.map.twins.hint")),
    h("ul", { class: "twin-list" }, twins.map((pair) => {
      const cites = createCites(ctx, pair.sources);
      const pick = h("button", { type: "button", class: "twin-pick", "aria-pressed": "false", "data-twin": pair.id, onclick: () => pickTwin(pair.id) },
        miniIcon(byId(pair.a)),
        h("span", { class: "twin-names" }, t(`problems.${pair.a}.name`), " ", h("span", { "aria-hidden": "true" }, "\u2194"), " ", t(`problems.${pair.b}.name`)),
        miniIcon(byId(pair.b)));
      twinPicks.push(pick);
      return h("li", {}, pick, h("p", { class: "twin-diff" }, cites.text(t(`twins.${pair.id}`))), sourceLine(ctx, cites));
    })));

  // Whatever the content in the slot put on the map goes with it: the selection, the ringed pair, the all-reductions edges.
  // keepTwin: the pair stays ringed after the sheet that picked it closes.
  const clearContent = ({ keepTwin = false } = {}) => {
    if (getSlot() === "info") setSelected(null);
    if (!keepTwin) clearTwin();
    setPanelOpen(false);
    closeTwins();
    closeReductions();
  };

  const showTwins = () => {
    clearContent({ keepTwin: true });
    openTwins();
    renderEdges();
    syncTwins();
    syncDock();
    (twinBody.querySelector('[aria-pressed="true"]') ?? twinBody.querySelector("button"))?.focus({ preventScroll: true });
  };

  const showReductions = () => {
    clearContent();
    openReductions();
    renderEdges();
    syncTwins();
    syncDock();
    reductionsBody.querySelector("h3")?.focus({ preventScroll: true });
  };

  const showInfo = () => {
    clearContent();
    setPanelOpen(true);
    renderEdges();
    syncTwins();
    syncDock();
  };

  // The close button, Escape and the active toolbar button all land here. Every content returns focus to the button that
  // opened it; info opened from an icon returns to that icon.
  const closeSlot = ({ keepTwin = false } = {}) => {
    const slot = getSlot();
    if (!slot) {
      if (getTwin()) {
        clearTwin();
        renderEdges();
        syncTwins();
      }
      return;
    }
    const inPanel = panel.contains(document.activeElement);
    const previous = getSelected();
    clearContent({ keepTwin });
    renderEdges();
    syncTwins();
    syncDock();
    if (slot === "twins") twinsButton.focus();
    else if (slot === "reductions") allEdges.focus();
    else if (inPanel) (previous ? nodes[previous] : infoButton).focus({ preventScroll: true });
  };

  // In full screen Escape belongs to the browser, which leaves full screen by itself; if the key still reaches the
  // page it is ignored here, so one press never both exits full screen and closes the panel.
  onKey = (event) => {
    if (event.key === "Escape" && !event.defaultPrevented && hint?.isOpen()) {
      hint.dismiss();
      event.preventDefault();
      return;
    }
    if (event.key !== "Escape" || event.defaultPrevented || document.fullscreenElement || !root.isConnected || root.hidden || (!getSlot() && !getTwin())) return;
    closeSlot();
    event.preventDefault();
  };
  document.addEventListener("keydown", onKey);

  const legend = h("div", { class: "legend" }, ["p", "np", "gray", "npc", "nph"].map((c) =>
    h("div", {}, h("span", { class: `sw ${c}` }), h("span", {}, h("b", {}, t(`ui.map.legend.${c}.title`)), ": ", t(`ui.map.legend.${c}.text`)))));

  // The question itself lives in the About dialog; the map's heading is for screen readers and focus.
  const heading = h("h2", { class: "visually-hidden", tabindex: -1 }, t("ui.views.map.title"));

  // The container that holds the whole frame goes full screen, not the frame itself: the layout switches below are
  // container queries on it, so inside full screen they follow the screen and not the page it came from.
  let pageScale = 0;
  const fullscreenButton = h("button", {
    type: "button",
    class: "icon-btn tool",
    "aria-pressed": "false",
    "aria-label": t("ui.map.fullscreen.button"),
    title: t("ui.map.fullscreen.enter"),
    onclick: () => {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      pageScale = drawingScale(mapArea.clientWidth, mapArea.clientHeight);
      host.requestFullscreen?.()?.catch?.(() => {});
    },
  });
  const syncFullscreen = () => {
    const on = document.fullscreenElement === host;
    if (on) {
      const screen = drawingScale(globalThis.innerWidth, globalThis.innerHeight - toolbar.offsetHeight);
      host.style.setProperty("--fs-zoom", String(fullscreenZoom(pageScale, screen, globalThis.innerWidth / oneLineWidth(toolbar))));
    }
    else host.style.removeProperty("--fs-zoom");
    fullscreenButton.setAttribute("aria-pressed", String(on));
    fullscreenButton.setAttribute("title", t(on ? "ui.map.fullscreen.exit" : "ui.map.fullscreen.enter"));
    fullscreenButton.replaceChildren(on ? collapseIcon() : expandIcon());
    syncSheet();
  };
  onFullscreen = syncFullscreen;
  document.addEventListener("fullscreenchange", onFullscreen);

  const worldSwitch = h("div", { class: "switch", role: "group", "aria-label": t("ui.map.world.label") },
    worldButton("neq", () => setWorld(false)),
    worldButton("eq", () => setWorld(true)));

  const toolbar = h("div", { class: "toolbar" },
    h("span", { class: "eyebrow sheet-title" }, t("ui.map.sheet")),
    worldSwitch,
    h("div", { class: "tools" }, allEdges, twinsButton, infoButton, document.fullscreenEnabled ? fullscreenButton : null));

  // Zoom controls, shown only below the zoom breakpoint, over a corner of the map. aria-disabled (not disabled) at the
  // limits, so a button that has just reached its limit keeps the focus.
  const zoomButton = (key, shape, act) => {
    const label = t(`ui.map.zoom.${key}`);
    const button = h("button", {
      type: "button",
      class: "icon-btn tool zoom-btn",
      "aria-label": label,
      title: label,
      "aria-disabled": "false",
      onclick: () => { if (button.getAttribute("aria-disabled") !== "true") act(); },
    }, icon(shape));
    return button;
  };
  const zoomIn = zoomButton("in", svg("path", { d: "M12 5v14M5 12h14" }), () => setView(zoomTo(view, view.z * ZOOM_STEP), true));
  const zoomOut = zoomButton("out", svg("path", { d: "M5 12h14" }), () => setView(zoomTo(view, view.z / ZOOM_STEP), true));
  const zoomReset = zoomButton("reset", svg("path", { d: "M4 12a8 8 0 1 0 2.5-5.8M4 4.5v4h4" }), () => setView(FIT, true));
  const zoomControls = h("div", { class: "zoom-controls", role: "group", "aria-label": t("ui.map.zoom.label"), hidden: true }, zoomIn, zoomOut, zoomReset);

  // Gestures, only below the zoom breakpoint. One finger (or the mouse) drags a zoomed map, two fingers pinch, a double tap
  // zooms in. The page keeps its vertical scroll while the map is at the fit (touch-action in the stylesheet). A pointer
  // is captured only once it has moved past the drag threshold, so a plain tap still reaches the icon under it; a gesture
  // that did move swallows the click that follows.
  const pointers = new Map();
  let gesture = null;
  let swallowClick = false;
  let lastTap = null;

  const fractionOf = (rect, x, y) => ({ x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height });
  const startDrag = (pointer, moved) => { gesture = { kind: "drag", x0: pointer.x, y0: pointer.y, view, moved }; };

  const startPinch = () => {
    const [a, b] = [...pointers.values()];
    const rect = map.getBoundingClientRect();
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (!(rect.width > 0) || !(dist > 0)) { gesture = null; return; }
    gesture = { kind: "pinch", dist, view, anchor: fractionOf(rect, (a.x + b.x) / 2, (a.y + b.y) / 2) };
    swallowClick = true;
  };

  map.addEventListener("pointerdown", (event) => {
    if (!zoomMode || (event.pointerType === "mouse" && event.button !== 0)) return;
    cancelAnimationFrame(zoomFrame);
    if (!pointers.size) swallowClick = false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) startDrag(pointers.get(event.pointerId), false);
    else if (pointers.size === 2) startPinch();
  });

  map.addEventListener("pointermove", (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer || !gesture) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const rect = map.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    if (gesture.kind === "pinch") {
      const [a, b] = [...pointers.values()];
      const mid = fractionOf(rect, (a.x + b.x) / 2, (a.y + b.y) / 2);
      view = zoomTo(gesture.view, gesture.view.z * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist, gesture.anchor, mid);
      applyView();
      return;
    }
    const dx = pointer.x - gesture.x0;
    const dy = pointer.y - gesture.y0;
    if (!gesture.moved) {
      if (isFit(view) || !isDrag(dx, dy)) return;
      gesture.moved = true;
      swallowClick = true;
      map.setPointerCapture?.(event.pointerId);
    }
    const { w, h: vh } = viewSize(gesture.view.z);
    view = panBy(gesture.view, -dx * w / rect.width, -dy * vh / rect.height);
    applyView();
  });

  const endPointer = (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const wasTap = gesture?.kind === "drag" && !gesture.moved && event.type === "pointerup" && event.pointerType !== "mouse";
    pointers.delete(event.pointerId);
    if (pointers.size === 1) startDrag([...pointers.values()][0], true);
    if (pointers.size > 0) return;
    gesture = null;
    setTimeout(() => { swallowClick = false; }, 0);
    if (!wasTap) { lastTap = null; return; }
    const tap = { t: event.timeStamp ?? performance.now(), x: pointer.x, y: pointer.y };
    if (!isDoubleTap(lastTap, tap)) { lastTap = tap; return; }
    lastTap = null;
    const rect = map.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const at = fractionOf(rect, tap.x, tap.y);
    setView(canZoomIn(view) ? zoomTo(view, view.z * 2, at) : FIT, true);
  };
  map.addEventListener("pointerup", endPointer);
  map.addEventListener("pointercancel", endPointer);

  map.addEventListener("click", (event) => {
    if (!swallowClick) return;
    event.stopImmediatePropagation();
    event.preventDefault();
  }, true);
  map.addEventListener("click", (event) => { if (!event.target.closest(".ic, .ic-hit")) deselect(); });

  const mapArea = h("div", { class: "map-area" }, map, zoomControls);
  const dock = h("div", { class: "dock" }, h("div", { class: "stage" }, mapArea), panel);

  // Keyboard users reach the zoom through the buttons; + - 0 on the focused map are a shortcut. Tabbing to an icon that is
  // out of view pans it in.
  const KEY_ZOOM = { "+": zoomIn, "=": zoomIn, "-": zoomOut, 0: zoomReset };
  mapArea.addEventListener("keydown", (event) => {
    const button = KEY_ZOOM[event.key];
    if (!zoomMode || !button || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    button.click();
  });
  map.addEventListener("focusin", (event) => {
    const id = Object.keys(nodes).find((key) => nodes[key] === event.target.closest?.(".ic"));
    if (id && event.target.matches?.(":focus-visible")) reveal([id]);
  });

  const host = h("div", { class: "dock-host" }, h("div", { class: "frame" }, toolbar, dock));
  syncFullscreen();

  const parts = [heading];

  parts.push(
    h("section", { class: "atlas", "aria-label": t("ui.map.sectionLabel") }, host, status),
    h("div", { class: "sheet" }, note, legend),
    h("footer", {}, h("p", {}, t("ui.map.notes.decision")), h("p", {}, t("ui.map.notes.arrows")), h("p", {}, t("ui.map.notes.dot"))),
  );

  setWorld(state.collapsed, false);
  renderEdges();
  renderPanel();
  syncDock();
  syncTwins();
  root.append(...parts);

  observer = new ResizeObserver(fit);
  observer.observe(host);
  observer.observe(mapArea);
  fit();
  // Views load on demand, so the map may still be showing when the address changes; the new address decides.
  onRoute = () => {
    if (currentView() === "map") return;
    // Leaving before the hint was read does not count as seeing it: it comes back on the next visit to the map.
    clearTimeout(hintDelay);
    hint?.destroy();
    hint = null;
    if (!sheetOpen) return;
    sheetOpen = false;
    sheet.classList.remove("open");
    lockPageScroll(false);
  };
  globalThis.addEventListener(ROUTE_EVENT, onRoute);

  // The first-visit hint lays over the map, so it never moves the page. Any use of the map dismisses it, and only a
  // dismissal, by the visitor or by its timer, marks it as seen.
  if (introVisible(ctx.prefs, intro)) {
    const showHint = () => {
      hint = createHint({
        text: t("ui.map.intro"),
        closeLabel: t("ui.map.hintClose"),
        reduced: prefersReducedMotion(),
        onDismiss: () => {
          intro.dismissed = true;
          ctx.prefs.introSeen = true;
          ctx.savePrefs();
        },
      });
      mapArea.append(hint.el);
      hint.start();
    };
    hintDelay = setTimeout(showHint, HINT_DELAY_MS);
    const useMap = (event) => {
      if (hint && !hint.el.contains(event.target)) hint.dismiss();
    };
    mapArea.addEventListener("pointerdown", useMap);
    mapArea.addEventListener("click", useMap);
    mapArea.addEventListener("keydown", useMap);
  }

  if (takeTwinsRequest()) showTwins();
  // Switched after the first paint so the visitor sees the map change.
  const world = takeWorldRequest();
  if (world && (world === "eq") !== state.collapsed) requestAnimationFrame(() => requestAnimationFrame(() => setWorld(world === "eq")));
};
