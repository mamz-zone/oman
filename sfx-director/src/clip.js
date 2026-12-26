import { decodeAudio } from "./core/decode.js";
import { encodeWav } from "./core/wav.js";
import { DEFAULT_CLIP, RATE, landmarks, mapMoment, renderClip, toStereo48k } from "./core/dsp.js";
import { fadePoints, withFades } from "./core/engineer.js";
import { alignToFrames, prepareTake, productionOptions } from "./core/mix.js";
import { climax } from "./core/sync.js";
import { presetFx } from "./core/presets.js";
import { endingAfter } from "./ending.js";
import { AppError } from "./services/errors.js";
import { basename, readBytes, writeBytes } from "./services/files.js";
import { clipName, openLibrary } from "./services/registry.js";
import { replaceOnTrack, setFades } from "./premiere/place.js";
import { activeContext, clipFile, clipOffset, clipSpeed, frameClock, readAudioTracks, selectedClips } from "./premiere/timeline.js";

/** Load the audio clip selected on the timeline, ready for editing. */
export async function loadSelectedClip() {
  const { project, sequence } = await activeContext();
  const selected = await selectedClips(sequence);
  if (!selected.length) throw new AppError("NO_CLIP_SELECTED");
  if (selected.length > 1) throw new AppError("ONE_CLIP_ONLY");
  const { clip, track } = selected[0];
  const inPoint = await clipOffset(clip), path = await clipFile(clip);
  if (!path) throw new AppError("CLIP_HAS_NO_FILE");
  const library = await openLibrary(project), entry = library.find(path);

  // Edited alone, the music would become another file and lose its ending.
  if (endingAfter(library, (await readAudioTracks(sequence)).flatMap((t) => t.clips), clip, path)) throw new AppError("HAS_ENDING");

  const neighbours = track.clips.filter((c) => c !== clip);
  const target = {
    project,
    sequence,
    library,
    track: track.index,
    name: (entry && entry.label) || clip.name,
    seen: plain(clip.name),
    start: clip.start,
    end: clip.end,
    // Where sample 0 of the render sits; differs from the clip's start after trims and padding.
    audioStart: clip.start,
    ...room(neighbours, clip),
  };

  if (entry) {
    const stereo = prepareTake(await loadStereo(entry.source, entry.range), entry.production);
    return { ...target, audioStart: clip.start - inPoint + (entry.lead || 0), stereo, entry, settings: { ...DEFAULT_CLIP, ...entry.settings, fx: { ...entry.settings.fx } } };
  }
  if (Math.abs((await clipSpeed(clip)) - 1) > 0.001) throw new AppError("CLIP_SPEED");
  const range = [inPoint, inPoint + (clip.end - clip.start)];
  const stereo = await loadStereo(path, range);
  return {
    ...target,
    stereo,
    entry: { kind: "edit", source: path, range, sync: "start", label: clip.name },
    settings: { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0, fx: {} },
  };
}

/** Names come with or without their ending, depending on the program. */
const plain = (name) => name.replace(/\.wav$/i, "");

/**
 * The opened clip as it is on the timeline now. The user may have moved it, or
 * changed the order around it; an edit must never land on something else.
 */
async function present(clip) {
  const all = (await readAudioTracks(clip.sequence)).flatMap((t) => t.clips.map((c) => ({ start: c.start, end: c.end, track: t.index, name: plain(c.name) }))).filter((c) => c.name === clip.seen);
  const near = (a, b) => Math.abs(a - b) < 0.002, same = all.filter((c) => near(c.start, clip.start) && near(c.end, clip.end)), long = all.filter((c) => near(c.end - c.start, clip.end - clip.start));
  const now = same.find((c) => c.track === clip.track) || (same.length === 1 ? same[0] : null) || (!same.length && long.length === 1 ? long[0] : null);
  if (!now) throw new AppError("CLIP_CHANGED");
  if (now.track === clip.track && near(now.start, clip.start)) return clip;
  const neighbours = (await readAudioTracks(clip.sequence)).find((t) => t.index === now.track).clips.filter((c) => !near(c.start, now.start));
  return { ...clip, track: now.track, start: now.start, end: now.end, audioStart: clip.audioStart + now.start - clip.start, ...room(neighbours, now) };
}
const room = (neighbours, clip) => ({
  previousEnd: Math.max(0, ...neighbours.filter((c) => c.end <= clip.start + 0.001).map((c) => c.end)),
  nextStart: Math.min(Infinity, ...neighbours.filter((c) => c.start >= clip.end - 0.001).map((c) => c.start)),
});

async function loadStereo(path, range) {
  let audio;
  try {
    audio = decodeAudio(await readBytes(path));
  } catch (error) {
    throw new AppError(/UNSUPPORTED|Invalid|encoding/.test(error.message) ? "UNSUPPORTED_AUDIO" : "FILE_MISSING", path);
  }
  const stereo = toStereo48k(audio);
  return range ? stereo.map((c) => c.slice(Math.round(range[0] * RATE), Math.round(range[1] * RATE))) : stereo;
}

export function renderEdit(clip, settings) {
  const normalize = clip.entry.normalize ?? settings.normalize ?? null;
  const inFile = clip.entry.timelineFades ? { fadeIn: 0.004, fadeOut: 0.02 } : {};
  return renderClip(clip.stereo, { ...settings, normalize, ...inFile }, presetFx(settings.preset), productionOptions(clip.entry.production, clip.entry.loop)).channels;
}

const passageOf = (clip) => clip.entry.production && clip.entry.production.passage;

/** What the clip will sound like on the timeline, with the fades that are drawn there. */
export function hearEdit(clip, settings) {
  const channels = renderEdit(clip, settings);
  return clip.entry.timelineFades ? withFades(channels, fadePoints({ fadeIn: settings.fadeIn, fadeOut: settings.fadeOut, from: 0, length: channels[0].length / RATE })) : channels;
}

/** Where the synced moment of the recording lands inside a render made with these settings. */
function moment(clip, settings) {
  const sync = clip.entry.sync || "start";
  if (sync === "start") return 0;
  clip.marks = clip.marks || { ...landmarks(clip.stereo), ...(passageOf(clip) ? { peak: passageOf(clip).lead } : clip.entry.moment ? { peak: climax(clip.stereo, clip.entry.moment) } : {}) };
  return mapMoment(sync === "peak" ? clip.marks.peak : clip.marks.end, clip.stereo[0].length / RATE, settings, presetFx(settings.preset));
}

/** Render with new settings and swap the clip in place, keeping its hit on the same moment. */
export async function applyToClip(opened, settings) {
  const clip = await present(opened);
  const channels = renderEdit(clip, settings), wanted = clip.audioStart + moment(clip, clip.settings) - moment(clip, settings);
  // Cover the old clip completely, but never reach into its neighbours.
  const { fps } = await frameClock(clip.sequence);
  const from = Math.max(clip.previousEnd, Math.floor(Math.min(clip.start, wanted) * fps + 1e-3) / fps);
  const to = Math.min(Math.floor(clip.nextStart * fps + 1e-3) / fps, Math.max(clip.end, wanted + channels[0].length / RATE));
  const length = Math.max(1, Math.round((to - from) * RATE)), shift = Math.round((wanted - from) * RATE);
  const out = channels.map((c) => {
    const x = new Float32Array(length), part = shift < 0 ? c.subarray(-shift) : c;
    x.set(part.subarray(0, Math.max(0, length - Math.max(0, shift))), Math.max(0, shift));
    return x;
  });
  if (wanted + channels[0].length / RATE > to + 0.001) fadeTail(out, 0.12);

  const path = await clip.library.clipPath(clipName(clip.entry.kind, clip.entry.label || ""));
  await writeBytes(path, encodeWav({ sampleRate: RATE, channels: alignToFrames(out, from, fps).channels }));
  const entry = { ...clip.entry, settings, lead: wanted - from, ...(clip.entry.kind === "edit" ? {} : { placed: clip.entry.placed || clip.entry.settings }) };
  clip.library.remember(path, entry);
  await clip.library.save();
  const fade = clip.entry.timelineFades ? { path, fadeIn: settings.fadeIn, fadeOut: settings.fadeOut, from: Math.max(0, wanted - from), length: to - from } : null;
  // After Effects draws the fades in the same undo step; Premiere can only do it afterwards.
  const drawn = await replaceOnTrack(clip.project, clip.sequence, { path, frame: Math.round(from * fps), track: clip.track, start: clip.start, fade });
  if (fade && !drawn) await setFades(clip.project, clip.sequence, [fade]);
  // Later edits start from what is now on the timeline.
  const seen = plain(basename(path)), placed = (await readAudioTracks(clip.sequence)).flatMap((t) => t.clips.map((c) => ({ start: c.start, end: c.end, track: t.index, name: plain(c.name) }))).find((c) => c.name === seen);
  return { ...clip, seen, start: from, end: to, ...(placed ? { start: placed.start, end: placed.end, track: placed.track } : {}), audioStart: wanted, entry, settings };
}

/** A sound of the plugin goes back to how it was placed; a file of the user's to how it was. */
export function resetSettings({ entry }) {
  if (entry.kind !== "sfx") return { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0 };
  const { settings: s } = entry;
  return entry.placed ? { ...DEFAULT_CLIP, ...entry.placed } : { ...DEFAULT_CLIP, trimStart: s.trimStart, gain: s.gain, pan: s.pan, panEnd: s.panEnd, fadeIn: s.fadeIn, fadeOut: s.fadeOut };
}

function fadeTail(channels, length) {
  const n = Math.min(channels[0].length, Math.round(length * RATE));
  for (const c of channels) for (let i = 0; i < n; i++) c[c.length - 1 - i] *= i / n;
}
