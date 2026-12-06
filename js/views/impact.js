import { h } from "../dom.js";
import { END_EVENT } from "../disclosure.js";
import { CATCH, DOMAINS, NEQ, SCENES, TODAY } from "../../data/impact.js";
import { pageReferences, plateFoot, plateHead } from "./plate.js";
import { clamp01, learnMore, pageCites, prose, reducedMotion, scene } from "./impact-shared.js";
import { worldsSection } from "./impact-worlds.js";
import { requestWorld } from "../selection.js";

// The journey: today, one scene per domain, what the dream leaves out, then the world where P ≠ NP.
export const STEPS = Object.freeze(["today", ...DOMAINS, "catch", "neq"]);
const isDomain = (id) => DOMAINS.includes(id);

let teardown = null;

export const render = (root, ctx) => {
  teardown?.();
  const { t } = ctx;
  const calm = reducedMotion();
  const total = STEPS.length;
  const stepTitle = (id) => t(isDomain(id) ? `impact.domains.${id}.name` : `impact.${id}.title`);

  const cites = pageCites(ctx);
  const cardFor = (id, i) => {
    if (isDomain(id)) {
      const { today, eq, neq, more } = SCENES[id];
      const para = (pair) => h("p", {}, prose(t, [pair], cites));
      const group = (tag, pairs) => (pairs.length ? [h("span", { class: "imp-tag" }, tag), ...pairs.map(para)] : []);
      return h("article", { class: "imp-card", "aria-labelledby": `imp-step-${id}` },
        h("span", { class: "imp-tag" }, t("ui.impact.sceneOf", { n: i, total: DOMAINS.length })),
        h("h3", { id: `imp-step-${id}` }, stepTitle(id)),
        h("p", {}, prose(t, today, cites)),
        h("div", { class: "imp-if eq" }, h("span", { class: "imp-tag" }, t("ui.impact.ifEq")), h("p", {}, prose(t, eq, cites))),
        h("div", { class: "imp-if" }, h("span", { class: "imp-tag" }, t("ui.impact.ifNeq")), h("p", {}, prose(t, neq, cites))),
        learnMore(t, more.today.map(para), group(t("ui.impact.ifEq"), more.eq), group(t("ui.impact.ifNeq"), more.neq)));
    }
    if (id === "today") {
      return h("article", { class: "imp-card", "aria-labelledby": "imp-step-today" },
        h("h3", { id: "imp-step-today" }, stepTitle(id)),
        h("p", {}, prose(t, TODAY, cites)),
        h("p", { class: "imp-hint" }, t("ui.impact.scrollHint")));
    }
    const { main, more } = id === "catch" ? CATCH : NEQ;
    return h("article", { class: "imp-card", "aria-labelledby": `imp-step-${id}` },
      h("h3", { id: `imp-step-${id}` }, stepTitle(id)),
      main.map((pair) => h("p", {}, prose(t, [pair], cites))),
      learnMore(t, more.map((pair) => h("p", {}, prose(t, [pair], cites)))),
      id === "neq" ? h("div", { class: "imp-links imp-end" },
        h("button", { type: "button", class: "ghost", onclick: () => toWorlds() }, t("ui.impact.toWorlds")),
        h("a", { href: "#map", onclick: () => requestWorld("neq") }, t("ui.impact.toMap")))
        : h("div", { class: "imp-links imp-end" }, h("a", { href: "#map", onclick: () => requestWorld("eq") }, t("ui.impact.toMap"))));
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
    "aria-label": t("ui.impact.step", { name: stepTitle(id) }),
    onclick: () => goTo(i),
  }, String(i + 1)));
  // On a phone the dots are hidden; the arrows take their place and walk the scenes one at a time.
  const prevBtn = h("button", { type: "button", class: "imp-arrow", "aria-label": t("ui.impact.prev"), onclick: () => goTo(active - 1) }, "‹");
  const nextBtn = h("button", { type: "button", class: "imp-arrow", "aria-label": t("ui.impact.next"), onclick: () => (active >= total - 1 ? toWorlds() : goTo(active + 1)) }, "›");
  const stage = h("div", { class: "imp-stage", "data-view": "overview" },
    h("div", { class: "imp-view", "aria-hidden": "true" }, layers),
    h("div", { class: "imp-ctl" }, stateLabel, flipBtn, h("div", { class: "imp-dots", role: "group", "aria-label": t("ui.impact.steps") }, dots), h("div", { class: "imp-arrows" }, prevBtn, nextBtn)));

  const journey = h("div", { class: "imp-journey" }, h("ol", { class: "imp-steps" }, stepEls), stage);
  const closing = worldsSection(ctx, cites);
  root.append(h("div", { class: "plate" },
    plateHead(ctx, "impact"),
    journey,
    closing.section,
    pageReferences(ctx, cites),
    plateFoot(ctx)), live);

  const goTo = (i) => stepEls[Math.min(total - 1, Math.max(0, i))].scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  const toWorlds = () => {
    closing.section.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    closing.title.focus({ preventScroll: true });
  };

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
    prevBtn.disabled = i === 0;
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
    // An open "Learn more" can stretch the step; measure against its resting height so the scene does not unflip.
    const rest = parseFloat(getComputedStyle(stepEls[i]).minHeight) || r.height;
    stage.classList.remove("tween");
    apply(clamp01((y - r.top) / Math.max(1, Math.min(r.height, rest) * 0.5)));
  };

  for (const el of stepEls) {
    const more = el.querySelector(".imp-more");
    more?.addEventListener("toggle", () => requestAnimationFrame(update));
    more?.addEventListener(END_EVENT, () => requestAnimationFrame(update));
  }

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
    if (location.hash !== "#impact") teardown?.();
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
