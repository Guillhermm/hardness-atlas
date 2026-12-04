export const VIEWS = Object.freeze(["map", "growth", "check", "history", "impact-a", "impact-b"]);
export const START_VIEW = "map";
// Both Impact directions light the one nav item.
export const NAV_OF = Object.freeze({ "impact-b": "impact-a" });

// "#growth" -> { view: "growth", known: true }. Anything else lands on the map with known: false.
// "#twins" is an old address: it lands on the map with the twin pairs open, and the caller rewrites it to "#map".
export const parseHash = (hash) => {
  let name = "";
  try {
    name = decodeURIComponent(String(hash ?? "").replace(/^#/, ""));
  } catch {
    name = "";
  }
  if (name === "twins") return { view: START_VIEW, known: true, twins: true };
  return VIEWS.includes(name) ? { view: name, known: true } : { view: START_VIEW, known: false };
};
