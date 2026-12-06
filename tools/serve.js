import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { parseLocation } from "../js/router.js";
import { renderView, sitemap } from "./site.mjs";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const PORT = 8437;
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
export const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

// Returns the absolute file to serve, or null. Dot segments (.git, .claude) are never served.
export const resolvePath = (url, root = ROOT) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  const segments = pathname.split(/[/\\]/).filter(Boolean);
  if (segments.some((s) => s.startsWith("."))) return null;
  const rel = normalize(segments.join(sep));
  const file = join(root, pathname.endsWith("/") || rel === "." ? join(rel, "index.html") : rel);
  return file.startsWith(root) ? file : null;
};

// The pages GitHub Pages serves from the build rather than from a file in the repository: each view at its own
// path ("/growth", or "/growth.html" as Pages also answers) and the sitemap. Returns null for anything else.
export const generatedPage = (url) => {
  let pathname;
  try {
    pathname = new URL(url, "http://localhost").pathname;
  } catch {
    return null;
  }
  if (pathname === "/sitemap.xml") return { type: TYPES[".xml"], body: async () => sitemap() };
  const route = parseLocation({ pathname }, "/");
  const own = [route.path, `${route.path}.html`, ...(route.path === "/" ? ["/index.html"] : [])];
  if (!route.known || !own.includes(pathname)) return null;
  return { type: TYPES[".html"], body: () => renderView(route.view) };
};

export const isAllowedHost = (host) => HOSTS.has(String(host ?? "").toLowerCase());

const start = () => {
  createServer(async (req, res) => {
    if (!isAllowedHost(req.headers.host)) {
      res.writeHead(421).end();
      return;
    }
    const page = generatedPage(req.url);
    if (page) {
      res.writeHead(200, { "Content-Type": page.type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      res.end(await page.body());
      return;
    }
    const file = resolvePath(req.url);
    if (!file) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, {
        "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "Cache-Control": "no-store" }).end("Not found");
    }
  }).listen(PORT, "127.0.0.1", () => console.log(`http://127.0.0.1:${PORT}/`));
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) start();
