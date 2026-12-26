import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { ae } from "../services/host.js";
import { FOLDER } from "../services/registry.js";
import { transaction } from "./timeline.js";

/** The plugin's folder in the project panel, made when first needed. */
export function ourFolder(project) {
  const { items } = project.native;
  for (let i = 1; i <= project.native.numItems; i++) {
    const item = project.native.item(i);
    if (item.name === FOLDER && typeof item.numItems === "number") return item;
  }
  return items.addFolder(FOLDER);
}

/** Import files into the plugin's folder and return a map from file name to project item. Call inside an undo step. */
export function importFiles(project, paths) {
  const { ImportOptions } = ae(), folder = ourFolder(project), found = new Map();
  for (const path of paths) {
    let item = null;
    try {
      item = project.native.importFile(new ImportOptions(path));
    } catch (error) {
      throw new AppError("IMPORT_FAILED", `${basename(path)}: ${error.message}`);
    }
    if (!item) throw new AppError("IMPORT_FAILED", basename(path));
    item.parentFolder = folder;
    found.set(basename(path), item);
  }
  return found;
}

/** Take a layer away, and its file from the project too when the plugin brought it and nothing else uses it. */
export function drop(layer) {
  const { source } = layer;
  layer.locked = false;
  layer.remove();
  try {
    if (source.parentFolder && source.parentFolder.name === FOLDER && source.usedIn && !source.usedIn.length) source.remove();
  } catch {
    // A file left in the project does no harm.
  }
}

/** Take test files out of the project again, and the folder too when nothing else is in it. */
export async function discard(project, pattern) {
  const { native } = project, all = [];
  for (let i = 1; i <= native.numItems; i++) all.push(native.item(i));
  const folder = all.find((i) => i.name === FOLDER && typeof i.numItems === "number"), inside = folder ? all.filter((i) => i.parentFolder && i.parentFolder.id === folder.id) : [], ours = all.filter((i) => pattern.test(i.name));
  if (!ours.length) return;
  transaction(project, "SFX Director: clean up", () => {
    for (const item of ours) item.remove();
    if (folder && inside.length && inside.every((i) => ours.includes(i))) folder.remove();
  });
}
