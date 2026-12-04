export const VIEWS = Object.freeze(["map", "growth", "check", "history", "impact"]);
export const START_VIEW = "map";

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
