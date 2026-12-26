import { fs, os, uxp } from "./host.js";

export const isWindows = () => /^win/i.test(os().platform());

/** Premiere on Windows can return extended-length paths, which other APIs reject. */
export const cleanPath = (path) => String(path || "").replace(/^\\\\\?\\/, "");

export function join(base, ...parts) {
  const sep = base.includes("\\") ? "\\" : "/";
  return [base.replace(/[\\/]+$/, ""), ...parts].join(sep);
}
export const dirname = (path) => cleanPath(path).replace(/[\\/][^\\/]*$/, "");
export const basename = (path) => cleanPath(path).replace(/^.*[\\/]/, "");

export async function exists(path) {
  try {
    await fs().lstat(path);
    return true;
  } catch {
    return false;
  }
}

/** mkdir -p, tolerant of folders that already exist. */
export async function ensureDir(path) {
  if (await exists(path)) return path;
  const parent = dirname(path);
  if (parent && parent !== path && !/^[A-Za-z]:$/.test(parent)) await ensureDir(parent);
  try {
    await fs().mkdir(path);
  } catch (error) {
    if (!(await exists(path))) throw error;
  }
  return path;
}

export async function readBytes(path) {
  const data = await fs().readFile(path);
  return new Uint8Array(data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data);
}
export const readText = (path) => fs().readFile(path, { encoding: "utf-8" });
export const writeText = (path, text) => fs().writeFile(path, text, { encoding: "utf-8" });
export const writeBytes = (path, data) => fs().writeFile(path, data instanceof Uint8Array ? data : new Uint8Array(data));
export async function remove(path) {
  try {
    await fs().unlink(path);
  } catch {
    // Already gone, or in use by Premiere; either way there is nothing more to do.
  }
}

/** Remove only the files this plugin generates, never whatever else is in the folder. */
export async function clearGenerated(dir, pattern) {
  if (!(await exists(dir))) return;
  for (const name of await fs().readdir(dir)) if (pattern.test(name)) await remove(join(dir, name));
}

const saving = new Map();
/**
 * Records that must not get lost. The copy is written first and the savings of
 * one file wait for each other, so a crash at any moment leaves one whole file.
 */
export function writeRecord(path, value) {
  const text = JSON.stringify(value, null, 1), turn = (saving.get(path) || Promise.resolve()).catch(() => {}).then(async () => {
    await writeText(`${path}.bak`, text);
    await writeText(path, text);
  });
  saving.set(path, turn);
  return turn;
}
export const readRecord = async (path, fallback) => (await readJson(path, null)) || (await readJson(`${path}.bak`, null)) || fallback;

export async function readJson(path, fallback) {
  try {
    return JSON.parse(await readText(path));
  } catch {
    return fallback;
  }
}

export async function dataDir() {
  const folder = await uxp().storage.localFileSystem.getDataFolder();
  return cleanPath(folder.nativePath);
}
export async function tempDir() {
  const folder = await uxp().storage.localFileSystem.getTemporaryFolder();
  return cleanPath(folder.nativePath);
}
export const homeDir = () => cleanPath(os().homedir());
