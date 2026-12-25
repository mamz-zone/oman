/**
 * The sound engineer: measures a sound, decides what it needs, does it, and
 * checks that it is still the same sound. Nothing here is a fixed preset; every
 * number follows from the recording and from the place it has in the film.
 */
import { RATE, attackOf, landmarks, timeStretch } from "./dsp.js";
import { MULTIBAND_EDGES, energy, multiband, splitBands, steep } from "./bands.js";
import { contour } from "./listen.js";
import { apart, climax, portrait } from "./sync.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), db = (e) => 10 * Math.log10(e), round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

/** Balance each kind of sound is brought towards: level of the four bands relative to the whole. */
const TARGET = {
  soft: [-5, -4, -9, -19], lively: [-6, -4.5, -6.5, -12], impact: [-4, -4.5, -9, -15], sub: [-1, -9, -24, -40],
  small: [-22, -9, -3.5, -6], ambience: [-10, -4.5, -8, -15], foley: [-14, -5, -5, -10],
};
const targetFor = (category, gentle) => TARGET[{ impact: "impact", stinger: "impact", sub: "sub", ui: "small", pop: "small", glitch: "small", ambience: "ambience", foley: "foley" }[category] || (gentle ? "soft" : "lively")];
/** How far the engineer may go: dB of tonal change, compression, and distance from the original. */
export const STRENGTH = { light: { reach: 3, squeeze: 0.5, distance: 2.6 }, balanced: { reach: 6, squeeze: 1, distance: 4 }, strong: { reach: 9, squeeze: 1.5, distance: 5.5 } };

/** What the engineer hears: balance, movement within each band, sharpness, and how long the sound really is. */
export function inspect(stereo) {
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120);
  let first = 0, last = env.length - 1;
  while (first < last && env[first] < top - 30) first++;
  while (last > first && env[last] < top - 30) last--;
  const from = first * 480, to = Math.min(stereo[0].length, (last + 1) * 480), split = stereo.map((x) => splitBands(x.subarray(from, to), MULTIBAND_EDGES));
  const power = [0, 1, 2, 3].map((b) => (energy(split[0][b]) + energy(split[1][b])) / 2), whole = power.reduce((a, b) => a + b, 0);
  const bands = power.map((p, b) => {
    // Short-time levels: their loudest tenth against their middle says how unruly a band is.
    const size = 1440, levels = [];
    for (let i = 0; i + size <= to - from; i += size) levels.push(db(energy(split[0][b].subarray(i, i + size))));
    levels.sort((x, y) => x - y);
    const at = (q) => (levels.length ? levels[Math.min(levels.length - 1, Math.floor(levels.length * q))] : db(p));
    return { level: round(db(p / whole)), loud: at(0.9), swing: round(at(0.9) - at(0.5)) };
  });
  // Sharpness: the ear's most sensitive octave against the warmth below it.
  const sharp = db((energy(steep(steep(stereo[0].subarray(from, to), "highpass", 2500), "lowpass", 5500)) + 1e-14) / whole);
  return { bands, sharp: round(sharp), seconds: round((last - first + 1) / 100, 2), start: first / 100, end: (last + 1) / 100, cutOff: env.length > 6 && Math.max(...env.slice(-4)) > top - 26 };
}

/** Settings for the multiband compressor, from what was heard. `amount` 0-1 scales all of it. */
export function decide(heard, { category, gentle }, { reach, squeeze }, amount = 1) {
  const target = targetFor(category, gentle);
  return heard.bands.map((b, k) => {
    let move = clamp(target[k] - b.level, -reach * 1.4, reach);
    // There is nothing in an empty band but noise: it is not raised.
    if (move > 0 && b.level < -38) move = 0;
    if (k >= 2 && gentle && heard.sharp > -12) move -= Math.min(3, (heard.sharp + 12) * 0.4);
    const unruly = clamp((b.swing - 3) / 9, 0, 1), ratio = 1 + (0.4 + unruly * 1.8) * squeeze * amount;
    return { threshold: round(b.loud - 3 - 5 * unruly * squeeze * amount), ratio: round(ratio, 2), gain: round(move * amount + (3 + 5 * unruly * squeeze * amount) * (1 - 1 / ratio) * 0.45) };
  });
}

/** How far a hit stands above what came just before it, in dB; 0 for sounds without a hit. */
function punch(stereo, at) {
  const mean = (a, b) => {
    let s = 1e-9, n = 0;
    for (let i = Math.max(0, Math.round(a * RATE)); i < Math.min(stereo[0].length, Math.round(b * RATE)); i++, n++) s += stereo[0][i] ** 2 + stereo[1][i] ** 2;
    return 10 * Math.log10(s / Math.max(1, n) + 1e-7);
  };
  return at < 0 ? 0 : Math.min(30, mean(at, at + 0.012) - mean(at - 0.05, at - 0.006));
}

/**
 * Treat one sound. If the result has moved too far from the original, it is
 * done again with a lighter hand, until it is clearly the same sound.
 */
export function engineer(stereo, context, strength = "balanced") {
  const limits = STRENGTH[strength] || STRENGTH.balanced, heard = inspect(stereo), before = portrait(stereo), split = stereo.map((x) => splitBands(x, MULTIBAND_EDGES)), edge = context.gentle ? -1 : attackOf(stereo), at = edge > 0 ? edge / RATE : -1, front = punch(stereo, at), struck = front > 8;
  let squeeze = limits.squeeze;
  for (let amount = 1; amount > 0.1; amount *= 0.6) {
    let settings, channels, reduction;
    // A hit keeps its front: hold less until it stands out as it did.
    for (let i = 0; i < 4; i++) {
      settings = decide(heard, context, { ...limits, squeeze }, amount);
      ({ channels, reduction } = multiband(stereo, settings, struck ? 4 : 1, split));
      if (!struck || punch(channels, at) > front - 1.5) break;
      squeeze *= i === 2 ? 0 : 0.45;
    }
    const distance = apart(before, portrait(channels));
    if (distance <= limits.distance) return { channels, report: { bands: settings, reduction, distance: round(distance), amount: round(amount, 2), heard } };
  }
  return { channels: stereo, report: { bands: [], reduction: [], distance: 0, amount: 0, heard } };
}

/** Seconds the sound carries before and after its moment, down to 18 dB under the top. */
export function bodyOf(stereo, category) {
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120), at = climax(stereo, category), k = clamp(Math.round(at * 100), 0, env.length - 1);
  let a = k, b = k;
  while (a > 0 && (env[a - 1] > top - 18 || (a > 6 && env[a - 6] > top - 18))) a--;
  while (b < env.length - 1 && (env[b + 1] > top - 18 || (b < env.length - 7 && env[b + 6] > top - 18))) b++;
  return { at, before: Math.max(0.03, at - a / 100), after: Math.max(0.03, b / 100 - at) };
}

/**
 * Make a sound as long as the change it belongs to. Air and noise bear a
 * longer stretch than notes do, and pitch never changes. What stretching
 * cannot reach is left to the echo that leads in and out: the sound is never
 * pulled until it falls apart. Returns the factors used.
 */
export function fitLength(stereo, { category, lead, tail, tone = 0 }) {
  const body = bodyOf(stereo, category), most = tone > 0.6 ? 1.15 : tone > 0.45 ? 1.35 : 1.7;
  const before = clamp((lead * 0.72) / body.before, 1, most), after = clamp((tail * 0.75) / body.after, 1, most);
  if (before < 1.06 && after < 1.06) return { channels: stereo, before: 1, after: 1 };
  const cut = Math.round(body.at * RATE), X = Math.min(960, cut, stereo[0].length - cut);
  // A note needs one factor for all of it; its cycles would not meet at the join.
  if (tone > 0.45 || X < 200) {
    const f = Math.min(most, Math.max(before, after));
    return { channels: timeStretch(stereo, f), before: round(f, 2), after: round(f, 2) };
  }
  const head = timeStretch(stereo.map((c) => c.slice(0, cut + X)), before), rest = timeStretch(stereo.map((c) => c.slice(cut)), after);
  const channels = head.map((h, c) => {
    const at = h.length - X, out = new Float32Array(at + rest[c].length);
    out.set(h.subarray(0, at));
    out.set(rest[c].subarray(X), h.length);
    for (let i = 0; i < X; i++) {
      const g = (i + 0.5) / X;
      out[at + i] = h[at + i] * Math.cos((g * Math.PI) / 2) + rest[c][i] * Math.sin((g * Math.PI) / 2);
    }
    return out;
  });
  return { channels, before: round(before, 2), after: round(after, 2) };
}

/**
 * Fades that suit the sound: they cover its own rise and fall, never its
 * moment. Placed as volume keyframes, so they stay visible and editable.
 */
export function chooseFades(stereo, { category, gentle, moment, loop }) {
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120), length = stereo[0].length / RATE, k = clamp(Math.round(moment * 100), 0, env.length - 1);
  const level = (b) => env[clamp(b, 0, env.length - 1)] - top;
  if (loop || category === "ambience") return { fadeIn: round(Math.min(2.5, length * 0.2), 2), fadeOut: round(Math.min(3, length * 0.25), 2) };
  // Loud at the first or last instant means the file was cut there: that edge needs a real fade.
  const abruptStart = level(3) > -20, abruptEnd = level(env.length - 5) > -30;
  const fadeIn = moment < 0.05 ? 0 : moment * (abruptStart ? 0.6 : gentle ? 0.4 : 0.2), rest = Math.max(0, length - moment), fadeOut = rest * (abruptEnd ? 0.7 : gentle ? 0.5 : 0.35);
  return { fadeIn: round(clamp(fadeIn, moment < 0.05 ? 0 : 0.01, Math.max(0.01, moment - 0.03)), 2), fadeOut: round(clamp(fadeOut, 0.03, Math.max(0.03, rest * 0.85)), 2), abruptStart, abruptEnd, quiet: level(k) };
}
/** One slider of multiband compression, for shaping a clip by hand. */
export function glue(stereo, amount) {
  return engineer(stereo, { category: "foley", gentle: false }, amount > 0.75 ? "strong" : amount > 0.35 ? "balanced" : "light").channels.map((x, c) => x.map((v, i) => stereo[c][i] + (v - stereo[c][i]) * Math.min(1, amount * 1.4)));
}
export const isSilent = (stereo) => landmarks(stereo).silent;

/** Times in the file and share of the full level: up, hold, down. */
export function fadePoints({ fadeIn, fadeOut, from, length }) {
  const end = Math.max(from + 0.02, length - 0.001), out = [];
  if (fadeIn > 0.02) out.push([from, 0], [Math.min(from + fadeIn, end), 1]);
  if (fadeOut > 0.02) out.push([Math.max(out.length ? out[1][0] + 0.001 : 0, end - fadeOut), 1], [end, 0]);
  return out;
}

/** The same fades in decibels, for a host that draws straight lines between decibels. */
export function decibelPoints(given) {
  const SILENT = -48, points = [];
  given.forEach(([time, share], i) => {
    // One point on the way makes such a line sound like a natural fade.
    if (i && given[i - 1][1] !== share) {
      const [t0, s0] = given[i - 1], k = share > s0 ? 0.4 : 0.6;
      points.push([t0 + (time - t0) * k, 0.4]);
    }
    points.push([time, share]);
  });
  return points.map(([time, share]) => [time, share <= 0 ? SILENT : Math.max(SILENT, 20 * Math.log10(share))]);
}

/** The same fades applied to samples, so listening in the panel sounds like the timeline. */
export function withFades(channels, points) {
  if (!points.length) return channels;
  const out = channels.map((c) => c.slice());
  for (let i = 0; i < points.length; i++) {
    const [t0, a] = i ? points[i - 1] : [0, points[0][1]], [t1, b] = points[i];
    if (a === 1 && b === 1) continue;
    const from = Math.round(t0 * RATE), to = i === points.length - 1 ? out[0].length : Math.min(out[0].length, Math.round(t1 * RATE)), span = Math.max(1, Math.round((t1 - t0) * RATE));
    for (const c of out) for (let k = from; k < to; k++) c[k] *= a + (b - a) * Math.min(1, (k - from) / span);
  }
  return out;
}
