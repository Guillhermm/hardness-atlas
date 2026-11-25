import problems from "../../data/problems.js";
import reductions from "../../data/reductions.js";
import { h, svg } from "../dom.js";
import { edgeEnds, related } from "../graph.js";
import { ICONS, drawIcon } from "../icons.js";
import { panelModel } from "../panel.js";
import { getSelected, setSelected } from "../selection.js";
import { introVisible } from "../shell.js";
import { sourceLink } from "./plate.js";

const GEO = {
  np: { cx: 390, cy: 330, rx: 370, ry: 290 },
  pSmall: { cx: 195, cy: 330, rx: 150, ry: 225 },
};

// The selection lives in js/selection.js; the two switches survive re-renders (a language switch, a trip to another view and back).
const state = { selected: null, showAll: false, collapsed: false };
const intro = { shown: false, dismissed: false };
let frame = 0;

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export const render = (root, ctx) => {
  const t = (key, params, fallback) => ctx.t(key, params, fallback);
  cancelAnimationFrame(frame);
  state.selected = getSelected();

  const nodes = {};
  const map = svg("svg", { id: "map", viewBox: "0 0 1000 640", role: "group", "aria-label": t("ui.map.svgLabel") });

  const clip = svg("clipPath", { id: "clip-np" }, svg("ellipse", GEO.np));
  const marker = svg("marker", { id: "arr", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, svg("path", { d: "M0 0L10 5L0 10z", class: "arrowhead" }));
  map.append(svg("defs", {}, clip, marker));

  const grat = svg("g", { "aria-hidden": "true" });
  for (let x = 50; x < 1000; x += 50) grat.append(svg("path", { d: `M${x} 0V640`, class: "grat" }));
  for (let y = 40; y < 640; y += 50) grat.append(svg("path", { d: `M0 ${y}H1000`, class: "grat" }));
  map.append(grat);

  const nphRect = { x: 450, y: 15, width: 535, height: 610, rx: 36 };
  map.append(svg("rect", { ...nphRect, class: "reg reg-nph" }));
  map.append(svg("ellipse", { ...GEO.np, class: "reg reg-np" }));
  map.append(svg("rect", { ...nphRect, class: "reg reg-npc", "clip-path": "url(#clip-np)" }));
  for (const k of [0.92, 0.82]) {
    map.append(svg("ellipse", { cx: GEO.np.cx, cy: GEO.np.cy, rx: GEO.np.rx * k, ry: GEO.np.ry * k, class: "contour contour-np", "clip-path": "url(#clip-np)" }));
  }
  const pEllipse = svg("ellipse", { ...(state.collapsed ? GEO.np : GEO.pSmall), class: "reg reg-p" });
  map.append(pEllipse);
  map.append(svg("ellipse", { cx: 195, cy: 330, rx: 150 * 0.88, ry: 225 * 0.88, class: "contour contour-p hide-when-collapsed" }));
  map.append(svg("ellipse", { cx: 397, cy: 330, rx: 40, ry: 150, class: "gray-zone" }));
  map.append(svg("rect", { x: 790, y: 440, width: 180, height: 165, rx: 20, class: "undec" }));

  const pLabel = svg("text", { x: 195, y: 138, "text-anchor": "middle", class: "rlabel big rl-p", opacity: state.collapsed ? 0 : 1 }, "P");
  const npLabel = svg("text", { x: 300, y: 594, "text-anchor": "middle", class: `rlabel big ${state.collapsed ? "rl-p" : "rl-np"}` }, state.collapsed ? "P = NP" : "NP");
  map.append(svg("g", { "aria-hidden": "true" },
    pLabel,
    npLabel,
    svg("text", { x: 397, y: 165, "text-anchor": "middle", class: "rlabel big rl-gray hide-when-collapsed" }, "?"),
    svg("text", { x: 520, y: 588, "text-anchor": "middle", class: "rlabel rl-npc" }, t("ui.map.label.npc")),
    svg("text", { x: 880, y: 52, "text-anchor": "middle", class: "rlabel rl-nph" }, t("ui.map.label.nph")),
    svg("text", { x: 880, y: 186, "text-anchor": "middle", class: "rlabel rl-nph sub" }, t("ui.map.label.optimization")),
    svg("text", { x: 880, y: 336, "text-anchor": "middle", class: "rlabel rl-nph sub" }, t("ui.map.label.games")),
    svg("text", { x: 880, y: 470, "text-anchor": "middle", class: "rlabel rl-nph" }, t("ui.map.label.undecidable")),
  ));

  const edgeLayer = svg("g", { "aria-hidden": "true" });
  map.append(edgeLayer);

  for (const p of problems) {
    const classKey = p.undecidable ? "undecidable" : p.cls;
    const name = t(`problems.${p.id}.name`);
    const g = svg("g", {
      class: `ic ${p.cls}`,
      transform: `translate(${p.x} ${p.y})`,
      tabindex: 0,
      role: "button",
      "aria-pressed": "false",
      "aria-label": `${name}: ${t(`classes.${classKey}`)}`,
      onclick: () => select(p.id, "mouse"),
      onkeydown: (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        select(p.id, "keyboard");
      },
    }, svg("circle", { r: 27, class: "halo" }), svg("circle", { r: 22, class: "disc" }));
    drawIcon(ICONS[p.icon], g);
    if (p.moved) g.append(svg("circle", { cx: 16, cy: -16, r: 4.5, class: "moved-dot" }));
    g.append(svg("text", { y: 39, class: "ilabel" }, t(`problems.${p.id}.short`, {}, name)));
    map.append(g);
    nodes[p.id] = g;
  }

  const drawEdge = (from, to, kind, via) => {
    const { x1, y1, x2, y2 } = edgeEnds(from, to);
    const line = svg("line", { x1, y1, x2, y2, class: kind ? `edge ${kind}` : "edge", "marker-end": kind === "twin" ? null : "url(#arr)" });
    edgeLayer.append(line);
    if (via) edgeLayer.append(svg("text", { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4, class: "elabel" }, t(`via.${via}`)));
  };

  const renderEdges = () => {
    edgeLayer.replaceChildren();
    map.classList.toggle("has-sel", !state.showAll && Boolean(state.selected));
    for (const [id, node] of Object.entries(nodes)) {
      node.classList.remove("is-sel", "is-rel");
      node.setAttribute("aria-pressed", String(id === state.selected));
    }
    if (state.showAll) {
      for (const r of reductions) drawEdge(r.from, r.to, "", r.via);
      nodes[state.selected].classList.add("is-sel");
      return;
    }
    const { from, to, twinOf } = related(state.selected);
    nodes[state.selected].classList.add("is-sel");
    for (const r of [...from, ...to]) {
      drawEdge(r.from, r.to, "", r.via);
      nodes[r.from].classList.add("is-rel");
      nodes[r.to].classList.add("is-rel");
    }
    nodes[state.selected].classList.remove("is-rel");
    if (twinOf) {
      drawEdge(state.selected, twinOf, "twin");
      nodes[twinOf].classList.add("is-rel");
    }
  };

  const panel = h("aside", { class: "panel", id: "panel" });
  const status = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite", "aria-atomic": "true" });

  const linkButton = (id) => h("button", { type: "button", class: "link", onclick: () => select(id, "panel") }, t(`problems.${id}.name`));
  const linkGroup = (label, ids) => ids.length
    ? h("div", { class: "linkgroup" }, h("span", { class: "eyebrow" }, label), h("div", { class: "links" }, ids.map(linkButton)))
    : null;

  const renderPanel = () => {
    const m = panelModel(state.selected, { collapsed: state.collapsed });
    const name = t(`problems.${m.id}.name`);
    const badgeText = t(`classes.${m.classKey}`) + (m.inPHere ? ` · ${t("ui.map.inPHere")}` : "");
    const bound = m.boundText ?? t(`bounds.${m.boundKey}`);
    panel.replaceChildren(...[
      h("span", { class: `badge ${m.badgeClass}` }, badgeText),
      h("h3", { tabindex: -1 }, name),
      h("p", { class: "q" }, t(`problems.${m.id}.q`)),
      h("p", { class: "where" }, t(`ui.map.where.${m.classKey}`)),
      h("dl", { class: "kv" },
        h("div", {}, h("dt", {}, t("ui.panel.input")), h("dd", {}, t(`problems.${m.id}.n`))),
        h("div", {}, h("dt", {}, t("ui.panel.algorithm")), h("dd", {}, t(`problems.${m.id}.algo`))),
        h("div", {}, h("dt", {}, t("ui.panel.cost")),
          h("dd", { class: "mono" }, bound),
          m.boundStatus ? h("small", { class: "bound-status" }, t(`boundStatus.${m.boundStatus}`)) : null),
      ),
      h("p", { class: "fact" }, t(`problems.${m.id}.fact`)),
      linkGroup(t("ui.panel.reducesFrom"), m.from),
      linkGroup(t("ui.panel.reducesTo"), m.to),
      linkGroup(t("ui.panel.twin"), m.twinOf ? [m.twinOf] : []),
      m.from.length || m.to.length ? h("p", { class: "where" }, t("ui.panel.arrowNote")) : null,
      m.sources.length
        ? h("div", { class: "sources" }, h("span", { class: "eyebrow" }, t("ui.panel.sources")),
          h("ul", {}, m.sources.map((group) => h("li", {}, `${t(`ui.panel.claim.${group.claim}`)}: `,
            group.items.flatMap((item, i) => (i ? [", ", sourceLink(item)] : [sourceLink(item)]))))))
        : null,
    ].filter(Boolean));
  };

  // `how` is absent for the initial render and re-renders, which announce nothing and move no focus.
  // A panel link replaces the clicked button, so focus follows the selection onto the map; a keyboard
  // activation on an icon moves focus to the panel heading, a mouse click leaves it where it is.
  const select = (id, how) => {
    state.selected = id;
    setSelected(id);
    renderEdges();
    renderPanel();
    if (!how) return;
    status.textContent = t("ui.map.selected", { name: t(`problems.${id}.name`), class: t(`classes.${panelModel(id).classKey}`) });
    if (how === "panel") {
      nodes[id].scrollIntoView?.({ block: "nearest", inline: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      nodes[id].focus({ preventScroll: true });
    } else if (how === "keyboard") panel.querySelector("h3")?.focus();
  };

  const note = h("p", { class: "collapse-note" });
  const worldButtons = {};
  const animateP = (to) => {
    cancelAnimationFrame(frame);
    const from = Object.fromEntries(["cx", "cy", "rx", "ry"].map((k) => [k, Number(pEllipse.getAttribute(k))]));
    const start = performance.now();
    const duration = prefersReducedMotion() ? 0 : 750;
    const step = (now) => {
      const p = duration ? Math.min(1, (now - start) / duration) : 1;
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      for (const k of Object.keys(from)) pEllipse.setAttribute(k, from[k] + (to[k] - from[k]) * e);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const renderNote = () => {
    const world = state.collapsed ? "eq" : "neq";
    note.replaceChildren(h("strong", {}, t(`ui.map.world.${world}.title`)), ` ${t(`ui.map.world.${world}.text`)}`);
  };

  const setWorld = (collapsed, animate = true) => {
    state.collapsed = collapsed;
    map.classList.toggle("collapsed", collapsed);
    worldButtons.eq.setAttribute("aria-pressed", String(collapsed));
    worldButtons.neq.setAttribute("aria-pressed", String(!collapsed));
    if (animate) animateP(collapsed ? GEO.np : GEO.pSmall);
    pLabel.setAttribute("opacity", collapsed ? 0 : 1);
    npLabel.textContent = collapsed ? "P = NP" : "NP";
    npLabel.setAttribute("class", `rlabel big ${collapsed ? "rl-p" : "rl-np"}`);
    renderNote();
    renderPanel();
  };

  const worldButton = (key, onclick) => {
    const button = h("button", { type: "button", "aria-pressed": "false", onclick },
      t(`ui.map.world.${key}.label`), " ", h("small", {}, t(`ui.map.world.${key}.hint`)));
    worldButtons[key] = button;
    return button;
  };

  const allEdges = h("button", {
    type: "button",
    class: "ghost",
    "aria-pressed": String(state.showAll),
    onclick: (event) => {
      state.showAll = !state.showAll;
      event.currentTarget.setAttribute("aria-pressed", String(state.showAll));
      renderEdges();
    },
  }, t("ui.map.showAll"));

  const legend = h("div", { class: "legend" }, ["p", "np", "gray", "npc", "nph"].map((c) =>
    h("div", {}, h("span", { class: `sw ${c}` }), h("span", {}, h("b", {}, t(`ui.map.legend.${c}.title`)), ": ", t(`ui.map.legend.${c}.text`)))));

  const hero = h("header", { class: "hero" },
    h("span", { class: "eyebrow" }, t("ui.map.eyebrow")),
    h("h1", { tabindex: -1 }, t("ui.map.h1.a"), " ", h("em", {}, t("ui.map.h1.em")), " ", t("ui.map.h1.b")),
    h("div", { class: "switch", role: "group", "aria-label": t("ui.map.world.label") },
      worldButton("neq", () => setWorld(false)),
      worldButton("eq", () => setWorld(true))),
  );

  const sheetScroll = h("div", { class: "sheet-scroll" }, map);
  const parts = [hero];
  if (introVisible(ctx.prefs, intro)) {
    intro.shown = true;
    if (!ctx.prefs.introSeen) {
      ctx.prefs.introSeen = true;
      ctx.savePrefs();
    }
    parts.push(h("p", { class: "intro" }, t("ui.map.intro"), " ",
      h("button", { type: "button", class: "ghost got-it", onclick: (event) => {
        intro.dismissed = true;
        event.currentTarget.closest(".intro").remove();
        hero.querySelector("h1").focus();
      } }, t("ui.map.gotIt"))));
  }

  parts.push(
    h("section", { class: "atlas", "aria-label": t("ui.map.sectionLabel") },
      h("div", { class: "sheet" },
        h("div", { class: "sheet-bar" }, h("span", { class: "eyebrow" }, t("ui.map.sheet")), allEdges),
        sheetScroll,
        note,
        legend),
      panel,
      status),
    h("footer", {}, h("p", {}, t("ui.map.notes.decision")), h("p", {}, t("ui.map.notes.arrows")), h("p", {}, t("ui.map.notes.dot"))),
  );
  root.append(...parts);

  setWorld(state.collapsed, false);
  select(state.selected);
  // The selection may come from another view (a twins link) and sit outside the visible part of the sheet on a phone.
  // Only the sheet scrolls sideways: scrollIntoView would also move the window on a language switch or first load.
  const nodeBox = nodes[state.selected].getBoundingClientRect();
  const sheetBox = sheetScroll.getBoundingClientRect();
  sheetScroll.scrollLeft += nodeBox.left + nodeBox.width / 2 - (sheetBox.left + sheetBox.width / 2);
};
