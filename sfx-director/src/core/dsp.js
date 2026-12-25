/**
 * Audio processing for clips that already exist (ElevenLabs output or the
 * user's own files). Nothing here synthesises sound: every stage transforms
 * recorded input.
 */
import { glue } from "./engineer.js";

export const RATE = 48000;

export const EQ_BANDS = [
  { type: "lowshelf", freq: 90 },
  { type: "peaking", freq: 280, q: 0.9 },
  { type: "peaking", freq: 1000, q: 0.9 },
  { type: "peaking", freq: 3500, q: 0.9 },
  { type: "highshelf", freq: 9000 },
];

/** Neutral effect settings: rendering with these returns the input unchanged. */
export const NEUTRAL_FX = {
  pitch: 0, // semitones
  speed: 1, // tempo factor, pitch preserved
  lowCut: 20, // Hz
  highCut: 20000, // Hz
  eq: [0, 0, 0, 0, 0], // dB per EQ_BANDS entry
  drive: 0, // 0-1
  crush: 0, // 0-1
  punch: 0, // -1 to 1, transient emphasis
  comp: 0, // 0-1
  multiband: 0, // 0-1, four bands held together separately
  chorus: 0, // 0-1
  delay: 0, // 0-1 mix
  delayTime: 0.28, // seconds
  delayFeedback: 0.35,
  reverb: 0, // 0-1 mix
  reverbSize: 0.5, // 0-1
  width: 1, // 0 mono, 1 as is, 2 wide
  sweep: null, // {type:"lowpass"|"highpass", from, to}
};

export const DEFAULT_CLIP = {
  preset: "none",
  intensity: 100,
  gain: 0,
  pan: 0,
  panEnd: null, // a number makes the sound travel there from `pan`
  fadeIn: 0.005,
  fadeOut: 0.05,
  fadeCurve: "smooth",
  trimStart: 0,
  trimEnd: 0,
  reverse: false,
  normalize: null,
  fx: {},
};

/* ---------- basic helpers ---------- */

export const dbToGain = (db) => 10 ** (db / 20);
export const gainToDb = (g) => (g > 0 ? 20 * Math.log10(g) : -120);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Stereo at 48 kHz, which is what every later stage expects. */
export function toStereo48k(audio) {
  const left = audio.channels[0], right = audio.channels[1] || audio.channels[0];
  if (audio.sampleRate === RATE) return [left.slice(), right.slice()];
  const ratio = audio.sampleRate / RATE;
  const length = Math.max(1, Math.round(left.length / ratio));
  return [resample(left, ratio, length), resample(right, ratio, length)];
}

let sincTable = null;
const SINC_HALF = 16, SINC_STEPS = 256;
function sinc() {
  if (sincTable) return sincTable;
  const size = SINC_HALF * SINC_STEPS;
  sincTable = new Float32Array(size + 2);
  for (let i = 0; i <= size; i++) {
    const x = i / SINC_STEPS;
    const w = 0.42 + 0.5 * Math.cos((Math.PI * x) / SINC_HALF) + 0.08 * Math.cos((2 * Math.PI * x) / SINC_HALF);
    sincTable[i] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w;
  }
  return sincTable;
}

/** Windowed-sinc resampling; `ratio` is input samples consumed per output sample. */
export function resample(input, ratio, length) {
  const table = sinc(), out = new Float32Array(length);
  const cutoff = Math.min(1, 1 / ratio) * (ratio > 1 ? 0.95 : 1);
  const half = SINC_HALF / cutoff;
  for (let i = 0; i < length; i++) {
    const center = i * ratio;
    const from = Math.max(0, Math.ceil(center - half)), to = Math.min(input.length - 1, Math.floor(center + half));
    let sum = 0;
    for (let j = from; j <= to; j++) {
      const p = Math.abs(j - center) * cutoff * SINC_STEPS, k = p | 0;
      sum += input[j] * (table[k] + (table[k + 1] - table[k]) * (p - k));
    }
    out[i] = sum * cutoff;
  }
  return out;
}

/* ---------- time and pitch ---------- */

/** Sample where a sharp hit begins, or -1 when the sound has no clear attack. */
export function attackOf(stereo, known) {
  const [l, r] = stereo, B = 96, near = known || loudestMoment(stereo), last = Math.floor(l.length / B) - 1;
  if (near.silent || last < 20) return -1;
  const middle = Math.round((near.peak * RATE) / B), from = Math.max(0, middle - 130), to = Math.min(last, middle + 25);
  const energy = new Float64Array(to - from + 9);
  for (let b = 0; b < energy.length; b++) {
    for (let i = (from + b) * B; i < Math.min(l.length, (from + b + 1) * B); i++) energy[b] += l[i] * l[i] + r[i] * r[i];
  }
  const mean = (a, b) => {
    let s = 0;
    for (let k = Math.max(0, a); k < b; k++) s += energy[k];
    return s / Math.max(1, b - Math.max(0, a));
  };
  // The edge is where the 16 ms after exceed the 40 ms before by the most. Averages, because
  // the energy of noisy, bass-heavy sounds jumps about from one instant to the next.
  let best = 0, at = -1, top = 0;
  for (let b = 0; b + 8 <= energy.length; b++) top = Math.max(top, mean(b, b + 8));
  for (let b = Math.min(20, middle - from); b + 8 <= energy.length; b++) {
    const after = mean(b, b + 8), rise = after / (mean(b - 20, b) + top * 0.004);
    if (after > top * 0.12 && rise > best) {
      best = rise;
      at = b;
    }
  }
  if (at < 0 || best < 8) return -1; // under 9 dB it is a swell, with no edge to protect
  // Settle on the block where the level actually arrives.
  const arrive = mean(at, at + 8) * 0.2;
  let b = Math.max(0, at - 4);
  while (b < at + 7 && energy[b] < arrive) b++;
  const sample = (from + b) * B;
  return sample > RATE * 0.02 ? sample : -1;
}

/**
 * Time stretch that keeps a hit crisp. Stretching across an attack repeats it a
 * little early, so the parts before and after it are stretched separately.
 */
export function timeStretch(stereo, factor) {
  if (Math.abs(factor - 1) < 1e-3) return stereo;
  const at = attackOf(stereo), n = stereo[0].length;
  if (at < 0 || n - at < 512) return stretch(stereo, factor);
  const a = stretch(stereo.map((c) => c.slice(0, at)), factor), b = stretch(stereo.map((c) => c.slice(at)), factor), total = Math.max(1, Math.round(n * factor));
  return a.map((c, i) => {
    const out = new Float32Array(total);
    out.set(c.subarray(0, total));
    out.set(b[i].subarray(0, Math.max(0, total - c.length)), Math.min(total, c.length));
    return out;
  });
}

/** WSOLA time stretch of both channels with shared alignment. factor > 1 is longer. */
function stretch([l, r], factor) {
  const n = l.length, frame = Math.min(2048, Math.max(256, (n >> 2) & ~1)), hop = frame >> 1, search = Math.min(480, hop >> 1);
  const outLen = Math.max(1, Math.round(n * factor));
  const outL = new Float32Array(outLen + frame), outR = new Float32Array(outLen + frame), weight = new Float32Array(outLen + frame);
  const win = new Float32Array(frame);
  for (let i = 0; i < frame; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / frame);
  const at = (a, i) => (i >= 0 && i < n ? a[i] : 0);
  const mono = new Float32Array(n), small = new Float32Array(Math.ceil(n / 8));
  for (let i = 0; i < n; i++) {
    mono[i] = l[i] + r[i];
    small[i >> 3] += mono[i] / 8;
  }
  /** Position near `pos` whose waveform best continues the one at `target`. */
  const match = (x, pos, target, reach, step, length, stride) => {
    let best = -Infinity, found = pos;
    for (let s = -reach; s <= reach; s += step) {
      let score = 0, energy = 1e-9;
      for (let i = 0; i < length; i += stride) {
        const a = x[pos + s + i] || 0;
        score += a * (x[target + i] || 0);
        energy += a * a;
      }
      score /= Math.sqrt(energy);
      if (score > best) {
        best = score;
        found = pos + s;
      }
    }
    return found;
  };
  let previous = 0;
  for (let k = 0; k * hop < outLen; k++) {
    let pos = Math.round((k * hop) / factor);
    if (k > 0) {
      const target = previous + hop;
      // Find the best match on an 8x reduced copy first, then settle it at full rate.
      const coarse = match(small, Math.round(pos / 8), Math.round(target / 8), search >> 3, 1, hop >> 3, 1);
      pos = match(mono, coarse * 8, target, 8, 2, hop, 6);
    }
    previous = pos;
    for (let i = 0; i < frame; i++) {
      const o = k * hop + i;
      if (o >= outL.length) break;
      outL[o] += at(l, pos + i) * win[i];
      outR[o] += at(r, pos + i) * win[i];
      weight[o] += win[i];
    }
  }
  for (let i = 0; i < outLen; i++) {
    const w = weight[i] > 1e-3 ? weight[i] : 1;
    outL[i] /= w;
    outR[i] /= w;
  }
  return [outL.subarray(0, outLen).slice(), outR.subarray(0, outLen).slice()];
}

export function pitchShift(stereo, semitones) {
  if (Math.abs(semitones) < 0.01) return stereo;
  const ratio = 2 ** (semitones / 12), length = stereo[0].length;
  const [l, r] = timeStretch(stereo, ratio);
  return [resample(l, ratio, length), resample(r, ratio, length)];
}

/* ---------- filters ---------- */

export function biquad(type, freq, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * clamp(freq, 10, RATE * 0.49)) / RATE;
  const cos = Math.cos(w), sin = Math.sin(w), A = 10 ** (gainDb / 40), alpha = sin / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lowpass") {
    b1 = 1 - cos; b0 = b2 = b1 / 2; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "highpass") {
    b0 = b2 = (1 + cos) / 2; b1 = -(1 + cos); a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else if (type === "peaking") {
    b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
  } else {
    const s = type === "lowshelf" ? 1 : -1, beta = 2 * Math.sqrt(A) * ((sin / 2) * Math.SQRT2);
    b0 = A * (A + 1 - s * (A - 1) * cos + beta);
    b1 = s * 2 * A * (A - 1 - s * (A + 1) * cos);
    b2 = A * (A + 1 - s * (A - 1) * cos - beta);
    a0 = A + 1 + s * (A - 1) * cos + beta;
    a1 = -s * 2 * (A - 1 + s * (A + 1) * cos);
    a2 = A + 1 + s * (A - 1) * cos - beta;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function runBiquad(x, c) {
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = c.b0 * v + z1;
    z1 = c.b1 * v - c.a1 * y + z2;
    z2 = c.b2 * v - c.a2 * y;
    x[i] = y;
  }
}

/** Combined magnitude in dB of cuts and bands at `freq`, for drawing the EQ curve. */
export function eqResponse(fx, freq) {
  const f = { ...NEUTRAL_FX, ...fx }, w = (2 * Math.PI * freq) / RATE;
  let db = 0;
  for (const c of eqFilters(f)) {
    const re = (a, b, d) => a + b * Math.cos(w) + d * Math.cos(2 * w), im = (b, d) => -(b * Math.sin(w) + d * Math.sin(2 * w));
    const num = Math.hypot(re(c.b0, c.b1, c.b2), im(c.b1, c.b2)), den = Math.hypot(re(1, c.a1, c.a2), im(c.a1, c.a2));
    db += gainToDb(num / den);
  }
  return db;
}

function eqFilters(f) {
  const out = [];
  if (f.lowCut > 21) out.push(biquad("highpass", f.lowCut));
  if (f.highCut < 19900) out.push(biquad("lowpass", f.highCut));
  EQ_BANDS.forEach((band, i) => {
    if (Math.abs(f.eq[i] || 0) > 0.05) out.push(biquad(band.type, band.freq, band.q || 0.707, f.eq[i]));
  });
  return out;
}

/** Filter whose cutoff travels across the clip; used for risers and suck-outs. */
function sweepFilter(x, sweep, amount) {
  const block = 64;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i += block) {
    const t = i / Math.max(1, x.length - 1), freq = Math.exp(lerp(Math.log(sweep.from), Math.log(sweep.to), t));
    const c = biquad(sweep.type, freq, 0.9);
    for (let j = i; j < Math.min(x.length, i + block); j++) {
      const v = x[j], y = c.b0 * v + z1;
      z1 = c.b1 * v - c.a1 * y + z2;
      z2 = c.b2 * v - c.a2 * y;
      x[j] = lerp(v, y, amount);
    }
  }
}

/* ---------- colour and dynamics ---------- */

function saturate(x, amount) {
  const k = 1 + amount * 9, norm = 1 / Math.tanh(k * 0.7), makeup = 0.7;
  for (let i = 0; i < x.length; i++) x[i] = lerp(x[i], Math.tanh(x[i] * k) * norm * makeup, Math.min(1, amount * 1.5));
}

function bitcrush(x, amount) {
  const steps = 2 ** lerp(12, 4, amount), hold = Math.round(lerp(1, 14, amount));
  let held = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % hold === 0) held = Math.round(x[i] * steps) / steps;
    x[i] = held;
  }
}

function envelope(l, r, attack, release) {
  const a = Math.exp(-1 / (attack * RATE)), b = Math.exp(-1 / (release * RATE)), out = new Float32Array(l.length);
  let e = 0;
  for (let i = 0; i < l.length; i++) {
    const v = Math.max(Math.abs(l[i]), Math.abs(r[i])), k = v > e ? a : b;
    e = k * e + (1 - k) * v;
    out[i] = e;
  }
  return out;
}

function transientShape(l, r, amount) {
  const fast = envelope(l, r, 0.0008, 0.03), slow = envelope(l, r, 0.02, 0.12);
  for (let i = 0; i < l.length; i++) {
    const diff = clamp(gainToDb(fast[i] + 1e-6) - gainToDb(slow[i] + 1e-6), 0, 14);
    const g = dbToGain(diff * amount * 0.7);
    l[i] *= g;
    r[i] *= g;
  }
}

function compress(l, r, amount) {
  const threshold = lerp(-6, -28, amount), ratio = lerp(1.5, 6, amount);
  const env = envelope(l, r, 0.006, 0.14), makeup = -threshold * (1 - 1 / ratio) * 0.45;
  for (let i = 0; i < l.length; i++) {
    const over = gainToDb(env[i] + 1e-6) - threshold;
    const g = dbToGain((over > 0 ? -over * (1 - 1 / ratio) : 0) + makeup);
    l[i] *= g;
    r[i] *= g;
  }
}

/* ---------- space ---------- */

function chorusFx(x, amount, phase) {
  const dry = x.slice(), depth = 0.003 * RATE, base = 0.014 * RATE;
  for (let i = 0; i < x.length; i++) {
    const d = base + depth * Math.sin((2 * Math.PI * 0.8 * i) / RATE + phase), p = i - d, k = Math.floor(p);
    const wet = k >= 0 ? lerp(dry[k], dry[k + 1] || 0, p - k) : 0;
    x[i] = dry[i] * (1 - amount * 0.35) + wet * amount * 0.7;
  }
}

function pingPong(l, r, mix, time, feedback) {
  const d = Math.max(1, Math.round(time * RATE)), n = l.length;
  const wl = new Float32Array(n), wr = new Float32Array(n);
  for (let i = d; i < n; i++) {
    const input = (l[i - d] + r[i - d]) * 0.5;
    wl[i] = input + wr[i - d] * feedback;
    wr[i] = wl[i - d] * feedback;
  }
  for (let i = 0; i < n; i++) {
    l[i] += wl[i] * mix;
    r[i] += wr[i] * mix;
  }
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], ALLPASS = [556, 441, 341, 225], SPREAD = 23;
/** Freeverb-style stereo reverb. */
function reverbFx(l, r, mix, size) {
  const n = l.length, feedback = lerp(0.72, 0.93, size), damp = 0.3, scale = RATE / 44100, pre = Math.round(lerp(0.004, 0.03, size) * RATE);
  const input = new Float32Array(n);
  for (let i = pre; i < n; i++) input[i] = (l[i - pre] + r[i - pre]) * 0.03;
  const channel = (offset) => {
    const out = new Float32Array(n);
    for (const c of COMBS) {
      const buf = new Float32Array(Math.round((c + offset) * scale));
      let p = 0, store = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[p];
        store = y * (1 - damp) + store * damp;
        buf[p] = input[i] + store * feedback;
        if (++p === buf.length) p = 0;
        out[i] += y;
      }
    }
    for (const a of ALLPASS) {
      const buf = new Float32Array(Math.round((a + offset) * scale));
      let p = 0;
      for (let i = 0; i < n; i++) {
        const b = buf[p], y = b - out[i];
        buf[p] = out[i] + b * 0.5;
        if (++p === buf.length) p = 0;
        out[i] = y;
      }
    }
    return out;
  };
  const wl = channel(0), wr = channel(SPREAD), dry = 1 - mix * 0.5, wet = mix * 1.6;
  for (let i = 0; i < n; i++) {
    l[i] = l[i] * dry + wl[i] * wet;
    r[i] = r[i] * dry + wr[i] * wet;
  }
}

function widen(l, r, width) {
  for (let i = 0; i < l.length; i++) {
    const m = (l[i] + r[i]) / 2, s = ((l[i] - r[i]) / 2) * width;
    l[i] = m + s;
    r[i] = m - s;
  }
}

/** Extra seconds an effect needs to ring out. */
export function tailSeconds(fx) {
  const f = { ...NEUTRAL_FX, ...fx };
  const reverb = f.reverb > 0.01 ? lerp(0.8, 3.2, f.reverbSize) * Math.min(1, 0.5 + f.reverb) : 0;
  const delay = f.delay > 0.01 ? f.delayTime * Math.min(8, Math.log(0.03) / Math.log(Math.max(0.05, f.delayFeedback))) : 0;
  return Math.max(reverb, delay);
}

/** Blend effect settings towards neutral: this is what the intensity slider does. */
export function scaleFx(fx, amount) {
  const t = clamp(amount, 0, 1.5), out = { ...NEUTRAL_FX, eq: [...NEUTRAL_FX.eq], ...pick(fx, ["delayTime", "delayFeedback", "reverbSize"]) };
  for (const key of ["pitch", "speed", "drive", "crush", "punch", "comp", "multiband", "chorus", "delay", "reverb", "width"]) {
    if (fx[key] !== undefined) out[key] = lerp(NEUTRAL_FX[key], fx[key], t);
  }
  for (const key of ["drive", "crush", "comp", "multiband", "chorus", "delay", "reverb"]) out[key] = clamp(out[key], 0, 1);
  out.punch = clamp(out.punch, -1, 1);
  out.width = clamp(out.width, 0, 2);
  out.speed = clamp(out.speed, 0.25, 4);
  // Frequencies move on a log scale so half intensity sounds like half the effect.
  if (fx.lowCut) out.lowCut = clamp(Math.exp(lerp(Math.log(20), Math.log(fx.lowCut), t)), 20, 18000);
  if (fx.highCut) out.highCut = clamp(Math.exp(lerp(Math.log(20000), Math.log(fx.highCut), t)), 60, 20000);
  if (fx.eq) out.eq = fx.eq.map((g) => clamp(g * t, -24, 24));
  if (fx.sweep && t > 0.01) out.sweep = { ...fx.sweep, amount: Math.min(1, t) };
  return out;
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

/** Run one effect chain. Returns new channels, possibly longer because of tails. */
export function applyFx(stereo, fx, { tail = true } = {}) {
  const f = { ...NEUTRAL_FX, ...fx };
  let [l, r] = pitchShift(stereo, f.pitch);
  if (Math.abs(f.speed - 1) > 0.005) [l, r] = timeStretch([l, r], 1 / f.speed);
  const extra = tail ? Math.round(tailSeconds(f) * RATE) : 0;
  l = extend(l, extra);
  r = extend(r, extra);
  for (const c of eqFilters(f)) {
    runBiquad(l, c);
    runBiquad(r, c);
  }
  if (f.sweep) {
    sweepFilter(l, f.sweep, f.sweep.amount ?? 1);
    sweepFilter(r, f.sweep, f.sweep.amount ?? 1);
  }
  if (Math.abs(f.punch) > 0.01) transientShape(l, r, f.punch);
  if (f.drive > 0.01) { saturate(l, f.drive); saturate(r, f.drive); }
  if (f.crush > 0.01) { bitcrush(l, f.crush); bitcrush(r, f.crush); }
  if (f.comp > 0.01) compress(l, r, f.comp);
  if (f.multiband > 0.01) [l, r] = glue([l, r], f.multiband);
  if (f.chorus > 0.01) { chorusFx(l, f.chorus, 0); chorusFx(r, f.chorus, Math.PI / 2); }
  if (f.delay > 0.01) pingPong(l, r, f.delay, f.delayTime, f.delayFeedback);
  if (f.reverb > 0.01) reverbFx(l, r, f.reverb, f.reverbSize);
  if (Math.abs(f.width - 1) > 0.01) widen(l, r, f.width);
  return [l, r];
}

function extend(x, extra) {
  const out = new Float32Array(x.length + extra);
  out.set(x);
  return out;
}

/* ---------- level ---------- */

export function peakOf([l, r]) {
  let p = 0;
  for (let i = 0; i < l.length; i++) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i]));
  return p;
}

export function applyGain([l, r], g) {
  for (let i = 0; i < l.length; i++) {
    l[i] *= g;
    r[i] *= g;
  }
}

/** Look-ahead peak limiter, so no render can clip. */
export function limit([l, r], ceilingDb = -1) {
  const ceiling = dbToGain(ceilingDb), look = Math.round(0.003 * RATE), release = Math.exp(-1 / (0.08 * RATE)), n = l.length;
  if (peakOf([l, r]) <= ceiling) return;
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(l[i]), Math.abs(r[i]));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  // Sliding minimum over the look-ahead window.
  const queue = new Int32Array(n);
  let head = 0, tail = 0, g = 1, next = 0;
  for (let i = 0; i < n; i++) {
    while (next < n && next <= i + look) {
      while (tail > head && need[queue[tail - 1]] >= need[next]) tail--;
      queue[tail++] = next++;
    }
    while (queue[head] < i) head++;
    const target = need[queue[head]];
    g = target < g ? Math.max(target, g - (g - target) * 0.06) : target + (g - target) * release;
    const safe = Math.min(g, need[i]);
    l[i] *= safe;
    r[i] *= safe;
  }
}

export const FADE_CURVES = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  equal: (t) => Math.sin((t * Math.PI) / 2),
  slow: (t) => t * t * t,
  fast: (t) => 1 - (1 - t) ** 3,
};

export function applyFades([l, r], fadeIn, fadeOut, curve = "smooth") {
  const shape = FADE_CURVES[curve] || FADE_CURVES.smooth, n = l.length;
  let a = Math.round(Math.max(0, fadeIn) * RATE), b = Math.round(Math.max(0, fadeOut) * RATE);
  if (a + b > n) {
    const k = n / (a + b);
    a = Math.floor(a * k);
    b = Math.floor(b * k);
  }
  for (let i = 0; i < a; i++) {
    const g = shape(i / a);
    l[i] *= g;
    r[i] *= g;
  }
  for (let i = 0; i < b; i++) {
    const g = shape(i / b), o = n - 1 - i;
    l[o] *= g;
    r[o] *= g;
  }
}

/** Balance law: centre is untouched, one side is attenuated. The position may travel. */
function applyPan([l, r], from, to) {
  const n = l.length, block = 64;
  for (let i = 0; i < n; i += block) {
    const pan = from + (to - from) * (i / n), g = Math.cos((Math.abs(pan) * Math.PI) / 2), side = pan > 0 ? l : r;
    for (let k = i; k < i + block && k < n; k++) side[k] *= g;
  }
}

/* ---------- alignment ---------- */

/** Where the sound starts, where it hits, and where it ends, in seconds. */
export function landmarks(stereo) {
  const m = loudestMoment(stereo);
  if (m.silent) return m;
  // A sharp attack is the hit itself; swells and whooshes keep their loudest moment.
  const attack = attackOf(stereo, m);
  return attack > 0 ? { ...m, peak: attack / RATE } : m;
}

function loudestMoment([l, r]) {
  const block = 240, blocks = Math.max(1, Math.floor(l.length / block)), rms = new Float32Array(blocks);
  let max = 0;
  for (let b = 0; b < blocks; b++) {
    let s = 0;
    for (let i = b * block; i < (b + 1) * block && i < l.length; i++) s += l[i] * l[i] + r[i] * r[i];
    rms[b] = Math.sqrt(s / (2 * block));
    if (rms[b] > max) max = rms[b];
  }
  if (max < 1e-5) return { onset: 0, peak: 0, end: l.length / RATE, silent: true };
  let onset = 0, end = blocks - 1, peak = 0;
  while (onset < blocks && rms[onset] < max * 0.03) onset++;
  while (end > onset && rms[end] < max * 0.01) end--;
  // The hit is where a 25 ms view of the sound first gets close to its loudest. Single
  // blocks of noisy sounds differ by chance, which would move the hit between renders.
  const wide = new Float32Array(blocks);
  let top = 0;
  for (let b = 0; b < blocks; b++) {
    let sum = 0, count = 0;
    for (let k = Math.max(0, b - 2); k <= Math.min(blocks - 1, b + 2); k++, count++) sum += rms[k] * rms[k];
    wide[b] = Math.sqrt(sum / count);
    if (wide[b] > top) top = wide[b];
  }
  while (peak < blocks && wide[peak] < top * 0.8) peak++;
  return { onset: (onset * block) / RATE, peak: (peak * block) / RATE, end: ((end + 1) * block) / RATE, silent: false };
}

/** Downsampled peaks for drawing a waveform. */
export function waveform([l, r], points) {
  const out = new Float32Array(points), size = l.length / points;
  for (let p = 0; p < points; p++) {
    let m = 0;
    const to = Math.min(l.length, Math.floor((p + 1) * size)), step = Math.max(1, Math.floor(size / 200));
    for (let i = Math.floor(p * size); i < to; i += step) m = Math.max(m, Math.abs(l[i]), Math.abs(r[i]));
    out[p] = m;
  }
  return out;
}

/**
 * Where a moment of the recording ends up after a render, from the settings
 * alone. Effects can blur a measured peak; this keeps edits from drifting.
 */
export function mapMoment(seconds, length, settings, presetFx) {
  const s = { ...DEFAULT_CLIP, ...settings }, kept = Math.max(0, length - s.trimStart - s.trimEnd);
  let t = clamp(seconds - s.trimStart, 0, kept);
  if (s.reverse) t = kept - t;
  return t / (scaleFx(presetFx || {}, s.intensity / 100).speed * ((s.fx && s.fx.speed) || 1));
}

/* ---------- full clip render ---------- */

/**
 * Render a clip: trim, preset chain scaled by intensity, manual chain, the
 * category's `finish` chain, `level` (a function that sets loudness), `repeat`
 * (a function that loops the result), gain, fades. `maxDuration` / `minDuration` fit the result to the timeline.
 *
 * @returns {{channels:[Float32Array,Float32Array], duration:number, anchor:(t:number)=>number}}
 */
export function renderClip(stereo, settings, presetFx, { maxDuration, minDuration, finish, level, repeat } = {}) {
  const s = { ...DEFAULT_CLIP, ...settings };
  const total = stereo[0].length;
  const from = clamp(Math.round(s.trimStart * RATE), 0, Math.max(0, total - 1));
  const to = clamp(total - Math.round(s.trimEnd * RATE), from + 1, total);
  let out = [stereo[0].slice(from, to), stereo[1].slice(from, to)];
  if (s.reverse) out.forEach((c) => c.reverse());
  if (level) {
    // Same level into the chain whatever the recording, so compression and drive always bite alike.
    const p = peakOf(out);
    if (p > 1e-5) applyGain(out, 0.7 / p);
  }
  const preset = scaleFx(presetFx || {}, s.intensity / 100), manual = { ...NEUTRAL_FX, ...s.fx };
  out = applyFx(out, preset);
  out = applyFx(out, manual);
  if (finish && finish.fx) out = applyFx(out, scaleFx(finish.fx, finish.amount));
  if (typeof s.normalize === "number") {
    const p = peakOf(out);
    if (p > 1e-5) applyGain(out, dbToGain(s.normalize) / p);
  }
  if (level) level(out);
  if (repeat) out = repeat(out);
  applyGain(out, dbToGain(s.gain));
  const panTo = typeof s.panEnd === "number" ? s.panEnd : s.pan;
  if (s.pan || panTo) applyPan(out, clamp(s.pan, -1, 1), clamp(panTo, -1, 1));
  let fadeOut = s.fadeOut;
  if (maxDuration && out[0].length > maxDuration * RATE) {
    const n = Math.max(1, Math.floor(maxDuration * RATE));
    out = [out[0].slice(0, n), out[1].slice(0, n)];
    fadeOut = Math.max(fadeOut, Math.min(0.25, maxDuration * 0.25));
  }
  applyFades(out, s.fadeIn, fadeOut, s.fadeCurve);
  limit(out);
  if (minDuration && out[0].length < minDuration * RATE) {
    const extra = Math.ceil(minDuration * RATE) - out[0].length;
    out = [extend(out[0], extra), extend(out[1], extra)];
  }
  return { channels: out, duration: out[0].length / RATE };
}
