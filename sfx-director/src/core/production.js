/** What turns a list of sounds into a produced mix: finishing, layering, variation, take choice. */
import { RATE, landmarks, peakOf } from "./dsp.js";
import { loudness } from "./loudness.js";

/** Finishing chain per category, scaled by the power setting. */
export const FINISH = {
  impact: { punch: 0.45, comp: 0.35, drive: 0.15, eq: [3, -1.5, 0, 1.5, 1.5], width: 1.25 },
  sub: { highCut: 320, comp: 0.3, drive: 0.15, width: 0.3 },
  stinger: { comp: 0.3, eq: [1, -1, 0, 1, 1.5], width: 1.3 },
  riser: { comp: 0.25, eq: [0, 0, 0, 1, 2.5], width: 1.45 },
  whoosh: { comp: 0.2, eq: [0, -1, 0, 1.5, 3], width: 1.5 },
  glitch: { comp: 0.3, eq: [0, 0, 0, 1.5, 1], width: 1.3 },
  pop: { lowCut: 130, punch: 0.3, eq: [0, 0, 0, 1.5, 2] },
  ui: { lowCut: 160, punch: 0.3, eq: [0, 0, 0, 1.5, 2] },
  foley: { lowCut: 70, comp: 0.2 },
  ambience: { lowCut: 55, width: 1.5 },
};

const HERO = new Set(["impact", "stinger"]);
const LABEL = {
  sub: { ar: ["عمق تحت الضربة", "يعطي الضربة وزنًا في السماعات الكبيرة"], en: ["Sub weight", "Gives the hit weight on large speakers"] },
  riser: { ar: ["تصاعد قبل الضربة", "يبني الترقب وينتهي عند الضربة تمامًا"], en: ["Pre-hit riser", "Builds anticipation and ends exactly on the hit"] },
};
const SUBS = ["Deep cinematic sub bass drop, pure low end, smooth long decay, no high frequencies", "Heavy sub boom, tight attack, rumbling low frequency tail, clean"];
const RISERS = { short: { seconds: 1.4, prompt: "Short reversed cymbal swell into silence, airy, fast build, hard stop at the end" }, long: { seconds: 2.8, prompt: "Cinematic tension riser, noise and metallic texture, steadily accelerating, bright peak, hard stop at the end" } };

/**
 * Make sure each major hit has weight under it and a build-up before it.
 * The added layers share a few recordings, so they cost little.
 */
export function layerHeroMoments(sfx, { start, speech, language, max = 40 }) {
  const heroes = sfx.filter((s) => HERO.has(s.category) && s.importance >= 8).sort((a, b) => a.time - b.time);
  const lang = LABEL.sub[language] ? language : "en", added = [];
  const near = (category, t, reach) => sfx.some((s) => s.category === category && Math.abs(s.time - t) <= reach);
  const speaking = (a, b) => speech.some((s) => s.end > a && s.start < b);
  const make = (kind, time, extra) => ({
    eventId: null, time, label: LABEL[kind][lang][0], reason: LABEL[kind][lang][1], pan: 0, panEnd: 0, preset: "none", intensity: 100,
    gain: 0, fadeIn: 0.005, fadeOut: 0.1, importance: 7, enabled: true, layer: true, ...extra,
  });
  let last = -Infinity, index = 0;
  for (const hero of heroes) {
    if (added.length + 2 > max || hero.time - last < 3.5) continue;
    if (!near("sub", hero.time, 0.2)) {
      const n = index % SUBS.length;
      added.push(make("sub", hero.time, { category: "sub", sync: "peak", duration: 3, prompt: SUBS[n], reuseKey: `layer-sub-${n}`, fadeOut: 0.6, gain: -1 }));
    }
    const room = hero.time - Math.max(start, last + 1), kind = room >= 4 ? "long" : room >= 1.8 ? "short" : null;
    if (kind && !near("riser", hero.time, 0.4) && !speaking(hero.time - RISERS[kind].seconds, hero.time)) {
      added.push(make("riser", hero.time, { category: "riser", sync: "end", duration: RISERS[kind].seconds, prompt: RISERS[kind].prompt, reuseKey: `layer-riser-${kind}`, fadeIn: 0.3, fadeOut: 0.02 }));
    }
    last = hero.time;
    index++;
  }
  return [...sfx, ...added].sort((a, b) => a.time - b.time);
}

const PITCH_STEPS = [0, -1, 0.8, -0.5, 1.2, -1.4], GAIN_STEPS = [0, -0.8, 0.4, -0.4, 0.6, -1];

/** Repeats of one recording get small pitch and level changes, so they never sound copied. */
export function varyRepeats(sfx) {
  const seen = new Map();
  for (const item of sfx) {
    if (item.category === "ambience") continue;
    const n = seen.get(item.reuseKey) || 0;
    seen.set(item.reuseKey, n + 1);
    if (!n) continue;
    const scale = item.category === "sub" ? 0.4 : 1;
    item.fx = { ...(item.fx || {}), pitch: PITCH_STEPS[n % PITCH_STEPS.length] * scale };
    item.gain = Math.round((item.gain + GAIN_STEPS[n % GAIN_STEPS.length]) * 10) / 10;
  }
  return sfx;
}

/** Share of energy below `split` Hz, from a one-pole split. */
function lowShare(x, split) {
  const k = 1 - Math.exp((-2 * Math.PI * split) / RATE);
  let low = 0, lowEnergy = 0, total = 1e-9;
  for (let i = 0; i < x.length; i++) {
    low += k * (x[i] - low);
    lowEnergy += low * low;
    total += x[i] * x[i];
  }
  return lowEnergy / total;
}

/** How usable a take is for its category; higher is better. Used to choose between takes. */
export function scoreTake(stereo, { category, duration }) {
  const m = landmarks(stereo);
  if (m.silent) return -100;
  const peak = peakOf(stereo), body = loudness(stereo, 0.4), crest = 20 * Math.log10(peak + 1e-6) - body, length = stereo[0].length / RATE;
  let clipped = 0;
  for (let i = 1; i < stereo[0].length; i++) if (Math.abs(stereo[0][i]) > 0.997 && Math.abs(stereo[0][i - 1]) > 0.997) clipped++;
  let score = 0;
  score -= Math.min(6, m.onset * 6); // late start
  score -= Math.min(6, (clipped / stereo[0].length) * 4000); // flat-topped
  score -= Math.min(4, (Math.max(0, duration * 0.4 - (m.end - m.onset)) / duration) * 8); // mostly empty
  const low = lowShare(stereo[0], 140);
  if (category === "impact") score += Math.min(5, crest / 3) + Math.min(4, low * 8) - Math.max(0, m.peak - m.onset - 0.35) * 5;
  else if (category === "sub") score += low * 10;
  else if (category === "riser") score += (m.peak / Math.max(0.1, length)) * 8;
  else if (category === "whoosh") score += 4 - Math.abs(m.peak / Math.max(0.1, length) - 0.5) * 6 - low * 4;
  else if (category === "ui" || category === "pop") score += Math.min(4, crest / 4) - Math.max(0, m.end - m.onset - 0.6) * 4;
  return score;
}

/**
 * Keep simultaneous sounds from overloading the mix: where layers add up past
 * full scale, the clips that cause it come down together. Returns one gain per clip.
 */
export function busGains(clips, ceiling = 0.89) {
  const block = 480, totals = new Map();
  const levels = clips.map((c) => {
    const first = Math.round((c.start * RATE) / block), [l, r] = c.channels, out = [];
    for (let i = 0; i < l.length; i += block) {
      let p = 0;
      for (let k = i; k < i + block && k < l.length; k++) p = Math.max(p, Math.abs(l[k]), Math.abs(r[k]));
      out.push(p);
      const at = first + i / block;
      totals.set(at, (totals.get(at) || 0) + p * p);
    }
    return { first, out };
  });
  return levels.map(({ first, out }) => {
    let gain = 1;
    out.forEach((p, i) => {
      const total = Math.sqrt(totals.get(first + i));
      if (total > ceiling && p > total * 0.3) gain = Math.min(gain, ceiling / total);
    });
    return gain;
  });
}
