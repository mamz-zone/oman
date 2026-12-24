import { uxp } from "./host.js";
import { fromUtf8 } from "./bytes.js";
import { dataDir, join, readJson, writeText } from "./files.js";

export const DEFAULT_SETTINGS = {
  language: "ar",
  planner: "code", // "code": Claude Code run by the user; "api": Claude API key
  claudeModel: "claude-opus-5-6",
  claudeEffort: "medium",
  audioFormat: "mp3_44100_128",
  sfxModel: "eleven_text_to_sound_v3",
  musicModel: "music_v2_5",
  promptInfluence: 0.4,
  level: "medium",
  style: "auto",
  density: "accurate",
  scope: "all", // "all" or "inout"
  autoMode: false,
  addMarkers: false,
  duckDb: -9,
  musicSource: "elevenlabs", // or "files"
  musicShape: "score", // "score": one evolving piece, "tracks": a separate piece per section
  sfxCreditsPerSecond: null, // learned from the account balance after each run
  musicCreditsPerSecond: null,
};

let file = null;
export async function loadSettings() {
  file = join(await dataDir(), "settings.json");
  return { ...DEFAULT_SETTINGS, ...(await readJson(file, {})) };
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
