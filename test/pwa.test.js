import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { extname } from "node:path";

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const manifest = JSON.parse(readFileSync(root("site.webmanifest"), "utf8"));
const html = readFileSync(root("index.html"), "utf8");

const pngSize = (file) => {
  const b = readFileSync(file);
  assert.equal(b.subarray(1, 4).toString(), "PNG", file);
  assert.equal(b.subarray(12, 16).toString(), "IHDR", file);
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
};

test("manifest has a unique id and scopes to this app", () => {
  assert.equal(manifest.id, "/hardness-atlas/");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.lang, "en");
  assert.equal(manifest.name, "Hardness Atlas · P vs NP");
  assert.equal(manifest.short_name, "Hardness Atlas");
  assert.equal(manifest.theme_color, "#050505");
  assert.equal(manifest.background_color, "#050505");
});

test("manifest description matches the page meta description", () => {
  const meta = html.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.equal(manifest.description, meta);
});

test("every manifest icon exists, is same-origin and has the declared size", () => {
  for (const icon of manifest.icons) {
    assert.ok(!/^[a-z]+:|^\//.test(icon.src), `${icon.src} must be relative`);
    const file = root(icon.src);
    assert.ok(existsSync(file), icon.src);
    if (extname(icon.src) === ".png") assert.equal(pngSize(file), icon.sizes, icon.src);
    else assert.equal(icon.sizes, "any", "SVG icons need sizes");
  }
});

test("manifest carries any and maskable icons at 192 and 512", () => {
  for (const purpose of ["any", "maskable"]) {
    for (const sizes of ["192x192", "512x512"]) {
      assert.ok(manifest.icons.some((i) => i.purpose === purpose && i.sizes === sizes && i.type === "image/png"), `${purpose} ${sizes}`);
    }
  }
});

test("index.html links the manifest and icons and the CSP allows them", () => {
  assert.match(html, /<link rel="manifest" href="site\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="favicon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="icon" href="favicon\.ico" sizes="32x32">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.doesNotMatch(html, /href="data:,"/);
  assert.match(html, /manifest-src 'self'/);
  assert.equal(pngSize(root("icons/apple-touch-icon.png")), "180x180");
});

test("favicon.ico holds one 32x32 PNG entry", () => {
  const b = readFileSync(root("favicon.ico"));
  assert.equal(b.readUInt16LE(2), 1);
  assert.equal(b.readUInt16LE(4), 1);
  assert.equal(b[6], 32);
  const offset = b.readUInt32LE(18);
  assert.equal(b.subarray(offset + 1, offset + 4).toString(), "PNG");
  assert.equal(b.readUInt32LE(14), b.length - offset);
});

test("favicon.svg adapts to the color scheme and has an intrinsic size for the manifest", () => {
  const svg = readFileSync(root("favicon.svg"), "utf8");
  assert.match(svg, /prefers-color-scheme: light/);
  assert.match(svg, /^<svg [^>]*width="32" height="32"/);
});

test("the CSP allows no data: images now that the favicon is a file", () => {
  assert.doesNotMatch(html.match(/img-src [^;]*/)[0], /data:/);
});
