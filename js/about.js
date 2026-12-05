import { h } from "./dom.js";
import { createModal } from "./modal.js";
import { createCites } from "./cite.js";
import { sourceLine } from "./views/plate.js";

export const ABOUT_SECTIONS = ["p", "np", "question", "stakes", "atlas"];
export const ABOUT_SOURCES = ["cook1971", "levin1973", "clay2000", "cook2000", "gasarch2019"];

// The question the whole atlas is about, behind the info button next to the gear.
export const aboutBody = (t) => {
  const ctx = { t };
  const cites = createCites(ctx, ABOUT_SOURCES);
  return [
    h("p", { class: "about-lede" }, t("ui.about.lede")),
    ...ABOUT_SECTIONS.map((key) => h("section", { class: "about-part" },
      h("h3", { class: "eyebrow" }, t(`ui.about.${key}.title`)),
      h("p", {}, cites.text(t(`ui.about.${key}.text`))))),
    sourceLine(ctx, cites),
  ];
};

// options: trigger, t.
export const createAbout = ({ trigger, t }) => createModal({
  trigger,
  id: "about",
  className: "about",
  title: () => [t("ui.about.title.a"), " ", h("em", {}, t("ui.about.title.em")), " ", t("ui.about.title.b")],
  closeLabel: () => t("ui.about.close"),
  doneLabel: () => t("ui.about.done"),
  body: () => aboutBody(t),
});
