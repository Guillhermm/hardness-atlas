import { h, svg } from "../dom.js";
import { DOMAINS, MATRIX, WORLDS, claimId, stateArt } from "../../data/impact.js";
import { plateFoot, plateHead } from "./plate.js";
import { claim, draftNotice, impactSources, scene } from "./impact-shared.js";

// The chosen world survives a language switch and a trip to another view.
let selected = WORLDS[0];

const miniMap = (t) => svg("svg", { class: "imp-map", viewBox: "0 0 120 80", role: "img", "aria-label": "" },
  svg("ellipse", { class: "imp-map-np", cx: 60, cy: 40, rx: 56, ry: 36 }),
  svg("ellipse", { class: "imp-map-p", cx: 60, cy: 40, rx: 56, ry: 36 }),
  svg("text", { class: "imp-map-t-p", x: 60, y: 45, "text-anchor": "middle" }, "P"),
  svg("text", { class: "imp-map-t-np", x: 60, y: 17, "text-anchor": "middle" }, "NP"),
  svg("text", { class: "imp-map-t-eq", x: 60, y: 45, "text-anchor": "middle" }, t("ui.impact.mapEq")));

export const render = (root, ctx) => {
  const { t } = ctx;

  const tabs = WORLDS.map((w, i) => h("button", {
    type: "button",
    role: "tab",
    id: `imp-tab-${w}`,
    class: "imp-tab",
    "aria-controls": "imp-panel",
    "aria-selected": "false",
    tabindex: "-1",
    onclick: () => pick(w, false),
  },
  h("span", { class: "imp-tab-dot", "aria-hidden": "true" }, String(i + 1)),
  h("span", { class: "imp-tab-name" }, t(`impact.worlds.${w}.name`))));

  const ladder = h("div", { class: "imp-ladder" },
    h("div", { class: "imp-tabs", role: "tablist", "aria-label": t("ui.impact.worlds") }, tabs),
    h("div", { class: "imp-ends", "aria-hidden": "true" }, h("span", {}, t("ui.impact.ladderStart")), h("span", {}, t("ui.impact.ladderEnd"))));

  tabs.forEach((tab, i) => tab.addEventListener("keydown", (e) => {
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: WORLDS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(WORLDS[(to + WORLDS.length) % WORLDS.length], true);
  }));

  const nameEl = h("h3", { id: "imp-world-name", tabindex: "-1" });
  const tagEl = h("span", { class: "imp-tag" });
  const blurbEl = h("p", {});
  const map = miniMap(t);
  const tiles = DOMAINS.map((d) => {
    const art = h("div", { class: "imp-tile-art" }, scene(d));
    const chip = h("span", { class: "imp-chip" });
    const sentence = h("p", {});
    return { d, chip, sentence, el: h("article", { class: "imp-tile", "data-domain": d },
      h("h4", {}, t(`impact.domains.${d}.name`)), art, h("div", { class: "imp-tile-text" }, chip, sentence)) };
  });

  const panel = h("div", { class: "imp-panel", id: "imp-panel", role: "tabpanel", "aria-labelledby": "imp-tab-algorithmica" },
    h("div", { class: "imp-world-head" },
      h("div", { class: "imp-world-text" }, tagEl, nameEl, blurbEl),
      map),
    h("div", { class: "imp-tiles" }, tiles.map((x) => x.el)));

  const live = h("p", { class: "imp-live" },
    h("span", { class: "imp-tag" }, t("ui.impact.live")),
    claim(claimId("live"), t("impact.live")));

  root.append(h("div", { class: "plate" },
    plateHead(ctx, "impact-b", draftNotice(ctx)),
    h("div", { class: "imp-worlds" }, ladder, panel, live),
    h("div", { class: "imp-links" },
      h("a", { href: "#impact-a" }, t("ui.impact.toFlip")),
      h("a", { href: "#map" }, t("ui.impact.toMap"))),
    impactSources(ctx),
    plateFoot(ctx)));

  const pick = (world, focus) => {
    selected = world;
    const index = WORLDS.indexOf(world);
    ladder.style.setProperty("--i", String(index));
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    if (focus) tabs[index].focus();
    panel.setAttribute("aria-labelledby", `imp-tab-${world}`);
    nameEl.textContent = t(`impact.worlds.${world}.name`);
    tagEl.textContent = t("ui.impact.worldNumber", { n: index + 1, total: WORLDS.length });
    blurbEl.replaceChildren(claim(claimId("world", world), t(`impact.worlds.${world}.blurb`)));
    const eq = world === "algorithmica";
    if (eq) map.setAttribute("data-eq", "");
    else map.removeAttribute("data-eq");
    map.setAttribute("aria-label", t(eq ? "ui.impact.mapLabelEq" : "ui.impact.mapLabelNeq"));
    for (const { d, chip, sentence, el } of tiles) {
      const state = MATRIX[world][d];
      el.setAttribute("data-state", state);
      el.setAttribute("data-art", stateArt(d, state));
      chip.textContent = t(`impact.states.${d}.${state}.chip`);
      sentence.replaceChildren(claim(claimId(d, world), t(`impact.states.${d}.${state}.text`)));
    }
  };
  pick(selected, false);
};
