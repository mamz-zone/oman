import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bmpPath, buildVideo, jpgPath } from "./fixture.mjs";
import { createHost } from "./mock-host.mjs";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";
import { Session, knownScan, removeEarlier, resetScan } from "../src/pipeline.js";
import { saveScan } from "../src/services/scan-cache.js";
import { applyToClip, loadSelectedClip } from "../src/clip.js";
import { decodeWav, encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { climax, noteStarts } from "../src/core/sync.js";
import { similarity } from "../src/core/bank.js";
import { idea, roomFor, transitionMap, transitionSounds } from "../src/core/transitions.js";
import { resolveDesign, typeSettings } from "../src/core/types.js";

buildVideo();
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const wav = (seconds, f) => Buffer.from(encodeWav({ sampleRate: RATE, channels: [0, 1].map(() => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE, i))) }));
const SONG = () => { const notes = Array.from({ length: 18 }, (_, i) => 0.35 + i * 0.71), x = new Float32Array(12.4 * RATE); notes.forEach((t, k) => { for (let i = 0; i < RATE && t * RATE + i < x.length; i++) x[Math.round(t * RATE) + i] += 0.3 * Math.exp((-4 * i) / RATE) * Math.min(1, i / 200) * Math.sin((2 * Math.PI * [220, 330, 262, 392][k % 4] * i) / RATE); }); return Buffer.from(encodeWav({ sampleRate: RATE, channels: [x, x.slice()] })); };

/** ElevenLabs stand-in: every recording has its moment somewhere else, with its own colour. */
function setup({ answer = () => null, same = false, ...options } = {}, settings = {}) {
  const host = createHost({ frameFile: async (f, ext) => readFileSync(ext === "bmp" ? bmpPath(f) : jpgPath(f)), ...options }), sent = [], asked = [];
  globalThis.__sfxHost = host.modules;
  let used = 0;
  globalThis.fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : null, json = (o) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });
    if (url.includes("subscription")) return json({ character_count: (used += 10), character_limit: 1e5, tier: "creator" });
    if (url.includes("/v1/music")) return new Response(SONG());
    if (url.includes("sound-generation")) {
      sent.push(body);
      const d = body.duration_seconds, n = same ? 1 : sent.length, riser = /loudest at the very end|ends exactly at its peak|swells very slowly/i.test(body.text), at = d * (riser ? 0.8 + (n % 3) * 0.05 : 0.3 + (n % 4) * 0.12), colour = [0.02, 0.5, 0.08, 0.9, 0.2, 0.04, 0.35][n % 7];
      let y = 0;
      return new Response(wav(d, (t) => { y += colour * (rnd() - y); return (y / Math.sqrt(colour)) * 0.5 * (riser ? (t < at ? (t / at) ** (1.5 + (n % 3)) : Math.exp(-(t - at) * 12)) : Math.exp(-(((t - at) / (0.3 + (n % 3) * 0.12)) ** 2))); }));
    }
    asked.push(body);
    const text = body.messages[body.messages.length - 1].content, brief = Array.isArray(text) ? text[text.length - 1].text : text, ids = [...brief.matchAll(/^(T\d+):/gm)].map((m) => m[1]);
    const music = /Music: none/.test(brief) ? [] : [{ start: 0, end: 12, energy: 4, mood: "", styles: ["piano"], direction: "", transition: "crossfade", gain: 0 }];
    return json({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ summary: "", concept: "", scenes: [], score: { theme: "", key: "", bpm: 80, palette: [] }, music, sfx: [], transitions: answer(ids) || [] }) }] });
  };
  const session = (over = {}) => new Session({ settings: { ...DEFAULT_SETTINGS, planner: "api", secondLook: false, power: "natural", ...settings, ...over }, keys: { claude: "c", eleven: "e" }, report() {}, isCancelled: () => false });
  const go = async (over) => {
    const s = session(over), { timeline } = await Session.inspect();
    await s.analyse({ timeline, voiceTracks: [], notes: "" });
    const plan = await s.plan(), result = await s.generate(plan);
    return { s, plan, result, placed: await s.place(plan) };
  };
  const clips = (prefix) => host.audio.flatMap((t) => t.items.filter((i) => i.name.startsWith(prefix)));
  const heardAt = (item, category) => item.start + climax(decodeWav(host.files.get(item.source.path)).channels, category);
  return { host, sent, asked, go, session, clips, heardAt };
}
// The fixture: cut at 3.00, dissolve 6.00-6.80, flash at 8.40, cut at 10.00.
const MOMENTS = [3, 6.4, 10];

test("music first, then transitions: the video is not scanned again and the music stays", async () => {
  const ctx = setup(), first = await ctx.go({ goal: "music" });
  assert.deepEqual([first.placed.music, first.placed.sounds, first.s.reused], [1, 0, false]);
  const frames = ctx.host.log.frames, before = ctx.clips("music_").map((c) => [c.start, c.end]);
  const bitmaps = async () => ctx.host.log.frames;
  const second = await ctx.go({ goal: "transitions", coverage: "scenes" });
  assert.ok(second.s.reused && (await bitmaps()) - frames <= 14, `${(await bitmaps()) - frames} pictures exported; a scan needs ${frames}`);
  assert.deepEqual([second.placed.music, second.placed.replaced], [0, 0]);
  assert.deepEqual(ctx.clips("music_").map((c) => [c.start, c.end]), before, "the music keeps its place and length");
  assert.ok(ctx.clips("sfx_").length >= 3 && ctx.clips("sfx_").every((c) => /whoosh|riser/.test(c.name)));
  const third = await ctx.go({ goal: "transitions", coverage: "cuts" });
  assert.ok(third.s.reused && third.placed.replaced === second.placed.sounds, "a new try replaces the last one");
});

test("every transition sound has its loudest moment on the scene change", async () => {
  for (const windows of [false, true]) {
    const ctx = setup({ windows }), { plan } = await ctx.go({ goal: "transitions", coverage: "scenes" });
    const times = [...new Set(plan.sfx.map((s) => s.time))];
    for (const m of MOMENTS) assert.ok(times.some((t) => Math.abs(t - m) <= 0.05), `${m} missing in ${times}`);
    for (const category of ["whoosh", "riser"]) for (const clip of ctx.clips("sfx_").filter((c) => c.name.includes(category))) {
      const at = ctx.heardAt(clip, category), off = Math.min(...times.map((t) => Math.abs(t - at)));
      assert.ok(off < 0.04, `${category} ${off.toFixed(3)} s away at ${at.toFixed(2)}`);
    }
  }
});

test("music notes fall on the scene changes, in new and in placed music", async () => {
  const ctx = setup(), notesAt = () => { const [clip] = ctx.clips("music_"); return noteStarts(decodeWav(ctx.host.files.get(clip.source.path)).channels).map((n) => n.time + clip.start); };
  await ctx.go({ goal: "music", syncMusic: false });
  const loose = MOMENTS.map((m) => Math.min(...notesAt().map((n) => Math.abs(n - m))));
  assert.ok(Math.max(...loose) > 0.08, `${loose}`);
  const { placed } = await ctx.go({ goal: "transitions" });
  assert.ok(placed.synced >= 2);
  const tight = MOMENTS.map((m) => Math.min(...notesAt().map((n) => Math.abs(n - m))));
  assert.ok(tight.filter((d) => d < 0.02).length >= 2, `${tight}`);
  const fresh = setup();
  assert.ok((await fresh.go({ goal: "music" })).s.synced >= 2);
});

test("a scan survives a restart, and changes with the edit but not with the sounds", async () => {
  const ctx = setup();
  await ctx.go({ goal: "music" });
  const { timeline } = await Session.inspect();
  assert.ok(await knownScan(timeline, DEFAULT_SETTINGS));
  assert.ok(await knownScan({ ...timeline, hasRange: true, inPoint: 2, outPoint: 9 }, { ...DEFAULT_SETTINGS, scope: "inout" }), "part of a known edit is known");
  assert.equal(await knownScan(timeline, { ...DEFAULT_SETTINGS, density: "every" }), null, "a finer scan was not made");
  assert.equal(await knownScan({ ...timeline, clips: timeline.clips.map((c, i) => (i ? { ...c, start: 3.2 } : c)) }, DEFAULT_SETTINGS), null);
});

test("the timeline can be read again, or its reading cleared, whenever the user asks", async () => {
  const ctx = setup();
  await ctx.go({ goal: "transitions" });
  const { timeline } = await Session.inspect(), first = await knownScan(timeline, DEFAULT_SETTINGS), placed = ctx.clips("sfx_").length, exported = ctx.host.log.frames;
  await new Promise((r) => setTimeout(r, 5));
  const session = new Session({ settings: DEFAULT_SETTINGS, keys: { eleven: "", claude: "" }, report() {}, isCancelled: () => false }), again = await session.scan(timeline), kept = await knownScan(timeline, DEFAULT_SETTINGS);
  assert.ok(ctx.host.log.frames > exported, "the picture is really read again");
  assert.ok(kept.saved === again.saved && kept.saved > first.saved && again.film.shots.length === first.film.shots.length);
  assert.equal(ctx.clips("sfx_").length, placed, "nothing on the timeline changes");
  const stopped = new Session({ settings: DEFAULT_SETTINGS, keys: {}, report() {}, isCancelled: () => true });
  await assert.rejects(stopped.scan(timeline), /CANCELLED/);
  assert.equal((await knownScan(timeline, DEFAULT_SETTINGS)).saved, again.saved, "Stop keeps the old reading");
  await resetScan(timeline);
  assert.equal(await knownScan(timeline, DEFAULT_SETTINGS), null);
  await saveScan(timeline, { ...again, events: [], start: 0, end: 60, film: { ...again.film, motion: 0 } });
  assert.equal(await knownScan(timeline, DEFAULT_SETTINGS), null, "a picture without any movement is not relied on");
});

test("no idea and no sound is heard twice, even when the planner and ElevenLabs repeat themselves", async () => {
  const lazy = (ids) => ids.map((id) => ({ id, use: true, reason: "", whoosh: { label: "", prompt: "Soft airy cinematic silk passing by", seconds: 3, pan: 0, pan_end: 0 }, riser: null }));
  const ctx = setup({ answer: lazy, same: true }), { plan, result } = await ctx.go({ goal: "transitions", coverage: "cuts" }), ideas = plan.sfx.map((s) => s.idea);
  ideas.forEach((a, i) => ideas.slice(i + 1).forEach((b) => assert.ok(similarity(a, b) < 0.5, `${a} / ${b}`)));
  assert.ok(result.heard.again > 0, "a take that sounds like another one is recorded again");
  const next = await ctx.go({ goal: "transitions", coverage: "cuts" });
  for (const a of next.plan.sfx) assert.ok(ideas.every((b) => similarity(a.idea, b) < 0.5), `used in the last run: ${a.idea}`);
});

test("the planner may leave a small change silent, and an empty answer still gives a full set", async () => {
  const ctx = setup({ answer: (ids) => ids.map((id) => ({ id, use: false, reason: "same moment", whoosh: null, riser: null })) }), { plan } = await ctx.go({ goal: "transitions", coverage: "cuts" }).catch(() => ({ plan: null }));
  if (plan) assert.ok(plan.sfx.every((s) => s.transition.size === "chapter"));
  const bare = await setup().go({ goal: "transitions", transitionStyle: "whoosh" });
  assert.ok(bare.plan.sfx.length >= 3 && bare.plan.sfx.every((s) => s.category === "whoosh"));
});

test("a transition made in Premiere has the time Premiere gives it", async () => {
  const ctx = setup({ videoTransitions: [{ name: "Cross Dissolve", start: 5.96, end: 6.84 }] }), s = ctx.session({ goal: "transitions" }), { timeline } = await Session.inspect();
  await s.analyse({ timeline, voiceTracks: [], notes: "" });
  const t = s.map.find((x) => Math.abs(x.time - 6.4) < 0.1);
  assert.deepEqual([t.from, t.to, t.time], [5.96, 6.84, 6.4]);
});

test("editing a placed transition keeps its moment", async () => {
  const ctx = setup(), { plan } = await ctx.go({ goal: "transitions" }), item = ctx.clips("sfx_").find((c) => c.name.includes("whoosh")), at = ctx.heardAt(item, "whoosh");
  item.selected = true;
  const clip = await loadSelectedClip();
  await applyToClip(clip, { ...clip.settings, fadeIn: 0.1, gain: -3 });
  const now = ctx.clips("sfx_").filter((c) => c.name.includes("edit") || !plan.sfx.length || c.start !== item.start || c.name !== item.name).map((c) => ctx.heardAt(c, "whoosh"));
  assert.ok(now.some((t) => Math.abs(t - at) < 0.05), `${at} ${now}`);
});

test("sixty ideas in a row stay different", () => {
  for (const [category, gentle] of [["whoosh", true], ["whoosh", false], ["riser", true], ["riser", false]]) {
    const all = Array.from({ length: 60 }, (_, i) => idea(category, gentle, i));
    assert.ok(new Set(all).size >= 55);
    all.slice(1).forEach((x, i) => assert.ok(similarity(x, all[i]) < 0.5, `${x} / ${all[i]}`));
  }
});

test("sounds stay inside the room between transitions; a long dissolve gets a long passage", () => {
  const film = { pace: "calm", shots: [{ n: 1, start: 0, end: 6, look: "A", how: "opening", turn: 0, camera: "", motion: 1, length: 6 }, ...[[6, "cut", 2], [9, "dissolve", 2.4], [10.2, "cut", 1.1], [30, "dip to black", 3]].map(([start, how, turn], i, a) => ({ n: i + 2, start, from: start - (how === "cut" ? 0 : 0.8), to: start + (how === "cut" ? 0 : 0.8), end: a[i + 1] ? a[i + 1][0] : 40, look: "BCDE"[i], how, turn, camera: "slow move right", motion: 1, length: 3 }))], turns: [{ time: 6 }, { time: 30 }] };
  const map = transitionMap(film, "scenes"), { sfx } = transitionSounds([], { transitions: map, design: resolveDesign({ ...typeSettings("omaniWedding"), goal: "transitions" }), film, speech: [], language: "ar", seed: "x" }, []);
  assert.deepEqual(map.map((t) => [t.time, t.size]), [[6, "chapter"], [9, "scene"], [30, "chapter"]], "two changes within two seconds share one sound");
  assert.deepEqual(sfx.filter((s) => s.category === "riser").map((s) => s.time), [6, 30]);
  for (const s of sfx) { const t = map.find((x) => x.id === s.transition.id); assert.ok(s.gentle && s.lead <= Math.max(1.2, t.before) && s.tail <= Math.max(0.3, t.after)); }
  const long = roomFor(map[1], "whoosh", true), short = roomFor(map[0], "whoosh", true);
  assert.ok(long.lead >= 1.5 && long.tail >= 1.2 && short.ring > 2, JSON.stringify([long, short]));
});

test("a run for transitions leaves other effects and the music alone; each can be cleared by itself", async () => {
  const ctx = setup();
  await ctx.go({ goal: "music" });
  await ctx.go({ goal: "transitions" });
  // An effect of another kind from an earlier run.
  const [clip] = ctx.clips("sfx_"), other = clip.name.replace(/_(whoosh|riser)/, "_foley"), file = [...ctx.host.files.keys()].find((f) => f.endsWith("library.json")), registry = JSON.parse(new TextDecoder().decode(ctx.host.files.get(file)));
  registry.clips[other] = { kind: "sfx", label: "x" };
  ctx.host.files.set(file, new TextEncoder().encode(JSON.stringify(registry)));
  clip.name = other;
  await ctx.go({ goal: "transitions" });
  assert.ok(ctx.clips("sfx_").some((c) => c.name === other));
  const { timeline } = await Session.inspect();
  assert.ok((await removeEarlier(timeline, ["sfx"])) > 1);
  assert.deepEqual([ctx.clips("sfx_").length, ctx.clips("music_").length], [0, 1]);
});
