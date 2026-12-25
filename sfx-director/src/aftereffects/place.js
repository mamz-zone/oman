import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { ae } from "../services/host.js";
import { log } from "../services/log.js";
import { fadePoints } from "../core/engineer.js";
import { importFiles } from "./library.js";
import { frameClock, readAudioTracks, transaction } from "./timeline.js";

/** Add one sound as a layer. Its start is set outright: a preference may put new layers elsewhere. */
function addLayer(comp, item, time) {
  const layer = comp.layers.add(item);
  layer.startTime = time;
  return layer;
}

/**
 * Put sounds in the composition as layers of their own, below everything that is there.
 * @param {{path:string,frame:number,lane:number}[]} clips
 */
export async function placeClips(project, comp, clips, laneName, afterImport = async () => {}) {
  if (!clips.length) return;
  const items = transaction(project, "SFX Director: import", () => importFiles(project, clips.map((c) => c.path)));
  await afterImport();
  const clock = await frameClock(comp), selected = comp.selectedLayers || [];
  transaction(project, "SFX Director: place sounds", () => {
    for (const clip of [...clips].sort((a, b) => a.lane - b.lane || a.frame - b.frame)) {
      const layer = addLayer(comp, items.get(basename(clip.path)), clock.at(clip.frame));
      layer.comment = laneName(clip.lane);
      layer.moveToEnd();
      layer.selected = false;
    }
    for (const layer of selected) layer.selected = true;
  });
  // Trust the composition, not the return values.
  const missing = await missingClips(comp, clips);
  if (missing.length) throw new AppError("PLACE_INCOMPLETE", `${clips.length - missing.length}/${clips.length}`);
  return clips.map((c) => c.lane);
}
async function missingClips(comp, clips) {
  const names = new Set((await readAudioTracks(comp)).map((t) => t.clips[0].name));
  return clips.filter((c) => !names.has(basename(c.path)));
}

/** Put a new sound in the place of a layer; the others keep their order. */
export async function replaceOnTrack(project, comp, { path, frame, track }) {
  const clock = await frameClock(comp), old = comp.layer(track);
  transaction(project, "SFX Director: update sound", () => {
    const item = importFiles(project, [path]).get(basename(path)), layer = addLayer(comp, item, clock.at(frame));
    layer.comment = old.comment || "";
    layer.moveBefore(old);
    old.locked = false;
    old.remove();
    layer.selected = true;
  });
  if ((await missingClips(comp, [{ path }])).length) throw new AppError("PLACE_INCOMPLETE", "0/1");
}

/** Remove layers this plugin placed, optionally only some of them. Everything else stays. */
export async function removeOurs(project, comp, library, kinds, only = () => true) {
  const ours = (await readAudioTracks(comp)).map((t) => t.clips[0]).filter((clip) => {
    const entry = library.find(clip.name);
    return entry && kinds.includes(entry.kind) && only(entry, clip.name);
  });
  if (!ours.length) return 0;
  transaction(project, "SFX Director: remove sounds", () => {
    for (const { item } of ours) {
      item.locked = false;
      item.remove();
    }
  });
  return ours.length;
}

export async function addMarkers(project, comp, sounds) {
  const { MarkerValue } = ae(), markers = comp.markerProperty, near = 0.5 / comp.frameRate;
  transaction(project, "SFX Director: markers", () => {
    for (const s of sounds) {
      // A marker of the user's own at this moment is never replaced.
      if (markers.numKeys && Math.abs(markers.keyTime(markers.nearestKeyIndex(s.time)) - s.time) < near) continue;
      markers.setValueAtTime(s.time, new MarkerValue([s.label, s.reason].filter(Boolean).join(": ")));
    }
  });
}

/** Decibels for a share of the full level; After Effects draws straight lines between them. */
const SILENT = -48, toDb = (share) => (share <= 0 ? SILENT : Math.max(SILENT, 20 * Math.log10(share)));

/** Draw fades as Audio Levels keyframes. Returns how many layers got them. */
export async function setFades(project, comp, list) {
  const wanted = new Map(list.map((f) => [basename(f.path), f]));
  let done = 0;
  const layers = (await readAudioTracks(comp)).map((t) => t.clips[0]).filter((c) => wanted.has(c.name));
  if (!layers.length) return 0;
  transaction(project, "SFX Director: fades", () => {
    for (const { item, name } of layers) {
      try {
        const levels = item.property("ADBE Audio Group").property("ADBE Audio Levels"), base = levels.value, points = [], given = fadePoints(wanted.get(name));
        given.forEach(([time, share], i) => {
          // One point on the way makes the line in decibels sound like a natural fade.
          if (i && given[i - 1][1] !== share) {
            const [t0, s0] = given[i - 1], k = share > s0 ? 0.4 : 0.6;
            points.push([t0 + (time - t0) * k, 0.4]);
          }
          points.push([time, share]);
        });
        for (const [time, share] of points) levels.setValueAtTime(item.startTime + time, [base[0] + toDb(share), base[1] + toDb(share)]);
        if (levels.numKeys >= points.length) done++;
      } catch (error) {
        log("fades", `No audio levels on ${name}`, error.message);
      }
    }
  });
  return done;
}
