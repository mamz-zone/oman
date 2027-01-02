import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildVideo, framePath } from "./fixture.mjs";
import { createHost } from "./mock-host.mjs";
import { song } from "./ending-song.mjs";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "../src/services/settings.js";
import { Session, estimateCredits, removeEarlier } from "../src/pipeline.js";
import { applyToClip, loadSelectedClip } from "../src/clip.js";
import { applyEnding, loadMusic, makeEnding, removeEnding } from "../src/ending.js";
import { openLibrary } from "../src/services/registry.js";
import { hash } from "../src/services/bytes.js";
import { closeSounds, hearAll, heardCount, markUnusable, openSounds } from "../src/services/sound-index.js";
import { encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { readTimeline, speechRanges } from "../src/premiere/timeline.js";

/** Nothing the user has may be lost: not by a failure, not by a later run. */
buildVideo();
let seed = 33;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour = 0.3) => { let y = 0; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => ((y += colour * (rnd() - y)) / Math.sqrt(colour)) * 0.6 * level(i / RATE)); return [x, x.slice()]; };
const bytes = (channels) => new Uint8Array(encodeWav({ sampleRate: RATE, channels }));
const whoosh = (c, colour) => bytes(noise(c * 2, (t) => Math.exp(-(((t - c) / 0.3) ** 2)), colour));
const riser = (d, colour) => bytes(noise(d + 0.4, (t) => (t < d ? (t / d) ** 2 : Math.exp(-(t - d) * 20)), colour));
const SOUNDS = { ...Object.fromEntries([0.03, 0.08, 0.2, 0.4, 0.8].map((c, i) => [`Whoosh ${i + 1}.wav`, whoosh(0.5 + i * 0.1, c)])), ...Object.fromEntries([0.05, 0.3].map((c, i) => [`Riser ${i + 1}.wav`, riser(2.5 + i, c)])) };

function setup({ music = false, settings = {}, files = {}, ...options } = {}) {
  const host = createHost({ frameFile: async (f, ext) => readFileSync(framePath(f, ext)), ...options }), root = `${host.home}/sounds`;
  globalThis.__sfxHost = host.modules;
  globalThis.fetch = async () => { throw new Error("no network"); };
  closeSounds();
  host.dirs.add(root);
  for (const [name, data] of Object.entries({ ...SOUNDS, ...(music ? { "Song music 1.wav": bytes(song({ seconds: 20, beat: 0.7, from: 0.3 })) } : {}), ...files })) host.files.set(`${root}/${name}`, data);
  const make = (over = {}) => new Session({ settings: { ...DEFAULT_SETTINGS, source: "folder", libraryFolder: root, goal: "transitions", power: "natural", ...settings, ...over }, keys: { eleven: "e", claude: "" }, report() {}, isCancelled: () => false });
  const go = async (over) => {
    const s = make(over), { timeline } = await Session.inspect();
    await s.analyse({ timeline, voiceTracks: [], notes: "" });
    const plan = await s.plan();
    await s.generate(plan);
    return { s, plan, placed: await s.place(plan) };
  };
  const items = (re) => host.audio.flatMap((t) => t.items).filter((i) => re.test(i.name)), select = (re) => host.audio.forEach((t) => t.items.forEach((i) => (i.selected = re.test(i.name))));
  return { host, root, make, go, items, select };
}

test("music with an ending keeps it, and can still be made whole, after transitions were added", async () => {
  const { host, go, items, select } = setup({ music: true });
  await go({ goal: "music", syncMusic: false });
  select(/^music/);
  host.log.playhead = 7;
  const m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "reverb" }));
  await go();
  assert.ok(items(/^sfx/).length >= 2);
  select(/ending_reverb/);
  const again = await loadMusic();
  assert.equal(again.kind, "reverb");
  await removeEnding(again);
  assert.deepEqual(items(/^music/).map((i) => [i.start, Math.round(i.end)]), [[0, 12]]);
});

test("music the user has worked on is not replaced by the adjustment to the scenes; its volume stays", async () => {
  const line = async (item) => (await item.getComponentChain()).getComponentAtIndex(0).getParam(1);
  const quiet = setup({ music: true });
  await quiet.go({ goal: "music", syncMusic: false });
  (await line(quiet.items(/^music/)[0])).value = 0.05;
  const { placed } = await quiet.go();
  assert.ok(placed.synced > 0 && /sync/.test(quiet.items(/^music/)[0].name), "it was adjusted");
  assert.equal((await line(quiet.items(/^music/)[0])).value, 0.05, "at the volume the user chose");

  for (const change of [async (i) => { const p = await line(i); p.varying = true; p.keys = [{ time: 0, value: 0.1 }, { time: 4, value: 0.17 }]; }, async (i) => { await i.getComponentChain(); i.volume.push({ getMatchName: async () => "AE.ADBE Reverb", getParamCount: () => 0 }); }, async (i) => { i.speed = 0.9; }]) {
    const own = setup({ music: true });
    await own.go({ goal: "music", syncMusic: false });
    const [before] = own.items(/^music/);
    await change(before);
    await own.go();
    assert.deepEqual(own.items(/^music/), [before], String(change));
  }
});

test("the user's own clip keeps its volume when it is processed", async () => {
  const { host, items } = setup({ voice: { name: "mine.wav", start: 1, end: 3 } }), line = async (i) => (await i.getComponentChain()).getComponentAtIndex(0).getParam(1);
  host.files.set(`${host.home}/Movies/mine.wav`, whoosh(1.5, 0.3));
  const [clip] = items(/mine/);
  clip.selected = true;
  (await line(clip)).value = 0.06;
  const open = await loadSelectedClip();
  await applyToClip(open, { ...open.settings, fadeIn: 0.3 });
  assert.equal((await line(items(/^edit/)[0])).value, 0.06);
});

test("music that has an ending is not opened for editing by mistake: the pair would come apart", async () => {
  const { host, items, select } = setup({ duration: 40, voice: { name: "song.wav", start: 2, end: 22 } });
  items(/song/)[0].source.duration = 24;
  host.files.set(`${host.home}/Movies/song.wav`, bytes(song()));
  select(/song/);
  host.log.playhead = 14;
  const m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "echo" }));
  select(/song/);
  await assert.rejects(loadSelectedClip(), (e) => e.code === "HAS_ENDING");
  select(/ending/);
  assert.equal((await loadSelectedClip()).entry.ending.kind, "echo", "the ending itself can be edited");
});

test("a music file that cannot be read leaves the music that was there", async () => {
  const { s, plan } = await (async () => { const c = setup({ music: true }), s = c.make({ goal: "music" }), { timeline } = await Session.inspect(); await s.analyse({ timeline, voiceTracks: [], notes: "" }); const plan = await s.plan(); await s.generate(plan); c.host.files.set(`${c.root}/bad.wav`, new Uint8Array(900).fill(5)); return { s, plan: Object.assign(plan, { bad: `${c.root}/bad.wav` }) }; })(), [m] = plan.music, file = m.file;
  m.choices = [file, plan.bad];
  await assert.rejects(s.nextFile(plan, m));
  assert.equal(m.file, file);
  assert.ok(s.musicPreview(plan, m)[0].length > RATE);
  await assert.rejects(s.useMusic(plan, m, plan.bad));
  assert.equal(m.file, file);
  assert.equal((await s.place(plan)).music, 1);
});

test("a new take that fails leaves the old one with its cuts; a new one never gets old cuts", async () => {
  const c = setup(), s = c.make({ source: "eleven", goal: "custom" }), hit = () => { const x = new Float32Array(2 * RATE); for (const at of [0.1, 1]) for (let i = 0; i < 0.4 * RATE; i++) x[Math.round(at * RATE) + i] += 0.7 * Math.exp((-12 * i) / RATE) * Math.sin((2 * Math.PI * 300 * i) / RATE); return [x, x.slice()]; };
  s.timeline = (await Session.inspect()).timeline;
  const item = { id: "a", enabled: true, time: 1, sync: "start", category: "pop", prompt: "pop", idea: "pop", label: "pop", reuseKey: "a", duration: 1, gain: 0, importance: 5, trimStart: 0.4, trimEnd: 0.6, variation: 2, libraryId: "B1", audio: hit(), source: "old" }, before = { ...item };
  await assert.rejects(s.regenerate(item));
  assert.deepEqual(item, before);
  c.host.files.set(`${c.root}/new.wav`, bytes(hit()));
  await assert.rejects(s.replaceFile(item, `${c.root}/none.wav`));
  assert.deepEqual(item, before);
  await s.replaceFile(item, `${c.root}/new.wav`, { describe: "x" });
  assert.ok(item.trimStart === undefined && item.trimEnd === undefined && item.source !== "old");
});

test("sounds are not forgotten because their drive was away for a moment", async () => {
  const { host, root } = setup(), read = host.modules.fs.readFile;
  const index = await openSounds(root, { fresh: true });
  let n = 0;
  host.modules.fs.readFile = async (p, o) => { if (p.startsWith(root) && ++n > 2) throw new Error("EIO: the device is not ready"); return read(p, o); };
  await hearAll(index);
  host.modules.fs.readFile = read;
  const later = await openSounds(root, { fresh: true });
  assert.equal(heardCount(later), 2, "only what was really heard is known");
  await hearAll(later);
  assert.ok(later.files.every((f) => f.f && !f.f.bad));
});

test("settings, the project's records and stored sounds survive a file that was cut off", async () => {
  const { host } = setup(), cut = (path) => host.files.set(path, host.files.get(path).slice(0, 40));
  const settings = await loadSettings();
  await saveSettings({ ...settings, level: "simple", customTypes: [{ id: "own-1", name: "Wedding" }] });
  await saveSettings({ ...settings, level: "medium", customTypes: [{ id: "own-1", name: "Wedding" }] });
  cut(`${host.home}/data/settings.json`);
  const back = await loadSettings();
  assert.deepEqual([back.level, back.customTypes.length], ["medium", 1]);

  const project = { path: `${host.home}/Movies/ad.prproj` }, library = await openLibrary(project);
  library.remember("x/sfx_1.wav", { kind: "sfx", source: "s" });
  await library.save();
  cut(`${host.home}/Movies/SFX Director/library.json`);
  assert.ok((await openLibrary(project)).has("sfx_1.wav"));
});

test("two savings at once never mix in one file", async () => {
  const { host } = setup(), write = host.modules.fs.writeFile, settings = await loadSettings();
  let open = 0;
  host.modules.fs.writeFile = async (p, d, o) => { assert.equal(open++, 0, "one after another"); await new Promise((r) => setTimeout(r, 5)); open--; return write(p, d, o); };
  await Promise.all(["simple", "medium", "pro"].map((level) => saveSettings({ ...settings, level })));
  assert.equal((await loadSettings()).level, "pro");
});

test("markers of a replaced run go with it; the user's own stay", async () => {
  const { host, go } = setup({ settings: { addMarkers: true } }), premiere = host.modules.premierepro, own = (name, time) => host.project.lockedAccess(() => host.project.executeTransaction((c) => void premiere.Markers.getMarkers().then(() => 0) || c.addAction({ run: () => host.markers.push({ name, time, getName: () => name, getStart: () => ({ seconds: time }) }) }), "user"));
  own("mine", 2);
  const { plan } = await go();
  assert.equal(host.markers.length, 1 + plan.sfx.length);
  const second = await go();
  assert.equal(host.markers.length, 1 + second.plan.sfx.length, host.markers.map((m) => `${m.name}@${m.time}`).join());
  await removeEarlier(await readTimeline(), ["sfx"]);
  assert.deepEqual(host.markers.map((m) => m.name), ["mine"]);
});

test("speech is found where it is, also when Premiere gives the speed in percent", async () => {
  const transcript = { segments: [{ start: 1, duration: 2, words: [{ text: "hello" }] }] };
  for (const speed of [1, 100]) {
    const { items } = setup({ voice: { name: "voice.wav", start: 2, end: 8, speed }, transcript }), [voice] = items(/voice/);
    const found = await speechRanges([{ index: 0, clips: [{ item: voice, start: 2, end: 8, transcribed: true, source: voice.source }] }], [0]);
    assert.deepEqual(found.map((r) => [r.start, r.end]), [[3, 5]], `speed ${speed}`);
  }
});

test("the estimate counts the extra music asked for between separate pieces", () => {
  const plan = { sfx: [], music: [{ start: 0, end: 10 }, { start: 10, end: 20 }] }, cost = (musicShape) => estimateCredits(plan, { ...DEFAULT_SETTINGS, musicShape }).musicSeconds;
  assert.deepEqual([cost("score"), cost("tracks")], [20, 26]);
});

/** The same computer and sound folder, seen from another program with a data folder of its own. */
const from = (host, name) => { host.modules.uxp.storage.localFileSystem.getDataFolder = async () => ({ nativePath: `${host.home}/${name}` }); host.dirs.add(`${host.home}/${name}`); closeSounds(); };

test("what one program heard is known to the other, and neither writes over the other's file", async () => {
  const { host, root } = setup(), all = Object.keys(SOUNDS).length, files = () => [...host.files.keys()].filter((p) => /\/heard\/.*\.json$/.test(p));
  await hearAll(await openSounds(root));
  from(host, "ae");
  const there = await openSounds(root);
  assert.deepEqual([heardCount(there), there.told], [all, all]);
  // The other one hears a new file; the first one learns it and keeps its own record as it was.
  const [first] = files(), before = host.files.get(first);
  host.files.set(`${root}/New whoosh.wav`, whoosh(0.7, 0.3));
  await hearAll(await openSounds(root, { fresh: true }));
  assert.deepEqual([files().length, host.files.get(first) === before], [2, true]);
  from(host, "data");
  const back = await openSounds(root);
  assert.deepEqual([heardCount(back), back.told], [all + 1, 1]);
  // A file that changed is not taken for the one that was heard.
  host.files.set(`${root}/New whoosh.wav`, whoosh(0.9, 0.3));
  assert.equal(heardCount(await openSounds(root, { fresh: true })), all);
});

test("sounds heard by an earlier version are kept and shared; a program's own verdict stays", async () => {
  const { host, root } = setup(), all = Object.keys(SOUNDS).length;
  await hearAll(await openSounds(root));
  // As 2.5.1 left it: in the program's own folder, and nothing shared.
  const [shared] = [...host.files.keys()].filter((p) => /\/heard\/.*\.json$/.test(p)), record = host.files.get(shared), old = `${host.home}/data/sounds/${hash(root)}.json`;
  for (const p of [...host.files.keys()]) if (p.includes("/heard/")) host.files.delete(p);
  host.files.set(old, record);
  closeSounds();
  assert.equal(heardCount(await openSounds(root)), all);
  assert.ok(host.files.has(shared) && host.files.get(old) === record, "shared, and the old file is untouched");
  from(host, "ae");
  const there = await openSounds(root), one = there.files[0];
  assert.equal(heardCount(there), all);
  await markUnusable(there, one.path, new Error("UNSUPPORTED_AUDIO"));
  assert.ok((await openSounds(root, { fresh: true })).files.find((f) => f.path === one.path).f.bad);
  from(host, "data");
  assert.ok(!(await openSounds(root)).files.find((f) => f.path === one.path).f.bad);
});

test("without the shared folder a program still remembers what it heard", async () => {
  const { host, root } = setup(), write = host.modules.fs.writeFile;
  host.modules.fs.writeFile = async (p, d, o) => { if (p.includes("/heard/")) throw new Error("EACCES"); return write(p, d, o); };
  await hearAll(await openSounds(root));
  assert.equal(heardCount(await openSounds(root, { fresh: true })), Object.keys(SOUNDS).length);
});
