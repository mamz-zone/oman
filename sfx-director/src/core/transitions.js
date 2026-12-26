/**
 * Transitions between scenes: which ones deserve a sound, exactly when, how
 * much room each has, and a different idea for every one of them.
 */
import { similarity } from "./bank.js";
import { craftPrompt } from "./craft.js";
import { paceWithin } from "./film.js";
import { round } from "./analysis.js";
import { settleWorld, sceneAt, WORLDS } from "./worlds.js";

const GRADUAL = (how) => !["cut", "flash", "opening"].includes(how);
const RANK = { chapter: 3, scene: 2, cut: 1 };
/** Smallest transition each choice of coverage includes, and the least time between two. */
export const COVERAGE = { chapters: { from: 3, apart: 4 }, scenes: { from: 2, apart: 2.2 }, cuts: { from: 1, apart: 0.45 } };

/**
 * Every transition that gets a sound, in order. `time` is the moment the new
 * scene takes over; `from` and `to` are where the change starts and ends.
 */
export function transitionMap(film, coverage = "scenes") {
  const { from: least, apart } = COVERAGE[coverage] || COVERAGE.scenes, turns = new Set(film.turns.map((t) => t.time)), all = [];
  film.shots.forEach((shot, i) => {
    if (!i) return;
    const old = film.shots[i - 1], gradual = GRADUAL(shot.how);
    const size = turns.has(shot.start) || /dip/.test(shot.how) ? "chapter" : shot.turn >= 1 || (gradual && shot.look !== old.look) || shot.how === "dissolve" ? "scene" : "cut";
    all.push({ time: shot.start, from: shot.from ?? shot.start, to: shot.to ?? shot.start, how: shot.how, size, turn: shot.turn, shot: shot.n, camera: shot.camera, event: shot.event });
  });
  const kept = [];
  for (const t of all.filter((x) => RANK[x.size] >= least).sort((a, b) => RANK[b.size] - RANK[a.size] || b.turn - a.turn)) if (kept.every((k) => Math.abs(k.time - t.time) >= apart)) kept.push(t);
  kept.sort((a, b) => a.time - b.time);
  const start = film.shots[0].start, end = film.shots[film.shots.length - 1].end;
  return kept.map((t, i) => ({ ...t, id: `T${i + 1}`, left: round(end - t.time, 3), before: round(t.time - (i ? kept[i - 1].time : start), 3), after: round((i + 1 < kept.length ? kept[i + 1].time : end) - t.time, 3) }));
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Seconds of swell before the moment, of body after it, and of echo after
 * that. The echo may ring over the next scene, as it does in a film, but never
 * past the end of the edit.
 */
export function roomFor(t, category, gentle, wanted) {
  const change = t.to - t.from, riser = category === "riser", usual = riser ? (gentle ? 6 : 3) : gentle ? 2.3 : 1;
  const scale = wanted ? clamp(wanted / (riser ? usual : usual * 1.85), 0.7, 1.4) : 1;
  // It is heard for as long as the change is seen.
  const lead = Math.min(Math.max(usual * scale, change / 2 + (gentle ? 0.7 : 0.25)), Math.max(0.6, t.before * (riser ? 0.85 : 0.75)));
  const tail = Math.min(Math.max((riser ? (gentle ? 1 : 0.55) : gentle ? 2 : 0.95) * Math.sqrt(scale), change / 2 + 0.4), Math.max(0.5, t.after * 0.7));
  const left = t.left ?? Infinity, ring = clamp(gentle ? 3.8 : 2.3, 0.8, Math.max(1.3, t.after * 1.3));
  return { lead: round(lead, 2), tail: round(Math.min(tail, Math.max(0.3, left * 0.6)), 2), ring: round(Math.min(ring, Math.max(0.25, left - tail)), 2) };
}

/* ---------- ideas ---------- */

const IDEAS = {
  whoosh: {
    soft: {
      what: ["heavy velvet theatre curtain", "ocean swell under a wooden pier", "warm wind in a deep canyon", "huge drum skin stroked by a palm", "low bass flute breath", "great wool cloak", "sand dune sliding", "distant thunder rolled in wool", "large gong brushed with felt", "cathedral air after a door closes", "slow wave drawing back over sand", "ship hull breathing at night", "bowed double bass harmonic", "old sail filling with wind", "deep cave draught", "silk banner in a stone courtyard", "waterfall heard through rock", "leather bound book closing", "mist moving over a lake", "embers glowing in a hearth", "tall palms bending in night wind", "heavy rug drawn over stone", "glacier air", "low cello bow on a loose string", "river under ice", "temple bell seen through fog", "bed of dry leaves lifted", "wide linen sail lowered", "rain curtain crossing a valley", "wooden gate drifting open"],
      how: ["rising slowly and sinking away", "passing from far left to far right", "opening outwards from the centre", "rolling over the listener", "turning once on itself", "gathering weight and letting go", "breathing in and out once", "coming near and receding", "unfolding in one long arc"],
      tone: ["dark and warm", "deep and golden", "low and velvety", "wide and solemn", "smoky and soft", "rounded and heavy", "deep blue and calm"],
    },
    lively: {
      what: ["bass drum skin swept by a brush", "heavy steel door swinging past", "thick rope swung on a stage", "jet passing high overhead", "freight train beyond a wall", "giant canvas flag", "hydraulic piston in a tunnel", "leather whip slowed down", "huge paper fan", "motor sweeping under a bridge", "iron pendulum", "skateboard in an underpass", "sheet of thick aluminium", "storm gust in a stairwell", "wooden beam cutting the air", "turbine spinning up", "tape reel dropping in speed", "big sliding hangar door", "kite line in strong wind", "bow and arrow in a hall", "ice skate in an arena", "heavy chain drawn through a ring", "sub train entering a station", "carbon wheel rushing by"],
      how: ["sweeping hard from left to right", "diving down and away", "bursting forward and falling back", "folding over itself", "rushing close and gone", "swinging through once", "dropping into the distance", "spinning past the listener"],
      tone: ["dark and powerful", "deep with a breathy edge", "full bodied", "low and gritty", "heavy but smooth", "wide and modern", "warm and weighty"],
    },
  },
  riser: {
    soft: {
      what: ["bowed double basses and airy cello", "reversed grand piano chord in the low register", "deep pad of breath and strings", "low pipe organ air", "bass clarinets in unison", "distant horns over a drone", "large singing bowl rubbed with leather", "harmonium bellows in a chapel", "low choir-like air without voices", "bowed cymbal over a sub tone", "slow cellos in octaves", "wind in a stone arch over a deep hum", "felt piano strings stroked by hand", "warm analog synth bass opening", "timpani roll with soft mallets", "bowed glasses over a low drone", "contrabass flute", "harp soundboard hum"],
      how: ["growing together from nothing", "widening like a slow sunrise", "climbing by a hair's breadth", "blooming in one long breath", "rising as if a door of light opens", "swelling like a tide", "unfolding layer after layer"],
      tone: ["warm and hopeful", "deep and glowing", "calm and wide", "bittersweet and dark", "deep and golden", "misty and low", "solemn and tender"],
    },
    lively: {
      what: ["low brass cluster", "turbine deep in a hall", "reversed gong", "string section slide from the basses", "sub synth bending upwards", "rolling floor tom", "steel rail vibrating", "engine revving in a tunnel", "wind tunnel", "bowed cymbal over a drone", "radio static over a bass tone", "elevator cable humming", "stamping crowd far below", "granular bass texture", "tuned drum roll", "double bass tremolo", "metal plate bowed", "pressure building in a pipe"],
      how: ["tightening step by step", "bending upwards", "getting closer and wider", "spiralling up", "building in quickening pulses", "pulling the air out of the room", "rising from the floor"],
      tone: ["dark and urgent", "deep and electric", "heavy and modern", "low and tense", "wide and gritty", "warm but restless", "powerful and clean"],
    },
  },
};
const common = (a, b) => (b ? common(b, a % b) : a);
/** Walk a list with a stride that visits all of it, starting one further on each round. */
function pick(list, n, stride) {
  let step = stride % list.length || 1;
  while (common(step, list.length) > 1) step++;
  return list[(n * step + Math.floor(n / list.length)) % list.length];
}
/** The n-th idea of a kind; neighbouring numbers share no material, gesture or tone. */
export function idea(category, gentle, n) {
  const { what, how, tone } = IDEAS[category][gentle ? "soft" : "lively"];
  return `${pick(what, n, 5)}, ${pick(how, n, 2)}, ${pick(tone, n, 3)}`;
}
const TOO_CLOSE = 0.5;

const NAMES = {
  whoosh: { ar: "انتقال", en: "Transition" },
  riser: { ar: "تمهيد للمشهد", en: "Build into scene" },
};
const REASON = { ar: { cut: "تغيّر المشهد", gradual: "تحوّل تدريجي إلى مشهد جديد", chapter: "بداية فصل جديد" }, en: { cut: "The scene changes", gradual: "A gradual change to a new scene", chapter: "A new chapter begins" } };

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const number = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const seedOf = (s) => [...String(s || "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 97;

/**
 * Sounds for the listed transitions. The planner gives ideas and may leave a
 * small one silent; times, lengths and variety are decided here. Every idea is
 * different from the others and from `used`, the ones earlier runs recorded.
 */
export function transitionSounds(raw, ctx, scenes) {
  const { transitions: map, design, film } = ctx, language = NAMES.whoosh[ctx.language] ? ctx.language : "en";
  const given = new Map((Array.isArray(raw) ? raw : []).filter((x) => x && typeof x === "object").map((x) => [x.id, x])), taken = { whoosh: (ctx.used || []).slice(), riser: (ctx.used || []).slice() }, dropped = [], out = [];
  let next = seedOf(ctx.seed);
  const unique = (category, gentle, wanted) => {
    // The material is what the ear remembers: the same one again counts as a repeat.
    const material = (x) => x.split(",")[0], closest = (x) => taken[category].reduce((most, y) => Math.max(most, similarity(x, y), similarity(material(x), material(y)) * 0.8), 0);
    let choice = wanted, score = wanted ? closest(wanted) : Infinity;
    // Past a few dozen, no idea is wholly new: then the one least like the others.
    for (let tries = 0; score >= TOO_CLOSE && tries < 160; tries++) {
      const other = idea(category, gentle, next++), near = closest(other);
      if (near < score) [choice, score] = [other, near];
    }
    taken[category].push(choice);
    return choice;
  };
  map.forEach((t, i) => {
    const plan = given.get(t.id), scene = sceneAt(scenes, t.time + 0.02), old = sceneAt(scenes, t.time - 0.1);
    const pace = film ? paceWithin(film, Math.max(film.shots[0].start, t.time - 6), t.time + 6) : null;
    const soft = (s) => (s && WORLDS[s.world] ? WORLDS[s.world].gentle : settleWorld(null, { calmFilm: design.calm, pace }) === "calm" || pace === "calm"), gentle = design.calm || soft(scene) || soft(old);
    if (plan && plan.use === false && t.size !== "chapter") return void dropped.push({ label: t.id, why: text(plan.reason, 120) || "left silent" });
    const speaking = ctx.speech.some((s) => t.time >= s.start - 0.05 && t.time <= s.end + 0.05), side = i % 2 ? 1 : -1;
    const camera = /right/.test(t.camera) ? 1 : /left/.test(t.camera) ? -1 : side;
    const add = (category, own) => {
      const o = own && typeof own === "object" ? own : {}, { lead, tail, ring } = roomFor(t, category, gentle, number(o.seconds)), wide = gentle ? 0.4 : 0.8;
      const what = unique(category, gentle, text(o.prompt, 420)), pan = category === "riser" ? 0 : clamp(number(o.pan) ?? -camera * wide * 0.8, -wide, wide);
      out.push({
        eventId: t.event || null, transition: { id: t.id, how: t.how, size: t.size, from: t.from, to: t.to }, time: t.time, sync: "peak", category, gentle, world: (scene && scene.world) || null,
        label: text(o.label, 60) || `${NAMES[category][language]} ${i + 1}`,
        reason: text(plan && plan.reason, 200) || REASON[language][t.size === "chapter" ? "chapter" : GRADUAL(t.how) ? "gradual" : "cut"],
        idea: what, prompt: craftPrompt(what, category, gentle, true), reuseKey: `${t.id}-${category}`,
        // Extra length leaves the moment free to fall anywhere, and the material its natural end.
        passage: true, lead, tail, ring, left: t.left, duration: round(clamp(lead + tail + 1.4, 3, 11), 1),
        libraryId: null, libraryQuery: category === "riser" ? "cinematic riser" : "soft whoosh", gain: speaking ? -4 : 0,
        pan: round(pan, 2), panEnd: round(category === "riser" ? 0 : clamp(number(o.pan_end) ?? -pan, -wide, wide), 2),
        preset: "none", intensity: 100, fadeIn: 0.02, fadeOut: 0.3,
        importance: { chapter: 9, scene: 7, cut: 5 }[t.size], enabled: true,
      });
    };
    const style = ctx.style || "both";
    if (style !== "riser") add("whoosh", plan && plan.whoosh);
    // A build-up needs time to build, and is kept for changes that matter.
    const wants = style === "riser" || t.size === "chapter" || (plan && plan.riser && t.size === "scene");
    if (style !== "whoosh" && wants && t.before >= 2.5) add("riser", plan && plan.riser);
  });
  return { sfx: out.sort((a, b) => a.time - b.time || (a.category === "riser" ? -1 : 1)), dropped };
}
