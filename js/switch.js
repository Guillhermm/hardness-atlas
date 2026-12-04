const observed = new WeakSet();

// Puts the pressed option's offset and width on the switch, so the sliding block takes that option's own width.
const measure = (group, button) => {
  if (!button || !(button.offsetWidth > 0)) return;
  group.style.setProperty("--sw-x", `${button.offsetLeft}px`);
  group.style.setProperty("--sw-w", `${button.offsetWidth}px`);
  group.setAttribute("data-measured", "");
};

// The sliding block behind the pressed option of a `.switch` is positioned by CSS: from the measured offset and width
// once the switch is laid out, and from data-count and data-active before that (see css/atlas.css). Call it after the
// pressed state changes.
export const syncSwitch = (group) => {
  const buttons = [...group.children];
  const active = Math.max(0, buttons.findIndex((button) => button.getAttribute("aria-pressed") === "true"));
  group.setAttribute("data-count", String(buttons.length));
  group.setAttribute("data-active", String(active));
  measure(group, buttons[active]);
  if (!observed.has(group) && typeof ResizeObserver === "function") {
    observed.add(group);
    new ResizeObserver(() => measure(group, buttons[Number(group.getAttribute("data-active"))])).observe(group);
  }
};
