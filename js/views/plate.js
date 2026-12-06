import { h } from "../dom.js";
import { hrefFor } from "../router.js";
import { createCites, jumpTo } from "../cite.js";

export const backLink = (ctx) => h("a", { class: "eyebrow back", href: hrefFor("map") }, ctx.t("ui.views.back"));

// The header block every non-map view opens with: back link, heading, one sentence.
export const plateHead = (ctx, name, ...extra) => h("div", { class: "plate-head" },
  backLink(ctx),
  h("h2", { tabindex: "-1" }, ctx.t(`ui.views.${name}.title`)),
  h("p", {}, ctx.t(`ui.views.${name}.intro`)),
  ...extra);

export const plateFoot = (ctx) => h("p", { class: "plate-foot" }, backLink(ctx));

export const sourceLink = (item) => (item.href
  ? h("a", { class: "src-ref", href: item.href, target: "_blank", rel: "noopener noreferrer", title: item.title }, item.label)
  : h("span", { class: "src-ref", title: item.title }, item.label));

// "References" and one numbered line per source. A block in a dialog or panel carries its own; a view page ends with
// one (pageReferences) that numbers every card on it. `source` is the card's createCites() (render its text first, so the
// numbers follow the markers), or a plain id list for a card whose text carries none.
export const sourceLine = (ctx, source, extraClass = null) => {
  const cites = Array.isArray(source) ? createCites(ctx, source) : source;
  return h("div", { class: extraClass ? `sources ${extraClass}` : "sources" },
    h("span", { class: "src-label" }, ctx.t("ui.views.sources")),
    h("ul", { class: "src-list" }, cites.entries().map((entry) => h("li", { class: "src-item", id: entry.refId, tabindex: "-1" },
      h("sup", { class: "src-n" }, String(entry.n)),
      sourceLink(entry),
      entry.backId ? h("a", { class: "src-back", href: `#${entry.backId}`, "aria-label": ctx.t("ui.cite.back"), onclick: jumpTo(entry.backId) }, "\u21A9\uFE0E") : null))));
};

export const pageReferences = (ctx, cites) => sourceLine(ctx, cites, "page-refs");
