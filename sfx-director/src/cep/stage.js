import { AppError } from "../services/errors.js";
import { FOLDER } from "../services/registry.js";
import { call } from "./bridge.js";

/** Before a scan: without this permission After Effects would refuse, or stay silent, for every frame. */
export async function mayRead() {
  if (!(await call("mayWrite"))) throw new AppError("SCRIPT_ACCESS");
}
export const buildStage = (timeline, name, width, height, factor) => call("stage", { comp: timeline.sequence.id, folder: FOLDER, name, width, height, factor });
export const dropStage = (timeline, comp) => call("dropStage", { comp });
export const saveStage = (comp, time, path) => call("saveFrame", { comp, time, path }).then(() => null);
export const closeStages = (timeline, name) => call("closeStages", { name, folder: FOLDER });
