import { CATEGORIES, LEVELS, SYNC } from "./levels.js";
import { craftPrompt } from "./craft.js";
import { paceWithin } from "./film.js";
import { unifyScore } from "./score.js";
import { resolveDesign, rulesAt } from "./types.js";
import { roomFor, transitionSounds } from "./transitions.js";
import { WORLDS, settleWorld } from "./worlds.js";
import { PRESETS } from "./presets.js";
import { layerHeroMoments, varyRepeats } from "./production.js";
import { round } from "./analysis.js";

const num = (v, fallback, lo, hi) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.max(lo, Math.min(hi, n));
};
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Split a long range into planner-sized windows, cutting on events where possible. */
export function splitWindows(events, start, end, level, size = LEVELS[level].windowSeconds) {
  const out = [];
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
  if (raw && typeof raw === "object" && ctx.design && ctx.design.transitions) return normalizeTransitions(raw, ctx);
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.sfx)) throw new Error("PLAN_INVALID");
  const level = ctx.design || resolveDesign({ level: ctx.level }), byId = new Map(ctx.events.map((e) => [e.id, e])), film = ctx.film;
  const speaking = (t) => ctx.speech.some((s) => t >= s.start - 0.05 && t <= s.end + 0.05);
  // Why entries were left out; the planner's second look and the log use it.
  const dropped = [], drop = (item, why) => (dropped.push({ label: text(item.label, 60) || text(item.prompt, 60), why }), null);

  const isObject = (x) => !!x && typeof x === "object";
  const scenes = readScenes(raw.scenes, ctx, level);
  // Sounds for a scene change belong where the picture really changes.
  const shotAt = (t) => film && film.shots.find((x) => Math.abs(x.start - t) < 0.1);

  let sfx = raw.sfx
    .filter(isObject)
    .map((item) => {
      const prompt = text(item.prompt, 450);
      if (!prompt) return null;
      let event = byId.get(item.event_id);
      const sync = SYNC.includes(item.sync) ? item.sync : "start";
      let time = event ? event.moment ?? event.time : num(item.time, NaN, -1e9, 1e9);
      if (!Number.isFinite(time)) return null;
      if (time < ctx.start - 0.01 || time > ctx.end + 0.01) return null;
      time = Math.round(Math.max(ctx.start, Math.min(ctx.end, time)) * ctx.fps) / ctx.fps;
      const category = CATEGORIES.includes(item.category) ? item.category : "foley";
      // The user's choice of sounds is a rule, whatever the planner proposes.
      if (!level.categories.includes(category)) return drop(item, "the user did not ask for this kind of sound");
      let rules = rulesAt(level, scenes, time + 0.02);
      if (category === "riser" && sync !== "start") {
        // A build-up is heard in the scene before the moment it leads to.
        const before = rulesAt(level, scenes, time - 0.5);
        if (before.gentle || !before.categories.includes(category)) rules = before;
      }
      const { gentle } = rules;
      if (!rules.categories.includes(category)) return drop(item, `${category} does not belong in a ${rules.world} scene`);
      if (gentle && category === "whoosh") {
        // A soft transition needs a real change of place or time under it.
        const shot = shotAt(time) || (event && event.gradual && film && film.shots.find((x) => x.event === event.id));
        if (film ? !(shot && shot.turn >= 1) && !(event && event.gradual) : !(event && event.strength >= 0.45)) return drop(item, "nothing changes there but the camera angle");
      }
      if (gentle && category === "foley" && num(item.importance, 5, 1, 10) < 7) return drop(item, "small movements stay silent in a quiet scene");
      const duck = speaking(time) && category !== "sub" ? 4 : 0;
      const pan = round(num(item.pan, 0, gentle ? -0.4 : -1, gentle ? 0.4 : 1), 2);
      const g = gentle ? GENTLE_SHAPE[category] : null, passage = gentle && (category === "whoosh" || category === "riser");
      return {
        eventId: event ? event.id : null,
        time: round(time, 4),
        sync: g && g.sync ? g.sync : sync,
        category,
        gentle,
        world: rules.world || null,
        label: text(item.label, 60) || category,
        reason: text(item.reason, 200),
        idea: prompt,
        prompt: craftPrompt(prompt, category, gentle, passage),
        reuseKey: text(item.reuse_key, 60) || prompt,
        duration: round(num(item.duration, 1.5, g ? g.shortest : 0.5, category === "ambience" ? Math.max(0.5, ctx.end - time) : 22), 2),
        libraryId: ctx.library && ctx.library.has(item.library_id) ? item.library_id : null,
        libraryQuery: text(item.library_query, 60),
        gain: round(num(item.gain, 0, -12, gentle ? 0 : 8) + (gentle ? 0 : level.gainOffset) - duck, 1),
        pan,
        panEnd: round(num(item.pan_end, pan, gentle ? -0.4 : -1, gentle ? 0.4 : 1), 2),
        preset: PRESETS[item.preset] && !(gentle && !SOFT_PRESETS.has(item.preset)) ? item.preset : "none",
        intensity: Math.round(num(item.intensity, 60, 0, 100)),
        fadeIn: round(num(item.fade_in, g ? g.fadeIn : 0.005, g ? g.fadeIn : 0, 10), 3),
        fadeOut: round(num(item.fade_out, g ? g.fadeOut : 0.1, g ? g.fadeOut : 0, 10), 3),
        importance: num(item.importance, 5, 1, 10),
        enabled: true,
        ...(passage ? { passage, ...roomFor({ from: time, to: time, before: time - ctx.start, after: 6, left: ctx.end - time }, category, true, num(item.duration, 0, 0, 12) || undefined), fadeIn: 0.02, fadeOut: 0.3 } : {}),
      };
    })
    .filter(Boolean);

  // Layer limit per moment, then how many fit in each world; the most important sounds stay.
  sfx.sort((a, b) => b.importance - a.importance);
  const kept = [], used = new Map(), room = worldRoom(level, scenes, ctx);
  for (const item of sfx) {
    const rules = rulesAt(level, scenes, item.time + 0.02), key = rules.world || "", count = used.get(key) || 0;
    if (count >= room(key)) { drop(item, "more sounds than this part can carry"); continue; }
    const together = item.category === "ambience" ? 0 : kept.filter((k) => k.category !== "ambience" && Math.abs(k.time - item.time) < 0.12).length;
    const apart = Math.max(rules.apart, item.gentle && level.calm ? level.spacing : 0);
    const crowded = rules.gentle && item.category !== "ambience" && kept.some((k) => k.category === item.category && Math.abs(k.time - item.time) < apart);
    if (together >= (rules.gentle ? Math.min(2, level.maxLayers) : level.maxLayers) || crowded) { drop(item, "too close to another sound"); continue; }
    kept.push(item);
    used.set(key, count + 1);
  }
  sfx = kept.sort((a, b) => a.time - b.time);
  if (level.heroLayers) {
    const loud = (t) => !rulesAt(level, scenes, t).gentle;
    sfx = layerHeroMoments(sfx, { start: ctx.start, speech: ctx.speech, language: ctx.language, allowed: loud,
      // A designed build-up suits suspense and trailers, not every blow in a fight.
      build: (from, to) => loud(from) && (level.type === "trailer" || ![rulesAt(level, scenes, to + 0.02).world].some((w) => w && w !== "tension")) });
  }

  const music = unifyScore(normalizeMusic(raw.music, ctx, scenes), readScore(raw.score), level.calm);
  // A build-up belongs to the change in the score it leads into.
  for (const item of sfx.filter((s) => s.category === "riser" && s.sync !== "start")) {
    const turn = music.slice(1).find((m) => Math.abs(m.start - item.time) < (item.gentle ? 2.5 : 1.2));
    if (turn && (item.gentle || !rulesAt(level, scenes, turn.start + 0.02).gentle)) item.time = turn.start;
  }

  return {
    summary: text(raw.summary, 600),
    concept: text(raw.concept, 900),
    score: readScore(raw.score),
    scenes,
    sfx,
    music,
    dropped,
  };
}

/** The plan of a run that only makes scene transitions, with or without music. */
function normalizeTransitions(raw, ctx) {
  if (!Array.isArray(raw.transitions)) throw new Error("PLAN_INVALID: transitions must be an array");
  const { design } = ctx, scenes = readScenes(raw.scenes, ctx, design), { sfx, dropped } = transitionSounds(raw.transitions, ctx, scenes);
  return {
    summary: text(raw.summary, 600), concept: text(raw.concept, 900), score: readScore(raw.score), scenes, dropped,
    sfx: sfx.filter((x) => design.categories.includes(x.category)),
    music: unifyScore(normalizeMusic(raw.music, ctx, scenes), readScore(raw.score), design.calm),
  };
}

/** Shape every gentle sound gets, whatever was asked for. */
const GENTLE_SHAPE = {
  whoosh: { sync: "peak", shortest: 2.5, fadeIn: 0.5, fadeOut: 1 },
  riser: { sync: "peak", shortest: 5, fadeIn: 1.2, fadeOut: 1.4 },
  ambience: { sync: "start", shortest: 4, fadeIn: 1.5, fadeOut: 2 },
  foley: { shortest: 0.8, fadeIn: 0.05, fadeOut: 0.3 },
};
const SOFT_PRESETS = new Set(["none", "airWhoosh", "hall", "room", "distant", "dreamy", "underVoice", "behindWall", "softUi"]);

function readScenes(raw, ctx, design) {
  const list = (Array.isArray(raw) ? raw : []).filter((s) => !!s && typeof s === "object").map((s) => {
    const start = num(s.start, ctx.start, ctx.start, ctx.end), end = num(s.end, ctx.end, ctx.start, ctx.end), pace = ctx.film && end > start ? paceWithin(ctx.film, start, end) : null;
    return { start, end, description: text(s.description, 300), mood: text(s.mood, 60), energy: Math.round(num(s.energy, 5, 1, 10)), world: settleWorld(s.world, { calmFilm: design.calm, pace }) };
  });
  return list.filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
}

function readScore(raw) {
  if (!raw || typeof raw !== "object") return null;
  const palette = (Array.isArray(raw.palette) ? raw.palette : []).map((x) => text(x, 80)).filter(Boolean);
  return { theme: text(raw.theme, 300), key: text(raw.key, 30), bpm: num(raw.bpm, 80, 45, 180), palette };
}

/** How many sounds each world may hold, from the time it covers. */
function worldRoom(design, scenes, ctx) {
  const total = soundCap(design, ctx.end - ctx.start);
  if (!scenes.some((s) => s.world)) return () => total;
  const room = new Map();
  let covered = 0;
  for (const s of scenes) {
    const rate = rulesAt(design, scenes, (s.start + s.end) / 2).perMinute, key = s.world || "";
    room.set(key, (room.get(key) || 0) + (rate * (s.end - s.start)) / 60);
    covered += s.end - s.start;
  }
  if (ctx.end - ctx.start - covered > 1) room.set("", (room.get("") || 0) + (design.perMinute * (ctx.end - ctx.start - covered)) / 60);
  return (key) => {
    const n = room.get(key) || 0;
    if (!(design.perMinute > 0 && n > 0)) return 0;
    // A few seconds of graphics or action still need their own small set.
    return WORLDS[key] && !WORLDS[key].gentle && !design.calm ? Math.max(4, Math.ceil(n)) : Math.max(1, Math.round(n));
  };
}

/** Most sounds allowed in a stretch of `seconds`. */
export const soundCap = (design, seconds) => (design.perMinute > 0 ? Math.max(1, Math.round((design.perMinute * seconds) / 60)) : 0);

/** Contiguous music sections that cover the range exactly. */
export function normalizeMusic(raw, ctx, scenes = []) {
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
      direction: text(s.direction, 160).replace(/[{}[\]]/g, ""),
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
  for (const s of sections) {
    // The score turns exactly where the film does.
    s.start = turnNear(ctx.film, s.start);
    if (!scenes.length) continue;
    // The world that fills most of the section limits how big the music gets.
    const inside = scenes.map((x) => ({ x, t: Math.min(x.end, s.end) - Math.max(x.start, s.start) })).filter((o) => o.t > 0).sort((a, b) => b.t - a.t)[0];
    if (!inside) continue;
    const rules = rulesAt(design, scenes, Math.max(s.start, inside.x.start) + 0.05);
    s.energy = Math.min(s.energy, rules.maxEnergy);
    s.gentle = rules.gentle;
    // Quiet scenes are led by the music; a chosen kind of video brings its own level.
    if (rules.gentle && !design.calm && rules.world !== "talk") s.lift = 3;
    if (rules.gentle && ["drop", "hard_cut"].includes(s.transition)) s.transition = "crossfade";
  }
  const out = [];
  for (const s of sections) {
    const start = out.length ? snap(Math.max(ctx.start, s.start)) : ctx.start;
    const last = out[out.length - 1];
    // Moving between a quiet world and a lively one may come sooner than an ordinary change.
    const least = last && scenes.length && !!last.gentle !== !!s.gentle ? Math.min(shortest, 6) : shortest;
    if (last && start - last.start < least) continue;
    if (last && ctx.end - start < least) continue;
    if (last) last.end = round(start, 4);
    out.push({ ...s, start: round(start, 4) });
  }
  out[out.length - 1].end = round(ctx.end, 4);
  return out;
}

/** The strongest change of chapter within reach of a time, else the nearest cut, else the time itself. */
function turnNear(film, time) {
  if (!film) return time;
  const near = film.shots.slice(1).filter((s) => Math.abs(s.start - time) <= 3).map((s) => ({ t: s.start, score: s.turn - Math.abs(s.start - time) * 0.6 })).sort((a, b) => b.score - a.score)[0];
  return near ? near.t : time;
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
  varyRepeats(sfx.filter((s) => !s.transition));
  sfx.forEach((s, i) => (s.id = `S${i + 1}`));
  music.forEach((m, i) => (m.id = `M${i + 1}`));
  return { summary: plans.map((p) => p.summary).filter(Boolean).join("\n"), concept: plans.map((p) => p.concept).find(Boolean) || "", dropped: plans.flatMap((p) => p.dropped || []), scenes: plans.flatMap((p) => p.scenes), sfx, music };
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
    const key = `${item.transition ? `${item.transition.id}|` : ""}${item.reuseKey}|${item.prompt}|${loop}`;
    const wanted = item.importance >= 8 && !item.transition && item.category !== "ambience" && !item.layer ? takes : 1;
    const job = jobs.get(key);
    if (job) {
      job.seconds = Math.max(job.seconds, seconds);
      job.takes = Math.max(job.takes, wanted);
      job.items.push(item);
    } else jobs.set(key, { prompt: item.prompt, idea: item.idea || item.prompt, seconds, loop, takes: wanted, items: [item] });
  }
  return [...jobs.values()];
}
