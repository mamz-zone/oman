import test from "node:test";
import assert from "node:assert/strict";
import { alignMusic, apart, climax, noteStarts, portrait, resize, SAME_SOUND, trimAround } from "../src/core/sync.js";
import { RATE } from "../src/core/dsp.js";

let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour = 1) => { let y = 0; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => (y += colour * (rnd() - y)) * level(i / RATE)); return [x, x.slice()]; };
/** Piano-like notes at given times over a soft pad. */
const music = (times, seconds) => {
  const x = new Float32Array(seconds * RATE), scale = [220, 261.6, 329.6, 392, 440, 523.3];
  times.forEach((t, k) => { const f = scale[(k * 5) % 6]; for (let i = 0; i < 2.5 * RATE && t * RATE + i < x.length; i++) { const s = i / RATE; x[Math.round(t * RATE) + i] += 0.2 * Math.exp(-s * 2.2) * Math.min(1, s * 250) * (Math.sin(2 * Math.PI * f * s) + 0.4 * Math.sin(4 * Math.PI * f * s)); } });
  for (let i = 0; i < x.length; i++) x[i] += 0.02 * Math.sin((2 * Math.PI * 110 * i) / RATE) + 0.015 * Math.sin((2 * Math.PI * 164.8 * i) / RATE);
  return [x, x.slice()];
};

test("the moment of a riser is the end of its climb, of a whoosh its middle", () => {
  const riser = noise(6, (t) => (t < 4.2 ? 0.5 * (t / 4.2) ** 2 : 0.5 * Math.exp(-(t - 4.2) * 14)));
  assert.ok(Math.abs(climax(riser, "riser") - 4.2) < 0.05, `${climax(riser, "riser")}`);
  for (const c of [0.8, 1.5, 2.1]) { const w = noise(3, (t) => 0.5 * Math.exp(-(((t - c) / 0.35) ** 2))); assert.ok(Math.abs(climax(w, "whoosh") - c) < 0.05, `${climax(w, "whoosh")} for ${c}`); }
  const { trimStart, trimEnd } = trimAround(riser, { category: "riser", lead: 3, tail: 0.3 });
  assert.ok(Math.abs(trimStart - 1.2) < 0.06 && Math.abs(6 - trimEnd - 4.5) < 0.06);
});

test("two takes of one sound are recognised as the same, different sounds are not", () => {
  const a = () => noise(2.5, (t) => Math.sin((Math.PI * t) / 2.5) ** 2 * 0.4, 0.3), dark = noise(2.5, (t) => Math.sin((Math.PI * t) / 2.5) ** 2 * 0.4, 0.03), late = noise(2.5, (t) => 0.4 * (t / 2.5) ** 4, 0.3);
  assert.ok(apart(portrait(a()), portrait(a())) < SAME_SOUND / 2, `${apart(portrait(a()), portrait(a()))}`);
  for (const x of [dark, late]) assert.ok(apart(portrait(a()), portrait(x)) > SAME_SOUND, `${apart(portrait(a()), portrait(x))}`);
});

test("notes are found where they start", () => {
  const times = [1, 1.8, 2.7, 3.5, 4.6], found = noteStarts(music(times, 7));
  for (const t of times) assert.ok(found.some((n) => Math.abs(n.time - t) < 0.02), `${t}: ${found.map((n) => n.time)}`);
});

test("the note nearest each scene change moves exactly onto it; length and sound stay", async () => {
  const times = Array.from({ length: 48 }, (_, i) => 0.4 + i * 0.82), song = music(times, 40), targets = [6.2, 13.05, 21.3, 29.9, 34.1];
  const { channels, anchors, moved } = await alignMusic(song, targets);
  assert.equal(channels[0].length, song[0].length);
  assert.ok(moved >= 3, `${moved} moved`);
  const after = noteStarts(channels);
  for (const a of anchors) assert.ok(after.some((n) => Math.abs(n.time - a.target) < 0.015), `no note at ${a.target}`);
  // No clicks at the joins: no step larger than the music itself makes.
  const jump = (x) => { let m = 0; for (let i = 2; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return m; };
  assert.ok(jump(channels[0]) < jump(song[0]) * 1.5, `${jump(channels[0])} ${jump(song[0])}`);
});

test("music without a usable note, or already in time, is left exactly as it was", async () => {
  const song = music([1, 3, 5, 7, 9], 12);
  assert.equal((await alignMusic(song, [3, 7])).channels, song);
  assert.equal((await alignMusic(song, [4, 6])).channels, song);
  // Early in a short piece the whole opening moves with its note.
  const { channels, anchors } = await alignMusic(song, [3.3]);
  assert.ok(anchors.length === 1 && channels[0].length === song[0].length && noteStarts(channels).some((n) => Math.abs(n.time - 3.3) < 0.015) && noteStarts(channels).some((n) => Math.abs(n.time - 1.3) < 0.03));
});

test("resizing gives the exact length without drifting in level", () => {
  const song = music(Array.from({ length: 24 }, (_, i) => 0.3 + i * 0.8), 20), rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  for (const d of [-0.5, -0.11, 0.003, 0.2, 0.55]) { const y = resize(song, song[0].length + Math.round(d * RATE)); assert.equal(y[0].length, song[0].length + Math.round(d * RATE)); assert.ok(Math.abs(20 * Math.log10(rms(y[0]) / rms(song[0]))) < 0.4); }
});
