import { scanTimeline, selectKeyframes } from "./core/analysis.js";
import { decodeAudio } from "./core/decode.js";
import { DEFAULT_CLIP, RATE, toStereo48k } from "./core/dsp.js";
import { LEVELS } from "./core/levels.js";
import { buildMusic, packTracks, renderSfx } from "./core/mix.js";
import { generationJobs, mergePlans, normalizePlan, splitWindows } from "./core/plan.js";
import { encodeWav } from "./core/wav.js";
import { FrameExporter } from "./premiere/frames.js";
import { clipName, openLibrary } from "./premiere/library.js";
import { addMarkers, placeClips, removeOurs } from "./premiere/place.js";
import { editPoints, guessVoiceTracks, markTranscripts, readTimeline, speechRanges } from "./premiere/timeline.js";
import { planWithApi } from "./services/claude-api.js";
import { commandFor, waitForPlan, writeJob } from "./services/claude-code.js";
import { generateMusic, generateSfx, getBalance } from "./services/elevenlabs.js";
import { AppError } from "./services/errors.js";
import { readBytes, writeBytes } from "./services/files.js";

/**
 * One analyse-plan-generate-place run. `report(stage, fraction, data)` feeds
 * the progress display; `isCancelled()` is checked between every step.
 */
export class Session {
  constructor({ settings, keys, report, isCancelled }) {
    Object.assign(this, { settings, keys, report, isCancelled });
  }

  check() {
    if (this.isCancelled()) throw new AppError("CANCELLED");
  }

  /** Read the timeline. Returns it with a guess at which tracks carry speech. */
  static async inspect() {
    const timeline = await readTimeline();
    await markTranscripts(timeline.audio);
    return { timeline, voiceTracks: guessVoiceTracks(timeline.audio) };
  }

  async analyse({ timeline, voiceTracks, notes }) {
    const { settings } = this, { fps } = timeline;
    this.timeline = timeline;
    const range = settings.scope === "inout" && timeline.hasRange ? [timeline.inPoint, timeline.outPoint] : [0, timeline.duration];
    this.range = { start: range[0], end: range[1] };
    this.speech = (await speechRanges(timeline.audio, voiceTracks)).filter((s) => s.end > range[0] && s.start < range[1]);

    const exporter = new FrameExporter(timeline);
    await exporter.prepare();
    const startFrame = Math.round(range[0] * fps), endFrame = Math.max(startFrame + 2, Math.floor(range[1] * fps + 1e-3));
    this.report("scan", 0);
    const scan = await scanTimeline({
      getSignature: (f) => exporter.signature(f),
      fps,
      startFrame,
      endFrame,
      density: settings.density,
      edits: editPoints(timeline),
      isCancelled: this.isCancelled,
      onProgress: (p) => this.report("scan", p),
    });
    this.scan = scan;

    const level = settings.level, windows = settings.planner === "api" ? splitWindows(scan.events, range[0], range[1], level) : [this.range];
    this.jobs = [];
    this.report("frames", 0, { events: scan.events.length });
    for (const [i, w] of windows.entries()) {
      const events = scan.events.filter((e) => e.time >= w.start - 1e-6 && (e.time < w.end || i === windows.length - 1));
      // One Claude Code job covers the whole range, so its frame budget grows with the length.
      const share = Math.max(1, (w.end - w.start) / LEVELS[level].windowSeconds);
      const budget = Math.min(300, Math.round(LEVELS[level].framesPerWindow * share));
      const frames = selectKeyframes({ events, fps, startFrame: Math.round(w.start * fps), endFrame: Math.max(Math.round(w.start * fps) + 2, Math.floor(w.end * fps + 1e-3)), budget });
      for (const [k, frame] of frames.entries()) {
        this.check();
        frame.path = await exporter.picture(frame.frame);
        this.report("frames", (i + k / frames.length) / windows.length);
      }
      const inside = (c) => c.end > w.start && c.start < w.end;
      this.jobs.push({
        level,
        style: settings.style,
        language: settings.language,
        notes,
        sequence: timeline.name,
        width: timeline.width,
        height: timeline.height,
        fps: Math.round(fps * 1000) / 1000,
        start: w.start,
        end: w.end,
        events,
        energy: scan.energy.slice(Math.floor(w.start - range[0]), Math.max(1, Math.ceil(w.end - range[0]))),
        clips: timeline.clips.filter(inside),
        audio: timeline.audio.flatMap((t) => t.clips).filter(inside),
        speech: this.speech.filter(inside),
        frames,
      });
    }
    return { events: scan.events, frames: this.jobs.reduce((n, j) => n + j.frames.length, 0), frameSize: exporter.planSize, windows: windows.length };
  }

  context(job) {
    return { level: job.level, start: job.start, end: job.end, fps: this.timeline.fps, events: job.events, speech: job.speech };
  }

  async plan() {
    const { settings } = this;
    this.report("plan", 0);
    if (settings.planner === "code") {
      const job = this.jobs[0], jobId = `job-${Date.now().toString(36)}`;
      const root = await writeJob(jobId, job);
      this.report("waiting", 0, { root, command: commandFor(root) });
      const plan = await waitForPlan(jobId, (raw) => normalizePlan(raw, this.context(job)), {
        isCancelled: this.isCancelled,
        onRejected: (error) => this.report("waiting", 0, { root, command: commandFor(root), rejected: error.message }),
      });
      return mergePlans([plan], settings.level);
    }
    const plans = [];
    let previous = "";
    this.usage = { input: 0, output: 0 };
    for (const [i, job] of this.jobs.entries()) {
      this.check();
      this.report("plan", i / this.jobs.length, { part: i + 1, parts: this.jobs.length });
      const { plan: raw, usage } = await planWithApi({ ...job, previous }, {
        key: this.keys.claude,
        model: settings.claudeModel,
        effort: settings.claudeEffort,
        isCancelled: this.isCancelled,
      });
      this.usage.input += (usage.input_tokens || 0) + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0);
      this.usage.output += usage.output_tokens || 0;
      const plan = normalizePlan(raw, this.context(job));
      plans.push(plan);
      const palette = [...new Set(plan.sfx.map((s) => s.reuseKey))].slice(0, 12).join(", ");
      previous = `${plan.summary} Sound palette: ${palette}.${plan.music.length ? ` The music ended with: ${plan.music[plan.music.length - 1].styles.join(", ")}.` : ""}`;
    }
    return mergePlans(plans, settings.level);
  }

  /** Generate every enabled sound and the music. Audio is kept on the plan items for review. */
  async generate(plan) {
    const { settings, keys } = this;
    this.library = await openLibrary(this.timeline.project);
    const before = await getBalance(keys.eleven);
    const jobs = generationJobs(plan.sfx), failed = [];
    const options = { settings, cacheDir: this.library.cacheDir, isCancelled: this.isCancelled };
    let done = 0, seconds = 0;
    this.report("sfx", 0, { count: jobs.length });
    const work = jobs.slice();
    const worker = async () => {
      for (let job = work.shift(); job; job = work.shift()) {
        this.check();
        try {
          await this.fillJob(job, options);
          if (job.fresh) seconds += job.seconds;
        } catch (error) {
          // One bad sound must not lose the rest, but account problems affect all of them.
          if (["CANCELLED", "ELEVEN_KEY", "ELEVEN_QUOTA", "ELEVEN_PERMISSION", "ELEVEN_FORMAT", "NETWORK"].includes(error.code)) {
            work.length = 0;
            throw error;
          }
          for (const item of job.items) item.error = error.code || error.message;
          failed.push({ prompt: job.prompt, error });
        }
        this.report("sfx", ++done / jobs.length, { count: jobs.length });
      }
    };
    // Two at a time: within the concurrency limit of every ElevenLabs plan.
    await Promise.all([worker(), worker()]);

    let musicSeconds = 0;
    if (plan.music.length) musicSeconds = await this.fetchMusic(plan, options);
    const after = before && (await getBalance(keys.eleven).catch(() => null));
    const spent = before && after ? Math.max(0, after.used - before.used) : null;
    const learned = {};
    if (spent && seconds && !musicSeconds) learned.sfxCreditsPerSecond = spent / seconds;
    if (spent && musicSeconds && !seconds) learned.musicCreditsPerSecond = spent / musicSeconds;
    return { failed, spent, balance: after, learned };
  }

  async fillJob(job, options) {
    const { path, bytes, fresh } = await generateSfx(this.keys.eleven, { ...job, variation: job.items[0].variation || 0 }, options);
    const stereo = toStereo48k(decodeAudio(bytes));
    job.fresh = fresh;
    for (const item of job.items) {
      item.audio = stereo;
      item.source = path;
      item.error = null;
    }
  }

  /** A new take of one sound, requested by the user during review. */
  async regenerate(item) {
    item.variation = (item.variation || 0) + 1;
    this.library = this.library || (await openLibrary(this.timeline.project));
    const [job] = generationJobs([{ ...item, enabled: true }]);
    job.items = [item];
    await this.fillJob(job, { settings: this.settings, cacheDir: this.library.cacheDir, isCancelled: () => false });
  }

  async fetchMusic(plan, options) {
    const { settings, keys } = this, own = plan.music.filter((m) => m.file);
    this.music = {};
    let seconds = 0;
    const load = async (path) => toStereo48k(decodeAudio(await readBytes(path)));
    if (settings.musicSource === "files") {
      if (!own.length) throw new AppError("MUSIC_NO_FILES");
      let last = null;
      for (const m of plan.music) {
        // A section without its own file continues the previous one.
        last = m.file || last || own[0].file;
        this.music[m.id] = await load(last);
      }
      return 0;
    }
    const add = (r, length) => {
      if (r.fresh) seconds += length;
      return toStereo48k(decodeAudio(r.bytes));
    };
    const generated = plan.music.filter((m) => !m.file);
    if (settings.musicShape === "score" && !own.length) {
      this.report("music", 0, { count: 1 });
      this.music.score = add(await generateMusic(keys.eleven, plan.music, options), plan.music[plan.music.length - 1].end - plan.music[0].start);
    } else {
      for (const m of own) this.music[m.id] = await load(m.file);
      for (const [i, m] of generated.entries()) {
        this.check();
        this.report("music", i / generated.length, { count: generated.length });
        // Extra length gives the crossfades real music instead of a loop.
        const length = m.end - m.start + 3;
        this.music[m.id] = add(await generateMusic(keys.eleven, [{ ...m, end: m.start + length }], options), length);
      }
    }
    this.report("music", 1);
    return seconds;
  }

  render(item) {
    return renderSfx(item.audio, item, { rangeStart: 0 });
  }

  /** Render everything with its current settings and put it on the timeline. */
  async place(plan) {
    const { settings, timeline, range } = this, { project, sequence } = timeline;
    const sounds = plan.sfx.filter((s) => s.enabled && s.audio), clips = [], frame = 1 / timeline.fps;
    this.report("place", 0);
    for (const [i, item] of sounds.entries()) {
      this.check();
      const r = this.render(item), path = await this.library.clipPath(clipName("sfx", item.reuseKey));
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: r.channels }));
      this.library.remember(path, {
        kind: "sfx", source: item.source, settings: r.settings, normalize: -1, sync: item.sync, lead: r.lead, loop: r.loop,
        label: item.label, prompt: item.prompt,
      });
      clips.push({ path, start: r.start, duration: r.duration + frame, item });
      this.report("place", (i / sounds.length) * 0.7);
    }
    const lanes = packTracks(clips), sfxLanes = lanes.length ? Math.max(...lanes.map((c) => c.lane)) + 1 : 0;

    const musicClips = plan.music.length && this.music ? buildMusic(plan.music, this.music, { speech: this.speech, duckDb: settings.duckDb }) : [];
    for (const m of musicClips) {
      const path = await this.library.clipPath(clipName("music", m.id));
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: m.channels }));
      this.library.remember(path, { kind: "music", source: path, settings: { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0 }, sync: "start", label: m.id });
      lanes.push({ path, start: m.start, duration: m.duration, lane: sfxLanes + m.track });
    }
    if (!lanes.length) throw new AppError("NOTHING_TO_PLACE");
    // The registry is written first: a clip on the timeline must always be known.
    await this.library.save();
    this.report("place", 0.8);
    await placeClips(project, sequence, lanes, (lane) => (lane < sfxLanes ? `SFX ${lane + 1}` : `Music ${lane - sfxLanes + 1}`));
    if (settings.addMarkers && sounds.length) await addMarkers(project, sequence, sounds);
    this.report("place", 1);
    return { sounds: sounds.length, music: musicClips.length, range };
  }
}

/** Remove what earlier runs placed, for a clean second attempt. */
export async function removeEarlier(timeline) {
  return removeOurs(timeline.project, timeline.sequence, await openLibrary(timeline.project), ["sfx", "music"]);
}

/** Credits needed for the enabled items, using this account's own measured rate when known. */
export function estimateCredits(plan, settings) {
  const jobs = generationJobs(plan.sfx), sfxSeconds = jobs.reduce((s, j) => s + j.seconds, 0);
  const generated = settings.musicSource === "elevenlabs" ? plan.music.filter((m) => !m.file) : [];
  const musicSeconds = generated.reduce((s, m) => s + m.end - m.start, 0);
  return {
    sounds: jobs.length,
    sfxSeconds,
    musicSeconds,
    measured: !!settings.sfxCreditsPerSecond,
    // 20 per second is the published API figure at the time of writing; it is replaced after the first run.
    sfxCredits: Math.round(sfxSeconds * (settings.sfxCreditsPerSecond || 20)),
    musicCredits: musicSeconds && settings.musicCreditsPerSecond ? Math.round(musicSeconds * settings.musicCreditsPerSecond) : null,
  };
}
