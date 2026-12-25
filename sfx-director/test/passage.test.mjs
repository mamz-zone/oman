import test from "node:test";
import assert from "node:assert/strict";
import { buildPassage } from "../src/core/passage.js";
import { renderSfx } from "../src/core/mix.js";
import { contour } from "../src/core/listen.js";
import { climax } from "../src/core/sync.js";
import { RATE } from "../src/core/dsp.js";
import { roomFor } from "../src/core/transitions.js";

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (seconds, level, colour = 1) => { let y = 0; const x = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => (y += colour * (rnd() - y)) * level(i / RATE)); return [x, x.map((v, i) => v * 0.9 + (x[i - 40] || 0) * 0.1)]; };
/** Everything ElevenLabs has been heard to do wrong. */
const TAKES = {
  "thin hiss that is cut off": () => noise(2, (t) => (t < 1.6 ? 0.3 * (t / 1.6) : 0.35)),
  "starts at full force": () => noise(4, (t) => 0.6 * Math.exp(-t * 1.5), 0.3),
  "half a second long": () => noise(0.5, (t) => 0.5 * Math.sin(Math.PI * t * 2) ** 2),
  "one hard click": () => noise(3, (t) => (t > 1.2 && t < 1.23 ? 0.9 : 0.004)),
  "heavy boom": () => noise(4, (t) => 0.8 * Math.min(1, t * 9) * Math.exp(-t), 0.01),
  "good swell": () => noise(5, (t) => 0.4 * Math.sin((Math.PI * t) / 5) ** 2, 0.15),
  "steady, no shape at all": () => noise(6, () => 0.3, 0.1),
};
const lowShare = (x, f = 160) => { const k = 1 - Math.exp((-2 * Math.PI * f) / RATE); let a = 0, b = 0, low = 0, all = 0; for (const v of x) { a += k * (v - a); b += k * (a - b); low += b * b; all += v * v; } return low / all; };
const measure = (channels, lead) => {
  const env = contour(channels), top = Math.max(...env), at = Math.round(lead * 100), slow = (b) => { let s = 0; for (let k = b - 10; k <= b + 10; k++) s += 10 ** ((env[k] ?? -120) / 10); return 10 * Math.log10(s / 21) - top; };
  let ends = at, jump = 0;
  while (ends < env.length && env[ends] > top - 40) ends++;
  for (let b = 0; b + 10 < env.length; b++) jump = Math.max(jump, Math.abs(Math.max(-40, slow(b + 10)) - Math.max(-40, slow(b))));
  return { start: Math.max(...env.slice(0, 5)) - top, end: Math.max(...env.slice(-5)) - top, half: slow(Math.round(at / 2)), echo: (ends - at) / 100, jump };
};

for (const gentle of [true, false]) {
  test(`whatever was recorded becomes a ${gentle ? "soft" : "lively"} passage: from silence, deep, dying away`, () => {
    const shares = [];
    for (const [name, take] of Object.entries(TAKES)) for (const category of ["whoosh", "riser"]) {
      const room = roomFor({ from: 20, to: 20, before: 9, after: 7, left: 40 }, category, gentle), out = buildPassage(take(), { category, gentle, ...room, depth: "deep" }), m = measure(out, room.lead), low = lowShare(out[0]), label = `${name} as ${category}: ${JSON.stringify(m)} low ${low.toFixed(2)}`;
      assert.ok(out.every((x) => x.every(Number.isFinite)), label);
      assert.ok(m.start < -38 && m.end < -50, label);
      assert.ok(m.half < -6, `still quiet half way up: ${label}`);
      assert.ok(m.echo > (gentle ? 2.2 : 1.2), `the echo lasts: ${label}`);
      assert.ok(m.jump < (gentle ? 12 : 20), `no sudden step: ${label}`);
      assert.ok(low > 0.18 && low < 0.85, label);
      assert.ok(Math.abs(climax(out, category) - room.lead) < 0.32, `${climax(out, category)} for ${room.lead} ${label}`);
      shares.push(low);
    }
    assert.ok(Math.max(...shares) - Math.min(...shares) < 0.55, `one family: ${shares.map((s) => s.toFixed(2))}`);
  });
}

test("in the mix the moment is on the scene change, and an edit of the end has no echo past it", () => {
  for (const take of Object.values(TAKES)) for (const category of ["whoosh", "riser"]) {
    const t = { from: 20, to: 20, before: 9, after: 7, left: 7 }, item = { time: 20, sync: "peak", category, gentle: true, passage: true, ...roomFor(t, category, true), preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0.02, fadeOut: 0.3, duration: 5 }, r = renderSfx(take(), item, { power: "strong" });
    assert.ok(Math.abs(r.start + climax(r.channels, category) - 20) < 0.06, `${category} ${r.start + climax(r.channels, category)}`);
    assert.ok(r.start + r.duration <= 27.4);
  }
  const last = roomFor({ from: 58, to: 58, before: 5, after: 1.5, left: 1.5 }, "whoosh", true);
  assert.ok(last.tail + last.ring <= 1.55);
});

test("the depth control changes body and echo", () => {
  const p = { category: "whoosh", gentle: true, lead: 2.3, tail: 2, ring: 3.8 }, take = TAKES["good swell"](), [light, deep, deeper] = ["light", "deep", "deeper"].map((depth) => buildPassage(take, { ...p, depth }));
  assert.ok(lowShare(light[0]) < lowShare(deep[0]) && lowShare(deep[0]) < lowShare(deeper[0]));
  assert.ok(measure(light, 2.3).echo < measure(deeper, 2.3).echo);
});

test("the two sides differ, so the space is wide", () => {
  const [l, r] = buildPassage(TAKES["good swell"](), { category: "whoosh", gentle: true, lead: 2.3, tail: 2, ring: 3.8 });
  let lr = 0, ll = 0, rr = 0;
  for (let i = Math.round(4.5 * RATE); i < l.length; i++) { lr += l[i] * r[i]; ll += l[i] ** 2; rr += r[i] ** 2; }
  assert.ok(Math.abs(lr / Math.sqrt(ll * rr)) < 0.6);
});

test("a recording that starts with a little silence dies away like any other", () => {
  for (const hush of [0, 0.05, 0.12]) for (const colour of [0.05, 0.9]) {
    let seed = 7, y = 0;
    const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1, x = Float32Array.from({ length: (hush + 1.2) * 48000 }, (_, i) => { const t = i / 48000 - hush; y += colour * (next() - y); return t < 0 ? 0 : (y / Math.sqrt(colour)) * 0.5 * (t < 0.6 ? (t / 0.6) ** 1.5 : Math.exp(-(t - 0.6) * 6)); });
    const [l] = buildPassage([x, x.slice()], { category: "whoosh", gentle: true, lead: 1.4, tail: 1.1, ring: 3, depth: "deep" }), level = (a, b) => { let s = 0; for (let i = Math.round(a * 48000); i < b * 48000; i++) s += l[i] ** 2; return 10 * Math.log10(s / ((b - a) * 48000) + 1e-12); };
    assert.ok(level(3.6, 3.9) < level(1.2, 1.8) - 18 && level(4.4, 4.7) < level(3.6, 3.9), `${hush} s of silence, colour ${colour}: ${level(3.6, 3.9)} against ${level(1.2, 1.8)}`);
  }
});
