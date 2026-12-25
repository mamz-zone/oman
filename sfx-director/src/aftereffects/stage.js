import { FOLDER } from "../services/registry.js";
import { ourFolder } from "./library.js";
import { transaction } from "./timeline.js";

/** The small temporary composition that shows the user's one while frames are read. */
const LABEL = "SFX Director: read frames";
export async function mayRead() {}

export async function buildStage({ project, sequence, fps, duration, width: full, height: tall }, name, width, height, factor) {
  return transaction(project, LABEL, () => {
    const comp = project.native.items.addComp(name, width, height, sequence.pixelAspect || 1, duration, fps), layer = comp.layers.add(sequence);
    comp.parentFolder = ourFolder(project);
    layer.startTime = 0;
    if (width !== full) layer.property("ADBE Transform Group").property("ADBE Scale").setValue([(width / full) * 100, (height / tall) * 100]);
    comp.resolutionFactor = [factor, factor];
    return comp;
  });
}
export const dropStage = async ({ project }, comp) => transaction(project, LABEL, () => comp.remove());

/** Begins to save; the answer, if there is one, makes After Effects finish at once. */
export async function saveStage(comp, time, path) {
  const call = comp.saveFrameToPng(time, path);
  return call && typeof call.wait === "function" ? () => call.wait() : null;
}

export async function closeStages({ project }, name) {
  const { native } = project, old = [];
  for (let i = 1; i <= native.numItems; i++) if (native.item(i).name === name) old.push(native.item(i));
  if (old.length) transaction(project, LABEL, () => {
    const folder = old[0].parentFolder;
    old.forEach((c) => c.remove());
    // The folder was made for this composition when nothing else is in it.
    if (folder && folder.name === FOLDER && folder.numItems === 0) folder.remove();
  });
}
