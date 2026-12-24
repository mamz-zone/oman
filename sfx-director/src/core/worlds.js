/**
 * Every scene belongs to a sound world. The world decides what may be heard
 * there, how often, and whether a sound is allowed to surprise. One film can
 * move through several of them.
 *
 * gentle: nothing may start suddenly; perMinute: most effects per minute;
 * apart: seconds between two effects; maxEnergy: ceiling for the music.
 */
export const WORLDS = {
  calm: { gentle: true, perMinute: 4, apart: 7, maxEnergy: 5, categories: ["whoosh", "riser", "ambience", "foley"] },
  emotional: { gentle: true, perMinute: 4, apart: 7, maxEnergy: 7, categories: ["whoosh", "riser", "ambience", "foley"] },
  talk: { gentle: true, perMinute: 5, apart: 5, maxEnergy: 4, categories: ["whoosh", "ambience", "foley", "pop", "ui"] },
  tension: { gentle: false, perMinute: 12, apart: 1.2, maxEnergy: 8, categories: ["ambience", "riser", "sub", "impact", "stinger", "whoosh", "foley"] },
  action: { gentle: false, perMinute: 28, apart: 0, maxEnergy: 10, categories: ["impact", "whoosh", "foley", "sub", "riser", "stinger", "ambience", "glitch"] },
  motion: { gentle: false, perMinute: 32, apart: 0, maxEnergy: 8, categories: ["ui", "pop", "whoosh", "riser", "impact", "glitch", "sub", "stinger"] },
  upbeat: { gentle: false, perMinute: 18, apart: 0.4, maxEnergy: 9, categories: ["whoosh", "pop", "ui", "impact", "riser", "foley", "glitch", "stinger", "ambience"] },
};
export const WORLD_IDS = Object.keys(WORLDS);

/**
 * The world a scene is treated as. The planner judges what a scene means; the
 * measured cutting and movement decide whether it can be loud.
 */
export function settleWorld(claimed, { calmFilm, pace }) {
  const world = WORLDS[claimed] ? claimed : null;
  if (calmFilm) return world === "emotional" || world === "talk" ? world : "calm";
  if (pace === "calm" && world === "action") return "tension";
  if (pace === "calm" && world === "upbeat") return "calm";
  return world;
}

/** The scene playing at a moment, or null when the planner described none there. */
export const sceneAt = (scenes, time) => scenes.find((s) => time >= s.start - 1e-3 && time < s.end - 1e-3) || (scenes.length && time >= scenes[scenes.length - 1].start ? scenes[scenes.length - 1] : null);
