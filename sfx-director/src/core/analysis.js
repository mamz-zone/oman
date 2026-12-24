import { GRID_X, GRID_Y } from "./bmp.js";

const CELL_THRESHOLD = 16; // 0-255, change in a cell's colour that counts as "changed"
const MIN_FRACTION = 0.006; // about 3-4 of 576 cells: a small icon
const CUT_FRACTION = 0.5;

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
  fast: { samplesPerSecond: 4 },
  accurate: { samplesPerSecond: 8 },
  every: {}, // reads each frame, then follows slow changes at the "accurate" rate
};

/**
 * Find visual events with frame-accurate times.
 *
 * Frames are sampled at a steady rate, then every change is bisected down to
 * the exact frame, so the timing is as precise as looking at every frame while
 * exporting far fewer of them.
 *
 * @param {object} o
 * @param {(frame:number)=>Promise<{cells:Float32Array,luma:number}>} o.getSignature
 * @param {number} o.fps
 * @param {number} o.startFrame
 * @param {number} o.endFrame exclusive
 * @param {{frame:number,name?:string,kind?:string}[]} [o.edits] edit points read from the timeline
 */
export async function scanTimeline(o) {
  const { fps, startFrame, endFrame } = o;
  const edits = (o.edits || []).filter((e) => e.frame > startFrame && e.frame < endFrame);
  const everyFrame = o.density === "every";
  const rate = (everyFrame ? SCAN_DENSITY.accurate : SCAN_DENSITY[o.density] || SCAN_DENSITY.accurate).samplesPerSecond;
  const step = Math.max(1, Math.round(fps / Math.min(rate, fps)));
  const cache = new Map();
  const signature = async (frame) => {
    if (o.isCancelled && o.isCancelled()) throw new Error("CANCELLED");
    if (!cache.has(frame)) cache.set(frame, await o.getSignature(frame));
    return cache.get(frame);
  };

  if (everyFrame) {
    for (let f = startFrame; f < endFrame; f++) {
      await signature(f);
      if (o.onProgress) o.onProgress(((f - startFrame) / (endFrame - startFrame)) * 0.95);
    }
  }

  const samples = [];
  for (let f = startFrame; f < endFrame; f += step) samples.push(f);
  if (samples[samples.length - 1] !== endFrame - 1) samples.push(endFrame - 1);

  const gaps = [];
  let previous = await signature(samples[0]);
  for (let i = 1; i < samples.length; i++) {
    const current = await signature(samples[i]);
    gaps.push({ from: samples[i - 1], to: samples[i], ...diffSignatures(previous, current) });
    previous = current;
    if (o.onProgress && !everyFrame) o.onProgress(i / (samples.length - 1));
  }

  const events = [];

  // 1. Edit points already known from the timeline: exact by definition, kept only if visible.
  const editFrames = new Map();
  for (const e of edits) if (!editFrames.has(e.frame)) editFrames.set(e.frame, e);
  for (const [frame, edit] of editFrames) {
    const d = diffSignatures(await signature(frame - 1), await signature(frame));
    if (d.fraction < MIN_FRACTION) continue;
    events.push(makeEvent(frame, frame, d, true, "timeline", edit.name));
  }

  // 2. With every frame at hand, catch pops and flashes too short for the sampled pass.
  if (everyFrame) {
    const steps = [];
    for (let f = startFrame + 1; f < endFrame; f++) steps.push({ frame: f, ...diffSignatures(await signature(f - 1), await signature(f)) });
    steps.forEach((d, i) => {
      if (d.fraction < MIN_FRACTION || editFrames.has(d.frame)) return;
      const around = steps.slice(Math.max(0, i - 6), i + 7).filter((x) => x !== d);
      if (d.fraction >= median(around.map((x) => x.fraction)) * 2.2 + 0.004 || d.mean >= median(around.map((x) => x.mean)) * 2.2 + 6) {
        events.push(makeEvent(d.frame, d.frame, d, true, "scan"));
      }
    });
  }

  // 3. Changes inside clips, from the steady samples.
  const window = Math.max(3, Math.round((1.5 * fps) / step));
  const isActive = gaps.map((gap, i) => {
    const around = gaps.slice(Math.max(0, i - window), i + window + 1);
    // Compared with its surroundings, so handheld or busy footage does not fire constantly.
    // Colour distance still separates a cut when nearly every cell already changes each sample.
    const fraction = median(around.map((g) => g.fraction));
    const mean = median(around.map((g) => g.mean));
    return (
      gap.fraction >= Math.max(MIN_FRACTION, fraction * 2.2 + 0.004) ||
      (gap.fraction >= CUT_FRACTION && gap.mean >= mean * 2.2 + 6)
    );
  });

  for (let i = 0; i < gaps.length; i++) {
    if (!isActive[i]) continue;
    let j = i;
    while (j + 1 < gaps.length && isActive[j + 1]) j++;
    const group = gaps.slice(i, j + 1);
    i = j;

    let abruptInGroup = 0;
    for (const gap of group) {
      const known = events.find((e) => e.abrupt && e.frame > gap.from && e.frame <= gap.to);
      if (known && known.strength >= 0.6 * gap.fraction) {
        abruptInGroup++;
        continue;
      }
      const hit = await bisect(signature, gap.from, gap.to);
      if (hit.diff.fraction >= MIN_FRACTION && hit.diff.fraction >= 0.6 * gap.fraction) {
        events.push(makeEvent(hit.frame, hit.frame, hit.diff, true, "scan"));
        abruptInGroup++;
      }
    }
    if (abruptInGroup === group.length) continue;

    // The rest of the group changed gradually: a fade, slide, zoom or camera move.
    const soft = group.filter((g) => !events.some((e) => e.abrupt && e.frame > g.from && e.frame <= g.to));
    if (!soft.length) continue;
    const start = await firstVisibleChange(signature, soft[0].from, soft[0].to);
    const end = soft[soft.length - 1].to;
    const whole = diffSignatures(await signature(soft[0].from), await signature(end));
    if (whole.fraction < MIN_FRACTION) continue;
    events.push(makeEvent(start, end, whole, false, "scan"));
  }

  markFlashes(events, cache, fps);
  const merged = mergeClose(events, Math.max(1, Math.round(fps * 0.08)));
  merged.forEach((e, i) => {
    e.id = `E${i + 1}`;
    e.time = round(e.frame / fps, 4);
    e.endTime = round(e.endFrame / fps, 4);
  });

  return { events: merged, energy: motionEnergy(gaps, startFrame, endFrame, fps), framesRead: cache.size };
}

function makeEvent(frame, endFrame, d, abrupt, source, name) {
  let type;
  if (abrupt) type = d.fraction >= CUT_FRACTION ? "cut" : "element";
  else type = d.fraction >= CUT_FRACTION ? "transition" : "animation";
  return { frame, endFrame, type, abrupt, source, strength: round(d.fraction, 3), luma: round(d.luma, 1), region: d.region, clip: name };
}

/** Narrow a change down to one pair of adjacent frames. */
async function bisect(signature, from, to) {
  let a = from, b = to;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    const m = await signature(mid);
    const left = diffSignatures(await signature(a), m);
    const right = diffSignatures(m, await signature(b));
    if (left.mean >= right.mean) b = mid;
    else a = mid;
  }
  return { frame: b, diff: diffSignatures(await signature(a), await signature(b)) };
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
      if (keepNew) out[out.length - 1] = { ...e, endFrame: Math.max(e.endFrame, last.endFrame) };
      else last.endFrame = Math.max(last.endFrame, e.endFrame);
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

/**
 * Choose which frames the planner sees: the moment before and after each event,
 * plus regular coverage, within a budget.
 */
export function selectKeyframes({ events, fps, startFrame, endFrame, budget = 80 }) {
  const picked = new Map();
  const add = (frame, label) => {
    const f = Math.max(startFrame, Math.min(endFrame - 1, Math.round(frame)));
    if (picked.has(f)) {
      if (label && !picked.get(f).includes(label)) picked.set(f, `${picked.get(f)}, ${label}`);
      return;
    }
    if (picked.size < budget) picked.set(f, label);
  };
  const duration = (endFrame - startFrame) / fps;
  const coverage = Math.max(2, Math.min(Math.floor(budget * 0.35), Math.ceil(duration / 2) + 1));
  for (let i = 0; i < coverage; i++) add(startFrame + ((endFrame - 1 - startFrame) * i) / (coverage - 1), "overview");
  const ranked = events.slice().sort((a, b) => Number(b.abrupt) - Number(a.abrupt) || b.strength - a.strength);
  const settle = Math.max(2, Math.round(fps * 0.2));
  for (const e of ranked) add((e.abrupt ? e.frame : e.endFrame) + settle, `after ${e.id}`);
  for (const e of ranked) add(e.frame - 1, `before ${e.id}`);
  return [...picked.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([frame, label]) => ({ frame, time: round(frame / fps, 3), label }));
}

export function round(v, digits) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function median(values) {
  const s = values.slice().sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
}
