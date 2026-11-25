# Hardness Atlas

An illustrated explainer of P vs NP. The finished app is a map of the complexity classes with real problems drawn as icons and linked by reductions, plus views for twin problems across the border, growth rates, checking versus finding, and a history timeline.

## Status

Sprint 1, in progress. Built: the shell (sticky navigation, EN/PT/ES picker, unreviewed-translation strip, per-view title and focus on navigation), hash routing, the language and preference modules, sourced problem data, and all five views. The map draws the problems as icons with their reductions, the P = NP toggle, a side panel with cited sources, the legend and a first-visit intro. Twins lists problem pairs across the border, and clicking either side opens that problem on the map. Growth compares running times on a slider for n. Check vs find is a subset sum puzzle with a brute-force search. History is a sideways timeline with its turning points marked. English is the source text and the only reviewed language; Portuguese and Spanish are unreviewed drafts, and any key a language lacks falls back to English.

## Run

No build and no dependencies, only Node.

    npm run serve

Serves on http://127.0.0.1:8437/ (fixed port, loopback only; dotfiles are never served).

## Test

    npm test

Runs `node --test` over `test/`. There is no DOM in the tests, so they cover the pure modules (router, i18n, preferences, graph, growth math, subset sum, panel model, selection, formatting, shell helpers), the data and its citations, the locale files, and static checks of `index.html`, the scripts and the stylesheet. The views themselves are checked by hand in a browser.

## Layout

- `index.html`: shell with a self-only Content Security Policy in a meta tag (GitHub Pages cannot set headers). No inline style or script is allowed, so use classes, or `el.style.setProperty()` from script.
- `css/atlas.css`: all styles and `@font-face` rules.
- `fonts/`: Latin subsets of Bricolage Grotesque, IBM Plex Sans, Plex Sans Condensed and Plex Mono as woff2, licenses in `fonts/licenses/` (SIL Open Font License 1.1).
- `data/`: problems with map positions, class, bound and the sources for each claim; reductions, twins and timeline; `sources.js` holds the bibliography.
- `js/`: ES modules. `router.js` parses `#map`, `#twins`, `#growth`, `#check`, `#history`; `i18n.js` and `preferences.js` handle language and the single `hardness-atlas` localStorage key; `views/<name>.js` each export `render(root, ctx)`. `selection.js` holds the problem the map shows, so another view can set it before linking to `#map`; `panel.js`, `icons.js`, `mini-icon.js` and `format.js` are what the views share, and `views/plate.js` is the header and back link of every view but the map.
- `locales/<en|pt|es>/ui.js`: language metadata, interface strings and class names. `locales/<code>/content.js`: problem and view text. The two files of a language must not share a top-level key, since they are merged shallowly. Keys are dot paths; a key a language lacks falls back to English.
