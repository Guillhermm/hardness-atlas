import { h } from "../dom.js";
import twins from "../../data/twins.js";
import { byId } from "../graph.js";
import { boundText } from "../format.js";
import { miniIcon } from "../mini-icon.js";
import { setSelected } from "../selection.js";
import { plateFoot, plateHead, sourceLine } from "./plate.js";

const openOnMap = (id) => {
  setSelected(id);
  globalThis.location.hash = "#map";
};

export const render = (root, ctx) => {
  const { t } = ctx;
  const side = (id, right) => {
    const p = byId(id);
    const name = t(`problems.${id}.name`);
    return h("button", {
      type: "button",
      class: right ? "side right" : "side",
      "aria-label": t("ui.views.twins.open", { name }),
      onclick: () => openOnMap(id),
    }, miniIcon(p), h("span", {}, h("span", { class: "tname" }, name), h("span", { class: "tcx" }, boundText(t, p))));
  };
  const box = h("div", { class: "twins" },
    h("div", { class: "twin-head eyebrow" }, h("span", {}, t("classes.p")), h("span", {}, t("ui.views.twins.changes")), h("span", {}, t("classes.npc"))),
    twins.map((pair) => h("div", { class: "twin" }, side(pair.a, false), h("div", { class: "diff" }, t(`twins.${pair.id}`), sourceLine(ctx, pair.sources)), side(pair.b, true))));
  root.append(h("div", { class: "plate" }, plateHead(ctx, "twins"), box, plateFoot(ctx)));
};
