export const DURATION_MS = 350;
export const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export const END_EVENT = "disclosureend";

const running = new WeakMap();

const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const px = (value) => Number.parseFloat(value) || 0;

// Height of a collapsed <details>: the top edge to the summary's bottom edge, plus the bottom padding and border.
const closedHeight = (details, summary) => {
  const style = getComputedStyle(details);
  const top = details.getBoundingClientRect().top;
  return summary.getBoundingClientRect().bottom - top + px(style.paddingBottom) + px(style.borderBottomWidth);
};

// Runs the height and fade animation toward `open`. The `open` attribute stays on until a closing animation ends,
// so the content is still there to collapse. Interrupting a run turns around from the current height.
export const animate = (details, open) => {
  const summary = details.querySelector("summary");
  if (!summary) return false;
  const start = details.getBoundingClientRect().height;
  for (const a of running.get(details)?.all ?? []) a.cancel();
  details.classList.add("disclosure-run");
  details.classList.toggle("disclosure-closing", !open);
  if (open) details.open = true;
  const body = [...details.children].filter((el) => el !== summary);
  const end = open ? details.getBoundingClientRect().height : closedHeight(details, summary);
  const options = { duration: DURATION_MS, easing: EASING, fill: "forwards" };
  const height = details.animate([{ height: `${start}px` }, { height: `${end}px` }], options);
  const fades = body.map((el) => el.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], options));
  const all = [height, ...fades];
  const run = { all, open };
  running.set(details, run);
  height.addEventListener("finish", () => {
    if (running.get(details) !== run) return;
    running.delete(details);
    if (!open) details.open = false;
    details.classList.remove("disclosure-run", "disclosure-closing");
    for (const a of all) a.cancel();
    details.dispatchEvent(new CustomEvent(END_EVENT, { bubbles: true, detail: { open } }));
  });
  return true;
};

export const onClick = (event) => {
  const summary = event.target.closest?.("summary");
  const details = summary?.parentElement;
  if (!details || details.tagName !== "DETAILS" || details.querySelector("summary") !== summary) return;
  if (reducedMotion() || typeof details.animate !== "function") return;
  event.preventDefault();
  animate(details, running.has(details) ? !running.get(details).open : !details.open);
};

// One delegated listener covers every <details>, including those a view renders later. Reduced motion, or a browser
// without the Web Animations API, leaves the native toggle alone.
export const enhanceDisclosures = (root = document) => {
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
};
