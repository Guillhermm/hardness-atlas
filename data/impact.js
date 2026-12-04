// Draft structure for the Impact views. The claim ids tag each sentence in the page so sourced text can replace it.
export const DOMAINS = Object.freeze(["crypto", "routes", "proofs", "learning"]);
export const WORLDS = Object.freeze(["algorithmica", "heuristica", "pessiland", "minicrypt", "cryptomania"]);

// What each world does to each domain. The scene art reads the state: "easy" art for broken, optimal,
// mechanical, smallest and typical; "hard" art for the rest.
export const MATRIX = Object.freeze({
  algorithmica: { crypto: "broken", routes: "optimal", proofs: "mechanical", learning: "smallest" },
  heuristica: { crypto: "broken", routes: "typical", proofs: "typical", learning: "typical" },
  pessiland: { crypto: "broken", routes: "hard", proofs: "hard", learning: "hard" },
  minicrypt: { crypto: "secret", routes: "hard", proofs: "hard", learning: "hard" },
  cryptomania: { crypto: "public", routes: "hard", proofs: "hard", learning: "hard" },
});

export const STATES = Object.freeze({
  crypto: ["broken", "secret", "public"],
  routes: ["optimal", "typical", "hard"],
  proofs: ["mechanical", "typical", "hard"],
  learning: ["smallest", "typical", "hard"],
});

export const stateArt = (domain, state) => {
  if (["secret", "public", "hard"].includes(state)) return "hard";
  if (!STATES[domain].includes(state)) throw new Error(`unknown state ${state} for ${domain}`);
  return "easy";
};

export const claimId = (...parts) => `impact-${parts.join("-")}`;

// Placeholder citations: real entries already in data/sources.js that bear on the topic, until the sourced list lands.
export const DRAFT_SOURCES = Object.freeze(["clay2000", "cook1971", "levin1973", "karp1972", "diffie1976", "dantzig1959"]);
