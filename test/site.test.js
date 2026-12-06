import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { VIEWS } from "../js/router.js";
import { SITE_URL, canonicalUrl, isRouteClick } from "../js/shell.js";
import { build } from "../tools/build-site.mjs";
import { PUBLIC, ROOT, fileFor, readTemplate, renderPage, renderView, sitemap } from "../tools/site.mjs";
import { generatedPage } from "../tools/serve.js";

const head = (html) => html.slice(0, html.indexOf("</head>"));
const one = (html, pattern) => {
  const all = [...html.matchAll(new RegExp(pattern.source, "g"))];
  assert.equal(all.length, 1, pattern.source);
  return all[0][1];
};
const ldOf = (html) => JSON.parse(one(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/));

test("index.html is exactly the rendered map page, so the repository copy never drifts from what is published", async () => {
  assert.equal(await renderView("map"), readTemplate());
});

test("every view page has its own title, description, canonical and social tags", async () => {
  const seen = { titles: new Set(), descriptions: new Set() };
  for (const view of VIEWS) {
    const html = await renderView(view);
    const title = one(html, /<title>([^<]+)<\/title>/);
    const description = one(html, /<meta name="description" content="([^"]+)">/);
    const canonical = one(html, /<link rel="canonical" href="([^"]+)">/);
    assert.match(title, view === "map" ? /^P vs NP \| The Hardness Atlas$/ : /^[^|·]+ · P vs NP \| The Hardness Atlas$/, view);
    // Search results cut a snippet near 160 characters. The map keeps the site description, which also feeds the manifest.
    if (view !== "map") assert.ok(description.length >= 100 && description.length <= 160, `${view}: ${description.length} characters`);
    assert.equal(canonical, canonicalUrl(view), view);
    assert.equal(one(html, /<meta property="og:title" content="([^"]+)">/), title, view);
    assert.equal(one(html, /<meta property="og:description" content="([^"]+)">/), description, view);
    assert.equal(one(html, /<meta property="og:url" content="([^"]+)">/), canonical, view);
    // Search Console keeps checking the tag after verification, on the home page and any page it reads.
    assert.equal(one(html, /<meta name="google-site-verification" content="([^"]+)">/), "IMB4bqRBXLrR92ODWWzF0c8qv-83lzgZZW2WHXw-ZCA", view);
    assert.match(one(html, /<meta property="og:image" content="([^"]+)">/), /^https:\/\/guillhermm\.github\.io\/hardness-atlas\/icons\/social-card\.png$/);
    seen.titles.add(title);
    seen.descriptions.add(description);
    // Only the head changes between pages: the body, scripts and CSP are the same app.
    assert.equal(html.slice(html.indexOf("</head>")), readTemplate().slice(readTemplate().indexOf("</head>")), view);
  }
  assert.equal(seen.titles.size, VIEWS.length);
  assert.equal(seen.descriptions.size, VIEWS.length);
});

test("canonical addresses: the map is the bare root, the others have no extension or trailing slash", () => {
  assert.equal(SITE_URL, "https://guillhermm.github.io/hardness-atlas/");
  assert.equal(canonicalUrl("map"), SITE_URL);
  for (const view of VIEWS.filter((v) => v !== "map")) assert.equal(canonicalUrl(view), `${SITE_URL}${view}`);
});

test("the structured data parses, names the site on the home page and links every page to it", async () => {
  const home = ldOf(await renderView("map"));
  assert.equal(home["@context"], "https://schema.org");
  const site = home["@graph"].find((n) => n["@type"] === "WebSite");
  assert.equal(site.url, SITE_URL);
  assert.equal(site.name, "The Hardness Atlas");
  for (const view of VIEWS) {
    const page = ldOf(await renderView(view))["@graph"].find((n) => n["@type"] === "WebPage");
    assert.equal(page.url, canonicalUrl(view), view);
    assert.deepEqual(page.isPartOf, { "@id": site["@id"] }, view);
  }
});

test("text going into the head is escaped, and a tag missing from the template stops the build", () => {
  const meta = { title: 'A <b> & "q"', description: "</script><script>x()</script>", url: "https://x.test/" };
  const html = renderPage(readTemplate(), "growth", meta);
  assert.match(head(html), /<title>A &lt;b&gt; &amp; "q"<\/title>/);
  assert.match(head(html), /content="&lt;\/script&gt;&lt;script&gt;x\(\)&lt;\/script&gt;"/);
  assert.equal([...head(html).matchAll(/<\/script>/g)].length, [...head(readTemplate()).matchAll(/<\/script>/g)].length, "the description cannot close a script");
  assert.match(ldOf(html)["@graph"][0].description, /<\/script>/);
  assert.throws(() => renderPage(readTemplate().replace(/<link rel="canonical"[^>]*>/, ""), "map", meta), /canonical/);
});

test("the sitemap lists every view's canonical address once, with lastmod when known", () => {
  const xml = sitemap("2026-12-06");
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, VIEWS.map(canonicalUrl));
  assert.equal([...xml.matchAll(/<lastmod>2026-12-06<\/lastmod>/g)].length, VIEWS.length);
  assert.doesNotMatch(sitemap(null), /lastmod/);
});

test("the build publishes the app, one page per view and the sitemap, and nothing from tests, tools or docs", async () => {
  const out = mkdtempSync(join(tmpdir(), "atlas-site-"));
  try {
    await build(out, "2026-12-06");
    for (const view of VIEWS) assert.equal(readFileSync(join(out, fileFor(view)), "utf8"), await renderView(view), view);
    assert.deepEqual(readdirSync(out).sort(), [...PUBLIC, ...VIEWS.map(fileFor), "sitemap.xml"].filter((f, i, a) => a.indexOf(f) === i).sort());
    assert.ok(existsSync(join(out, "js/main.js")));
    assert.ok(existsSync(join(out, "icons/social-card.png")));
    for (const hidden of ["test", "tools", "docs", "README.md", "package.json", ".git", ".claude"]) assert.ok(!existsSync(join(out, hidden)), hidden);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("the build refuses to replace the repository itself", async () => {
  await assert.rejects(build(ROOT), /refusing/);
  await assert.rejects(build(join(ROOT, "..")), /refusing/);
});

test("the dev server answers each view's own address and the sitemap, and leaves other paths to the files", async () => {
  assert.equal(await generatedPage("/").body(), await renderView("map"));
  assert.equal(await generatedPage("/index.html").body(), await renderView("map"));
  assert.equal(await generatedPage("/growth").body(), await renderView("growth"));
  assert.equal(await generatedPage("/growth.html").body(), await renderView("growth"));
  assert.match(generatedPage("/sitemap.xml").type, /^application\/xml/);
  for (const url of ["/map", "/growth/", "/nope", "/js/main.js", "/map.html"]) assert.equal(generatedPage(url), null, url);
});

test("a plain click on a view link stays in the app; everything else goes to the browser", () => {
  const base = new URL("../", import.meta.url).pathname;
  const here = { href: `http://h.test${base}growth`, origin: "http://h.test" };
  const link = (href, attrs = {}) => ({
    href: new URL(href, here.href).href,
    target: attrs.target ?? "",
    hasAttribute: (name) => name in attrs,
  });
  const click = (a, extra = {}) => ({ button: 0, defaultPrevented: false, target: { closest: () => a }, ...extra });

  assert.equal(isRouteClick(click(link("check")), here).pathname, `${base}check`);
  assert.equal(isRouteClick(click(link("./")), here).pathname, base);
  for (const [name, event] of [
    ["meta key", click(link("check"), { metaKey: true })],
    ["ctrl key", click(link("check"), { ctrlKey: true })],
    ["middle button", click(link("check"), { button: 1 })],
    ["already handled", click(link("check"), { defaultPrevented: true })],
    ["new tab", click(link("check", { target: "_blank" }))],
    ["download", click(link("check", { download: "" }))],
    ["footnote anchor", click(link("#ref-1"))],
    ["other origin", click(link("https://github.com/Guillhermm/hardness-atlas"))],
    ["not a view", click(link("LICENSE"))],
    ["not a link", click(null)],
  ]) assert.equal(isRouteClick(event, here), null, name);
});
