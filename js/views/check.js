import { h } from "../dom.js";
import { BRUTE_CHUNK, INSTANCE, describePick, maskToIndices, newBrute, stepBrute, subsetCount, sumOfMask } from "../subset-sum.js";
import { formatNumber } from "../format.js";
import { plateFoot, plateHead } from "./plate.js";

const { numbers, target } = INSTANCE;

// The pick survives a language change; a running search does not.
const state = { picked: new Set(), tried: 0, note: null };
let frame = 0;

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export const render = (root, ctx) => {
  const { t, lang } = ctx;
  const nf = (value) => formatNumber(lang, value, {});

  // A previous render may have left a search running on nodes that are gone.
  cancelAnimationFrame(frame);
  state.tried = 0;
  state.note = null;

  const sumEl = h("b", {});
  const checksEl = h("b", {});
  const triedEl = h("b", {});
  const statusEl = h("p", { class: "status", "aria-live": "polite" });
  const bruteBtn = h("button", { type: "button", class: "primary" }, t("ui.views.check.brute"));
  const clearBtn = h("button", { type: "button", class: "ghost" }, t("ui.views.check.clear"));
  const buttons = numbers.map((value, i) => h("button", {
    type: "button",
    class: "num",
    "aria-pressed": "false",
    onclick: () => {
      if (state.picked.has(i)) state.picked.delete(i);
      else state.picked.add(i);
      state.note = null;
      update();
    },
  }, nf(value)));

  const update = () => {
    const sum = sumOfMask(numbers, [...state.picked].reduce((mask, i) => mask | (1 << i), 0));
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(state.picked.has(i))));
    sumEl.textContent = nf(sum);
    checksEl.textContent = nf(Math.max(0, state.picked.size - 1));
    triedEl.textContent = nf(state.tried);
    const pick = describePick(sum, target, state.picked.size);
    statusEl.classList.toggle("ok", pick.key === "solved");
    statusEl.textContent = state.note ?? t(`ui.views.check.status.${pick.key}`, { ...pick.params, count: nf(pick.params.count ?? 0), sums: nf(pick.params.sums ?? 0), diff: nf(pick.params.diff ?? 0) });
  };

  // aria-disabled instead of disabled: a disabled button drops keyboard focus mid-search.
  const setBusy = (busy) => {
    bruteBtn.setAttribute("aria-disabled", String(busy));
  };
  bruteBtn.addEventListener("click", () => {
    if (bruteBtn.getAttribute("aria-disabled") === "true") return;
    setBusy(true);
    const total = subsetCount(numbers);
    const chunk = prefersReducedMotion() ? total : BRUTE_CHUNK;
    let brute = newBrute();
    const step = () => {
      if (!bruteBtn.isConnected) return;
      brute = stepBrute(numbers, target, brute, chunk);
      state.tried = brute.mask;
      triedEl.textContent = nf(state.tried);
      if (!brute.done) {
        frame = requestAnimationFrame(step);
        return;
      }
      state.picked = new Set(maskToIndices(numbers, brute.first));
      state.note = t("ui.views.check.bruteDone", { total: nf(total), found: nf(brute.found), target: nf(target) });
      update();
      setBusy(false);
    };
    frame = requestAnimationFrame(step);
  });
  clearBtn.addEventListener("click", () => {
    cancelAnimationFrame(frame);
    setBusy(false);
    state.picked.clear();
    state.tried = 0;
    state.note = null;
    update();
  });

  const demo = h("div", { class: "demo" },
    h("div", { class: "demo-row" },
      h("div", { class: "stat" }, h("span", {}, t("ui.views.check.target")), h("b", {}, nf(target))),
      h("div", { class: "stat" }, h("span", {}, t("ui.views.check.sum")), sumEl),
      h("div", { class: "stat" }, h("span", {}, t("ui.views.check.checks")), checksEl),
      h("div", { class: "stat" }, h("span", {}, t("ui.views.check.tried")), triedEl)),
    h("div", { class: "nums", role: "group", "aria-label": t("ui.views.check.numbers") }, buttons),
    statusEl,
    h("div", { class: "demo-row" }, bruteBtn, clearBtn),
    h("p", { class: "scale-note" }, t("ui.views.check.scale", { subsets: nf(subsetCount(numbers)), numbers: nf(numbers.length) })));

  update();
  root.append(h("div", { class: "plate" }, plateHead(ctx, "check", h("p", {}, t("ui.views.check.detail"))), demo, plateFoot(ctx)));
};
