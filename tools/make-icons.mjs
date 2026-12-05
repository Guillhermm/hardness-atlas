// Regenerates the favicon and PWA icons from the header dot mark.
// Usage: node tools/make-icons.mjs  (needs Google Chrome on macOS for rasterizing)
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BG = "#050505";
const INK = "#EDEDED";
const WITNESS = "#FF6A3D";
const WITNESS_COL = 2;
const WITNESS_ROW = 1;

// 4x4 grid centered on a `size` canvas: `step` is the dot pitch, `r` the dot radius.
const dots = (size, step, r, ink, witness) => {
  const origin = (size - step * 3) / 2;
  let out = "";
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const hit = col === WITNESS_COL && row === WITNESS_ROW;
      const fill = hit ? witness : ink;
      const op = hit ? "" : ' opacity="0.85"';
      out += `<circle cx="${origin + col * step}" cy="${origin + row * step}" r="${r}" fill="${fill}"${op}/>`;
    }
  }
  return out;
};

const iconSvg = (size, step, r) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${BG}"/>${dots(size, step, r, INK, WITNESS)}</svg>`;

// Maskable: all dots inside the central 80% circle (radius 204.8 of 512). Corner dot reaches 1.5*step*sqrt2 + r.
const MASK = { step: 82, r: 23 };
const ANY = { step: 112, r: 32 };

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<style>
.bg{fill:${BG}}.d{fill:${INK};opacity:.85}.w{fill:${WITNESS}}
@media (prefers-color-scheme: light){.bg{fill:#FAFAF7}.d{fill:#141414}.w{fill:#FF4B1F}}
</style>
<rect class="bg" width="32" height="32" rx="6"/>
${[0, 1, 2, 3]
  .flatMap((row) =>
    [0, 1, 2, 3].map((col) => {
      const hit = col === WITNESS_COL && row === WITNESS_ROW;
      return `<circle class="${hit ? "w" : "d"}" cx="${+(6 + col * 6.67).toFixed(2)}" cy="${+(6 + row * 6.67).toFixed(2)}" r="2.6"/>`;
    }),
  )
  .join("\n")}
</svg>
`;

const tmp = mkdtempSync(join(tmpdir(), "atlas-icons-"));
const raster = (svg, px, out) => {
  const html = join(tmp, "page.html");
  writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${BG}}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${px},${px}`, `--screenshot=${out}`, `file://${html}`], { stdio: "ignore" });
};

const png = (name, svg, px) => raster(svg, px, join(ROOT, name));

mkdirSync(join(ROOT, "icons"), { recursive: true });
writeFileSync(join(ROOT, "favicon.svg"), faviconSvg);
for (const px of [192, 512]) {
  const scale = px / 512;
  const svgAny = iconSvg(px, ANY.step * scale, ANY.r * scale);
  const svgMask = iconSvg(px, MASK.step * scale, MASK.r * scale);
  png(`icons/icon-${px}.png`, svgAny, px);
  png(`icons/maskable-${px}.png`, svgMask, px);
}
png("icons/apple-touch-icon.png", iconSvg(180, ANY.step * (180 / 512), ANY.r * (180 / 512)), 180);

// favicon.ico: one 32x32 PNG entry (PNG-in-ICO, supported by every current browser).
const p32 = join(tmp, "32.png");
raster(faviconSvg, 32, p32);
const data = readFileSync(p32);
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head[6] = 32;
head[7] = 32;
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(data.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync(join(ROOT, "favicon.ico"), Buffer.concat([head, data]));
rmSync(tmp, { recursive: true, force: true });
console.log("icons written");
