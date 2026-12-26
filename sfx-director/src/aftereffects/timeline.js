import { AppError } from "../services/errors.js";
import { basename, cleanPath } from "../services/files.js";
import { ae } from "../services/host.js";
import { log } from "../services/log.js";

/** After Effects names types in the interface language, so a composition is known by what it has. */
export const isComp = (item) => !!item && typeof item.numLayers === "number" && typeof item.layer === "function";
/** Files arrive as plain text, or as an object in some versions. */
const pathOf = (file) => (file ? cleanPath(typeof file === "string" ? file : file.fsName || file.nativePath || "") : "");

export async function activeContext() {
  const { app } = ae(), project = app.project;
  if (!project) throw new AppError("NO_PROJECT");
  const comp = project.activeItem;
  if (!isComp(comp)) throw new AppError("NO_SEQUENCE");
  return { project: wrap(project), sequence: comp };
}
const wrap = (project) => ({ path: pathOf(project.file), native: project });

/** Run edits as one undo step. */
export function transaction(project, label, build) {
  const { app } = ae();
  app.beginUndoGroup(label);
  try {
    return build();
  } finally {
    app.endUndoGroup();
    log("aftereffects", label);
  }
}

export function layersOf(comp) {
  const out = [];
  for (let i = 1; i <= comp.numLayers; i++) out.push(comp.layer(i));
  return out;
}
export const layerFile = (layer) => pathOf(layer.source && layer.source.file);
const stretchOf = (layer) => (Number(layer.stretch) || 100) / 100;

export async function frameClock(comp) {
  const fps = Number(comp.frameRate);
  return { fps, at: (frame) => frame / fps };
}

/** Every layer that can be heard counts as a track of its own. */
export async function readAudioTracks(comp) {
  return layersOf(comp).filter((l) => l.hasAudio && l.audioEnabled !== false).map((layer) => {
    const file = layerFile(layer), clip = { item: layer, track: layer.index, name: file ? basename(file) : layer.name || "", start: Math.min(layer.inPoint, layer.outPoint), end: Math.max(layer.inPoint, layer.outPoint) };
    return { index: layer.index, name: layer.name || clip.name, track: layer, clips: [clip] };
  });
}

/** Where in its file a layer begins, in seconds. */
export const clipOffset = async ({ item }) => (item.inPoint - item.startTime) / stretchOf(item);
export const clipFile = async ({ item }) => layerFile(item);
export const clipSpeed = async ({ item }) => (item.timeRemapEnabled ? 0 : 1 / stretchOf(item));

export async function selectedClips(comp) {
  return (await readAudioTracks(comp)).filter((t) => t.track.selected).map((track) => ({ clip: track.clips[0], track }));
}

/** Visible layers with their edges in the time of the main composition, also those inside precompositions. */
function pictures(comp, toMain, from, to, depth, out) {
  // Counted among the pictures only: a sound layer above them is no change of the edit.
  let place = depth * 1000;
  for (const layer of layersOf(comp)) {
    if (!layer.hasVideo || !layer.enabled || layer.adjustmentLayer || layer.nullLayer || layer.guideLayer) continue;
    const ends = [toMain(layer.inPoint), toMain(layer.outPoint)], start = Math.max(from, Math.min(...ends)), end = Math.min(to, Math.max(...ends));
    if (!(end > start + 1e-4)) continue;
    out.clips.push({ name: layer.name || "", start, end, track: ++place });
    look(layer, toMain, start, end, out, place);
    if (isComp(layer.source) && depth < 3 && !layer.timeRemapEnabled) pictures(layer.source, (t) => toMain(layer.startTime + t * stretchOf(layer)), start, end, depth + 1, out);
  }
}

/** Fades drawn with opacity, and a fingerprint of what moves, so a changed edit is scanned again. */
function look(layer, toMain, start, end, out, place) {
  const print = [];
  try {
    const transform = layer.property("ADBE Transform Group");
    for (const name of ["ADBE Opacity", "ADBE Position", "ADBE Scale", "ADBE Rotate Z"]) {
      const p = transform.property(name), n = (p && p.numKeys) || 0, keys = [];
      for (let k = 1; k <= Math.min(n, 60); k++) keys.push([toMain(p.keyTime(k)), p.keyValue(k)]);
      print.push(n ? keys : p && p.value);
      if (name === "ADBE Opacity") for (let k = 1; k < keys.length; k++) {
        const [a, b] = [keys[k - 1], keys[k]];
        if (Math.abs(Number(b[1]) - Number(a[1])) >= 50 && b[0] - a[0] >= 0.12 && a[0] < end && b[0] > start) out.fades.push({ name: "Opacity", start: Math.max(start, a[0]), end: Math.min(end, b[0]), track: place });
      }
    }
    const effects = layer.property("ADBE Effect Parade");
    for (let i = 1; effects && i <= Math.min(20, effects.numProperties); i++) print.push(effects.property(i).matchName);
  } catch (error) {
    // The picture scan does not depend on this.
    print.push(String(error.message));
  }
  out.look.push(print);
}

export async function readTimeline() {
  const { project, sequence: comp } = await activeContext(), fps = Number(comp.frameRate), duration = Number(comp.duration);
  if (!comp.numLayers || !(duration > 0.2) || !(fps > 0)) throw new AppError("EMPTY_SEQUENCE");
  const start = Number(comp.workAreaStart) || 0, length = Number(comp.workAreaDuration) || duration, end = Math.min(duration, start + length), hasRange = end > start + 0.2 && (start > 0.01 || end < duration - 1.5 / fps);
  const found = { clips: [], fades: [], look: [] };
  pictures(comp, (t) => t, 0, duration, 0, found);
  const byStart = (a, b) => a.start - b.start;
  return {
    project,
    sequence: comp,
    name: comp.name,
    fps,
    width: Number(comp.width),
    height: Number(comp.height),
    duration,
    inPoint: hasRange ? start : 0,
    outPoint: hasRange ? end : duration,
    hasRange,
    clips: found.clips.sort(byStart),
    transitions: found.fades.sort(byStart),
    look: JSON.stringify([comp.id, found.look]),
    audio: await readAudioTracks(comp),
  };
}

export function editPoints(timeline) {
  return timeline.clips.flatMap((c) => [
    { frame: Math.round(c.start * timeline.fps), name: c.name, kind: "in" },
    { frame: Math.round(c.end * timeline.fps), name: c.name, kind: "out" },
  ]);
}

const VOICE = /voice|vocal|dialog|speech|narrat|\bvo\b|تعليق|صوت|حوار/i;
export const guessVoiceTracks = (audio) => audio.filter((t) => VOICE.test(t.name) || t.clips.some((c) => VOICE.test(c.name))).map((t) => t.index);
/** After Effects has no transcripts. */
export async function markTranscripts() {}
export async function speechRanges(audio, voiceTracks) {
  return audio.filter((t) => voiceTracks.includes(t.index)).flatMap((t) => t.clips.map((c) => ({ start: c.start, end: c.end, text: "" }))).sort((a, b) => a.start - b.start);
}

export async function movePlayhead(time) {
  const { sequence } = await activeContext();
  sequence.time = Math.max(0, Math.min(time, sequence.duration - 1 / sequence.frameRate));
}
