/** Draws the icons: a frame-line with a sound burst landing on it. */
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = fileURLToPath(new URL("../public/icons/", import.meta.url));
mkdirSync(out, { recursive: true });
const bars = [0.24, 0.42, 0.98, 0.7, 0.46, 0.3, 0.18];
const svg = (size, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${bg ? '<rect width="100" height="100" rx="20" fill="#1f1f1f"/>' : ""}${bars.map((h, i) => { const H = h * (bg ? 62 : 86); return `<rect x="${(bg ? 18 : 4) + i * (bg ? 9.6 : 13.6)}" y="${50 - H / 2}" width="${bg ? 6 : 8.6}" height="${H}" rx="3" fill="${i === 2 ? "#f0783c" : "#dcd7ce"}"/>`; }).join("")}</svg>`;
const browser = await chromium.launch();
for (const [name, size, bg] of [["panel", 23, false], ["panel@2x", 46, false], ["plugin", 48, true], ["plugin@2x", 96, true]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;line-height:0">${svg(size, bg)}`);
  await page.screenshot({ path: `${out}${name}.png`, omitBackground: true });
}
await browser.close();
