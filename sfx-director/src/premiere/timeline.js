import { AppError } from "../services/errors.js";
import { cleanPath } from "../services/files.js";
import { ppro } from "../services/host.js";
import { log } from "../services/log.js";

const CLIP = 1, TRANSITION = 2; // Constants.TrackItemType

export async function activeContext() {
  const project = await ppro().Project.getActiveProject();
  if (!project) throw new AppError("NO_PROJECT");
  const sequence = await project.getActiveSequence();
  if (!sequence) throw new AppError("NO_SEQUENCE");
  return { project, sequence };
}

/**
 * Run undoable edits. Actions are created inside the lock and transaction,
 * which Premiere requires from 26.3 on and accepts before that.
 */
export function transaction(project, label, build) {
  let ok = false;
  project.lockedAccess(() => {
    ok = project.executeTransaction((compound) => build((action) => compound.addAction(action)), label);
  });
  log("premiere", label, ok ? "committed" : "rejected");
  if (!ok) throw new AppError("PREMIERE_REJECTED", label);
}

export const seconds = (tick) => (tick ? Number(tick.seconds) : 0);
export const tick = (s) => ppro().TickTime.createWithSeconds(s);

/** Exact time of a frame. Seconds alone can round to the frame next to it. */
export async function frameClock(sequence) {
  const rate = await (await sequence.getSettings()).getVideoFrameRate(), api = ppro().TickTime;
  return {
    fps: Number(rate.value),
    at: (frame) => (typeof api.createWithFrameAndFrameRate === "function" ? api.createWithFrameAndFrameRate(frame, rate) : tick(frame / Number(rate.value))),
  };
}

async function readTrack(track, index, type) {
  const items = track.getTrackItems(type, false) || [];
  return Promise.all(
    items.map(async (item) => ({
      item,
      track: index,
      name: (await item.getName()) || "",
      start: seconds(await item.getStartTime()),
      end: seconds(await item.getEndTime()),
    })),
  );
}

export async function readAudioTracks(sequence) {
  const out = [];
  for (let i = 0, n = await sequence.getAudioTrackCount(); i < n; i++) {
    const track = await sequence.getAudioTrack(i);
    out.push({ index: i, name: track.name || `A${i + 1}`, track, clips: await readTrack(track, i, CLIP) });
  }
  return out;
}

/** Where in its file a clip begins, in seconds. */
export const clipOffset = async (clip) => seconds(await clip.item.getInPoint());

/** The audio clips the user has selected, with the file each one plays. */
export async function selectedClips(sequence) {
  const out = [];
  for (const track of await readAudioTracks(sequence)) for (const clip of track.clips) if (await clip.item.getIsSelected()) out.push({ clip, track });
  return out;
}
export async function clipFile(clip) {
  const source = ppro().ClipProjectItem.cast(await clip.item.getProjectItem());
  return source ? cleanPath(await source.getMediaFilePath()) : "";
}
/** Playing speed, 1 when unchanged. */
export async function clipSpeed(clip) {
  const speed = Number(await clip.item.getSpeed());
  return !Number.isFinite(speed) || speed <= 0 || Math.abs(speed - 100) < 0.1 ? 1 : speed;
}

/** Everything the planner needs to know about the active sequence. */
export async function readTimeline() {
  const { project, sequence } = await activeContext();
  const settings = await sequence.getSettings();
  const fps = Number((await settings.getVideoFrameRate()).value);
  const size = await sequence.getFrameSize();
  const end = seconds(await sequence.getEndTime());
  if (!(end > 0.2) || !(fps > 0)) throw new AppError("EMPTY_SEQUENCE");
  let inPoint = seconds(await sequence.getInPoint()), outPoint = seconds(await sequence.getOutPoint());
  // Unset points come back as negative or zero-length ranges.
  const hasRange = Number.isFinite(inPoint) && Number.isFinite(outPoint) && inPoint >= 0 && outPoint > inPoint + 0.2 && (inPoint > 0.01 || outPoint < end - 0.05);
  if (!hasRange) {
    inPoint = 0;
    outPoint = end;
  }

  const video = [], transitions = [];
  for (let i = 0, n = await sequence.getVideoTrackCount(); i < n; i++) {
    const track = await sequence.getVideoTrack(i);
    video.push(...(await readTrack(track, i, CLIP)));
    try {
      transitions.push(...(await readTrack(track, i, TRANSITION)));
    } catch {
      // Some builds cannot describe transition items; the frame scan still finds them.
    }
  }
  const audio = await readAudioTracks(sequence);
  return {
    project,
    sequence,
    name: sequence.name,
    fps,
    width: Number(size.width),
    height: Number(size.height),
    duration: end,
    inPoint,
    outPoint: Math.min(outPoint, end),
    hasRange,
    clips: strip(video),
    transitions: strip(transitions),
    audio,
  };
}
const strip = (items) => items.map(({ name, start, end, track }) => ({ name, start, end, track })).sort((a, b) => a.start - b.start);

/** Edit points on the video tracks, as frame numbers. */
export function editPoints(timeline) {
  const out = [];
  for (const c of timeline.clips) {
    out.push({ frame: Math.round(c.start * timeline.fps), name: c.name, kind: "in" });
    out.push({ frame: Math.round(c.end * timeline.fps), name: c.name, kind: "out" });
  }
  return out;
}

const VOICE = /voice|vocal|dialog|speech|narrat|\bvo\b|تعليق|صوت|حوار/i;

/** Tracks that probably carry speech; the user confirms the choice. */
export function guessVoiceTracks(audio) {
  return audio.filter((t) => VOICE.test(t.name) || t.clips.some((c) => VOICE.test(c.name) || c.transcribed)).map((t) => t.index);
}

/** Mark clips that have a transcript, where this Premiere version can tell. */
export async function markTranscripts(audio) {
  const api = ppro().Transcript;
  if (!api || typeof api.hasTranscript !== "function") return;
  for (const track of audio) {
    for (const clip of track.clips) {
      try {
        const source = ppro().ClipProjectItem.cast(await clip.item.getProjectItem());
        clip.source = source;
        clip.transcribed = !!source && api.hasTranscript(source);
      } catch {
        clip.transcribed = false;
      }
    }
  }
}

/** Speech ranges in sequence time: from the transcript when there is one, else the whole clip. */
export async function speechRanges(audio, voiceTracks) {
  const out = [];
  for (const track of audio.filter((t) => voiceTracks.includes(t.index))) {
    for (const clip of track.clips) {
      const fromTranscript = clip.transcribed ? await transcriptRanges(clip).catch(() => null) : null;
      if (fromTranscript && fromTranscript.length) out.push(...fromTranscript);
      else out.push({ start: clip.start, end: clip.end, text: "" });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

async function transcriptRanges(clip) {
  const data = JSON.parse(await ppro().Transcript.exportToJSON(clip.source));
  const inPoint = seconds(await clip.item.getInPoint()), speed = Number(await clip.item.getSpeed()) || 1;
  const out = [];
  for (const segment of data.segments || []) {
    const words = (segment.words || []).filter((w) => w.type !== "punctuation");
    const start = clip.start + (segment.start - inPoint) / speed, end = start + segment.duration / speed;
    if (end <= clip.start || start >= clip.end) continue;
    out.push({ start: Math.max(clip.start, start), end: Math.min(clip.end, end), text: words.map((w) => w.text).join(" ").slice(0, 300) });
  }
  return out;
}

export async function movePlayhead(time) {
  const { sequence } = await activeContext();
  await sequence.setPlayerPosition(tick(Math.max(0, time)));
}
