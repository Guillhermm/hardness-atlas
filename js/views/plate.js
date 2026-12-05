import { h } from "../dom.js";
import { resolveSources } from "../panel.js";

export const backLink = (ctx) => h("a", { class: "eyebrow back", href: "#map" }, ctx.t("ui.views.back"));

// The header block every non-map view opens with: back link, heading, one sentence.
export const plateHead = (ctx, name, ...extra) => h("div", { class: "plate-head" },
  backLink(ctx),
  h("h2", { tabindex: "-1" }, ctx.t(`ui.views.${name}.title`)),
  h("p", {}, ctx.t(`ui.views.${name}.intro`)),
  ...extra);

export const plateFoot = (ctx) => h("p", { class: "plate-foot" }, backLink(ctx));

export const sourceLink = (item) => (item.href
  ? h("a", { href: item.href, target: "_blank", rel: "noopener noreferrer", title: item.title }, item.label)
  : h("span", { title: item.title }, item.label));

// A compact "References  Garey & Johnson 1979, ..." line: mono label with the orange mark, links in ink.
export const sourceLine = (ctx, ids) => h("div", { class: "sources line" },
  h("span", { class: "src-label" }, ctx.t("ui.views.sources")),
  h("span", { class: "src-items" }, resolveSources(ids).flatMap((item, i) => (i ? [", ", sourceLink(item)] : [sourceLink(item)]))));
