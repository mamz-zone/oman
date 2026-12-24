import { RATE, applyGain, dbToGain } from "./dsp.js";

/**
 * Loudest moment of a sound in LUFS (ITU-R BS.1770 K-weighting). Sounds are
 * matched by how loud they are heard, not by their peaks, which is what makes
 * impacts feel strong and clicks sit back without guesswork.
 */
export function loudness([l, r], windowSeconds = 0.4) {
  const n = l.length, hop = Math.round(RATE * 0.02), blocks = Math.max(1, Math.ceil(n / hop)), energy = new Float64Array(blocks);
  for (const x of [l, r]) {
    let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      // Shelf for the head's acoustic effect, then the low-frequency roll-off (48 kHz coefficients).
      const s = x[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2;
      const y = 1.53512485958697 * s - 2.69169618940638 * a1 + 1.19839281085285 * a2;
      a2 = a1;
      a1 = s;
      const t = y + 1.99004745483398 * b1 - 0.99007225036621 * b2;
      const z = t - 2 * b1 + b2;
      b2 = b1;
      b1 = t;
      energy[(i / hop) | 0] += z * z;
    }
  }
  const span = Math.max(1, Math.min(blocks, Math.round((windowSeconds * RATE) / hop)));
  let sum = 0, best = 0;
  for (let b = 0; b < blocks; b++) {
    sum += energy[b];
    if (b >= span) sum -= energy[b - span];
    best = Math.max(best, sum);
  }
  const mean = best / Math.min(n, span * hop);
  return mean > 1e-12 ? -0.691 + 10 * Math.log10(mean) : -120;
}

export function matchLoudness(stereo, target, windowSeconds) {
  const now = loudness(stereo, windowSeconds);
  if (now > -90) applyGain(stereo, dbToGain(target - now));
}

/** Where each kind of sound sits in a finished mix, and how long a moment to judge it by. */
export const TARGETS = {
  impact: { target: -12, window: 0.4 },
  sub: { target: -16, window: 0.4 },
  stinger: { target: -14, window: 0.4 },
  riser: { target: -17, window: 0.4 },
  whoosh: { target: -17, window: 0.3 },
  glitch: { target: -18, window: 0.15 },
  pop: { target: -20, window: 0.1 },
  ui: { target: -21, window: 0.1 },
  foley: { target: -22, window: 0.2 },
  ambience: { target: -32, window: 1 },
};

/** Overall force of the design, chosen by the user. */
export const POWER = { soft: { gain: -7, finish: 0.2 }, natural: { gain: -2, finish: 0.45 }, strong: { gain: 1, finish: 0.8 }, huge: { gain: 4, finish: 1.15 } };

/** Music loudness for an energy of 1-10. */
export const musicTarget = (energy) => -26.5 + energy * 1.1;
