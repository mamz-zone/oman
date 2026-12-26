import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { ae } from "../services/host.js";
import { log } from "../services/log.js";
import { decibelPoints, fadePoints } from "../core/engineer.js";
import { drop, importFiles } from "./library.js";
import { clipSpeed, frameClock, readAudioTracks, transaction } from "./timeline.js";

/** Add one sound as a layer. Its start is set outright: a preference may put new layers elsewhere. */
function addLayer(comp, item, time) {
  const layer = comp.layers.add(item);
  layer.startTime = time;
  return layer;
}

const levelsOf = (layer) => layer.property("ADBE Audio Group").property("ADBE Audio Levels");
/** Draw fades on a layer as keyframes. True when it has every point. */
function draw(layer, fade) {
  try {
    const levels = levelsOf(layer), base = levels.value, points = decibelPoints(fadePoints(fade));
    for (const [time, level] of points) levels.setValueAtTime(layer.startTime + time, [base[0] + level, base[1] + level]);
    return levels.numKeys >= points.length;
  } catch (error) {
    log("fades", `No audio levels on ${layer.name}`, error.message);
    return false;
  }
}

/**
 * Put sounds in the composition as layers of their own, below everything that is there.
 * Earlier sounds that make room and the fades belong to the same undo step.
 * @param {{path:string,frame:number,lane:number,fade?:object}[]} clips
 */
export async function placeClips(project, comp, clips, laneName, earlier = null) {
  const clock = await frameClock(comp), gone = earlier ? await oursIn(comp, earlier) : [], selected = (comp.selectedLayers || []).filter((l) => !gone.some((c) => c.item === l || c.item.index === l.index));
  let faded = 0;
  transaction(project, "SFX Director: place sounds", () => {
    // Everything new is in the project first; only then do earlier sounds make room.
    const items = importFiles(project, clips.map((c) => c.path));
    for (const { item } of gone) drop(item);
    for (const clip of [...clips].sort((a, b) => a.lane - b.lane || a.frame - b.frame)) {
      const layer = addLayer(comp, items.get(basename(clip.path)), clock.at(clip.frame));
      layer.comment = laneName(clip.lane);
      layer.moveToEnd();
      layer.selected = false;
      if (clip.fade && draw(layer, clip.fade)) faded++;
    }
    for (const layer of selected) layer.selected = true;
  });
  // Trust the composition, not the return values.
  const missing = await missingClips(comp, clips);
  if (missing.length) throw new AppError("PLACE_INCOMPLETE", `${clips.length - missing.length}/${clips.length}`);
  return { replaced: gone.length, faded };
}
async function missingClips(comp, clips) {
  const names = new Set((await readAudioTracks(comp)).map((t) => t.clips[0].name));
  return clips.filter((c) => !names.has(basename(c.path)));
}

/** Whether a layer can be exchanged without losing work: no keyframes, no effects, its own speed. */
export async function untouched(clip) {
  try {
    return !levelsOf(clip.item).numKeys && !clip.item.property("ADBE Effect Parade").numProperties && Math.abs((await clipSpeed(clip)) - 1) < 0.001;
  } catch (error) {
    log("aftereffects", `Left ${clip.name} as it is`, error.message);
    return false;
  }
}

/** Put a new sound in the place of a layer, at its volume; the others keep their order. True when its fades are drawn. */
export async function replaceOnTrack(project, comp, { path, frame, track, fade }) {
  const clock = await frameClock(comp), old = comp.layer(track);
  let drawn = false;
  transaction(project, "SFX Director: update sound", () => {
    const item = importFiles(project, [path]).get(basename(path)), layer = addLayer(comp, item, clock.at(frame));
    layer.comment = old.comment || "";
    layer.moveBefore(old);
    try {
      const { numKeys, value } = levelsOf(old);
      if (!numKeys && (value[0] || value[1])) levelsOf(layer).setValue([value[0], value[1]]);
    } catch (error) {
      log("aftereffects", "Volume not kept", error.message);
    }
    if (fade) drawn = draw(layer, fade);
    drop(old);
    layer.selected = true;
  });
  if ((await missingClips(comp, [{ path }])).length) throw new AppError("PLACE_INCOMPLETE", "0/1");
  return drawn;
}

const oursIn = async (comp, { library, kinds, only = () => true }) => (await readAudioTracks(comp)).map((t) => t.clips[0]).filter((clip) => {
  const entry = library.find(clip.name);
  return entry && kinds.includes(entry.kind) && only(entry, clip.name);
});
/** Remove layers this plugin placed, optionally only some of them. Everything else stays. */
export async function removeOurs(project, comp, library, kinds, only) {
  const ours = await oursIn(comp, { library, kinds, only });
  if (!ours.length) return 0;
  transaction(project, "SFX Director: remove sounds", () => {
    for (const { item } of ours) drop(item);
  });
  return ours.length;
}

const markerText = (s) => [s.label, s.reason].filter(Boolean).join(": ");
/** Take away markers this plugin placed, as long as nobody has changed or moved them. */
export async function removeMarkers(project, comp, list) {
  const markers = comp.markerProperty, near = 0.5 / comp.frameRate, ours = [];
  for (let k = markers.numKeys; k > 0; k--) if (list.some((s) => markerText(s) === markers.keyValue(k).comment && Math.abs(markers.keyTime(k) - s.time) < near)) ours.push(k);
  // From the last to the first, so the numbers stay right.
  if (ours.length) transaction(project, "SFX Director: remove markers", () => ours.forEach((k) => markers.removeKey(k)));
  return ours.length;
}

export async function addMarkers(project, comp, sounds) {
  const { MarkerValue } = ae(), markers = comp.markerProperty, near = 0.5 / comp.frameRate;
  transaction(project, "SFX Director: markers", () => {
    for (const s of sounds) {
      // A marker of the user's own at this moment is never replaced.
      if (markers.numKeys && Math.abs(markers.keyTime(markers.nearestKeyIndex(s.time)) - s.time) < near) continue;
      markers.setValueAtTime(s.time, new MarkerValue(markerText(s)));
    }
  });
}

/** Draw fades as Audio Levels keyframes. Returns how many layers got them. */
export async function setFades(project, comp, list) {
  const wanted = new Map(list.map((f) => [basename(f.path), f]));
  let done = 0;
  const layers = (await readAudioTracks(comp)).map((t) => t.clips[0]).filter((c) => wanted.has(c.name));
  if (!layers.length) return 0;
  transaction(project, "SFX Director: fades", () => {
    for (const { item, name } of layers) if (draw(item, wanted.get(name))) done++;
  });
  return done;
}
