import test from "node:test";
import assert from "node:assert/strict";
import { normalizePlan, normalizeMusic, mergePlans, generationJobs, splitWindows } from "../src/core/plan.js";
import { buildMusic, duck, loopTo, packTracks, renderSfx } from "../src/core/mix.js";
import { landmarks, RATE } from "../src/core/dsp.js";
import { compositionPlan } from "../src/services/elevenlabs.js";
import { resolveDesign } from "../src/core/types.js";
import { PLAN_SCHEMA, buildBrief } from "../src/core/prompts.js";
import { fromUtf8, toBase64 } from "../src/services/bytes.js";

const events = [{ id: "E1", time: 3, abrupt: true, type: "cut", strength: 1, endTime: 3 }, { id: "E2", time: 4.52, abrupt: true, type: "element", strength: 0.03, endTime: 4.52 }];
const ctx = (over = {}) => ({ level: "pro", start: 0, end: 12, fps: 25, events, speech: [], ...over });
const sound = (over = {}) => ({ event_id: "E1", time: 2.7, sync: "peak", category: "whoosh", label: "x", reason: "", prompt: "airy whoosh", reuse_key: "w", duration: 1, gain: -10, pan: 0, preset: "none", intensity: 50, fade_in: 0, fade_out: 0.1, importance: 5, ...over });
const section = (start, end, energy, over = {}) => ({ start, end, energy, mood: "m", styles: [`style ${energy}`], transition: "crossfade", gain: 0, ...over });
const noise = (seconds, f = () => 0.4) => { let s = 9; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => (((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1) * f(i / RATE)); return [x, x.slice()]; };
const rms = (x, a, b) => { let s = 0; for (let i = Math.round(a * RATE); i < Math.round(b * RATE); i++) s += x[i] ** 2; return Math.sqrt(s / ((b - a) * RATE)); };

test("times come from measured events, not from the planner", () => {
  const { sfx } = normalizePlan({ sfx: [sound()], music: [] }, ctx());
  assert.equal(sfx[0].time, 3);
});
test("hostile or broken values are bounded", () => {
  const { sfx } = normalizePlan({ sfx: [sound({ gain: 900, pan: "left", duration: -4, preset: "../x", intensity: NaN, event_id: "E99", time: 5.013 }), sound({ prompt: "" }), sound({ event_id: null, time: 400 }), sound({ event_id: null, time: "1" })] }, ctx());
  assert.equal(sfx.length, 1);
  assert.deepEqual([sfx[0].gain, sfx[0].pan, sfx[0].duration, sfx[0].preset, sfx[0].time], [8, 0, 0.5, "none", 5]);
  assert.throws(() => normalizePlan({ hello: 1 }, ctx()), /PLAN_INVALID/);
  assert.throws(() => normalizePlan(null, ctx()), /PLAN_INVALID/);
});
test("empty or foreign entries are skipped, the rest of the plan survives", () => {
  const raw = { sfx: [null, "x", 3, sound()], scenes: [null, 5], music: [undefined, section(0, 12, 5), null] };
  const plan = normalizePlan(raw, ctx());
  assert.deepEqual([plan.sfx.length, plan.scenes.length, plan.music.length], [1, 0, 1]);
});
test("ambience never runs past the range", () => {
  const { sfx } = normalizePlan({ sfx: [sound({ event_id: null, time: 9, category: "ambience", duration: 600 })] }, ctx());
  assert.equal(sfx[0].duration, 3);
});
test("level limits density and layers, keeping the most important", () => {
  const many = Array.from({ length: 60 }, (_, i) => sound({ event_id: null, time: (i % 24) / 2, importance: i % 10, prompt: `p${i}`, reuse_key: `k${i}` }));
  const count = (level) => normalizePlan({ sfx: many }, ctx({ level })).sfx.length;
  assert.ok(count("simple") === 2 && count("simple") < count("medium") && count("medium") < count("pro"));
  const stack = [9, 8, 7, 6].map((importance) => sound({ importance, prompt: `p${importance}` }));
  assert.equal(normalizePlan({ sfx: [...stack, sound({ importance: 5, prompt: "p5" })] }, ctx()).sfx.length, 4, "four layers at most");
  assert.deepEqual(normalizePlan({ sfx: stack }, ctx({ level: "medium" })).sfx.map((s) => s.importance), [9, 8]);
  assert.equal(normalizePlan({ sfx: stack }, ctx({ level: "simple" })).sfx.length, 1);
});
test("sounds under speech are lowered", () => {
  const at = (speech) => normalizePlan({ sfx: [sound()] }, ctx({ speech })).sfx[0].gain;
  assert.equal(at([]) - at([{ start: 2, end: 4 }]), 4);
});
test("music follows the level", () => {
  const raw = [section(0, 4, 2), section(4.01, 8, 9, { transition: "drop" }), section(8, 11, 3)];
  assert.deepEqual(normalizeMusic(raw, ctx({ level: "simple" })), []);
  const one = normalizeMusic(raw, ctx({ level: "medium" }));
  assert.deepEqual([one.length, one[0].start, one[0].end], [1, 0, 12]);
  const many = normalizeMusic(raw, ctx());
  assert.deepEqual(many.map((s) => [s.start, s.end]), [[0, 4], [4, 8], [8, 12]]);
});
test("windows merge into one continuous score", () => {
  const a = normalizePlan({ sfx: [sound()], music: [section(0, 12, 5)] }, ctx({ level: "medium" }));
  const b = normalizePlan({ sfx: [], music: [section(12, 24, 6)] }, ctx({ level: "medium", start: 12, end: 24 }));
  const plan = mergePlans([a, b], "medium");
  assert.deepEqual([plan.music.length, plan.music[0].end, plan.sfx[0].id], [1, 24, "S1"]);
  const windows = splitWindows([{ time: 43, abrupt: true }], 0, 200, "pro");
  assert.equal(windows[0].end, 43);
  assert.equal(windows[windows.length - 1].end, 200);
  windows.slice(1).forEach((w, i) => assert.equal(w.start, windows[i].end));
});
test("identical sounds are paid for once", () => {
  const { sfx } = normalizePlan({ sfx: [sound(), sound({ event_id: "E2" }), sound({ event_id: null, time: 8, prompt: "other", reuse_key: "o" })] }, ctx());
  assert.equal(generationJobs(sfx).length, 2);
  sfx.forEach((s) => (s.enabled = false));
  assert.equal(generationJobs(sfx).length, 0);
});

test("the hit of an impact, not its file start, lands on the event", () => {
  const stereo = noise(2, (t) => (t < 0.3 ? 0 : t < 0.9 ? 0.05 : t < 1.1 ? 0.9 : 0.05));
  const item = { ...normalizePlan({ sfx: [sound()] }, ctx()).sfx[0], audio: stereo };
  const r = renderSfx(stereo, item);
  assert.ok(Math.abs(r.start + landmarks(r.channels).peak - 3) < 0.012);
  const end = renderSfx(stereo, { ...item, sync: "end", fadeOut: 0 });
  assert.ok(Math.abs(end.start + landmarks(end.channels).end - 3) < 0.012);
  const start = renderSfx(stereo, { ...item, sync: "start" });
  assert.ok(start.start === 3 && landmarks(start.channels).onset < 0.02, "leading silence is removed");
  const early = renderSfx(stereo, { ...item, time: 0.2 });
  assert.ok(early.start === 0 && early.lead < 0 && Math.abs(landmarks(early.channels).peak - 0.2) < 0.012, "hit stays put at the sequence start");
  assert.throws(() => renderSfx([new Float32Array(9000), new Float32Array(9000)], item), /SILENT/);
});
test("overlapping sounds go to separate lanes", () => {
  const lanes = packTracks([{ start: 0, duration: 2 }, { start: 1, duration: 2 }, { start: 2, duration: 1 }, { start: 3, duration: 1 }]).map((c) => c.lane);
  assert.deepEqual(lanes, [0, 1, 0, 0]);
});
test("looped ambience is seamless", () => {
  const [l] = loopTo(noise(5), 14);
  assert.equal(l.length, 14 * RATE);
  for (let t = 0; t < 13.5; t += 0.5) assert.ok(Math.abs(rms(l, t, t + 0.5) - rms(l, 1, 3)) < 0.03, `level at ${t}`);
});
test("music dips under speech and recovers", () => {
  const x = noise(10);
  duck(x, 100, [{ start: 103, end: 105 }], -12);
  const open = rms(x[0], 0, 2), under = rms(x[0], 3.2, 4.8), after = rms(x[0], 7, 9);
  assert.ok(Math.abs(20 * Math.log10(under / open) + 12) < 0.5 && Math.abs(after / open - 1) < 0.05);
});
test("separate tracks crossfade; one score follows section levels", async () => {
  const sections = [{ ...section(0, 6, 2), id: "M1" }, { ...section(6, 12, 9), id: "M2" }];
  const [a, b] = await buildMusic(sections, { M1: noise(9), M2: noise(9) }, {});
  assert.deepEqual([a.track, b.track, b.start], [0, 1, 5]);
  assert.ok(Math.abs(a.start + a.duration - 7) < 0.01 && Math.abs(b.start + b.duration - 12) < 0.01);
  const [score] = await buildMusic(sections, { score: noise(12.4) }, {});
  assert.ok(Math.abs(score.duration - 12) < 0.01);
  const step = 20 * Math.log10(rms(score.channels[0], 7.5, 9.5) / rms(score.channels[0], 2, 4));
  assert.ok(Math.abs(step - 7.7) < 0.6, `${step} dB`);
});
test("composition plan keeps the edit's exact length within API limits", () => {
  const { chunks } = compositionPlan([section(0, 7.48, 2), section(7.48, 250.48, 9, { transition: "drop" })]);
  assert.equal(chunks.reduce((s, c) => s + c.duration_ms, 0), 250480);
  assert.ok(chunks.every((c) => c.duration_ms >= 3000 && c.duration_ms <= 120000));
});
test("schema is strict and the brief carries the events", () => {
  const walk = (s) => { if (s.type === "object") { assert.equal(s.additionalProperties, false); assert.deepEqual(s.required, Object.keys(s.properties)); Object.values(s.properties).forEach(walk); } else if (s.items) walk(s.items); };
  walk(PLAN_SCHEMA);
  const brief = buildBrief({ level: "pro", design: resolveDesign({ level: "pro", type: "ads" }), language: "ar", start: 0, end: 12, sequence: "إعلان", width: 1920, height: 1080, fps: 25, events, energy: [1], clips: [], audio: [], speech: [], frames: [] });
  assert.match(brief, /E2: element at 4\.52s/);
});
test("text and base64 helpers match Node", () => {
  const s = "مؤثر ✓ 🎬 abc";
  assert.equal(fromUtf8(new Uint8Array(Buffer.from(s))), s);
  for (const n of [0, 1, 2, 3, 9000]) { const b = new Uint8Array(n).map((_, i) => i * 7); assert.equal(toBase64(b), Buffer.from(b).toString("base64")); }
});
