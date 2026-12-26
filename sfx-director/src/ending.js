import { castSounds } from "./core/casting.js";
import { craftPrompt, influenceFor } from "./core/craft.js";
import { decodeAudio } from "./core/decode.js";
import { DEFAULT_CLIP, RATE, toStereo48k } from "./core/dsp.js";
import { LENGTHS, NEEDS_SOUND, beatOf, buildEnding, nearestNote, suggest } from "./core/ending.js";
import { alignToFrames } from "./core/mix.js";
import { encodeWav } from "./core/wav.js";
import { generateSfx } from "./services/elevenlabs.js";
import { AppError } from "./services/errors.js";
import { basename, readBytes, writeBytes } from "./services/files.js";
import { clipName, openLibrary } from "./services/registry.js";
import { hearFor, openSounds } from "./services/sound-index.js";
import { LENGTHENS, bringBack, joinEnding, playhead, roomAfter } from "./premiere/ending.js";
import { activeContext, clipFile, clipOffset, clipSpeed, frameClock, guessVoiceTracks, readAudioTracks, selectedClips } from "./premiere/timeline.js";

const BEFORE = 16, AFTER = 6, near = (a, b) => Math.abs(a - b) < 0.06;
const entryOf = (library, clip) => library.find(clip.name) || library.find(`${clip.name}.wav`);
const isEnding = (library, clip) => { const e = entryOf(library, clip); return e && e.ending ? e : null; };

/** The ending from here that belongs to a clip, or null. Layers can be moved apart: a single ending of a single piece still belongs to it. */
export const endingAfter = (library, clips, clip, file) => {
  const ours = clips.filter((c) => { const e = isEnding(library, c); return e && basename(e.ending.file) === basename(file); });
  return ours.find((c) => near(c.start, clip.end)) || (LENGTHENS && ours.length === 1 && clips.filter((c) => c.name === clip.name).length === 1 ? ours[0] : null);
};
/** Where the recording of a clip begins on the timeline: it moves with the music and stays when an edge is cut. */
const anchorOf = async (clip) => clip.start - (await clipOffset(clip));

/** The clip to end: the selected one, or the only long piece under the playhead. */
async function findClip(sequence, library, head, again) {
  if (again) {
    // The same piece, or the only one left when it was moved.
    const same = (await readAudioTracks(sequence)).flatMap((t) => t.clips).filter((c) => c.name === again.name), there = same.find((c) => near(c.start, again.clip.start)) || (same.length === 1 && same[0]);
    if (there) return there;
  }
  const selected = (await selectedClips(sequence)).map((s) => s.clip);
  // A piece and its ending selected together mean the same as one of them.
  if (selected.length === 2 && selected.some((c) => isEnding(library, c))) return selected.find((c) => isEnding(library, c));
  if (selected.length > 1) throw new AppError("ONE_CLIP_ONLY");
  if (selected.length) return selected[0];
  const tracks = await readAudioTracks(sequence), voice = guessVoiceTracks(tracks), under = tracks.filter((t) => !voice.includes(t.index)).flatMap((t) => t.clips).filter((c) => c.start <= head && c.end > head && c.end - c.start >= 8);
  if (under.length !== 1) throw new AppError("NO_MUSIC_SELECTED");
  return under[0];
}

/**
 * Open the music to be ended. When it has an ending from here already, that one
 * is replaced later. `keep` holds on to the stop of `again`, wherever the playhead is.
 */
export async function loadMusic({ where = "playhead", snap = true, again, keep = false } = {}) {
  const { project, sequence } = await activeContext(), library = await openLibrary(project), head = await playhead(sequence), found = await findClip(sequence, library, head, again);
  const all = (await readAudioTracks(sequence)).flatMap((t) => t.clips);
  let clip = found, old = null, entry = isEnding(library, found);
  if (entry) {
    old = found;
    clip = null;
    for (const c of all) if (!clip && c !== found && near(c.end, found.start) && basename(await clipFile(c)) === basename(entry.ending.file)) clip = c;
    const pieces = [];
    if (!clip && LENGTHENS) for (const c of all) if (c !== found && !isEnding(library, c) && basename(await clipFile(c)) === basename(entry.ending.file)) pieces.push(c);
    if (pieces.length === 1) clip = pieces[0];
    if (!clip) throw new AppError("ENDING_ALONE");
  } else {
    old = endingAfter(library, all, clip, await clipFile(clip));
    entry = old && isEnding(library, old);
  }
  const path = await clipFile(clip), offset = await clipOffset(clip), { fps } = await frameClock(sequence), anchor = await anchorOf(clip);
  // What was noted when the ending was made moves along with the music.
  const byNow = (then) => (then === undefined || Math.abs(anchor - then) < 0.5 / fps ? 0 : anchor - then), moved = entry ? byNow(entry.ending.anchor) : 0, end = entry ? entry.ending.end + moved : clip.end;
  if (!path) throw new AppError("CLIP_HAS_NO_FILE");
  if (Math.abs((await clipSpeed(clip)) - 1) > 0.001) throw new AppError("CLIP_SPEED");
  const inside = head > clip.start + 0.5 && head < end - 0.02, kept = keep && again ? Math.min(end, again.wished + byNow(again.anchor)) : null;
  const wished = kept !== null ? kept : where === "playhead" && inside ? head : entry && where === "playhead" ? entry.ending.wished + moved : end;
  if (wished - clip.start < 0.5) throw new AppError("MUSIC_TOO_SHORT");

  let audio;
  try {
    audio = decodeAudio(await readBytes(path));
  } catch (error) {
    throw new AppError(/UNSUPPORTED|Invalid|encoding/.test(error.message) ? "UNSUPPORTED_AUDIO" : "FILE_MISSING", path);
  }
  // Only the part around the stop is converted: a whole song would take seconds.
  const stop = offset + wished - clip.start, first = Math.max(offset, Math.min(stop - BEFORE, old && !LENGTHENS ? offset + old.start - clip.start - 1 : stop)), rate = audio.sampleRate, length = audio.channels[0].length / rate;
  if (first >= length - 0.5) throw new AppError("MUSIC_TOO_SHORT");
  const a = Math.round(first * rate), stereo = toStereo48k({ sampleRate: rate, channels: audio.channels.map((c) => c.slice(a, Math.round(Math.min(length, stop + AFTER) * rate))) });
  const begins = clip.start + (a / rate - offset), wish = wished - begins, note = snap ? nearestNote(stereo, wish) : null, usable = note !== null && note > 0.4 && begins + note <= end + 0.001, at = usable ? note : wish;
  const before = stereo.map((c) => c.subarray(Math.max(0, Math.round((at - 12) * RATE)), Math.round(at * RATE)));
  return {
    project, sequence, library, clip, old, fps, end, anchor, snap, file: path, name: clip.name, stereo, begins, at,
    ours: (entryOf(library, clip) || {}).kind === "music",
    stop: begins + at, wished, onNote: usable, source: kept !== null ? again.source : where === "playhead" && inside ? "playhead" : "end",
    kind: entry ? entry.ending.kind : null, beat: beatOf(before), suggestion: suggest(stereo, at),
    room: old && !LENGTHENS && !moved ? entry.ending.room - (begins + at - entry.ending.at) : await roomAfter(sequence, { ...clip, end: old ? old.end : end }, begins + at),
  };
}

/**
 * The same music as it is on the timeline now. Between two presses the user may
 * have moved, cut or undone something, and an edit must never use the old places.
 */
export async function currentMusic(music) {
  const clips = (await readAudioTracks(music.sequence)).flatMap((t) => t.clips), same = (a) => clips.find((c) => c.name === a.name && c.track === a.track && Math.abs(c.start - a.start) < 0.001 && Math.abs(c.end - a.end) < 0.001);
  const clip = same(music.clip), old = music.old && same(music.old);
  if (clip && (music.old ? old : !endingAfter(music.library, clips, clip, music.file)) && Math.abs((await anchorOf(clip)) - music.anchor) < 0.001) return Object.assign(music, { clip, old: old || null });
  return loadMusic({ snap: music.snap, again: music, keep: true });
}

/** Seconds that make sense for this kind here. */
export const lengthRange = (music, kind) => { const [lo, hi, usual] = LENGTHS[kind], most = ["riser", "filter", "fade"].includes(kind) ? Math.max(lo, Math.min(hi, music.stop - music.clip.start - 0.4)) : hi; return [lo, most, Math.min(usual, most)]; };

const ASK = { riser: "slow cinematic riser, dark airy swell that climbs smoothly to one peak and stops", whoosh: "deep soft cinematic whoosh passing by, long dark airy tail", impact: "deep cinematic hit, soft low boom with a long dark reverb tail" };
/** Recordings beside the music: from the user's folder or ElevenLabs. Whatever is not found is made from the music. */
export async function gatherSounds(kind, from, { settings, keys, library, take = 0, seconds = 3, onProgress = () => {}, check = () => {} }) {
  const wanted = NEEDS_SOUND[kind], sounds = {}, names = [];
  if (!wanted || from === "music") return { sounds, names };
  const need = (category) => ({ category, gentle: true, passage: category !== "impact", lead: category === "riser" ? seconds : 1.1, tail: 1.1, duration: category === "riser" ? seconds + 0.5 : 3, importance: 10, time: 0 });
  if (from === "folder") {
    if (!settings.libraryFolder) throw new AppError("NO_SOUND_FOLDER");
    const index = await openSounds(settings.libraryFolder), seed = 7 + take * 13;
    await hearFor(index, Object.fromEntries(wanted.map((c) => [c, 2])), { seed, check, onProgress, budgetMs: 20000 });
    for (const category of wanted) {
      const item = need(category), skip = new Set(library.usedFiles());
      let files = index.files;
      // Every further take passes over the files the earlier ones used.
      for (let k = 0; k <= take; k++) {
        delete item.file;
        castSounds([item], files, { used: skip, seed });
        if (!item.file) break;
        if (k < take) files = files.filter((f) => f.path !== item.file);
      }
      if (!item.file) continue;
      const stereo = toStereo48k(decodeAudio(await readBytes(item.file)));
      sounds[category] = item.part ? stereo.map((c) => c.slice(Math.round(item.part[0] * RATE), Math.round(item.part[1] * RATE))) : stereo;
      names.push(item.label);
    }
  } else {
    if (!keys.eleven) throw new AppError("ELEVEN_KEY");
    for (const category of wanted) {
      check();
      const r = await generateSfx(keys.eleven, { prompt: craftPrompt(ASK[category], category, true, category !== "impact"), seconds: need(category).duration, variation: take, influence: influenceFor(settings.promptInfluence, category, true) }, { settings: { ...settings, audioFormat: settings.audioFormat === "auto" ? "mp3_44100_128" : settings.audioFormat }, cacheDir: library.cacheDir, isCancelled: () => false });
      sounds[category] = toStereo48k(decodeAudio(r.bytes));
    }
  }
  return { sounds, names };
}

/** Make the ending. `amount` is in percent. */
export function makeEnding(music, { kind, length, amount = 100, sounds = {} }) {
  const [lo, hi, usual] = lengthRange(music, kind), p = { kind, length: Math.max(lo, Math.min(hi, length || usual)), amount: amount / 100, onNote: music.onNote, beat: music.beat.seconds, sounds, most: music.stop - music.clip.start - 3 / music.fps, room: Math.max(0.3, music.room) };
  return { ...p, ...buildEnding({ stereo: music.stereo, at: music.at }, p) };
}

/** The last seconds of the music with the ending behind them, as they will sound together. */
export function hearEnding(music, made, before = 2.5) {
  const start = Math.max(0, Math.round((music.at - made.lead - before) * RATE)), joint = Math.round(music.at * RATE) - Math.round(made.lead * RATE);
  return made.channels.map((c, k) => { const y = new Float32Array(joint - start + c.length); y.set(music.stereo[k].subarray(start, joint)); y.set(c, joint - start); return y; });
}

/** Put it on the timeline in place of what followed. */
export async function applyEnding(music, made) {
  const { fps, begins, stereo } = music, joint = Math.round(music.at * RATE) - Math.round(made.lead * RATE), frameAt = (sample) => Math.floor((begins + sample / RATE) * fps + 1e-3), sampleAt = (frame) => Math.round((frame / fps - begins) * RATE);
  let frame = frameAt(joint);
  // An earlier ending is covered from where it began, so the music never has a gap.
  const covers = music.old && !LENGTHENS && Math.round(music.old.start * fps) <= frame;
  if (covers) frame = Math.round(music.old.start * fps);
  // The joint sits where the music is quietest nearby: decoders may differ by some samples there.
  const least = Math.max(Math.ceil(music.clip.start * fps) + 1, Math.ceil(begins * fps + 1e-3)), loudAt = (f) => { let s = 0; const m = sampleAt(f); for (let i = Math.max(0, m - 240); i < m + 240; i++) s += stereo[0][i] ** 2 + stereo[1][i] ** 2; return s; };
  let best = Math.max(least, frame);
  // The place of an earlier ending was chosen that way already; searching again would creep further back each time.
  if (!covers) for (let f = best; f >= Math.max(least, frame - Math.round(0.35 * fps)); f--) if (loudAt(f) < loudAt(best)) best = f;
  frame = best;
  const from = Math.max(0, sampleAt(frame)), skip = Math.max(0, from - joint), lead = Math.max(0, joint - from);
  const channels = made.channels.map((c, k) => { const y = new Float32Array(lead + c.length - skip); y.set(stereo[k].subarray(from, from + lead)); y.set(c.subarray(skip), lead); return y; });
  const path = await music.library.clipPath(clipName(music.ours ? "music" : "ending", `ending_${made.kind}`));
  await writeBytes(path, encodeWav({ sampleRate: RATE, channels: alignToFrames(channels, frame / fps, fps).channels }));
  // The registry is written first: a clip on the timeline must always be known.
  music.library.remember(path, {
    kind: music.ours ? "music" : "ending", label: `${made.kind} - ${music.name}`.slice(0, 60), source: path, sync: "start", settings: { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0 },
    ending: { kind: made.kind, length: made.length, file: music.file, anchor: music.anchor, end: music.end, at: music.stop, wished: music.wished, room: music.room === Infinity ? 1e6 : music.room },
  });
  await music.library.save();
  const result = await joinEnding(music.project, music.sequence, { clip: music.clip, path, frame, end: music.end, old: music.old });
  if (!result) throw new AppError("PLACE_INCOMPLETE", "0/1");
  return result;
}

/** The whole music again, as it was before. */
export async function removeEnding(music) {
  if (!music.old) return;
  if (!(await bringBack(music.project, music.sequence, { old: music.old, clip: music.clip, end: music.end }))) throw new AppError("RESTORE_BY_HAND");
}
