import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bmpPath, buildVideo, jpgPath } from "./fixture.mjs";
import { createHost } from "./mock-host.mjs";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";
import { Session, removeEarlier } from "../src/pipeline.js";
import { applyToClip, loadSelectedClip } from "../src/premiere/clip.js";
import { closeSounds, heardCount, hearAll, openSounds } from "../src/services/sound-index.js";
import { decodeWav, encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { climax } from "../src/core/sync.js";
import { fitness, hear, heardAs, namedAs } from "../src/core/ear.js";
import { castSounds, suit } from "../src/core/casting.js";
import { buildPassage } from "../src/core/passage.js";
import { contour } from "../src/core/listen.js";

buildVideo();
let seed = 21;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour = 0.3) => { let y = 0; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => ((y += colour * (rnd() - y)) / Math.sqrt(colour)) * 0.6 * level(i / RATE)); return [x, x.slice()]; };
const bytes = (channels) => new Uint8Array(encodeWav({ sampleRate: RATE, channels }));
const whoosh = (c = 0.8, w = 0.3, colour) => noise(c * 2, (t) => Math.exp(-(((t - c) / w) ** 2)), colour);
const riser = (d = 4, colour) => noise(d + 0.4, (t) => (t < d ? (t / d) ** 2 : Math.exp(-(t - d) * 20)), colour);
const click = () => noise(0.3, (t) => (t < 0.02 ? 1 : 0));
const bed = () => noise(12, () => 0.4, 0.1);
const COLOURS = [0.02, 0.06, 0.15, 0.35, 0.7, 0.95, 0.04, 0.1, 0.25, 0.5];

/** No request may leave the computer in this mode. */
function setup(folder, options = {}, settings = {}) {
  const host = createHost({ frameFile: async (f, ext) => readFileSync(ext === "bmp" ? bmpPath(f) : jpgPath(f)), ...options }), root = `${host.home}${host.sep}أصواتي`, calls = [];
  globalThis.__sfxHost = host.modules;
  closeSounds();
  globalThis.fetch = async (url) => { calls.push(String(url)); throw new Error("no network in this mode"); };
  const put = (name, data) => { const path = [root, ...name.split("/")].join(host.sep), parts = name.split("/"); for (let i = 0; i < parts.length; i++) host.dirs.add([root, ...parts.slice(0, i)].join(host.sep)); host.files.set(path, data); return path; };
  for (const [name, make] of Object.entries(folder)) put(name, make instanceof Uint8Array ? make : bytes(make()));
  const go = async (over = {}) => {
    const s = new Session({ settings: { ...DEFAULT_SETTINGS, source: "folder", libraryFolder: root, goal: "transitions", power: "natural", ...settings, ...over }, keys: { claude: "", eleven: "" }, report() {}, isCancelled: () => false }), { timeline } = await Session.inspect();
    await s.analyse({ timeline, voiceTracks: [], notes: "" });
    const plan = await s.plan(), result = await s.generate(plan);
    return { s, plan, result, placed: await s.place(plan) };
  };
  const clips = (prefix) => host.audio.flatMap((t) => t.items.filter((i) => i.name.startsWith(prefix)));
  return { host, root, calls, put, go, clips, heardAt: (i, c) => i.start + climax(decodeWav(host.files.get(i.source.path)).channels, c) };
}
const collection = () => ({
  ...Object.fromEntries(COLOURS.map((c, i) => [`Transitions/Whoosh ${i + 1}.wav`, () => whoosh(0.5 + i * 0.07, 0.2 + (i % 3) * 0.08, c)])),
  ...Object.fromEntries(COLOURS.slice(0, 4).map((c, i) => [`Build/رايزر ${i + 1}.wav`, () => riser(2.5 + i * 0.5, c)])),
  "Misc/deep/er/mouse click.wav": click, "Nature/forest ambience.wav": bed, "readme.txt": new Uint8Array([1]), "Songs/old.m4a": new Uint8Array(500), ".hidden/whoosh.wav": () => whoosh(),
});

test("transitions come from the user's folder alone: no ElevenLabs, no Claude, no key", async () => {
  for (const windows of [false, true]) {
    const ctx = setup(collection(), { windows }), { plan, result, placed, s } = await ctx.go();
    assert.deepEqual(ctx.calls, []);
    assert.ok(placed.sounds >= 4 && result.spent === 0 && !result.failed.length);
    assert.deepEqual([s.index.files.length, s.index.other], [16, 1], "every folder is searched; hidden and unreadable files are not");
    assert.equal(new Set(plan.sfx.map((x) => x.file)).size, plan.sfx.length, "no file twice");
    for (const x of plan.sfx) assert.match(x.file, x.category === "riser" ? /رايزر/ : /Whoosh/);
    for (const category of ["whoosh", "riser"]) for (const clip of ctx.clips("sfx_").filter((c) => c.name.includes(category))) {
      const off = Math.min(...plan.sfx.map((x) => Math.abs(x.time - ctx.heardAt(clip, category))));
      assert.ok(off < 0.04, `${category} ${off}`);
    }
    for (const x of s.index.files.filter((f) => /Whoosh/.test(f.name))) assert.ok(ctx.host.files.has(x.path), "the originals stay");
  }
});

test("files named with codes are recognised by listening", async () => {
  const coded = Object.fromEntries(Object.entries(collection()).filter(([n]) => !/txt|m4a|hidden/.test(n)).map(([n, v], i) => [`pack/SK_${100 + i}.wav`, v])), ctx = setup(coded), { plan, s } = await ctx.go();
  assert.ok(plan.sfx.length >= 3);
  const kind = (x) => Object.keys(collection()).filter((n) => !/txt|m4a|hidden/.test(n))[Number(x.file.match(/SK_(\d+)/)[1]) - 100];
  for (const x of plan.sfx) assert.match(kind(x), x.category === "riser" ? /رايزر/ : /Whoosh/);
  assert.ok(heardCount(s.index) > 0);
});

test("what was heard is remembered; a changed file is heard again", async () => {
  const ctx = setup(collection());
  await ctx.go();
  const one = await openSounds(ctx.root, { fresh: true }), known = heardCount(one);
  assert.ok(known >= 10);
  ctx.put("Transitions/Whoosh 1.wav", bytes(whoosh(1.2, 0.5, 0.2)));
  const two = await openSounds(ctx.root, { fresh: true });
  assert.equal(heardCount(two), known - 1);
  assert.equal(await hearAll(two), 16 - known + 1);
  assert.equal(heardCount(await openSounds(ctx.root, { fresh: true })), 16);
});

test("with too few sounds the rest stays silent and is reported; nothing repeats", async () => {
  const ctx = setup({ "whoosh a.wav": () => whoosh(0.8, 0.3, 0.05), "whoosh b.wav": () => whoosh(0.6, 0.2, 0.9) }), { plan } = await ctx.go({ coverage: "cuts" });
  assert.equal(plan.sfx.length, 2);
  assert.ok(plan.unfilled >= 2);
  await assert.rejects(setup({ "click.wav": click }).go(), (e) => e.code === "NO_MATCH_IN_FOLDER");
  await assert.rejects(setup({ "a.txt": new Uint8Array(3) }).go(), (e) => e.code === "SOUND_FOLDER_EMPTY");
  await assert.rejects(setup({}, {}, {}).go({ libraryFolder: "/nowhere" }), (e) => e.code === "SOUND_FOLDER_UNREADABLE");
  await assert.rejects(setup({}).go({ libraryFolder: "" }), (e) => e.code === "NO_SOUND_FOLDER");
});

test("another choice gives a different unused file, and a second run prefers new ones", async () => {
  const ctx = setup(collection()), { s, plan } = await ctx.go(), item = plan.sfx.find((x) => x.category === "whoosh"), before = item.file;
  await s.nextFile(plan, item);
  assert.ok(item.file !== before && item.audio && plan.sfx.filter((x) => x.file === item.file).length === 1);
  const first = new Set(plan.sfx.map((x) => x.file)), second = (await ctx.go()).plan.sfx.filter((x) => x.category === "whoosh");
  assert.ok(second.filter((x) => !first.has(x.file)).length >= second.length - 1, "used files wait their turn");
});

test("a damaged file is skipped and replaced", async () => {
  const ctx = setup({ ...collection(), "Transitions/Whoosh soft deep slow cinematic.wav": new Uint8Array(3000).fill(7) }), { plan, result } = await ctx.go();
  assert.ok(!result.failed.length && plan.sfx.every((x) => x.audio && !/cinematic/.test(x.file)));
});

test("music comes from the folder too, on the scene changes, and stays when transitions follow", async () => {
  const song = () => { const x = new Float32Array(20 * RATE); for (let t = 0.3, k = 0; t < 19; t += 0.7, k++) for (let i = 0; i < RATE; i++) x[Math.min(x.length - 1, Math.round(t * RATE) + i)] += 0.3 * Math.exp((-4 * i) / RATE) * Math.min(1, i / 200) * Math.sin((2 * Math.PI * [220, 330, 262, 392][k % 4] * i) / RATE); return [x, x.slice()]; };
  const ctx = setup({ ...collection(), "موسيقى/هادئة.wav": song }), both = await ctx.go({ goal: "both" });
  assert.deepEqual([both.placed.music, ctx.calls.length], [1, 0]);
  assert.ok(both.placed.sounds >= 3 && both.s.synced >= 1);
  const only = await ctx.go({ goal: "music" });
  assert.deepEqual([only.placed.sounds, only.placed.music], [0, 1]);
  const none = await setup(collection()).go({ goal: "both" });
  assert.ok(none.plan.noMusic && none.placed.music === 0 && none.placed.sounds >= 3);
  await assert.rejects(setup(collection()).go({ goal: "music" }), (e) => e.code === "NO_MUSIC_IN_FOLDER");
});

test("one file with a series of whooshes gives a single one", async () => {
  const series = () => noise(9, (t) => [1, 4, 7].reduce((s, c, i) => s + (i === 1 ? 1 : 0.6) * Math.exp(-(((t - c) / 0.25) ** 2)), 0)), f = hear(series());
  assert.ok(f.parts === 3 && f.part[0] > 2 && f.part[1] < 6.5);
  const ctx = setup({ "Whoosh pack 01.wav": series, "رايزر.wav": () => riser(3) }), { plan, s } = await ctx.go({ coverage: "chapters" }), item = plan.sfx.find((x) => x.category === "whoosh");
  assert.ok(item.audio[0].length / RATE < 4.5);
  const clip = ctx.clips("sfx_").find((c) => c.name.includes("whoosh"));
  assert.ok(Math.abs(ctx.heardAt(clip, "whoosh") - item.time) < 0.05);
  // Editing starts again from the stored single sound.
  clip.selected = true;
  const loaded = await loadSelectedClip();
  await applyToClip(loaded, { ...loaded.settings, gain: -4 });
  assert.ok(ctx.clips("sfx_").length >= 1 && s);
});

test("names are understood in Arabic and English, and an exact word beats a general one", () => {
  for (const [name, folders, kind] of [["انتقال سريع 3", "", "whoosh"], ["SWOOSH_fast-02", "", "whoosh"], ["CinematicRiser", "", "riser"], ["رايزر طويل", "", "riser"], ["A_014", "Whooshes", "whoosh"], ["Boom", "Impacts", "impact"], ["Click04", "", "ui"], ["موسيقى حزينة", "", "music"]]) assert.ok(namedAs(name, folders)[kind] >= 0.7, name);
  const transitionRiser = { path: "x", name: "transition riser", folders: "", named: namedAs("transition riser", ""), f: hear(riser()) };
  assert.equal(namedAs("رايزر طويل", "").ui, 0, "a short word inside a longer one does not count");
  assert.ok(fitness(transitionRiser, "riser") > 0.8 && fitness(transitionRiser, "whoosh") === null);
  assert.ok(heardAs(hear(whoosh())).whoosh > 0.8 && heardAs(hear(riser())).riser > 0.8 && !(heardAs(hear(click())).whoosh > 0.2) && !(heardAs(hear(bed())).riser > 0.4));
});

test("something else by name or by tone is never taken for a transition", () => {
  const file = (name, make) => ({ path: name, name, folders: "", named: namedAs(name, ""), f: hear(make()) }), horn = () => { const [x] = whoosh(0.8, 0.35), y = x.map((_, i) => Math.exp(-(((i / RATE - 0.8) / 0.35) ** 2)) * [1, 2, 3, 4].reduce((s, h) => s + Math.sin((2 * Math.PI * 233 * h * i) / RATE) / h, 0) * 0.3); return [y, y.slice()]; };
  assert.equal(fitness(file("truck horn 01.wav", whoosh), "whoosh"), null);
  assert.equal(fitness(file("ضحك طفل.wav", whoosh), "whoosh"), null);
  assert.equal(fitness(file("SK_0231.wav", horn), "whoosh"), null, "a note is not moving air");
  for (const name of ["SK_0231.wav", "Cinematic Deep 03.wav", "مؤثر 12.wav"]) assert.ok(fitness(file(name, whoosh), "whoosh") > 0.4, name);
});

test("quiet scenes get the soft, deep file; lively ones the quick one", () => {
  const file = (name, make) => ({ path: name, name, folders: "", named: namedAs(name, ""), f: hear(make()) }), soft = file("slow deep whoosh", () => whoosh(1.6, 0.8, 0.03)), quick = file("fast whoosh", () => whoosh(0.3, 0.1, 0.9)), item = (gentle) => ({ category: "whoosh", gentle, passage: true, lead: gentle ? 2.3 : 0.9, tail: gentle ? 2 : 0.9, importance: 7, time: 3 });
  assert.ok(suit(soft, item(true)) > suit(quick, item(true)) + 1 && suit(quick, item(false)) > suit(soft, item(false)));
  const twins = [file("whoosh 1", () => whoosh(0.8, 0.3, 0.2)), file("whoosh 2", () => whoosh(0.8, 0.3, 0.2))], items = [item(true), { ...item(true), time: 9 }];
  assert.equal(castSounds(items, twins).length, 1, "a copy under another name is still a repeat");
});

test("the user's sound keeps its character; the hall only adds an echo after it", () => {
  const source = whoosh(1, 0.35, 0.2), p = { category: "whoosh", own: true, gentle: true, lead: 2.3, tail: 2, ring: 3.8, left: 30 }, plain = buildPassage(source, { ...p, depth: "none" }), deep = buildPassage(source, { ...p, depth: "deep" }), at = Math.round((2.3 - climax(source, "whoosh")) * RATE);
  for (let i = 9600; i < 80000; i += 997) assert.ok(Math.abs(plain[0][at + i] - source[0][i]) < 1e-6, "untouched");
  const level = (x, t) => 10 * Math.log10(x[0].slice(t * RATE, (t + 0.3) * RATE).reduce((s, v) => s + v * v, 0) / (0.3 * RATE) + 1e-12);
  assert.ok(level(deep, 4.4) - level(plain, 4.4) > 15 && level(deep, 2.2) - level(deep, 4.4) > 8 && Math.abs(level(deep, 2.2) - level(plain, 2.2)) < 1.5);
  const env = contour(deep), top = Math.max(...env);
  assert.ok(Math.max(...env.slice(-5)) - top < -50);
  // Files that begin at full force are led in when the scene is quiet.
  const hard = buildPassage(noise(2, (t) => Math.exp(-t * 2)), { ...p, depth: "deep" }), e = contour(hard), t = Math.max(...e);
  assert.ok(e[Math.round(1.9 * 100)] - t > -30, "something is heard before it");
});

test("every other effect can come from the folder as well, chosen with Claude", async () => {
  const ctx = setup({ ...collection(), "Impacts/Big boom.wav": () => noise(2.5, (t) => Math.exp(-t * 3), 0.05) });
  const sound = (over) => ({ event_id: null, time: 3, sync: "peak", category: "impact", label: "ضربة", reason: "", prompt: "deep boom", library_id: null, library_query: "", reuse_key: "a", duration: 2, gain: 0, pan: 0, pan_end: 0, preset: "none", intensity: 0, fade_in: 0, fade_out: 0.2, importance: 8, ...over });
  globalThis.fetch = async (url) => { ctx.calls.push(String(url)); if (!/anthropic/.test(url)) throw new Error("only Claude may be asked"); return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ summary: "", scenes: [], music: [], sfx: [sound({}), sound({ time: 7, category: "glitch", prompt: "digital glitch", reuse_key: "b" })] }) }] }), { headers: { "content-type": "application/json" } }); };
  const { plan, placed } = await ctx.go({ goal: "custom", planner: "api", secondLook: false, type: "ads", kinds: ["hits", "glitch"] });
  assert.ok(plan.sfx.some((x) => /Big boom/.test(x.file || "")) && plan.unfilled === 1 && placed.sounds >= 1);
  assert.ok(ctx.calls.every((u) => /anthropic/.test(u)));
  const { timeline } = await Session.inspect();
  assert.ok((await removeEarlier(timeline, ["sfx"])) >= 1);
});
