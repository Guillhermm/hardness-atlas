const observed = new WeakSet();

// One segmented control for the whole site: a pressed-button group (aria-pressed), a tablist (aria-selected) or a
// radiogroup (aria-checked). Whichever attribute is "true" marks the option the sliding block sits behind.
const isOn = (button) => ["aria-pressed", "aria-selected", "aria-checked"].some((name) => button.getAttribute(name) === "true");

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
  const active = Math.max(0, buttons.findIndex(isOn));
  group.setAttribute("data-count", String(buttons.length));
  group.setAttribute("data-active", String(active));
  measure(group, buttons[active]);
  if (!observed.has(group) && typeof ResizeObserver === "function") {
    observed.add(group);
    new ResizeObserver(() => measure(group, buttons[Number(group.getAttribute("data-active"))])).observe(group);
  }
};

// Tablist keys: the index to move to, or null when the key is not one of ours. Arrows wrap.
export const tabTarget = (key, index, count) => {
  if (count <= 0) return null;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
};

// Marks one tab selected with a roving tabindex and moves the sliding block. The caller swaps its panels.
export const selectTab = (group, index, focus = false) => {
  const tabs = [...group.children];
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-selected", String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
  });
  syncSwitch(group);
  if (focus) tabs[index]?.focus();
};

// Click and arrow keys on a `.switch` tablist. onPick(index, byKeyboard) decides what a pick does (usually selectTab
// plus a panel swap), so the same list can sit in front of any panels.
export const bindTabs = (group, onPick) => {
  const tabs = [...group.children];
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => onPick(i, false));
    tab.addEventListener("keydown", (event) => {
      const next = tabTarget(event.key, i, tabs.length);
      if (next === null) return;
      event.preventDefault();
      onPick(next, true);
    });
  });
};
