import { h, svg } from "../dom.js";
import { CLOSING, DOMAINS, MATRIX, POLLS, POLL_NOTE, WORLDS, stateArt, worldRow } from "../../data/impact.js";
import { claim, learnMore, prose, scene, sourcesFor } from "./impact-shared.js";

// The chosen world survives a language switch and a trip to another view.
let selected = WORLDS[0];

const miniMap = (t) => svg("svg", { class: "imp-map", viewBox: "0 0 120 80", role: "img", "aria-label": "" },
  svg("ellipse", { class: "imp-map-np", cx: 60, cy: 40, rx: 56, ry: 36 }),
  svg("ellipse", { class: "imp-map-p", cx: 60, cy: 40, rx: 56, ry: 36 }),
  svg("text", { class: "imp-map-t-p", x: 60, y: 45, "text-anchor": "middle", "font-size": 12 }, "P"),
  svg("text", { class: "imp-map-t-np", x: 60, y: 17, "text-anchor": "middle", "font-size": 12 }, "NP"),
  svg("text", { class: "imp-map-t-eq", x: 60, y: 45, "text-anchor": "middle", "font-size": 12 }, t("ui.impact.mapEq")));

// One bar per poll: the share who said P ≠ NP, P = NP, and everything else, with the counts in words beside it.
const pollBar = (t, poll) => {
  const other = poll.total - poll.neq - poll.eq;
  const at = (n) => (n / poll.total) * 100;
  return h("li", { class: "imp-poll" },
    h("span", { class: "imp-poll-year" }, String(poll.year)),
    svg("svg", { class: "imp-poll-bar", viewBox: "0 0 100 6", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
      svg("rect", { class: "neq", x: 0, y: 0, width: at(poll.neq), height: 6 }),
      svg("rect", { class: "eq", x: at(poll.neq), y: 0, width: at(poll.eq), height: 6 }),
      other ? svg("rect", { class: "other", x: at(poll.neq + poll.eq), y: 0, width: at(other), height: 6 }) : null),
    h("span", { class: "imp-poll-text" }, claim(poll.row, t("ui.impact.pollRow", { neq: poll.neq, total: poll.total, eq: poll.eq }))));
};

const polls = (t) => h("figure", { class: "imp-polls" },
  h("figcaption", { class: "eyebrow" }, t("ui.impact.pollsTitle")),
  h("ul", { class: "imp-poll-list" }, POLLS.map((p) => pollBar(t, p))),
  h("p", { class: "imp-poll-key", "aria-hidden": "true" },
    h("span", { class: "neq" }, t("ui.impact.pollNeq")),
    h("span", { class: "eq" }, t("ui.impact.pollEq")),
    h("span", { class: "other" }, t("ui.impact.pollOther"))),
  h("p", { class: "imp-poll-note" }, prose(t, POLL_NOTE)));

// The closing section: the five Impagliazzo worlds as a selector over the same four scenes, then what theorists polled expect.
export const worldsSection = (ctx) => {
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

  const nameEl = h("h4", { id: "imp-world-name" });
  const tagEl = h("span", { class: "imp-tag" });
  const blurbEl = h("p", {});
  const moreEl = h("p", {});
  const more = learnMore(t, moreEl);
  const map = miniMap(t);
  const tiles = DOMAINS.map((d) => {
    const art = h("div", { class: "imp-tile-art" }, scene(d));
    const chip = h("span", { class: "imp-chip" });
    const sentence = h("p", {});
    return { d, chip, sentence, el: h("article", { class: "imp-tile", "data-domain": d },
      h("h5", {}, t(`impact.domains.${d}.name`)), art, h("div", { class: "imp-tile-text" }, chip, sentence)) };
  });

  const panel = h("div", { class: "imp-panel", id: "imp-panel", role: "tabpanel", "aria-labelledby": "imp-tab-algorithmica" },
    h("div", { class: "imp-world-head" },
      h("div", { class: "imp-world-text" }, tagEl, nameEl, blurbEl, more),
      map),
    h("div", { class: "imp-tiles" }, tiles.map((x) => x.el)));

  const title = h("h3", { id: "imp-close-title", tabindex: "-1" }, t("ui.impact.closeTitle"));
  const worldRows = WORLDS.map((w) => [`world.${w}`, worldRow(w)]);
  const section = h("section", { class: "imp-close", "aria-labelledby": "imp-close-title" },
    h("div", { class: "imp-close-head" }, title, h("p", {}, prose(t, CLOSING))),
    ladder,
    panel,
    polls(t),
    h("div", { class: "imp-sources" }, sourcesFor(ctx, CLOSING, worldRows, POLLS.map((p) => [p.row, p.row]), POLL_NOTE)));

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
    blurbEl.replaceChildren(claim(worldRow(world), t(`impact.worlds.${world}.blurb`)));
    moreEl.replaceChildren(claim(worldRow(world), t(`impact.worlds.${world}.more`)));
    const eq = world === "algorithmica";
    if (eq) map.setAttribute("data-eq", "");
    else map.removeAttribute("data-eq");
    map.setAttribute("aria-label", t(eq ? "ui.impact.mapLabelEq" : "ui.impact.mapLabelNeq"));
    for (const { d, chip, sentence, el } of tiles) {
      const state = MATRIX[world][d];
      el.setAttribute("data-state", state);
      el.setAttribute("data-art", stateArt(d, state));
      chip.textContent = t(`impact.states.${d}.${state}.chip`);
      sentence.replaceChildren(claim(worldRow(world), t(`impact.states.${d}.${state}.text`)));
    }
  };
  pick(selected, false);
  return { section, title };
};
