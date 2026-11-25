import { h } from "../dom.js";
import timeline from "../../data/timeline.js";
import { plateFoot, plateHead, sourceLine } from "./plate.js";

export const render = (root, ctx) => {
  const { t } = ctx;
  const items = timeline.map((e) => h("li", { class: e.major ? "k" : null },
    h("span", { class: "yr" }, String(e.year)),
    e.major ? h("span", { class: "tag" }, t("ui.views.history.major")) : null,
    h("span", { class: "who" }, t(`timeline.${e.id}.who`)),
    h("span", { class: "what" }, t(`timeline.${e.id}.what`)),
    sourceLine(ctx, e.sources)));
  // The strip scrolls sideways, so it must be reachable by keyboard.
  const strip = h("div", { class: "timeline", tabindex: "0", role: "region", "aria-label": t("ui.views.history.title") }, h("ol", { class: "tl" }, items));
  root.append(h("div", { class: "plate" }, plateHead(ctx, "history"), strip, plateFoot(ctx)));
};
