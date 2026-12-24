/**
 * The plugin's ear. Every recording is measured before it is used: how fast it
 * starts, whether it holds one sound or several, how much bass and clipping it
 * has. What is wrong is asked for again; what remains is corrected.
 */
import { RATE, landmarks, peakOf } from "./dsp.js";

const HOP = 480; // 10 ms
const DB = (v) => 10 * Math.log10(v + 1e-12);

/** Level every 10 ms in dB, over a 30 ms view. */
export function contour([l, r]) {
  const n = Math.max(1, Math.ceil(l.length / HOP)), power = new Float32Array(n), out = new Float32Array(n);
  for (let b = 0; b < n; b++) {
    let s = 0;
    for (let i = b * HOP, to = Math.min(l.length, i + HOP); i < to; i++) s += l[i] * l[i] + r[i] * r[i];
    power[b] = s / (2 * HOP);
  }
  for (let b = 0; b < n; b++) out[b] = DB((power[Math.max(0, b - 1)] + power[b] + power[Math.min(n - 1, b + 1)]) / 3);
  return out;
}

/** Largest rise in level within 120 ms, counted in the top 26 dB: anything lower is under the score. */
export function steepest(stereo) {
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120), floor = top - 26;
  let worst = 0;
  for (let b = -12; b < env.length; b++) {
    const before = b < 0 ? floor : Math.max(floor, env[b]), after = Math.max(floor, env[Math.min(env.length - 1, b + 12)]);
    worst = Math.max(worst, after - before);
  }
  return worst;
}

/** Separate sounds in a recording: stretches above -22 dB with a real gap between them. */
export function separate(stereo) {
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120), out = [];
  let open = null, quiet = 0;
  for (let b = 0; b < env.length; b++) {
    if (env[b] > top - 22) {
      if (!open) out.push((open = { from: b, to: b, level: -120 }));
      open.to = b;
      open.level = Math.max(open.level, env[b]);
      quiet = 0;
    } else if (open && env[b] < top - 30 && ++quiet >= 9) open = null;
  }
  return out.map((s) => ({ from: (s.from * HOP) / RATE, to: ((s.to + 1) * HOP) / RATE, level: s.level }));
}

/** Share of energy below 140 Hz. */
function bass(x) {
  const k = 1 - Math.exp((-2 * Math.PI * 140) / RATE);
  let low = 0, a = 0, all = 1e-9;
  for (let i = 0; i < x.length; i++) {
    low += k * (x[i] - low);
    a += low * low;
    all += x[i] * x[i];
  }
  return a / all;
}

const SHORT = new Set(["impact", "ui", "pop", "stinger", "sub"]);
/** Fastest rise a gentle sound may have, in dB over 120 ms. */
export const GENTLE_RISE = 9;

/** What a listener would object to. An empty list means the take is good. */
export function listen(stereo, { category, duration, gentle, passage }) {
  const m = landmarks(stereo), reasons = [], length = stereo[0].length / RATE;
  if (m.silent || peakOf(stereo) < 0.004) return { ok: false, reasons: ["weak"], rise: 0 };
  const rise = steepest(stereo);
  if (gentle && category !== "ambience" && rise > GENTLE_RISE + 5) reasons.push("sudden");
  if (gentle && category === "ambience" && separate(stereo).length > 2) reasons.push("sudden");
  if (m.onset > Math.max(0.4, length * 0.35) && category !== "riser") reasons.push("late");
  if (gentle && !passage && category !== "ambience" && bass(stereo[0]) > 0.75) reasons.push("bass");
  // The body is strengthened later, but only what is there can sound natural.
  if (passage && bass(stereo[0]) < 0.015) reasons.push("thin");
  if (SHORT.has(category) && separate(stereo).length > 1) reasons.push("several");
  if (!SHORT.has(category) && category !== "foley" && m.end - m.onset < Math.min(duration, length) * 0.35) reasons.push("empty");
  return { ok: !reasons.length, reasons, rise };
}

/**
 * When a short sound came as a series, keep the loudest one. Returns trims in
 * seconds, or null when nothing needs cutting.
 */
export function isolate(stereo, category) {
  if (!SHORT.has(category)) return null;
  const parts = separate(stereo), length = stereo[0].length / RATE;
  if (parts.length < 2) return null;
  const best = parts.reduce((a, b) => (b.level > a.level + 0.5 ? b : a)), next = parts[parts.indexOf(best) + 1];
  return { trimStart: Math.max(0, best.from - 0.02), trimEnd: next ? Math.max(0, length - next.from + 0.04) : 0 };
}

/**
 * Make a sudden start impossible. The level may climb at most `perSecond` dB,
 * beginning from silence, so whatever was recorded becomes a swell.
 */
export function ease(stereo, perSecond = 68) {
  // Taking down a loud moment makes what is left the new reference, so look again.
  for (let pass = 0; pass < 3; pass++) {
    const next = easeOnce(stereo, perSecond);
    if (next === stereo) break;
    stereo = next;
  }
  return stereo;
}
function easeOnce(stereo, perSecond) {
  const env = contour(stereo), n = env.length, top = env.reduce((a, b) => Math.max(a, b), -120), floor = top - 52, stepDb = (perSecond * HOP) / RATE;
  const gain = new Float32Array(n + 1);
  let allowed = floor, needed = false;
  for (let b = 0; b < n; b++) {
    const now = Math.max(floor, env[b]);
    allowed = Math.min(now, allowed + stepDb);
    gain[b] = allowed - now;
    if (gain[b] < -0.5) needed = true;
  }
  gain[n] = gain[n - 1];
  if (!needed) return stereo;
  // Look a little ahead, so the turn-down is in place before the sound arrives.
  const ahead = gain.map((_, b) => Math.min(...gain.subarray(b, Math.min(n + 1, b + 3))));
  return stereo.map((x) => {
    const out = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const p = i / HOP, b = p | 0, g = ahead[b] + (ahead[Math.min(n, b + 1)] - ahead[b]) * (p - b);
      out[i] = x[i] * 10 ** (g / 20);
    }
    return out;
  });
}

/**
 * Hold back sudden swells in quiet music: whenever a moment stands more than
 * `room` dB above the last three seconds, it is brought down to that. Slow
 * growth passes untouched. `inside(t)` says where this applies.
 */
export function steady(stereo, start, inside, room = 5) {
  const env = contour(stereo), n = env.length, gain = new Float32Array(n + 1), span = 300;
  let sum = 0;
  const power = env.map((v) => 10 ** (v / 10)), whole = power.reduce((a, b) => a + b, 0) / n;
  // The opening is judged against the piece as a whole.
  const queue = new Float32Array(span).fill(whole);
  sum = whole * span;
  let changed = false;
  for (let b = 0; b < n; b++) {
    const slow = DB(sum / span), over = env[b] - slow - room;
    if (over > 0 && inside(start + (b * HOP) / RATE)) {
      gain[b] = -over;
      changed = changed || over > 0.5;
    }
    const kept = power[b] * 10 ** (gain[b] / 10);
    sum += kept - queue[b % span];
    queue[b % span] = kept;
  }
  if (!changed) return stereo;
  // Ease in over 60 ms before the moment and let go over 250 ms after it.
  for (let b = 1; b <= n; b++) gain[b] = Math.min(gain[b], gain[b - 1] + 0.6);
  for (let b = n - 1; b >= 0; b--) gain[b] = Math.min(gain[b], gain[b + 1] + 1.5);
  for (const x of stereo) for (let i = 0; i < x.length; i++) {
    const p = i / HOP, b = p | 0;
    x[i] *= 10 ** ((gain[b] + (gain[Math.min(n, b + 1)] - gain[b]) * (p - b)) / 20);
  }
  return stereo;
}
