/** Exact timing: where a transition sound has its moment, and music whose notes fall on the scene changes. */
import { RATE } from "./dsp.js";
import { contour } from "./listen.js";

const HOP = 480;

/**
 * The instant a transition sound is about. For a riser it is the top of the
 * climb, just before it lets go; for a whoosh, the middle of its loudest part.
 */
export function climax(stereo, category) {
  const env = contour(stereo), n = env.length, wide = category === "riser" ? 4 : 6, smooth = new Float32Array(n);
  for (let b = 0; b < n; b++) {
    let s = 0, c = 0;
    for (let k = Math.max(0, b - wide); k <= Math.min(n - 1, b + wide); k++, c++) s += 10 ** (env[k] / 10);
    smooth[b] = 10 * Math.log10(s / c + 1e-12);
  }
  let top = -Infinity, at = 0;
  smooth.forEach((v, b) => { if (v > top) { top = v; at = b; } });
  const line = top - (category === "riser" ? 2 : 1.5);
  let a = at, b = at;
  while (a > 0 && smooth[a - 1] >= line) a--;
  while (b < n - 1 && smooth[b + 1] >= line) b++;
  if (category === "riser") {
    // Averaging blurs the edge: the climb really ends where the level itself falls away.
    let e = Math.min(n - 1, b + wide);
    while (e > at && env[e] < top - 6) e--;
    return ((e + 1) * HOP) / RATE;
  }
  return (((a + b + 1) / 2) * HOP) / RATE;
}

/** Cut a recording around its moment: as much before and after as the scene change has room for. */
export function trimAround(stereo, { category, lead, tail }) {
  const length = stereo[0].length / RATE, at = climax(stereo, category);
  return { trimStart: Math.max(0, at - lead), trimEnd: Math.max(0, length - at - tail), room: at };
}

/* ---------- telling sounds apart ---------- */

const SPLITS = [120, 250, 500, 900, 1600, 2800, 4800, 8500], SLICES = 6;
/** A small portrait of a sound: energy per band over time, and how it changes, without its loudness. */
export function portrait([l, r]) {
  const n = l.length, bands = SPLITS.length + 1, grid = new Float64Array(bands * SLICES), state = new Float64Array(SPLITS.length), k = SPLITS.map((f) => 1 - Math.exp((-2 * Math.PI * f) / RATE));
  for (let i = 0; i < n; i++) {
    const x = l[i] + r[i], slice = Math.min(SLICES - 1, ((i / n) * SLICES) | 0);
    let below = 0;
    for (let b = 0; b < SPLITS.length; b++) {
      state[b] += k[b] * (x - state[b]);
      const band = state[b] - below;
      grid[b * SLICES + slice] += band * band;
      below = state[b];
    }
    grid[SPLITS.length * SLICES + slice] += (x - below) ** 2;
  }
  const db = Array.from(grid, (v) => 10 * Math.log10(v + 1e-9)), top = Math.max(...db);
  return db.map((v) => Math.round(Math.max(-40, v - top) * 10) / 10);
}
/** Average difference between two portraits in dB; the same recording gives 0. */
export const apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
export const SAME_SOUND = 2.6;

/* ---------- music ---------- */

/** Note starts: rises of energy in several bands at once, with their strength 0-1. */
export function noteStarts([l, r]) {
  const step = 240, n = Math.floor(l.length / step), splits = [180, 500, 1400, 4000], k = splits.map((f) => 1 - Math.exp((-2 * Math.PI * f) / RATE)), state = new Float64Array(4), levels = Array.from({ length: 5 }, () => new Float32Array(n));
  for (let b = 0; b < n; b++) {
    const e = [0, 0, 0, 0, 0];
    for (let i = b * step; i < (b + 1) * step; i++) {
      const x = (l[i] + r[i]) / 2;
      let below = 0;
      for (let s = 0; s < 4; s++) {
        state[s] += k[s] * (x - state[s]);
        e[s] += (state[s] - below) ** 2;
        below = state[s];
      }
      e[4] += (x - below) ** 2;
    }
    e.forEach((v, s) => (levels[s][b] = v / step));
  }
  const rise = new Float32Array(n);
  for (const x of levels) {
    const typical = x.reduce((a, b) => a + b, 0) / n + 1e-10;
    for (let b = 8; b < n - 4; b++) {
      const before = (x[b - 8] + x[b - 6] + x[b - 4] + x[b - 2]) / 4, after = (x[b] + x[b + 1] + x[b + 2] + x[b + 3]) / 4;
      rise[b] += Math.max(0, Math.log10((after + typical * 0.03) / (before + typical * 0.03)));
    }
  }
  const out = [], top = rise.reduce((a, b) => Math.max(a, b), 1e-6);
  for (let b = 8; b < n - 8; b++) {
    if (rise[b] < top * 0.12) continue;
    let peak = true;
    for (let j = -8; j <= 8 && peak; j++) if (rise[b + j] > rise[b] || (rise[b + j] === rise[b] && j < 0)) peak = false;
    if (peak) out.push({ time: (b * step) / RATE, strength: rise[b] / top });
  }
  return out;
}

const REACH = 0.4, MOST = 0.03;
/**
 * Choose, for every scene change, the note that should fall on it. The music
 * between two of them may be at most 3 % longer or shorter, which is not heard.
 * Before the first one the whole piece may simply start a moment earlier or later.
 */
export function chooseAnchors(notes, targets, length) {
  let options = [{ cost: 0, path: [], shift: 0, at: 0 }];
  for (const t of targets.filter((x) => x > 0.8 && x < length - 0.8)) {
    const near = notes.filter((n) => Math.abs(n.time - t) <= REACH), next = [];
    for (const o of options) {
      // Leaving a change without a note is allowed, but costs.
      next.push({ ...o, cost: o.cost + 0.55 });
      for (const n of near) {
        const shift = t - n.time;
        if (o.path.length && Math.abs(shift - o.shift) > (t - o.at) * MOST) continue;
        next.push({ cost: o.cost + (1 - n.strength) * 0.6 + Math.abs(shift) * 0.35, path: [...o.path, { note: n.time, target: t }], shift, at: t });
      }
    }
    options = next.sort((a, b) => a.cost - b.cost).slice(0, 40);
  }
  return options[0].path;
}

/**
 * Make a stretch of music longer or shorter by a few short, well-matched joins
 * instead of processing all of it, so everything in between stays untouched.
 */
export function resize(stereo, target) {
  let out = stereo, left = target - stereo[0].length;
  const joins = Math.ceil(Math.abs(left) / 700), W = 1200;
  for (let j = 0; j < joins && left; j++) {
    const n = out[0].length, wanted = Math.abs(left) / (joins - j), last = j === joins - 1, lo = last ? Math.abs(left) : Math.max(120, Math.round(wanted * 0.6)), hi = last ? Math.abs(left) : Math.round(wanted * 1.5);
    const zone = [Math.round((n * (j + 0.12)) / joins), Math.round((n * (j + 0.88)) / joins)], mono = out[0].map((v, i) => v + out[1][i]);
    let best = null;
    for (let q = 0; q < 36; q++) {
      const p = Math.round(zone[0] + ((zone[1] - zone[0]) * q) / 35);
      if (p < W || p + hi + W >= n) continue;
      for (let lag = lo; lag <= hi; lag += last ? 1 : 12) {
        let d = 0, e = 1e-9;
        for (let i = 0; i < W; i += 10) {
          const a = mono[p + i], b = mono[p + lag + i];
          d += (a - b) ** 2;
          e += a * a + b * b;
        }
        // Prefer quiet places too: a join there is the least audible.
        const score = d / e + Math.sqrt(e) * 0.002;
        if (!best || score < best.score) best = { p, lag, score };
      }
    }
    if (!best) break;
    // The coarse search is settled to the exact sample.
    if (!last) {
      let fine = null;
      for (let lag = Math.max(lo, best.lag - 11); lag <= Math.min(hi, best.lag + 11); lag++) {
        let d = 0;
        for (let i = 0; i < W; i += 4) d += (mono[best.p + i] - mono[best.p + lag + i]) ** 2;
        if (!fine || d < fine.d) fine = { lag, d };
      }
      best.lag = fine.lag;
    }
    const { p, lag } = best, longer = left > 0, first = longer ? p + lag : p, second = longer ? p : p + lag;
    out = out.map((x) => {
      const y = new Float32Array(n + (longer ? lag : -lag));
      y.set(x.subarray(0, first));
      for (let i = 0; i < W; i++) {
        const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / W);
        y[first + i] = x[first + i] * (1 - g) + x[second + i] * g;
      }
      y.set(x.subarray(second + W, second + W + y.length - first - W), first + W);
      return y;
    });
    left += longer ? -lag : lag;
  }
  if (out[0].length === target) return out;
  return out.map((x) => { const y = new Float32Array(target); y.set(x.subarray(0, target)); return y; });
}

/**
 * Move the notes nearest to the scene changes exactly onto them. `targets` are
 * seconds from the start of the audio. The length stays the same.
 */
export async function alignMusic(stereo, targets, pause = async () => {}) {
  const length = stereo[0].length / RATE, anchors = chooseAnchors(noteStarts(stereo), targets, length), moved = anchors.filter((a) => Math.abs(a.note - a.target) > 0.012);
  if (!moved.length) return { channels: stereo, anchors, moved: 0 };
  // The opening and the ending follow their nearest note whole when stretching would be heard.
  const [first] = anchors, final = anchors[anchors.length - 1], late = first.target - first.note, over = final.target - final.note;
  const head = Math.abs(late) <= first.target * MOST ? { note: 0, target: 0 } : { note: Math.max(0, -late), target: Math.max(0, late) };
  const tail = Math.abs(over) <= (length - final.target) * MOST ? { note: length, target: length } : { note: Math.min(length, length - over), target: Math.min(length, length + over) };
  const points = [head, ...anchors, tail], out = stereo.map((c) => new Float32Array(c.length));
  for (let i = 1; i < points.length; i++) {
    await pause();
    const [a, b] = [points[i - 1], points[i]], from = Math.round(a.note * RATE), to = Math.round(b.note * RATE), start = Math.round(a.target * RATE), size = Math.round(b.target * RATE) - start;
    const part = resize(stereo.map((c) => c.slice(from, to)), size);
    out.forEach((c, k) => c.set(part[k], start));
  }
  // Parts meet just before a note; a short blend with the untouched run-up hides the seam.
  const F = 360;
  for (const p of anchors) {
    const at = Math.round(p.target * RATE), src = Math.round(p.note * RATE);
    out.forEach((c, k) => {
      for (let i = 0; i < F; i++) {
        const g = i / F, o = at - F + i, s = src - F + i;
        if (o >= 0 && s >= 0) c[o] = c[o] * (1 - g) + stereo[k][s] * g;
      }
    });
  }
  // A shifted opening starts inside the music: ease into it.
  const begin = Math.round(head.target * RATE), soft = Math.round(0.08 * RATE);
  if (head.note || head.target) out.forEach((c) => { for (let i = 0; i < soft; i++) c[begin + i] *= i / soft; });
  if (tail.target < length) out.forEach((c) => { const end = Math.round(tail.target * RATE); for (let i = 1; i <= soft; i++) c[end - i] *= i / soft; });
  return { channels: out, anchors, moved: moved.length };
}
