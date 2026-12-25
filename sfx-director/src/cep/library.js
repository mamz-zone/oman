import { basename } from "../services/files.js";
import { FOLDER } from "../services/registry.js";
import { call } from "./bridge.js";

/** Import files into the plugin's folder and return a map from file name to the item's id. */
export async function importFiles(project, paths) {
  const ids = await call("importFiles", { folder: FOLDER, paths });
  return new Map(paths.map((path, i) => [basename(path), ids[i]]));
}
/** Take test files out of the project again. */
export const discard = (project, prefix) => call("discard", { prefix, folder: FOLDER });
