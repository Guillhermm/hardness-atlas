import { h } from "../dom.js";

export const backLink = (ctx) => h("a", { class: "eyebrow back", href: "#map" }, ctx.t("ui.views.back"));

// The header block every non-map view opens with: back link, heading, one sentence.
export const plateHead = (ctx, name, ...extra) => h("div", { class: "plate-head" },
  backLink(ctx),
  h("h2", { tabindex: "-1" }, ctx.t(`ui.views.${name}.title`)),
  h("p", {}, ctx.t(`ui.views.${name}.intro`)),
  ...extra);

export const plateFoot = (ctx) => h("p", { class: "plate-foot" }, backLink(ctx));
