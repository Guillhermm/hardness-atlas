# Hardness Atlas

An illustrated, interactive guide to P vs NP, for curious readers with some math and for students.

The start page is a map of the complexity classes. Real problems are drawn as icons and linked by the reductions between them, and a switch shows what the map becomes if P = NP. Four more pages follow:

- **Growth**: why 2ⁿ and n! leave every polynomial behind.
- **Check vs find**: seven small puzzles where checking an answer is easy and finding one is not.
- **History**: from Euler's bridges in 1735 to the open questions of today.
- **Impact**: what would change for encryption, logistics, mathematics and learning if P = NP, and what would not.

Every classification, running time, year and attribution traces to a primary source, listed as a numbered reference next to the text. Available in English, Portuguese and Spanish.

Live at https://guillhermm.github.io/hardness-atlas/.

## Run

A static site with no dependencies and no build step to develop; it only needs Node.

    npm run serve

Serves on http://127.0.0.1:8437/, with each page at its own address (`/growth`, `/check`, `/history`, `/impact`) as on the live site.

## Deploy

Every push to `main` runs `.github/workflows/pages.yml`: the tests, then `node tools/build-site.mjs`, which writes the published site to `_site/` (one page per view and `sitemap.xml`), then the GitHub Pages deploy. The repository's Pages source must be set to GitHub Actions.

## Test

    npm test

Runs `node --test` over `test/`. How the code is organized and what each page does is in [docs/architecture.md](docs/architecture.md).

## License

Code is under the MIT License (`LICENSE`). Text and data (`locales/`, `data/`) are under CC BY 4.0
(`LICENSE-CONTENT.md`). The fonts keep the SIL Open Font License (`fonts/licenses/`).
