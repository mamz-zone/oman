import { describeFile } from "../core/bank.js";
import { hash } from "./bytes.js";
import { AppError } from "./errors.js";
import { cleanPath, dataDir, ensureDir, exists, homeDir, join, readBytes, readJson, writeBytes, writeText } from "./files.js";
import { fs, sleep, uxp } from "./host.js";
import { log } from "./log.js";

/**
 * Sounds the user already has, searched before anything is generated: every
 * recording this plugin ever made on this computer, sounds picked up from the
 * ElevenLabs library, and a folder of the user's own.
 *
 * ElevenLabs offers no API for searching its public library or fetching past
 * effects, so that library is reached through its own web page: the plugin opens
 * the right page and collects the file the user downloads.
 */
const AUDIO = /\.(wav|mp3|aif|aiff)$/i;
let bank = null;

async function load() {
  const dir = join(await dataDir(), "Bank");
  await ensureDir(dir); // every time: the user may have emptied the folder
  if (bank && bank.dir === dir) return bank;
  const saved = await readJson(join(dir, "bank.json"), { sounds: [] });
  bank = { dir, sounds: Array.isArray(saved.sounds) ? saved.sounds : [] };
  return bank;
}
const save = () => writeText(join(bank.dir, "bank.json"), JSON.stringify({ sounds: bank.sounds }, null, 1));

/** Keep a recording for every later project. */
export async function remember(bytes, { description, seconds, category, source }) {
  const { dir, sounds } = await load();
  const id = `B${hash(`${description}|${bytes.length}`).slice(0, 10)}`;
  if (sounds.some((s) => s.id === id)) return id;
  const path = join(dir, `${id}.audio`);
  await writeBytes(path, bytes);
  sounds.push({ id, path, description, seconds, category, source });
  await save();
  return id;
}

async function scanFolder(root) {
  const out = [];
  const walk = async (dir, depth, label) => {
    let names = [];
    try {
      names = await fs().readdir(dir);
    } catch (error) {
      log("library", `Cannot read ${dir}`, error.message);
      return;
    }
    for (const name of names) {
      if (out.length >= 20000 || name.startsWith(".")) continue;
      const path = join(dir, name);
      if (AUDIO.test(name)) out.push({ id: `F${hash(path).slice(0, 10)}`, path, description: describeFile(name, label), source: "folder" });
      else if (depth < 4 && !/\.[A-Za-z0-9]{2,5}$/.test(name)) {
        const stat = await fs().lstat(path).catch(() => null);
        if (stat && stat.isDirectory()) await walk(path, depth + 1, name);
      }
    }
  };
  if (root) await walk(root, 0, "");
  return out;
}

/** Every sound available now, newest recordings first. */
export async function listSounds(folder) {
  const { sounds } = await load(), kept = [];
  for (const s of sounds) if (await exists(s.path)) kept.push(s);
  return [...kept.reverse(), ...(await scanFolder(folder))];
}

export async function chooseFolder() {
  const folder = await uxp().storage.localFileSystem.getFolder();
  return folder ? cleanPath(folder.nativePath) : null;
}
export async function chooseFile() {
  const file = await uxp().storage.localFileSystem.getFileForOpening({ types: ["mp3", "wav", "aif", "aiff"] });
  return file ? cleanPath(file.nativePath) : null;
}

export const downloadsFolder = (settings) => settings.downloadsFolder || join(homeDir(), "Downloads");

/** The ElevenLabs library page for a search such as "cinematic whoosh". */
export function libraryPage(query) {
  const slug = String(query || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `https://elevenlabs.io/sound-effects${slug ? `/${slug}` : ""}`;
}

/**
 * Open the library page and wait for the next audio file to arrive in the
 * downloads folder. Resolves with its path, or null when cancelled or timed out.
 */
export async function pickFromElevenLabs(query, folder, isCancelled, { timeoutMs = 300000 } = {}) {
  let before;
  try {
    before = new Set(await fs().readdir(folder));
  } catch (error) {
    throw new AppError("DOWNLOADS_FOLDER", folder);
  }
  await uxp().shell.openExternal(libraryPage(query), "SFX Director");
  const deadline = Date.now() + timeoutMs;
  let candidate = null, size = -1;
  while (Date.now() < deadline && !isCancelled()) {
    await sleep(900);
    const fresh = (await fs().readdir(folder)).filter((n) => AUDIO.test(n) && !before.has(n));
    if (!fresh.length) continue;
    const path = join(folder, fresh[fresh.length - 1]), now = (await readBytes(path).catch(() => [])).length;
    // The same size twice means the browser has finished writing.
    if (path === candidate && now === size && now > 200) return path;
    candidate = path;
    size = now;
  }
  return null;
}
