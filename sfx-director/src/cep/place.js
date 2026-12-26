import { decibelPoints, fadePoints } from "../core/engineer.js";
import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { log } from "../services/log.js";
import { FOLDER } from "../services/registry.js";
import { call } from "./bridge.js";
import { frameClock, readAudioTracks } from "./timeline.js";

const line = (fade) => (fade ? decibelPoints(fadePoints(fade)) : null);
const sounds = async (comp) => (await readAudioTracks(comp)).map((t) => t.clips[0]), at = (clip) => clip.item;
async function missingClips(comp, clips) {
  const names = new Set((await sounds(comp)).map((c) => c.name));
  return clips.filter((c) => !names.has(basename(c.path)));
}

/**
 * Put sounds in the composition as layers of their own, below everything that is there.
 * Earlier sounds that make room and the fades belong to the same undo step.
 */
export async function placeClips(project, comp, clips, laneName, earlier = null) {
  const clock = await frameClock(comp), gone = earlier ? await oursIn(comp, earlier) : [];
  const { done, problems } = await call("place", { comp: comp.id, folder: FOLDER, gone: gone.map(at), clips: [...clips].sort((a, b) => a.lane - b.lane || a.frame - b.frame).map((c) => ({ path: c.path, time: clock.at(c.frame), lane: laneName(c.lane), points: line(c.fade) })) });
  for (const problem of problems) log("fades", "No audio levels", problem);
  // Trust the composition, not the answer.
  const missing = await missingClips(comp, clips);
  if (missing.length) throw new AppError("PLACE_INCOMPLETE", `${clips.length - missing.length}/${clips.length}`);
  return { replaced: gone.length, faded: done };
}

/** Put a new sound in the place of a layer; the others keep their order. True when its fades are drawn. */
export async function replaceOnTrack(project, comp, { path, frame, track, fade }) {
  const clock = await frameClock(comp), old = (await sounds(comp)).find((c) => c.track === track);
  if (!old) throw new AppError("PREMIERE_REJECTED", "The layer is gone");
  const drawn = await call("replace", { comp: comp.id, folder: FOLDER, ...at(old), path, time: clock.at(frame), points: line(fade) });
  if ((await missingClips(comp, [{ path }])).length) throw new AppError("PLACE_INCOMPLETE", "0/1");
  return drawn;
}

const oursIn = async (comp, { library, kinds, only = () => true }) => (await sounds(comp)).filter((clip) => {
  const entry = library.find(clip.name);
  return entry && kinds.includes(entry.kind) && only(entry, clip.name);
});
/** Remove layers this plugin placed, optionally only some of them. Everything else stays. */
export async function removeOurs(project, comp, library, kinds, only) {
  const ours = await oursIn(comp, { library, kinds, only });
  return ours.length ? call("remove", { comp: comp.id, folder: FOLDER, layers: ours.map(at) }) : 0;
}

const marked = (list) => list.map((s) => ({ time: s.time, text: [s.label, s.reason].filter(Boolean).join(": ") }));
export const addMarkers = (project, comp, list) => call("markers", { comp: comp.id, sounds: marked(list) });
/** Take away markers this plugin placed, as long as nobody has changed or moved them. */
export const removeMarkers = (project, comp, list) => call("removeMarkers", { comp: comp.id, sounds: marked(list) });

/** Whether a layer can be exchanged without losing work: no keyframes, no effects, its own speed. */
export const untouched = async (clip) => !!clip.plain && Math.abs(clip.speed - 1) < 0.001;

/** Draw fades as Audio Levels keyframes. Returns how many layers got them. */
export async function setFades(project, comp, list) {
  const wanted = new Map(list.map((f) => [basename(f.path), f])), layers = (await sounds(comp)).filter((c) => wanted.has(c.name));
  if (!layers.length) return 0;
  const { done, problems } = await call("fades", { comp: comp.id, layers: layers.map((c) => ({ ...at(c), points: line(wanted.get(c.name)) })) });
  for (const problem of problems) log("fades", "No audio levels", problem);
  return done;
}
