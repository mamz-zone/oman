import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { build } from "esbuild";
import { useHost } from "../scripts/hosts.mjs";
import { createAe } from "./mock-ae.mjs";
import { createHost } from "./mock-host.mjs";
import { buildVideo, framePath, TMP } from "./fixture.mjs";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";
import { encodeWav } from "../src/core/wav.js";

buildVideo();
mkdirSync(TMP, { recursive: true });
const root = fileURLToPath(new URL("..", import.meta.url)), editions = {};
for (const host of ["premiere", "aftereffects"]) {
  await build({ stdin: { contents: `export * from "./src/diagnostics.js"; export { loadSettings, saveSettings } from "./src/services/settings.js"; export { LANGUAGES, words, setLanguage, t } from "./src/ui/i18n.js";`, resolveDir: root }, plugins: [useHost(host)], bundle: true, format: "esm", platform: "node", external: ["premierepro", "aftereffects", "uxp"], outfile: `${TMP}checks-${host}.mjs`, logLevel: "error" });
  editions[host] = await import(pathToFileURL(`${TMP}checks-${host}.mjs`).href);
}
// The film was made at 25 frames a second; Premiere stands at 50, unlike the sequence the checks edit in.
const media = { premiere: (o) => createHost({ frameFile: async (f, ext) => readFileSync(framePath(f >> 1, ext)), voice: { name: "voice.wav", start: 0.5, end: 2 }, fps: 50, ...o }), aftereffects: (o) => createAe({ pixel: (f, u, v) => (f < 100 ? [40, 90 * u, 120] : [200, 120 * v, 60]), layers: [{ name: "B.mp4", start: 4, end: 12 }, { name: "A.mp4", start: 0, end: 4 }, { name: "voice.wav", audio: true, start: 1, end: 3 }], ...o }) };

async function check(host, options = {}, full = true) {
  const edition = editions[host], mock = media[host](options), folder = `${mock.home}${mock.sep}sounds`, settings = { ...DEFAULT_SETTINGS, source: "folder", libraryFolder: folder, planner: "code" };
  globalThis.__sfxHost = mock.modules;
  mock.dirs.add(folder);
  mock.files.set(`${folder}${mock.sep}Whoosh 1.wav`, new Uint8Array(encodeWav({ sampleRate: 48000, channels: [new Float32Array(48000).fill(0.1), new Float32Array(48000).fill(0.1)] })));
  mock.modules.fs.readFile("x").catch(() => {});
  let copied = "";
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (x) => void (copied = x), readText: async () => copied, setContent: async (x) => void (copied = x["text/plain"]), getContent: async () => ({ "text/plain": copied }) } } });
  globalThis.document = { body: { appendChild() {} }, createElement: () => { const on = {}; return { addEventListener: (e, f) => (on[e] = f), setAttribute: () => setTimeout(() => on.canplay && on.canplay(), 1), play() {}, pause() {}, remove() {} }; } };
  await edition.loadSettings();
  await edition.saveSettings(settings);
  const ctx = { settings, keys: { eleven: "", claude: "" }, textMode: "ok", probeSlider: async () => "ok", probeMotion: async () => "ok", auditLayout: () => [], describeInterface: () => "" }, before = mock.items ? mock.items.length : 0;
  const results = await edition.runDiagnostics(ctx, { full, onResult() {} });
  return { mock, results, by: Object.fromEntries(results.map((r) => [r.id, r])), report: edition.buildReport(ctx, results, full), before };
}

for (const host of ["premiere", "aftereffects"]) {
  test(`the full check passes in ${host}, covers every area and leaves nothing behind`, async () => {
    const { mock, results, by, before, report } = await check(host), bad = results.filter((r) => r.status === "fail" || r.status === "skip");
    assert.deepEqual(bad.map((r) => `${r.id}: ${r.detail}`), []);
    assert.ok(results.length >= 45, `${results.length}`);
    const groups = readFileSync(`${root}src/ui/check-tab.js`, "utf8").match(/GROUPS = \[([^\]]+)\]/)[1].match(/\w+/g);
    assert.deepEqual([...new Set(results.map((r) => r.group))].sort(), [...groups].sort());
    for (const r of results) for (const l of ["ar", "en"]) assert.ok(editions[host].LANGUAGES[l][`ck.${r.id}`], `no ${l} name for ${r.id}`);
    assert.equal(by["edit.cleanup"].detail, "");
    if (host === "aftereffects") assert.ok(mock.items.length === before && mock.ae.openGroups === 0, mock.items.map((i) => i.name).join());
    else {
      assert.deepEqual(mock.log.sequences, []);
      assert.deepEqual((await (await mock.project.getRootItem()).getItems()).map((i) => i.name), []);
    }
    assert.ok(![...mock.files.keys()].some((f) => /sfxtest_/.test(f)), "no test file stays on disk");
    assert.match(report, /Host: /);
    console.log(`# ${host}: ${results.length} checks, ${results.reduce((s, r) => s + r.ms, 0)} ms`);
  });
}

test("a failing step is named exactly, and the rest still runs", async () => {
  const { by, results } = await check("premiere", { noFades: true });
  assert.equal(by["edit.fades"].status, "fail");
  assert.match(by["edit.fades"].detail, /keyframes/);
  assert.ok(by["edit.replace"].status === "ok" && results.length >= 45);
  const late = await check("premiere", { lateKeys: true });
  assert.equal(late.by["edit.fades"].status, "ok", "a version that takes keyframes only on a second pass");
});

test("the quick check edits nothing", async () => {
  for (const host of ["premiere", "aftereffects"]) {
    const { mock, results, before } = await check(host, {}, false);
    assert.ok(!results.some((r) => r.group === "edit") && results.every((r) => r.status !== "fail"), results.filter((r) => r.status === "fail").map((r) => r.id + r.detail).join());
    if (host === "aftereffects") assert.equal(mock.items.length, before, mock.items.map((i) => i.name).join());
  }
});

test("After Effects never speaks of Premiere, sequences or tracks", () => {
  const { LANGUAGES, words } = editions.aftereffects, skip = /^(ck\.edit\.(batch|position)|fix\.eleven)/;
  for (const l of ["ar", "en"]) for (const key of Object.keys(LANGUAGES[l])) {
    const text = words(l)[key] ?? LANGUAGES[l][key];
    if (!skip.test(key)) assert.ok(!/بريمير|تسلسل|مسار|Premiere|sequence|\btracks?\b|Source Monitor/i.test(text), `${key}: ${text}`);
  }
  assert.deepEqual(Object.keys(editions.premiere.words("ar")), []);
  assert.deepEqual(Object.keys(LANGUAGES.ar).sort(), Object.keys(LANGUAGES.en).sort());
});

test("every part of the program is reached by a check", () => {
  // src/core/progress.js is driven by "ui.motion", through the panel.
  // Following the imports from the checks must lead to every module except the panel itself.
  const seen = new Set(), plain = (file) => file.replace(/\\/g, "/"), walk = (file) => { if (seen.has(plain(file))) return; seen.add(plain(file)); for (const [, p] of readFileSync(file, "utf8").matchAll(/from "(\.[^"]+)"/g)) walk(resolve(dirname(file), p)); };
  walk(`${root}src/diagnostics.js`);
  walk(`${root}src/aftereffects/checks.js`);
  const missing = ["core", "services", "premiere", "aftereffects"].flatMap((d) => readdirSync(`${root}src/${d}`).map((f) => plain(`${root}src/${d}/${f}`))).filter((f) => !seen.has(f) && !seen.has(f.replace("/aftereffects/", "/premiere/"))).map((f) => f.replace(plain(root), ""));
  assert.deepEqual(missing.filter((f) => !["src/core/plan.js", "src/core/score.js", "src/core/progress.js", "src/services/errors.js"].includes(f)), []);
});
