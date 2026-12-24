import { CATEGORIES, LEVELS } from "./levels.js";

/** What the user picks from: families of sound, each covering planner categories. */
export const KINDS = {
  transitions: ["whoosh"],
  risers: ["riser"],
  hits: ["impact", "sub", "stinger"],
  icons: ["ui", "pop"],
  foley: ["foley"],
  ambience: ["ambience"],
  glitch: ["glitch"],
};
export const SOUND_KINDS = Object.keys(KINDS);

/** Shortest music section in seconds: how often the score may change. */
export const PACE = { slow: 30, medium: 16, fast: 8 };

/** Instruments and idioms kept out of a score that must not sound regional. */
const NOT_ARABIC = ["arabic music", "middle eastern scale", "khaleeji", "oud", "qanun", "ney", "darbuka", "arabic percussion", "tribal drums", "world music"];
const NOT_LOUD = ["aggressive", "epic trailer drums", "braams", "distorted", "edm", "dubstep", "horror"];

/**
 * Kinds of video. Choosing one sets every control below it; the user can then
 * adjust any of them. `calm` types follow the restrained brief and rules.
 */
export const TYPES = {
  auto: {},
  omaniWedding: {
    calm: true, maxEnergy: 7, avoid: [...NOT_ARABIC, ...NOT_LOUD],
    set: { level: "pro", kinds: ["transitions", "risers", "music"], perMinute: 5, power: "soft", musicPace: "medium", musicShape: "score", musicLevel: 5, bestOfTwo: false },
  },
  calmCinematic: {
    calm: true, maxEnergy: 5, avoid: NOT_LOUD,
    set: { level: "pro", kinds: ["transitions", "music"], perMinute: 4, power: "soft", musicPace: "slow", musicShape: "score", musicLevel: 5, bestOfTwo: false },
  },
  ads: { set: { level: "pro", kinds: ["transitions", "risers", "hits", "icons", "music"], perMinute: 24, power: "strong", musicPace: "medium", musicShape: "score", musicLevel: 0 } },
  social: { set: { level: "pro", kinds: ["transitions", "risers", "hits", "icons", "glitch", "music"], perMinute: 30, power: "strong", musicPace: "fast", musicShape: "score", musicLevel: 0 } },
  trailer: { set: { level: "pro", kinds: ["transitions", "risers", "hits", "ambience", "foley", "music"], perMinute: 24, power: "huge", musicPace: "medium", musicShape: "score", musicLevel: 2 } },
  documentary: { calm: true, maxEnergy: 5, avoid: NOT_LOUD, set: { level: "pro", kinds: ["transitions", "ambience", "music"], perMinute: 6, power: "soft", musicPace: "slow", musicShape: "score", musicLevel: -2, bestOfTwo: false } },
};
export const TYPE_IDS = Object.keys(TYPES);

const ALL = [...SOUND_KINDS, "music"];
/** Settings a level brings with it when no kind of video is chosen. */
export const levelSettings = (level) => ({ level, type: "auto", kinds: LEVELS[level].music === "none" ? SOUND_KINDS : ALL, perMinute: LEVELS[level].perMinute, power: level === "pro" ? "strong" : "natural", musicPace: "medium", musicLevel: 0 });

/** Settings for a built-in type, or for one the user saved. */
export function typeSettings(id, custom = []) {
  const own = custom.find((c) => c.id === id);
  if (own) return { ...own.set, type: id };
  return id === "auto" ? levelSettings("medium") : { ...TYPES[id].set, type: id };
}

/** Controls a saved type remembers. */
export const TYPE_FIELDS = ["level", "kinds", "perMinute", "power", "musicPace", "musicShape", "musicLevel", "bestOfTwo"];

/** Every rule a run must follow, worked out once from the settings. */
export function resolveDesign(settings) {
  const level = LEVELS[settings.level] || LEVELS.medium, own = (settings.customTypes || []).find((c) => c.id === settings.type);
  const type = own ? own.base : settings.type || "auto", rules = TYPES[type] || TYPES.auto;
  const kinds = settings.kinds || (level.music === "none" ? SOUND_KINDS : ALL), perMinute = Math.max(0, settings.perMinute ?? level.perMinute);
  const categories = CATEGORIES.filter((c) => SOUND_KINDS.some((k) => kinds.includes(k) && KINDS[k].includes(c)));
  return {
    ...level,
    type,
    calm: !!rules.calm,
    categories: perMinute > 0 ? categories : [],
    perMinute: categories.length ? perMinute : 0,
    maxLayers: rules.calm ? Math.min(2, level.maxLayers) : level.maxLayers,
    // Extra layers are only added where the user allows both of them.
    heroLayers: !!level.heroLayers && !rules.calm && ["sub", "riser", "impact"].every((c) => categories.includes(c)),
    spacing: perMinute > 0 ? Math.min(6, 24 / perMinute) : 0,
    music: !kinds.includes("music") ? "none" : level.music === "none" ? "single" : level.music,
    minSection: PACE[settings.musicPace] || PACE.medium,
    maxEnergy: rules.maxEnergy || 10,
    musicAvoid: rules.avoid || [],
    musicLevel: settings.musicLevel || 0,
    brief: own && own.notes ? own.notes : "",
  };
}
