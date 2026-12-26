import { fadePoints } from "../core/engineer.js";
import { AppError } from "../services/errors.js";
import { basename } from "../services/files.js";
import { ppro, sleep } from "../services/host.js";
import { log } from "../services/log.js";
import { importFiles } from "./library.js";
import { clipSpeed, frameClock, readAudioTracks, tick, transaction } from "./timeline.js";

const editorOf = (sequence) => ppro().SequenceEditor.getEditor(sequence);

/**
 * Put clips on the timeline without touching existing audio: only empty tracks
 * are used, and new ones are added below when there are not enough.
 *
 * @param {{path:string,frame:number,lane:number}[]} clips
 * @param {(lane:number)=>string} laneName
 * @param {{library:object,kinds:string[],only?:Function}} [earlier] sounds that make room
 * @returns {Promise<{replaced:number,faded:null}>} fades are drawn afterwards here
 */
export async function placeClips(project, sequence, clips, laneName, earlier = null) {
  const items = await importFiles(project, clips.map((c) => c.path));
  // Everything new is in the project now; only then may earlier sounds make room.
  const replaced = earlier ? await removeOurs(project, sequence, earlier.library, earlier.kinds, earlier.only) : 0;
  const lanes = Math.max(...clips.map((c) => c.lane)) + 1;
  let tracks = await readAudioTracks(sequence);
  const target = tracks.filter((t) => t.clips.length === 0).map((t) => t.index).slice(0, lanes);
  const editor = editorOf(sequence), clock = await frameClock(sequence);
  const overwrite = (clip, index) => editor.createOverwriteItemAction(items.get(basename(clip.path)), clock.at(clip.frame), 0, index);
  const placed = new Set();

  while (target.length < lanes) {
    // Placing a clip one past the last track makes Premiere add that track.
    const index = tracks.length, clip = clips.find((c) => c.lane === target.length);
    transaction(project, "SFX Director: new track", (add) => add(overwrite(clip, index)));
    tracks = await readAudioTracks(sequence);
    if (tracks.length <= index) throw new AppError("NEED_TRACKS", String(lanes - target.length));
    placed.add(clip);
    target.push(index);
  }

  const rest = clips.filter((c) => !placed.has(c));
  if (rest.length) {
    transaction(project, "SFX Director: place sounds", (add) => {
      for (const clip of rest) add(overwrite(clip, target[clip.lane]));
    });
  }

  for (let lane = 0; lane < lanes; lane++) {
    try {
      const track = await sequence.getAudioTrack(target[lane]);
      if (/^(audio|a) ?\d*$/i.test(track.name || "")) transaction(project, "SFX Director: name track", (add) => add(track.createSetNameAction(laneName(lane))));
    } catch {
      // Naming a track is a convenience; some versions do not offer it.
    }
  }

  // Trust the timeline, not the return values.
  const missing = await missingClips(sequence, clips);
  if (missing.length) throw new AppError("PLACE_INCOMPLETE", `${clips.length - missing.length}/${clips.length}`);
  return { replaced, faded: null };
}

async function missingClips(sequence, clips) {
  let missing = clips;
  for (let attempt = 0; attempt < 6 && missing.length; attempt++) {
    if (attempt) await sleep(150);
    const names = new Set();
    for (const track of await readAudioTracks(sequence)) for (const c of track.clips) names.add(c.name).add(`${c.name}.wav`);
    missing = clips.filter((c) => !names.has(basename(c.path)));
  }
  return missing;
}

/**
 * Overwrite one stretch of a track. The new clip must cover whatever it
 * replaces. The clip that began at `start` hands its volume on to the new one.
 */
export async function replaceOnTrack(project, sequence, { path, frame, track, start }) {
  const items = await importFiles(project, [path]), clock = await frameClock(sequence), clips = async () => (await readAudioTracks(sequence))[track].clips;
  const old = (await clips()).find((c) => Math.abs(c.start - start) < 0.5 / clock.fps), line = old && (await volumeLine(old.item).catch(() => null)), volume = line && !line.param.isTimeVarying() ? line.value : null;
  transaction(project, "SFX Director: update sound", (add) =>
    add(editorOf(sequence).createOverwriteItemAction(items.get(basename(path)), clock.at(frame), 0, track)),
  );
  if ((await missingClips(sequence, [{ path }])).length) throw new AppError("PLACE_INCOMPLETE", "0/1");
  const placed = volume !== null && (await clips()).find((c) => basename(path) === c.name || basename(path) === `${c.name}.wav`);
  if (placed) await setVolume(project, placed.item, volume);
}

/**
 * Remove clips this plugin placed, optionally only some of them. Everything else on the timeline stays.
 * @param {(entry:object, name:string)=>boolean} [only]
 */
export async function removeOurs(project, sequence, library, kinds, only = () => true) {
  const ours = [];
  for (const track of await readAudioTracks(sequence)) {
    for (const clip of track.clips) {
      const entry = library.find(clip.name) || library.find(`${clip.name}.wav`);
      if (entry && kinds.includes(entry.kind) && only(entry, clip.name)) ours.push(clip.item);
    }
  }
  if (ours.length) await removeItems(project, sequence, ours, "SFX Director: remove sounds");
  return ours.length;
}

export async function removeItems(project, sequence, items, label) {
  // The selection is only valid inside its callback, so the whole edit happens there.
  let failure = null;
  ppro().TrackItemSelection.createEmptySelection((selection) => {
    try {
      for (const item of items) selection.addItem(item, true);
      transaction(project, label, (add) =>
        add(editorOf(sequence).createRemoveItemsAction(selection, false, ppro().Constants.MediaType.AUDIO, false)),
      );
    } catch (error) {
      failure = error;
    }
  });
  if (failure) throw failure;
}

export async function addMarkers(project, sequence, sounds) {
  const markers = await ppro().Markers.getMarkers(sequence);
  transaction(project, "SFX Director: markers", (add) => {
    for (const s of sounds) add(markers.createAddMarkerAction(s.label, "Comment", tick(s.time), tick(0), s.reason));
  });
}

/** Take away markers this plugin placed, as long as nobody has renamed or moved them. */
export async function removeMarkers(project, sequence, list) {
  const markers = await ppro().Markers.getMarkers(sequence), ours = markers.getMarkers().filter((m) => list.some((s) => s.label === m.getName() && Math.abs(Number(m.getStart().seconds) - s.time) < 0.03));
  if (ours.length) transaction(project, "SFX Director: remove markers", (add) => ours.forEach((m) => add(markers.createRemoveMarkerAction(m))));
  return ours.length;
}

/** How many effects were put on a clip, beside what every clip has. */
export async function effectsOn(item) {
  let count = 0;
  const chain = await item.getComponentChain();
  for (let i = 0, n = chain.getComponentCount(); i < n; i++) if (!/volume|panner|balance/i.test(await chain.getComponentAtIndex(i).getMatchName())) count++;
  return count;
}

/** Whether a clip can be exchanged without losing work: no keyframes, no effects, its own speed. */
export async function untouched(clip) {
  try {
    const line = await volumeLine(clip.item);
    return !(line && line.param.isTimeVarying()) && !(await effectsOn(clip.item)) && Math.abs((await clipSpeed(clip)) - 1) < 0.001;
  } catch (error) {
    log("premiere", `Left ${clip.name} as it is`, error.message);
    return false;
  }
}

/** Set the volume of a clip without keyframes. False when it did not take. */
export async function setVolume(project, item, wanted) {
  try {
    const { param, value } = await volumeLine(item);
    if (Math.abs(value - wanted) < 1e-4) return true;
    transaction(project, "SFX Director: volume", (add) => add(param.createSetValueAction(param.createKeyframe(wanted), true)));
    return Math.abs((await volumeLine(item)).value - wanted) < 1e-3;
  } catch (error) {
    log("premiere", "Volume not set", error.message);
    return false;
  }
}

/** The volume line of a clip: the Level setting of its built-in volume, whatever the interface language. */
export async function volumeLine(item) {
  const chain = await item.getComponentChain();
  let fallback = null;
  for (let i = 0, n = chain.getComponentCount(); i < n; i++) {
    const component = chain.getComponentAtIndex(i), name = await component.getMatchName();
    if (!/volume/i.test(name) || /channel/i.test(name)) continue;
    for (let p = 0, m = component.getParamCount(); p < m; p++) {
      const param = component.getParam(p), now = await param.getStartValue().catch(() => null), value = plainNumber(now);
      if (value === null || !(value > 0) || !(await param.areKeyframesSupported())) continue;
      if (/level/i.test(param.displayName || "")) return { param, value };
      fallback = fallback || { param, value };
    }
  }
  return fallback;
}
/** Values arrive wrapped, in some versions twice. */
export function plainNumber(v) {
  for (let i = 0; i < 4 && v && typeof v === "object"; i++) v = v.value;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Draw fades as volume keyframes, so they are seen and changed like any made by
 * hand. Their times count from the start of the file. A clip that refuses them
 * keeps the safe edges its file has; returns how many clips got fades.
 */
export async function setFades(project, sequence, list) {
  const wanted = new Map(list.map((f) => [basename(f.path), f])), found = [];
  for (const track of await readAudioTracks(sequence)) for (const clip of track.clips) {
    const fade = wanted.get(clip.name) || wanted.get(`${clip.name}.wav`);
    if (fade) found.push({ clip, fade });
  }
  const ready = [];
  for (const { clip, fade } of found) {
    try {
      const line = await volumeLine(clip.item);
      if (line) ready.push({ ...line, fade });
    } catch (error) {
      log("fades", `No volume line on ${clip.name}`, error.message);
    }
  }
  let done = 0;
  // In small groups: one refusal must not undo all the others.
  for (let i = 0; i < ready.length; i += 12) {
    const group = ready.slice(i, i + 12);
    try {
      const draw = (list) => transaction(project, "SFX Director: fades", (add) => {
        for (const { param, value, fade } of list) {
          const key = (time, v) => {
            const k = param.createKeyframe(v);
            k.position = tick(time);
            add(param.createAddKeyframeAction(k));
          };
          if (!param.isTimeVarying()) add(param.createSetTimeVaryingAction(true));
          for (const [time, share] of fadePoints(fade)) key(time, value * share);
        }
      });
      // Trust what the clip has, not the return value. Some versions only take
      // keyframes once the line is already animated: those get a second pass.
      const drawn = ({ param, fade }) => param.getKeyframeListAsTickTimes().length >= fadePoints(fade).length;
      draw(group);
      const again = group.filter((x) => !drawn(x));
      if (again.length) draw(again);
      done += group.filter(drawn).length;
    } catch (error) {
      log("fades", "Premiere refused the fades", error.message);
    }
  }
  return done;
}
