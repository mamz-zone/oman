import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { decodeAudio } from "../src/core/decode.js";
import { encodeWav } from "../src/core/wav.js";
import * as dsp from "../src/core/dsp.js";
import { PRESET_IDS, presetFx } from "../src/core/presets.js";
import { TMP } from "./fixture.mjs";

mkdirSync(TMP, { recursive: true });
const make = (name, ...args) => {
  execFileSync("ffmpeg", ["-v", "error", "-y", ...args, TMP + name]);
  return readFileSync(TMP + name);
};
const tone = (freq, seconds, amp = 0.5, rate = dsp.RATE) => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / rate));
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
const frequency = (x, a, b) => { let c = 0; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) c++; return (c * dsp.RATE) / (b - a); };
const src = ["-f", "lavfi", "-i", "sine=1000:d=1:r=44100,volume=4"];

for (const [name, args] of [["a.mp3", ["-b:a", "128k"]], ["a.wav", []], ["b.wav", ["-c:a", "pcm_s24le"]], ["f.wav", ["-c:a", "pcm_f32le"]], ["a.aiff", []], ["m.mp3", ["-ac", "2", "-b:a", "192k"]]]) {
  test(`decodes ${name} to 48 kHz stereo at the right pitch and length`, () => {
    const audio = decodeAudio(make(name, ...src, ...args));
    const [l, r] = dsp.toStereo48k(audio);
    assert.ok(Math.abs(l.length / dsp.RATE - 1) < 0.03, `${l.length / dsp.RATE}s`);
    assert.equal(l.length, r.length);
    assert.ok(Math.abs(frequency(l, 5000, 40000) - 1000) < 5);
    const level = name === "m.mp3" ? 0.25 : 0.3535; // ffmpeg's mono-to-stereo upmix is 3 dB lower
    assert.ok(Math.abs(rms(l, 5000, 40000) - level) < 0.02, `${rms(l, 5000, 40000)}`);
  });
}
test("rejects unknown data", () => assert.throws(() => decodeAudio(new Uint8Array(100)), /UNSUPPORTED/));

test("WAV output is read correctly by ffmpeg", () => {
  writeFileSync(TMP + "out.wav", Buffer.from(encodeWav({ sampleRate: 48000, channels: [tone(440, 0.5), tone(880, 0.5)] })));
  const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", TMP + "out.wav"])).streams[0];
  assert.deepEqual([info.codec_name, info.sample_rate, info.channels, Number(info.duration)], ["pcm_s24le", "48000", 2, 0.5]);
  const back = decodeAudio(readFileSync(TMP + "out.wav"));
  assert.ok(Math.abs(rms(back.channels[1]) - 0.3535) < 0.001);
});

test("neutral render leaves audio untouched", () => {
  const x = tone(500, 0.5);
  const { channels } = dsp.renderClip([x, x], { fadeIn: 0, fadeOut: 0 }, {});
  let max = 0;
  for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(channels[0][i] - x[i]));
  assert.ok(max < 1e-6);
});

test("pitch changes frequency but not length; speed changes length but not pitch", () => {
  const x = tone(440, 1);
  const [up] = dsp.pitchShift([x, x], 12);
  assert.equal(up.length, x.length);
  assert.ok(Math.abs(frequency(up, 8000, 40000) - 880) < 12, `${frequency(up, 8000, 40000)}`);
  const [fast] = dsp.applyFx([x, x], { speed: 2 });
  assert.ok(Math.abs(fast.length - 24000) < 10);
  assert.ok(Math.abs(frequency(fast, 4000, 20000) - 440) < 10, `${frequency(fast, 4000, 20000)}`);
});

test("EQ bands, cuts and the drawn curve agree", () => {
  for (const [i, freq] of [[0, 40], [1, 280], [2, 1000], [3, 3500], [4, 16000]]) {
    const eq = [0, 0, 0, 0, 0]; eq[i] = 9;
    const x = tone(freq, 1, 0.1), [y] = dsp.applyFx([x, x.slice()], { eq });
    const measured = dsp.gainToDb(rms(y, 24000) / rms(x, 24000));
    assert.ok(measured > 6.5 && measured < 9.6, `band ${i}: ${measured}`);
    assert.ok(Math.abs(measured - dsp.eqResponse({ eq }, freq)) < 0.3);
  }
  const x = tone(100, 1, 0.3), [y] = dsp.applyFx([x, x.slice()], { lowCut: 800 });
  assert.ok(rms(y, 24000) < rms(x) * 0.05);
});

test("fades, gain, trim, reverse and pan", () => {
  const x = new Float32Array(48000).fill(0.5);
  const { channels: [l] } = dsp.renderClip([x, x], { fadeIn: 0.25, fadeOut: 0.5, fadeCurve: "linear" }, {});
  assert.equal(l[0], 0);
  assert.ok(Math.abs(l[6000] - 0.25) < 0.001 && Math.abs(l[20000] - 0.5) < 1e-6 && Math.abs(l[36000] - 0.25) < 0.001);
  const ramp = Float32Array.from({ length: 48000 }, (_, i) => i / 96000);
  const r = dsp.renderClip([ramp, ramp], { trimStart: 0.25, trimEnd: 0.25, reverse: true, fadeIn: 0, fadeOut: 0, gain: -6, pan: 1 }, {});
  assert.equal(r.channels[0].length, 24000);
  assert.ok(r.channels[1][0] > r.channels[1][23999]);
  assert.ok(dsp.peakOf([r.channels[0], r.channels[0]]) < 1e-6, "left is silent when panned right");
});

test("limiter never lets a render clip", () => {
  const x = tone(80, 1, 0.9);
  const { channels } = dsp.renderClip([x, x], { gain: 18 }, presetFx("trailer"));
  assert.ok(dsp.peakOf(channels) <= dsp.dbToGain(-1) + 1e-4, `${dsp.peakOf(channels)}`);
  assert.ok(Math.max(...channels.map((c) => rms(c, 10000, 30000))) > 0.4, "limiting must not crush the level");
});

test("fits the space available on the timeline", () => {
  const x = tone(300, 1);
  const r = dsp.renderClip([x, x], {}, presetFx("hall"), { maxDuration: 1.2 });
  assert.ok(Math.abs(r.duration - 1.2) < 0.001 && Math.abs(r.channels[0][r.channels[0].length - 1]) < 1e-3);
  assert.ok(dsp.renderClip([x, x], {}, {}, { minDuration: 2 }).duration >= 2);
});

test("every preset is audible, finite, and scales with intensity", () => {
  let seed = 7;
  const x = Float32Array.from({ length: 24000 }, (_, i) => (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1) * 0.4 * Math.exp(-i / 9000));
  const render = (id, intensity) => dsp.renderClip([x, x.slice()], { preset: id, intensity, fadeIn: 0, fadeOut: 0 }, presetFx(id)).channels[0];
  const dry = render("none", 100);
  const distance = (y) => { let s = 0; for (let i = 0; i < dry.length; i++) s += Math.abs((y[i] || 0) - dry[i]); return s / dry.length; };
  for (const id of PRESET_IDS) {
    const full = render(id, 100), half = render(id, 50), zero = render(id, 0);
    assert.ok(full.every(Number.isFinite), id);
    assert.ok(rms(full) > 0.004, `${id} is nearly silent: ${rms(full)}`);
    assert.ok(distance(zero) < 1e-6, `${id} at 0% must be the original`);
    if (id !== "none") assert.ok(distance(full) > 0.004 && distance(half) > 0.001, id);
  }
});

test("landmarks find onset and peak", () => {
  const x = new Float32Array(48000);
  for (let i = 9600; i < 40000; i++) x[i] = Math.sin(i / 10) * (i < 24000 ? 0.1 : 0.9);
  const m = dsp.landmarks([x, x]);
  assert.ok(Math.abs(m.onset - 0.2) < 0.01 && Math.abs(m.peak - 0.5) < 0.01 && Math.abs(m.end - 40000 / 48000) < 0.02, JSON.stringify(m));
  assert.ok(dsp.landmarks([new Float32Array(999), new Float32Array(999)]).silent);
});

test("stretching keeps a hit sharp and exactly placed", () => {
  for (let k = 0; k < 12; k++) {
    const x = Float32Array.from({ length: 72000 }, (_, i) => (Math.random() * 2 - 1) * (i < 28800 ? 0.05 : Math.exp(-(i - 28800) / 9000)));
    for (const speed of [0.5, 0.6, 1.6, 2]) {
      const [y] = dsp.applyFx([x, x.slice()], { speed }), at = 28800 / speed;
      assert.ok(Math.abs(y.length - 72000 / speed) < 4);
      const level = (a, b) => rms(y, Math.round(a), Math.round(b));
      assert.ok(level(at - 1400, at - 100) < 0.09, `echo before the hit at ${speed}: ${level(at - 1400, at - 100)}`);
      assert.ok(level(at + 50, at + 700) > 0.4, `${speed}`);
    }
  }
});
