import { h } from "../dom.js";

export const render = (root, ctx) => {
  root.append(h("h2", {}, ctx.t("ui.views.history.title")));
};
