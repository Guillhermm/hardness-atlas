import { svg } from "./dom.js";
import { ICONS, drawIcon } from "./icons.js";

export const miniIcon = (problem) => {
  const root = svg("svg", { viewBox: "-28 -28 56 56", class: `mini ic ${problem.cls}`, "aria-hidden": "true" });
  root.append(svg("circle", { r: 22, class: "disc" }));
  drawIcon(ICONS[problem.icon], root);
  return root;
};
