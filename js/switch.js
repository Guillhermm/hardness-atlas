// The sliding block behind the pressed option of a `.switch` is positioned by CSS from these two attributes
// (see css/atlas.css, which supports up to four options). Call it after the pressed state changes.
export const syncSwitch = (group) => {
  const buttons = [...group.children];
  group.setAttribute("data-count", String(buttons.length));
  group.setAttribute("data-active", String(Math.max(0, buttons.findIndex((button) => button.getAttribute("aria-pressed") === "true"))));
};
