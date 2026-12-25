import { goalFor, typeSettings } from "../core/types.js";
import { sleep, uxp } from "./host.js";
import { fromUtf8 } from "./bytes.js";
import { dataDir, join, readJson, writeText } from "./files.js";

export const DEFAULT_SETTINGS = {
  language: "ar",
  planner: "code", // "code": Claude Code run by the user; "api": Claude API key
  claudeModel: "claude-opus-5-6",
  claudeEffort: "high",
  audioFormat: "auto", // the best quality the ElevenLabs plan includes
  sfxModel: "eleven_text_to_sound_v3",
  musicModel: "music_v2_5",
  promptInfluence: 0.5,
  secondLook: true, // Claude API: let the planner review and correct its own plan
  level: "pro",
  type: "auto", // kind of video, or the id of a saved one
  source: "eleven", // where sounds come from: "eleven" (ElevenLabs) or "folder" (only the user's own)
  goal: "both", // what a run makes: "both", "music", "transitions" or "custom" (the kinds below)
  coverage: "scenes", // transitions that get a sound: "chapters", "scenes" or every "cut"
  transitionStyle: "both", // "both", "whoosh" or "riser"
  engineer: "balanced", // automatic treatment of every sound: "off", "light", "balanced" or "strong"
  timelineFades: true, // fades as volume keyframes on the timeline instead of inside the file
  passageDepth: "deep", // body and echo of transitions: "none" (own sounds as they are), "light", "deep" or "deeper"
  syncMusic: true, // move notes onto the scene changes
  replaceEarlier: true, // a new run replaces the same kind of sounds placed before
  kinds: null, // sounds the user wants; null follows the level
  perMinute: null, // most sounds a minute; null follows the level
  musicPace: "medium", // how often the score may change
  musicLevel: 0, // dB on top of the automatic music loudness
  customTypes: [], // saved by the user
  savedKeys: {}, // which keys were stored, so a missing one is noticed
  density: "accurate",
  scope: "all", // "all" or "inout"
  autoMode: false,
  addMarkers: false,
  duckDb: -9,
  power: "strong", // "natural", "strong" or "huge"
  bestOfTwo: true, // Pro: record two takes of key moments and keep the better one
  useLibrary: true, // look for existing sounds before generating
  libraryFolder: "", // the user's own sound folder
  downloadsFolder: "", // where the browser saves files; empty means the usual one
  musicSource: "elevenlabs", // or "files"
  musicShape: "score", // "score": one evolving piece, "tracks": a separate piece per section
  ending: {}, // choices of the music ending tab: kind, where, snap, amount, sound and lengths
  sfxCreditsPerSecond: null, // learned from the account balance after each run
  musicCreditsPerSecond: null,
};

let file = null;
export async function loadSettings() {
  file = join(await dataDir(), "settings.json");
  const saved = await readJson(file, {});
  if ((saved.version || 1) < 2) {
    // 1.0 stored its defaults as if the user had chosen them; these ones changed in 1.1.
    for (const key of ["audioFormat", "claudeEffort", "promptInfluence"]) delete saved[key];
  }
  if ((saved.version || 1) < 3) {
    const old = { ads: "ads", social: "social", cinematic: "trailer", documentary: "documentary" }[saved.style];
    if (old) Object.assign(saved, typeSettings(old));
    delete saved.style;
  }
  if ((saved.version || 1) < 4 && (!saved.type || saved.type === "auto")) {
    // Each scene's own world now sets how much is heard, so "auto" starts from the full range.
    Object.assign(saved, typeSettings("auto"));
  }
  if ((saved.version || 1) < 5) saved.goal = saved.kinds ? goalFor(saved.kinds) : "both";
  return { ...DEFAULT_SETTINGS, ...saved, version: 5 };
}
export async function saveSettings(settings) {
  if (file) await writeText(file, JSON.stringify({ ...settings, version: 5 }, null, 2));
}

/** API keys live in UXP's encrypted storage, never in settings.json. */
export const secrets = {
  async get(name) {
    try {
      const value = await uxp().storage.secureStorage.getItem(name);
      return value ? fromUtf8(value) : "";
    } catch {
      return "";
    }
  },
  /** Read a key that is known to have been saved: storage can need a moment after Premiere starts. */
  async recall(name, wasSaved) {
    let value = await secrets.get(name);
    for (let i = 0; !value && wasSaved && i < 5; i++) {
      await sleep(400);
      value = await secrets.get(name);
    }
    return value;
  },
  async set(name, value) {
    const store = uxp().storage.secureStorage;
    if (value) await store.setItem(name, value);
    else {
      try {
        await store.removeItem(name);
      } catch {
        // Nothing was stored under this name.
      }
    }
  },
};
