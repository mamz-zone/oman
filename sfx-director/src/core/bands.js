import { RATE, biquad } from "./dsp.js";

export function filter(x, { b0, b1, b2, a1, a2 }) {
  let z1 = 0, z2 = 0;
  const n = x.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = x[i], y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    // In silence the memory shrinks for ever, and numbers that small are a hundred times slower.
    if (y < 1e-15 && y > -1e-15 && z1 < 1e-15 && z1 > -1e-15) z1 = z2 = 0;
    out[i] = y;
  }
  return out;
}
/** 24 dB per octave. */
export const steep = (x, type, freq) => filter(filter(x, biquad(type, freq, 0.54)), biquad(type, freq, 1.31));
export const energy = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return s / Math.max(1, x.length) + 1e-14; };

/** Linkwitz-Riley: low and high of one crossover add up with an even response. */
const cross = (x, type, freq) => filter(filter(x, biquad(type, freq, Math.SQRT1_2)), biquad(type, freq, Math.SQRT1_2));
/** What both sides of a crossover are together: the same sound, turned in phase. */
const turn = (x, freq) => {
  const { a1, a2 } = biquad("lowpass", freq, Math.SQRT1_2);
  return filter(x, { b0: a2, b1: a1, b2: 1, a1, a2 });
};

/**
 * Split at the given frequencies. Together the bands have exactly the balance
 * of the original; each lower band is turned in phase like those above it.
 */
export function splitBands(x, edges) {
  const out = [];
  let rest = x;
  edges.forEach((f, i) => {
    let low = cross(rest, "lowpass", f);
    rest = cross(rest, "highpass", f);
    for (const g of edges.slice(i + 1)) low = turn(low, g);
    out.push(low);
  });
  out.push(rest);
  return out;
}

export const MULTIBAND_EDGES = [140, 900, 4500];
const TIMES = [[0.03, 0.25], [0.015, 0.18], [0.006, 0.12], [0.003, 0.08]], STEP = 48;

/**
 * Four-band compressor. Each band has its own threshold, ratio and level, and
 * both channels move together, so the image stays where it is.
 * @param {{threshold:number, ratio:number, gain:number}[]} settings in dB, low to high
 * @param {number} patience above 1 it reacts later, so the front of a hit passes untouched
 * @param {Float32Array[][]} split the bands of each channel, when they are already known
 */
export function multiband(stereo, settings, patience = 1, split = stereo.map((x) => splitBands(x, MULTIBAND_EDGES))) {
  const n = stereo[0].length, out = stereo.map(() => new Float32Array(n)), reduction = [];
  settings.forEach(({ threshold, ratio, gain }, b) => {
    const [l, r] = [split[0][b], split[1][b]], [attack, release] = TIMES[b], up = 1 - Math.exp(-STEP / (attack * patience * RATE)), down = 1 - Math.exp(-STEP / (release * RATE)), slope = 1 - 1 / ratio;
    let level = 0, before = null, most = 0;
    for (let i = 0; i < n; i += STEP) {
      let s = 0;
      const to = Math.min(n, i + STEP);
      for (let k = i; k < to; k++) s += l[k] * l[k] + r[k] * r[k];
      s /= 2 * (to - i);
      level += (s > level ? up : down) * (s - level);
      const over = 10 * Math.log10(level + 1e-12) - threshold;
      // A soft knee of 8 dB: compression that begins before it is noticed.
      const wanted = over <= -4 ? 0 : over >= 4 ? over * slope : ((over + 4) ** 2 / 16) * slope, cut = wanted > 6 ? 6 + (1 - Math.exp(-(wanted - 6) / 4)) * 4 : wanted; // never more than 10 dB
      most = Math.max(most, cut);
      const g = 10 ** ((gain - cut) / 20), from = before ?? g;
      for (let k = i; k < to; k++) {
        const v = from + ((g - from) * (k - i)) / STEP;
        out[0][k] += l[k] * v;
        out[1][k] += r[k] * v;
      }
      before = g;
    }
    reduction.push(Math.round(most * 10) / 10);
  });
  return { channels: out, reduction };
}
