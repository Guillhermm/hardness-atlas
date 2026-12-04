import { h, svg } from "../dom.js";
import {
  AXIS_TICKS, CLASS_CURVES, CLASS_N_MAX, CLASS_N_MIN, GROWTH, classAxisMax, classGridExponents, classSteps,
  DAY_OF_STEPS, DOT_COUNT, CLASS_N_DEFAULT, dodge, gridLabel, humanize, infeasible, isHot, litDots, logSeconds, outOfScale, pos, stepsText,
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

// Chart geometry in chart units: margins, plot size and the two scales (n to x, log10 steps to y). The right margin
// holds the labels.
export const classLayout = (width, height) => {
  const narrow = width < 480;
  const spec = labelSpec(narrow);
  const textW = Math.max(...CLASS_CURVES.map((c) => c.label.length)) * spec.glyph;
  const wordW = WORD_MAX_CHARS * (WORD_FONT * 0.66);
  const m = { left: 58, top: 14, bottom: 44, right: spec.pad + Math.ceil(Math.max(textW, wordW)) + 4 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const top = classAxisMax();
  return {
    narrow, m, plotW, plotH, top, width, height,
    x: (n) => m.left + ((n - CLASS_N_MIN) / (CLASS_N_MAX - CLASS_N_MIN)) * plotW,
    y: (lg) => m.top + plotH - (lg / top) * plotH,
  };
};

// Direct labels: each curve is labeled at its end, in the right margin, dodged only as far as needed (a short leader
// joins a moved label to its end). One uppercase word per group sits above the topmost label of that group. Every item
// carries its bounding box for the overlap tests.
export const placeLabels = (layout, labelWords) => {
  const { m, plotH, x, y, narrow } = layout;
  const spec = labelSpec(narrow);
  const half = spec.font / 2;
  const boxOf = (ax, ay, w, h) => ({ x1: ax, x2: ax + w, y1: ay - h / 2, y2: ay + h / 2 });
  const labelX = x(CLASS_N_MAX) + spec.pad;
  const items = CLASS_CURVES.map((c) => {
    const end = { x: x(CLASS_N_MAX), y: y(c.log10(CLASS_N_MAX)) };
    return { id: c.id, kind: curveKind(c), label: c.label, width: c.label.length * spec.glyph, end, x: labelX, y: end.y };
  });
  // Room above each group for its word: the gap between neighbors is widened where a group starts.
  const wordRoom = spec.wordFont + 8;
  const floor = m.top + half + wordRoom;
  // The bottom label stays on the baseline, clear of the x tick under the plot end.
  const placed = dodge(items.map((it) => it.y), spec.gap, floor, m.top + plotH);
  items.forEach((it, k) => { it.y = placed[k]; });
  const polyItems = items.filter((it) => it.kind === "poly");
  const hotItems = items.filter((it) => it.kind === "hot");
  const polyTop = Math.min(...polyItems.map((it) => it.y));
  // The exponential labels must clear the polynomial word.
  let ceiling = polyTop - half - wordRoom - half;
  for (const it of [...hotItems].sort((a, b) => b.y - a.y)) {
    it.y = Math.max(floor, Math.min(it.y, ceiling));
    ceiling = it.y - spec.gap;
  }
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
export const classMarker = (layout, n) => ({
  x: layout.x(n),
  dots: CLASS_CURVES.map((c) => ({ id: c.id, y: layout.y(c.log10(n)) })),
});

// The "By complexity" chart: step counts for n = 1..20 on a log axis up to 10¹⁹, each curve labeled at its own end. The
// frame stays fixed while the n slider
// moves a marker across it, so the eye compares the same curves at different n instead of guessing whether the curve or
// the axis changed. Returns move(n), which only repositions the marker.
export const drawClassChart = (host, ctx, n = classN) => {
  const { t } = ctx;
  const { width, height } = chartSize(host.clientWidth);
  const layout = classLayout(width, height);
  const { m, plotW, plotH, x, y } = layout;

  const grid = classGridExponents().flatMap((e) => [
    svg("line", { class: "cg-line", x1: m.left, x2: m.left + plotW, y1: y(e), y2: y(e) }),
    svg("text", { class: "cg-tick", "font-size": 11, x: m.left - 6, y: y(e), "text-anchor": "end", "dominant-baseline": "central" }, gridLabel(e)),
  ]);
  const xTicks = [1, 5, 10, 15, 20].map((tick) => svg("text", { class: "cg-tick", "font-size": 11, x: x(tick), y: m.top + plotH + 16, "text-anchor": "middle" }, String(tick)));

  const { items, words, spec } = placeLabels(layout, { poly: t("ui.views.growth.cls.poly"), hot: t("ui.views.growth.cls.expo") });
  const wordNodes = words.map((w) => svg("text", { class: `cg-word ${w.kind}`, "aria-hidden": "true", "font-size": spec.wordFont, x: w.x, y: w.y, "dominant-baseline": "central" }, w.text));
  const curves = CLASS_CURVES.map((c, i) => {
    const it = items[i];
    const points = Array.from({ length: CLASS_N_MAX - CLASS_N_MIN + 1 }, (_, k) => {
      const at = CLASS_N_MIN + k;
      return `${x(at).toFixed(1)},${y(c.log10(at)).toFixed(1)}`;
    });
    return svg("g", { class: `cg-curve ${it.kind}` },
      svg("polyline", { points: points.join(" "), class: "cg-path" }),
      it.leader ? svg("line", { class: "cg-leader", x1: it.end.x, y1: it.end.y, x2: it.x - 3, y2: it.y }) : null,
      svg("circle", { class: "cg-dot", cx: it.end.x, cy: it.end.y, r: 3 }),
      svg("text", { class: "cg-label", "font-size": spec.font, x: it.x, y: it.y, "dominant-baseline": "central" }, c.label));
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
    ...grid, ...xTicks, ...curves, ...wordNodes,
    svg("g", { class: "cg-marker", "aria-hidden": "true" }, line, ...dots),
    svg("text", { class: "cg-axis", "font-size": 12, x: m.left + plotW / 2, y: height - 6, "text-anchor": "middle" }, t("ui.views.growth.cls.axisX")),
    svg("text", { class: "cg-axis", "font-size": 12, transform: `translate(11 ${m.top + plotH / 2}) rotate(-90)`, "text-anchor": "middle" }, t("ui.views.growth.cls.axisY"))));
  return { move };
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
