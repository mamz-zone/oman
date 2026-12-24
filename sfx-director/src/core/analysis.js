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
/** Average colour difference over a 4 x 3 grid. */
function placeChange(a, b) {
  const x = place(a), y = place(b);
  let sum = 0;
  for (let i = 0; i < 36; i++) sum += Math.abs(x[i] - y[i]);
  return sum / 36;
}
function place(s) {
  if (!s.place) {
    s.place = new Float32Array(36);
    for (let i = 0; i < GRID_X * GRID_Y; i++) {
      const c = Math.floor(((i / GRID_X) | 0) / (GRID_Y / 3)) * 4 + Math.floor((i % GRID_X) / (GRID_X / 4));
      for (let k = 0; k < 3; k++) s.place[c * 3 + k] += s.cells[i * 3 + k] / 48;
    }
  }
  return s.place;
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
 * @param {{from:number,to:number,name?:string}[]} [o.spans] transitions placed on the timeline, in frames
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

  // 3. Transitions that take time: dissolves, dips to black or white, slides, wipes, zooms, blurs.
  for (const span of o.spans || []) {
    // Transitions placed in Premiere have exact times.
    const from = Math.max(startFrame, span.from), to = Math.min(last, span.to);
    if (to - from < 2) continue;
    const a = await signature(from), b = await signature(to), whole = step(a, b);
    if (whole.change < 4 || whole.spread < 0.3) continue;
    clearSpan(events, from, to);
    const m = await settle(signature, from, to);
    events.push({ ...makeEvent(from, to, diffSignatures(a, b), "transition", "timeline", span.name), gradual: m.kind, moment: m.kind.startsWith("dip") ? m.moment : (from + to) / 2 });
  }
  for (const dip of await findDips(signature, frames, cache, fps)) {
    if (events.some((e) => e.gradual && e.frame < dip.to && e.endFrame > dip.from)) continue;
    clearSpan(events, dip.from, dip.to);
    events.push({ ...makeEvent(dip.from, dip.to, diffSignatures(await signature(dip.from), await signature(dip.to)), "transition", "scan"), gradual: dip.kind, moment: dip.moment });
  }
  const spans = [];
  for (const reach of [0.15, 0.25, 0.4, 0.6, 0.85, 1.2].map((s) => Math.max(1, Math.round((s * fps) / stride)))) {
    for (let i = reach; i + reach < frames.length; i++) {
      const p = i - reach, q = i + reach, a = cache.get(frames[p]), b = cache.get(frames[q]), whole = step(a, b);
      if (whole.change < 9 || whole.spread < 0.5 || likeness(a, b) > 0.86) continue;
      // It must lead from one settled picture to another.
      const before = p > 1 ? step(cache.get(frames[p - 2]), a).change : p > 0 ? step(cache.get(frames[p - 1]), a).change * 1.6 : whole.change * 0.2;
      const after = q + 2 < frames.length ? step(b, cache.get(frames[q + 2])).change : q + 1 < frames.length ? step(b, cache.get(frames[q + 1])).change * 1.6 : whole.change * 0.2;
      // Colour of the place, blurred so far that movement inside a shot hardly shows.
      const place = placeChange(a, b), drift = Math.max(p > 1 ? placeChange(cache.get(frames[p - 2]), a) : 0, q + 2 < frames.length ? placeChange(b, cache.get(frames[q + 2])) : 0, 1), moved = place > 16 && place > drift * 4;
      if (Math.max(before, after) > whole.change * (moved ? 0.6 : 0.4)) continue;
      // The picture must change much faster inside than around it, or it is only movement.
      const pace = (whole.change * 2) / (q - p), around = Math.max(before, after, 0.5), blend = classifyGradual(a, cache.get(frames[i]), b);
      if ((!moved && pace < around * (blend === "camera" ? 2.6 : 1.3)) || (blend === "camera" && (frames[q] - frames[p]) / fps > 1.5)) continue;
      spans.push({ from: frames[p], to: frames[q], score: whole.change - (before + after) * 1.5 - reach * whole.change * 0.012 });
    }
  }
  spans.sort((a, b) => b.score - a.score);
  const taken = [];
  for (const x of spans) {
    if (taken.some((t) => x.from < t.to && x.to > t.from) || events.some((e) => (e.gradual && e.frame < x.to && e.endFrame > x.from) || (e.type === "cut" && e.frame > x.from && e.frame <= x.to && e.source === "timeline"))) continue;
    // A hard cut inside explains the change, unless the picture was already on its way.
    const cut = events.find((e) => e.type === "cut" && e.frame > x.from && e.frame <= x.to);
    if (cut) {
      const jump = step(await signature(cut.frame - 1), await signature(cut.frame)).change;
      if (jump > step(await signature(x.from), await signature(x.to)).change * 0.6) continue;
    }
    let m = await settle(signature, x.from, x.to);
    if (!m) continue;
    // Look again at only the active part, so movement before and after it does not pull the moment.
    if (m.kind === "effect") {
      const part = await activePart(signature, x.from, x.to, m.moment), again = part && (await settle(signature, part.from, part.to));
      if (again && again.kind === "effect") m = again;
    } else if (m.kind === "dissolve" && m.to - m.from > 3) {
      const again = await settle(signature, m.from, m.to);
      if (again && again.kind === "dissolve") m = again;
    }
    taken.push(x);
    clearSpan(events, m.from, m.to);
    events.push({ ...makeEvent(m.from, m.to, diffSignatures(await signature(m.from), await signature(m.to)), "transition", "scan"), gradual: m.kind, moment: m.moment });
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
    e.moment = round((e.moment ?? e.frame) / fps, 4);
  });
  report(1);
  const all = [...cache.entries()].sort((a, b) => a[0] - b[0]).map(([frame, s]) => ({ frame, cells: s.cells, luma: s.luma }));
  // Reading every frame gives far more samples than describing shots needs.
  const thin = Math.max(1, Math.floor(all.length / ((endFrame - startFrame) / fps) / 12));
  return { events: merged, energy: motionEnergy(gaps, startFrame, endFrame, fps), framesRead: cache.size, samples: thin > 1 ? all.filter((_, i) => i % thin === 0) : all };
}

/** Drop what was found inside a transition: it is part of it. */
function clearSpan(events, from, to) {
  for (let k = events.length - 1; k >= 0; k--) if (!events[k].gradual && events[k].frame > from - 1 && events[k].frame <= to + 1) events.splice(k, 1);
}

/**
 * Measure a transition frame by frame: where it starts and ends, and its
 * moment, when the picture is as much the new scene as the old one. A dip to
 * black or white has its moment at the darkest or brightest point.
 */
async function settle(signature, from, to) {
  const pictures = [];
  for (let f = from; f <= to; f++) pictures.push(await signature(f));
  const n = pictures.length - 1, a = pictures[0], b = pictures[n], whole = step(a, b).change;
  const edges = (measure) => {
    // First and last frame that clearly left the settled pictures.
    let i = 0, j = n;
    while (i < n - 1 && measure(i + 1, 0) < 0.1) i++;
    while (j > i + 1 && measure(j - 1, n) < 0.1) j--;
    return [i, j];
  };
  const kind = classifyGradual(a, pictures[n >> 1], b);
  // Share of the way from old to new: by blend for a dissolve, by likeness for everything else.
  const share = pictures.map((x) => {
    if (kind === "dissolve") return blendOf(a, x, b);
    const p = step(a, x).change, q = step(x, b).change;
    return p / Math.max(1e-3, p + q);
  });
  // The crossing that stays crossed; movement can touch the middle early.
  let k = n;
  while (k > 1 && share[k - 1] >= 0.5) k--;
  let cross = k - 1 + (0.5 - share[k - 1]) / Math.max(1e-3, share[k] - share[k - 1]);
  if (!(cross >= 0 && cross <= n)) return null;
  if (kind === "dissolve") {
    // Movement after the change drags the crossing along; a straight blend does not see it.
    // How far the straight part explains the whole change says how much to trust it.
    const line = straightBlend(pictures), at = (level) => { let q = Math.max(1, Math.round(cross)); while (q > 1 && share[q - 1] > level) q--; while (q < n && share[q] < level) q++; return q - 1 + (level - share[q - 1]) / Math.max(1e-3, share[q] - share[q - 1]); };
    if (line) {
      const trust = Math.max(0, Math.min(1, ((line[1] - line[0]) / ((at(0.7) - at(0.3)) / 0.4) - 0.6) / 0.2));
      cross += ((line[0] + line[1]) / 2 - cross) * trust;
    }
  }
  const [i, j] = kind === "dissolve" ? [share.findIndex((v) => v > 0.06) - 1, n - share.slice().reverse().findIndex((v) => v < 0.94) + 1] : edges((q, end) => step(pictures[q], pictures[end]).change / Math.max(4, whole));
  const start = Math.max(0, i), end = Math.min(n, Math.max(start + 1, j));
  return { from: from + start, to: from + end, moment: from + Math.max(start, Math.min(end, cross)), kind: ["dissolve", "fade in", "fade out"].includes(kind) ? kind : "effect" };
}
/**
 * A dissolve moves from one picture to the other at a constant rate. Its true
 * extent is the longest stretch that does: a longer one bends where the change
 * has not begun or is over, whatever else moves in the scenes.
 */
function straightBlend(pictures) {
  const n = pictures.length - 1, skip = 7;
  let best = null;
  for (let a = 0; a <= n - 4; a++) {
    for (let b = n; b >= a + 4; b--) {
      const size = b - a;
      if (best && size <= best.score) break;
      const x = pictures[a].cells, y = pictures[b].cells;
      let whole = 1e-6, off = 0, count = 0;
      for (let i = 0; i < x.length; i += skip) whole += (y[i] - x[i]) ** 2;
      const every = Math.max(1, Math.floor(size / 9));
      for (let k = a + every; k < b; k += every, count++) {
        const t = (k - a) / size, m = pictures[k].cells;
        for (let i = 0; i < x.length; i += skip) off += (m[i] - x[i] - (y[i] - x[i]) * t) ** 2;
      }
      const error = off / count / whole, score = size * (1 - error / 0.035);
      if (error < 0.035 && (!best || score > best.score)) best = { a, b, score };
    }
  }
  return best ? [best.a, best.b] : null;
}

/** The stretch around a moment where the picture changes well above its usual rate. */
async function activePart(signature, from, to, moment) {
  const rate = [];
  for (let f = from + 1; f <= to; f++) rate.push(step(await signature(f - 1), await signature(f)).change);
  const smooth = rate.map((_, i) => (rate[Math.max(0, i - 1)] + rate[i] + rate[Math.min(rate.length - 1, i + 1)]) / 3), sorted = smooth.slice().sort((a, b) => a - b);
  const usual = sorted[Math.floor(sorted.length * 0.25)], peak = sorted[sorted.length - 1], line = usual + (peak - usual) * 0.22;
  let k = Math.max(0, Math.min(smooth.length - 1, Math.round(moment - from) - 1));
  for (const d of [0, 1, -1, 2, -2, 3, -3]) if (smooth[k + d] > line) { k += d; break; }
  if (!(smooth[k] > line)) return null;
  let i = k, j = k;
  // Short lulls belong to the same transition.
  while (i > 0 && (smooth[i - 1] > line || smooth[i - 2] > line)) i--;
  while (j < smooth.length - 1 && (smooth[j + 1] > line || smooth[j + 2] > line)) j++;
  return j - i >= 1 ? { from: Math.max(from, from + i - 1), to: Math.min(to, from + j + 2) } : null;
}

/** Dips to black or white: the picture empties and a picture comes back. */
async function findDips(signature, frames, cache, fps) {
  const out = [], view = frames.map((f) => { const s = cache.get(f); return { f, luma: s.luma, detail: contrast(s) }; }), reach = Math.max(2, Math.round(1.1 / ((frames[1] - frames[0]) / fps)));
  for (let i = 1; i < view.length - 1; i++) {
    const v = view[i], left = view.slice(Math.max(0, i - reach), i), right = view.slice(i + 1, i + 1 + reach), full = (side) => side.reduce((a, b) => (b.detail > a.detail ? b : a)), l = full(left), r = full(right);
    if (Math.min(l.detail, r.detail) < 12 || !(v.detail < Math.min(l.detail, r.detail) * 0.45) || view[i - 1].detail < v.detail || view[i + 1].detail < v.detail) continue;
    const black = v.luma < Math.min(l.luma, r.luma) * 0.5 && v.luma < 45, white = v.luma > 190 && v.luma - Math.max(l.luma, r.luma) > 15;
    if (!black && !white) continue;
    if (out.length && l.f < out[out.length - 1].moment) continue;
    // Settle on the exact frame, then walk outwards until the picture is whole again.
    const values = [];
    for (let f = l.f; f <= r.f; f++) values.push(contrast(await signature(f)));
    const least = Math.min(...values), lowest = values.map((d, k) => [d, k]).filter(([d]) => d <= least + 1.5).map(([, k]) => k), middle = lowest.reduce((a, b) => a + b, 0) / lowest.length;
    let a = Math.floor(middle), b = Math.ceil(middle);
    while (a > 0 && values[a] < l.detail * 0.92) a--;
    while (b < values.length - 1 && values[b] < r.detail * 0.92) b++;
    if (b - a >= 3 && (b - a) / fps < 1.8) out.push({ from: l.f + a, to: l.f + b, moment: l.f + middle, kind: black ? "dip to black" : "dip to white" });
  }
  return out;
}

function contrast(s) {
  const g = grey(s);
  let m = 0, v = 0;
  for (const x of g) m += x / g.length;
  for (const x of g) v += (x - m) ** 2 / g.length;
  return Math.sqrt(v);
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
