import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { ppro, sleep } from "../services/host.js";
import { FOLDER as BIN } from "../services/registry.js";
import { transaction } from "./timeline.js";

async function ourBin(project) {
  const root = await project.getRootItem();
  const find = async () => (await root.getItems()).find((i) => i.name === BIN && ppro().FolderItem.cast(i));
  let bin = await find();
  if (!bin) {
    transaction(project, "SFX Director: bin", (add) => add(root.createBinAction(BIN, false)));
    bin = await find();
  }
  return bin || null;
}

/** Import files into the plugin's bin and return a map from file name to project item. */
export async function importFiles(project, paths) {
  const bin = await ourBin(project), found = new Map();
  const ok = await project.importFiles(paths, true, bin || undefined, false);
  if (!ok) throw new AppError("IMPORT_FAILED");
  const wanted = new Set(paths.map(basename));
  for (let attempt = 0; attempt < 20 && found.size < wanted.size; attempt++) {
    if (attempt) await sleep(150);
    const folder = bin ? ppro().FolderItem.cast(bin) : await project.getRootItem();
    for (const item of await folder.getItems()) {
      const clip = ppro().ClipProjectItem.cast(item);
      if (!clip) continue;
      let name = item.name;
      if (!wanted.has(name)) name = basename(await clip.getMediaFilePath().catch(() => ""));
      if (wanted.has(name)) found.set(name, item);
    }
  }
  if (found.size < wanted.size) throw new AppError("IMPORT_FAILED", [...wanted].filter((n) => !found.has(n)).join(", "));
  return found;
}

/** Take test files out of the project again, and the bin too when nothing else is in it. */
export async function discard(project, pattern) {
  const root = await project.getRootItem(), bin = (await root.getItems()).find((i) => i.name === BIN && ppro().FolderItem.cast(i));
  if (!bin) return;
  const folder = ppro().FolderItem.cast(bin), items = await folder.getItems(), ours = items.filter((i) => pattern.test(i.name));
  if (!ours.length) return;
  transaction(project, "SFX Director: clean up", (add) => {
    for (const item of ours) add(folder.createRemoveItemAction(item));
    if (ours.length === items.length) add(root.createRemoveItemAction(bin));
  });
}
