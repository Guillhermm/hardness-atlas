import { h, svg } from "./dom.js";
import { Field, readPalette, staticFieldPath } from "./field.js";
import { formatNumber } from "./format.js";
import { stepsText } from "./growth-math.js";

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const flags = () => new URLSearchParams(globalThis.location?.search ?? "");

// "2^n" candidates as text: exact up to a quadrillion, 1.84 x 10^19 beyond.
export const countText = (lang, value) => stepsText(lang, value);

// A plain illustration of the challenge above it: the dots, a ring on the checked answer and one status line. It has no controls; the caller drives it.
export const createStage = ({ t, lang }) => {
  const nf = (v) => formatNumber(lang, v, {});
  const canvas = h("canvas", { class: "hay-canvas", "aria-hidden": "true" });
  const mark = svg("g", { class: "hay-mark" });
  const overlay = svg("svg", { class: "hay-svg", "aria-hidden": "true", focusable: "false" }, mark);
  const plate = h("p", { class: "hay-plate", hidden: true });
  const fallback = h("div", { class: "hay-fallback", hidden: true });
  const box = h("div", { class: "hay-box" }, canvas, overlay, plate, fallback);

  const live = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const sentence = h("p", { class: "hay-sentence" });
  const status = h("p", { class: "hay-status" });
  const el = h("section", { class: "hay", "aria-label": t("ui.hay.label") },
    h("p", { class: "eyebrow" }, t("ui.hay.eyebrow")), sentence, box, status, live);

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

  let revealing = false;

  // Stopping the draw-in (a check right after the case opens) completes it, so no dot is left undrawn.
  const cancel = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (revealing) {
      revealing = false;
      field.setState({ reveal: drawn.count });
      field.draw();
    }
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

  // Drawn dots may stand for several answers; the status wording follows.
  const sampled = () => drawn.per > 1;
  const setStatus = (key, params = {}) => {
    status.textContent = t(`ui.hay.${key}`, params);
  };
  const idle = () => setStatus("idle");

  const renderTexts = () => {
    sentence.textContent = !shown()
      ? `${spec.sentence} ${t("ui.hay.noCanvas")}`
      : sampled() ? `${spec.sentence} ${t("ui.hay.each", { per: countText(lang, drawn.per) })}` : spec.sentence;
  };

  const wipeThread = () => {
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

  // The checked answer: a ring on its one dot and a label with the steps it took. No path: the steps of a
  // check are not places in the field, so drawing them across it would only suggest they were.
  const drawThread = ({ candidate, steps, ok, animate }) => {
    cancel();
    wipeThread();
    if (!shown()) {
      staticThread(candidate, steps, ok);
      return;
    }
    const [ex, ey] = field.blockCenter(dotOf(candidate), 0);
    const end = svg("g", { class: `hay-end${ok ? "" : " rejected"}${animate && !prefersReducedMotion() ? " arrive" : ""}` },
      svg("circle", { cx: ex, cy: ey, r: 9, class: "hay-ring" }),
      svg("circle", { cx: ex, cy: ey, r: 3.4, class: "hay-core" }));
    mark.replaceChildren(end);
    placePlate(ex, ey, ok ? t("ui.hay.threadLabel", { steps: nf(steps) }) : t("ui.hay.threadRejected", { steps: nf(steps) }), !ok);
    threadState = { candidate, steps, ok };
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
    if (tested === undefined) return;
    if (tested === 0) {
      idle();
      return;
    }
    const done = tested >= spec.total;
    const text = t(sampled() ? "ui.hay.searchedAnswers" : "ui.hay.searched", { tested: countText(lang, tested), total: countText(lang, spec.total) });
    status.textContent = done && spec.solutionDots?.(dotOf).length ? `${text} ${t("ui.hay.lit")}` : text;
    if (done) live.textContent = status.textContent;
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
      else revealing = false;
    };
    field.setState({ reveal: 0 });
    revealing = true;
    frame = requestAnimationFrame(step);
  };

  return {
    el,
    box,
    backend: () => field.backend,
    // spec: { total, bitsTotal, exactCount, solutionDots, sentence }
    setSpec(next, { animate = true } = {}) {
      cancel();
      spec = next;
      sweepCount = null;
      sweepFraction = 0;
      wipeThread();
      idle();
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
      const key = `checked${sampled() ? "Answers" : ""}${ok ? "" : "Rejected"}`;
      setStatus(key, { total: countText(lang, spec.total) });
      live.textContent = status.textContent;
    },
    // A check that touched no candidate (nothing picked yet) leaves the field quiet.
    clearThread() {
      wipeThread();
      idle();
    },
    setSweep,
    setSolved(steps) {
      setStatus("solved", { steps: nf(steps) });
      live.textContent = status.textContent;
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
