/** Draws the pictures of the plugin: the waveform with its playhead, the mark of the brand, and the tick. */
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = fileURLToPath(new URL("../public/", import.meta.url));
for (const folder of ["icons", "brand"]) mkdirSync(`${out}${folder}`, { recursive: true });

const bars = [0.34, 0.66, 1, 0.52, 0.86, 0.6, 0.3];
/** In the list of plugins: played bars white, the rest light blue, on the blue of the brand. In the panel's own icon the host shows through. */
const wave = (on) => `<g>${on ? '<rect width="100" height="100" rx="22" fill="#3F72B5"/>' : ""}${bars.map((v, i) => { const high = v * (on ? 56 : 84), wide = on ? 6 : 8; return `<rect x="${(on ? 17 : 4) + i * (on ? 10 : 14)}" y="${50 - high / 2}" width="${wide}" height="${high}" rx="${wide / 2}" fill="${on ? (i < 4 ? "#FFFFFF" : "#111B2E") : i < 4 ? "#8FB2DC" : "#4C80C4"}"/>`; }).join("")}</g>`;
const mark = '<g transform="translate(10 -4) scale(0.86)"><path d="M64 10a26 26 0 1 1 0 52a26 26 0 0 1 0-52M64 62H42Q20 62 20 84V114" fill="none" stroke="#FFFFFF" stroke-width="15"/><circle cx="64" cy="36" r="8" fill="#8FB2DC"/></g>';
const tick = '<path d="M18 54L41 77L84 27" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>';

const browser = await chromium.launch();
for (const [name, size, content] of [["icons/panel", 23, wave(false)], ["icons/panel@2x", 46, wave(false)], ["icons/plugin", 48, wave(true)], ["icons/plugin@2x", 96, wave(true)], ["brand/mark", 80, mark], ["brand/tick", 48, tick]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;line-height:0"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${content}</svg>`);
  await page.screenshot({ path: `${out}${name}.png`, omitBackground: true });
}
await browser.close();
