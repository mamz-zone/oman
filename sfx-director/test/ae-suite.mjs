import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { build } from "esbuild";
import { useHost } from "../scripts/hosts.mjs";
import { createAe } from "./mock-ae.mjs";
import { createCep } from "./mock-cep.mjs";
import { song } from "./ending-song.mjs";
import { TMP } from "./fixture.mjs";
import { decodeWav, encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { climax } from "../src/core/sync.js";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";

/** The same tests for both kinds of panel: the new one, and the older one that talks to a script. */
export async function suite(edition) {
const create = edition === "cep" ? createCep : createAe;
const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(TMP, { recursive: true });
// The edition for After Effects, put together exactly as the package is.
await build({ stdin: { contents: `export * from "./src/pipeline.js"; export * from "./src/clip.js"; export * from "./src/ending.js"; export { closeSounds } from "./src/services/sound-index.js"; export { readTimeline } from "./src/premiere/timeline.js"; export { HOST } from "./src/premiere/about.js";`, resolveDir: root }, plugins: [useHost(edition)], bundle: true, format: "esm", platform: "node", external: ["premierepro", "aftereffects", "uxp"], outfile: `${TMP}${edition}.mjs`, logLevel: "error" });
const { Session, removeEarlier, applyToClip, resetSettings, loadSelectedClip, closeSounds, readTimeline, HOST, loadMusic, currentMusic, makeEnding, applyEnding, removeEnding } = await import(pathToFileURL(`${TMP}${edition}.mjs`).href);

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour) => { let y = 0; const x = Float32Array.from({ length: seconds * RATE }, (_, i) => ((y += colour * (rnd() - y)) / Math.sqrt(colour)) * 0.6 * level(i / RATE)); return new Uint8Array(encodeWav({ sampleRate: RATE, channels: [x, x.slice()] })); };
const library = Object.fromEntries([...[0.1, 0.2, 0.35, 0.5].map((c, i) => [`Whoosh ${i + 1}.wav`, noise(1.6, (t) => Math.exp(-(((t - 0.8) / 0.3) ** 2)), c)]), ...[0.1, 0.4].map((c, i) => [`Riser ${i + 1}.wav`, noise(4, (t) => (t < 3.6 ? (t / 3.6) ** 2 : Math.exp(-(t - 3.6) * 20)), c)])]);

/** Three scenes: a cut at 4 s, a dissolve from 7.4 to 8.6 s. */
const scene = (k, u, v) => [[40, 70, 120 + 60 * Math.sin(u * 9)], [190 - 90 * v, 120, 50 + 60 * u], [20, 110 + 80 * Math.sin((u + v) * 7), 60]][k];
const pixel = (f, u, v) => { const t = f / 25; if (t < 4) return scene(0, u, v); const m = Math.min(1, Math.max(0, (t - 7.4) / 1.2)), a = scene(1, u, v), b = scene(2, u, v); return a.map((x, i) => Math.round(x + (b[i] - x) * m)); };
const film = [{ name: "Scene C.mp4", start: 7.4, end: 12, opacity: [[7.4, 0], [8.6, 100]] }, { name: "Scene B.mp4", start: 4, end: 12 }, { name: "Scene A.mp4", start: 0, end: 4 }, { name: "voice over.wav", audio: true, start: 1, end: 3 }];

function setup(options = {}, settings = {}) {
  const host = create({ pixel, layers: film, ...options }), folder = `${host.home}${host.sep}sounds`;
  globalThis.__sfxHost = host.modules;
  closeSounds();
  host.dirs.add(folder);
  for (const [n, b] of Object.entries(library)) host.files.set(`${folder}${host.sep}${n}`, b);
  globalThis.fetch = async () => { throw new Error("no network"); };
  const session = new Session({ settings: { ...DEFAULT_SETTINGS, source: "folder", libraryFolder: folder, goal: "transitions", scope: "all", ...settings }, keys: {}, report() {}, isCancelled: () => false });
  const go = async () => { const { timeline } = await Session.inspect(); await session.analyse({ timeline, voiceTracks: [], notes: "" }); const plan = await session.plan(); await session.generate(plan); return { plan, placed: await session.place(plan) }; };
  return { host, session, go, ours: () => host.layers().filter((l) => /^sfx_/.test(l.source.name)) };
}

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
  const empty = setup();
  empty.host.app.project.activeItem = null;
  await assert.rejects(readTimeline(), (e) => e.code === "NO_SEQUENCE");
});

test("music gets an ending in a layer of its own, which can be swapped and undone", async () => {
  const music = song({ seconds: 11 }), { host } = setup({ layers: [{ name: "above.png", start: 0, end: 12 }, { name: "song.wav", audio: true, start: 0, end: 11 }] });
  host.files.set(`${host.home}${host.sep}Movies${host.sep}song.wav`, new Uint8Array(encodeWav({ sampleRate: RATE, channels: music })));
  const comp = host.app.project.activeItem, find = (re) => host.layers().find((l) => re.test(l.source.name)), pick = (re) => host.layers().forEach((l) => (l.selected = re.test(l.source.name)));
  pick(/song/);
  comp.time = 6.1;
  let m = await loadMusic();
  assert.ok(Math.abs(m.stop - 5.99) < 0.03 && m.room > 5.9, `${m.stop} ${m.room}`);
  assert.deepEqual({ ...(await applyEnding(m, makeEnding(m, { kind: "echo" }))) }, { kept: true, extras: 0 });
  let end = find(/ending_echo/);
  assert.ok(Math.abs(find(/song/).outPoint - end.startTime) < 1e-6 && end.startTime <= m.stop && end.index === find(/song/).index - 1);
  m = await loadMusic({ again: m });
  assert.equal(m.kind, "echo");
  await applyEnding(m, makeEnding(m, { kind: "reverb" }));
  assert.equal(host.layers().length, 3);
  end = find(/ending_reverb/);
  assert.ok(end.outPoint <= 12.05, "stays inside the composition");
  pick(/ending/);
  await removeEnding(await loadMusic());
  assert.deepEqual(host.layers().map((l) => [l.source.name, l.outPoint]), [["above.png", 12], ["song.wav", 11]]);
});

/** A long song under an ending, and what a person may do around it. */
function ending() {
  const seconds = 40, { host } = setup({ duration: 60, layers: [{ name: "song.wav", audio: true, start: 0, end: seconds }] });
  host.files.set(`${host.home}${host.sep}Movies${host.sep}song.wav`, new Uint8Array(encodeWav({ sampleRate: RATE, channels: song({ seconds }) })));
  // A layer ends where its recording ends, as in the real program.
  for (const l of host.layers()) { l.selected = true; l.source.duration = seconds; }
  const comp = host.app.project.activeItem, find = (re) => host.layers().find((l) => re.test(l.source.name)), user = (work) => { host.app.beginUndoGroup("user"); work(); host.app.endUndoGroup(); };
  const put = async (kind, again) => { const m = await currentMusic(again || (await loadMusic())); await applyEnding(m, makeEnding(m, { kind })); return loadMusic({ again: m, keep: true }); };
  const whole = () => host.layers().map((l) => [l.source.name, +l.inPoint.toFixed(3), +l.outPoint.toFixed(3)]);
  return { host, comp, find, user, put, whole };
}

test("other endings one after another stay where the music was stopped", async () => {
  const { comp, find, put, whole } = ending(), alone = {}, after = {};
  comp.time = 20.1;
  let m;
  for (const kind of ["reverb", "echo", "tape", "riser", "hit"]) { m = await put(kind); alone[kind] = find(/_ending_/).startTime; await removeEnding(m); }
  m = null;
  for (const kind of ["reverb", "echo", "tape", "riser", "hit", "reverb"]) { m = await put(kind, m); after[kind] = find(/_ending_/).startTime; assert.equal(find(/song/).outPoint, after[kind]); }
  assert.deepEqual(after, alone, "the same place as the first time");
  comp.time = 30;
  m = await loadMusic({ again: m });
  await applyEnding(m, makeEnding(m, { kind: "reverb" }));
  assert.ok(find(/_ending_/).startTime > 28 && find(/song/).outPoint === find(/_ending_/).startTime, "the music is longer again when the stop comes later");
  assert.ok(find(/_ending_/).outPoint - find(/_ending_/).inPoint < 9, "the ending holds no long piece of the music");
  await removeEnding(await loadMusic({ again: m }));
  assert.deepEqual(whole(), [["song.wav", 0, 40]]);
});

test("music moved together with its ending, or alone, comes back whole", async () => {
  for (const [name, both, by] of [["together", true, 7], ["together", true, -3], ["alone", false, 5], ["alone", false, -12]]) {
    const { comp, find, user, put, whole } = ending();
    comp.time = 20.1;
    const m = await put("reverb");
    user(() => { find(/song/).startTime += by; if (both) find(/_ending_/).startTime += by; });
    const now = await currentMusic(m);
    assert.ok(now.old, `${name} ${by}: the ending is still known`);
    assert.ok(Math.abs(now.stop - m.stop - by) < 0.03, `the stop moves with the music: ${m.stop} to ${now.stop}`);
    await removeEnding(now);
    assert.deepEqual(whole(), [["song.wav", by, 40 + by]], `${name} ${by}`);
  }
});

test("what is on the timeline counts, not what the panel remembers", async () => {
  const { host, comp, find, user, put, whole } = ending();
  comp.time = 20.1;
  // Opened, then moved, then applied: the ending continues the music where it now is.
  let m = await loadMusic();
  user(() => (find(/song/).startTime += 6));
  comp.time = 3;
  let now = await currentMusic(m);
  assert.ok(Math.abs(now.stop - m.stop - 6) < 0.03, `${m.stop} to ${now.stop}`);
  assert.equal(await currentMusic(now), now, "nothing changed, nothing is read again");
  // Undone by the user: there is no ending to take away, and a new one can be put.
  m = await put("reverb", now);
  user(() => { find(/_ending_/).remove(); find(/song/).outPoint = 46; });
  now = await currentMusic(m);
  assert.equal(now.old, null);
  await removeEnding(now);
  assert.deepEqual(whole(), [["song.wav", 6, 46]]);
  // Layers added above change every number.
  m = await put("echo", now);
  user(() => host.comp.layers.add({ name: "title.png", duration: 5, hasVideo: true, hasAudio: false }));
  await removeEnding(await currentMusic(m));
  assert.deepEqual(whole().slice(1), [["song.wav", 6, 46]]);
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
    const wav = decodeWav(host.files.get(host.pathOf(layer.source.file))), item = plan.sfx.find((x) => Math.abs(layer.startTime + climax(wav.channels, x.category) - x.time) < 0.12), keys = layer.property("ADBE Audio Group").property("ADBE Audio Levels").keys;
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

test("a changed layer keeps its volume; music worked on by hand or with an ending is left alone", async () => {
  const levels = (l) => l.property("ADBE Audio Group").property("ADBE Audio Levels"), edit = (host, work) => { host.app.beginUndoGroup("user"); work(); host.app.endUndoGroup(); };
  const start = async () => {
    const x = setup(), choose = (over) => (x.session.settings = { ...x.session.settings, ...over });
    x.host.files.set(`${x.host.home}${x.host.sep}sounds${x.host.sep}Song music.wav`, new Uint8Array(encodeWav({ sampleRate: RATE, channels: song({ seconds: 14, beat: 0.7 }) })));
    choose({ goal: "music", syncMusic: false });
    await x.go();
    choose({ goal: "transitions", syncMusic: true });
    return { ...x, music: () => x.host.layers().find((l) => /^music_/.test(l.source.name)) };
  };
  const quiet = await start();
  edit(quiet.host, () => levels(quiet.music()).setValue([-7, -7]));
  assert.ok((await quiet.go()).placed.synced > 0 && /sync/.test(quiet.music().source.name));
  assert.deepEqual([...levels(quiet.music()).value], [-7, -7]);

  const drawn = await start(), name = drawn.music().source.name;
  edit(drawn.host, () => levels(drawn.music()).setValueAtTime(2, [-3, -3]));
  await drawn.go();
  assert.equal(drawn.music().source.name, name);

  const ended = await start(), pick = (re) => ended.host.layers().forEach((l) => (l.selected = re.test(l.source.name))), whole = ended.music().outPoint;
  pick(/^music_/);
  ended.host.comp.time = 7;
  const m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "reverb" }));
  await ended.go();
  pick(/ending_reverb/);
  await removeEnding(await loadMusic());
  assert.ok(Math.abs(ended.music().outPoint - whole) < 1e-6);
});

test("markers of a replaced run go with it; the user's own stay", async () => {
  const { host, go } = setup({}, { addMarkers: true }), marks = host.comp.markerProperty, texts = () => marks.keys.map((k) => k.value.comment);
  host.app.beginUndoGroup("user");
  marks.setValueAtTime(1.5, { comment: "mine" });
  host.app.endUndoGroup();
  await go();
  assert.ok(texts().length >= 3);
  const { plan } = await go(), now = new Set(plan.sfx.map((x) => x.label));
  assert.ok(texts().every((x) => x === "mine" || [...now].some((label) => x.startsWith(label))), texts().join());
  const { timeline } = await Session.inspect();
  await removeEarlier(timeline);
  assert.deepEqual(texts(), ["mine"]);
});

test("one press is one undo step, and files nothing uses any more leave the project", async () => {
  const { host, go, ours } = setup(), steps = async (work) => { const n = host.ae.undo.length; const result = await work(); return [host.ae.undo.slice(n).filter((x) => !/read frames/.test(x)), result]; }, sounds = () => host.items.filter((i) => /^sfx_/.test(i.name)).length;
  const [first] = await steps(go);
  assert.deepEqual(first, ["SFX Director: place sounds"]);
  assert.ok(ours().length && ours().every((l) => l.property("ADBE Audio Group").property("ADBE Audio Levels").numKeys >= 3));
  const [second, { placed }] = await steps(go);
  assert.deepEqual(second, ["SFX Director: place sounds"], "earlier sounds make room in the same step");
  assert.ok(placed.replaced > 0 && placed.faded > 0 && placed.unfaded === 0, JSON.stringify(placed));
  assert.equal(sounds(), ours().length, "the replaced ones are not left behind");

  host.layers().forEach((l) => (l.selected = l === ours()[0] || l.source.name === ours()[0].source.name));
  const clip = await loadSelectedClip(), [third, next] = await steps(() => applyToClip(clip, { ...clip.settings, preset: "hall" }));
  assert.deepEqual(third, ["SFX Director: update sound"]);
  assert.equal(sounds(), ours().length);
  assert.ok(next.end - next.start > clip.end - clip.start + 1, "a chosen effect is heard at once: the hall rings on");
  assert.deepEqual({ ...resetSettings(next) }, { ...clip.settings }, "a reset leads back to how it was placed");
  // A file that is in use elsewhere stays, and so does everything of the user's own.
  const voices = host.layers().filter((l) => /voice/.test(l.source.name)).length;
  const { timeline } = await Session.inspect(), [fourth] = await steps(() => removeEarlier(timeline));
  assert.deepEqual(fourth, ["SFX Director: remove sounds"]);
  assert.deepEqual([sounds(), voices], [0, host.layers().filter((l) => /voice/.test(l.source.name)).length]);
});

test("a sound layer above the video is no reason to read the picture again; a composition without video says so", async () => {
  const { host, session, go } = setup(), user = (work) => { host.app.beginUndoGroup("user"); work(); host.app.endUndoGroup(); };
  await go();
  const read = host.ae.frames.length, voice = host.layers().find((l) => /voice/.test(l.source.name));
  user(() => voice.moveBefore(host.comp.layer(1)));
  await go();
  assert.ok(session.reused && host.ae.frames.length === read);
  user(() => host.layers().filter((l) => l.hasVideo).forEach((l) => (l.enabled = false)));
  await assert.rejects(go(), (e) => e.code === "NO_PICTURE");
});

test("a frame that is locked while it is written is waited for", async () => {
  const { host, go } = setup(), { fs } = host.modules, read = fs.readFile;
  let locked = 0;
  fs.readFile = async (path, ...rest) => {
    if (/s\d+\.png$/.test(path) && locked < 40 && Math.random() < 0.5) { locked++; throw Object.assign(new Error("EBUSY: resource busy or locked, open"), { code: "EBUSY" }); }
    return read(path, ...rest);
  };
  assert.ok((await go()).placed.sounds > 0 && locked > 5, `${locked}`);
});

test("an opened sound is found again after the layers were reordered or moved; a changed one is refused", async () => {
  const { host, go, ours } = setup(), user = (work) => { host.app.beginUndoGroup("user"); work(); host.app.endUndoGroup(); };
  await go();
  const layer = ours()[0], name = layer.source.name;
  host.layers().forEach((l) => (l.selected = l.source.name === name));
  let clip = await loadSelectedClip();
  const others = () => host.layers().filter((l) => !/^sfx_/.test(l.source.name)).map((l) => l.source.name).join(), before = others(), start = layer.startTime;
  user(() => layer.moveBefore(host.comp.layer(1)));
  clip = await applyToClip(clip, { ...clip.settings, gain: clip.settings.gain - 2 });
  assert.equal(others(), before, "nothing else was replaced");
  assert.ok(!host.layers().some((l) => l.source.name === name) && clip.track === 1);
  user(() => (host.comp.layer(1).startTime += 1));
  clip = await applyToClip(clip, { ...clip.settings, gain: clip.settings.gain - 2 });
  assert.ok(Math.abs(host.comp.layer(1).startTime - start - 1) < 0.05, "it stays where the user put it");
  user(() => host.comp.layer(1).remove());
  const left = host.comp.numLayers;
  await assert.rejects(applyToClip(clip, clip.settings), (e) => e.code === "CLIP_CHANGED");
  assert.deepEqual([host.comp.numLayers, others()], [left, before]);
});
}
