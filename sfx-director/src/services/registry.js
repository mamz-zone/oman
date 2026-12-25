import { basename, cleanPath, dataDir, dirname, ensureDir, exists, join, readJson, writeText } from "./files.js";

export const FOLDER = "SFX Director";

/**
 * Sound files belong to the edit, so they are stored beside the project file.
 * The registry remembers how each clip was made, which keeps every later
 * change non-destructive: it always starts again from the original recording.
 */
export async function openLibrary(project) {
  const path = cleanPath(project.path);
  const base = path && /[\\/]/.test(path) && (await exists(path)) ? dirname(path) : join(await dataDir(), "Unsaved project");
  const root = await ensureDir(join(base, FOLDER));
  const file = join(root, "library.json"), registry = await readJson(file, { clips: {} });
  if (!registry.clips) registry.clips = {};
  return {
    root,
    cacheDir: join(root, "Originals"),
    async clipPath(name) {
      return join(await ensureDir(join(root, "Clips")), name);
    },
    find: (path) => registry.clips[basename(path)] || null,
    has: (name) => !!registry.clips[name],
    remember(path, entry) {
      registry.clips[basename(path)] = entry;
    },
    /** Files of the user's own collection that this project already uses. */
    usedFiles: () => new Set(Object.values(registry.clips).map((c) => c.from).filter(Boolean)),
    /** Ideas and sound portraits of the transitions made so far, newest last. */
    ideas: () => Object.values(registry.clips).map((c) => c.idea).filter(Boolean).slice(-120),
    portraits: () => new Map(Object.entries(registry.clips).filter(([, c]) => c.print).slice(-120).map(([name, c]) => [name, c.print])),
    save: () => writeText(file, JSON.stringify(registry, null, 1)),
  };
}

/** ASCII-only and unique, so it survives every file system and can be matched after import. */
export function clipName(kind, label) {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36).padStart(3, "0")}`;
  const slug = label.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28);
  return `${kind}_${id}${slug ? `_${slug}` : ""}.wav`;
}
