import { h } from "./dom.js";
import { createModal } from "./modal.js";
import { mathText } from "./math.js";

// Notation the Growth view leans on. `formula` is language-neutral and goes through js/math.js; the name, the plain
// definition and the example live in ui.glossary.terms.<id> and may carry {math:...} tokens of their own.
export const GLOSSARY_TERMS = Object.freeze([
  { id: "n", formula: "n" },
  { id: "worstCase" },
  { id: "bigO", formula: "O(f(n))" },
  { id: "polynomial", formula: "n^k" },
  { id: "exponential", formula: "c^n" },
  { id: "factorial", formula: "n!" },
  { id: "log", formula: "log n" },
  { id: "quasi", formula: "2^((log n)^c)" },
  { id: "subexp", formula: "2^(o(n))" },
  { id: "softO", formula: "Otilde(f(n))" },
  { id: "oStar", formula: "O*(f(n))" },
  { id: "littleO", formula: "o(1)" },
  { id: "alpha", formula: "α(m, n)" },
  { id: "randomized" },
  { id: "heuristic" },
]);

export const glossaryBody = (t, lang) => h("dl", { class: "gl-list" }, GLOSSARY_TERMS.map(({ id, formula }) => {
  const key = (part) => `ui.glossary.terms.${id}.${part}`;
  return h("div", { class: "gl-item" },
    h("dt", {}, h("span", { class: "gl-name" }, t(key("name"))), formula ? mathText(`{math:${formula}}`, lang) : null),
    h("dd", {},
      h("p", {}, mathText(t(key("def")), lang)),
      h("p", { class: "gl-eg" }, h("span", { class: "gl-tag" }, t("ui.glossary.example")), " ", mathText(t(key("eg")), lang))));
}));

// options: trigger (the button that opens it), t, lang.
export const createGlossary = ({ trigger, t, lang }) => createModal({
  trigger,
  id: "glossary",
  className: "glossary",
  title: () => t("ui.glossary.title"),
  closeLabel: () => t("ui.glossary.close"),
  doneLabel: () => t("ui.glossary.done"),
  body: () => glossaryBody(t, lang),
});

// A text button that opens the glossary; the dialog is only built while open, so a panel rebuilt on every
// selection can make a fresh one each time.
export const glossaryButton = ({ t, lang }) => {
  const button = h("button", { type: "button", class: "textlink gl-open", "aria-haspopup": "dialog", "aria-expanded": "false" }, t("ui.glossary.title"));
  createGlossary({ trigger: button, t, lang });
  return button;
};
