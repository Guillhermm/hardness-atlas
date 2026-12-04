import { h, svg } from "../dom.js";
import {
  AXIS_TICKS, CLASS_CURVES, CLASS_N_MAX, CLASS_N_MIN, CLASS_TABLE_N, GROWTH, classAxisMax, classGridExponents, classSteps,
  DOT_COUNT, dodge, gridLabel, humanize, isHot, litDots, logSeconds, outOfScale, pos, stepsText,
} from "../growth-math.js";
import { durationText, formatNumber } from "../format.js";
import { GROWTH_TABS, setGrowthTab } from "../preferences.js";
import { plateFoot, plateHead } from "./plate.js";

const N_MIN = 5;
const N_MAX = 100;
let currentN = 30;

let growthTab = GROWTH_TABS[0];
let resizeObserver = null;

// ctx.prefs comes from loadPreferences, which already dropped any stored value outside GROWTH_TABS.
const storedGrowthTab = (ctx) => ctx.prefs?.growthTab ?? null;
const rememberGrowthTab = (ctx, tab) => {
  growthTab = tab;
  if (!ctx.prefs) return;
  setGrowthTab(ctx.prefs, tab);
  ctx.savePrefs?.();
};

// Width follows the box between 280 and 960. Above 760 the chart gets room to breathe, so it is taller too.
export const chartSize = (available) => {
  const width = Math.max(280, Math.min(960, available || 640));
  return { width, height: width > 760 ? 400 : width < 480 ? 300 : 340 };
};
// Gap between end labels, in chart units: tighter on a narrow chart.
export const labelGap = (width) => (width < 480 ? 18 : 21);

const sized = (host) => chartSize(host.clientWidth).width;

// The "By class" chart: step counts for n = 1..20 on a log axis, labeled at the right end of each curve.
export const drawClassChart = (host, ctx) => {
  const { t } = ctx;
  const { width, height } = chartSize(host.clientWidth);
  const narrow = width < 480;
  const m = { left: 58, top: 14, bottom: 44, right: narrow ? 80 : 104 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const top = classAxisMax();
  const x = (n) => m.left + ((n - CLASS_N_MIN) / (CLASS_N_MAX - CLASS_N_MIN)) * plotW;
  const y = (lg) => m.top + plotH - (lg / top) * plotH;

  const grid = classGridExponents().flatMap((e) => [
    svg("line", { class: "cg-line", x1: m.left, x2: m.left + plotW, y1: y(e), y2: y(e) }),
    svg("text", { class: "cg-tick", "font-size": 11, x: m.left - 6, y: y(e), "text-anchor": "end", "dominant-baseline": "central" }, gridLabel(e)),
  ]);
  const xTicks = [1, 5, 10, 15, 20].map((n) => svg("text", { class: "cg-tick", "font-size": 11, x: x(n), y: m.top + plotH + 16, "text-anchor": "middle" }, String(n)));

  const ends = CLASS_CURVES.map((c) => y(c.log10(CLASS_N_MAX)));
  const labelYs = dodge(ends, labelGap(width), m.top + 6, m.top + plotH);
  const curves = CLASS_CURVES.map((c, i) => {
    const points = Array.from({ length: CLASS_N_MAX - CLASS_N_MIN + 1 }, (_, k) => {
      const n = CLASS_N_MIN + k;
      return `${x(n).toFixed(1)},${y(c.log10(n)).toFixed(1)}`;
    });
    const hot = c.id === "o-two-to-n" || c.id === "o-n-factorial";
    const labelX = m.left + plotW + 10;
    return svg("g", { class: `cg-curve${hot ? " hot" : ""}` },
      svg("polyline", { points: points.join(" "), class: "cg-path" }),
      svg("rect", { class: "cg-labelplate", x: labelX - 4, y: labelYs[i] - (narrow ? 8 : 9), width: c.label.length * (narrow ? 11 : 12) * 0.6 + 8, height: narrow ? 16 : 18 }),
      svg("line", { class: "cg-leader", x1: x(CLASS_N_MAX), y1: ends[i], x2: labelX - 3, y2: labelYs[i] }),
      svg("circle", { class: "cg-dot", cx: x(CLASS_N_MAX), cy: ends[i], r: 3 }),
      svg("text", { class: "cg-label", "font-size": narrow ? 11 : 12, x: labelX, y: labelYs[i], "dominant-baseline": "central" }, c.label));
  });

  host.replaceChildren(svg("svg", { class: "cg", viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": t("ui.views.growth.cls.chartLabel") },
    ...grid, ...xTicks, ...curves,
    svg("text", { class: "cg-axis", "font-size": 12, x: m.left + plotW / 2, y: height - 6, "text-anchor": "middle" }, t("ui.views.growth.cls.axisX")),
    svg("text", { class: "cg-axis", "font-size": 12, transform: `translate(11 ${m.top + plotH / 2}) rotate(-90)`, "text-anchor": "middle" }, t("ui.views.growth.cls.axisY"))));
};

const classTable = ({ t, lang }) => h("table", { class: "cls-table" },
  h("caption", {}, t("ui.views.growth.cls.tableCaption")),
  h("thead", {}, h("tr", {},
    h("th", { scope: "col" }, t("ui.views.growth.cls.colGrowth")),
    CLASS_TABLE_N.map((n) => h("th", { scope: "col", class: "steps" }, `${t("ui.views.growth.n")} ${n}`)))),
  h("tbody", {}, CLASS_CURVES.map((c) => h("tr", {},
    h("th", { scope: "row" }, c.label),
    CLASS_TABLE_N.map((n) => h("td", { class: "steps" }, stepsText(lang, classSteps(c, n))))))));

const classPanel = (ctx) => {
  const host = h("div", { class: "cg-host" });
  drawClassChart(host, ctx);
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
      drawClassChart(host, ctx);
    });
    resizeObserver.observe(host);
  }
  return h("div", { class: "cls" },
    host,
    h("p", { class: "cls-cap" }, ctx.t("ui.views.growth.cls.caption")),
    classTable(ctx),
    h("p", { class: "scale-note" }, ctx.t("ui.views.growth.cls.note")));
};

// Tablist with roving tabindex: arrows move and select, Home and End jump.
const tabList = (ctx, panels, onSelect) => {
  const { t } = ctx;
  const tabs = GROWTH_TABS.map((id) => h("button", {
    type: "button",
    role: "tab",
    id: `growth-tab-${id}`,
    "aria-controls": `growth-panel-${id}`,
    onclick: () => select(id, false, true),
    onkeydown: (event) => {
      const at = GROWTH_TABS.indexOf(id);
      const next = { ArrowRight: (at + 1) % GROWTH_TABS.length, ArrowLeft: (at + GROWTH_TABS.length - 1) % GROWTH_TABS.length, Home: 0, End: GROWTH_TABS.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(GROWTH_TABS[next], true, true);
    },
  }, t(`ui.views.growth.tabs.${id}`)));
  const select = (id, focus, byUser) => {
    tabs.forEach((tab, i) => {
      const on = GROWTH_TABS[i] === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
    });
    if (focus) tabs[GROWTH_TABS.indexOf(id)].focus();
    if (byUser) onSelect(id);
  };
  const list = h("div", { class: "growth-tabs", role: "tablist", "aria-label": t("ui.views.growth.tabs.label") }, tabs);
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
