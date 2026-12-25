/**
 * Turns a raw recording into a finished scene transition: a deep body under
 * the sound, a swell drawn from silence to the change of scene, and an echo
 * that dies away in one large dark hall shared by the whole film. Whatever the
 * recording was like, every passage has the same shape, balance and space, so
 * they belong together while their material stays their own.
 */
import { energy, filter, splitBands, steep as twice } from "./bands.js";
import { RATE, biquad, resample, timeStretch } from "./dsp.js";
import { bodyOf, engineer, fitLength } from "./engineer.js";
import { contour } from "./listen.js";
import { climax } from "./sync.js";

const round2 = (v) => Math.round(v * 100) / 100, HOP = 480, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), gainOf = (db) => 10 ** (db / 20);

const db = (e) => 10 * Math.log10(e);

/* ---------- balance ---------- */

const EDGES = [160, 500, 1800, 5500];
/** Level of each band relative to the whole: what makes a passage deep instead of thin. */
const BALANCE = { gentle: [-4.5, -4, -8.5, -17, -28], lively: [-5, -4.5, -6.5, -12.5, -20] };

/** Centre of the recording's energy in Hz, from its zero crossings around the loudest part. */
function centre(x) {
  let n = 0;
  for (let i = 1; i < x.length; i++) if ((x[i] >= 0) !== (x[i - 1] >= 0)) n++;
  return clamp((n * RATE) / (2 * x.length), 60, 9000);
}

/**
 * A deep layer made from the recording itself, played far slower, like tape:
 * hiss becomes wind in a canyon, cloth becomes a slow heavy movement.
 */
function depthLayer(mono, at, length) {
  const reach = Math.round(1.2 * RATE), from = clamp(Math.round(at * RATE) - reach, 0, Math.max(0, mono.length - 2 * reach)), slow = clamp(centre(mono.subarray(from, from + 2 * reach)) / 75, 1, 40);
  // Played so slowly, only the first moment of it is heard, so silence before the sound is passed over.
  const step = 480, last = Math.max(from, Math.min(mono.length, from + 2 * reach) - Math.ceil(length / slow) - step), quiet = energy(mono.subarray(from, from + 2 * reach)) * 1e-5;
  let begin = from;
  while (begin < last && energy(mono.subarray(begin, begin + step)) < quiet) begin += step;
  const piece = mono.slice(begin, from + 2 * reach);
  // Only what lies under 150 Hz is kept, so it is made at a sixteenth of the rate and is cheap.
  const S = 16, size = Math.ceil(length / S) + 2, whole = Math.floor((piece.length * slow) / S);
  let deep = resample(piece, S / slow, Math.min(whole, size));
  if (deep.length < size) {
    const out = new Float32Array(size), n = deep.length, c = Math.max(1, Math.min(Math.round((0.6 * RATE) / S), n >> 2));
    for (let start = 0; start < size; start += n - c) for (let i = 0; i < n && start + i < size; i++) {
      let g = 1;
      if (start && i < c) g = Math.sin(((i / c) * Math.PI) / 2);
      if (i >= n - c) g *= Math.cos((((i - n + c) / c) * Math.PI) / 2);
      out[start + i] += deep[i] * g;
    }
    deep = out;
  }
  deep = twice(filter(deep, biquad("highpass", 34 * S)), "lowpass", 130 * S);
  // Even out its level: the shape is drawn afterwards.
  let e = energy(deep.subarray(0, 600));
  const k = 1 - Math.exp(-S / (0.35 * RATE)), floor = energy(deep) * 0.05, out = new Float32Array(length);
  for (let i = 0; i < size; i++) {
    e += k * (deep[i] * deep[i] - e);
    deep[i] /= Math.sqrt(e + floor);
  }
  for (let i = 0; i < length; i++) {
    const q = i / S, j = q | 0;
    out[i] = deep[j] + (deep[j + 1] - deep[j]) * (q - j);
  }
  return out;
}

/* ---------- shape ---------- */

/** Wanted level in dB at every 10 ms: up from silence, a rounded top on the change, down again. */
export function drawnShape(length, { lead, tail, category }) {
  const n = Math.ceil(length / HOP) + 1, out = new Float32Array(n);
  for (let b = 0; b < n; b++) {
    const t = (b * HOP) / RATE;
    if (t < lead) out[b] = -54 * (1 - t / lead) ** (category === "riser" ? 1.45 : 1.75);
    else {
      const y = (t - lead) / tail;
      out[b] = y >= 1 ? -90 : -34 * y ** 1.25 - (y > 0.8 ? ((y - 0.8) / 0.2) ** 2 * 40 : 0);
    }
  }
  return out;
}

/** Round off clicks and slaps: no instant may stand far above the quarter second around it. */
function round(channels) {
  for (let pass = 0; pass < 2; pass++) {
    const env = contour(channels), n = env.length, gain = new Float32Array(n + 1);
    for (let b = 0; b < n; b++) {
      let s = 0, c = 0;
      for (let k = Math.max(0, b - 13); k <= Math.min(n - 1, b + 13); k++, c++) s += 10 ** (env[k] / 10);
      gain[b] = Math.min(0, db(s / c + 1e-12) + 3 - env[b]);
    }
    const even = gain.map((_, b) => Math.min(gain[b], ((gain[Math.max(0, b - 1)] + gain[Math.min(n, b + 1)]) / 2)));
    for (const x of channels) for (let i = 0; i < x.length; i++) {
      const p = i / HOP, b = p | 0;
      x[i] *= gainOf(even[b] + (even[Math.min(n, b + 1)] - even[b]) * (p - b));
    }
  }
}

/** Bring the sound to the drawn shape: louder moments come down, weaker ones up a little. */
function follow(channels, shape, most) {
  const env = contour(channels), n = env.length, smooth = new Float32Array(n), gain = new Float32Array(n + 1);
  for (let b = 0; b < n; b++) {
    let s = 0, c = 0;
    for (let k = Math.max(0, b - 7); k <= Math.min(n - 1, b + 7); k++, c++) s += 10 ** (env[k] / 10);
    // The peak of a short burst counts, or it would stand out of the average.
    smooth[b] = Math.max(db(s / c + 1e-12), env[b] - 3);
  }
  const top = smooth.reduce((a, b) => Math.max(a, b), -120);
  for (let b = 0; b < n; b++) gain[b] = Math.min(most, shape[b] - (smooth[b] - top));
  gain[n] = gain[n - 1];
  const even = gain.map((_, b) => { let s = 0, c = 0; for (let k = Math.max(0, b - 3); k <= Math.min(n, b + 3); k++, c++) s += gain[k]; return Math.min(s / c, gain[b] + 2); });
  return channels.map((x) => {
    const out = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const p = i / HOP, b = p | 0;
      out[i] = x[i] * gainOf(even[b] + (even[Math.min(n, b + 1)] - even[b]) * (p - b));
    }
    return out;
  });
}

/** A low-pass that opens towards the change and closes behind it: the sound comes from afar and leaves again. */
function openAndClose(x, lead, tail, { far, near }) {
  const out = new Float32Array(x.length), B = 96;
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < x.length; i += B) {
    const t = i / RATE, y = t < lead ? (t / lead) ** 1.6 : Math.max(0, 1 - (t - lead) / tail) ** 1.3, freq = Math.exp(Math.log(far) + (Math.log(near) - Math.log(far)) * y);
    const c = biquad("lowpass", freq, 0.62);
    for (let j = i; j < Math.min(x.length, i + B); j++) {
      const v = x[j], p = c.b0 * v + a1;
      a1 = c.b1 * v - c.a1 * p + a2;
      a2 = c.b2 * v - c.a2 * p;
      const q = c.b0 * p + b1;
      b1 = c.b1 * p - c.a1 * q + b2;
      b2 = c.b2 * p - c.a2 * q;
      out[j] = q;
    }
  }
  return out;
}

/* ---------- space ---------- */

const LINES = [1557, 1871, 2243, 2521, 2897, 3271, 3637, 4177], DIFFUSE = [229, 347, 541, 787];
/**
 * A large dark hall: eight delay lines that feed each other, so the echo is
 * dense and smooth. `seconds` is the time to fall by 60 dB; highs die sooner.
 */
export function hall([l, r], seconds, dark = 0.45) {
  const n = l.length, out = [new Float32Array(n), new Float32Array(n)], lines = LINES.map((d) => new Float32Array(d)), at = new Int32Array(8), low = new Float64Array(8), keep = LINES.map((d) => 10 ** ((-3 * d) / (seconds * RATE)));
  const pre = Math.round(0.035 * RATE), inputs = [l, r].map((x, side) => {
    let y = new Float32Array(n);
    y.set(x.subarray(0, n - pre), pre);
    for (const d of DIFFUSE) {
      const size = d + side * 31, buffer = new Float32Array(size);
      for (let i = 0, p = 0; i < n; i++) {
        const held = buffer[p], v = y[i] - 0.62 * held;
        buffer[p] = v;
        y[i] = held + 0.62 * v;
        if (++p === size) p = 0;
      }
    }
    return y;
  });
  const v = new Float64Array(8);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const raw = lines[k][at[k]];
      low[k] += (1 - dark) * (raw - low[k]);
      v[k] = low[k] * keep[k];
      sum += v[k];
    }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) {
      lines[k][at[k]] = v[k] - sum + inputs[k & 1][i] * 0.35;
      if (++at[k] === LINES[k]) at[k] = 0;
    }
    out[0][i] = v[0] - v[2] + v[4] - v[6];
    out[1][i] = v[1] - v[3] + v[5] - v[7];
  }
  return out;
}

/** Soft repeats that move from side to side and get darker, before the hall takes over. */
function echoes([l, r], time, feedback) {
  const n = l.length, d = Math.round(time * RATE), a = new Float32Array(n), b = new Float32Array(n);
  let la = 0, lb = 0;
  for (let i = d; i < n; i++) {
    la += 0.18 * ((l[i - d] + r[i - d]) * 0.5 + b[i - d] * feedback - la);
    lb += 0.18 * (a[i - d] * feedback - lb);
    a[i] = la;
    b[i] = lb;
  }
  return [a, b];
}

/* ---------- the whole passage ---------- */

/** How deep and how long: chosen by the user. */
export const DEPTH = { light: { low: -4, wet: -4, ring: 0.7 }, deep: { low: 0, wet: 0, ring: 1 }, deeper: { low: 2.5, wet: 2.5, ring: 1.35 } };

/**
 * @param {[Float32Array,Float32Array]} recording
 * @param {{category:string,gentle:boolean,lead:number,tail:number,ring:number,depth?:string}} p seconds before the
 *   change, seconds the sound itself lasts after it, and seconds of echo after that
 * @returns {[Float32Array,Float32Array]} the change of scene is at `p.lead` seconds
 */
export function buildPassage(recording, p) {
  if (p.own) return placeInHall(recording, p);
  const { category, gentle, lead } = p, d = DEPTH[p.depth] || DEPTH.deep, tail = p.tail, ring = p.ring * d.ring;
  let source = recording, at = climax(source, category);
  const length = source[0].length / RATE, before = Math.max(0.05, at), after = Math.max(0.05, length - at);
  // A recording that is too short is slowed down, up to twice its length.
  const slow = clamp(Math.max((lead * 0.75) / before, (tail * 0.6) / after), 1, 2);
  if (slow > 1.08) {
    source = timeStretch(source, slow);
    at = climax(source, category);
  }
  const total = Math.round((lead + tail + ring) * RATE), offset = Math.round((lead - at) * RATE);
  const dry = source.map((x) => {
    const y = new Float32Array(total), from = Math.max(0, -offset), to = Math.min(x.length, total - offset);
    if (to > from) y.set(x.subarray(from, to), from + offset);
    // Ends of the recording are eased, wherever they fall.
    const edge = Math.round(0.12 * RATE), a = from + offset, b = to + offset;
    for (let i = 0; i < edge; i++) {
      if (a + i < total) y[a + i] *= i / edge;
      if (b - 1 - i >= 0) y[b - 1 - i] *= i / edge;
    }
    return y;
  });

  round(dry);
  // The echo of the sound, played backwards, leads into it: it seems to arrive from far away.
  const close = Math.round(0.7 * RATE), moment = Math.round(lead * RATE), heart = dry.map((x) => {
    const y = new Float32Array(moment + close);
    for (let i = Math.max(0, moment - close); i < y.length && i < total; i++) y[y.length - 1 - i] = x[i] * Math.cos(((i - moment) / close) * (Math.PI / 2)) ** 2;
    return y;
  }), arriving = hall(heart, lead * 1.5, 0.35).map((x) => x.reverse());
  const span = [Math.max(0, moment - Math.round(0.5 * RATE)), moment], loud = (list) => list.reduce((sum, x) => sum + energy(x.subarray(...span)), 0), into = Math.sqrt(loud(dry) / Math.max(1e-14, loud(arriving))) * 0.9;
  dry.forEach((x, c) => {
    // It gives way to the sound itself at the change.
    const last = Math.min(arriving[c].length, total);
    for (let i = 0; i < last; i++) x[i] += arriving[c][i] * into * (i < moment ? 1 : Math.max(0, 1 - (i - moment) / (0.25 * RATE)));
  });

  // Balance: each band to its place, within reason, so nothing is turned into noise.
  const wanted = BALANCE[gentle ? "gentle" : "lively"], split = dry.map((x) => splitBands(x, EDGES)), body = [Math.round((lead * 0.5) * RATE), Math.round((lead + tail * 0.5) * RATE)];
  const level = wanted.map((_, k) => energy(split[0][k].subarray(...body)) + energy(split[1][k].subarray(...body))), whole = level.reduce((a, b) => a + b, 0);
  const gains = wanted.map((w, k) => gainOf(clamp(w + (k === 0 ? d.low : 0) - db(level[k] / whole), k === 0 ? -14 : -26, k === 0 ? 8 : 9)));
  const deep = depthLayer(source[0].map((v, i) => (v + source[1][i]) / 2), at, total);
  const shape = drawnShape(total, { lead, tail, category }), mixed = split.map((bs) => {
    const y = new Float32Array(total);
    for (let k = 0; k < 5; k++) for (let i = 0; i < total; i++) y[i] += bs[k][i] * gains[k];
    return y;
  });
  const moved = follow(mixed.map((x) => openAndClose(x, lead, tail, gentle ? { far: 260, near: 5200 } : { far: 380, near: 9500 })), shape, 8);
  // The deep layer swells a little ahead and leaves last, so the passage grows out of the ground.
  const under = drawnShape(total, { lead, tail: tail * 1.35, category }), scope = [Math.max(0, Math.round((lead - 0.6) * RATE)), Math.round((lead + tail * 0.6) * RATE)];
  const layer = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const q = i / HOP, b = q | 0;
    layer[i] = deep[i] * gainOf(under[b] + (under[Math.min(under.length - 1, b + 1)] - under[b]) * (q - b));
  }
  // Its level follows from what is missing, so every passage is equally deep.
  const all = (energy(moved[0].subarray(...scope)) + energy(moved[1].subarray(...scope))) / 2, own = moved.reduce((sum, x) => sum + energy(twice(x.subarray(scope[0], scope[1]), "lowpass", EDGES[0])), 0) / 2;
  const part = Math.min(0.75, gainOf(wanted[0] + d.low) ** 2 * 1.25), missing = Math.max((part / (1 - part)) * Math.max(0, all - own) - own, 0.08 * all), scale = Math.sqrt(missing / Math.max(0.004, energy(layer.subarray(...scope))));
  for (let i = 0; i < total; i++) {
    moved[0][i] += layer[i] * scale;
    moved[1][i] += layer[i] * scale;
  }

  // The engineer holds the finished body together before it enters the room.
  let report = null;
  if (p.engineer) {
    const treated = engineer(moved, { category, gentle }, p.engineer);
    report = { ...treated.report, stretch: slow > 1.08 ? round2(slow) : 1 };
    treated.channels.forEach((x, c) => moved[c].set(x));
  }

  // Space: echoes into the hall. The room answers most after the change, not over the swell.
  const echo = echoes(moved, gentle ? 0.46 : 0.31, 0.5), send = moved.map((x, c) => x.map((v, i) => v + echo[c][i] * 0.55)), wet = hall(send, Math.max(1.4, ring * 1.15), gentle ? 0.5 : 0.4);
  const level0 = Math.sqrt(moved.reduce((s, x) => s + energy(x), 0) / Math.max(1e-14, wet.reduce((s, x) => s + energy(x), 0))), wetGain = level0 * gainOf((gentle ? -1.5 : -3.5) + d.wet), change = Math.round(lead * RATE);
  const out = moved.map((x, c) => {
    const y = new Float32Array(total), room = filter(wet[c], biquad("highpass", 55));
    for (let i = 0; i < total; i++) {
      const open = i < change ? 0.45 + 0.35 * (i / change) ** 2 : Math.min(1, 0.8 + (0.2 * (i - change)) / (0.5 * RATE));
      y[i] = x[i] + (room[i] * open + echo[c][i] * gainOf(-9)) * wetGain;
    }
    return y;
  });
  if (report) out.report = report;
  // The very end always reaches silence by itself.
  const fade = Math.round(Math.min(ring * 0.6, 1.8) * RATE), first = Math.round(0.03 * RATE);
  for (const x of out) {
    for (let i = 0; i < first; i++) x[i] *= i / first;
    for (let i = 0; i < fade; i++) x[total - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  }
  return out;
}

/**
 * A sound from the user's own collection was already designed: its colour and
 * shape are kept. It only gets a beginning that cannot startle, its whole
 * natural end, and, if wanted, the hall the other passages share.
 */
function placeInHall(recording, p) {
  let source = recording, report = null;
  if (p.engineer) {
    // First as long as the change it belongs to, then balanced; both only as far as it stays itself.
    const before = bodyOf(recording, p.category), fitted = fitLength(recording, { category: p.category, lead: p.lead, tail: p.tail, tone: p.tone }), treated = engineer(fitted.channels, { category: p.category, gentle: p.gentle }, p.engineer);
    const after = bodyOf(fitted.channels, p.category);
    report = { ...treated.report, stretch: Math.max(fitted.before, fitted.after), from: round2(before.before + before.after), to: round2(after.before + after.after) };
    source = p.depth === "none" ? treated.channels : deepen(treated.channels, p, treated.report);
  }
  const { lead, gentle, category } = p, d = p.depth === "none" ? null : DEPTH[p.depth] || DEPTH.deep, at = climax(source, category), length = source[0].length / RATE;
  const rest = Math.min(length - at, p.tail + p.ring + 2.5, p.left ?? Infinity), ring = d ? Math.min(p.ring * d.ring, Math.max(0, (p.left ?? Infinity) - p.tail)) : 0, total = Math.max(1, Math.round((lead + Math.max(rest, d ? p.tail + ring : 0)) * RATE)), offset = Math.round((lead - at) * RATE);
  const cut = offset < 0, ease = Math.round((cut ? Math.min(lead * 0.6, 1.5) : gentle ? 0.06 : 0.004) * RATE), end = Math.min(total, offset + source[0].length), out = source.map((x) => {
    const y = new Float32Array(total), from = Math.max(0, offset);
    y.set(x.subarray(from - offset, end - offset), from);
    for (let i = 0; i < ease; i++) if (from + i < total) y[from + i] *= (0.5 - 0.5 * Math.cos((Math.PI * i) / ease)) ** 1.5;
    // A recording longer than its place leaves gently; its own silence at the end needs nothing.
    if (offset + x.length > total) for (let i = 0, n = Math.min(total, Math.round(1.2 * RATE)); i < n; i++) y[total - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
    return y;
  });
  if (report) out.report = report;
  if (!d) return out;
  const moment = Math.round(lead * RATE), loud = (list, a, b) => list.reduce((sum, x) => sum + energy(x.subarray(Math.max(0, a), b)), 0), around = loud(out, moment - Math.round(0.3 * RATE), moment + Math.round(0.3 * RATE));
  const echo = echoes(out, gentle ? 0.46 : 0.31, 0.45), wet = hall(out.map((x, c) => x.map((v, i) => v + echo[c][i] * 0.4)), Math.max(1.4, ring * 1.1), gentle ? 0.5 : 0.4);
  // The room is heard after the sound, about 11 dB under its loudest moment.
  const answer = loud(wet, moment, Math.min(total, moment + Math.round(0.8 * RATE))), level = Math.sqrt(around / Math.max(1e-14, answer)) * gainOf(-11 + d.wet * 1.4), fade = Math.round(Math.min(Math.max(ring, 0.4) * 0.6, 1.8) * RATE);
  out.forEach((x, c) => {
    const room = filter(wet[c], biquad("highpass", 55));
    for (let i = 0; i < total; i++) x[i] += room[i] * level * (i < moment ? 0.4 : 1);
    for (let i = 0; i < Math.min(fade, total); i++) x[total - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  });
  // A gentle sound with no rise of its own is led in by its reversed echo.
  if (gentle && at < 0.25 && lead > 0.6) {
    const n = moment + Math.round(0.4 * RATE), back = hall(out.map((x) => { const y = new Float32Array(n); for (let i = Math.max(0, moment - 2400); i < Math.min(n, total); i++) y[n - 1 - i] = x[i]; return y; }), lead * 1.4, 0.4).map((x) => x.reverse()), into = Math.sqrt(around / Math.max(1e-14, loud(back, moment - Math.round(0.3 * RATE), moment))) * gainOf(-5);
    out.forEach((x, c) => { for (let i = 0; i < Math.min(n, total); i++) x[i] += back[c][i] * into * (i < moment ? Math.min(1, i / 2400) : Math.max(0, 1 - (i - moment) / 9600)); });
  }
  return out;
}

/**
 * Give a thin sound a floor: a deep layer made from the sound itself, following
 * its own rise and fall, up to a natural share of the whole.
 */
function deepen(source, p, report) {
  const wanted = (p.gentle ? -7 : -8.5) + (DEPTH[p.depth] || DEPTH.deep).low * 0.6, own = report.heard ? report.heard.bands[0].level + (report.bands[0] ? report.bands[0].gain * 0.5 : 0) : 0;
  if (own >= wanted - 1) return source;
  const n = source[0].length, mono = source[0].map((v, i) => (v + source[1][i]) / 2), layer = depthLayer(mono, climax(source, p.category), n), env = contour(source), top = env.reduce((a, b) => Math.max(a, b), -120);
  const smooth = env.map((_, b) => { let s = 0, c = 0; for (let k = Math.max(0, b - 9); k <= Math.min(env.length - 1, b + 9); k++, c++) s += 10 ** (env[k] / 10); return Math.max(-60, db(s / c + 1e-12) - top); });
  for (let i = 0; i < n; i++) {
    const q = i / HOP, b = q | 0;
    layer[i] *= gainOf(smooth[b] + (smooth[Math.min(smooth.length - 1, b + 1)] - smooth[b]) * (q - b));
  }
  const share = Math.min(0.4, gainOf(wanted) ** 2), scale = Math.sqrt((((energy(source[0]) + energy(source[1])) / 2) * share) / (1 - share) / energy(layer));
  return source.map((x) => x.map((v, i) => v + layer[i] * scale));
}
