# Hardness Atlas

An illustrated explainer of P vs NP. The finished app is a map of the complexity classes with real problems drawn as icons and linked by reductions, plus views for twin problems across the border, growth rates, checking versus finding, and a history timeline.

## Status

Sprint 1, in progress. What exists today: the page shell (navigation, language select, one empty section per view), the stylesheet, self-hosted fonts, hash routing, the language and preference modules, and placeholder view modules that only render a heading. The data behind the views is in place: problems, reductions, twins and timeline in `data/`, each claim citing an entry of `data/sources.js`, with English copy in `locales/en/content.js`, and the pure modules the views will use (`js/graph.js`, `js/growth-math.js`, `js/subset-sum.js`). The map and the other views are not drawn yet. English is the source text and the only reviewed language; Portuguese and Spanish ui strings are unreviewed drafts, and their content files are empty so they fall back to English.

## Run

No build and no dependencies, only Node.

    npm run serve

Serves on http://127.0.0.1:8437/ (fixed port, loopback only; dotfiles are never served).

## Test

    npm test

Runs `node --test` over `test/`. There is no DOM in the tests, so they cover the pure modules (router, i18n, preferences, graph, growth math, subset sum), the data and its citations, the locale files, and static checks of `index.html` and the stylesheet.

## Layout

- `index.html`: shell with a self-only Content Security Policy in a meta tag (GitHub Pages cannot set headers). No inline style or script is allowed, so use classes, or `el.style.setProperty()` from script.
- `css/atlas.css`: all styles and `@font-face` rules.
- `fonts/`: Latin subsets of Bricolage Grotesque, IBM Plex Sans, Plex Sans Condensed and Plex Mono as woff2, licenses in `fonts/licenses/` (SIL Open Font License 1.1).
- `data/`: problems with map positions, class, bound and the sources for each claim; reductions, twins and timeline; `sources.js` holds the bibliography.
- `js/`: ES modules. `router.js` parses `#map`, `#twins`, `#growth`, `#check`, `#history`; `i18n.js` and `preferences.js` handle language and the single `hardness-atlas` localStorage key; `views/<name>.js` each export `render(root, ctx)`.
- `locales/<en|pt|es>/ui.js`: language metadata, interface strings and class names. `locales/<code>/content.js`: problem and view text. The two files of a language must not share a top-level key, since they are merged shallowly. Keys are dot paths; a key a language lacks falls back to English.
