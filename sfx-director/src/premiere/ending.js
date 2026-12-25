import { basename } from "../services/files.js";
import { ppro } from "../services/host.js";
import { log } from "../services/log.js";
import { importFiles } from "./library.js";
import { plainNumber, removeItems, volumeLine } from "./place.js";
import { clipOffset, frameClock, readAudioTracks, seconds, tick, transaction } from "./timeline.js";

export const playhead = async (sequence) => seconds(await sequence.getPlayerPosition());
/** Seconds free after `time` before something else begins on the same track. */
export async function roomAfter(sequence, clip, time) {
  const track = (await readAudioTracks(sequence))[clip.track];
  return Math.min(Infinity, ...track.clips.filter((c) => c.start >= clip.end - 0.001).map((c) => c.start)) - time;
}

/** The volume the music has at one moment, and how many effects were put on it. */
async function soundOf(clip, time) {
  let extras = 0;
  const chain = await clip.item.getComponentChain();
  for (let i = 0, n = chain.getComponentCount(); i < n; i++) if (!/volume|panner|balance/i.test(await chain.getComponentAtIndex(i).getMatchName())) extras++;
  const line = await volumeLine(clip.item);
  if (!line) return { extras, value: null };
  const value = line.param.isTimeVarying() ? plainNumber(await line.param.getValueAtTime(tick((await clipOffset(clip)) + time - clip.start))) : line.value;
  return { extras, value };
}

/**
 * Put an ending in the place of everything the music has after `frame`, on the
 * same track, at the volume the music had there.
 */
export async function joinEnding(project, sequence, { clip, path, frame, end, old }) {
  const clock = await frameClock(sequence), from = frame / clock.fps, half = 0.5 / clock.fps, track = clip.track;
  const sound = await soundOf(clip, Math.min(from, clip.end - half)).catch((error) => (log("ending", "Volume not readable", error.message), { extras: 0, value: null }));
  const items = await importFiles(project, [path]), clipsNow = async () => (await readAudioTracks(sequence))[track].clips;
  if (old) await removeItems(project, sequence, [old.item], "SFX Director: other ending");
  const known = new Set((await clipsNow()).map((c) => c.start.toFixed(3)));
  transaction(project, "SFX Director: music ending", (add) => add(ppro().SequenceEditor.getEditor(sequence).createOverwriteItemAction(items.get(basename(path)), clock.at(frame), 0, track)));
  const placed = (await clipsNow()).find((c) => Math.abs(c.start - from) < half && basename(path).startsWith(c.name.replace(/\.wav$/, "")));
  if (!placed) return null;
  // What is left of the music behind the ending goes; clips that were there before stay.
  const rest = (await clipsNow()).filter((c) => c.name === clip.name && c.start > placed.end - half && c.start < end - half && !known.has(c.start.toFixed(3)));
  if (rest.length) await removeItems(project, sequence, rest.map((c) => c.item), "SFX Director: music after the ending");
  let kept = sound.value !== null;
  if (kept) {
    try {
      const { param, value } = await volumeLine(placed.item);
      if (Math.abs(value - sound.value) > 1e-4) {
        transaction(project, "SFX Director: volume", (add) => add(param.createSetValueAction(param.createKeyframe(sound.value), true)));
        kept = Math.abs((await volumeLine(placed.item)).value - sound.value) < 1e-3;
      }
    } catch (error) {
      log("ending", "Volume not set", error.message);
      kept = false;
    }
  }
  return { kept, extras: sound.extras };
}

/** Take the ending away and let the music run to its old end again. False when Premiere does not lengthen it. */
export async function bringBack(project, sequence, { old, clip, end }) {
  const { fps } = await frameClock(sequence), half = 0.6 / fps;
  await removeItems(project, sequence, [old.item], "SFX Director: remove ending");
  const now = async () => (await readAudioTracks(sequence))[clip.track].clips.find((c) => c.name === clip.name && Math.abs(c.start - clip.start) < half), music = await now();
  if (!music) return false;
  transaction(project, "SFX Director: whole music", (add) => add(music.item.createSetEndAction(tick(end))));
  const after = await now();
  return !!after && Math.abs(after.end - end) < half * 2;
}
