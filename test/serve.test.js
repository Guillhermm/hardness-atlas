import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { resolvePath, isAllowedHost, PORT, TYPES } from "../tools/serve.js";

const ROOT = "/srv/atlas/";

test("serves index.html for the root and for directories", () => {
  assert.equal(resolvePath("/", ROOT), join(ROOT, "index.html"));
  assert.equal(resolvePath("/fonts/", ROOT), join(ROOT, "fonts", "index.html"));
});

test("serves ordinary files under the root", () => {
  assert.equal(resolvePath("/js/main.js", ROOT), join(ROOT, "js", "main.js"));
});

test("refuses dot segments, encoded traversal and null bytes", () => {
  for (const url of ["/.git/config", "/.claude/CLAUDE.md", "/js/../.git/HEAD", "/x%00.js", "/%E0%A4%A"]) {
    assert.equal(resolvePath(url, ROOT), null, url);
  }
});

test("never resolves outside the root", () => {
  for (const url of ["/%2e%2e/etc/passwd", "/../../etc/passwd", "/js/%2e%2e/%2e%2e/x"]) {
    const file = resolvePath(url, ROOT);
    assert.ok(file === null || file.startsWith(ROOT), url);
  }
});

test("accepts only loopback hosts on the fixed port", () => {
  assert.equal(PORT, 8437);
  assert.ok(isAllowedHost("127.0.0.1:8437"));
  assert.ok(isAllowedHost("localhost:8437"));
  assert.ok(!isAllowedHost("evil.example:8437"));
  assert.ok(!isAllowedHost("127.0.0.1:9999"));
  assert.ok(!isAllowedHost(undefined));
});

test("serves the PWA files with their own MIME types", () => {
  assert.equal(TYPES[".webmanifest"], "application/manifest+json");
  assert.equal(TYPES[".png"], "image/png");
  assert.equal(TYPES[".ico"], "image/x-icon");
  assert.equal(TYPES[".svg"], "image/svg+xml");
});
