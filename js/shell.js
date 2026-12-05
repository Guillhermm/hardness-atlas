// "Map | Hardness Atlas": the view's own title first, so tabs and history entries tell views apart.
export const documentTitle = (view, t) => `${t(`ui.views.${view}.title`)} | ${t("ui.title")}`;

// The intro shows on the first visit and stays through re-renders in that visit (a language switch),
// but not after "Got it" or on later visits. The caller marks introSeen when it first renders.
export const introVisible = (prefs, state) => !state.dismissed && (!prefs.introSeen || state.shown);

export const languageButtons = ({ languages, current, nameOf }) =>
  languages.map((code) => ({
    code,
    label: code.toUpperCase(),
    pressed: code === current,
    name: `${code.toUpperCase()}, ${nameOf(code)}`,
  }));
