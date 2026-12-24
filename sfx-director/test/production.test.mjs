import test from "node:test";
import assert from "node:assert/strict";
import { RATE, dbToGain, gainToDb, peakOf } from "../src/core/dsp.js";
import { TARGETS, loudness } from "../src/core/loudness.js";
import { busGains, layerHeroMoments, scoreTake, varyRepeats } from "../src/core/production.js";
import { alignToFrames, buildMusic, renderSfx } from "../src/core/mix.js";
import { describeFile, shortlist, similarity } from "../src/core/bank.js";
import { bestFormat } from "../src/services/elevenlabs.js";
import { CATEGORIES } from "../src/core/levels.js";

let seed = 5;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const make = (seconds, f) => { const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE)); return [x, x.slice()]; };
const hit = (amp = 0.3) => make(2, (t) => (t < 0.01 ? 0 : amp * rand() * Math.exp(-(t - 0.01) * 6) + amp * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-(t - 0.01) * 4)));
const item = (over = {}) => ({ time: 5, sync: "peak", category: "impact", preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0, fadeOut: 0.1, duration: 2, importance: 5, enabled: true, reuseKey: "k", prompt: "p", ...over });

test("loudness matches the broadcast standard", () => {
  const tone = make(2, (t) => dbToGain(-20) * Math.sin(2 * Math.PI * 997 * t));
  assert.ok(Math.abs(loudness(tone) + 20) < 0.1, `${loudness(tone)}`);
  assert.ok(Math.abs(loudness([tone[0], new Float32Array(tone[0].length)]) + 23.01) < 0.1);
});

test("a quiet recording and a loud one end up equally strong", () => {
  const level = (amp) => loudness(renderSfx(hit(amp), item()).channels);
  assert.ok(Math.abs(level(0.02) - level(0.6)) < 1, `${level(0.02)} vs ${level(0.6)}`);
});

test("Pro is far stronger than version 1.0, never clips, and power settings step up", () => {
  const at = (power, category = "impact") => renderSfx(hit(), item({ category }), { power }).channels;
  const natural = loudness(at("natural")), strong = loudness(at("strong")), huge = loudness(at("huge"));
  assert.ok(natural < strong && strong < huge, `${natural} ${strong} ${huge}`);
  assert.ok(strong > -13.5 && strong < -9, `${strong}`);
  for (const category of CATEGORIES) assert.ok(peakOf(at("huge", category)) <= dbToGain(-1) + 1e-3, category);
  assert.ok(TARGETS.impact.target - TARGETS.ui.target >= 6 && TARGETS.ui.target - TARGETS.ambience.target >= 6);
});

test("major hits get a sub on the hit and a riser that ends on it", () => {
  const heroes = [item({ time: 6, importance: 9 }), item({ time: 7, importance: 9 }), item({ time: 14, importance: 8 }), item({ time: 20, importance: 5 })];
  const out = layerHeroMoments(heroes, { start: 0, speech: [{ start: 11, end: 13.5 }], language: "ar" }), added = out.filter((s) => s.layer);
  assert.deepEqual(added.map((s) => [s.category, s.time, s.sync]), [["sub", 6, "peak"], ["riser", 6, "end"], ["sub", 14, "peak"]], "no second pair close by, no riser under speech, none for a minor hit");
  const again = layerHeroMoments([...heroes, item({ category: "sub", time: 6.05 }), item({ category: "riser", time: 6 })], { start: 0, speech: [], language: "en" });
  assert.ok(!again.some((s) => s.layer && s.time === 6), "what Claude planned is not doubled");
});

test("repeats are varied, first use is untouched", () => {
  const out = varyRepeats([item({ category: "pop" }), item({ category: "pop" }), item({ category: "pop" })]);
  assert.equal(out[0].fx, undefined);
  assert.ok(out[1].fx.pitch !== 0 && out[1].fx.pitch !== out[2].fx.pitch);
});

test("the better take wins", () => {
  const ask = { category: "impact", duration: 2 };
  const late = make(2, (t) => (t < 1.2 ? 0 : 0.3 * rand())), crushed = make(2, () => (rand() > 0 ? 1 : -1)), silent = make(2, () => 0);
  for (const bad of [late, crushed, silent]) assert.ok(scoreTake(hit(), ask) > scoreTake(bad, ask));
});

test("layers that add up past full scale come down together, others are untouched", async () => {
  const loud = () => make(1, (t) => 0.85 * Math.sin(2 * Math.PI * 100 * t));
  const clips = [{ start: 0, channels: loud() }, { start: 0.2, channels: loud() }, { start: 5, channels: loud() }], gains = await busGains(clips);
  assert.ok(gains[0] < 0.8 && gains[1] < 0.8 && gains[2] === 1);
  assert.ok(gainToDb(gains[0]) > -5.5, "no more than the overload itself");
  const under = await busGains([{ start: 0, channels: loud() }, { start: 0, channels: loud(), fixed: true }]);
  assert.ok(under[0] < 1 && under[1] === 1, "music keeps its level, the effect gives way");
});

test("music makes room for hits and stops before a drop", async () => {
  const sections = [{ id: "M1", start: 0, end: 6, energy: 5, styles: ["a"], transition: "crossfade", gain: 0 }, { id: "M2", start: 6, end: 12, energy: 9, styles: ["b"], transition: "drop", gain: 0 }];
  const [score] = await buildMusic(sections, { score: make(12, () => 0.3 * rand()) }, { hits: [9], dropGaps: true });
  const level = (a, b) => { let s = 0; for (let i = Math.round(a * RATE); i < b * RATE; i++) s += score.channels[0][i] ** 2; return 10 * Math.log10(s / ((b - a) * RATE) + 1e-12); };
  assert.ok(level(5.8, 5.98) < level(4, 5) - 30, `silence before the drop: ${level(5.8, 5.98)} vs ${level(4, 5)}`);
  assert.ok(level(6.02, 6.2) > level(4, 5) + 2, `full force straight after: ${level(6.02, 6.2)} vs ${level(4, 5)}`);
  assert.ok(level(9.02, 9.12) < level(8, 8.8) - 4 && Math.abs(level(9.8, 9.95) - level(8, 8.8)) < 0.6);
});

test("travelling pan moves from side to side", () => {
  const { channels: [l, r] } = renderSfx(make(1, () => 0.2 * rand()), item({ category: "foley", sync: "start", pan: -1, panEnd: 1 }), { power: "natural" });
  const e = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return s; };
  assert.ok(e(l, 500, 6000) > e(r, 500, 6000) * 20 && e(r, 40000, 46000) > e(l, 40000, 46000) * 5);
});

test("library descriptions and matching", () => {
  assert.equal(describeFile("ElevenLabs_2026-01-02T10_11_12_Deep_cinematic_boom.mp3"), "Deep cinematic boom");
  assert.ok(similarity("fast airy whoosh, clean", "Airy fast swoosh") > 0.9);
  assert.ok(similarity("glass click", "deep trailer impact") === 0);
  const many = Array.from({ length: 900 }, (_, i) => ({ id: `${i}`, description: i < 800 ? `whoosh ${"abcdefgh"[i % 8]}x` : `glitch ${i}` }));
  const short = shortlist(many, 100);
  assert.ok(short.length === 100 && short.some((s) => s.description.startsWith("glitch")));
});

test("format follows the plan", () => assert.deepEqual(["free", "starter", "creator", "pro", "scale", "growing_business", undefined].map(bestFormat), ["mp3_44100_128", "mp3_44100_128", "mp3_44100_192", "wav_48000", "wav_48000", "wav_48000", "mp3_44100_128"]));

test("frame alignment keeps the sound on its exact sample and covers whole frames", () => {
  for (const fps of [23.976, 25, 29.97, 59.94]) for (const start of [0, 1, 2.3456, 71.0007]) {
    const x = new Float32Array(10001);
    x[0] = 1;
    const r = alignToFrames([x, x], start, fps);
    assert.ok(Number.isInteger(r.frame) && r.start <= start + 1e-4 && start - r.start < 1 / fps + 1e-4);
    assert.ok(Math.abs(r.start + r.channels[0].indexOf(1) / RATE - start) < 2 / RATE, `${fps} ${start}`);
    const kept = Math.floor((r.channels[0].length / RATE) * fps + 1e-6) / fps;
    assert.ok(r.start + kept >= start + x.length / RATE - 1e-4, "the tail survives Premiere's cut to whole frames");
  }
});
