import { h, svg } from "../dom.js";
import { CLOSING, DOMAINS, GATES, POLLS, POLL_NOTE, STATES, WORLDS, worldRow, worldSpot } from "../../data/impact.js";
import { claim, citesFor, learnMore, prose, referencesFor } from "./impact-shared.js";

// The chosen world survives a language switch and a trip to another view.
let selected = WORLDS[0];

// One bar per poll: the share who said P ≠ NP, P = NP, and everything else, with the counts in words beside it.
const pollBar = (t, poll, cites) => {
  const other = poll.total - poll.neq - poll.eq;
  const at = (n) => (n / poll.total) * 100;
  return h("li", { class: "imp-poll" },
    h("span", { class: "imp-poll-year" }, String(poll.year)),
    svg("svg", { class: "imp-poll-bar", viewBox: "0 0 100 6", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
      svg("rect", { class: "neq", x: 0, y: 0, width: at(poll.neq), height: 6 }),
      svg("rect", { class: "eq", x: at(poll.neq), y: 0, width: at(poll.eq), height: 6 }),
      other ? svg("rect", { class: "other", x: at(poll.neq + poll.eq), y: 0, width: at(other), height: 6 }) : null),
    h("span", { class: "imp-poll-text" }, claim(poll.row, t("ui.impact.pollRow", { neq: poll.neq, total: poll.total, eq: poll.eq })), cites.text(`{cite:${poll.source}}`)));
};

const polls = (t, cites) => h("figure", { class: "imp-polls" },
  h("figcaption", { class: "eyebrow" }, t("ui.impact.pollsTitle")),
  h("ul", { class: "imp-poll-list" }, POLLS.map((p) => pollBar(t, p, cites))),
  h("p", { class: "imp-poll-key", "aria-hidden": "true" },
    h("span", { class: "neq" }, t("ui.impact.pollNeq")),
    h("span", { class: "eq" }, t("ui.impact.pollEq")),
    h("span", { class: "other" }, t("ui.impact.pollOther"))),
  h("p", { class: "imp-poll-note" }, prose(t, POLL_NOTE, cites)));

const FIND_TICKS = ["findEasy", "findTypical", "findHard"];
const spotX = (i) => 50 + 100 * i;
const spotY = (i) => 250 - 100 * i;

// The closing section: the five Impagliazzo worlds as stops on a plane, how hard it is to find answers against
// which secrets can be kept. The path between them is the selector; every step adds one hardness assumption.
export const worldsSection = (ctx) => {
  const { t } = ctx;
  const spots = WORLDS.map(worldSpot);
  let worldText = null;

  const tabs = WORLDS.map((w, i) => h("button", {
    type: "button",
    role: "tab",
    id: `imp-tab-${w}`,
    class: `imp-world at-${spots[i].find}-${spots[i].hide}`,
    "aria-controls": "imp-panel",
    "aria-selected": "false",
    tabindex: "-1",
    onclick: () => pick(w, false),
  },
  h("span", { class: "imp-world-dot", "aria-hidden": "true" }, String(i + 1)),
  h("span", { class: "imp-world-name" }, t(`impact.worlds.${w}.name`))));

  tabs.forEach((tab, i) => tab.addEventListener("keydown", (e) => {
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: WORLDS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(WORLDS[(to + WORLDS.length) % WORLDS.length], true);
  }));

  const legs = spots.slice(1).map((b, i) => svg("line", { class: "imp-leg", x1: spotX(spots[i].find), y1: spotY(spots[i].hide), x2: spotX(b.find), y2: spotY(b.hide) }));
  const gates = GATES.map((g, i) => h("span", { class: `imp-gate g-${i}` }, t(`ui.impact.gates.${g}`)));
  const field = h("div", { class: "imp-field", role: "tablist", "aria-label": t("ui.impact.worlds") },
    h("div", { class: "imp-void" }, h("p", {}, claim("impact-owf-dead", t("ui.impact.voidNote")))),
    svg("svg", { class: "imp-legs", viewBox: "0 0 300 300", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, legs),
    h("div", { class: "imp-gates", "aria-hidden": "true" }, gates),
    tabs);
  const domains = (list) => list.map((d) => t(`impact.domains.${d}.name`)).join(", ");
  const plane = h("figure", { class: "imp-plane" },
    h("div", { class: "imp-axis-y" },
      h("p", { class: "imp-axis-title" }, t("ui.impact.axisHide"), h("span", {}, domains(["crypto"]))),
      [...STATES.crypto].reverse().map((s) => h("span", { class: "imp-tick" }, t(`impact.states.crypto.${s}.chip`)))),
    field,
    h("div", { class: "imp-axis-x" },
      FIND_TICKS.map((k) => h("span", { class: "imp-tick" }, t(`ui.impact.${k}`))),
      h("p", { class: "imp-axis-title" }, t("ui.impact.axisFind"), h("span", {}, domains(DOMAINS.slice(1))))),
    h("figcaption", {}, claim("impact-worlds-five", t("ui.impact.pathNote"))));

  const nameEl = h("h4", { id: "imp-world-name" });
  const tagEl = h("span", { class: "imp-tag" });
  const blurbEl = h("p", {});
  const moreEl = h("p", {});
  const panel = h("div", { class: "imp-panel", id: "imp-panel", role: "tabpanel", "aria-labelledby": "imp-tab-algorithmica" },
    tagEl, nameEl, blurbEl, learnMore(t, moreEl));

  const title = h("h3", { id: "imp-close-title", tabindex: "-1" }, t("ui.impact.closeTitle"));
  const worldRows = WORLDS.map((w) => [`world.${w}`, worldRow(w)]);
  const cites = citesFor(ctx, CLOSING, worldRows, POLLS.map((p) => [p.row, p.row]), POLL_NOTE, [["voidNote", "impact-owf-dead"]]);
  // Numbered in reading order up front: the intro, then every world's text (only one shows at a time), then the polls.
  const closing = prose(t, CLOSING, cites);
  worldText = Object.fromEntries(WORLDS.map((w) => [w, {
    blurb: cites.text(t(`impact.worlds.${w}.blurb`)),
    more: cites.text(t(`impact.worlds.${w}.more`)),
  }]));
  const section = h("section", { class: "imp-close", "aria-labelledby": "imp-close-title" },
    h("div", { class: "imp-close-head" }, title, h("p", {}, closing)),
    h("div", { class: "imp-worlds-stage" }, plane, panel),
    polls(t, cites),
    h("div", { class: "imp-sources" }, referencesFor(ctx, cites)));

  const pick = (world, focus) => {
    selected = world;
    const index = WORLDS.indexOf(world);
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.classList.toggle("passed", i < index);
      tab.tabIndex = i === index ? 0 : -1;
    });
    legs.forEach((leg, i) => leg.classList.toggle("on", i < index));
    gates.forEach((gate, i) => gate.classList.toggle("on", i < index));
    if (focus) tabs[index].focus();
    panel.setAttribute("aria-labelledby", `imp-tab-${world}`);
    nameEl.textContent = t(`impact.worlds.${world}.name`);
    tagEl.textContent = t("ui.impact.worldNumber", { n: index + 1, total: WORLDS.length });
    blurbEl.replaceChildren(claim(worldRow(world), worldText[world].blurb));
    moreEl.replaceChildren(claim(worldRow(world), worldText[world].more));
  };
  pick(selected, false);
  return { section, title };
};
