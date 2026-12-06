import { h, svg } from "../dom.js";
import timeline, { TIMELINE_END_SOURCES } from "../../data/timeline.js";
import { createCites, unionIds } from "../cite.js";
import { pageReferences, plateFoot, plateHead } from "./plate.js";
import { hrefFor } from "../router.js";

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

let observer = null;
let onScroll = null;

// One path through every knot, top to bottom. Between knots it bows sideways, alternating, so it reads as a
// thread and not as a ruler. The path is the only thing drawn; the cards stay in the document flow.
export const threadPath = (knots, tail) => {
  const pts = [...knots];
  let d = `M${pts[0].x} ${pts[0].y - 24}L${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dy = b.y - a.y;
    const bow = (i % 2 ? 1 : -1) * Math.min(26, dy * 0.22);
    d += `C${a.x + bow} ${a.y + dy * 0.35} ${b.x - bow} ${b.y - dy * 0.35} ${b.x} ${b.y}`;
  }
  const last = pts[pts.length - 1];
  return { d, open: `M${last.x} ${last.y}C${last.x + 14} ${last.y + 40} ${last.x - 14} ${last.y + 80} ${last.x} ${last.y + tail}` };
};

export const render = (root, ctx) => {
  const { t } = ctx;
  observer?.disconnect();
  if (onScroll) removeEventListener("scroll", onScroll);
  const cites = createCites(ctx, unionIds(...timeline.map((e) => e.sources), TIMELINE_END_SOURCES));
  const items = timeline.map((e) => h("li", { class: e.major ? "major" : null, "data-id": e.id },
    h("article", { class: "tl-card", tabindex: "0", "aria-labelledby": `tl-${e.id}-yr tl-${e.id}-who` },
      h("span", { class: "yr", id: `tl-${e.id}-yr` }, String(e.year)),
      e.major ? h("span", { class: "tag" }, t("ui.views.history.major")) : null,
      h("span", { class: "who", id: `tl-${e.id}-who` }, t(`timeline.${e.id}.who`)),
      h("span", { class: "what" }, cites.text(t(`timeline.${e.id}.what`))))));
  const layer = svg("svg", { class: "tl-thread", "aria-hidden": "true", focusable: "false" });
  const list = h("ol", { class: "tl", "aria-label": t("ui.views.history.rail") }, items, layer);
  const end = h("div", { class: "tl-end" },
    h("p", { class: "hay-plate static" }, t("ui.hay.history.open")),
    h("article", { class: "tl-ask", "aria-labelledby": "tl-ask-title" },
      h("span", { class: "eyebrow" }, t("timelineEnd.tag")),
      h("h3", { id: "tl-ask-title" }, t("timelineEnd.title")),
      h("p", {}, cites.text(t("timelineEnd.text")))),
    h("p", { class: "tl-next" }, `${t("timelineEnd.next")} `, h("a", { href: hrefFor("impact") }, `${t("timelineEnd.nextLink")} →`)));
  root.append(h("div", { class: "plate" }, plateHead(ctx, "history"), list, end, pageReferences(ctx, cites), plateFoot(ctx)));

  let ghost = null;
  let path = null;
  let length = 0;
  const reveal = () => {
    if (!path) return;
    const vh = innerHeight;
    const top = list.getBoundingClientRect().top;
    // The thread is drawn up to a line 70% down the window, so it arrives at each knot as the card does.
    const reach = Math.max(0, Math.min(1, (vh * 0.72 - top) / Math.max(1, list.offsetHeight)));
    path.setAttribute("stroke-dashoffset", String(length * (1 - reach)));
  };

  const build = () => {
    if (!list.isConnected || !list.offsetWidth) return;
    const box = list.getBoundingClientRect();
    const mobile = box.width < 700;
    const cx = mobile ? 14 : box.width / 2;
    const knots = items.map((li) => {
      const card = li.firstElementChild.getBoundingClientRect();
      return { x: cx, y: card.top - box.top + 26, major: li.classList.contains("major") };
    });
    layer.replaceChildren();
    layer.setAttribute("viewBox", `0 0 ${box.width.toFixed(0)} ${(box.height + 140).toFixed(0)}`);
    layer.setAttribute("height", String(Math.round(box.height + 140)));
    const { d, open } = threadPath(knots, 110);
    ghost = svg("path", { d, class: "tl-path-ghost" });
    path = svg("path", { d, class: "tl-path" });
    const tail = svg("path", { d: open, class: "tl-open" });
    layer.append(ghost, path, tail);
    for (const k of knots) {
      if (k.major) layer.append(svg("circle", { cx: k.x, cy: k.y, r: 13, class: "tl-knot-ring" }));
      layer.append(svg("circle", { cx: k.x, cy: k.y, r: k.major ? 7 : 5, class: k.major ? "tl-knot major" : "tl-knot" }));
    }
    length = path.getTotalLength();
    path.setAttribute("stroke-dasharray", String(length));
    if (prefersReducedMotion()) path.setAttribute("stroke-dashoffset", "0");
    else reveal();
  };

  requestAnimationFrame(() => {
    build();
    document.fonts?.ready.then(build);
  });
  observer = new ResizeObserver(() => build());
  observer.observe(list);
  for (const li of items) observer.observe(li);
  if (!prefersReducedMotion()) {
    let pending = false;
    onScroll = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        reveal();
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
  }
};
