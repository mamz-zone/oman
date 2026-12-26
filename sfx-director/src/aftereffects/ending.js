import { basename } from "../services/files.js";
import { log } from "../services/log.js";
import { importFiles } from "./library.js";
import { frameClock, transaction } from "./timeline.js";

/** A layer can always be made longer again, and moves on its own. */
export const LENGTHENS = true;
export const playhead = async (comp) => Number(comp.time);
/** Layers overlap freely, so only the end of the composition is a limit. */
export const roomAfter = async (comp, clip, time) => Number(comp.duration) - time;

const levelsOf = (layer) => layer.property("ADBE Audio Group").property("ADBE Audio Levels");

/** End the music at a frame and put an ending right behind it, at the volume the music had there. */
export async function joinEnding(project, comp, { clip, path, frame, old }) {
  const time = (await frameClock(comp)).at(frame), layer = clip.item, before = old && old.item;
  return transaction(project, "SFX Director: music ending", () => {
    const item = importFiles(project, [path]).get(basename(path));
    let kept = true, value = null, extras = 0;
    try {
      value = levelsOf(layer).valueAtTime(time, false);
      extras = layer.property("ADBE Effect Parade").numProperties;
    } catch (error) {
      log("ending", "Volume not readable", error.message);
      kept = false;
    }
    if (before) {
      before.locked = false;
      before.remove();
    }
    layer.outPoint = time;
    const ending = comp.layers.add(item);
    ending.startTime = time;
    ending.comment = "SFX Director";
    ending.moveBefore(layer);
    if (value && (value[0] || value[1])) levelsOf(ending).setValue([value[0], value[1]]);
    layer.selected = false;
    ending.selected = true;
    return { kept, extras };
  });
}

/** Take the ending away and let the music run to its old end again. */
export async function bringBack(project, comp, { old, clip, end }) {
  return transaction(project, "SFX Director: whole music", () => {
    const layer = clip.item;
    old.item.locked = false;
    old.item.remove();
    layer.outPoint = end;
    layer.selected = true;
    return Math.abs(layer.outPoint - end) < 0.01;
  });
}
