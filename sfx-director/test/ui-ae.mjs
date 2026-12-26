/** Drives the built panel for After Effects in Chromium against the mock After Effects. */
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { TMP } from "./fixture.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = fileURLToPath(new URL("..", import.meta.url)), shots = process.env.SHOTS || `${TMP}shots/`;
mkdirSync(shots, { recursive: true });
["pink", "brown", "white", "violet", "blue", "pink"].forEach((colour, i) => execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `anoisesrc=d=${1.2 + i * 0.2}:r=48000:a=0.8:c=${colour}:seed=${i + 1}`, "-af", `volume='exp(-pow((t-${0.6 + i * 0.1})/${0.18 + i * 0.05},2))':eval=frame,lowpass=f=${900 + i * 1500}`, "-ac", "2", `${TMP}ae-whoosh${i}.wav`]));
// Uncompressed zlib and Node's Buffer are all the mock needs from Node.
const shim = `
export function deflateSync(raw) { const out = [Buffer.from([0x78, 1])]; for (let i = 0; i < raw.length; i += 65535) { const p = raw.subarray(i, i + 65535), h = Buffer.alloc(5); h[0] = i + 65535 >= raw.length ? 1 : 0; h[1] = p.length & 255; h[2] = p.length >> 8; h[3] = ~p.length & 255; h[4] = (~p.length >> 8) & 255; out.push(h, p); } out.push(Buffer.alloc(4)); return Buffer.concat(out); }
class Buffer extends Uint8Array {
  static alloc(n) { return new Buffer(n); }
  static from(v) { return typeof v === "string" ? Buffer.from([...v].map((c) => c.charCodeAt(0))) : Object.assign(new Buffer(v.length), { }) && (() => { const b = new Buffer(v.length); b.set(v); return b; })(); }
  static concat(list) { const b = new Buffer(list.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of list) { b.set(x, k); k += x.length; } return b; }
  writeUInt32BE(v, at = 0) { new DataView(this.buffer, this.byteOffset).setUint32(at, v); }
  write(s, at) { [...s].forEach((c, i) => (this[at + i] = c.charCodeAt(0))); }
}
globalThis.Buffer = Buffer;`;
const mock = (await build({ stdin: { contents: `export { createAe } from "./test/mock-ae.mjs"; export { song } from "./test/ending-song.mjs"; export { encodeWav } from "./src/core/wav.js";`, resolveDir: root }, bundle: true, write: false, format: "iife", globalName: "mock", plugins: [{ name: "node", setup(b) { b.onResolve({ filter: /^node:zlib$/ }, () => ({ path: "zlib", namespace: "shim" })); b.onLoad({ filter: /.*/, namespace: "shim" }, () => ({ contents: shim })); } }] })).outputFiles[0].text;

function setup() {
  const h = window.mock.createAe({ pixel: (f, u, v) => (f < 100 ? [40 + 60 * u, 90, 120] : f < 200 ? [200, 120 * v, 60] : [30, 160 * u, 40]), layers: [{ name: "song.wav", audio: true, start: 0, end: 11 }, { name: "C.mp4", start: 8, end: 12 }, { name: "B.mp4", start: 4, end: 8 }, { name: "A.mp4", start: 0, end: 4 }] });
  window.__host = h; window.__sfxHost = h.modules;
  window.__calls = 0;
  window.fetch = async () => { window.__calls++; throw new Error("offline"); };
}
const server = createServer((req, res) => {
  const url = req.url.split("?")[0], send = (type, body) => (res.writeHead(200, { "content-type": type }), res.end(body));
  if (url === "/mock.js") return send("text/javascript", mock);
  if (url === "/setup.js") return send("text/javascript", `window.nativeFetch = window.fetch.bind(window); (${setup})();`);
  if (url.startsWith("/whoosh")) return send("audio/wav", readFileSync(`${TMP}ae-whoosh${url.slice(7)}.wav`));
  const file = `${root}dist-ae${url === "/" ? "/index.html" : url}`;
  if (!existsSync(file)) return res.writeHead(404), res.end();
  let body = readFileSync(file);
  if (url === "/") body = body.toString().replace("<script", '<script src="mock.js"></script><script src="setup.js"></script><script');
  send(url.endsWith(".css") ? "text/css" : url.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8", body);
}).listen(0);

const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 400, height: 860 }, permissions: ["clipboard-read", "clipboard-write"] }), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && !/404|ERR_|Not allowed to load/.test(m.text()) && errors.push(m.text()));
page.setDefaultTimeout(9000);
const label = (text) => new RegExp(`^[\\u202A-\\u202C]*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\u202A-\\u202C]*$`), click = (text) => page.getByText(label(text)).first().click(), expect = (ok, message) => { if (!ok) throw new Error(message); };
const shot = async (name) => {
  await page.setViewportSize({ width: 400, height: 90 + (await page.evaluate(() => document.querySelector("#scroll").scrollHeight)) });
  await page.screenshot({ path: `${shots}ae-${name}.png` });
  await page.setViewportSize({ width: 400, height: 860 });
};
const words = async (where) => expect(!/بريمير|تسلسل|Premiere|Source Monitor/.test(await page.evaluate(() => document.body.innerText)), `${where} speaks of Premiere`);
try {
  await page.goto(`http://localhost:${server.address().port}`);
  await page.getByText("Wedding").waitFor();
  await page.evaluate(async () => {
    const h = window.__host;
    h.dirs.add("/Users/me/Sounds");
    for (let i = 0; i < 6; i++) h.files.set(`/Users/me/Sounds/whoosh ${i}.wav`, new Uint8Array(await (await window.nativeFetch(`/whoosh${i}`)).arrayBuffer()));
    h.modules.uxp.storage.localFileSystem.getFolder = async () => ({ nativePath: "/Users/me/Sounds" });
  });
  await click("مجلد من جهازي");
  await page.locator(".btn", { hasText: "اختيار" }).click();
  await page.getByText("6 ملف صوتي").waitFor();
  await click("انتقالات فقط (Riser + Whoosh)");
  await words("setup"); await shot("1-setup");
  await click("ابحث في مجلدي واختر الأصوات");
  await page.locator(".btn.primary", { hasText: "ضعها على التايملاين" }).waitFor({ timeout: 40000 });
  await words("review"); await shot("2-review");
  await click("ضعها على التايملاين");
  await page.getByText(label("انتهى")).waitFor({ timeout: 40000 });
  await words("done"); await shot("3-done");
  const layers = await page.evaluate(() => window.__host.layers().map((l) => [l.name, +l.startTime.toFixed(2), l.hasAudio ? l.property("ADBE Audio Group").property("ADBE Audio Levels").numKeys : 0]));
  console.log(JSON.stringify(layers));
  expect(layers.filter(([n, , keys]) => /^sfx_/.test(n) && keys >= 2).length >= 2, "sounds are layers with fades");
  expect((await page.evaluate(() => window.__calls)) === 0, "no request leaves the computer");
  await page.evaluate(() => {
    const h = window.__host;
    h.files.set("/Users/me/Movies/song.wav", new Uint8Array(window.mock.encodeWav({ sampleRate: 48000, channels: window.mock.song({ seconds: 11 }) })));
    h.layers().forEach((l) => (l.selected = l.source.name === "song.wav"));
    h.app.project.activeItem.time = 6.1;
  });
  await page.locator(".tab").nth(2).click();
  await words("ending empty");
  await click("افتح الموسيقى المحددة");
  await page.locator(".ending", { hasText: "Reverb" }).click();
  await page.waitForTimeout(500);
  await words("ending"); await shot("6-ending");
  await click("ضع النهاية على التايملاين");
  await page.getByText("انتهت الموسيقى بـ").waitFor();
  const tail = () => page.evaluate(() => window.__host.layers().filter((l) => /song|ending/.test(l.source.name)).map((l) => [l.source.name.replace(/_.*_/, "_"), +l.inPoint.toFixed(2), +l.outPoint.toFixed(2)]));
  console.log(JSON.stringify(await tail()));
  expect((await tail()).length === 2, "the ending is a layer of its own");
  await click("أعد الموسيقى كما كانت");
  await page.getByText("رجعت الموسيقى كما كانت").waitFor();
  expect(JSON.stringify(await tail()) === '[["song.wav",0,11]]', "the music is whole again");
  await page.locator(".tab").nth(3).click();
  await words("check");
  await click("فحص كامل");
  await page.getByText("أرسل التقرير إلى Claude").waitFor({ timeout: 50000 });
  await words("check results"); await shot("4-check");
  const rows = await page.evaluate(() => ({ ok: document.querySelectorAll(".lamp.ok").length, warn: document.querySelectorAll(".lamp.warn").length, fail: document.querySelectorAll(".lamp.fail").length }));
  console.log(JSON.stringify(rows));
  if (rows.fail) console.log(await page.locator(".check-row", { has: page.locator(".lamp.fail") }).allInnerTexts());
  expect(rows.ok > 45, "every check is shown");
  // Chromium cannot open a file: address from a page, so only listening may fail here.
  expect(rows.fail <= 1, "the full check must pass");
  await page.locator(".tab").nth(4).click(); await words("settings"); await shot("5-settings");
  expect(!errors.length, `page errors: ${errors.join(" | ")}`);
  console.log("UI AE OK");
} catch (error) {
  await shot("failure");
  console.error(error.message, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
