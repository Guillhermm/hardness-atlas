// "Map | Hardness Atlas": the view's own title first, so tabs and history entries tell views apart.
export const documentTitle = (view, t) => `${t(`ui.views.${view}.title`)} | ${t("ui.title")}`;

// The intro shows on the first visit and stays through re-renders in that visit (a language switch),
// but not after "Got it" or on later visits. The caller marks introSeen when it first renders.
export const introVisible = (prefs, state) => !state.dismissed && (!prefs.introSeen || state.shown);

export const languageButtons = ({ languages, current, reviewed, nameOf, suffix }) =>
  languages.map((code) => {
    const isReviewed = reviewed(code);
    return {
      code,
      label: code.toUpperCase(),
      pressed: code === current,
      reviewed: isReviewed,
      name: isReviewed ? `${code.toUpperCase()}, ${nameOf(code)}` : `${code.toUpperCase()}, ${nameOf(code)} (${suffix})`,
    };
  });
