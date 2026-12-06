// What GitHub Pages serves: one HTML page per view, each with its own head, plus the sitemap.
// tools/build-site.mjs writes them to _site/ for the deploy; tools/serve.js serves the same pages from memory.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ensureLocale, translate } from "../js/i18n.js";
import { START_VIEW, VIEWS } from "../js/router.js";
import { SITE_URL, canonicalUrl, documentTitle, pageDescription } from "../js/shell.js";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Everything the running app loads. Tests, tools, docs and the README stay out of the published site.
export const PUBLIC = Object.freeze([
  "index.html",
  "css",
  "js",
  "data",
  "locales",
  "fonts",
  "icons",
  "favicon.svg",
  "favicon.ico",
  "site.webmanifest",
  "LICENSE",
  "LICENSE-CONTENT.md",
]);

// The map is index.html; every other view is "<view>.html", which Pages serves at "/hardness-atlas/<view>".
export const fileFor = (view) => (view === START_VIEW ? "index.html" : `${view}.html`);

const escapeAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// JSON.stringify leaves "<" alone, so "</script>" inside a string would end the block.
const jsonForScript = (value) => JSON.stringify(value, null, 1).replace(/</g, "\\u003c");

export const pageMeta = async (view) => {
  await ensureLocale("en");
  const t = (key) => translate("en", key);
  return {
    title: documentTitle(view, t),
    description: pageDescription(view, t),
    url: canonicalUrl(view),
  };
};

export const structuredData = (view, meta) => {
  const site = {
    "@type": "WebSite",
    "@id": `${SITE_URL}#website`,
    url: SITE_URL,
    name: "Hardness Atlas",
    alternateName: "Hardness Atlas · P vs NP",
    inLanguage: ["en", "pt", "es"],
    author: { "@type": "Person", name: "Guilherme Almeida Zeni", url: "https://guilherme.zenus.systems/" },
    license: "https://creativecommons.org/licenses/by/4.0/",
  };
  const page = {
    "@type": "WebPage",
    "@id": meta.url,
    url: meta.url,
    name: meta.title,
    description: meta.description,
    isPartOf: { "@id": site["@id"] },
    about: { "@type": "Thing", name: "P versus NP problem", sameAs: "https://en.wikipedia.org/wiki/P_versus_NP_problem" },
    inLanguage: "en",
  };
  return { "@context": "https://schema.org", "@graph": view === START_VIEW ? [site, page] : [page] };
};

// Each field must appear exactly once in the template, or the build stops: a silently skipped tag would ship
// every view with the map's title.
const FIELDS = [
  [/<title>[^<]*<\/title>/, (m) => `<title>${escapeText(m.title)}</title>`],
  [/<meta name="description" content="[^"]*">/, (m) => `<meta name="description" content="${escapeAttr(m.description)}">`],
  [/<link rel="canonical" href="[^"]*">/, (m) => `<link rel="canonical" href="${escapeAttr(m.url)}">`],
  [/<meta property="og:title" content="[^"]*">/, (m) => `<meta property="og:title" content="${escapeAttr(m.title)}">`],
  [/<meta property="og:description" content="[^"]*">/, (m) => `<meta property="og:description" content="${escapeAttr(m.description)}">`],
  [/<meta property="og:url" content="[^"]*">/, (m) => `<meta property="og:url" content="${escapeAttr(m.url)}">`],
  [/<script type="application\/ld\+json">[\s\S]*?<\/script>/, (m, view) => `<script type="application/ld+json">\n${jsonForScript(structuredData(view, m))}\n</script>`],
];

export const renderPage = (template, view, meta) =>
  FIELDS.reduce((html, [pattern, make]) => {
    const all = html.match(new RegExp(pattern.source, "g")) ?? [];
    if (all.length !== 1) throw new Error(`index.html must have exactly one ${pattern.source}, found ${all.length}`);
    return html.replace(pattern, () => make(meta, view));
  }, template);

export const readTemplate = () => readFileSync(join(ROOT, "index.html"), "utf8");

export const renderView = async (view, template = readTemplate()) => renderPage(template, view, await pageMeta(view));

export const sitemap = (lastmod) => {
  const entries = VIEWS.map((view) => {
    const date = lastmod ? `<lastmod>${lastmod}</lastmod>` : "";
    return `  <url><loc>${escapeText(canonicalUrl(view))}</loc>${date}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
};
