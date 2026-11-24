export const VIEWS = Object.freeze(["map", "twins", "growth", "check", "history"]);
export const START_VIEW = "map";

// "#twins" -> { view: "twins", known: true }. Anything else lands on the map with known: false.
export const parseHash = (hash) => {
  let name = "";
  try {
    name = decodeURIComponent(String(hash ?? "").replace(/^#/, ""));
  } catch {
    name = "";
  }
  return VIEWS.includes(name) ? { view: name, known: true } : { view: START_VIEW, known: false };
};
