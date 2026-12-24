import { GRID_X, GRID_Y } from "./bmp.js";
import { classifyGradual } from "./film.js";

const CELL_THRESHOLD = 16; // 0-255, change in a cell's colour that counts as "changed"
const MIN_FRACTION = 0.006; // about 3-4 of 576 cells: a small icon

/** Compare two frame signatures. */
export function diffSignatures(a, b) {
  const total = GRID_X * GRID_Y;
  let changed = 0, sum = 0;
  let minX = GRID_X, minY = GRID_Y, maxX = -1, maxY = -1;
  for (let i = 0; i < total; i++) {
    const o = i * 3;
    const d = Math.max(
      Math.abs(a.cells[o] - b.cells[o]),
      Math.abs(a.cells[o + 1] - b.cells[o + 1]),
      Math.abs(a.cells[o + 2] - b.cells[o + 2]),
    );
    sum += d;
    if (d > CELL_THRESHOLD) {
      changed++;
      const x = i % GRID_X, y = (i / GRID_X) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return {
    fraction: changed / total,
    mean: sum / total,
    luma: b.luma - a.luma,
    region: changed
      ? {
          x: round(minX / GRID_X, 3),
          y: round(minY / GRID_Y, 3),
          w: round((maxX - minX + 1) / GRID_X, 3),
          h: round((maxY - minY + 1) / GRID_Y, 3),
        }
      : null,
  };
}

export const SCAN_DENSITY = {
  fast: { samplesPerSecond: 5 },
  accurate: { samplesPerSecond: 10 },
  every: {}, // reads each frame, then follows slow changes at the "accurate" rate
};

const BX = 8, BY = 6;
/** Brightness grid, average change, and how much of the picture took part in it. */
function step(a, b) {
  const x = grey(a), y = grey(b);
  let total = 0, wide = 0;
  for (let by = 0; by < BY; by++) for (let bx = 0; bx < BX; bx++) {
    let t = 0;
    for (let j = 0; j < GRID_Y / BY; j++) for (let i = 0; i < GRID_X / BX; i++) {
      const c = (by * (GRID_Y / BY) + j) * GRID_X + bx * (GRID_X / BX) + i;
      t += Math.abs(x[c] - y[c]);
    }
    total += t;
    if (t / 12 > 5) wide++;
  }
  return { change: total / (GRID_X * GRID_Y), spread: wide / (BX * BY) };
}
function grey(s) {
  if (!s.grey) {
    s.grey = new Float32Array(GRID_X * GRID_Y);
    for (let i = 0; i < s.grey.length; i++) s.grey[i] = 0.2126 * s.cells[i * 3] + 0.7152 * s.cells[i * 3 + 1] + 0.0722 * s.cells[i * 3 + 2];
  }
  return s.grey;
}
/** Likeness of two pictures regardless of brightness, 1 for the same composition. */
function likeness(a, b) {
  const x = grey(a), y = grey(b), n = x.length;
  let mx = 0, my = 0, xy = 0, xx = 1e-6, yy = 1e-6;
  for (let i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; }
  for (let i = 0; i < n; i++) { const u = x[i] - mx, v = y[i] - my; xy += u * v; xx += u * u; yy += v * v; }
  return xy / Math.sqrt(xx * yy);
}

/**
 * Find visual events with frame-accurate times.
 *
 * Pictures are sampled steadily; wherever something might have happened the
 * change is narrowed to one pair of frames and judged against the frames
 * around it. A cut is a jump far above its surroundings that takes in the whole
 * picture; ordinary movement of people and camera is neither, and is left out.
 *
 * @param {object} o
 * @param {(frame:number)=>Promise<{cells:Float32Array,luma:number}>} o.getSignature
 * @param {number} o.fps
 * @param {number} o.startFrame
 * @param {number} o.endFrame exclusive
 * @param {{frame:number,name?:string,kind?:string}[]} [o.edits] edit points read from the timeline
 */
export async function scanTimeline(o) {
  const { fps, startFrame, endFrame } = o, last = endFrame - 1;
  const edits = (o.edits || []).filter((e) => e.frame > startFrame && e.frame < endFrame);
  const everyFrame = o.density === "every";
  const rate = (everyFrame ? SCAN_DENSITY.accurate : SCAN_DENSITY[o.density] || SCAN_DENSITY.accurate).samplesPerSecond;
  const stride = Math.max(1, Math.round(fps / Math.min(rate, fps)));
  const cache = new Map();
  const signature = async (frame) => {
    if (o.isCancelled && o.isCancelled()) throw new Error("CANCELLED");
    if (!cache.has(frame)) cache.set(frame, await o.getSignature(frame));
    return cache.get(frame);
  };
  const report = (p) => o.onProgress && o.onProgress(Math.min(1, p));

  if (everyFrame) for (let f = startFrame; f < endFrame; f++) {
    await signature(f);
    report(((f - startFrame) / (endFrame - startFrame)) * 0.95);
  }
  const frames = [];
  for (let f = startFrame; f < endFrame; f += stride) frames.push(f);
  if (frames[frames.length - 1] !== last) frames.push(last);
  const gaps = [];
  for (let i = 1; i < frames.length; i++) {
    const a = await signature(frames[i - 1]), b = await signature(frames[i]);
    gaps.push({ from: frames[i - 1], to: frames[i], ...step(a, b), mean: diffSignatures(a, b).mean });
    if (!everyFrame) report((i / frames.length) * 0.6);
  }

  /** Judge the jump into `frame` against the four frames on either side. */
  const judge = async (frame) => {
    const around = [], here = step(await signature(frame - 1), await signature(frame));
    for (let k = -4; k <= 4; k++) {
      const f = frame + k;
      if (k && f - 1 >= startFrame && f <= last) around.push(step(await signature(f - 1), await signature(f)).change);
    }
    around.sort((a, b) => a - b);
    const near = around.length ? around[Math.floor((around.length - 1) * 0.7)] : 0, spike = here.change / (near + 0.8);
    const cut = here.change > 1.8 && ((here.spread >= 0.6 && spike >= 2.2) || (here.spread >= 0.45 && spike >= 2.7) || (here.spread >= 0.3 && spike >= 6));
    return { ...here, near, spike, cut, pop: !cut && spike >= 1.6 && here.change > 0.25 && near < 1.2 };
  };

  const events = [], seen = new Set();
  // 1. Edit points already known from the timeline: exact by definition, kept only if visible.
  for (const edit of edits) {
    if (seen.has(edit.frame)) continue;
    seen.add(edit.frame);
    const d = diffSignatures(await signature(edit.frame - 1), await signature(edit.frame));
    if (d.fraction < MIN_FRACTION) continue;
    const j = await judge(edit.frame);
    events.push(makeEvent(edit.frame, edit.frame, d, j.cut || j.spread > 0.3 ? "cut" : "element", "timeline", edit.name));
  }

  // 2. Jumps inside clips.
  const consider = async (frame) => {
    if (frame <= startFrame || events.some((e) => Math.abs(e.frame - frame) <= 1)) return;
    const j = await judge(frame);
    if (!j.cut && !j.pop) return;
    const d = diffSignatures(await signature(frame - 1), await signature(frame));
    if (!j.cut) {
      // Something appeared: it must stay, while the rest of the picture keeps still.
      if (d.fraction < MIN_FRACTION || j.spread > 0.45) return;
      const later = Math.min(last, frame + Math.max(2, Math.round(fps * 0.2))), kept = diffSignatures(await signature(frame - 1), await signature(later));
      if (kept.fraction < d.fraction * 0.6) return;
    }
    events.push(makeEvent(frame, frame, d, j.cut ? "cut" : "element", "scan"));
  };
  if (everyFrame) {
    let before = 0;
    for (let f = startFrame + 1; f < endFrame; f++) {
      const now = step(cache.get(f - 1), cache.get(f)).change, next = f < last ? step(cache.get(f), cache.get(f + 1)).change : 0;
      if (now > 0.25 && now >= before && now >= next) await consider(f);
      before = now;
    }
  } else {
    const window = Math.max(3, Math.round(rate));
    for (let i = 0; i < gaps.length; i++) {
      const g = gaps[i], usual = median(gaps.slice(Math.max(0, i - window), i + window + 1).map((x) => x.change));
      if (g.change > 0.25 && (g.change > usual * 1.35 + 0.15 || (g.spread >= 0.45 && g.change >= usual * 1.1))) await consider(await bisect(signature, g.from, g.to));
      report(0.6 + (i / gaps.length) * 0.35);
    }
  }

  // 3. Dissolves and fades: the picture between two others is a blend of them.
  const wasCut = (a, b) => events.some((e) => e.abrupt && e.type === "cut" && e.frame > a && e.frame <= b);
  const blends = [];
  for (const reach of [0.25, 0.45, 0.8, 1.3].map((s) => Math.max(1, Math.round((s * fps) / stride)))) {
    for (let i = reach; i + reach < frames.length; i++) {
      const a = cache.get(frames[i - reach]), m = cache.get(frames[i]), b = cache.get(frames[i + reach]), whole = step(a, b);
      if (whole.change < 9 || whole.spread < 0.5 || wasCut(frames[i - reach], frames[i + reach])) continue;
      const kind = classifyGradual(a, m, b);
      if (kind === "camera" || (kind === "dissolve" && likeness(a, b) > 0.86)) continue;
      // The quarter points must lie on the same blend, in order.
      if (kind === "dissolve" && reach > 1) {
        const q = cache.get(frames[i - (reach >> 1)]), r = cache.get(frames[i + (reach >> 1)]), t = [q, m, r].map((x) => blendOf(a, x, b));
        if (!(t[0] < t[1] && t[1] < t[2])) continue;
      }
      // Prefer the span where the ends are settled and the middle is half way.
      const outside = (i - reach - 1 >= 0 ? step(cache.get(frames[i - reach - 1]), a).change : 0) + (i + reach + 1 < frames.length ? step(b, cache.get(frames[i + reach + 1])).change : 0);
      blends.push({ i, reach, kind, score: whole.change - outside * 6 - Math.abs(blendOf(a, m, b) - 0.5) * 20 });
    }
  }
  blends.sort((a, b) => b.score - a.score);
  for (const x of blends) {
    const from = frames[x.i - x.reach], to = frames[x.i + x.reach];
    if (x.score < 0 || events.some((e) => e.gradual && e.frame < to && e.endFrame > from)) continue;
    const a = cache.get(from), b = cache.get(to), inside = frames.filter((f) => f > from && f < to);
    // Trim to where the blend is really under way.
    const under = inside.filter((f) => { const t = blendOf(a, cache.get(f), b); return t > 0.06 && t < 0.94; });
    const start = under.length ? Math.max(from, under[0] - stride) : from, end = under.length ? Math.min(to, under[under.length - 1] + stride) : to;
    for (let k = events.length - 1; k >= 0; k--) if (events[k].type === "element" && events[k].frame > start && events[k].frame <= end) events.splice(k, 1);
    events.push({ ...makeEvent(start, end, diffSignatures(a, b), "transition", "scan"), gradual: x.kind });
  }

  // 4. Something sliding or growing in an otherwise still picture: titles and graphics.
  for (let i = 0; i < gaps.length; i++) {
    if (!(gaps[i].change > 0.2)) continue;
    let j = i;
    while (j + 1 < gaps.length && gaps[j + 1].change > 0.2) j++;
    const from = gaps[i].from, to = gaps[j].to, still = (g) => !g || g.change < 0.12, length = (to - from) / fps;
    if (still(gaps[i - 1]) && still(gaps[j + 1]) && length > 0.15 && length < 2.5 && !events.some((e) => e.frame >= from - 1 && e.frame <= to + 1)) {
      const d = diffSignatures(await signature(from), await signature(to));
      if (d.fraction >= MIN_FRACTION) events.push(makeEvent(await firstVisibleChange(signature, from, gaps[i].to), to, d, "animation", "scan"));
    }
    i = j;
  }

  markFlashes(events, cache, fps);
  const merged = mergeClose(events, Math.max(1, Math.round(fps * 0.08)));
  merged.forEach((e, i) => {
    e.id = `E${i + 1}`;
    e.time = round(e.frame / fps, 4);
    e.endTime = round(e.endFrame / fps, 4);
  });
  report(1);
  const all = [...cache.entries()].sort((a, b) => a[0] - b[0]).map(([frame, s]) => ({ frame, cells: s.cells, luma: s.luma }));
  // Reading every frame gives far more samples than describing shots needs.
  const thin = Math.max(1, Math.floor(all.length / ((endFrame - startFrame) / fps) / 12));
  return { events: merged, energy: motionEnergy(gaps, startFrame, endFrame, fps), framesRead: cache.size, samples: thin > 1 ? all.filter((_, i) => i % thin === 0) : all };
}

/** How far picture `m` has travelled from `a` to `b`, 0 to 1. */
function blendOf(a, m, b) {
  let ab = 0, bb = 1e-6;
  for (let i = 0; i < a.cells.length; i++) {
    const d = b.cells[i] - a.cells[i];
    ab += d * (m.cells[i] - a.cells[i]);
    bb += d * d;
  }
  return ab / bb;
}

function makeEvent(frame, endFrame, d, type, source, name) {
  return { frame, endFrame, type, abrupt: type === "cut" || type === "element", source, strength: round(d.fraction, 3), luma: round(d.luma, 1), region: d.region, clip: name };
}

/** Narrow a change down to the frame it happens on. */
async function bisect(signature, from, to) {
  let a = from, b = to;
  while (b - a > 1) {
    const mid = (a + b) >> 1, m = await signature(mid);
    if (step(await signature(a), m).change >= step(m, await signature(b)).change) b = mid;
    else a = mid;
  }
  return b;
}

/** First frame in (from, to] that visibly differs from `from`. */
async function firstVisibleChange(signature, from, to) {
  const base = await signature(from);
  let a = from, b = to;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (diffSignatures(base, await signature(mid)).fraction >= MIN_FRACTION) b = mid;
    else a = mid;
  }
  return b;
}

function markFlashes(events, cache, fps) {
  const frames = [...cache.keys()].sort((a, b) => a - b);
  for (const e of events) {
    if (!e.abrupt || e.luma < 45) continue;
    const peak = cache.get(e.frame).luma;
    const falls = frames.some((f) => f > e.frame && f <= e.frame + fps * 0.6 && cache.get(f).luma < peak - 35);
    if (falls) e.type = "flash";
  }
}

function mergeClose(events, distance) {
  const sorted = events.slice().sort((a, b) => a.frame - b.frame || b.strength - a.strength);
  const out = [];
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && e.frame - last.frame <= distance) {
      const keepNew = (e.abrupt && !last.abrupt) || (e.abrupt === last.abrupt && e.strength > last.strength && last.source !== "timeline");
      if (keepNew) out[out.length - 1] = { ...e, endFrame: Math.max(e.endFrame, e.abrupt ? e.endFrame : last.endFrame) };
      else last.endFrame = Math.max(last.endFrame, last.abrupt ? last.endFrame : e.endFrame);
    } else out.push({ ...e });
  }
  return out;
}

/** Motion per second on a 0-10 scale, so the planner can follow the pace of the edit. */
function motionEnergy(gaps, startFrame, endFrame, fps) {
  const seconds = Math.max(1, Math.ceil((endFrame - startFrame) / fps));
  const sums = new Float64Array(seconds), counts = new Float64Array(seconds);
  for (const g of gaps) {
    const s = Math.min(seconds - 1, Math.floor((g.from - startFrame) / fps));
    sums[s] += g.mean / Math.max(1, g.to - g.from);
    counts[s]++;
  }
  return Array.from(sums, (v, i) => Math.min(10, round(counts[i] ? (v / counts[i]) * 1.5 : 0, 1)));
}

export function round(v, digits) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function median(values) {
  const s = values.slice().sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
}
