import { uxp } from "./host.js";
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
  level: "medium",
  style: "auto",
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
  return { ...DEFAULT_SETTINGS, ...saved, version: 2 };
}
export async function saveSettings(settings) {
  if (file) await writeText(file, JSON.stringify(settings, null, 2));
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
