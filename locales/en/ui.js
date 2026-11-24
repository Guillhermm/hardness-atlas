export default {
  meta: { name: "English", reviewed: true },
  ui: {
    title: "Hardness Atlas",
    description: "An illustrated atlas of P vs NP: which problems computers solve fast, which they can only check fast, and why nobody knows if the two are the same.",
    brand: "Hardness Atlas",
    nav: {
      label: "Views",
      map: "Map",
      twins: "Twins",
      growth: "Growth",
      check: "Check vs find",
      history: "History",
    },
    language: { label: "Language" },
    unreviewed: "This translation has not been reviewed yet. Some text may be wrong or still in English.",
    views: {
      map: { title: "The map of hardness" },
      twins: { title: "Twins across the border" },
      growth: { title: "How fast things grow" },
      check: { title: "Checking versus finding" },
      history: { title: "How the map was drawn" },
    },
  },
  classes: {
    p: "In P",
    np: "NP",
    gray: "Gray zone of NP",
    npc: "NP-complete",
    nph: "NP-hard, outside NP",
    undecidable: "Undecidable",
  },
};
