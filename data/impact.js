// Structure of the Impact view. Every sentence on the page is a slot (its copy lives under impact.text.<slot>)
// tied to one verified claim row of the research table; CLAIMS says which sources each row rests on.
export const DOMAINS = Object.freeze(["crypto", "routes", "proofs", "learning"]);
export const WORLDS = Object.freeze(["algorithmica", "heuristica", "pessiland", "minicrypt", "cryptomania"]);

export const CLAIMS = Object.freeze({
  "about-stakes": ["cook2000", "fortnow2009", "gasarch2002", "gasarch2012", "gasarch2019"],
  "impact-worlds-five": ["impagliazzo1995", "fortnow2009"],
  "impact-worlds-unknown": ["impagliazzo1995"],
  "impact-algorithmica": ["impagliazzo1995"],
  "impact-heuristica": ["impagliazzo1995"],
  "impact-pessiland": ["impagliazzo1995"],
  "impact-minicrypt": ["impagliazzo1995", "aaronson2016"],
  "impact-cryptomania": ["impagliazzo1995", "aaronson2016"],
  "impact-crypto-break": ["aaronson2016", "cook2000", "fortnow2009"],
  "impact-owf-dead": ["aaronson2016", "impagliazzo1995"],
  "impact-otp": ["aaronson2016"],
  "impact-optimization": ["fortnow2009", "aaronson2016", "cook2000", "holland2017"],
  "impact-vrp": ["fortnow2009", "lenstra1981", "dantzig1959"],
  "impact-protein": ["berger1998", "lathrop1994", "fortnow2009"],
  "impact-proofs": ["hartmanis1989", "cook2000", "fortnow2009", "aaronson2016"],
  "impact-godel": ["hartmanis1989", "aaronson2016"],
  "impact-learning": ["fortnow2009", "pitt1988", "aaronson2016"],
  "impact-creativity": ["aaronson2006", "aaronson2016", "cook2000"],
  "impact-galactic": ["lipton2010", "aaronson2016"],
  "impact-not-practical": ["fortnow2009", "aaronson2016", "cook2000"],
  "impact-nonconstructive": ["aaronson2016", "cook2000", "knuth2014"],
  "impact-knuth": ["knuth2014", "aaronson2016"],
  "impact-pne-practice": ["aaronson2016", "fortnow2009", "holland2017"],
  "impact-pne-crypto": ["aaronson2016", "fortnow2009", "impagliazzo1995", "cook2000"],
  "impact-pne-confirms": ["cook2000", "aaronson2016"],
  "impact-pne-event": ["clay2000", "cook2000", "aaronson2016"],
  "impact-poll-2002": ["gasarch2002", "gasarch2012"],
  "impact-poll-2012": ["gasarch2012"],
  "impact-poll-2019": ["gasarch2019"],
  "impact-poll-caveat": ["gasarch2002", "gasarch2012", "gasarch2019"],
  "impact-num-ups": ["holland2017"],
  "impact-num-https": ["thompson2025", "aaronson2016"],
  "impact-num-cook": ["cook2000"],
  "impact-num-clay": ["clay2000"],
  "impact-num-sat": ["fortnow2009"],
});

// [slot, claim row] pairs, in reading order. A scene card shows today, eq and neq as its short main text;
// `more` holds the qualifications, numbers and technical detail that sit inside the card's "Learn more".
export const TODAY = Object.freeze([["introGap", "about-stakes"], ["introClay", "impact-num-clay"]]);

export const SCENES = Object.freeze({
  crypto: {
    today: [["cryptoToday", "impact-crypto-break"]],
    eq: [["cryptoBreak", "impact-crypto-break"]],
    neq: [["cryptoNeq", "impact-pne-crypto"]],
    more: {
      today: [["cryptoHttps", "impact-num-https"]],
      eq: [["cryptoCook", "impact-num-cook"], ["cryptoOwf", "impact-owf-dead"], ["cryptoOtp", "impact-otp"]],
      neq: [["cryptoNeqMore", "impact-pne-crypto"]],
    },
  },
  routes: {
    today: [["routesUps", "impact-num-ups"]],
    eq: [["routesVrp", "impact-vrp"], ["routesOpt", "impact-optimization"]],
    neq: [["routesNeq", "impact-pne-practice"]],
    more: {
      today: [["routesUpsMore", "impact-num-ups"]],
      eq: [["routesOptMore", "impact-optimization"], ["routesProtein", "impact-protein"]],
      neq: [["routesSat", "impact-num-sat"]],
    },
  },
  proofs: {
    today: [["proofsGodel", "impact-godel"]],
    eq: [["proofsEq", "impact-proofs"]],
    neq: [["proofsNeq", "impact-godel"]],
    more: {
      today: [["proofsGodelMore", "impact-godel"]],
      eq: [["proofsBound", "impact-proofs"]],
      neq: [],
    },
  },
  learning: {
    today: [["learningPitt", "impact-learning"]],
    eq: [["learningEq", "impact-learning"]],
    neq: [["learningNeq", "impact-learning"]],
    more: {
      today: [["learningPittMore", "impact-learning"]],
      eq: [["learningEmpirical", "impact-learning"]],
      neq: [],
    },
  },
});

export const CATCH = Object.freeze({
  main: [["catchPractical", "impact-not-practical"], ["catchGalactic", "impact-galactic"]],
  more: [["catchNonconstructive", "impact-nonconstructive"], ["catchKnuth", "impact-knuth"], ["catchCreativity", "impact-creativity"]],
});

export const NEQ = Object.freeze({
  main: [["neqPractice", "impact-pne-practice"], ["neqEvent", "impact-pne-event"]],
  more: [["neqAaronson", "impact-pne-practice"], ["neqCrypto", "impact-pne-crypto"], ["neqConfirms", "impact-pne-confirms"], ["neqBarriers", "impact-pne-event"]],
});

// Every [slot, row] pair of one scene card, main text and detail alike (what its Sources line covers).
export const scenePairs = (domain) => {
  const { today, eq, neq, more } = SCENES[domain];
  return [...today, ...eq, ...neq, ...more.today, ...more.eq, ...more.neq];
};

export const CLOSING = Object.freeze([["worldsFive", "impact-worlds-five"], ["worldsUnknown", "impact-worlds-unknown"]]);
export const POLL_NOTE = Object.freeze([["pollCaveat", "impact-poll-caveat"]]);

// Counts as printed in the three polls (Gasarch 2002, 2012, 2019). "other" is the rest of the respondents.
export const POLLS = Object.freeze([
  { year: 2002, total: 100, neq: 61, eq: 9, row: "impact-poll-2002", source: "gasarch2002" },
  { year: 2012, total: 152, neq: 126, eq: 12, row: "impact-poll-2012", source: "gasarch2012" },
  { year: 2019, total: 124, neq: 109, eq: 15, row: "impact-poll-2019", source: "gasarch2019" },
]);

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

// Where a world sits on the worlds plane: how hard finding answers is (routes, proofs and learning move together)
// and which secrets can be kept (locks). Each step from one world to the next adds one hardness assumption.
export const worldSpot = (world) => ({ find: STATES.routes.indexOf(MATRIX[world].routes), hide: STATES.crypto.indexOf(MATRIX[world].crypto) });
export const GATES = Object.freeze(["neq", "average", "oneWay", "publicKey"]);

export const worldRow = (world) => `impact-${world}`;

export const sourcesOf = (pairs) => [...new Set(pairs.flatMap(([, row]) => CLAIMS[row]))];

// Every sentence on the Impact page, the closing worlds and the polls included: what its one References list covers.
export const pagePairs = () => [
  ...TODAY, ...DOMAINS.flatMap(scenePairs), ...CATCH.main, ...CATCH.more, ...NEQ.main, ...NEQ.more,
  ...CLOSING, ...WORLDS.map((w) => [`world.${w}`, worldRow(w)]), ...POLLS.map((p) => [p.row, p.row]), ...POLL_NOTE, ["voidNote", "impact-owf-dead"],
];
