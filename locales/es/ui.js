export default {
  meta: { name: "Español", reviewed: false },
  ui: {
    title: "Atlas de la Dificultad",
    description: "Un atlas ilustrado de P vs NP: qué problemas resuelven rápido los ordenadores, cuáles solo comprueban rápido, y por qué nadie sabe si son lo mismo.",
    brand: "Atlas de la Dificultad",
    nav: {
      label: "Vistas",
      map: "Mapa",
      twins: "Gemelos",
      growth: "Crecimiento",
      check: "Comprobar y encontrar",
      history: "Historia",
    },
    language: { label: "Idioma" },
    unreviewed: "Esta traducción aún no ha sido revisada. Parte del texto puede ser incorrecto o seguir en inglés.",
    views: {
      map: { title: "El mapa de la dificultad" },
      twins: { title: "Gemelos separados en la frontera" },
      growth: { title: "La velocidad del crecimiento" },
      check: { title: "Comprobar frente a encontrar" },
      history: { title: "Cómo se dibujó el mapa" },
    },
  },
  classes: {
    p: "En P",
    np: "NP",
    gray: "Zona gris de NP",
    npc: "NP-completo",
    nph: "NP-difícil, fuera de NP",
    undecidable: "Indecidible",
  },
};
