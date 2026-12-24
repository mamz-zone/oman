import test from "node:test";
import assert from "node:assert/strict";
import { craftPrompt, MAX_PROMPT } from "../src/core/craft.js";
import { ease, isolate, listen, steady, steepest, GENTLE_RISE } from "../src/core/listen.js";
import { buildMusic, renderSfx, seatInMusic } from "../src/core/mix.js";
import { loudness } from "../src/core/loudness.js";
import { RATE, landmarks } from "../src/core/dsp.js";
import { readFilm } from "../src/core/film.js";
import { barError, fitTempo, unifyScore } from "../src/core/score.js";
import { normalizePlan } from "../src/core/plan.js";
import { levelSettings, resolveDesign, typeSettings } from "../src/core/types.js";

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const sound = (seconds, level) => { const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => rnd() * level(i / RATE)); return [x, x.slice()]; };
const slam = () => sound(3, (t) => (t < 0.5 ? 0.0005 : 0.8 * Math.exp(-(t - 0.5) * 3)));
const swell = () => sound(4, (t) => 0.3 * Math.sin((Math.PI * t) / 4) ** 2);

test("a sudden sound is heard as sudden, and can be turned into a swell", () => {
  const ask = { category: "whoosh", duration: 3, gentle: true };
  assert.deepEqual(listen(slam(), ask).reasons, ["sudden"]);
  assert.ok(listen(swell(), ask).ok && listen(slam(), { ...ask, gentle: false }).ok);
  assert.ok(steepest(slam()) > 25 && steepest(ease(slam())) <= GENTLE_RISE, `${steepest(ease(slam()))}`);
});

test("whatever ElevenLabs returns, a gentle sound never starts suddenly in the mix", () => {
  for (const [name, make] of Object.entries({ slam, swell, click: () => sound(2, (t) => (t > 1 && t < 1.03 ? 0.9 : 0.01)), double: () => sound(3, (t) => (t % 1 < 0.1 ? 0.9 : 0.002)), wall: () => sound(3, () => 0.6) })) {
    for (const category of ["whoosh", "riser", "foley", "ambience"]) {
      const item = { time: 20, sync: "peak", category, preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0.3, fadeOut: 0.5, duration: 3, gentle: true };
      const r = renderSfx(make(), item, { power: "huge" });
      assert.ok(steepest(r.channels) < 13, `${name} as ${category}: ${steepest(r.channels).toFixed(1)} dB`);
      assert.ok(loudness(r.channels, 0.4) < -24, "and stays quiet even at the strongest setting");
    }
  }
});

test("a series of clicks becomes one click", () => {
  const three = sound(2, (t) => ([0.2, 0.9, 1.5].some((s) => t >= s && t < s + 0.06) ? (t > 0.8 && t < 1 ? 0.9 : 0.4) : 0));
  assert.deepEqual(listen(three, { category: "pop", duration: 1 }).reasons, ["several"]);
  const { trimStart, trimEnd } = isolate(three, "pop"), kept = three.map((c) => c.slice(trimStart * RATE, c.length - trimEnd * RATE));
  assert.ok(isolate(kept, "pop") === null && trimStart > 0.85 && trimStart < 0.9 && 2 - trimEnd < 1.5);
});

test("effects in quiet scenes sit under the music that plays there", () => {
  const item = { category: "whoosh", gentle: true, gain: 0 }, music = [{ start: 0, channels: sound(20, (t) => (t < 10 ? 0.05 : 0.2)) }];
  const at = (start) => ({ item, start, duration: 3, channels: sound(3, () => 0.15) }), [quiet, full] = seatInMusic([at(3), at(14)], music);
  assert.ok(Math.abs(full - quiet - 12) < 1 && quiet < -5, `${quiet} ${full}`);
});

test("quiet music may grow but not jump", async () => {
  const piece = sound(30, (t) => (t > 12 && t < 12.6 ? 0.8 : 0.04 + t * 0.002)), sections = [{ id: "M1", start: 0, end: 30, energy: 4, gain: 0, transition: "crossfade", gentle: true }];
  const jump = ([x]) => { const at = (a, b) => 10 * Math.log10(x.slice(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0) / ((b - a) * RATE)); return at(12.1, 12.5) - at(9, 11.8); };
  const [calm] = await buildMusic(sections, { score: piece.map((c) => c.slice()) }), [free] = await buildMusic([{ ...sections[0], gentle: false }], { score: piece.map((c) => c.slice()) });
  assert.ok(jump(free.channels) > 15 && jump(calm.channels) < 7, `${jump(free.channels)} to ${jump(calm.channels)}`);
  const grows = steady(sound(30, (t) => 0.02 + t * 0.006), 0, () => true), rms = (a) => Math.sqrt(grows[0].slice(a * RATE, (a + 1) * RATE).reduce((s, v) => s + v * v, 0) / RATE);
  assert.ok(rms(28) / rms(2) > 4, "slow growth is untouched");
});

test("prompts lose hard words in quiet scenes and never exceed the limit", () => {
  const p = craftPrompt("Massive punchy trailer whoosh with sharp metallic whip crack, epic boom", "whoosh", true);
  assert.ok(!/punchy|trailer|sharp|whip|crack|boom|epic|massive/i.test(p), p);
  const good = "Long breath of warm desert air moving past a silk curtain";
  assert.ok(craftPrompt(good, "whoosh", true).startsWith(good) && craftPrompt("Punchy steel slam", "impact", false).startsWith("Punchy steel slam"));
  assert.ok(craftPrompt("stone and dust ".repeat(60), "impact", false).length <= MAX_PROMPT);
});

test("one tempo whose bars meet the chapter changes, one key, one set of instruments", () => {
  const points = [19.2, 48.6, 90.4], bpm = fitTempo(72, points);
  assert.ok(barError(bpm, points) < barError(72, points) && Math.abs(bpm - 72) <= 6);
  const sections = [[0, 19.2], [19.2, 48.6]].map(([start, end]) => ({ start, end, styles: ["sparse piano", "120 BPM", "C minor"] }));
  unifyScore(sections, { key: "D major", bpm: 72, palette: ["felt piano", "solo cello"] }, true);
  for (const s of sections) assert.ok(s.styles.includes("D major") && s.styles.includes("solo cello") && !s.styles.some((x) => /120|C minor/.test(x)));
});

// A film in three parts: 60 s of long quiet shots in three places, 20 s of graphics, 20 s of fast cutting.
const frame = (r, g, b, extra = 0) => { const cells = new Float32Array(32 * 18 * 3); for (let i = 0; i < 576; i++) { const v = ((i * 7919) % 97) / 3 + ((i + extra) % 5); cells.set([r + v, g + v, b + v], i * 3); } return { cells, luma: 0.21 * r + 0.72 * g + 0.07 * b }; };
const cuts = [6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 80, ...Array.from({ length: 24 }, (_, i) => 80.8 + i * 0.8)];
const places = (t) => (t < 24 ? [170, 130, 90] : t < 42 ? [60, 100, 160] : t < 60 ? [120, 150, 110] : t < 80 ? [20, 20, 40] : [Math.floor((t - 80) / 0.8 + 1e-6) % 2 ? 200 : 40, 60, 60]);
const events = cuts.map((time, i) => ({ id: `E${i + 1}`, time, endTime: time, abrupt: true, type: "cut", strength: 0.9 })).concat([62, 64, 66, 68].map((time, i) => ({ id: `G${i + 1}`, time, endTime: time, abrupt: true, type: "element", strength: 0.05 }))).sort((a, b) => a.time - b.time);
const film = await readFilm({ events, samples: Array.from({ length: 1000 }, (_, i) => ({ frame: Math.round(i * 2.5), ...frame(...places(i / 10), i / 10 > 80 ? i : 0) })), fps: 25, start: 0, end: 100 });

test("measured pace and turns separate the quiet part from the fast one", () => {
  const turns = film.turns.map((t) => t.time);
  assert.ok([24, 42, 60].every((t) => turns.includes(t)), JSON.stringify(turns));
  assert.ok(!turns.some((t) => [6, 12, 18, 30, 36].includes(t)), "a change of angle is not a chapter");
});

const loudPlan = (scenes) => ({
  summary: "", concept: "فكرة", scenes, score: { theme: "", key: "D major", bpm: 70, palette: ["felt piano"] },
  sfx: events.flatMap((e, i) => ["whoosh", "impact"].map((category, k) => ({ event_id: e.id, time: 0, sync: "peak", category, label: `${category}${i}`, reason: "", prompt: "Loud punchy trailer slam", reuse_key: `${i}${k}`, duration: 1, gain: 6, pan: 0, pan_end: 0, preset: "trailer", intensity: 90, fade_in: 0, fade_out: 0, importance: 9 }))),
  music: [{ start: 0, end: 22.5, energy: 9, mood: "", styles: ["piano"], transition: "drop", gain: 0 }, { start: 22.5, end: 61, energy: 9, mood: "", styles: ["strings"], transition: "hard_cut", gain: 0 }, { start: 61, end: 79, energy: 8, mood: "", styles: ["pulse"], transition: "drop", gain: 0 }, { start: 79, end: 100, energy: 10, mood: "", styles: ["drums"], transition: "drop", gain: 0 }],
});
const plan = (settings, scenes) => normalizePlan(loudPlan(scenes), { level: "pro", design: resolveDesign(settings), language: "ar", start: 0, end: 100, fps: 25, events, speech: [], film });

test("one film, three worlds: soft where it is quiet, detailed where it moves", () => {
  const { sfx, music } = plan(levelSettings("pro"), [{ start: 0, end: 60, world: "calm", energy: 3 }, { start: 60, end: 80, world: "motion", energy: 6 }, { start: 80, end: 100, world: "action", energy: 9 }]);
  const quiet = sfx.filter((s) => s.time < 59.9), fast = sfx.filter((s) => s.time >= 80);
  assert.ok(quiet.length >= 1 && quiet.length <= 4 && quiet.every((s) => s.category === "whoosh" && s.gentle && s.duration >= 2.5 && s.gain <= 0 && s.preset === "none"), JSON.stringify(quiet.map((s) => [s.time, s.category])));
  assert.ok(quiet.every((s) => [24, 42].includes(s.time)), `only where the place changes: ${quiet.map((s) => s.time)}`);
  assert.ok(fast.length >= 6 && fast.some((s) => s.category === "impact") && fast.every((s) => !s.gentle));
  assert.deepEqual(music.map((m) => m.start), [0, 24, 60, 80], "the score turns where the film does");
  assert.ok(music[0].energy <= 5 && music[1].energy <= 5 && music[1].transition === "crossfade" && music[3].energy === 10);
});

test("a planner that calls a quiet film action is overruled by the picture", () => {
  const { scenes, sfx } = plan(levelSettings("pro"), [{ start: 0, end: 60, world: "upbeat", energy: 9 }, { start: 60, end: 100, world: "action", energy: 9 }]);
  assert.equal(scenes[0].world, "calm");
  assert.ok(sfx.filter((s) => s.time < 59.9).every((s) => s.gentle));
  const wedding = plan(typeSettings("omaniWedding"), [{ start: 0, end: 100, world: "action", energy: 9 }]);
  assert.ok(wedding.sfx.length > 0 && wedding.sfx.length <= 8 && wedding.sfx.every((s) => s.gentle && s.category === "whoosh") && wedding.music.every((m) => m.gentle && m.energy <= 7));
});

test("peaks of eased sounds still land on the event", () => {
  const r = renderSfx(slam(), { time: 20, sync: "peak", category: "whoosh", preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0.1, fadeOut: 0.5, duration: 3, gentle: true });
  assert.ok(Math.abs(r.start + landmarks(r.channels).peak - 20) < 0.12, `${r.start + landmarks(r.channels).peak}`);
});

test("the score may turn sooner when the film leaves a quiet world", () => {
  const { music } = plan(levelSettings("pro"), [{ start: 0, end: 42, world: "calm", energy: 3 }, { start: 42, end: 60, world: "calm", energy: 3 }, { start: 60, end: 100, world: "action", energy: 9 }]);
  assert.ok(music.some((m) => m.start === 60 && !m.gentle) && music[0].gentle && music[0].lift === 3);
});
test("a build-up into action is a soft swell while the quiet scene still plays", () => {
  const raw = { ...loudPlan([{ start: 0, end: 60, world: "calm", energy: 3 }, { start: 60, end: 100, world: "action", energy: 9 }]) };
  raw.sfx = [{ ...raw.sfx[0], event_id: null, time: 60, sync: "end", category: "riser", prompt: "Loud aggressive riser" }];
  const [riser] = normalizePlan(raw, { level: "pro", design: resolveDesign(levelSettings("pro")), language: "ar", start: 0, end: 100, fps: 25, events, speech: [], film }).sfx;
  assert.ok(riser.gentle && riser.duration >= 5 && !/aggressive|loud/i.test(riser.prompt));
});
