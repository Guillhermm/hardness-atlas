import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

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

export const isAllowedHost = (host) => HOSTS.has(String(host ?? "").toLowerCase());

const start = () => {
  createServer(async (req, res) => {
    if (!isAllowedHost(req.headers.host)) {
      res.writeHead(421).end();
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
