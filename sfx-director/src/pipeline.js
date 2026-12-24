import { scanTimeline } from "./core/analysis.js";
import { correctPrompt, influenceFor } from "./core/craft.js";
import { framesForShots, readFilm } from "./core/film.js";
import { isolate, listen, steepest } from "./core/listen.js";
import { decodeAudio } from "./core/decode.js";
import { DEFAULT_CLIP, RATE, applyGain, dbToGain, gainToDb, toStereo48k } from "./core/dsp.js";
import { LEVELS } from "./core/levels.js";
import { resolveDesign } from "./core/types.js";
import { shortlist, similarity } from "./core/bank.js";
import { matchLoudness } from "./core/loudness.js";
import { alignToFrames, buildMusic, packTracks, renderSfx, seatInMusic } from "./core/mix.js";
import { generationJobs, mergePlans, normalizePlan, splitWindows } from "./core/plan.js";
import { busGains, scoreTake } from "./core/production.js";
import { encodeWav } from "./core/wav.js";
import { FrameExporter } from "./premiere/frames.js";
import { clipName, openLibrary } from "./premiere/library.js";
import { addMarkers, placeClips, removeOurs } from "./premiere/place.js";
import { editPoints, guessVoiceTracks, markTranscripts, readTimeline, speechRanges } from "./premiere/timeline.js";
import { planWithApi } from "./services/claude-api.js";
import { commandFor, waitForPlan, writeJob } from "./services/claude-code.js";
import { bestFormat, generateMusic, generateSfx, getBalance } from "./services/elevenlabs.js";
import { hash } from "./services/bytes.js";
import { AppError } from "./services/errors.js";
import { basename, ensureDir, join, readBytes, writeBytes } from "./services/files.js";
import { listSounds, remember } from "./services/library.js";
import { sleep } from "./services/host.js";
import { log } from "./services/log.js";

/**
 * One analyse-plan-generate-place run. `report(stage, fraction, data)` feeds
 * the progress display; `isCancelled()` is checked between every step.
 */
export class Session {
  constructor({ settings, keys, report, isCancelled }) {
    this.settings = settings;
    this.keys = keys;
    this.isCancelled = isCancelled;
    let stage = "";
    this.report = (name, fraction, data) => {
      if (name !== stage) log("run", `Stage: ${(stage = name)}`);
      report(name, fraction, data);
    };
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
    this.design = resolveDesign(settings);
    const range = settings.scope === "inout" && timeline.hasRange ? [timeline.inPoint, timeline.outPoint] : [0, timeline.duration];
    this.range = { start: range[0], end: range[1] };
    this.speech = (await speechRanges(timeline.audio, voiceTracks)).filter((s) => s.end > range[0] && s.start < range[1]);

    this.sounds = new Map();
    if (settings.useLibrary) {
      // The Claude app can search a file of any size; an API request carries a varied selection.
      const all = await listSounds(settings.libraryFolder), offered = settings.planner === "code" ? all : shortlist(all, 600);
      for (const s of offered) this.sounds.set(s.id, s);
      log("library", `${offered.length} of ${all.length} stored sounds offered`);
    }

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
    const film = (this.film = await readFilm({ events: scan.events, samples: scan.samples, fps, start: range[0], end: range[1], pause: async () => { await sleep(0); this.check(); } }));
    log("film", `${film.shots.length} shots, ${film.looks} looks, ${film.turns.length} turns, ${film.pace}`, `typical ${film.typicalShot}s, motion ${film.motion}`);

    // Calm films need far fewer pictures a minute, so more of the story fits in one request.
    const level = settings.level, most = 100, wanted = framesForShots(film, scan.events, fps, Infinity), size = Math.max(LEVELS[level].windowSeconds, Math.min(300, (most / Math.max(1, wanted.length)) * (range[1] - range[0])));
    const windows = settings.planner === "api" ? splitWindows(film.turns.length ? film.turns.map((t) => ({ time: t.time, abrupt: true })) : scan.events, range[0], range[1], level, size) : [this.range];
    this.jobs = [];
    this.report("frames", 0, { events: scan.events.length });
    for (const [i, w] of windows.entries()) {
      const events = scan.events.filter((e) => e.time >= w.start - 1e-6 && (e.time < w.end || i === windows.length - 1));
      // One Claude Code job covers the whole range, so it may hold more pictures.
      const part = { ...film, shots: film.shots.filter((s) => s.end > w.start + 0.05 && s.start < w.end - 0.05) };
      const frames = framesForShots(part, events, fps, settings.planner === "api" ? most : 260).filter((f) => f.frame >= startFrame && f.frame < endFrame);
      for (const [k, frame] of frames.entries()) {
        this.check();
        frame.path = await exporter.picture(frame.frame);
        this.report("frames", (i + k / frames.length) / windows.length);
      }
      const inside = (c) => c.end > w.start && c.start < w.end;
      this.jobs.push({
        level,
        design: this.design,
        language: settings.language,
        notes: [this.design.brief, notes].filter(Boolean).join("\n"),
        sequence: timeline.name,
        width: timeline.width,
        height: timeline.height,
        fps: Math.round(fps * 1000) / 1000,
        start: w.start,
        end: w.end,
        events,
        film,
        energy: scan.energy.slice(Math.floor(w.start - range[0]), Math.max(1, Math.ceil(w.end - range[0]))),
        clips: timeline.clips.filter(inside),
        audio: timeline.audio.flatMap((t) => t.clips).filter(inside),
        speech: this.speech.filter(inside),
        library: [...this.sounds.values()],
        frames,
      });
    }
  }

  context(job) {
    return { level: job.level, design: this.design, start: job.start, end: job.end, fps: this.timeline.fps, events: job.events, film: this.film, speech: job.speech, language: job.language, library: this.sounds };
  }

  /** Catch exact or near-exact matches in the library that the planner did not pick. */
  matchLibrary(plan) {
    for (const item of plan.sfx) {
      if (item.libraryId) continue;
      let best = null;
      for (const s of this.sounds.values()) {
        const score = similarity(item.idea || item.prompt, s.description);
        if (score >= 0.85 && (!s.seconds || s.seconds >= item.duration * 0.6) && (!best || score > best.score)) best = { id: s.id, score };
      }
      if (best) item.libraryId = best.id;
    }
    return plan;
  }

  async plan() {
    const plan = this.matchLibrary(await this.makePlan());
    for (const d of plan.dropped || []) log("plan", `Left out: ${d.label}`, d.why);
    log("plan", `${plan.sfx.length} sounds, ${plan.sfx.filter((s) => s.libraryId).length} from the library, ${plan.music.length} music sections`);
    return plan;
  }

  async makePlan() {
    const { settings } = this;
    this.report("plan", 0);
    if (settings.planner === "code") {
      const job = this.jobs[0], jobId = `job-${Date.now().toString(36)}`;
      const root = await writeJob(jobId, job);
      this.report("waiting", 0, { root, command: commandFor(root) });
      const plan = await waitForPlan(jobId, (raw) => normalizePlan(raw, this.context(job)), {
        isCancelled: this.isCancelled,
        onRejected: (error) => log("plan", "Plan rejected", error.message) || this.report("waiting", 0, { root, command: commandFor(root), rejected: error.message }),
      });
      return mergePlans([plan], settings.level, this.design);
    }
    const plans = [];
    let previous = "";
    for (const [i, job] of this.jobs.entries()) {
      this.check();
      this.report("plan", i / this.jobs.length, { part: i + 1, parts: this.jobs.length });
      const raw = await planWithApi({ ...job, previous }, {
        key: this.keys.claude,
        model: settings.claudeModel,
        effort: settings.claudeEffort,
        isCancelled: this.isCancelled,
        check: settings.secondLook ? (draft) => normalizePlan(draft, this.context(job)).dropped : null,
        onReview: () => this.report("review", (i + 0.5) / this.jobs.length),
      });
      const plan = normalizePlan(raw, this.context(job));
      plans.push(plan);
      const palette = [...new Set(plan.sfx.map((s) => s.reuseKey))].slice(0, 12).join(", ");
      previous = `${plan.summary} Sound palette: ${palette}.${plan.music.length ? ` The music ended with: ${plan.music[plan.music.length - 1].styles.join(", ")}.` : ""}${plan.concept ? ` Concept: ${plan.concept}` : ""}${plan.score ? ` Score: ${plan.score.key}, ${plan.score.bpm} BPM, ${plan.score.palette.join(", ")}. Use exactly the same.` : ""}`;
    }
    return mergePlans(plans, settings.level, this.design);
  }

  /** Get audio for every enabled sound and the music. It is kept on the plan items for review. */
  async generate(plan) {
    const { settings, keys } = this;
    this.library = await openLibrary(this.timeline.project);
    const before = await getBalance(keys.eleven);
    this.format = settings.audioFormat === "auto" ? bestFormat(before && before.tier) : settings.audioFormat;

    // 1. What the user already has.
    const stored = plan.sfx.filter((s) => s.enabled && s.libraryId), own = stored.filter((s) => !s.audio);
    let reused = stored.length - own.length;
    for (const [i, item] of own.entries()) {
      this.check();
      this.report("library", i / own.length, { count: own.length });
      const sound = this.sounds.get(item.libraryId);
      try {
        await this.useFile(item, sound.path);
        reused++;
      } catch (error) {
        log("library", `Could not use ${sound && sound.path}`, error.message);
        item.libraryId = null; // generate it instead
      }
    }

    // 2. Everything else from ElevenLabs.
    this.heard = { checked: 0, again: 0, fixed: 0 };
    const takes = settings.bestOfTwo ? LEVELS[settings.level].takes || 1 : 1;
    const jobs = generationJobs(plan.sfx, takes), failed = [];
    let done = 0, seconds = 0;
    // Bad recordings are asked for again, within a limit that keeps the cost predictable.
    this.spare = Math.max(3, Math.ceil(jobs.length * 0.35));
    if (jobs.length) this.report("sfx", 0, { count: jobs.length });
    const work = jobs.slice();
    const worker = async () => {
      for (let job = work.shift(); job; job = work.shift()) {
        this.check();
        try {
          seconds += await this.fillJob(job);
        } catch (error) {
          // One bad sound must not lose the rest, but account problems affect all of them.
          if (["CANCELLED", "ELEVEN_KEY", "ELEVEN_QUOTA", "ELEVEN_PERMISSION", "ELEVEN_FORMAT", "NETWORK"].includes(error.code)) {
            work.length = 0;
            throw error;
          }
          log("sfx", `FAILED "${job.prompt.slice(0, 60)}"`, error.message);
          for (const item of job.items) item.error = error.code || error.message;
          failed.push({ prompt: job.prompt, error });
        }
        this.report("sfx", ++done / jobs.length, { count: jobs.length });
      }
    };
    // Two at a time: within the concurrency limit of every ElevenLabs plan.
    await Promise.all([worker(), worker()]);

    let musicSeconds = 0, between = null;
    if (plan.music.length) {
      // Read the balance between effects and music, so each one's real price is learned.
      if (before && seconds) between = await getBalance(keys.eleven).catch(() => null);
      musicSeconds = await this.fetchMusic(plan);
    }
    const after = before && (await getBalance(keys.eleven).catch(() => null));
    const spent = before && after ? Math.max(0, after.used - before.used) : null;
    const learned = {};
    const sfxSpent = between ? between.used - before.used : musicSeconds ? 0 : spent, musicSpent = spent - sfxSpent;
    if (seconds && sfxSpent > 0) learned.sfxCreditsPerSecond = sfxSpent / seconds;
    if (musicSeconds && musicSpent > 0 && (between || !seconds)) learned.musicCreditsPerSecond = musicSpent / musicSeconds;
    return { failed, spent, balance: after, learned, reused, heard: this.heard };
  }

  options() {
    return { settings: { ...this.settings, audioFormat: this.format || "mp3_44100_128" }, cacheDir: this.library.cacheDir, isCancelled: this.isCancelled };
  }

  /** One recording. When "auto" picked a format the plan turns out not to include, step down once. */
  async record(request) {
    try {
      return await generateSfx(this.keys.eleven, request, this.options());
    } catch (error) {
      if (error.code !== "ELEVEN_FORMAT" || this.settings.audioFormat !== "auto" || this.format === "mp3_44100_128") throw error;
      log("sfx", `${this.format} is not included in this plan`, "using mp3_44100_128");
      this.format = "mp3_44100_128";
      return generateSfx(this.keys.eleven, request, this.options());
    }
  }

  /** Record a job's takes, keep the best, and store it for later projects. Returns seconds paid for. */
  async fillJob(job) {
    const first = job.items[0], base = first.variation || 0, gentle = !!first.gentle, ask = { category: first.category, duration: job.seconds, gentle };
    let best = null, paid = 0, prompt = job.prompt, takes = job.takes;
    for (let take = 0; take < takes; take++) {
      this.check();
      const recording = await this.record({ prompt, seconds: job.seconds, loop: job.loop, variation: base + take * 100, influence: influenceFor(this.settings.promptInfluence, first.category, gentle) });
      if (recording.fresh) paid += job.seconds;
      const stereo = toStereo48k(decodeAudio(recording.bytes)), heard = listen(stereo, ask);
      const score = scoreTake(stereo, ask) - heard.reasons.length * 8 - (gentle ? Math.max(0, steepest(stereo) - 6) * 0.5 : 0);
      if (this.heard) this.heard.checked++;
      if (!best || score > best.score) best = { ...recording, stereo, score, heard };
      if (take === takes - 1 && !best.heard.ok && takes < job.takes + 2 && this.spare > 0) {
        // Say what was wrong and record it again.
        this.spare--;
        takes++;
        prompt = correctPrompt(job.prompt, heard.reasons);
        if (this.heard) this.heard.again++;
        log("listen", `Recorded again: "${job.prompt.slice(0, 50)}"`, heard.reasons.join(", "));
      }
    }
    // A short sound that came as a series is cut down to its best one.
    const only = isolate(best.stereo, first.category);
    if (this.heard && (only || (gentle && best.heard.rise > 9))) this.heard.fixed++;
    if (only) for (const item of job.items) Object.assign(item, only);
    for (const item of job.items) {
      item.audio = best.stereo;
      item.source = best.path;
      item.error = null;
    }
    await remember(best.bytes, { description: job.idea, seconds: best.stereo[0].length / RATE, category: first.category, source: "generated" }).catch((error) => log("library", "Could not store a sound", error.message));
    return paid;
  }

  /** Use an existing file for an item. It is copied beside the project, so the edit stays complete. */
  async useFile(item, path, { describe } = {}) {
    this.library = this.library || (await openLibrary(this.timeline.project));
    const bytes = await readBytes(path), stereo = toStereo48k(decodeAudio(bytes));
    // The path is part of the name: two folders can hold different files called "hit.wav".
    const copy = join(await ensureDir(this.library.cacheDir), `${hash(path).slice(0, 8)}_${basename(path).replace(/[^A-Za-z0-9._-]+/g, "_")}`);
    await writeBytes(copy, bytes);
    item.audio = stereo;
    item.source = copy;
    item.error = null;
    if (describe) item.libraryId = await remember(bytes, { description: describe, seconds: stereo[0].length / RATE, category: item.category, source: "elevenlabs-library" });
  }

  /** A new take of one sound, requested by the user during review. */
  async regenerate(item) {
    item.variation = (item.variation || 0) + 1;
    item.libraryId = null;
    // Cuts made for the previous take do not fit the new one.
    delete item.trimStart;
    delete item.trimEnd;
    this.spare = 1;
    this.library = this.library || (await openLibrary(this.timeline.project));
    const [job] = generationJobs([{ ...item, enabled: true }]);
    job.items = [item];
    await this.fillJob(job);
  }

  async fetchMusic(plan) {
    const options = { ...this.options(), variation: this.musicTake || 0 }, { settings, keys } = this, own = plan.music.filter((m) => m.file);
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

  /** A new take of the whole score, or of every section's own piece. */
  async regenerateMusic(plan) {
    this.library = this.library || (await openLibrary(this.timeline.project));
    this.musicTake = (this.musicTake || 0) + 1;
    await this.fetchMusic(plan);
  }

  /** The music of one section, for listening before it is placed. */
  musicPreview(plan, section, seconds = 20) {
    const from = plan.music[0].start, source = this.music.score ? this.music.score.map((c) => c.slice(Math.round((section.start - from) * RATE), Math.round((Math.min(section.end, section.start + seconds) - from) * RATE))) : (this.music[section.id] || []).map((c) => c.slice(0, seconds * RATE));
    if (!source.length || !source[0].length) throw new AppError("SILENT_AUDIO");
    matchLoudness(source, -16, 3);
    return source;
  }

  render(item) {
    return renderSfx(item.audio, item, { rangeStart: 0, power: this.settings.power, levelFinish: resolveDesign(this.settings).finish });
  }

  /** Render everything with its current settings and put it on the timeline. */
  async place(plan) {
    const { settings, timeline, range } = this, { project, sequence } = timeline;
    const sounds = plan.sfx.filter((s) => s.enabled && s.audio), clips = [], { fps } = timeline;
    // Processing is pure computation: hand control back often, so the panel and Stop keep working.
    const step = async (fraction) => {
      this.report("place", fraction);
      await sleep(0);
      this.check();
    };
    await step(0);
    const rendered = [];
    for (const [i, item] of sounds.entries()) {
      rendered.push({ item, ...this.render(item) });
      await step((i / sounds.length) * 0.5);
    }
    const pause = async () => {
      await sleep(0);
      this.check();
    };
    const musicClips = plan.music.length && this.music ? await buildMusic(plan.music, this.music, {
      pause,
      speech: this.speech,
      duckDb: settings.duckDb,
      power: settings.power,
      musicLevel: settings.musicLevel || 0,
      hits: settings.level === "pro" ? sounds.filter((x) => ["impact", "stinger"].includes(x.category) && x.importance >= 7).map((x) => x.time) : [],
      dropGaps: settings.level === "pro" && !resolveDesign(settings).calm,
    }) : [];
    await step(0.55);
    // Soft effects sit inside the music instead of on top of it.
    const seats = musicClips.length ? seatInMusic(rendered, musicClips) : rendered.map(() => 0);
    rendered.forEach((r, i) => {
      if (seats[i]) applyGain(r.channels, dbToGain(seats[i]));
    });
    const trims = await busGains([...rendered, ...musicClips.map((m) => ({ ...m, fixed: true }))], { pause });
    await step(0.6);
    for (const [i, r] of rendered.entries()) {
      const { item } = r, path = await this.library.clipPath(clipName("sfx", item.category));
      if (trims[i] < 1) applyGain(r.channels, trims[i]);
      const placed = alignToFrames(r.channels, r.start, fps);
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: placed.channels }));
      this.library.remember(path, {
        kind: "sfx", source: item.source, settings: { ...r.settings, gain: r.settings.gain + seats[i] + gainToDb(trims[i]) }, production: r.production,
        sync: item.sync, lead: r.lead + placed.pad, loop: r.loop, label: item.label, prompt: item.prompt,
      });
      clips.push({ path, start: placed.start, frame: placed.frame, duration: placed.duration, item });
      await step(0.6 + (i / sounds.length) * 0.15);
    }
    const lanes = packTracks(clips), sfxLanes = lanes.length ? Math.max(...lanes.map((c) => c.lane)) + 1 : 0;
    for (const m of musicClips) {
      const path = await this.library.clipPath(clipName("music", m.id)), placed = alignToFrames(m.channels, m.start, fps);
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: placed.channels }));
      this.library.remember(path, { kind: "music", source: path, settings: { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0 }, sync: "start", label: m.id });
      lanes.push({ path, frame: placed.frame, lane: sfxLanes + m.track });
      await step(0.78);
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
  const jobs = generationJobs(plan.sfx, settings.bestOfTwo ? LEVELS[settings.level].takes || 1 : 1), sfxSeconds = jobs.reduce((s, j) => s + j.seconds * j.takes, 0);
  const generated = settings.musicSource === "elevenlabs" ? plan.music.filter((m) => !m.file) : [];
  const musicSeconds = generated.reduce((s, m) => s + m.end - m.start, 0);
  return {
    sounds: jobs.reduce((n, j) => n + j.takes, 0),
    stored: plan.sfx.filter((x) => x.enabled && x.libraryId).length,
    sfxSeconds,
    musicSeconds,
    measured: !!settings.sfxCreditsPerSecond,
    // 20 per second is the published API figure at the time of writing; it is replaced after the first run.
    sfxCredits: Math.round(sfxSeconds * (settings.sfxCreditsPerSecond || 20)),
    musicCredits: musicSeconds && settings.musicCreditsPerSecond ? Math.round(musicSeconds * settings.musicCreditsPerSecond) : null,
  };
}
