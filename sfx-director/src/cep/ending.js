import { basename } from "../services/files.js";
import { call } from "./bridge.js";
import { importFiles } from "./library.js";
import { frameClock } from "./timeline.js";

/** A layer can always be made longer again, and moves on its own. */
export const LENGTHENS = true;
export const playhead = async (comp) => (await call("context")).comp.time;
export const roomAfter = async (comp, clip, time) => comp.duration - time;

export async function joinEnding(project, comp, { clip, path, frame, old }) {
  const items = await importFiles(project, [path]), clock = await frameClock(comp);
  return call("joinEnding", { comp: comp.id, music: clip.item, old: old && old.item, item: items.get(basename(path)), time: clock.at(frame) });
}
export const bringBack = (project, comp, { old, clip, end }) => call("bringBack", { comp: comp.id, music: clip.item, old: old.item, end });
