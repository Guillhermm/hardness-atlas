import { h, svg } from "../dom.js";
import {
  AXIS_TICKS, CLASS_CURVES, CLASS_N_MAX, CLASS_N_MIN, CLASS_TABLE_N, GROWTH, classAxisMax, classGridExponents, classSteps,
  DOT_COUNT, CLASS_N_DEFAULT, dodge, gridLabel, humanize, isHot, litDots, logSeconds, outOfScale, pos, stepsText,
} from "../growth-math.js";
import { durationText, formatNumber } from "../format.js";
import { GROWTH_TABS, setClassN, setGrowthTab } from "../preferences.js";
import { bindTabs, selectTab } from "../switch.js";
import { plateFoot, plateHead } from "./plate.js";

const N_MIN = 5;
const N_MAX = 100;
let currentN = 30;

let growthTab = GROWTH_TABS[0];
let classN = CLASS_N_DEFAULT;
let resizeObserver = null;

// Counts from ten million up read as a × 10ᵏ in the table, so n! never runs past its column.
const TABLE_SCI_FROM = 1e7;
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

// Label column geometry: plate size, how far the column sits from the plot end, the padding of the group boxes and
// the room their captions take under them.
export const labelBox = (narrow) => {
  const font = narrow ? 11 : 12;
  const plateH = narrow ? 16 : 18;
  const plateW = Math.max(...CLASS_CURVES.map((c) => c.label.length)) * font * 0.6 + 8;
  return { font, plateH, plateW, gap: plateH + 3, lead: narrow ? 22 : 36, pad: 5, caption: 14 };
};

// Places the end labels in two boxed groups, polynomial and exponential, each captioned underneath. Polynomial
// labels spread from their curve ends and may run below the plot into the bottom margin; the exponential pair stacks
// around the middle of its two ends and is lifted, if needed, to clear the polynomial box and its caption.
// ends holds the y of each curve end in CLASS_CURVES order (bottom to top); returns the label ys and the top and bottom of each box.
export const groupLabels = (ends, box, top, bottom) => {
  const half = box.plateH / 2;
  const ys = [...ends];
  const poly = CLASS_CURVES.map((c, i) => i).filter((i) => curveKind(CLASS_CURVES[i]) === "poly");
  const hot = CLASS_CURVES.map((c, i) => i).filter((i) => curveKind(CLASS_CURVES[i]) === "hot");
  const placed = dodge(poly.map((i) => ends[i]), box.gap, top + half + box.pad, bottom - box.caption - box.pad - half);
  poly.forEach((i, k) => { ys[i] = placed[k]; });
  const polyTop = Math.min(...poly.map((i) => ys[i])) - half - box.pad;
  const mid = hot.reduce((sum, i) => sum + ends[i], 0) / hot.length;
  const lowest = Math.min(mid + ((hot.length - 1) * box.gap) / 2, polyTop - 10 - box.caption - box.pad - half);
  hot.forEach((i, k) => { ys[i] = Math.max(top + half + box.pad + (hot.length - 1 - k) * box.gap, lowest - k * box.gap); });
  const span = (ids) => ({ y1: Math.min(...ids.map((i) => ys[i])) - half - box.pad, y2: Math.max(...ids.map((i) => ys[i])) + half + box.pad });
  return { ys, boxes: [{ kind: "poly", ...span(poly) }, { kind: "hot", ...span(hot) }] };
};

// Chart geometry in chart units: margins, plot size and the two scales (n to x, log10 steps to y).
export const classLayout = (width, height) => {
  const narrow = width < 480;
  const box = labelBox(narrow);
  const m = { left: 58, top: 14, bottom: 44, right: box.lead + box.plateW + 2 * box.pad + 4 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const top = classAxisMax();
  return {
    narrow, m, plotW, plotH, top,
    x: (n) => m.left + ((n - CLASS_N_MIN) / (CLASS_N_MAX - CLASS_N_MIN)) * plotW,
    y: (lg) => m.top + plotH - (lg / top) * plotH,
  };
};

// Where the marker for input size n goes: one x for the vertical line and a y per curve for its dot.
export const classMarker = (layout, n) => ({
  x: layout.x(n),
  dots: CLASS_CURVES.map((c) => ({ id: c.id, y: layout.y(c.log10(n)) })),
});

// The "By class" chart: step counts for n = 1..20 on a log axis, labeled at the right end of each curve. The frame stays
// fixed while the n slider moves a marker across it, so the eye compares the same curves at different n instead of
// guessing whether the curve or the axis changed. Returns move(n), which only repositions the marker.
export const drawClassChart = (host, ctx, n = classN) => {
  const { t } = ctx;
  const { width, height } = chartSize(host.clientWidth);
  const layout = classLayout(width, height);
  const { narrow, m, plotW, plotH, x, y } = layout;

  const grid = classGridExponents().flatMap((e) => [
    svg("line", { class: "cg-line", x1: m.left, x2: m.left + plotW, y1: y(e), y2: y(e) }),
    svg("text", { class: "cg-tick", "font-size": 11, x: m.left - 6, y: y(e), "text-anchor": "end", "dominant-baseline": "central" }, gridLabel(e)),
  ]);
  const xTicks = [1, 5, 10, 15, 20].map((tick) => svg("text", { class: "cg-tick", "font-size": 11, x: x(tick), y: m.top + plotH + 16, "text-anchor": "middle" }, String(tick)));

  const ends = CLASS_CURVES.map((c) => y(c.log10(CLASS_N_MAX)));
  const box = labelBox(narrow);
  const { ys: labelYs, boxes } = groupLabels(ends, box, m.top, height - 4);
  const boxX = m.left + plotW + box.lead;
  const labelX = boxX + box.pad + 4;
  const groups = boxes.map((b) => svg("g", { class: `cg-group ${b.kind}`, "aria-hidden": "true" },
    svg("rect", { x: boxX, y: b.y1, width: box.plateW + 2 * box.pad, height: b.y2 - b.y1 }),
    svg("text", { x: boxX + (box.plateW + 2 * box.pad) / 2, y: b.y2 + 11, "font-size": 9, "text-anchor": "middle" },
      t(`ui.views.growth.cls.${b.kind === "hot" ? "expo" : "poly"}`))));
  const curves = CLASS_CURVES.map((c, i) => {
    const points = Array.from({ length: CLASS_N_MAX - CLASS_N_MIN + 1 }, (_, k) => {
      const at = CLASS_N_MIN + k;
      return `${x(at).toFixed(1)},${y(c.log10(at)).toFixed(1)}`;
    });
    return svg("g", { class: `cg-curve ${curveKind(c)}` },
      svg("polyline", { points: points.join(" "), class: "cg-path" }),
      svg("line", { class: "cg-leader", x1: x(CLASS_N_MAX), y1: ends[i], x2: labelX - 4, y2: labelYs[i] }),
      svg("circle", { class: "cg-dot", cx: x(CLASS_N_MAX), cy: ends[i], r: 3 }),
      svg("text", { class: "cg-label", "font-size": box.font, x: labelX, y: labelYs[i], "dominant-baseline": "central" }, c.label));
  });

  const line = svg("line", { class: "cg-marker-line", y1: m.top, y2: m.top + plotH });
  const dots = CLASS_CURVES.map((c) => svg("circle", { class: `cg-marker-dot ${curveKind(c)}`, r: 4.5 }));
  const move = (at) => {
    const marker = classMarker(layout, at);
    line.setAttribute("x1", marker.x.toFixed(2));
    line.setAttribute("x2", marker.x.toFixed(2));
    marker.dots.forEach((dot, i) => {
      dots[i].setAttribute("cx", marker.x.toFixed(2));
      dots[i].setAttribute("cy", dot.y.toFixed(2));
    });
  };
  move(n);

  host.replaceChildren(svg("svg", { class: "cg", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": t("ui.views.growth.cls.chartLabel") },
    ...grid, ...xTicks, ...groups, ...curves,
    svg("g", { class: "cg-marker", "aria-hidden": "true" }, line, ...dots),
    svg("text", { class: "cg-axis", "font-size": 12, x: m.left + plotW / 2, y: height - 6, "text-anchor": "middle" }, t("ui.views.growth.cls.axisX")),
    svg("text", { class: "cg-axis", "font-size": 12, transform: `translate(11 ${m.top + plotH / 2}) rotate(-90)`, "text-anchor": "middle" }, t("ui.views.growth.cls.axisY"))));
  return { move };
};

// One value per class at n, in the chart units (steps) and the table formatting.
export const classValues = (lang, n) => CLASS_CURVES.map((c) => ({ id: c.id, label: c.label, steps: classSteps(c, n), text: stepsText(lang, classSteps(c, n), TABLE_SCI_FROM) }));

// Fixed columns at the CLASS_TABLE_N anchors, then one live column that follows the slider.
const classTable = ({ t, lang }) => {
  const nLabel = (n) => `${t("ui.views.growth.n")} ${n}`;
  const liveHead = h("th", { scope: "col", class: "steps live" });
  const liveCells = CLASS_CURVES.map(() => h("td", { class: "steps live" }));
  const table = h("table", { class: "cls-table" },
    h("caption", {}, t("ui.views.growth.cls.tableCaption")),
    h("thead", {}, h("tr", {},
      h("th", { scope: "col" }, t("ui.views.growth.cls.colGrowth")),
      CLASS_TABLE_N.map((n) => h("th", { scope: "col", class: "steps" }, nLabel(n))),
      liveHead)),
    h("tbody", {}, CLASS_CURVES.map((c, i) => h("tr", {},
      h("th", { scope: "row" }, c.label),
      CLASS_TABLE_N.map((n) => h("td", { class: "steps" }, stepsText(lang, classSteps(c, n), TABLE_SCI_FROM))),
      liveCells[i]))));
  const show = (n) => {
    liveHead.textContent = nLabel(formatNumber(lang, n, {}));
    classValues(lang, n).forEach((v, i) => { liveCells[i].textContent = v.text; });
  };
  return { table, show };
};

// The sentence a screen reader gets: every class at n, in one string.
export const classAnnouncement = (ctx, n) => {
  const { t, lang } = ctx;
  const list = classValues(lang, n).map((v) => `${v.label} ${v.text}`).join(", ");
  return t("ui.views.growth.cls.announce", { n: formatNumber(lang, n, {}), values: list });
};

const classPanel = (ctx) => {
  const { t, lang } = ctx;
  classN = storedClassN(ctx) ?? classN;
  const host = h("div", { class: "cg-host" });
  let chart = drawClassChart(host, ctx, classN);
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

  const apply = () => {
    out.textContent = formatNumber(lang, classN, {});
    chart.move(classN);
    show(classN);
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
      chart = drawClassChart(host, ctx, classN);
    });
    resizeObserver.observe(host);
  }
  return h("div", { class: "cls" },
    h("div", { class: "clock-ctl cls-ctl" },
      h("label", { for: "cls-n-slider" }, t("ui.views.growth.n")), out, slider,
      h("small", {}, t("ui.views.growth.cls.sliderHint")),
      live),
    host,
    h("p", { class: "cls-cap" }, t("ui.views.growth.cls.caption")),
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

export const render = (root, ctx) => {
  const { t, lang } = ctx;
  const rows = GROWTH.map((fn) => {
    const bar = svg("svg", { class: "dotbar", viewBox: `0 0 ${DOT_COUNT * 10} 10`, "aria-hidden": "true" },
      Array.from({ length: DOT_COUNT }, (_, i) => svg("circle", { cx: 5 + i * 10, cy: 5, r: 3 })));
    const value = h("span", { class: "cval" });
    const row = h("div", { class: `crow${isHot(fn) ? " hot" : ""}` },
      h("span", { class: "cfn" }, fn.label, h("small", {}, t(`growth.${fn.id}`))),
      h("span", { class: "track", "aria-hidden": "true" }, bar),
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
