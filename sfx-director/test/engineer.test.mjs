import test from "node:test";
import assert from "node:assert/strict";
import { multiband, splitBands, energy, MULTIBAND_EDGES } from "../src/core/bands.js";
import { STRENGTH, bodyOf, chooseFades, engineer, fadePoints, fitLength, inspect } from "../src/core/engineer.js";
import { apart, climax, portrait } from "../src/core/sync.js";
import { contour } from "../src/core/listen.js";
import { renderSfx } from "../src/core/mix.js";
import { RATE, applyFx, landmarks } from "../src/core/dsp.js";
import { hear, quickStereo } from "../src/core/ear.js";

let seed = 31;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour = 0.4) => { let y = 0; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => ((y += colour * (rnd() - y)) / Math.sqrt(colour)) * 0.5 * level(i / RATE)); return [x, x.map((v, i) => v * 0.8 + (x[i - 60] || 0) * 0.2)]; };
const whoosh = (c, w, colour) => noise(c * 2, (t) => Math.exp(-(((t - c) / w) ** 2)), colour);
const tone = (seconds, f) => { const x = Float32Array.from({ length: seconds * RATE }, (_, i) => { const t = i / RATE; return Math.sin((Math.PI * t) / seconds) ** 2 * 0.4 * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t)); }); return [x, x.slice()]; };

test("the bands add up to the same balance, and neutral settings change nothing that is heard", () => {
  const x = noise(1.5, () => 1, 0.9), parts = splitBands(x[0], MULTIBAND_EDGES), sum = x[0].map((_, i) => parts.reduce((s, p) => s + p[i], 0));
  assert.ok(Math.abs(10 * Math.log10(energy(sum) / energy(x[0]))) < 0.05);
  const { channels, reduction } = multiband(x, [0, 1, 2, 3].map(() => ({ threshold: 20, ratio: 3, gain: 0 })));
  assert.ok(apart(portrait(x), portrait(channels)) < 0.15);
  assert.deepEqual(reduction, [0, 0, 0, 0]);
  // Each band holds only its own range.
  for (const [f, home] of [[50, 0], [400, 1], [2000, 2], [9000, 3]]) { const y = Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * f * i) / RATE)), e = splitBands(y, MULTIBAND_EDGES).map((p) => energy(p.subarray(4800))); assert.equal(e.indexOf(Math.max(...e)), home); assert.ok(e.every((v, k) => Math.abs(k - home) < 2 || v < e[home] * 1e-3), `${f}: ${e}`); }
});

test("each band is held by itself: a loud low note does not pull down the air above it", () => {
  const air = noise(2, () => 0.05, 1), low = Float32Array.from({ length: 2 * RATE }, (_, i) => (i > RATE ? 0.8 * Math.sin((2 * Math.PI * 60 * i) / RATE) : 0)), mix = air.map((x) => x.map((v, i) => v + low[i]));
  const { channels, reduction } = multiband(mix, [{ threshold: -24, ratio: 4, gain: 0 }, ...[1, 2, 3].map(() => ({ threshold: 0, ratio: 4, gain: 0 }))]), high = (x, a) => energy(splitBands(x, [4500])[1].subarray(a * RATE, (a + 0.8) * RATE));
  assert.ok(reduction[0] > 5 && reduction[0] <= 10.1 && reduction[3] === 0, reduction.join());
  assert.ok(Math.abs(10 * Math.log10(high(channels[0], 1.1) / high(channels[0], 0.1))) < 1);
});

test("a thin sound gains body, a harsh one is softened, a balanced one is left almost alone", () => {
  const thin = whoosh(0.8, 0.3, 1), dull = whoosh(0.8, 0.3, 0.03), before = inspect(thin), after = inspect(engineer(thin, { category: "whoosh", gentle: true }).channels);
  assert.ok(after.bands[0].level > before.bands[0].level + 3 && after.bands[3].level < before.bands[3].level - 1, JSON.stringify([before.bands, after.bands].map((b) => b.map((x) => x.level))));
  assert.ok(engineer(dull, { category: "whoosh", gentle: true }).report.distance < engineer(thin, { category: "whoosh", gentle: true }).report.distance + 0.5);
});

test("whatever comes in, it stays recognisably the same sound, without clipping or silence", () => {
  const all = { thin: whoosh(0.5, 0.15, 1), dark: whoosh(1.5, 0.6, 0.02), hit: noise(2, (t) => Math.exp(-t * 6), 0.1), note: tone(2, 220), click: noise(0.2, (t) => (t < 0.01 ? 1 : 0)), bed: noise(8, () => 0.2, 0.1), quiet: noise(1, () => 0.001) };
  for (const [name, x] of Object.entries(all)) for (const strength of Object.keys(STRENGTH)) for (const category of ["whoosh", "riser", "impact", "ui", "ambience"]) {
    const { channels, report } = engineer(x, { category, gentle: category === "whoosh" }, strength);
    assert.ok(channels.every((c) => c.length === x[0].length && c.every(Number.isFinite)), name);
    assert.ok(apart(portrait(x), portrait(channels)) <= STRENGTH[strength].distance + 0.01, `${name} ${category} ${strength}`);
    assert.ok(energy(channels[0]) > energy(x[0]) * 0.02);
  }
});

test("short sounds grow to fit a long change; pitch stays, and the stretch has a limit", () => {
  const short = whoosh(0.4, 0.12, 0.3), long = fitLength(short, { category: "whoosh", lead: 2.3, tail: 2 }), a = bodyOf(short, "whoosh"), b = bodyOf(long.channels, "whoosh");
  assert.ok((b.before + b.after) / (a.before + a.after) > 1.4 && long.before <= 1.7);
  assert.ok(apart(portrait(short), portrait(long.channels)) < 2.6, "still the same sound");
  assert.ok(Math.abs(climax(long.channels, "whoosh") - climax(short, "whoosh") * long.before) < 0.08);
  const note = tone(1, 220), n = fitLength(note, { category: "whoosh", lead: 3, tail: 3, tone: hear(quickStereo({ sampleRate: RATE, channels: note })).tone }), crossings = (x) => { let c = 0; const m = x.length >> 1; for (let i = m - 6000; i < m + 6000; i++) if (x[i] >= 0 !== x[i - 1] >= 0) c++; return c; };
  assert.ok(n.before <= 1.15 && Math.abs(crossings(n.channels[0]) - crossings(note[0])) <= 4, "a note is stretched little and keeps its pitch");
  const enough = whoosh(2.4, 1.1, 0.3);
  assert.equal(fitLength(enough, { category: "whoosh", lead: 1, tail: 1 }).channels, enough, "a sound that is long enough is not touched");
});

test("fades follow the sound: longer where it is cut off, none before a hit", () => {
  const cut = noise(3, (t) => (t < 2.9 ? 0.6 : 0.6)), soft = whoosh(1.5, 0.5), hit = noise(2, (t) => Math.exp(-t * 4));
  const a = chooseFades(cut, { category: "whoosh", gentle: true, moment: 1.5 }), b = chooseFades(soft, { category: "whoosh", gentle: true, moment: 1.5 }), c = chooseFades(hit, { category: "impact", moment: 0.01 });
  assert.ok(a.abruptStart && a.abruptEnd && a.fadeOut > b.fadeOut && a.fadeIn > b.fadeIn);
  assert.equal(c.fadeIn, 0);
  assert.ok(a.fadeIn < 1.5 && a.fadeOut < 1.5, "the moment itself is never faded");
  assert.deepEqual(fadePoints({ fadeIn: 0.5, fadeOut: 1, from: 0.01, length: 4 }).map(([t, v]) => [Math.round(t * 1000) / 1000, v]), [[0.01, 0], [0.51, 1], [2.999, 1], [3.999, 0]]);
  assert.ok(fadePoints({ fadeIn: 2, fadeOut: 3, from: 0, length: 3 }).every(([t], i, l) => !i || t > l[i - 1][0]), "times always go forward");
});

test("in a render the report says what was done, and the moment stays where it was", () => {
  const room = { lead: 2.3, tail: 2, ring: 3 };
  for (const own of [true, false]) for (const treat of [null, "light", "balanced", "strong"]) {
    const item = { time: 20, sync: "peak", category: "whoosh", gentle: true, passage: true, own, left: 30, tone: 0.2, ...room, preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0.02, fadeOut: 0.3, duration: 5 }, r = renderSfx(whoosh(0.5, 0.15, 0.9), item, { treat, timelineFades: true });
    assert.ok(Math.abs(r.start + climax(r.channels, "whoosh") - 20) < 0.06, `${own} ${treat} ${r.start + climax(r.channels, "whoosh")}`);
    assert.equal(!!r.report, !!treat);
    assert.ok(r.fades.fadeIn > 0 && r.fades.fadeOut > 0.5 && r.settings.fadeOut < 0.05);
    if (own && treat) assert.ok(r.report.to > r.report.from && r.report.stretch > 1.05);
  }
  const env = contour(renderSfx(noise(1, (t) => Math.exp(-t * 5)), { time: 5, sync: "peak", category: "impact", preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0, fadeOut: 0.1, duration: 1 }, { treat: "balanced" }).channels);
  assert.ok(Math.max(...env) > -40);
});

test("multiband is also a slider for editing by hand", () => {
  const x = whoosh(0.8, 0.3, 1), half = applyFx(x, { multiband: 0.4 }), none = applyFx(x, { multiband: 0 });
  assert.ok(apart(portrait(x), portrait(half)) > 0.2 && apart(portrait(x), portrait(none)) < 0.05);
});

test("a hit keeps its front and its moment, however strong the treatment", () => {
  for (const [name, f] of [["bass", (t) => Math.sin(2 * Math.PI * 60 * t)], ["body", (t) => Math.sin(2 * Math.PI * 700 * t)], ["both", (t) => 0.6 * Math.sin(2 * Math.PI * 60 * t) + 0.4 * Math.sin(2 * Math.PI * 1500 * t)]]) {
    const x = Float32Array.from({ length: RATE * 1.5 }, (_, i) => { const t = i / RATE; return t < 0.2 ? 0 : t < 0.6 ? 0.05 * f(t) : 0.9 * Math.exp(-(t - 0.6) * 9) * f(t); }), rms = (c, a, b) => Math.sqrt(c.subarray(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0) / ((b - a) * RATE));
    const jump = (c) => 20 * Math.log10(rms(c, 0.6, 0.617) / rms(c, 0.5, 0.59));
    for (const strength of ["light", "balanced", "strong"]) {
      const { channels } = engineer([x, x.slice()], { category: "impact", gentle: false }, strength);
      assert.ok(jump(channels[0]) > jump(x) - (strength === "strong" ? 5 : 3), `${name} ${strength}: ${jump(x).toFixed(1)} to ${jump(channels[0]).toFixed(1)}`);
      assert.ok(Math.abs(landmarks(channels).peak - 0.6) < 0.006, `${name} ${strength}: ${landmarks(channels).peak}`);
    }
  }
});
