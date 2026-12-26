import { FOLDER } from "../services/registry.js";
import { call } from "./bridge.js";
import { frameClock } from "./timeline.js";

/** A layer can always be made longer again, and moves on its own. */
export const LENGTHENS = true;
export const playhead = async (comp) => (await call("context")).comp.time;
export const roomAfter = async (comp, clip, time) => comp.duration - time;

export async function joinEnding(project, comp, { clip, path, frame, old }) {
  return call("joinEnding", { comp: comp.id, folder: FOLDER, music: clip.item, old: old && old.item, path, time: (await frameClock(comp)).at(frame) });
}
export const bringBack = (project, comp, { old, clip, end }) => call("bringBack", { comp: comp.id, folder: FOLDER, music: clip.item, old: old.item, end });
