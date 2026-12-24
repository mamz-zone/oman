/** Matching between what a scene needs and sounds the user already has. */

const SYNONYMS = {
  swoosh: "whoosh", woosh: "whoosh", swish: "whoosh", swipe: "whoosh", hit: "impact", boom: "impact", slam: "impact", punch: "impact", braam: "impact", thud: "impact",
  build: "riser", buildup: "riser", uplifter: "riser", swell: "riser", rise: "riser", tick: "click", tap: "click", button: "click", blip: "pop", bubble: "pop", ding: "bell", chime: "bell",
  ambient: "ambience", ambiance: "ambience", atmosphere: "ambience", atmo: "ambience", roomtone: "ambience", bass: "sub", lowend: "sub", digital: "glitch", stutter: "glitch",
};
const STOP = new Set("a an the of and or with no in on to into for from by at is very sound sounds effect effects sfx fx elevenlabs wav mp3 aif aiff final version free download audio clean".split(" "));

export function words(text) {
  return [...new Set(String(text).toLowerCase().replace(/([a-z])(\d)|(\d)([a-z])/g, "$1$3 $2$4").split(/[^a-z\u0600-\u06ff]+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => SYNONYMS[w] || SYNONYMS[w.replace(/s$/, "")] || w.replace(/([^s])s$/, "$1")))];
}

/** 0-1: how completely a stored sound's description covers the request, and the reverse. */
export function similarity(a, b) {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return 0;
  const shared = x.filter((w) => y.includes(w)).length;
  return (2 * shared) / (x.length + y.length);
}

/** Sounds offered to the planner: all of a small library, a varied selection of a large one. */
export function shortlist(sounds, limit = 180) {
  if (sounds.length <= limit) return sounds;
  const groups = ["whoosh", "impact", "riser", "click", "pop", "glitch", "ambience", "sub", "bell", "foley"], picked = new Set(), share = Math.floor(limit / (groups.length + 2));
  for (const g of groups) {
    let n = 0;
    for (const s of sounds) if (n < share && !picked.has(s) && words(s.description).includes(g)) { picked.add(s); n++; }
  }
  const step = sounds.length / limit;
  for (let i = 0; picked.size < limit && i < limit; i++) picked.add(sounds[Math.floor(i * step)]);
  return [...picked].slice(0, limit);
}

/** Readable description from a file name such as "ElevenLabs_2026-01-02_Deep_cinematic_boom.mp3". */
export function describeFile(name, folder = "") {
  const base = name.replace(/\.[^.]+$/, "").replace(/elevenlabs/gi, " ").replace(/\d{4}-\d\d-\d\d(T[\d_:.-]+)?/g, " ").replace(/[_\-+.]+/g, " ").replace(/\b[0-9a-f]{8,}\b/gi, " ").replace(/\s+/g, " ").trim();
  return `${folder ? `${folder}: ` : ""}${base || name}`.slice(0, 120);
}
