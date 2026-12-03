import { h, svg } from "./dom.js";
import { Field, readPalette, staticFieldPath } from "./field.js";
import { durationText, formatNumber, superscript } from "./format.js";
import { humanize, stepsText } from "./growth-math.js";

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const flags = () => new URLSearchParams(globalThis.location?.search ?? "");
export const RATE = 1e9;

// "2^n" candidates as text: exact up to a quadrillion, 1.84 x 10^19 beyond.
export const countText = (lang, value) => stepsText(lang, value);

export const timeText = (t, lang, steps) => {
  if (steps <= 0) return durationText(t, lang, { key: "ns", value: 0 });
  return durationText(t, lang, humanize(Math.log10(steps / RATE)));
};

// A field with a witness thread, the readouts around it, and the two verbs. The caller owns the buttons' meaning.
export const createStage = ({ t, lang }) => {
  const nf = (v) => formatNumber(lang, v, {});
  const canvas = h("canvas", { class: "hay-canvas", "aria-hidden": "true" });
  const mark = svg("g", { class: "hay-mark" });
  const thread = svg("path", { class: "hay-thread", fill: "none" });
  const ticks = svg("g", { class: "hay-ticks" });
  const overlay = svg("svg", { class: "hay-svg", "aria-hidden": "true", focusable: "false" }, thread, ticks, mark);
  const plate = h("p", { class: "hay-plate", hidden: true });
  const fallback = h("div", { class: "hay-fallback", hidden: true });
  const box = h("div", { class: "hay-box" }, canvas, overlay, plate, fallback);

  const live = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const countEl = h("b", { class: "hay-count" });
  const drawnEl = h("span", { class: "hay-drawn" });
  const nFixed = h("p", { class: "hay-n fixed" });
  const checkBtn = h("button", { type: "button", class: "primary hay-btn" }, t("ui.hay.check"));
  const findBtn = h("button", { type: "button", class: "primary hay-btn ghosted" }, t("ui.hay.find"));
  const checkRead = h("p", { class: "hay-read" });
  const findRead = h("p", { class: "hay-read" });
  const note = h("p", { class: "hay-note" });

  const hud = h("div", { class: "hay-hud" },
    h("div", { class: "hay-block" },
      h("span", { class: "eyebrow" }, t("ui.hay.space")),
      countEl, drawnEl, nFixed),
    h("div", { class: "hay-block verb" }, h("div", { class: "hay-verb" }, h("span", { class: "eyebrow" }, t("ui.hay.checkLabel")), checkBtn), checkRead),
    h("div", { class: "hay-block verb" }, h("div", { class: "hay-verb" }, h("span", { class: "eyebrow" }, t("ui.hay.findLabel")), findBtn), findRead),
    note, live);
  const el = h("section", { class: "hay", "aria-label": t("ui.hay.label") }, box, hud);

  const f = flags();
  const field = new Field(canvas, { backend: f.get("gl") === "0" ? "2d" : f.get("canvas") === "0" ? "gl" : "auto" });
  if (f.get("gl") === "0" && f.get("canvas") === "0") field.backend = "none";
  let frame = 0;
  let spec = null;
  let drawn = { bits: 1, count: 2, per: 1 };
  let threadState = null;
  let sweepFraction = 0;
  let size = { w: 0, h: 0 };
  let sweepCount = null;

  const cancel = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const shown = () => field.backend !== "none";

  const layoutDrawn = () => {
    const maxBits = shown() ? field.maxBits() : 8;
    let bits = Math.max(1, Math.min(spec.bitsTotal, maxBits));
    // A wide box takes the 2:1 layout (odd bits), a squarer one the 1:1 layout, when the sample allows a choice.
    if (!spec.exactCount && bits < spec.bitsTotal && size.w > 0) {
      const wide = size.w / Math.max(1, size.h) > 1.5;
      if (wide !== (bits % 2 === 1)) bits = wide ? bits + 1 : bits - 1;
    }
    const per = 2 ** (spec.bitsTotal - bits);
    const count = Math.max(1, Math.min(2 ** bits, spec.exactCount ? Math.ceil(spec.total / per) : 2 ** bits));
    drawn = { bits, count, per };
    if (shown()) field.setLayout(bits, count);
  };

  const dotOf = (candidate) => Math.min(drawn.count - 1, Math.floor(candidate / drawn.per));

  const renderTexts = () => {
    countEl.textContent = spec.bitsTotal === spec.n && spec.power
      ? `2${superscript(spec.n)} = ${countText(lang, spec.total)}`
      : countText(lang, spec.total);
    drawnEl.textContent = shown()
      ? `${t("ui.hay.drawn", { drawn: nf(drawn.count) })} · ${drawn.per === 1 ? t("ui.hay.eachOne") : t("ui.hay.each", { per: countText(lang, drawn.per) })}`
      : t("ui.hay.noCanvas");
    nFixed.textContent = spec.fixedLabel ?? "";
    note.textContent = spec.note ?? "";
  };

  const clearThread = () => {
    thread.removeAttribute("d");
    thread.removeAttribute("stroke-dasharray");
    ticks.replaceChildren();
    mark.replaceChildren();
    plate.hidden = true;
    threadState = null;
  };

  const placePlate = (x, y, text, rejected) => {
    plate.textContent = text;
    plate.classList.toggle("rejected", Boolean(rejected));
    plate.hidden = false;
    const pw = plate.offsetWidth || 90;
    const ph = plate.offsetHeight || 28;
    const right = x + 16 + pw < size.w - 4;
    const left = right ? x + 16 : Math.max(4, x - 16 - pw);
    const top = Math.max(4, Math.min(size.h - ph - 4, y - ph / 2));
    plate.style.setProperty("left", `${left.toFixed(1)}px`);
    plate.style.setProperty("top", `${top.toFixed(1)}px`);
  };

  // The thread: nested block centers from the whole field down to the one dot, drawn as a single stroke.
  const drawThread = ({ candidate, steps, ok, animate }) => {
    cancel();
    clearThread();
    if (!shown()) {
      staticThread(candidate, steps, ok);
      return;
    }
    const j = dotOf(candidate);
    const points = [];
    for (let m = drawn.bits; m >= 0; m--) points.push(field.blockCenter(j, m));
    const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
    thread.setAttribute("d", d);
    thread.classList.toggle("rejected", !ok);
    const total = thread.getTotalLength();
    const [ex, ey] = points[points.length - 1];
    const count = Math.max(1, Math.min(steps, 60));
    const dots = [];
    for (let i = 1; i <= count; i++) {
      const [x, y] = ((p) => [p.x, p.y])(thread.getPointAtLength((total * i) / count));
      dots.push(svg("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.4, class: "hay-tick" }));
    }
    const end = svg("g", { class: `hay-end${ok ? "" : " rejected"}` },
      svg("circle", { cx: ex, cy: ey, r: 9, class: "hay-ring" }),
      svg("circle", { cx: ex, cy: ey, r: 3.4, class: "hay-core" }));
    const finish = () => {
      ticks.replaceChildren(...dots);
      mark.replaceChildren(end);
      placePlate(ex, ey, ok ? t("ui.hay.threadLabel", { steps: nf(steps) }) : t("ui.hay.threadRejected", { steps: nf(steps) }), !ok);
      thread.removeAttribute("stroke-dasharray");
      thread.removeAttribute("stroke-dashoffset");
    };
    threadState = { candidate, steps, ok };
    if (!animate || prefersReducedMotion()) {
      finish();
      return;
    }
    thread.setAttribute("stroke-dasharray", total.toFixed(1));
    thread.setAttribute("stroke-dashoffset", total.toFixed(1));
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const e = 1 - (1 - p) ** 3;
      thread.setAttribute("stroke-dashoffset", (total * (1 - e)).toFixed(1));
      if (p < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
  };

  // Neither WebGL2 nor 2D: a small static field and the end state.
  const staticThread = (candidate, steps, ok) => {
    fallback.hidden = false;
    plate.hidden = true;
    threadState = { candidate, steps, ok };
  };

  const buildFallback = () => {
    const w = 360;
    const hh = 360;
    const { d, drawn: n } = staticFieldPath(spec.bitsTotal, w, hh);
    fallback.replaceChildren(svg("svg", { viewBox: `0 0 ${w} ${hh}`, class: "hay-fb", role: "img", "aria-label": t("ui.hay.fallbackLabel", { drawn: nf(n), total: countText(lang, spec.total) }) },
      svg("path", { d, class: "hay-fb-dots" })));
    fallback.hidden = false;
  };

  const redraw = () => {
    if (!spec || !shown()) return;
    field.draw();
  };

  const refit = () => {
    if (!spec) return;
    const r = box.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
    size = { w: r.width, h: r.height };
    overlay.setAttribute("viewBox", `0 0 ${r.width.toFixed(1)} ${r.height.toFixed(1)}`);
    if (shown()) {
      field.resize(r.width, r.height, dpr);
      const before = drawn.bits;
      layoutDrawn();
      if (before !== drawn.bits) renderTexts();
      field.setPalette(readPalette());
      sweepCount = sweepCount === null ? null : sweepFraction * drawn.count;
      field.setState({ sweep: sweepCount ?? 0, reveal: drawn.count, solutions: spec.solutionDots?.(dotOf) ?? [] });
      field.draw();
    }
    if (threadState) drawThread({ ...threadState, animate: false });
  };

  const observer = new ResizeObserver(() => refit());
  observer.observe(box);
  const themeWatch = () => {
    if (shown() && spec) {
      field.setPalette(readPalette());
      redraw();
    }
  };
  const mo = new MutationObserver(themeWatch);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  globalThis.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", themeWatch);

  const solutionDots = () => spec.solutionDots?.(dotOf) ?? [];

  const setSweep = (fraction, tested) => {
    sweepFraction = fraction;
    sweepCount = fraction * drawn.count;
    if (shown()) {
      field.setState({ sweep: sweepCount, reveal: drawn.count, solutions: solutionDots() });
      field.draw();
    }
    if (tested !== undefined) {
      findRead.textContent = tested === 0 ? "" : t("ui.hay.findRead", { tested: countText(lang, tested), total: countText(lang, spec.total), time: timeText(t, lang, tested) });
    }
  };

  const reveal = () => {
    if (!shown()) return;
    if (prefersReducedMotion()) {
      field.setState({ reveal: drawn.count });
      field.draw();
      return;
    }
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      field.setState({ reveal: Math.ceil(drawn.count * (1 - (1 - p) ** 2)), sweep: sweepCount ?? 0, solutions: solutionDots() });
      field.draw();
      if (p < 1) frame = requestAnimationFrame(step);
    };
    field.setState({ reveal: 0 });
    frame = requestAnimationFrame(step);
  };

  return {
    el, hud, checkBtn, findBtn, live,
    backend: () => field.backend,
    // spec: { n, total, bitsTotal, exactCount, solutionDots, fixedLabel, note, power }
    setSpec(next, { animate = true } = {}) {
      cancel();
      spec = next;
      sweepCount = null;
      sweepFraction = 0;
      clearThread();
      checkRead.textContent = "";
      findRead.textContent = "";
      fallback.hidden = true;
      const r = box.getBoundingClientRect();
      if (shown() && r.width > 8) {
        field.resize(r.width, r.height, Math.min(globalThis.devicePixelRatio || 1, 1.5));
        field.setPalette(readPalette());
      }
      size = { w: r.width, h: r.height };
      layoutDrawn();
      renderTexts();
      if (!shown()) buildFallback();
      else if (animate) reveal();
      else {
        field.setState({ reveal: drawn.count, sweep: sweepCount ?? 0, solutions: [] });
        field.draw();
      }
      },
    showThread({ candidate, steps, ok, animate = true }) {
      drawThread({ candidate, steps, ok, animate });
      checkRead.textContent = t(ok ? "ui.hay.checkRead" : "ui.hay.checkReadRejected", { steps: nf(steps), time: timeText(t, lang, steps) });
      live.textContent = `${checkRead.textContent}`;
    },
    clearThread,
    setSweep,
    sweepFraction: () => sweepFraction,
    // A sweep of the whole field in `duration` ms; the counter runs at the real step count.
    sweep({ duration = 2600, onDone } = {}) {
      cancel();
      clearThread();
      checkRead.textContent = "";
      const total = spec.total;
      const finishSweep = () => {
        setSweep(1, total);
        live.textContent = findRead.textContent;
        onDone?.();
      };
      if (prefersReducedMotion() || !shown()) {
        finishSweep();
        return;
      }
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / duration);
        setSweep(p, Math.floor(total * p));
        if (p < 1) frame = requestAnimationFrame(step);
        else finishSweep();
      };
      frame = requestAnimationFrame(step);
    },
    setFindText(text) {
      findRead.textContent = text;
    },
    setCheckText(text) {
      checkRead.textContent = text;
    },
    refit,
    stop: cancel,
    destroy() {
      cancel();
      observer.disconnect();
      mo.disconnect();
      field.dispose();
    },
  };
};
