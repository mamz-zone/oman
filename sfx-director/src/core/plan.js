import { CATEGORIES, LEVELS, SYNC } from "./levels.js";
import { resolveDesign } from "./types.js";
import { PRESETS } from "./presets.js";
import { layerHeroMoments, varyRepeats } from "./production.js";
import { round } from "./analysis.js";

const num = (v, fallback, lo, hi) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.max(lo, Math.min(hi, n));
};
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Split a long range into planner-sized windows, cutting on events where possible. */
export function splitWindows(events, start, end, level) {
  const size = LEVELS[level].windowSeconds, out = [];
  let from = start;
  while (end - from > size * 1.35) {
    const target = from + size;
    const near = events.filter((e) => e.abrupt && Math.abs(e.time - target) < size * 0.25).sort((a, b) => Math.abs(a.time - target) - Math.abs(b.time - target))[0];
    const cut = near ? near.time : target;
    out.push({ start: from, end: cut });
    from = cut;
  }
  out.push({ start: from, end });
  return out;
}

/**
 * Turn whatever the planner returned into a plan that is safe to execute:
 * bounded numbers, times snapped to measured events, density capped.
 */
export function normalizePlan(raw, ctx) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.sfx)) throw new Error("PLAN_INVALID");
  const level = ctx.design || resolveDesign({ level: ctx.level }), byId = new Map(ctx.events.map((e) => [e.id, e]));
  const speaking = (t) => ctx.speech.some((s) => t >= s.start - 0.05 && t <= s.end + 0.05);

  const isObject = (x) => !!x && typeof x === "object";
  let sfx = raw.sfx
    .filter(isObject)
    .map((item) => {
      const prompt = text(item.prompt, 450);
      if (!prompt) return null;
      const event = byId.get(item.event_id);
      const sync = SYNC.includes(item.sync) ? item.sync : "start";
      let time = event ? event.time : num(item.time, NaN, -1e9, 1e9);
      if (!Number.isFinite(time)) return null;
      if (time < ctx.start - 0.01 || time > ctx.end + 0.01) return null;
      time = Math.round(Math.max(ctx.start, Math.min(ctx.end, time)) * ctx.fps) / ctx.fps;
      const category = CATEGORIES.includes(item.category) ? item.category : "foley";
      // The user's choice of sounds is a rule, whatever the planner proposes.
      if (!level.categories.includes(category)) return null;
      // In calm pieces a transition sound needs a real change of picture under it.
      if (level.calm && category === "whoosh" && !(event && event.strength >= 0.45)) return null;
      const duck = speaking(time) && category !== "sub" ? 4 : 0;
      const pan = round(num(item.pan, 0, -1, 1), 2);
      return {
        eventId: event ? event.id : null,
        time: round(time, 4),
        sync,
        category,
        label: text(item.label, 60) || category,
        reason: text(item.reason, 200),
        prompt,
        reuseKey: text(item.reuse_key, 60) || prompt,
        duration: round(num(item.duration, 1.5, 0.5, category === "ambience" ? Math.max(0.5, ctx.end - time) : 22), 2),
        libraryId: ctx.library && ctx.library.has(item.library_id) ? item.library_id : null,
        libraryQuery: text(item.library_query, 60),
        gain: round(num(item.gain, 0, -12, 8) + level.gainOffset - duck, 1),
        pan,
        panEnd: round(num(item.pan_end, pan, -1, 1), 2),
        preset: PRESETS[item.preset] ? item.preset : "none",
        intensity: Math.round(num(item.intensity, 60, 0, 100)),
        fadeIn: round(num(item.fade_in, 0.005, 0, 10), 3),
        fadeOut: round(num(item.fade_out, 0.1, 0, 10), 3),
        importance: num(item.importance, 5, 1, 10),
        enabled: true,
      };
    })
    .filter(Boolean);

  // Layer limit per moment, then the overall ceiling; the most important sounds stay.
  sfx.sort((a, b) => b.importance - a.importance);
  const kept = [];
  const cap = soundCap(level, ctx.end - ctx.start);
  for (const item of sfx) {
    if (kept.length >= cap) break;
    const together = item.category === "ambience" ? 0 : kept.filter((k) => k.category !== "ambience" && Math.abs(k.time - item.time) < 0.12).length;
    const crowded = level.calm && kept.some((k) => k.category === item.category && Math.abs(k.time - item.time) < level.spacing);
    if (together < level.maxLayers && !crowded) kept.push(item);
  }
  sfx = kept.sort((a, b) => a.time - b.time);
  if (level.heroLayers) sfx = layerHeroMoments(sfx, { start: ctx.start, speech: ctx.speech, language: ctx.language });

  const music = normalizeMusic(raw.music, ctx);
  // A build-up belongs to the change in the score it leads into.
  for (const item of sfx.filter((s) => s.category === "riser" && s.sync === "end")) {
    const turn = music.slice(1).find((m) => Math.abs(m.start - item.time) < 1.2);
    if (turn) item.time = turn.start;
  }

  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).filter(isObject).map((s) => ({
    start: num(s.start, ctx.start, ctx.start, ctx.end),
    end: num(s.end, ctx.end, ctx.start, ctx.end),
    description: text(s.description, 300),
    mood: text(s.mood, 60),
    energy: Math.round(num(s.energy, 5, 1, 10)),
  }));
  return {
    summary: text(raw.summary, 600),
    scenes,
    sfx,
    music,
  };
}

/** Most sounds allowed in a stretch of `seconds`. */
export const soundCap = (design, seconds) => (design.perMinute > 0 ? Math.max(1, Math.round((design.perMinute * seconds) / 60)) : 0);

/** Contiguous music sections that cover the range exactly. */
export function normalizeMusic(raw, ctx) {
  const design = ctx.design || resolveDesign({ level: ctx.level }), mode = design.music, // A short reel may still change, just in proportion to its length.
    shortest = Math.max(3, ctx.design ? Math.min(design.minSection, (ctx.end - ctx.start) / 3) : 3);
  if (mode === "none") return [];
  let sections = (Array.isArray(raw) ? raw : [])
    .filter((s) => !!s && typeof s === "object")
    .map((s) => ({
      start: num(s.start, NaN, -1e9, 1e9),
      end: num(s.end, NaN, -1e9, 1e9),
      energy: Math.round(num(s.energy, 5, 1, design.maxEnergy)),
      mood: text(s.mood, 60),
      avoid: design.musicAvoid,
      styles: (Array.isArray(s.styles) ? s.styles : []).map((x) => text(x, 100)).filter(Boolean).slice(0, 16),
      transition: (design.calm ? ["crossfade", "build"] : ["crossfade", "build", "drop", "hard_cut"]).includes(s.transition) ? s.transition : "crossfade",
      gain: round(num(s.gain, 0, -10, 6), 1),
      file: null,
    }))
    .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start && s.styles.length)
    .sort((a, b) => a.start - b.start);
  if (!sections.length) return [];
  if (mode === "single") sections = [sections.slice().sort((a, b) => b.end - b.start - (a.end - a.start))[0]];

  const snap = (t) => Math.round(t * ctx.fps) / ctx.fps;
  const out = [];
  for (const s of sections) {
    const start = out.length ? snap(Math.max(ctx.start, s.start)) : ctx.start;
    const last = out[out.length - 1];
    if (last && start - last.start < shortest) continue;
    if (last && ctx.end - start < shortest) continue;
    if (last) last.end = round(start, 4);
    out.push({ ...s, start: round(start, 4) });
  }
  out[out.length - 1].end = round(ctx.end, 4);
  return out;
}

/** Join plans from consecutive windows. */
export function mergePlans(plans, level, design = resolveDesign({ level })) {
  const music = [], shortest = plans.length > 1 ? design.minSection : 0;
  for (const section of plans.flatMap((p) => p.music)) {
    const last = music[music.length - 1];
    const same = last && (design.music === "single" || last.end - last.start < shortest || (Math.abs(last.energy - section.energy) <= 1 && last.styles.join() === section.styles.join()));
    if (same) last.end = section.end;
    else music.push({ ...section });
  }
  const sfx = plans.flatMap((p) => p.sfx).sort((a, b) => a.time - b.time);
  if (shortest && music.length > 1 && music[music.length - 1].end - music[music.length - 1].start < shortest) {
    const tail = music.pop();
    music[music.length - 1].end = tail.end;
  }
  varyRepeats(sfx);
  sfx.forEach((s, i) => (s.id = `S${i + 1}`));
  music.forEach((m, i) => (m.id = `M${i + 1}`));
  return { summary: plans.map((p) => p.summary).filter(Boolean).join("\n"), scenes: plans.flatMap((p) => p.scenes), sfx, music };
}

const MAX_GENERATED = 22;

/**
 * Unique ElevenLabs requests needed for the enabled sounds, so repeats are paid
 * for once. Sounds found in the user's library need none. `takes` recordings are
 * requested for the most important moments, and the best one is used.
 */
export function generationJobs(sfx, takes = 1) {
  const jobs = new Map();
  for (const item of sfx.filter((s) => s.enabled && !s.libraryId)) {
    const loop = item.duration > MAX_GENERATED;
    const seconds = loop ? MAX_GENERATED : item.duration;
    const key = `${item.reuseKey}|${item.prompt}|${loop}`;
    const wanted = item.importance >= 8 && item.category !== "ambience" && !item.layer ? takes : 1;
    const job = jobs.get(key);
    if (job) {
      job.seconds = Math.max(job.seconds, seconds);
      job.takes = Math.max(job.takes, wanted);
      job.items.push(item);
    } else jobs.set(key, { prompt: item.prompt, seconds, loop, takes: wanted, items: [item] });
  }
  return [...jobs.values()];
}
