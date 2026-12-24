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
  return kept.map((t, i) => ({ ...t, id: `T${i + 1}`, before: round(t.time - (i ? kept[i - 1].time : start), 3), after: round((i + 1 < kept.length ? kept[i + 1].time : end) - t.time, 3) }));
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Seconds before and after the moment that a sound may fill, so it never runs into the next one. */
export function roomFor(t, category, gentle, wanted) {
  const change = t.to - t.from;
  if (category === "riser") {
    const lead = clamp(wanted || (gentle ? 5 : 2.8), 1.2, Math.max(1.2, Math.min(gentle ? 8 : 5, t.before * 0.8)));
    return { lead: round(lead, 2), tail: round(gentle ? Math.min(1.1, Math.max(0.3, t.after * 0.4)) : 0.12, 2) };
  }
  const whole = clamp(wanted || (gentle ? 2.6 : 1.2), gentle ? 1.6 : 0.6, gentle ? 5 : 2.6);
  // It is heard for as long as the change is seen.
  const lead = Math.max(whole * (gentle ? 0.5 : 0.45), change / 2 + (gentle ? 0.4 : 0.15)), tail = Math.max(whole * (gentle ? 0.5 : 0.55), change / 2 + (gentle ? 0.5 : 0.25));
  return { lead: round(Math.min(lead, Math.max(0.3, t.before * 0.55)), 2), tail: round(Math.min(tail, Math.max(0.3, t.after * 0.6)), 2) };
}

/* ---------- ideas ---------- */

const IDEAS = {
  whoosh: {
    soft: {
      what: ["silk curtain", "warm desert air", "fine sand", "heavy wool cloak", "old book pages", "sea foam", "soft bird wings", "pine branches", "incense smoke in a draught", "linen sheet", "breath through a wooden flute", "tall dry grass", "velvet drape", "light rain on wide leaves", "a wide cymbal stroked with felt", "glass bowl rim", "snow sliding off a branch", "candle flame bending", "olive leaves in a breeze", "feather pillow pressed", "slow river over stones", "curtain of glass beads", "steam from a kettle", "old cotton sail", "dust in a sunbeam", "hand over suede", "palm frond swaying", "fog over a harbour", "thin rice paper", "wooden door drifting open", "folded wool blanket", "ribbon of satin"],
      how: ["lifted slowly and let fall", "drawn past from one side to the other", "opening outwards from the centre", "passing far overhead", "turning once on itself", "gathering and letting go", "sliding away into the distance", "rolling in and sinking back", "brushing close and moving off"],
      tone: ["warm and rounded", "pale and airy", "golden with a faint shimmer", "hushed and low", "soft and misty", "clear like early morning", "velvety and dark"],
    },
    lively: {
      what: ["bamboo cane", "sheet of steel foil", "leather strap", "nylon sail", "racing cyclist", "paper fan", "rope swung on a stage", "jet of compressed air", "sliding glass door", "thin aluminium panel", "canvas flag", "swallow diving past", "tape reel spinning up", "camera shutter curtain", "skateboard on smooth concrete", "fencing foil", "zip of a heavy jacket", "train passing a wall", "steel cable released", "plastic sheet snapped tight", "bow and arrow", "bicycle freewheel", "basketball net", "ice skate turning", "drumstick through air", "hydraulic piston", "deck of cards fanned", "match striking"],
      how: ["cutting once through the air", "snapping open and shut", "sweeping hard from left to right", "spinning past the listener", "diving down and away", "bursting forward and stopping", "folding over itself", "rushing up close and gone"],
      tone: ["bright and tight", "dark with a breathy edge", "crisp and dry", "full bodied", "glassy", "gritty", "silky but quick"],
    },
  },
  riser: {
    soft: {
      what: ["bowed glasses", "airy cello harmonics", "reversed felt piano chord", "distant choir-like pad of air", "sea wind in a stone arch", "soft analog synth breath", "bowed vibraphone", "harmonium bellows opening", "strings played on the bridge very quietly", "singing bowl rubbed with leather", "slow accordion air", "muted trumpets far away", "water glasses stroked together", "soft electric piano reversed", "low flutes in unison", "harp strings brushed upward", "felt mallets on a marimba bed", "wooden organ pipe"],
      how: ["growing together from nothing", "widening like a slow sunrise", "climbing by a hair's breadth", "blooming in one long breath", "rising as if a door of light opens", "swelling like a tide", "unfolding layer after layer"],
      tone: ["warm and hopeful", "tender and glowing", "calm and wide", "bittersweet and clear", "deep and golden", "misty and soft", "bright like snow light"],
    },
    lively: {
      what: ["reversed cymbal", "turbine starting", "granular vocal-like texture", "string section slide", "pitched white noise", "rolling snare on brushes", "metal rail vibrating", "synth pulse", "wind tunnel", "tuned percussion roll", "electric guitar feedback", "bowed cymbal", "motor revving in a tunnel", "arpeggiated synth", "radio dial sweeping", "stamping feet far away", "spinning coin slowing backwards", "elevator cable humming"],
      how: ["accelerating towards the listener", "tightening step by step", "bending upwards", "getting brighter and closer", "spiralling up", "building in quickening pulses", "pulling the air out of the room"],
      tone: ["electric and bright", "dark and urgent", "clean and modern", "wide and airy", "gritty", "glassy and tense", "warm but restless"],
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
      const o = own && typeof own === "object" ? own : {}, { lead, tail } = roomFor(t, category, gentle, number(o.seconds)), wide = gentle ? 0.4 : 0.8;
      const what = unique(category, gentle, text(o.prompt, 420)), pan = category === "riser" ? 0 : clamp(number(o.pan) ?? -camera * wide * 0.8, -wide, wide);
      out.push({
        eventId: t.event || null, transition: { id: t.id, how: t.how, size: t.size, from: t.from, to: t.to }, time: t.time, sync: "peak", category, gentle, world: (scene && scene.world) || null,
        label: text(o.label, 60) || `${NAMES[category][language]} ${i + 1}`,
        reason: text(plan && plan.reason, 200) || REASON[language][t.size === "chapter" ? "chapter" : GRADUAL(t.how) ? "gradual" : "cut"],
        idea: what, prompt: craftPrompt(what, category, gentle), reuseKey: `${t.id}-${category}`,
        // A little extra length leaves the loudest moment free to fall anywhere.
        lead, tail, duration: round(clamp(lead + tail + (category === "riser" ? 0.3 : 0.6), 1, 12), 1),
        libraryId: null, libraryQuery: category === "riser" ? "cinematic riser" : "soft whoosh", gain: speaking ? -4 : 0,
        pan: round(pan, 2), panEnd: round(category === "riser" ? 0 : clamp(number(o.pan_end) ?? -pan, -wide, wide), 2),
        preset: "none", intensity: 0, fadeIn: round(Math.min(lead * 0.5, gentle ? 1 : 0.2), 3), fadeOut: round(tail * 0.85, 3),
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
