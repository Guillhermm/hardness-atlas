import { h } from "../dom.js";
import { DOMAINS, claimId } from "../../data/impact.js";
import { plateFoot, plateHead } from "./plate.js";
import { claim, clamp01, draftNotice, impactSources, reducedMotion, scene } from "./impact-shared.js";

// The journey: today, one scene per domain, then the world where P ≠ NP.
export const STEPS = Object.freeze(["today", ...DOMAINS, "neq"]);
const isDomain = (id) => DOMAINS.includes(id);

let teardown = null;

export const render = (root, ctx) => {
  teardown?.();
  const { t } = ctx;
  const calm = reducedMotion();
  const total = STEPS.length;

  const cardFor = (id, i) => {
    if (isDomain(id)) {
      return h("article", { class: "imp-card", "aria-labelledby": `imp-step-${id}` },
        h("span", { class: "imp-tag" }, t("ui.impact.sceneOf", { n: i, total: total - 2 })),
        h("h3", { id: `imp-step-${id}` }, t(`impact.domains.${id}.name`)),
        h("p", {}, claim(claimId(id, "today"), t(`impact.domains.${id}.today`))),
        h("div", { class: "imp-if eq" }, h("span", { class: "imp-tag" }, t("ui.impact.ifEq")), h("p", {}, claim(claimId(id, "eq"), t(`impact.domains.${id}.ifEq`)))),
        h("div", { class: "imp-if" }, h("span", { class: "imp-tag" }, t("ui.impact.ifNeq")), h("p", {}, claim(claimId(id, "neq"), t(`impact.domains.${id}.ifNeq`)))));
    }
    if (id === "today") {
      return h("article", { class: "imp-card", "aria-labelledby": "imp-step-today" },
        h("h3", { id: "imp-step-today" }, t("impact.intro.title")),
        h("p", {}, claim(claimId("gap"), t("impact.intro.text"))),
        h("p", { class: "imp-hint" }, t("ui.impact.scrollHint")));
    }
    return h("article", { class: "imp-card", "aria-labelledby": "imp-step-neq" },
      h("h3", { id: "imp-step-neq" }, t("impact.neq.title")),
      h("p", {}, claim(claimId("neq"), t("impact.neq.text"))),
      h("p", {}, claim(claimId("neq", "caveat"), t("impact.neq.caveat"))),
      h("div", { class: "imp-links imp-end" },
        h("a", { href: "#map" }, t("ui.impact.toMap")),
        h("a", { href: "#impact-b" }, t("ui.impact.toWorlds"))));
  };

  const stepEls = STEPS.map((id, i) => h("li", { class: "imp-step", "data-step": id }, cardFor(id, i)));

  const layers = DOMAINS.map((d) => h("div", { class: "imp-layer", "data-layer": d }, scene(d)));
  const minis = h("div", { class: "imp-minis" },
    DOMAINS.map((d) => h("div", { class: "imp-mini" }, scene(d), h("span", {}, t(`impact.domains.${d}.name`)))));
  layers.push(h("div", { class: "imp-layer", "data-layer": "overview" }, minis));

  const stateLabel = h("span", { class: "imp-state", "aria-hidden": "true" });
  const live = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite" });
  const flipBtn = h("button", { type: "button", class: "ghost", "aria-pressed": "false" }, t("ui.impact.flip"));
  const dots = STEPS.map((id, i) => h("button", {
    type: "button",
    class: "imp-dot",
    "aria-label": t("ui.impact.step", { name: id === "today" ? t("impact.intro.title") : id === "neq" ? t("impact.neq.title") : t(`impact.domains.${id}.name`) }),
    onclick: () => stepEls[i].scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" }),
  }, String(i + 1)));
  const stage = h("div", { class: "imp-stage", "data-view": "overview" },
    h("div", { class: "imp-view", "aria-hidden": "true" }, layers),
    h("div", { class: "imp-ctl" }, stateLabel, flipBtn, h("div", { class: "imp-dots", role: "group", "aria-label": t("ui.impact.steps") }, dots)));

  const journey = h("div", { class: "imp-journey" }, h("ol", { class: "imp-steps" }, stepEls), stage);
  root.append(h("div", { class: "plate" },
    plateHead(ctx, "impact-a", draftNotice(ctx)),
    journey,
    impactSources(ctx),
    plateFoot(ctx)), live);

  let active = -1;
  let flip = 0;
  let manual = null;
  let tween = null;

  const apply = (value) => {
    flip = value;
    stage.style.setProperty("--flip", String(value));
    const on = value >= 0.5;
    stateLabel.textContent = t(on ? "ui.impact.state.flipped" : "ui.impact.state.today");
    stateLabel.classList.toggle("on", on);
    flipBtn.setAttribute("aria-pressed", String(on));
  };

  const setActive = (i) => {
    if (i === active) return;
    active = i;
    manual = null;
    const id = STEPS[i];
    stage.dataset.view = isDomain(id) ? id : "overview";
    flipBtn.hidden = !isDomain(id);
    stateLabel.hidden = !isDomain(id);
    stepEls.forEach((el, j) => el.classList.toggle("on", j === i));
    dots.forEach((el, j) => (j === i ? el.setAttribute("aria-current", "step") : el.removeAttribute("aria-current")));
    apply(calm && isDomain(id) ? 1 : 0);
  };

  const line = () => {
    const bar = stage.getBoundingClientRect();
    const wide = bar.left > innerWidth * 0.3;
    return wide ? innerHeight * 0.52 : bar.bottom + (innerHeight - bar.bottom) * 0.42;
  };

  const update = () => {
    if (root.hidden || !root.isConnected) return;
    const y = line();
    let i = stepEls.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    });
    if (i < 0) i = active < 0 ? 0 : active;
    setActive(i);
    if (!isDomain(STEPS[i]) || calm || manual !== null) return;
    const r = stepEls[i].getBoundingClientRect();
    stage.classList.remove("tween");
    apply(clamp01((y - r.top) / Math.max(1, r.height * 0.5)));
  };

  flipBtn.addEventListener("click", () => {
    const to = flip >= 0.5 ? 0 : 1;
    manual = to;
    if (!calm) stage.classList.add("tween");
    apply(to);
    const name = t(`impact.domains.${STEPS[active]}.name`);
    live.textContent = t(to ? "ui.impact.announceFlipped" : "ui.impact.announceToday", { name });
    clearTimeout(tween);
    tween = setTimeout(() => stage.classList.remove("tween"), 900);
  });

  let pending = false;
  const onScroll = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      update();
    });
  };
  const fitTop = () => {
    const bar = document.querySelector(".topbar");
    if (bar) journey.style.setProperty("--imp-top", `${bar.offsetHeight}px`);
    update();
  };
  const onHash = () => {
    if (location.hash !== "#impact-a") teardown?.();
  };

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", fitTop);
  addEventListener("hashchange", onHash);
  teardown = () => {
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", fitTop);
    removeEventListener("hashchange", onHash);
    clearTimeout(tween);
    teardown = null;
  };
  requestAnimationFrame(fitTop);
  document.fonts?.ready.then(fitTop);
};
