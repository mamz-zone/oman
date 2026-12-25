import { AppError } from "../services/errors.js";
import { basename, cleanPath } from "../services/files.js";
import { call } from "./bridge.js";
export { editPoints, guessVoiceTracks, markTranscripts, speechRanges } from "../aftereffects/timeline.js";

/** Compositions and layers are plain descriptions here; After Effects finds the real ones again by id and place. */
export async function activeContext() {
  const { path, comp } = await call("context");
  if (!comp) throw new AppError("NO_SEQUENCE");
  return { project: { path: cleanPath(path) }, sequence: comp };
}

export async function frameClock(comp) {
  const fps = Number(comp.frameRate);
  return { fps, at: (frame) => frame / fps };
}

/** Every layer that can be heard counts as a track of its own. */
const tracks = (list) => list.map((l) => {
  const file = cleanPath(l.file), clip = { ...l, file, item: { at: l.index, name: l.clip }, track: l.index, name: file ? basename(file) : l.name };
  return { index: l.index, name: l.name || clip.name, track: { selected: l.selected }, clips: [clip] };
});
export const readAudioTracks = async (comp) => tracks(await call("audio", { comp: comp.id }));
export const clipOffset = async (clip) => clip.offset;
export const clipFile = async (clip) => clip.file;
export const clipSpeed = async (clip) => clip.speed;
export const selectedClips = async (comp) => (await readAudioTracks(comp)).filter((t) => t.track.selected).map((track) => ({ clip: track.clips[0], track }));

export async function readTimeline() {
  const { project, sequence: comp } = await activeContext(), fps = Number(comp.frameRate), duration = Number(comp.duration);
  if (!comp.numLayers || !(duration > 0.2) || !(fps > 0)) throw new AppError("EMPTY_SEQUENCE");
  const start = Number(comp.workAreaStart) || 0, length = Number(comp.workAreaDuration) || duration, end = Math.min(duration, start + length), hasRange = end > start + 0.2 && (start > 0.01 || end < duration - 1.5 / fps);
  const found = await call("read", { comp: comp.id }), byStart = (a, b) => a.start - b.start;
  return {
    project, sequence: comp, name: comp.name, fps, width: Number(comp.width), height: Number(comp.height), duration,
    inPoint: hasRange ? start : 0, outPoint: hasRange ? end : duration, hasRange,
    clips: found.clips.sort(byStart), transitions: found.fades.sort(byStart), look: JSON.stringify([comp.id, found.look]), audio: tracks(found.audio),
  };
}

export async function movePlayhead(time) {
  const { sequence } = await activeContext();
  await call("seek", { comp: sequence.id, time: Math.max(0, Math.min(time, sequence.duration - 1 / sequence.frameRate)) });
}
