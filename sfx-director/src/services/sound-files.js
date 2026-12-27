import { join, readBytes } from "./files.js";
import { fs, sleep } from "./host.js";
import { log } from "./log.js";

/** Every sound file in a folder and in all folders inside it. */
const AUDIO = /\.(wav|mp3|aif|aiff)$/i, OTHER = /\.(m4a|aac|ogg|opus|flac|wma)$/i, MOST = 60000, DEEPEST = 24;

/** Copies made on a Mac bring small companions along that carry the names of the sounds but hold none. */
async function isCompanion(path, name, size) {
  if (!name.startsWith("_") || size > 8192) return false;
  const b = await readBytes(path).catch(() => []);
  return b[0] === 0 && b[1] === 5 && b[2] === 0x16 && (b[3] === 7 || b[3] === 0);
}

export async function findSounds(root, { onProgress = () => {} } = {}) {
  const files = [], state = { other: 0, unread: 0 };
  const visit = async (dir, folders) => {
    let names;
    try {
      names = await fs().readdir(dir);
    } catch (error) {
      state.unread++;
      log("sounds", `Cannot read ${dir}`, error.message);
      return;
    }
    for (const name of names) {
      if (files.length >= MOST || name.startsWith(".") || name.startsWith("__MACOSX")) continue;
      const path = join(dir, name), known = AUDIO.test(name);
      if (!known && OTHER.test(name)) { state.other++; continue; }
      const stat = await fs().lstat(path).catch((error) => { state.unread++; log("sounds", `Cannot read ${path}`, error.message); return null; });
      if (!stat) continue;
      if (stat.isDirectory()) {
        if (folders.length < DEEPEST) await visit(path, [...folders, name]);
      } else if (known) {
        const size = Number(stat.size) || 0;
        if (size && (await isCompanion(path, name, size))) continue;
        files.push({ path, key: [...folders, name].join("/"), name, folders: folders.join(" "), top: folders[0] || "", dir: folders.join("/"), size });
        if (files.length % 250 === 0) { onProgress(files.length); await sleep(0); }
      }
    }
  };
  if (root) await visit(root, []);
  return { files, ...state };
}

/** The files in turns, one from every folder, so no folder has to wait for another to be finished. */
export function spread(files) {
  const folders = new Map(), out = [];
  for (const f of files) folders.has(f.dir) ? folders.get(f.dir).push(f) : folders.set(f.dir, [f]);
  for (let i = 0, lists = [...folders.values()]; lists.length; i++) {
    lists = lists.filter((l) => l.length > i);
    for (const l of lists) out.push(l[i]);
  }
  return out;
}
