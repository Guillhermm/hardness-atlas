import { h } from "../dom.js";
import timeline from "../../data/timeline.js";
import { plateFoot, plateHead, sourceLine } from "./plate.js";

export const render = (root, ctx) => {
  const { t } = ctx;
  const items = timeline.map((e) => h("li", { class: e.major ? "major" : null },
    h("article", { class: "tl-card", tabindex: "0", "aria-labelledby": `tl-${e.id}-yr tl-${e.id}-who` },
      h("span", { class: "yr", id: `tl-${e.id}-yr` }, String(e.year)),
      e.major ? h("span", { class: "tag" }, t("ui.views.history.major")) : null,
      h("span", { class: "who", id: `tl-${e.id}-who` }, t(`timeline.${e.id}.who`)),
      h("span", { class: "what" }, t(`timeline.${e.id}.what`)),
      sourceLine(ctx, e.sources))));
  root.append(h("div", { class: "plate" }, plateHead(ctx, "history"), h("ol", { class: "tl", "aria-label": t("ui.views.history.rail") }, items), plateFoot(ctx)));
};
