import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { useHost } from "../scripts/hosts.mjs";
import { createAe, encodePng } from "./mock-ae.mjs";
import { TMP } from "./fixture.mjs";
import { decodePng } from "../src/core/png.js";
import { decodeWav, encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { climax } from "../src/core/sync.js";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";

const root = new URL("..", import.meta.url).pathname;
mkdirSync(TMP, { recursive: true });
// The edition for After Effects, put together exactly as the package is.
await build({ stdin: { contents: `export * from "./src/pipeline.js"; export * from "./src/clip.js"; export { closeSounds } from "./src/services/sound-index.js"; export { readTimeline } from "./src/premiere/timeline.js"; export { HOST } from "./src/premiere/about.js";`, resolveDir: root }, plugins: [useHost("aftereffects")], bundle: true, format: "esm", platform: "node", external: ["premierepro", "aftereffects", "uxp"], outfile: `${TMP}ae.mjs`, logLevel: "error" });
const { Session, removeEarlier, applyToClip, loadSelectedClip, closeSounds, readTimeline, HOST } = await import(`${TMP}ae.mjs`);

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour) => { let y = 0; const x = Float32Array.from({ length: seconds * RATE }, (_, i) => ((y += colour * (rnd() - y)) / Math.sqrt(colour)) * 0.6 * level(i / RATE)); return new Uint8Array(encodeWav({ sampleRate: RATE, channels: [x, x.slice()] })); };
const library = Object.fromEntries([...[0.1, 0.2, 0.35, 0.5].map((c, i) => [`Whoosh ${i + 1}.wav`, noise(1.6, (t) => Math.exp(-(((t - 0.8) / 0.3) ** 2)), c)]), ...[0.1, 0.4].map((c, i) => [`Riser ${i + 1}.wav`, noise(4, (t) => (t < 3.6 ? (t / 3.6) ** 2 : Math.exp(-(t - 3.6) * 20)), c)])]);

/** Three scenes: a cut at 4 s, a dissolve from 7.4 to 8.6 s. */
const scene = (k, u, v) => [[40, 70, 120 + 60 * Math.sin(u * 9)], [190 - 90 * v, 120, 50 + 60 * u], [20, 110 + 80 * Math.sin((u + v) * 7), 60]][k];
const pixel = (f, u, v) => { const t = f / 25; if (t < 4) return scene(0, u, v); const m = Math.min(1, Math.max(0, (t - 7.4) / 1.2)), a = scene(1, u, v), b = scene(2, u, v); return a.map((x, i) => Math.round(x + (b[i] - x) * m)); };
const film = [{ name: "Scene C.mp4", start: 7.4, end: 12, opacity: [[7.4, 0], [8.6, 100]] }, { name: "Scene B.mp4", start: 4, end: 12 }, { name: "Scene A.mp4", start: 0, end: 4 }, { name: "voice over.wav", audio: true, start: 1, end: 3 }];

function setup(options = {}, settings = {}) {
  const host = createAe({ pixel, layers: film, ...options }), folder = `${host.home}${host.sep}sounds`;
  globalThis.__sfxHost = host.modules;
  closeSounds();
  host.dirs.add(folder);
  for (const [n, b] of Object.entries(library)) host.files.set(`${folder}${host.sep}${n}`, b);
  globalThis.fetch = async () => { throw new Error("no network"); };
  const session = new Session({ settings: { ...DEFAULT_SETTINGS, source: "folder", libraryFolder: folder, goal: "transitions", scope: "all", ...settings }, keys: {}, report() {}, isCancelled: () => false });
  const go = async () => { const { timeline } = await Session.inspect(); await session.analyse({ timeline, voiceTracks: [], notes: "" }); const plan = await session.plan(); await session.generate(plan); return { plan, placed: await session.place(plan) }; };
  return { host, session, go, ours: () => host.layers().filter((l) => /^sfx_/.test(l.source.name)) };
}

test("reads PNG files of every kind After Effects writes, and knows an unfinished one", () => {
  const rgb = (x, y) => [(x * 9) % 256, (y * 13) % 256, (x * y) % 256];
  for (const colour of [2, 6]) for (const depth of [8, 16]) {
    const file = encodePng({ width: 37, height: 23, rgb }, { colour, depth }), image = decodePng(file);
    assert.deepEqual([image.width, image.height], [37, 23]);
    for (let y = 0; y < 23; y++) for (let x = 0; x < 37; x++) { const o = image.at(x, y); assert.deepEqual([image.bytes[o + 2], image.bytes[o + 1], image.bytes[o]], rgb(x, y)); }
    for (const cut of [0.3, 0.7, 0.98]) assert.throws(() => decodePng(file.subarray(0, file.length * cut)), /Truncated/);
  }
  assert.deepEqual([...decodePng(encodePng({ width: 2, height: 2, rgb: () => [200, 100, 50], alpha: 0 }, { colour: 6 })).bytes.subarray(0, 3)], [0, 0, 0], "transparent is black");
});

test("every Premiere module has a counterpart that offers the same functions", async () => {
  const names = (dir) => readdirSync(`${root}src/${dir}`).sort(), exported = (dir, f) => [...readFileSync(`${root}src/${dir}/${f}`, "utf8").matchAll(/^export (?:async )?(?:function|const|class) (\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(names("aftereffects"), names("premiere"));
  const used = ["pipeline.js", "clip.js", "diagnostics.js", "ui/clip-tab.js", "ui/studio-tab.js", "ui/i18n.js"].map((f) => readFileSync(`${root}src/${f}`, "utf8")).join("\n");
  for (const [, list, file] of used.matchAll(/import \{([^}]+)\} from "[./]+premiere\/([\w-]+\.js)"/g)) for (const name of list.split(",").map((x) => x.trim())) assert.ok(exported("aftereffects", file).includes(name), `${file}: ${name}`);
  assert.equal(HOST.id, "aftereffects");
});

test("a composition is read: edges, opacity fades, sound layers, work area, nested compositions", async () => {
  const { host } = setup({ workArea: [2, 9] }), t = await readTimeline();
  assert.deepEqual([t.fps, t.width, t.duration, t.inPoint, t.outPoint, t.hasRange], [25, 1920, 12, 2, 9, true]);
  assert.deepEqual(t.clips.map((c) => [c.name, c.start]), [["Scene A.mp4", 0], ["Scene B.mp4", 4], ["Scene C.mp4", 7.4]]);
  assert.deepEqual(t.transitions.map((x) => [x.start, x.end]), [[7.4, 8.6]]);
  assert.equal(t.audio.length, 1);
  assert.ok(!host.ae.undo.length, "reading changes nothing");
  setup({ layers: [{ name: "Montage", start: 2, end: 10, offset: 1, comp: (make) => { const c = make("Montage", 1920, 1080, 1, 20, 25), s = { name: "in.mp4", duration: 9, hasVideo: true, hasAudio: false }, a = c.layers.add(s), b = c.layers.add(s); a.startTime = 0; a.outPoint = 5; b.startTime = 5; b.outPoint = 14; return c; } }] });
  const nested = (await readTimeline()).clips.map((c) => [c.start, c.end]);
  assert.ok(nested.some(([a, b]) => a === 2 && b === 6) && nested.some(([a, b]) => a === 6 && b === 10), JSON.stringify(nested));
  setup();
  globalThis.__sfxHost.aftereffects.app.project.activeItem = null;
  await assert.rejects(readTimeline(), (e) => e.code === "NO_SEQUENCE");
});

for (const options of [{}, { ignoresResolution: true, windows: true }]) test(`a whole run${options.windows ? " on Windows, where saved frames ignore the resolution" : ""}: found, chosen, treated, placed and faded`, async () => {
  const { host, session, go, ours } = setup(options), before = host.layers().map((l) => l.name), { plan, placed } = await go();
  const times = [...new Set(plan.sfx.map((x) => Math.round(x.time * 100) / 100))];
  assert.ok(session.map.some((t) => Math.abs(t.time - 4) < 0.05) && session.map.some((t) => Math.abs(t.time - 8) < 0.25), JSON.stringify(session.map.map((t) => t.time)));
  assert.ok(placed.sounds >= 2 && placed.faded === placed.sounds && placed.treated >= 1 && times.length, JSON.stringify(placed));
  assert.deepEqual(host.layers().slice(0, before.length).map((l) => l.name), before, "the user's layers keep their order, on top");
  assert.ok(!host.items.some((i) => i.name === "SFX Director scan"), "nothing temporary is left");
  assert.ok(host.ae.frames.filter((w) => w > 700).length <= 1, "no full-size frame beyond the first test");
  assert.equal(host.ae.openGroups, 0);
  for (const layer of ours()) {
    const wav = decodeWav(host.files.get(layer.source.file)), item = plan.sfx.find((x) => Math.abs(layer.startTime + climax(wav.channels, x.category) - x.time) < 0.12), keys = layer.property("ADBE Audio Group").property("ADBE Audio Levels").keys;
    assert.ok(item, `${layer.name} meets a scene change`);
    assert.ok(Math.abs(layer.startTime * 25 - Math.round(layer.startTime * 25)) < 1e-6, "on a whole frame");
    assert.ok(keys.length >= 4 && keys[0].value[0] === -48 && keys[keys.length - 1].value[0] === -48 && keys.some((k) => k.value[0] === 0), JSON.stringify(keys));
    assert.ok(keys[0].time >= layer.inPoint - 1e-6 && keys[keys.length - 1].time <= layer.outPoint + 0.05);
    assert.match(layer.comment, /^SFX \d/);
  }
});

test("a second run reads nothing again and replaces the first; removing leaves the user's layers", async () => {
  const { host, session, go, ours } = setup();
  await go();
  const frames = host.ae.frames.length, count = ours().length;
  await go();
  assert.ok(session.reused && host.ae.frames.length === frames && ours().length === count);
  const { timeline } = await Session.inspect();
  assert.equal(await removeEarlier(timeline), count);
  assert.equal(host.layers().length, film.length);
});

test("moving a key makes a new scan", async () => {
  const { host, session, go } = setup();
  await go();
  host.app.beginUndoGroup("user");
  host.layers()[0].property("ADBE Transform Group").property("ADBE Position").setValueAtTime(9, [0, 0]);
  host.app.endUndoGroup();
  await go();
  assert.equal(session.reused, false);
});

test("one layer can be opened, changed and put back in its place", async () => {
  const { host, go, ours } = setup();
  await go();
  const layer = ours()[0], at = layer.index, name = layer.name, others = host.layers().map((l) => l.name).filter((n) => n !== name);
  await assert.rejects(loadSelectedClip(), (e) => e.code === "NO_CLIP_SELECTED");
  layer.selected = true;
  const clip = await loadSelectedClip(), next = await applyToClip(clip, { ...clip.settings, gain: clip.settings.gain - 6, fadeOut: 0.8 });

  const now = host.comp.layer(at), keys = now.property("ADBE Audio Group").property("ADBE Audio Levels").keys;
  assert.ok(/^sfx_/.test(now.source.name) && Math.abs(now.startTime - next.start) < 1e-6 && keys.length >= 4);
  assert.deepEqual(host.layers().map((l) => l.name).filter((n) => n !== now.name), others);
});
