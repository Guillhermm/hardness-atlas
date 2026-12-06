// Writes the site GitHub Pages publishes into _site/: the app files, one page per view and the sitemap.
// Usage: node tools/build-site.mjs [outDir]   (run by .github/workflows/pages.yml)
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VIEWS } from "../js/router.js";
import { PUBLIC, ROOT, fileFor, readTemplate, renderView, sitemap } from "./site.mjs";

// The date of the last commit, so lastmod moves only when the content does.
const lastCommitDate = () => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs"], { cwd: ROOT, encoding: "utf8" }).trim() || null;
  } catch {
    return null;
  }
};

export const build = async (out = join(ROOT, "_site"), lastmod = lastCommitDate()) => {
  if (`${ROOT}/`.startsWith(`${resolve(out)}/`)) throw new Error(`refusing to replace ${out}: it holds the repository`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const entry of PUBLIC) cpSync(join(ROOT, entry), join(out, entry), { recursive: true });
  const template = readTemplate();
  for (const view of VIEWS) writeFileSync(join(out, fileFor(view)), await renderView(view, template));
  writeFileSync(join(out, "sitemap.xml"), sitemap(lastmod));
  return out;
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(ROOT, "tools/build-site.mjs")) {
  const out = await build(process.argv[2] ? resolve(process.argv[2]) : undefined);
  console.log(`Site written to ${out}`);
}
