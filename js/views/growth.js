import { h, svg } from "../dom.js";
import {
  AXIS_TICKS, CLASS_CURVES, CLASS_N_MAX, CLASS_N_MIN, CLASS_SCALES, GROWTH, classAxisMax, classFrac, classGridExponents, classSteps, classView,
  DAY_OF_STEPS, DOT_COUNT, CLASS_N_DEFAULT, clampZoom, clipRising, dodge, gridLabel, humanize, infeasible, isHot, lerpClassView, linearTickText,
  litDots, logSeconds, maxZoom, nTicks, niceTicks, outOfScale, pos, stepsText,
} from "../growth-math.js";
import { createMotion } from "../motion.js";
import { durationText, formatNumber } from "../format.js";
import { GROWTH_TABS, setClassN, setGrowthTab } from "../preferences.js";
import { bindTabs, selectTab, syncSwitch } from "../switch.js";
import { plateFoot, plateHead } from "./plate.js";

const N_MIN = 5;
const N_MAX = 100;
let currentN = 30;

let growthTab = GROWTH_TABS[0];
let classN = CLASS_N_DEFAULT;
let resizeObserver = null;

// The screen-reader readout waits this long after the last slider move, so a drag does not read out every step.
export const LIVE_MS = 400;

// ctx.prefs comes from loadPreferences, which already dropped any stored value outside GROWTH_TABS.
const storedGrowthTab = (ctx) => ctx.prefs?.growthTab ?? null;
const rememberGrowthTab = (ctx, tab) => {
  growthTab = tab;
  if (!ctx.prefs) return;
  setGrowthTab(ctx.prefs, tab);
  ctx.savePrefs?.();
};

const storedClassN = (ctx) => ctx.prefs?.classN ?? null;
const rememberClassN = (ctx, n) => {
  if (!ctx.prefs) return;
  setClassN(ctx.prefs, n);
  ctx.savePrefs?.();
};

// Width follows the box between 280 and 960. Above 760 the chart gets room to breathe, so it is taller too.
export const chartSize = (available) => {
  const width = Math.max(280, Math.min(960, available || 640));
  return { width, height: width > 760 ? 460 : width < 480 ? 360 : 400 };
};

const sized = (host) => chartSize(host.clientWidth).width;

// Polynomial curves wear the P color of the map and the exponential ones the orange. No fixed line in the plot separates
// them on n = 1..20 (n⁵ is above 2ⁿ there), so the split is drawn on the labels instead.
export const EXPONENTIAL_CURVES = ["o-two-to-n", "o-n-factorial"];
export const curveKind = (curve) => (EXPONENTIAL_CURVES.includes(curve.id) ? "hot" : "poly");

// Label sizes: text height, advance of one monospace glyph, the gap two stacked labels need, and the group word.
const WORD_FONT = 9;
export const labelSpec = (narrow) => {
  const font = narrow ? 11 : 12;
  const glyph = font * 0.6;
  const wordWidth = (word) => word.length * (WORD_FONT * 0.6 + WORD_FONT * 0.06);
  return { font, glyph, gap: font + 7, wordWidth, wordFont: WORD_FONT, pad: 8 };
};

// The longest word a group caption can be, so the right margin has room for it in every language.
const WORD_MAX_CHARS = 11;
const TICK_FONT = 11;
const TICK_GLYPH = TICK_FONT * 0.6;
const TICK_CHARS = 10;
// A curve is drawn up to a hair past the top of the plot and clipped there, so it leaves through the frame.
const CAP = 1.03;

// Chart geometry in chart units: margins, plot size and the two scales (n to x, log10 steps to y). The right margin
// holds the labels.
export const classLayout = (width, height) => {
  const narrow = width < 480;
  const spec = labelSpec(narrow);
  const textW = Math.max(...CLASS_CURVES.map((c) => c.label.length)) * spec.glyph;
  const wordW = WORD_MAX_CHARS * (WORD_FONT * 0.66);
  // The left margin holds the longest linear gridline label, "2.5 × 10¹⁸" (ten glyphs of the tick font).
  const m = { left: Math.ceil(TICK_CHARS * TICK_GLYPH) + 12, top: 26, bottom: 44, right: spec.pad + Math.ceil(Math.max(textW, wordW)) + 4 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const top = classAxisMax();
  return {
    narrow, m, plotW, plotH, top, width, height,
    x: (n) => m.left + ((n - CLASS_N_MIN) / (CLASS_N_MAX - CLASS_N_MIN)) * plotW,
    xAt: (n, nx) => m.left + ((n - CLASS_N_MIN) / (nx - CLASS_N_MIN)) * plotW,
    y: (lg) => m.top + plotH - (lg / top) * plotH,
    yf: (frac) => m.top + plotH - frac * plotH,
  };
};

// Direct labels: each curve is labeled at its end, in the right margin, dodged only as far as needed (a short leader
// joins a moved label to its end). One uppercase word per group sits above the topmost label of that group. Every item
// carries its bounding box for the overlap tests.
export const placeLabels = (layout, labelWords, ends = null) => {
  const { m, plotH, x, y, narrow } = layout;
  const spec = labelSpec(narrow);
  const half = spec.font / 2;
  const boxOf = (ax, ay, w, h) => ({ x1: ax, x2: ax + w, y1: ay - h / 2, y2: ay + h / 2 });
  const labelX = x(CLASS_N_MAX) + spec.pad;
  const items = CLASS_CURVES.map((c) => {
    const end = { x: x(CLASS_N_MAX), y: ends ? ends[CLASS_CURVES.indexOf(c)] : y(c.log10(CLASS_N_MAX)) };
    return { id: c.id, kind: curveKind(c), label: c.label, width: c.label.length * spec.glyph, end, x: labelX, y: end.y };
  });
  // Room above each group for its word: the gap between neighbors is widened where a group starts.
  const wordRoom = spec.wordFont + 8;
  const floor = m.top + half + wordRoom;
  // The bottom label stays on the baseline, clear of the x tick under the plot end. Where the exponential group meets the
  // polynomial one, the gap also holds the polynomial word. The exponential curves always end above the polynomial ones.
  const groupGap = spec.font + wordRoom;
  const placed = dodge(items.map((it) => it.y), (upper, lower) => (items[upper].kind === "hot" && items[lower].kind === "poly" ? groupGap : spec.gap), floor, m.top + plotH);
  items.forEach((it, k) => { it.y = placed[k]; });
  const polyItems = items.filter((it) => it.kind === "poly");
  const hotItems = items.filter((it) => it.kind === "hot");
  const polyTop = Math.min(...polyItems.map((it) => it.y));
  const hotTop = Math.min(...hotItems.map((it) => it.y));
  const words = [
    { kind: "poly", x: labelX, y: polyTop - half - 8, text: labelWords.poly },
    { kind: "hot", x: labelX, y: hotTop - half - 8, text: labelWords.hot },
  ];
  for (const it of items) {
    it.leader = Math.abs(it.y - it.end.y) > 1.5;
    it.box = boxOf(it.x, it.y, it.width, spec.font);
  }
  for (const w of words) w.box = boxOf(w.x, w.y, spec.wordWidth(w.text), spec.wordFont);
  return { items, words, spec };
};

// Where the marker for input size n goes: one x for the vertical line and a y per curve for its dot.
export const classMarker = (layout, n, view = classView("log", n, 0)) => ({
  x: layout.xAt(n, view.nx),
  dots: CLASS_CURVES.map((c) => ({ id: c.id, y: layout.yf(classFrac(view, classSteps(c, n))) })),
});

// The "By complexity" chart: step counts for n = 1..20, each curve labeled at its own end. The log scale is a fixed frame
// up to 10¹⁹ and the n slider moves a marker across it. The linear scale is the real one, and both its axes follow the
// slider: x runs 1..n and y fits the tallest curve at n, so every curve ends at the right edge and dragging n makes the
// exponentials take off. Switching scale, moving n on the linear scale and zooming all go through one eased tween of the
// view {mix, lt, nx}, and every frame redraws the paths, gridlines, labels and marker from it. Gridlines are one set at
// rest (the nice step for the target view); a change fades the old set out and the new one in with the progress of the tween.
// Returns move(n), setScale(scale), setZoom(level), state() and stop().
export const drawClassChart = (host, ctx, n = classN, opts = {}) => {
  const { t, lang } = ctx;
  const { width, height } = chartSize(host.clientWidth);
  const layout = classLayout(width, height);
  const { m, plotW, plotH } = layout;
  const bottom = m.top + plotH;
  const st = { n, scale: opts.scale ?? "log", zoom: 0 };
  st.zoom = clampZoom(st.n, opts.zoom ?? 0);
  const steps = CLASS_CURVES.map((c) => Array.from({ length: CLASS_N_MAX - CLASS_N_MIN + 1 }, (_, k) => classSteps(c, CLASS_N_MIN + k)));
  const words = { poly: t("ui.views.growth.cls.poly"), hot: t("ui.views.growth.cls.expo") };
  const spec = labelSpec(layout.narrow);

  const clipId = "cg-clip";
  const clip = svg("clipPath", { id: clipId }, svg("rect", { x: m.left - 3, y: m.top - 1, width: plotW + 8, height: plotH + 5 }));
  const clipped = { "clip-path": `url(#${clipId})` };

  const gridlines = svg("g", { "aria-hidden": "true" });
  const ticks = new Map();
  let progress = 1;
  const tickDefs = (view) => [
    ...(view.mix < 0.5
      ? classGridExponents().map((e) => ({ key: `L${e}`, kind: "log", value: 10 ** e, text: gridLabel(e) }))
      : niceTicks(10 ** view.lt).map((v) => ({ key: `N${v}`, kind: "lin", value: v, text: linearTickText(lang, v) }))),
    ...nTicks(view.nx).map((v) => ({ key: `X${v}`, kind: "x", value: v, text: String(v) })),
  ];
  const tickNode = (def) => {
    if (def.kind === "x") {
      const label = svg("text", { class: "cg-tick", "font-size": TICK_FONT, y: bottom + 16, "text-anchor": "middle" }, def.text);
      return { ...def, node: svg("g", {}, label), label };
    }
    const line = svg("line", { class: "cg-line", x1: m.left, x2: m.left + plotW });
    const label = svg("text", { class: "cg-tick", "font-size": TICK_FONT, x: m.left - 6, "text-anchor": "end", "dominant-baseline": "central" }, def.text);
    return { ...def, node: svg("g", {}, line, label), line, label };
  };
  const alphaOf = (tick) => tick.a0 + (tick.aT - tick.a0) * progress;
  // Aims the gridlines at the set the target view wants: entries it keeps or adds head for 1, the rest for 0.
  const retick = (view, instant) => {
    const wanted = new Map(tickDefs(view).map((d) => [d.key, d]));
    for (const [key, tick] of ticks) {
      const aim = wanted.has(key) ? 1 : 0;
      tick.a0 = instant ? aim : alphaOf(tick);
      tick.aT = aim;
    }
    for (const [key, def] of wanted) {
      if (ticks.has(key)) continue;
      const tick = { ...tickNode(def), a0: instant ? 1 : 0, aT: 1 };
      ticks.set(key, tick);
      gridlines.append(tick.node);
    }
    progress = instant ? 1 : 0;
    if (instant) prune();
  };
  const prune = () => {
    for (const [key, tick] of ticks) {
      if (tick.aT !== 0) {
        tick.a0 = 1;
        continue;
      }
      tick.node.remove();
      ticks.delete(key);
    }
  };

  const parts = CLASS_CURVES.map((c) => ({
    kind: curveKind(c),
    path: svg("polyline", { class: "cg-path", ...clipped }),
    dot: svg("circle", { class: "cg-dot", r: 3, cx: m.left + plotW, ...clipped }),
    leader: svg("line", { class: "cg-leader" }),
    text: svg("text", { class: "cg-label", "font-size": spec.font, "dominant-baseline": "central" }, c.label),
  }));
  const curveNodes = CLASS_CURVES.map((c, i) => svg("g", { class: `cg-curve ${parts[i].kind}` }, parts[i].path, parts[i].leader, parts[i].dot, parts[i].text));
  const wordNodes = ["poly", "hot"].map((kind) => svg("text", { class: `cg-word ${kind}`, "aria-hidden": "true", "font-size": spec.wordFont, "dominant-baseline": "central" }, words[kind]));

  const line = svg("line", { class: "cg-marker-line", y1: m.top, y2: bottom });
  const dots = CLASS_CURVES.map((c) => svg("circle", { class: `cg-marker-dot ${curveKind(c)}`, r: 4.5 }));
  const markerNode = svg("g", { class: "cg-marker", "aria-hidden": "true", ...clipped }, line, ...dots);
  const svgNode = svg("svg", { class: "cg", viewBox: `0 0 ${width} ${height}`, width, height, role: "img" },
    clip, gridlines, ...curveNodes, ...wordNodes, markerNode,
    svg("text", { class: "cg-axis", "font-size": 12, x: 4, y: 12 }, t("ui.views.growth.cls.axisY")),
    svg("text", { class: "cg-axis", "font-size": 12, x: m.left + plotW / 2, y: height - 6, "text-anchor": "middle" }, t("ui.views.growth.cls.axisX")));

  const label = () => svgNode.setAttribute("aria-label", t(st.scale === "linear" ? "ui.views.growth.cls.chartLabelLinear" : "ui.views.growth.cls.chartLabel"));

  // The curve up to the right edge nx, ending exactly on it (between two sampled sizes the curve is straight).
  const upTo = (list, nx) => {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].n <= nx) {
        out.push(list[i]);
        continue;
      }
      if (out.length && out[out.length - 1].n < nx) {
        const q = list[i - 1];
        out.push({ n: nx, f: q.f + ((list[i].f - q.f) * (nx - q.n)) / (list[i].n - q.n) });
      }
      break;
    }
    return out;
  };

  const paint = (view, e = progress) => {
    progress = e;
    const xOf = (at) => layout.xAt(at, view.nx);
    for (const tick of ticks.values()) {
      if (tick.kind === "x") tick.label.setAttribute("x", xOf(tick.value).toFixed(1));
      else {
        const at = layout.yf(classFrac(view, tick.value)).toFixed(1);
        tick.line.setAttribute("y1", at);
        tick.line.setAttribute("y2", at);
        tick.label.setAttribute("y", at);
      }
      tick.node.setAttribute("opacity", alphaOf(tick).toFixed(3));
    }
    if (e >= 1) prune();

    const shown = steps.map((list) => upTo(list.map((s, k) => ({ n: CLASS_N_MIN + k, f: classFrac(view, s) })), view.nx));
    const ends = shown.map((list, i) => layout.yf(Math.max(0, Math.min(1, list[list.length - 1].f))) - i * 1e-3);
    const placed = placeLabels(layout, words, ends);
    shown.forEach((list, i) => {
      const it = placed.items[i];
      const part = parts[i];
      const endF = list[list.length - 1].f;
      part.path.setAttribute("points", clipRising(list, CAP).map((p) => `${xOf(p.n).toFixed(1)},${layout.yf(p.f).toFixed(1)}`).join(" "));
      part.dot.setAttribute("cy", layout.yf(Math.min(endF, CAP)).toFixed(1));
      part.text.setAttribute("x", it.x);
      part.text.setAttribute("y", it.y.toFixed(1));
      part.leader.setAttribute("x1", it.end.x);
      part.leader.setAttribute("y1", it.end.y.toFixed(1));
      part.leader.setAttribute("x2", it.x - 3);
      part.leader.setAttribute("y2", it.y.toFixed(1));
      part.leader.setAttribute("opacity", it.leader && endF <= 1 ? 1 : 0);
    });
    placed.words.forEach((w, i) => {
      wordNodes[i].setAttribute("x", w.x);
      wordNodes[i].setAttribute("y", w.y.toFixed(1));
    });
    const marker = classMarker(layout, st.n, view);
    line.setAttribute("x1", marker.x.toFixed(2));
    line.setAttribute("x2", marker.x.toFixed(2));
    marker.dots.forEach((dot, i) => {
      dots[i].setAttribute("cx", marker.x.toFixed(2));
      dots[i].setAttribute("cy", dot.y.toFixed(2));
    });
  };

  const first = classView(st.scale, st.n, st.zoom);
  const motion = createMotion(first, paint, lerpClassView, opts.motion);
  retick(first, true);
  paint(first, 1);
  label();
  host.replaceChildren(svgNode);

  const retarget = (instant) => {
    const target = classView(st.scale, st.n, st.zoom);
    retick(target, instant || motion.reduced());
    motion.goTo(target, instant);
  };
  const state = () => ({ n: st.n, scale: st.scale, zoom: st.zoom, canZoomIn: st.zoom < maxZoom(st.n), canZoomOut: st.zoom > 0 });
  return {
    move(at) {
      st.n = at;
      st.zoom = clampZoom(at, st.zoom);
      retarget(st.scale === "log");
    },
    setScale(scale) {
      st.scale = scale;
      label();
      retarget(false);
    },
    setZoom(level) {
      st.zoom = clampZoom(st.n, level);
      retarget(false);
    },
    state,
    stop: () => motion.stop(),
  };
};

// One value per class at n, in the chart units (steps) and the table formatting.
export const classValues = (lang, n) => CLASS_CURVES.map((c) => ({ id: c.id, label: c.label, steps: classSteps(c, n), text: stepsText(lang, classSteps(c, n), DAY_OF_STEPS), out: infeasible(classSteps(c, n)) }));

// One column: every formula and its step count at the slider n.
const classTable = ({ t, lang }) => {
  // The caption is the n the counts are for, drawn centered under the table.
  const head = h("caption", { class: "live" });
  const cells = CLASS_CURVES.map(() => h("td", { class: "steps live" }));
  const table = h("table", { class: "cls-table" },
    head,
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("ui.views.growth.cls.colGrowth")),
      h("th", { scope: "col", class: "steps" }, t("ui.views.growth.cls.colSteps")))),
    h("tbody", {}, CLASS_CURVES.map((c, i) => h("tr", {}, h("th", { scope: "row" }, c.label), cells[i]))));
  const show = (n) => {
    head.textContent = `${t("ui.views.growth.n")} ${formatNumber(lang, n, {})}`;
    classValues(lang, n).forEach((v, i) => {
      cells[i].textContent = v.text;
      cells[i].classList.toggle("infeasible", v.out);
    });
  };
  return { table, show };
};

// The sentence a screen reader gets: every class at n, in one string.
export const classAnnouncement = (ctx, n) => {
  const { t, lang } = ctx;
  const list = classValues(lang, n).map((v) => `${v.label} ${v.text}`).join(", ");
  return t("ui.views.growth.cls.announce", { n: formatNumber(lang, n, {}), values: list });
};

const icon = (...children) => svg("svg", { viewBox: "0 0 24 24", class: "ico", "aria-hidden": "true" }, ...children);

const classPanel = (ctx) => {
  const { t, lang } = ctx;
  classN = storedClassN(ctx) ?? classN;
  // Scale and zoom are not remembered: the chart opens on the log scale, the fixed frame.
  let classScale = "log";
  let classZoom = 0;
  const host = h("div", { class: "cg-host" });
  let chart = drawClassChart(host, ctx, classN, { scale: classScale, zoom: classZoom });
  const { table, show } = classTable(ctx);

  const out = h("output", { for: "cls-n-slider" });
  const slider = h("input", {
    type: "range", id: "cls-n-slider", min: CLASS_N_MIN, max: CLASS_N_MAX, step: 1, value: classN,
    "aria-label": t("ui.views.growth.cls.sliderName"),
  });
  // Spoken sentence: polite, visually hidden, and rewritten at most once per LIVE_MS.
  const live = h("output", { class: "visually-hidden", "aria-live": "polite" });
  let liveTimer = null;
  const announce = () => {
    if (liveTimer !== null) return;
    liveTimer = setTimeout(() => {
      liveTimer = null;
      live.textContent = classAnnouncement(ctx, classN);
    }, LIVE_MS);
  };

  const caption = h("p", { class: "cls-cap" });
  const scaleButtons = CLASS_SCALES.map((id) => h("button", {
    type: "button", "aria-pressed": "false", onclick: () => setScale(id),
  }, t(`ui.views.growth.cls.scale.${id}`)));
  const scaleSwitch = h("div", { class: "switch", role: "group", "aria-label": t("ui.views.growth.cls.scale.label") }, scaleButtons);

  // aria-disabled, not disabled, so a button that has just reached its limit keeps the focus.
  const zoomButton = (key, shape, act) => {
    const name = t(`ui.views.growth.cls.zoom.${key}`);
    const button = h("button", {
      type: "button", class: "icon-btn", "aria-label": name, title: name, "aria-disabled": "false",
      onclick: () => { if (button.getAttribute("aria-disabled") !== "true") act(); },
    }, icon(shape));
    return button;
  };
  const zoomIn = zoomButton("in", svg("path", { d: "M12 5v14M5 12h14" }), () => zoomTo(classZoom + 1));
  const zoomOut = zoomButton("out", svg("path", { d: "M5 12h14" }), () => zoomTo(classZoom - 1));
  const zoomReset = zoomButton("reset", svg("path", { d: "M4 12a8 8 0 1 0 2.5-5.8M4 4.5v4h4" }), () => zoomTo(0));
  const zoomGroup = h("div", { class: "cg-zoom", role: "group", "aria-label": t("ui.views.growth.cls.zoom.label") }, zoomIn, zoomOut, zoomReset);

  const syncTools = () => {
    const state = chart.state();
    classZoom = state.zoom;
    scaleButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(CLASS_SCALES[i] === state.scale)));
    syncSwitch(scaleSwitch);
    zoomGroup.hidden = state.scale !== "linear";
    zoomIn.setAttribute("aria-disabled", String(!state.canZoomIn));
    zoomOut.setAttribute("aria-disabled", String(!state.canZoomOut));
    zoomReset.setAttribute("aria-disabled", String(state.zoom === 0));
    caption.textContent = t(state.scale === "linear" ? "ui.views.growth.cls.captionLinear" : "ui.views.growth.cls.caption");
  };
  const setScale = (id) => {
    classScale = id;
    chart.setScale(id);
    syncTools();
  };
  const zoomTo = (level) => {
    chart.setZoom(level);
    syncTools();
  };

  const apply = () => {
    out.textContent = formatNumber(lang, classN, {});
    chart.move(classN);
    show(classN);
    syncTools();
  };
  // One frame per burst of input events: the marker and the table move together.
  let frame = 0;
  slider.addEventListener("input", () => {
    classN = Number(slider.value);
    rememberClassN(ctx, classN);
    announce();
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      apply();
    });
  });
  apply();

  resizeObserver?.disconnect();
  if (typeof ResizeObserver === "function") {
    let last = sized(host);
    resizeObserver = new ResizeObserver(() => {
      if (!host.isConnected) {
        resizeObserver.disconnect();
        return;
      }
      const next = sized(host);
      if (next === last) return;
      last = next;
      chart.stop();
      chart = drawClassChart(host, ctx, classN, { scale: classScale, zoom: classZoom });
    });
    resizeObserver.observe(host);
  }
  return h("div", { class: "cls" },
    h("div", { class: "clock-ctl cls-ctl" },
      h("label", { for: "cls-n-slider" }, t("ui.views.growth.n")), out, slider,
      live),
    // The scale switch and zoom sit inside the chart frame, above the drawing.
    h("div", { class: "cg-frame" }, h("div", { class: "cg-tools" }, scaleSwitch, zoomGroup), host),
    caption,
    table,
    h("p", { class: "scale-note" }, t("ui.views.growth.cls.note")));
};

// A `.switch` tablist: the shared sliding block, roving tabindex, arrows wrap, Home and End jump.
const tabList = (ctx, panels, onSelect) => {
  const { t } = ctx;
  const tabs = GROWTH_TABS.map((id) => h("button", {
    type: "button",
    role: "tab",
    id: `growth-tab-${id}`,
    "aria-controls": `growth-panel-${id}`,
  }, t(`ui.views.growth.tabs.${id}`)));
  const list = h("div", { class: "switch", role: "tablist", "aria-label": t("ui.views.growth.tabs.label") }, tabs);
  const select = (id, focus, byUser) => {
    const index = GROWTH_TABS.indexOf(id);
    selectTab(list, index, focus);
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    if (byUser) onSelect(id);
  };
  bindTabs(list, (index, byKeyboard) => select(GROWTH_TABS[index], byKeyboard, true));
  return { list, select };
};

// Hairlines at the axis ticks, one set per row, so the tick labels above line up with the dots below.
const tickLines = () => AXIS_TICKS.map((tick) => {
  const line = h("span", { class: "tick-line" });
  line.style.setProperty("left", `${pos(tick.lg)}%`);
  return line;
});

export const render = (root, ctx) => {
  const { t, lang } = ctx;
  const rows = GROWTH.map((fn) => {
    const bar = svg("svg", { class: "dotbar", viewBox: `0 0 ${DOT_COUNT * 10} 10`, "aria-hidden": "true" },
      Array.from({ length: DOT_COUNT }, (_, i) => svg("circle", { cx: 5 + i * 10, cy: 5, r: 3 })));
    const value = h("span", { class: "cval" });
    const row = h("div", { class: `crow${isHot(fn) ? " hot" : ""}` },
      h("span", { class: "cfn" }, fn.label, h("small", {}, t(`growth.${fn.id}`))),
      h("span", { class: "track", "aria-hidden": "true" }, tickLines(), bar),
      value);
    return { fn, bar, value, row };
  });

  const out = h("output", { for: "n-slider" });
  const slider = h("input", { type: "range", id: "n-slider", min: N_MIN, max: N_MAX, value: currentN });

  const update = () => {
    out.textContent = formatNumber(lang, currentN, {});
    for (const r of rows) {
      const lg = logSeconds(r.fn, currentN);
      const text = durationText(t, lang, humanize(lg));
      const lit = litDots(lg);
      r.bar.childNodes.forEach((dot, i) => dot.classList.toggle("on", i < lit));
      r.value.textContent = outOfScale(lg) ? t("ui.views.growth.offScale", { value: text }) : text;
    }
  };
  slider.addEventListener("input", () => {
    currentN = Number(slider.value);
    update();
  });

  const axis = h("div", { class: "axis", "aria-hidden": "true" }, AXIS_TICKS.map((tick) => {
    const el = h("span", { class: "tick" }, t(`ui.views.growth.ticks.${tick.key}`));
    el.style.setProperty("left", `${pos(tick.lg)}%`);
    return el;
  }));

  const rowsBox = h("div", { class: "clock-rows" }, rows.map((r) => r.row));

  const clock = h("div", { class: "clock" },
    h("div", { class: "clock-ctl" }, h("label", { for: "n-slider" }, t("ui.views.growth.n")), out, slider, h("small", {}, t("ui.views.growth.rate"))),
    axis,
    rowsBox,
    h("p", { class: "scale-note" }, t("ui.views.growth.rawNote")));

  update();
  const panels = [
    h("div", { class: "tabpanel", role: "tabpanel", id: "growth-panel-raw", "aria-labelledby": "growth-tab-raw" }, clock),
    h("div", { class: "tabpanel", role: "tabpanel", id: "growth-panel-cls", "aria-labelledby": "growth-tab-cls" }, classPanel(ctx)),
  ];
  const { list, select } = tabList(ctx, panels, (id) => rememberGrowthTab(ctx, id));
  growthTab = storedGrowthTab(ctx) ?? growthTab;
  select(growthTab, false, false);
  root.append(h("div", { class: "plate" }, plateHead(ctx, "growth"), list, ...panels, plateFoot(ctx)));
};
