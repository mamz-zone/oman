/**
 * Reads a film the way an editor does: shots, how the camera moves in each,
 * light and colour, which shots belong together, how fast the cutting is, and
 * where the story turns. Works only on the small scan signatures, so it is free.
 */
import { GRID_X, GRID_Y } from "./bmp.js";
import { diffSignatures, round } from "./analysis.js";

const CELLS = GRID_X * GRID_Y;
const lumaGrid = (s) => {
  if (!s.grey) {
    s.grey = new Float32Array(CELLS);
    for (let i = 0; i < CELLS; i++) s.grey[i] = 0.2126 * s.cells[i * 3] + 0.7152 * s.cells[i * 3 + 1] + 0.0722 * s.cells[i * 3 + 2];
  }
  return s.grey;
};
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * What a gradual change is. In a dissolve the middle picture is a blend of the
 * first and last; when the camera or subject moves it is not.
 */
export function classifyGradual(a, middle, b) {
  if (a.luma < 10 && b.luma > 22) return "fade in";
  if (b.luma < 10 && a.luma > 22) return "fade out";
  let ab = 0, bb = 0, total = 0;
  const x = a.cells, m = middle.cells, y = b.cells;
  for (let i = 0; i < x.length; i++) {
    const d = y[i] - x[i], e = m[i] - x[i];
    ab += d * e;
    bb += d * d;
  }
  if (bb < 1) return "camera";
  const t = clamp(ab / bb, 0, 1);
  let left = 0;
  for (let i = 0; i < x.length; i++) {
    const r = m[i] - (x[i] + (y[i] - x[i]) * t);
    left += r * r;
    total += Math.min((m[i] - x[i]) ** 2, (m[i] - y[i]) ** 2);
  }
  return t > 0.12 && t < 0.88 && left < 0.2 * bb * Math.min(t, 1 - t) ? "dissolve" : "camera";
}

const sampleAt = (g, x, y) => {
  if (x < 0 || y < 0 || x > GRID_X - 1 || y > GRID_Y - 1) return NaN;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, x1 = Math.min(GRID_X - 1, x0 + 1), y1 = Math.min(GRID_Y - 1, y0 + 1);
  return (g[y0 * GRID_X + x0] * (1 - fx) + g[y0 * GRID_X + x1] * fx) * (1 - fy) + (g[y1 * GRID_X + x0] * (1 - fx) + g[y1 * GRID_X + x1] * fx) * fy;
};

/** Mean squared difference when picture `b` is explained as `a` moved by (dx, dy) and scaled. */
function mismatch(a, b, dx, dy, zoom, skip = 1) {
  let sum = 0, n = 0;
  const cx = (GRID_X - 1) / 2, cy = (GRID_Y - 1) / 2;
  for (let y = 0; y < GRID_Y; y++) {
    for (let x = (y * 3) % skip; x < GRID_X; x += skip) {
      const v = sampleAt(a, cx + (x - cx) / zoom - dx, cy + (y - cy) / zoom - dy);
      if (v !== v) continue;
      sum += (v - b[y * GRID_X + x]) ** 2;
      n++;
    }
  }
  return n * skip > CELLS * 0.55 ? sum / n : Infinity;
}

/** Camera movement between two pictures: shift in fractions of the frame, and zoom. */
export function cameraBetween(first, second) {
  const a = lumaGrid(first), b = lumaGrid(second), still = mismatch(a, b, 0, 0, 1);
  if (still < 1.2) return { dx: 0, dy: 0, zoom: 1, still, best: still };
  let best = { dx: 0, dy: 0, zoom: 1, score: still };
  let reach = [6, 4], step = 1, zooms = [0.9, 1, 1.1], centre = best;
  // Coarse to fine: whole cells, then halves, then quarters.
  for (let level = 0; level < 3; level++) {
    // The first, widest search only needs a sample of the picture.
    const skip = level ? 1 : 4;
    if (level === 0) best = { ...best, score: mismatch(a, b, 0, 0, 1, skip) };
    for (const zoom of zooms.map((z) => (level ? centre.zoom + (z - 1) / 2 ** level : z))) {
      for (let dx = -reach[0]; dx <= reach[0]; dx += step) {
        for (let dy = -reach[1]; dy <= reach[1]; dy += step) {
          const score = mismatch(a, b, centre.dx + dx, centre.dy + dy, zoom, skip);
          if (score < best.score) best = { dx: centre.dx + dx, dy: centre.dy + dy, zoom, score };
        }
      }
    }
    if (level === 0) best = { ...best, score: mismatch(a, b, best.dx, best.dy, best.zoom) };
    if (best.score >= still) best = { dx: 0, dy: 0, zoom: 1, score: still };
    centre = best;
    step /= 2;
    reach = [step, step];
  }
  return { dx: best.dx / GRID_X, dy: best.dy / GRID_Y, zoom: best.zoom, still, best: best.score };
}

/** How lively a shot is, 0-10: camera speed plus movement the camera does not explain. */
function liveliness(moves, samples) {
  if (!moves.length) return null;
  const contrast = median(samples.map((s) => { const g = lumaGrid(s), m = mean(Array.from(g)); return Math.sqrt(mean(Array.from(g, (v) => (v - m) ** 2))); }));
  const camera = median(moves.map((m) => Math.max(Math.abs(m.vx), Math.abs(m.vy), Math.abs(m.vz) * 0.6)));
  const subject = median(moves.map((m) => Math.sqrt(m.best) / Math.max(12, contrast) / Math.max(0.3, m.dt)));
  return clamp(camera * 14 + subject * 7, 0, 10);
}

/** Name the camera work of a shot from several measurements inside it. */
function describeCamera(moves) {
  if (!moves.length) return "too short to judge";
  const explained = moves.filter((m) => m.best < m.still * 0.6), rate = (key) => median(moves.map((m) => m[key]));
  if (median(moves.map((m) => m.still)) < 6) return "still";
  if (explained.length < moves.length * 0.5) return "still camera, movement inside the frame";
  const x = rate("vx"), y = rate("vy"), z = rate("vz"), pan = Math.abs(x), tilt = Math.abs(y), zoom = Math.abs(z);
  const strongest = Math.max(pan, tilt, zoom * 0.6);
  if (strongest < 0.012) return "still";
  const speed = strongest < 0.06 ? "slow" : strongest < 0.22 ? "steady" : "fast";
  // The picture moves opposite to the camera.
  if (zoom * 0.6 >= pan && zoom * 0.6 >= tilt) return `${speed} ${z > 0 ? "push in" : "pull out"}`;
  return pan >= tilt ? `${speed} move ${x > 0 ? "left" : "right"}` : `${speed} move ${y > 0 ? "up" : "down"}`;
}

const tone = (samples) => {
  let r = 0, g = 0, b = 0, spread = 0;
  for (const s of samples) for (let i = 0; i < s.cells.length; i += 3) {
    r += s.cells[i];
    g += s.cells[i + 1];
    b += s.cells[i + 2];
    spread += Math.max(s.cells[i], s.cells[i + 1], s.cells[i + 2]) - Math.min(s.cells[i], s.cells[i + 1], s.cells[i + 2]);
  }
  const n = samples.length * CELLS;
  return { warmth: (r - b) / n, colour: spread / n, light: (0.2126 * r + 0.7152 * g + 0.0722 * b) / n };
};
const describeLight = (t, change) =>
  [t.light < 45 ? "dark" : t.light < 95 ? "dim" : t.light < 165 ? "even light" : "bright", t.colour < 14 ? "almost colourless" : t.warmth > 22 ? "warm" : t.warmth < -12 ? "cool" : "neutral colour", change > 22 ? "getting brighter" : change < -22 ? "getting darker" : ""].filter(Boolean).join(", ");

/** Colour layout averaged over a shot, for recognising the same place again. */
function lookOf(samples) {
  const W = 8, H = 6, out = new Float32Array(W * H * 3), n = new Float32Array(W * H);
  for (const s of samples) for (let i = 0; i < CELLS; i++) {
    const c = Math.floor(((i / GRID_X) | 0) / (GRID_Y / H)) * W + Math.floor((i % GRID_X) / (GRID_X / W));
    for (let k = 0; k < 3; k++) out[c * 3 + k] += s.cells[i * 3 + k];
    n[c]++;
  }
  return out.map((v, i) => v / n[(i / 3) | 0]);
}
/** Layout matters less than overall colour: the same room is often shot from two sides. */
const lookDistance = (a, b) => {
  let layout = 0;
  const total = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    layout += Math.abs(a[i] - b[i]);
    total[i % 3] += a[i] - b[i];
  }
  return (layout / a.length) * 0.45 + ((Math.abs(total[0]) + Math.abs(total[1]) + Math.abs(total[2])) / a.length) * 0.9;
};
const letter = (i) => (i < 26 ? String.fromCharCode(65 + i) : `${String.fromCharCode(65 + ((i / 26) | 0) - 1)}${String.fromCharCode(65 + (i % 26))}`);

/**
 * @param {{events:object[], samples:{frame:number,cells:Float32Array,luma:number}[], fps:number, start:number, end:number}} scan
 */
export async function readFilm({ events, samples, fps, start, end, pause = async () => {} }) {
  const time = (s) => s.frame / fps;
  // Samples are in order, so each shot continues where the last one stopped looking.
  let cursor = 0;
  const within = (a, b) => {
    while (cursor < samples.length && time(samples[cursor]) < a) cursor++;
    const out = [];
    for (let k = cursor; k < samples.length && time(samples[k]) <= b; k++) out.push(samples[k]);
    return out;
  };
  // Shots end at cuts, flashes, and at the middle of a dissolve or fade.
  const settled = (a, b) => { const inside = samples.filter((s) => time(s) >= a && time(s) <= b); return inside.length ? lookOf(inside) : null; };
  const samePlace = (e) => { const a = settled(e.time - 1, e.time), b = settled(e.endTime, e.endTime + 1); return a && b && lookDistance(a, b) < 14; };
  const joins = events
    .filter((e) => e.gradual !== "effect" || e.source === "timeline" || !samePlace(e))
    .filter((e) => (e.abrupt && e.type !== "element") || e.gradual)
    .map((e) => ({ time: e.moment ?? (e.abrupt ? e.time : (e.time + e.endTime) / 2), how: e.abrupt ? (e.type === "flash" ? "flash" : "cut") : e.gradual, event: e.id, from: e.time, to: e.endTime }))
    .filter((j) => j.time > start + 0.1 && j.time < end - 0.1);
  const edges = [{ time: start, how: "opening", event: null }];
  for (const j of joins) if (j.time - edges[edges.length - 1].time > 0.12) edges.push(j);

  const looks = [], shots = [];
  for (const [i, edge] of edges.entries()) {
    if (i % 4 === 3) await pause();
    const to = i + 1 < edges.length ? edges[i + 1].time : end, margin = Math.min(0.12, (to - edge.time) * 0.15);
    let inside = within(edge.time + margin, to - margin);
    if (!inside.length) inside = [samples.reduce((a, b) => (Math.abs(time(b) - (edge.time + to) / 2) < Math.abs(time(a) - (edge.time + to) / 2) ? b : a))];
    const changes = [], moves = [];
    for (let k = 1; k < inside.length; k++) changes.push(diffSignatures(inside[k - 1], inside[k]).mean / Math.max(0.02, time(inside[k]) - time(inside[k - 1])));
    // Compare pictures about half a second apart, at up to five places in the shot.
    const gap = 0.5, places = Math.min(5, Math.floor((to - edge.time) / 0.6));
    for (let p = 0; p < places; p++) {
      const at = edge.time + margin + ((to - edge.time - 2 * margin) * (p + 0.5)) / places;
      const near = (t) => inside.reduce((a, b) => (Math.abs(time(b) - t) < Math.abs(time(a) - t) ? b : a));
      const measure = (reach) => {
        const middle = clamp(at, edge.time + margin + reach / 2, Math.max(edge.time + margin + reach / 2, to - margin - reach / 2)), a = near(middle - reach / 2), b = near(middle + reach / 2), dt = time(b) - time(a);
        if (dt < 0.2) return null;
        const m = cameraBetween(a, b);
        return { ...m, dt, vx: m.dx / dt, vy: m.dy / dt, vz: (m.zoom - 1) / dt };
      };
      const m = measure(gap);
      if (!m) continue;
      // Very slow moves only show over a longer stretch.
      const longer = m.best >= m.still * 0.6 && m.still > 2 && to - edge.time > 2 ? measure(1.6) : null;
      moves.push(longer && longer.best < longer.still * 0.6 ? longer : m);
    }
    const t = tone(inside), look = lookOf(inside);
    let id = looks.findIndex((l) => lookDistance(l.look, look) < 15);
    if (id < 0) id = looks.push({ look }) - 1;
    shots.push({
      n: i + 1, start: round(edge.time, 3), end: round(to, 3), length: round(to - edge.time, 2), how: edge.how, event: edge.event, from: round(edge.from ?? edge.time, 3), to: round(edge.to ?? edge.time, 3),
      camera: describeCamera(moves), motion: round(liveliness(moves, inside) ?? clamp(mean(changes) / 9, 0, 10), 1), light: describeLight(t, inside[inside.length - 1].luma - inside[0].luma), look: letter(id), tone: t,
    });
  }

  const lengths = shots.map((s) => s.length), minutes = Math.max(0.05, (end - start) / 60);
  const elements = events.filter((e) => e.type === "element").length / minutes, flashes = events.filter((e) => e.type === "flash").length / minutes;
  // Weighted by time: a long still shot says more about the feel than a short busy one.
  const motion = shots.reduce((s, x) => s + x.motion * x.length, 0) / (end - start), typical = weightedMedian(shots);
  const film = {
    shots, looks: looks.length, cutsPerMinute: round((shots.length - 1) / minutes, 1), typicalShot: round(median(lengths), 1), motion: round(motion, 1),
    elementsPerMinute: round(elements, 1), pace: paceOf(typical, motion, elements, flashes),
  };
  film.turns = findTurns(film, start, end);
  return film;
}

/** Shot length that half of the running time is made of. */
function weightedMedian(shots) {
  const s = shots.slice().sort((a, b) => a.length - b.length), half = s.reduce((n, x) => n + x.length, 0) / 2;
  let sum = 0;
  for (const x of s) if ((sum += x.length) >= half) return x.length;
  return s.length ? s[s.length - 1].length : 0;
}
function paceOf(typical, motion, elements, flashes) {
  if (typical < 1.1 || (typical < 1.8 && motion > 5) || flashes > 10) return "fast";
  if (typical >= 2.4 && motion < 6.2 && elements < 14 && flashes < 3) return "calm";
  return "moderate";
}

/** Pace of one stretch, used to check what the planner says about it. */
export function paceWithin(film, start, end) {
  const parts = film.shots.map((s) => ({ ...s, length: Math.min(end, s.end) - Math.max(start, s.start), whole: s.length })).filter((s) => s.length > 0.05);
  if (!parts.length) return film.pace;
  const total = parts.reduce((n, s) => n + s.length, 0), motion = parts.reduce((n, s) => n + s.motion * s.length, 0) / total;
  return paceOf(weightedMedian(parts.map((s) => ({ length: s.whole }))), motion, 0, 0);
}

/**
 * Where the film probably moves to a new chapter: a new place that stays, a
 * dissolve or fade, or a clear change in cutting speed.
 */
function findTurns(film, start, end) {
  const { shots } = film, out = [], reach = 9;
  const between = (a, b) => shots.filter((s) => s.end > a + 0.05 && s.start < b - 0.05);
  shots.forEach((s, i) => {
    s.turn = 0;
    if (!i) return;
    const before = between(s.start - reach, s.start), after = between(s.start, s.start + reach), old = new Set(before.map((x) => x.look));
    const fresh = after.reduce((n, x) => n + (old.has(x.look) ? 0 : Math.min(x.length, reach)), 0) / Math.max(1, after.reduce((n, x) => n + Math.min(x.length, reach), 0));
    let score = fresh * 1.5;
    if (!["cut", "flash", "opening"].includes(s.how)) score += 1.2;
    if (s.how === "flash") score += 0.4;
    if (!shots.slice(0, i).some((x) => x.look === s.look)) score += 0.5;
    const a = mean(before.map((x) => x.length)), b = mean(after.map((x) => x.length));
    if (a && b && Math.max(a, b) / Math.min(a, b) > 2) score += 0.5;
    // More of a place already shown is not a new chapter, however the shots around it change.
    if (s.how === "cut" && old.has(s.look)) score *= 0.5;
    s.turn = round(score, 1);
  });
  const spacing = Math.max(6, Math.min(14, (end - start) / 10));
  for (const s of shots.slice(1).sort((a, b) => b.turn - a.turn)) {
    if (s.turn < 1.7) break;
    if (out.every((t) => Math.abs(t.time - s.start) >= spacing) && s.start - start > 3 && end - s.start > 3) out.push({ time: s.start, score: s.turn });
  }
  return out.sort((a, b) => a.time - b.time);
}

/** The shot list as text, one line per shot. */
export const shotLines = (shots) =>
  shots.map((s) => `#${s.n} ${s.start.toFixed(2)}-${s.end.toFixed(2)} (${s.length.toFixed(1)}s) ${s.how}${s.event ? ` ${s.event}` : ""} | look ${s.look} | ${s.camera} | motion ${s.motion} | ${s.light}`).join("\n");

/** Part of a film, for working on a range of an edit that was already read. */
export function cropFilm(film, start, end) {
  const shots = film.shots.filter((s) => s.end > start + 0.05 && s.start < end - 0.05).map((s) => ({ ...s, start: Math.max(s.start, start), end: Math.min(s.end, end) }));
  if (shots.length) shots[0] = { ...shots[0], how: "opening" };
  return { ...film, shots, turns: film.turns.filter((t) => t.time > start + 0.1 && t.time < end - 0.1) };
}

/** Pictures of every transition: just before, inside when it is gradual, just after, and the middle of each scene. */
export function framesForTransitions(map, film, fps, budget) {
  const picked = new Map(), first = film.shots[0].start, last = film.shots[film.shots.length - 1].end, add = (t, label) => {
    const f = Math.round(Math.max(first, Math.min(last - 1 / fps, t)) * fps);
    if (picked.has(f)) picked.set(f, `${picked.get(f)}, ${label}`);
    else if (picked.size < budget) picked.set(f, label);
  };
  for (const t of map) { add(t.from - 0.12, `before ${t.id}`); add(t.to + 0.12, `after ${t.id}`); }
  for (const t of map) if (t.to - t.from > 0.15) add(t.time, `inside ${t.id}`);
  const marks = [first, ...map.map((t) => t.time), last];
  marks.slice(1).forEach((to, i) => { if (to - marks[i] > 2.5) add((marks[i] + to) / 2, `scene ${i + 1}`); });
  return [...picked.entries()].sort((a, b) => a[0] - b[0]).map(([frame, label]) => ({ frame, time: round(frame / fps, 3), label }));
}

/**
 * Frames for the planner: every shot is seen, long shots at their start and end
 * too, then the moments when something appears.
 */
export function framesForShots(film, events, fps, budget) {
  const picked = new Map(), add = (t, label) => {
    const f = Math.round(t * fps);
    if (picked.has(f)) picked.set(f, `${picked.get(f)}, ${label}`);
    else if (picked.size < budget) picked.set(f, label);
  };
  for (const s of film.shots.slice().sort((a, b) => b.length - a.length)) add((s.start + s.end) / 2, `shot ${s.n}`);
  for (const s of film.shots.filter((x) => x.length > 3.5).sort((a, b) => b.length - a.length)) {
    add(s.start + Math.min(0.5, s.length * 0.12), `shot ${s.n} start`);
    add(s.end - Math.min(0.5, s.length * 0.12), `shot ${s.n} end`);
  }
  for (const e of events.filter((x) => x.type === "element").sort((a, b) => b.strength - a.strength)) add(e.time + 0.15, `after ${e.id}`);
  for (const s of film.shots.filter((x) => x.length > 8)) for (let t = s.start + 4; t < s.end - 3; t += 4) add(t, `shot ${s.n} continues`);
  return [...picked.entries()].sort((a, b) => a[0] - b[0]).map(([frame, label]) => ({ frame, time: round(frame / fps, 3), label }));
}
