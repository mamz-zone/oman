/**
 * The package for After Effects 22 to 27 in a real browser with Node beside it,
 * as the panel has there: real files, real sound, the real script. Only After
 * Effects itself is a stand-in. ELECTRON is the path of an Electron: version 12
 * is nearest to After Effects 2022-2024, version 18 to 2025 and later.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url)), electron = process.env.ELECTRON, shots = process.env.SHOTS || `${root}test/.tmp/shots/`;
if (!electron) {
  console.log("Skipped: set ELECTRON to the path of an Electron");
  process.exit(0);
}
// Arabic letters, a space and a percent sign: all of them occur in real folders.
const work = mkdtempSync(join(tmpdir(), "sfx-cep-")), home = join(work, "بيت 100% home"), sounds = join(home, "أصواتي"), panel = join(work, "extensions", "com.mamzzone.sfxdirector.classic");
mkdirSync(sounds, { recursive: true });
// Two runs at once must not share the folder of saved frames.
const temporary = join(work, "tmp");
mkdirSync(temporary);
mkdirSync(shots, { recursive: true });
cpSync(process.env.PANEL || `${root}dist-cep`, panel, { recursive: true });
["pink", "brown", "white", "violet", "blue", "pink"].forEach((colour, i) => execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `anoisesrc=d=${1.2 + i * 0.2}:r=48000:a=0.8:c=${colour}:seed=${i + 1}`, "-af", `volume='exp(-pow((t-${0.6 + i * 0.1})/${0.18 + i * 0.05},2))':eval=frame,lowpass=f=${900 + i * 1500}`, "-ac", "2", join(sounds, i < 4 ? `انتقال ${i}.wav` : `whoosh ${i}.mp3`)]));

const app = join(work, "app");
mkdirSync(app);
await build({ stdin: { contents: `export { createCep } from "./test/mock-cep.mjs"; export { song } from "./test/ending-song.mjs"; export { encodeWav } from "./src/core/wav.js";`, resolveDir: root }, bundle: true, platform: "node", format: "cjs", outfile: join(app, "mock.js"), define: { "import.meta.url": "globalThis.__root" }, target: "node14", logLevel: "error" });
writeFileSync(join(app, "package.json"), JSON.stringify({ name: "stand-in", main: "main.js" }));
writeFileSync(join(app, "preload.js"), `
  const fs = require("fs"), path = require("path");
  if (location.protocol === "file:" && /index.html$/.test(location.pathname) && !/hearing/.test(location.pathname)) {
    globalThis.__root = ${JSON.stringify(pathToFileURL(`${root}test/x.mjs`).href)};
    // The script is taken from the package, not from the source.
    const read = fs.readFileSync;
    fs.readFileSync = (p, ...rest) => (/cep\\/host\\.jsx$/.test(String(p)) ? read(${JSON.stringify(join(panel, "host.jsx"))}, ...rest) : read(p, ...rest));
    const disk = { get: (p) => new Uint8Array(read(p)), set: (p, b) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); }, has: (p) => fs.existsSync(p), keys: () => [][Symbol.iterator]() };
    const pixel = (f, u, v) => (f < 100 ? [40 + 60 * u, 90, 120] : f < 200 ? [200, 120 * v, 60] : [30, 160 * u, 40]);
    window.__mock = require(${JSON.stringify(join(app, "mock.js"))}); window.__host = window.__mock.createCep({ disk, home: ${JSON.stringify(home)}, pixel, layers: [{ name: "song.wav", audio: true, start: 0, end: 11 }, { name: "C.mp4", start: 8, end: 12 }, { name: "B.mp4", start: 4, end: 8 }, { name: "A.mp4", start: 0, end: 4 }] });
    delete globalThis.__sfxScript;
    const bridge = window.__adobe_cep__;
    bridge.getHostEnvironment = () => JSON.stringify({ appName: "AEFT", appVersion: "27.0" });
    window.cep = { fs: { showOpenDialogEx: () => ({ err: 0, data: [${JSON.stringify(sounds)}] }) } };
    document.addEventListener("DOMContentLoaded", () => document.addEventListener("visibilitychange", (e) => e.stopImmediatePropagation(), true));
  }
`);
/** Runs in the page, like a person: finds words, presses, waits. */
async function person() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clean = (s) => s.replace(/[\u202A-\u202C]/g, "").trim();
  const until = async (what, look, ms = 45000) => { const from = Date.now(); for (;;) { const got = look(); if (got) return got; if (Date.now() - from > ms) throw new Error(`Waited for: ${what}. The panel says: ${document.body.innerText.slice(0, 500)}`); await wait(60); } };
  const find = (text) => [...document.querySelectorAll("div, a")].filter((e) => clean(e.innerText || "") === text).pop(), says = (text) => document.body.innerText.includes(text);
  const press = async (text) => { const e = await until(text, () => find(text)); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(), at = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, pointerId: 1 }; for (const [C, n] of [[PointerEvent, "pointerdown"], [MouseEvent, "mousedown"], [PointerEvent, "pointerup"], [MouseEvent, "mouseup"], [MouseEvent, "click"]]) e.dispatchEvent(new C(n, at)); await wait(80); };
  const words = (where) => { if (/بريمير|تسلسل|Premiere|Source Monitor/.test(document.body.innerText)) throw new Error(`${where} speaks of Premiere`); };
  await until("the composition", () => says("Wedding"));
  await press("مجلد من جهازي");
  await press("اختيار");
  await until("the folder", () => says("6 ملف صوتي"));
  await press("انتقالات فقط (Riser + Whoosh)");
  words("setup"); await snap("1-setup");
  await press("ابحث في مجلدي واختر الأصوات");
  await until("the review", () => find("ضعها على التايملاين"));
  await press("استماع");
  await wait(300);
  words("review"); await snap("2-review");
  await press("ضعها على التايملاين");
  await until("the end", () => find("انتهى"));
  words("done"); await snap("3-done");
  const placed = window.__host.layers().length;
  await press("أعد تحليل التايملاين");
  await until("the new reading", () => says("اكتمل تحليل التايملاين من جديد"));
  await press("امسح التحليل");
  await until("the cleared reading", () => says("لم يُحلل بعد"));
  words("cleared"); await snap("7-cleared");
  if (window.__host.layers().length !== placed) throw new Error("reading the picture changed the layers");
  const layers = window.__host.layers().map((l) => [l.name, +l.startTime.toFixed(2), l.hasAudio ? l.property("ADBE Audio Group").property("ADBE Audio Levels").numKeys : 0]);
  window.__host.files.set(`${window.__host.home}${window.__host.sep}Movies${window.__host.sep}song.wav`, new Uint8Array(window.__mock.encodeWav({ sampleRate: 48000, channels: window.__mock.song({ seconds: 11 }) })));
  window.__host.layers().forEach((l) => (l.selected = l.source.name === "song.wav"));
  window.__host.app.project.activeItem.time = 6.1;
  await press("نهاية الموسيقى");
  await press("افتح الموسيقى المحددة");
  await press("Reverb");
  await until("the ending", () => document.querySelector(".wave"));
  words("ending"); await snap("6-ending");
  await wait(300);
  await press("ضع النهاية على التايملاين");
  await until("the ending on the timeline", () => says("انتهت الموسيقى بـ"));
  const tail = () => JSON.stringify(window.__host.layers().filter((l) => /song|ending/.test(l.source.name)).map((l) => [l.source.name.replace(/_.*_/, "_"), +l.inPoint.toFixed(2), +l.outPoint.toFixed(2)])), ended = tail();
  await press("أعد الموسيقى كما كانت");
  await until("the music again", () => says("رجعت الموسيقى كما كانت"));
  if (tail() !== '[["song.wav",0,11]]' || !/ending_reverb/.test(ended)) throw new Error(`Ending: ${ended}, then ${tail()}`);
  await press("الفحص");
  await press("فحص كامل");
  await until("the report", () => says("أرسل التقرير إلى Claude"), 80000);
  words("check"); await snap("4-check");
  const rows = [...document.querySelectorAll(".check-row")].map((r) => [["ok", "warn", "fail", "skip"].find((k) => r.querySelector(`.lamp.${k}`)), clean(r.innerText).replace(/\s+/g, " ")]);
  await press("الإعدادات"); words("settings"); await snap("5-settings");
  return { layers, ok: rows.filter((r) => r[0] === "ok").length, other: rows.filter((r) => r[0] !== "ok"), hearing: rows.filter((r) => /CLAP/.test(r[1])).map((r) => r[1]), about: rows[0][1] };
}
writeFileSync(join(app, "main.js"), `
  const { app, BrowserWindow, ipcMain } = require("electron"), fs = require("fs");
  ${JSON.stringify([...readFileSync(join(panel, "CSXS/manifest.xml"), "utf8").matchAll(/<Parameter>--([^=<]+)(?:=([^<]*))?</g)].map((m) => m.slice(1)))}.forEach(([name, value]) => app.commandLine.appendSwitch(name, value || ""));
  app.whenReady().then(async () => {
    const w = new BrowserWindow({ width: 420, height: 900, useContentSize: true, show: true, webPreferences: { nodeIntegration: true, nodeIntegrationInSubFrames: Boolean(process.env.NODE_EVERYWHERE), contextIsolation: false, sandbox: false, backgroundThrottling: false, preload: ${JSON.stringify(join(app, "preload.js"))} } }), errors = [];
    w.webContents.on("console-message", (e, level, text) => { if (level >= 3 && !/Electron Security/.test(text)) errors.push(text); });
    ipcMain.handle("snap", async (e, name) => {
      const tall = await w.webContents.executeJavaScript('90 + document.querySelector("#scroll").scrollHeight');
      w.setContentSize(420, Math.min(4000, tall)); await new Promise((r) => setTimeout(r, 250));
      fs.writeFileSync(${JSON.stringify(shots)} + "cep-" + name + ".png", (await w.webContents.capturePage()).toPNG());
      w.setContentSize(420, 900);
    });
    let out;
    try {
      await w.loadFile(${JSON.stringify(join(panel, "index.html"))});
      out = await w.webContents.executeJavaScript('const snap = (n) => require("electron").ipcRenderer.invoke("snap", n); (' + ${JSON.stringify(person.toString())} + ')().catch((e) => ({ error: e.stack }))');
    } catch (e) { out = { error: e.stack }; }
    console.log("RESULT" + JSON.stringify({ ...out, errors, versions: process.versions.chrome + " / " + process.versions.node }));
    app.exit(0);
  });
`);
const { stdout, stderr } = spawnSync(...(process.platform === "win32" ? [electron, [app]] : ["xvfb-run", ["-a", electron, "--no-sandbox", app]]), { env: { ...process.env, TMPDIR: temporary, TEMP: temporary, TMP: temporary, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, ".config") }, encoding: "utf8", timeout: 170000 }), line = stdout.split("\n").find((l) => l.startsWith("RESULT"));
const result = line ? JSON.parse(line.slice(6)) : { error: `No answer\n${stdout.slice(-1500)}\n${stderr.slice(-1500)}` };
console.log(JSON.stringify(result, null, 1));
const faults = [];
if (result.error) faults.push("stopped");
else {
  if (result.layers.filter(([n, , keys]) => /^sfx_/.test(n) && keys >= 2).length < 2) faults.push("sounds are layers with fades");
  if (result.ok < 50 || result.other.some((r) => r[0] === "fail" || r[0] === "skip")) faults.push("the full check must pass");
  if (result.errors.length) faults.push("page errors");
}
rmSync(work, { recursive: true, force: true });
console.log(faults.length ? `FAILED: ${faults.join(", ")}` : "UI CEP OK");
process.exitCode = faults.length ? 1 : 0;
