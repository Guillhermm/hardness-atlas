export default {
  meta: { name: "Português", reviewed: false },
  ui: {
    title: "Atlas da Dificuldade",
    description: "Um atlas ilustrado de P vs NP: quais problemas os computadores resolvem rápido, quais só conferem rápido, e por que ninguém sabe se as duas coisas são iguais.",
    brand: "Atlas da Dificuldade",
    nav: {
      label: "Visões",
      map: "Mapa",
      twins: "Gêmeos",
      growth: "Crescimento",
      check: "Conferir e encontrar",
      history: "História",
    },
    language: { label: "Idioma" },
    unreviewed: "Esta tradução ainda não foi revisada. Algum texto pode estar errado ou ainda em inglês.",
    views: {
      map: { title: "O mapa da dificuldade" },
      twins: { title: "Gêmeos separados na fronteira" },
      growth: { title: "A velocidade do crescimento" },
      check: { title: "Conferir contra encontrar" },
      history: { title: "Como o mapa foi desenhado" },
    },
  },
  classes: {
    p: "Em P",
    np: "NP",
    gray: "Zona cinzenta de NP",
    npc: "NP-completo",
    nph: "NP-difícil, fora de NP",
    undecidable: "Indecidível",
  },
};
