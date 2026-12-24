import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { bmpPath, buildVideo, jpgPath, TMP } from "./fixture.mjs";
import { createHost } from "./mock-host.mjs";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";
import { Session, removeEarlier, estimateCredits } from "../src/pipeline.js";
import { applyToClip, loadSelectedClip, renderEdit } from "../src/premiere/clip.js";
import { decodeWav } from "../src/core/wav.js";
import { landmarks, RATE } from "../src/core/dsp.js";

buildVideo();
// Test recordings: 0.2 s of silence, a build, then a hit at 0.6 s.
// A fixed recording: noise would make the measured hit differ by chance from run to run.
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "aevalsrc='if(lt(t,0.2),0,if(lt(t,0.6),0.05*sin(2*PI*700*t),0.9*exp(-(t-0.6)*9)*sin(2*PI*700*t)))':d=1.5:s=44100", "-ac", "2", "-b:a", "128k", `${TMP}impact.mp3`]);
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=14:r=48000:a=0.4:c=brown", "-ac", "2", "-b:a", "192k", `${TMP}music.mp3`]);
const HIT = readFileSync(`${TMP}impact.mp3`), MUSIC = readFileSync(`${TMP}music.mp3`);
const frameFile = async (frame, ext) => readFileSync(ext === "bmp" ? bmpPath(frame) : jpgPath(frame));

const PLAN = {
  summary: "ملخص", scenes: [{ start: 0, end: 12, description: "مشهد", mood: "هادئ", energy: 4 }],
  sfx: [
    { event_id: null, time: 0, sync: "start", category: "ambience", label: "جو", reason: "", prompt: "room tone", reuse_key: "amb", duration: 12, gain: 0, pan: 0, preset: "none", intensity: 0, fade_in: 1, fade_out: 1, importance: 4 },
    ...["CUT", "ICON", "LAST"].map((k) => ({ event_id: k, time: 0, sync: k === "ICON" ? "start" : "peak", category: k === "ICON" ? "pop" : "impact", label: k, reason: "", prompt: k === "ICON" ? "pop" : "impact", reuse_key: k === "ICON" ? "pop" : "impact", duration: 1.5, gain: 0, pan: 0, preset: k === "ICON" ? "softUi" : "trailer", intensity: 60, fade_in: 0, fade_out: 0.1, importance: 9 })),
  ],
  music: [{ start: 0, end: 6, energy: 2, mood: "calm", styles: ["calm piano"], transition: "crossfade", gain: 0 }, { start: 6, end: 12, energy: 9, mood: "epic", styles: ["epic drums"], transition: "drop", gain: 0 }],
};
const forEvents = (events) => ({ ...PLAN, sfx: PLAN.sfx.map((s) => ({ ...s, event_id: { CUT: events.find((e) => e.time === 3), ICON: events.find((e) => e.type === "element"), LAST: events.find((e) => e.time === 10) }[s.event_id]?.id ?? null })) });

function setup(options = {}, settings = {}) {
  const host = createHost({ frameFile, ...options }), requests = [];
  globalThis.__sfxHost = host.modules;
  let used = 1000;
  globalThis.fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : null;
    requests.push({ url: String(url), body, headers: init.headers });
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
    if (url.includes("/v1/user/subscription")) return json({ character_count: used, character_limit: 100000, tier: "creator" });
    if (url.includes("/v1/sound-generation")) { used += 30; return options.eleven ? options.eleven(requests, json) : new Response(HIT); }
    if (url.includes("/v1/music")) { used += 500; return new Response(MUSIC); }
    if (url.includes("anthropic")) return json({ stop_reason: "end_turn", usage: { input_tokens: 9 }, content: [{ type: "thinking", thinking: "" }, { type: "text", text: JSON.stringify(forEvents(session.scan.events)) }] });
    throw new Error(`Unexpected request ${url}`);
  };
  const session = new Session({ settings: { ...DEFAULT_SETTINGS, goal: "custom", level: "pro", planner: "api", bestOfTwo: false, ...settings }, keys: { claude: "ck", eleven: "ek" }, report: options.report || (() => {}), isCancelled: options.isCancelled || (() => false) });
  return { host, session, requests };
}
export async function run(ctx, voiceTracks) {
  const seen = await Session.inspect();
  await ctx.session.analyse({ timeline: seen.timeline, voiceTracks: voiceTracks || seen.voiceTracks, notes: "" });
  const plan = await ctx.session.plan();
  return { plan, result: await ctx.session.generate(plan), placed: await ctx.session.place(plan) };
}
const itemsOf = (host, prefix) => host.audio.flatMap((t, track) => t.items.filter((i) => i.name.startsWith(prefix)).map((i) => ({ ...i, track })));
const audible = (host, item) => { const a = decodeWav(host.files.get(item.source.path)); return { ...landmarks(a.channels), length: a.channels[0].length / RATE }; };

for (const windows of [false, true]) {
  test(`whole run on ${windows ? "Windows" : "macOS"}: hits land on the events, existing audio is untouched`, async () => {
    const ctx = setup({ windows, voice: { name: "voice.wav", start: 0.5, end: 2 } });
    const { plan, result, placed } = await run(ctx);
    assert.deepEqual(result.failed, []);
    assert.deepEqual([placed.sounds, placed.music, result.spent > 0], [7, 1, true], "four planned, two subs and one riser added");
    const sfx = itemsOf(ctx.host, "sfx_"), hits = sfx.map((i) => i.start + audible(ctx.host, i).peak);
    for (const t of [3, 10]) assert.ok(hits.some((h) => Math.abs(h - t) < 0.02), `no hit at ${t}: ${hits}`);
    const pop = sfx.find((i) => i.name.includes("pop"));
    assert.ok(Math.abs(pop.start - 4.52) < 0.01 && audible(ctx.host, pop).onset < 0.03);
    assert.deepEqual(ctx.host.audio[0].items.map((i) => [i.name, i.start, i.end]), [["voice.wav", 0.5, 2]]);
    assert.ok(ctx.host.audio.some((t) => t.name === "SFX 1") && ctx.host.audio.some((t) => t.name === "Music 1"));
    // "impact" is used twice but generated once; the added layers need three recordings.
    assert.equal(ctx.requests.filter((r) => r.url.includes("sound-generation")).length, 6);
    assert.ok([...ctx.host.files.keys()].some((f) => f.includes(`Movies${ctx.host.sep}SFX Director${ctx.host.sep}Clips`)));
    assert.equal(plan.sfx.length, 7);
  });
}

test("requests match the providers' contracts", async () => {
  const ctx = setup();
  await run(ctx);
  const claude = ctx.requests.find((r) => r.url.includes("anthropic")), sfx = ctx.requests.find((r) => r.url.includes("sound-generation")), music = ctx.requests.find((r) => r.url.includes("/v1/music"));
  assert.equal(claude.headers["x-api-key"], "ck");
  assert.ok(claude.body.messages[0].content.filter((c) => c.type === "image").every((c) => c.source.data.startsWith("/9j/")));
  assert.ok(!("temperature" in claude.body) && claude.body.output_config.format.type === "json_schema");
  assert.equal(sfx.headers["xi-api-key"], "ek");
  assert.equal(sfx.body.model_id, "eleven_text_to_sound_v3");
  assert.deepEqual(music.body.composition_plan.chunks.map((c) => c.duration_ms), [6400, 5600], "the score turns in the middle of the dissolve");
});

test("a second run costs nothing and earlier sounds can be removed", async () => {
  const ctx = setup({ voice: { name: "voice.wav", start: 0.5, end: 2 } });
  await run(ctx);
  const { timeline } = await Session.inspect();
  assert.equal(await removeEarlier(timeline), 8);
  assert.deepEqual(ctx.host.audio.flatMap((t) => t.items.map((i) => i.name)), ["voice.wav"]);
  const before = ctx.requests.filter((r) => /sound-generation|music/.test(r.url)).length;
  await run(ctx);
  assert.equal(ctx.requests.filter((r) => /sound-generation|music/.test(r.url)).length, before);
});

test("In/Out range limits the work", async () => {
  const ctx = setup({ inOut: [2, 6] }, { scope: "inout" });
  await run(ctx);
  assert.ok(ctx.session.scan.events.every((e) => e.time >= 2 && e.time <= 6));
  assert.ok(ctx.host.log.frames < 90);
});

test("transcripts give speech ranges in sequence time", async () => {
  const ctx = setup({ voice: { name: "take.wav", start: 2, end: 8, inPoint: 10 }, transcript: { segments: [{ start: 11, duration: 1.5, words: [{ text: "مرحبا" }, { text: "بكم" }] }, { start: 30, duration: 2, words: [] }] } });
  const seen = await Session.inspect();
  assert.deepEqual(seen.voiceTracks, [0]);
  await ctx.session.analyse({ timeline: seen.timeline, voiceTracks: [0], notes: "" });
  assert.deepEqual(ctx.session.speech, [{ start: 3, end: 4.5, text: "مرحبا بكم" }]);
});

test("Claude Code hand-off: a wrong plan is explained, a right one is used", async () => {
  const stages = [], ctx = setup({ report: (stage, f, data) => stages.push({ stage, data }) }, { planner: "code", level: "medium" });
  const { host, session } = ctx, seen = await Session.inspect();
  await session.analyse({ timeline: seen.timeline, voiceTracks: [], notes: "" });
  const pending = session.plan(), dir = `${host.home}/SFX Director/job/`;
  while (!stages.some((s) => s.stage === "waiting")) await new Promise((r) => setTimeout(r, 20));
  const request = new TextDecoder().decode(host.files.get(`${dir}request.md`)), id = request.match(/^job_id: (\S+)/)[1];
  const names = [...request.matchAll(/job\/frames\/(\S+)/g)].map((m) => m[1]);
  assert.ok(names.length > 5 && names.every((n) => host.files.has(`${dir}frames/${n}`)));
  assert.match(new TextDecoder().decode(host.files.get(`${host.home}/SFX Director/.claude/skills/sfx/SKILL.md`)), /^---\nname: sfx/);
  const put = (o) => host.files.set(`${dir}plan.json`, new TextEncoder().encode(JSON.stringify(o)));
  put({ job_id: "old", sfx: [] });
  while (!stages.some((s) => s.data && s.data.rejected)) await new Promise((r) => setTimeout(r, 50));
  assert.match(new TextDecoder().decode(host.files.get(`${dir}errors.md`)), /job_id must be/);
  put({ job_id: id, ...forEvents(session.scan.events) });
  const plan = await pending;
  assert.equal(plan.music.length, 1);
  assert.equal(ctx.requests.length, 0, "nothing is sent to any API");
});

test("one failed sound does not lose the others; account errors stop the run", async () => {
  const partial = setup({ eleven: (r, json) => (r[r.length - 1].body.text.startsWith("pop") ? json({ detail: { status: "invalid", message: "bad prompt" } }, 400) : new Response(HIT)) });
  const { result, placed } = await run(partial);
  assert.deepEqual([result.failed.length, placed.sounds], [1, 7]);
  const quota = setup({ eleven: (r, json) => json({ detail: { status: "quota_exceeded", message: "no credits" } }, 401) });
  await assert.rejects(run(quota), (e) => e.code === "ELEVEN_QUOTA" && e.detail === "no credits");
  assert.equal(itemsOf(quota.host, "sfx_").length, 0);
});

test("cancelling leaves the timeline alone", async () => {
  let stop = false;
  const ctx = setup({ isCancelled: () => stop, report: (s) => { if (s === "sfx") stop = true; } });
  await assert.rejects(run(ctx), (e) => e.code === "CANCELLED");
  assert.equal(itemsOf(ctx.host, "sfx_").length, 0);
});

test("editing a placed clip keeps its hit in place, again and again", async () => {
  const ctx = setup();
  await run(ctx);
  const { host } = ctx, find = () => itemsOf(host, "sfx_").find((i) => !/sub|riser/.test(i.name) && Math.abs(i.start + audible(host, i).peak - 10) < 0.03);
  const select = () => host.audio.forEach((t) => t.items.forEach((i) => (i.selected = i.name === find().name)));
  const total = itemsOf(host, "sfx_").length;
  select();
  let clip = await loadSelectedClip();
  assert.equal(clip.settings.preset, "trailer");
  for (const change of [{ fx: { speed: 0.6 } }, { fx: { speed: 1.6 }, gain: -3 }, { preset: "hall", intensity: 100, fadeIn: 0.05 }]) {
    clip = await applyToClip(clip, { ...clip.settings, ...change });
    assert.ok(find(), `${JSON.stringify(change)}: ${itemsOf(host, "sfx_").map((i) => `${i.name.split("_").slice(2)} T${i.track} ${i.start.toFixed(3)}+${audible(host, i).peak.toFixed(3)} of ${(i.end - i.start).toFixed(2)}`)}`);
    assert.equal(itemsOf(host, "sfx_").length, total, "no leftovers of the old clip");
  }
  select();
  const again = await loadSelectedClip();
  assert.equal(again.settings.preset, "hall");
  await applyToClip(again, { ...again.settings, preset: "none" });
  assert.ok(find(), "still aligned after reloading from the timeline");
});

test("the user's own clip can be processed, inside its neighbours", async () => {
  const host = createHost({ frameFile, voice: { name: "mine.mp3", start: 1, end: 2, inPoint: 0.25 } });
  globalThis.__sfxHost = host.modules;
  host.files.set(`${host.home}/Movies/mine.mp3`, new Uint8Array(HIT));
  host.audio[0].items[0].selected = true;
  const next = host.audio[0].items[0];
  host.audio[0].items.push(Object.assign(Object.create(Object.getPrototypeOf(next)), next, { name: "next.wav", start: 2.52, end: 4, selected: false }));
  const clip = await loadSelectedClip();
  assert.ok(Math.abs(clip.stereo[0].length / RATE - 1) < 0.001);
  assert.ok(renderEdit(clip, { ...clip.settings, preset: "hall" })[0].length > RATE);
  await applyToClip(clip, { ...clip.settings, preset: "hall" });
  const [edited, neighbour] = host.audio[0].items;
  assert.ok(edited.name.startsWith("edit_") && edited.start === 1 && Math.abs(edited.end - 2.52) < 0.001);
  assert.deepEqual([neighbour.name, neighbour.start, neighbour.end], ["next.wav", 2.52, 4]);
});

test("clear errors instead of silent failure", async () => {
  const host = createHost({ frameFile });
  globalThis.__sfxHost = host.modules;
  await assert.rejects(loadSelectedClip(), (e) => e.code === "NO_CLIP_SELECTED");
  host.project.getActiveSequence = async () => null;
  await assert.rejects(Session.inspect(), (e) => e.code === "NO_SEQUENCE");
});

test("credit estimate counts unique sounds", () => {
  const item = (p) => ({ enabled: true, prompt: p, reuseKey: p, duration: 2 });
  const e = estimateCredits({ sfx: [item("a"), item("a"), item("b")], music: [] }, DEFAULT_SETTINGS);
  assert.deepEqual([e.sounds, e.sfxSeconds, e.sfxCredits, e.measured], [2, 4, 80, false]);
});

test("hits are sample-accurate although Premiere snaps clips to frames", async () => {
  const ctx = setup();
  await run(ctx);
  const planned = itemsOf(ctx.host, "sfx_").filter((i) => /impact/.test(i.name));
  assert.equal(planned.length, 2);
  for (const i of planned) {
    assert.ok(Math.abs(i.start * 25 - Math.round(i.start * 25)) < 1e-6, "on a frame");
    const at = i.start + audible(ctx.host, i).peak;
    assert.ok(Math.min(Math.abs(at - 3), Math.abs(at - 10)) < 0.006, `hit at ${at}`);
  }
});

test("Stop works while sounds are being processed", async () => {
  let stop = false;
  const ctx = setup({ isCancelled: () => stop });
  const seen = await Session.inspect();
  await ctx.session.analyse({ timeline: seen.timeline, voiceTracks: [], notes: "" });
  const plan = await ctx.session.plan();
  await ctx.session.generate(plan);
  setTimeout(() => (stop = true), 20); // fires only if processing yields
  await assert.rejects(ctx.session.place(plan), (e) => e.code === "CANCELLED");
  assert.equal(itemsOf(ctx.host, "sfx_").length, 0);
});
