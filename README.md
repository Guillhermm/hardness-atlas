# Hardness Atlas

An illustrated explainer of P vs NP: a map of the complexity classes with real problems drawn as icons and linked by reductions, with twin pairs across the border on the map itself, plus views for growth rates, checking versus finding, a history timeline, and the impact of P vs NP.

## Status

Sprint 2, in progress. Built: the shell (full-width header with five views and a settings dialog, per-view title and focus on navigation), hash routing, the language and preference modules, sourced problem data, and five views. The settings dialog picks the language and the theme: System by default, following the OS live, with Light and Dark as stored overrides applied before the first paint. The map fills its box, draws the problems as icons with their reductions and the P = NP toggle, docks a panel with cited sources when a problem is selected (the info button always opens it: with nothing selected it shows a short looping demo of picking a problem, static under reduced motion, and a later selection fills it in place), has a full-screen button where the browser supports the Fullscreen API (Escape there belongs to the browser), and has a legend and a first-visit intro. Twin pairs are no longer a view of their own: a button on the map toolbar opens them in the same docked side panel as the problem info (one slot, two contents, below a toolbar that never moves) and rings the chosen pair; the old `#twins` address opens the map with that panel. Growth has two tabs, remembered between visits: running times on a slider for n, shown as one dot row per formula (lit dots along a log-time axis, orange for 2ⁿ and n!), and a by-class log chart of seven step-count formulas with a text table. Check vs find has seven cases (subset sum, 3-SAT, Hamiltonian cycle, 2-coloring, factoring, shortest tour, and a halting demonstration), each with a certificate to verify and a brute-force search or efficient method, and each with its own field of dots, one per candidate, where checking draws a thread to one dot and finding sweeps the field. History is one orange thread drawn through alternating cards as you scroll, with its turning points enlarged. Impact (`#impact`) is a scroll-driven journey: a sticky stage flips four scenes (Locks, Routes, Proofs, Learning) from today to a world where P = NP, with a step control that replaces the dots on phones and static, complete content under reduced motion. It then covers what the dream leaves out (practical, galactic and nonconstructive caveats, Knuth, Aaronson's hedge), the P ≠ NP side, and closes with a selector over Impagliazzo's five worlds and a bar chart of the three Gasarch polls. Every sentence carries a `data-claim` id for its row in the research claims table, and each card ends with a Sources line; copy in all three languages is a draft pending review. The look is the Haystack theme: black and white with a single orange light color, Instrument Sans and JetBrains Mono, in light and dark. The header bar spans the page while its content keeps to the page width: the dot logo alone (the name is read only by screen readers), the numbered views, an About button that opens a dialog explaining the question (P, NP, what is asked, why it matters, with sources), and the settings button. A footer of the same width closes every page. The map keeps its own region colors (P green, NP blue, NP-complete in the theme orange, NP-hard magenta, gray) retuned for each theme. English is the source text and the only reviewed language; Portuguese and Spanish are unreviewed drafts, and any key a language lacks falls back to English. The product name stays "Hardness Atlas" in every language.

## Run

No build and no dependencies, only Node.

    npm run serve

Serves on http://127.0.0.1:8437/ (fixed port, loopback only; dotfiles are never served).

## Test

    npm test

Runs `node --test` over `test/`. There is no DOM in the tests, so they cover the pure modules (router, i18n, preferences, graph, growth math, subset sum, the check cases, panel model, selection, formatting, shell helpers), the data and its citations, the locale files, and static checks of `index.html`, the scripts and the stylesheet. The growth, check and history views also run against a small fake DOM in `test/fake-dom.js`; the layout is checked by hand in a browser.

## Layout

- `index.html`: shell with a self-only Content Security Policy in a meta tag (GitHub Pages cannot set headers). No inline style or script is allowed, so use classes, or `el.style.setProperty()` from script. `js/theme-boot.js` is the one classic script: it sets `data-theme` from the stored preference before the stylesheet paints.
- `css/atlas.css`: all styles and `@font-face` rules. The theme colors, including the map's five class colors, are custom properties at the top, in a light set and a dark set.
- `fonts/`: Latin subsets of Instrument Sans and JetBrains Mono as woff2, licenses in `fonts/licenses/` (SIL Open Font License 1.1).
- `data/`: problems with map positions, class, bound and the sources for each claim; reductions, twins and timeline; `sources.js` holds the bibliography (an entry sets `shortLabel` when the last-word surname rule would cut a compound name such as Oliveira e Silva).
- `js/`: ES modules. `router.js` parses `#map`, `#growth`, `#check`, `#history`, `#impact` (and the `#twins` alias); `modal.js` is the shared dialog (scrim, focus trap, Escape); `settings.js` is the settings dialog and the theme, `about.js` the dialog that explains the question, including the listener that follows an OS flip while on System; `i18n.js` and `preferences.js` handle language and the single `hardness-atlas` localStorage key; `views/<name>.js` each export `render(root, ctx)`; `check-cases/` holds one DOM-free module per Check case plus a registry. `selection.js` holds the map's selection, open panel and ringed twin pair; `panel.js`, `icons.js`, `mini-icon.js` and `format.js` are what the views share, `stage.js` and `field.js` draw the Check view's dot field (a WebGL2 or 2D canvas with a static fallback) and its thread, and `views/plate.js` is the header and back link of every view but the map; `data/impact.js` maps every Impact sentence to its claim row and sources, `views/impact.js` is the journey, `views/impact-worlds.js` the closing selector and polls, and `views/impact-shared.js` the scene drawings.
- `locales/<en|pt|es>/ui.js`: language metadata, interface strings and class names. `locales/<code>/content.js`: problem and view text. The two files of a language must not share a top-level key, since they are merged shallowly. Keys are dot paths; a key a language lacks falls back to English.

## License

Code is under the MIT License (`LICENSE`). Text and data (`locales/`, `data/`) are under CC BY 4.0
(`LICENSE-CONTENT.md`). The fonts keep the SIL Open Font License (`fonts/licenses/`).
