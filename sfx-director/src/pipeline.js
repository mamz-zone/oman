import { scanTimeline } from "./core/analysis.js";
import { correctPrompt, influenceFor } from "./core/craft.js";
import { cropFilm, framesForShots, framesForTransitions, readFilm } from "./core/film.js";
import { isolate, listen, steepest } from "./core/listen.js";
import { decodeAudio } from "./core/decode.js";
import { fadePoints, withFades } from "./core/engineer.js";
import { DEFAULT_CLIP, RATE, applyGain, dbToGain, gainToDb, toStereo48k } from "./core/dsp.js";
import { LEVELS } from "./core/levels.js";
import { resolveDesign } from "./core/types.js";
import { shortlist, similarity } from "./core/bank.js";
import { castMusic, castSounds, nextChoice, take } from "./core/casting.js";
import { fitness } from "./core/ear.js";
import { matchLoudness } from "./core/loudness.js";
import { alignToFrames, buildMusic, loopTo, packTracks, renderSfx, seatInMusic } from "./core/mix.js";
import { generationJobs, mergePlans, normalizePlan, splitWindows } from "./core/plan.js";
import { busGains, scoreTake } from "./core/production.js";
import { SAME_SOUND, alignMusic, apart, climax, portrait } from "./core/sync.js";
import { transitionMap } from "./core/transitions.js";
import { encodeWav } from "./core/wav.js";
import { FrameExporter } from "./premiere/frames.js";
import { clipName, openLibrary } from "./services/registry.js";
import { addMarkers, placeClips, removeMarkers, removeOurs, replaceOnTrack, setFades, untouched } from "./premiere/place.js";
import { clipOffset, editPoints, guessVoiceTracks, markTranscripts, readAudioTracks, readTimeline, speechRanges } from "./premiere/timeline.js";
import { planWithApi } from "./services/claude-api.js";
import { commandFor, waitForPlan, writeJob } from "./services/claude-code.js";
import { bestFormat, generateMusic, generateSfx, getBalance } from "./services/elevenlabs.js";
import { hash } from "./services/bytes.js";
import { AppError } from "./services/errors.js";
import { basename, ensureDir, join, readBytes, writeBytes } from "./services/files.js";
import { findScan, forgetScan, saveScan, scanKey } from "./services/scan-cache.js";
import { listSounds, remember } from "./services/library.js";
import { sleep } from "./services/host.js";
import { hearFor, hearMusic, markUnusable, openSounds } from "./services/sound-index.js";
import { log } from "./services/log.js";

/** Seconds asked for beyond the length of a separate piece of music, for its crossfade. */
const SPARE = 3;

const rangeOf = (timeline, settings) => (settings.scope === "inout" && timeline.hasRange ? [timeline.inPoint, timeline.outPoint] : [0, timeline.duration]);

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

  /** Only the user's own sounds: ElevenLabs is never contacted. */
  get ownOnly() {
    return this.settings.source === "folder";
  }
  /** Transitions and music from a folder need no planner: the picture is measured and the files are heard. */
  get local() {
    return this.ownOnly && this.settings.goal !== "custom";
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

  async analyse(request) {
    try {
      await this.read(request);
    } finally {
      if (this.exporter) await this.exporter.close();
    }
  }
  /** Read the picture alone, afresh: nothing is planned, generated or placed. */
  async scan(timeline) {
    this.timeline = timeline;
    if (!timeline.clips.length) throw new AppError("NO_PICTURE");
    try {
      return await this.readPicture(rangeOf(timeline, this.settings), true);
    } finally {
      if (this.exporter) await this.exporter.close();
    }
  }

  async read({ timeline, voiceTracks, notes, rescan = false }) {
    const { settings } = this, { fps } = timeline;
    this.timeline = timeline;
    this.design = resolveDesign(settings);
    if (this.design.transitions && !timeline.clips.length) throw new AppError("NO_PICTURE");
    const range = rangeOf(timeline, settings);
    this.range = { start: range[0], end: range[1] };
    this.speech = (await speechRanges(timeline.audio, voiceTracks)).filter((s) => s.end > range[0] && s.start < range[1]);

    this.sounds = new Map();
    if (this.ownOnly) {
      this.report("folder", 0);
      this.index = await openSounds(settings.libraryFolder, { onProgress: (count) => this.report("folder", 0.5, { count }) });
      if (!this.local) for (const f of this.index.files) this.sounds.set(`F${hash(f.path).slice(0, 10)}`, { id: `F${hash(f.path).slice(0, 10)}`, path: f.path, description: `${f.folders ? `${f.folders}: ` : ""}${f.name.replace(/\.[^.]+$/, "")}`.slice(0, 120), seconds: f.f && f.f.seconds });
      if (!this.local && settings.planner !== "code") this.sounds = new Map(shortlist([...this.sounds.values()], 600).map((x) => [x.id, x]));
    } else if (settings.useLibrary) {
      // The Claude app can search a file of any size; an API request carries a varied selection.
      const all = await listSounds(settings.libraryFolder), offered = settings.planner === "code" ? all : shortlist(all, 600);
      for (const s of offered) this.sounds.set(s.id, s);
      log("library", `${offered.length} of ${all.length} stored sounds offered`);
    }

    const known = await this.readPicture(range, rescan), { exporter } = this, startFrame = Math.round(range[0] * fps), endFrame = Math.max(startFrame + 2, Math.floor(range[1] * fps + 1e-3));
    const whole = known.start >= range[0] - 1e-3 && known.end <= range[1] + 1e-3;
    const scan = (this.scan = whole ? known : { events: known.events.filter((e) => e.time >= range[0] && e.time < range[1]), energy: known.energy.slice(Math.floor(range[0] - known.start), Math.ceil(range[1] - known.start)) });
    const film = (this.film = whole ? known.film : cropFilm(known.film, range[0], range[1])), { design } = this;
    this.map = transitionMap(film, settings.coverage);
    log("film", `${this.reused ? "Read before: " : ""}${film.shots.length} shots, ${film.looks} looks, ${film.turns.length} turns, ${film.pace}`, `typical ${film.typicalShot}s, motion ${film.motion}`);
    if (design.transitions) log("film", `${this.map.length} transitions`, this.map.map((t) => `${t.time.toFixed(2)} ${t.how}/${t.size}`).join(", ").slice(0, 1500));
    if (design.transitions && design.music === "none" && !this.map.length) throw new AppError("NO_TRANSITIONS");
    this.library = await openLibrary(timeline.project);
    const used = (this.used = design.transitions ? this.library.ideas() : []);

    if (this.local) {
      this.jobs = [{ level: settings.level, start: range[0], end: range[1], events: scan.events, transitions: this.map, style: settings.transitionStyle, speech: this.speech, language: settings.language }];
      return;
    }
    // Calm films need far fewer pictures a minute, so more of the story fits in one request.
    const level = settings.level, most = 100, wanted = design.transitions ? framesForTransitions(this.map, film, fps, Infinity) : framesForShots(film, scan.events, fps, Infinity), size = Math.max(LEVELS[level].windowSeconds, Math.min(300, (most / Math.max(1, wanted.length)) * (range[1] - range[0])));
    const windows = settings.planner === "api" ? splitWindows(film.turns.length ? film.turns.map((t) => ({ time: t.time, abrupt: true })) : scan.events, range[0], range[1], level, size) : [this.range];
    this.jobs = [];
    this.report("frames", 0, { events: scan.events.length });
    for (const [i, w] of windows.entries()) {
      const events = scan.events.filter((e) => e.time >= w.start - 1e-6 && (e.time < w.end || i === windows.length - 1));
      // One Claude Code job covers the whole range, so it may hold more pictures.
      const part = { ...film, shots: film.shots.filter((s) => s.end > w.start + 0.05 && s.start < w.end - 0.05) };
      const transitions = this.map.filter((t) => t.time >= w.start && (t.time < w.end || i === windows.length - 1));
      const budget = settings.planner === "api" ? most : 260, frames = (design.transitions ? framesForTransitions(transitions, part, fps, budget) : framesForShots(part, events, fps, budget)).filter((f) => f.frame >= startFrame && f.frame < endFrame);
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
        transitions,
        style: settings.transitionStyle,
        used,
        energy: scan.energy.slice(Math.floor(w.start - range[0]), Math.max(1, Math.ceil(w.end - range[0]))),
        clips: timeline.clips.filter(inside),
        audio: timeline.audio.flatMap((t) => t.clips).filter(inside),
        speech: this.speech.filter(inside),
        library: [...this.sounds.values()],
        frames,
      });
    }
  }

  /** The picture is read once per edit: later runs, for music or for transitions, start from what is known. */
  async readPicture(range, rescan) {
    const { timeline, settings } = this, { fps } = timeline;
    const exporter = (this.exporter = new FrameExporter(timeline)), startFrame = Math.round(range[0] * fps), endFrame = Math.max(startFrame + 2, Math.floor(range[1] * fps + 1e-3));
    await exporter.prepare(scanKey(timeline));
    let known = rescan ? null : await findScan(timeline, range, settings.density);
    this.reused = !!known;
    if (!known) {
      this.report("scan", 0);
      const density = exporter.pace ? await exporter.pace(settings.density, startFrame) : settings.density;
      const scan = await scanTimeline({
        getSignature: (f) => exporter.signature(f),
        fps,
        startFrame,
        endFrame,
        density,
        edits: editPoints(timeline),
        spans: timeline.transitions.map((t) => ({ from: Math.round(t.start * fps), to: Math.round(t.end * fps), name: t.name })),
        isCancelled: this.isCancelled,
        onProgress: (p) => this.report("scan", p),
      });
      const read = await readFilm({ events: scan.events, samples: scan.samples, fps, start: range[0], end: range[1], pause: async () => { await sleep(0); this.check(); } });
      known = { start: range[0], end: range[1], density: settings.density, saved: Date.now(), events: scan.events, energy: scan.energy, film: read };
      await saveScan(timeline, known);
    }
    return known;
  }

  context(job) {
    return { level: job.level, design: this.design, start: job.start, end: job.end, fps: this.timeline.fps, events: job.events, film: this.film, transitions: job.transitions, style: job.style, used: this.used, seed: this.timeline.name, speech: job.speech, language: job.language, library: this.sounds };
  }

  /** Catch exact or near-exact matches in the library that the planner did not pick. */
  matchLibrary(plan) {
    for (const item of plan.sfx) {
      // A stored match for a transition would be a sound that was already heard.
      if (item.libraryId || item.transition) continue;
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
    const plan = this.local ? await this.ownPlan() : this.matchLibrary(await this.makePlan());
    if (this.ownOnly && !this.local) await this.castOwn(plan);
    for (const d of plan.dropped || []) log("plan", `Left out: ${d.label}`, d.why);
    log("plan", `${plan.sfx.length} sounds, ${plan.sfx.filter((s) => s.libraryId).length} from the library, ${plan.music.length} music sections`);
    return plan;
  }

  /** A plan from the measured film and the user's files alone. */
  async ownPlan() {
    const { design, settings } = this, [job] = this.jobs, seed = (this.seed = (this.seed || Math.floor(this.range.end * 1000)) + 1);
    const plan = design.transitions ? mergePlans([normalizePlan({ transitions: [], scenes: [], music: [] }, this.context(job))], settings.level, { ...design, music: "none" }) : { summary: "", concept: "", scenes: [], sfx: [], music: [], dropped: [] };
    for (const item of plan.sfx) item.idea = "";
    await this.castOwn(plan, seed);
    if (design.music !== "none") {
      const gentle = design.calm || this.film.pace === "calm", seconds = this.range.end - this.range.start;
      await hearMusic(this.index, { check: () => this.check(), onProgress: (f) => this.report("listen", f, { kind: "music" }) });
      const choices = castMusic(this.index.files, { seconds, gentle, seed });
      if (choices.length) plan.music = [{ id: "M1", start: this.range.start, end: this.range.end, energy: gentle ? 4 : 6, mood: "", styles: [], transition: "crossfade", gain: 0, gentle, file: choices[0].path, choices: choices.slice(0, 40).map((f) => f.path) }];
      else if (!plan.sfx.length) throw new AppError("NO_MUSIC_IN_FOLDER");
      plan.noMusic = !choices.length;
    }
    return plan;
  }

  /** Find a file for every sound. Those nothing suits stay silent and are counted. */
  async castOwn(plan, seed = 1) {
    const open = plan.sfx.filter((x) => !x.libraryId), needs = {};
    for (const x of open) needs[x.category] = (needs[x.category] || 0) + 1;
    if (open.length) {
      await hearFor(this.index, needs, { seed, check: () => this.check(), onProgress: (f, kind) => this.report("listen", f, { kind }) });
      const empty = castSounds(open, this.index.files, { used: this.library.usedFiles(), seed });
      plan.unfilled = empty.length;
      plan.sfx = plan.sfx.filter((x) => !empty.includes(x));
      log("sounds", `${open.length - empty.length} of ${open.length} filled from the folder`, Object.keys(needs).map((k) => `${k}: ${this.index.files.filter((f) => (fitness(f, k) ?? 0) >= 0.5).length} suitable`).join(", "));
      if (!plan.sfx.length && open.length && this.design.music === "none") throw new AppError("NO_MATCH_IN_FOLDER");
    }
  }

  /** Another file for one sound, or for the music. */
  async nextFile(plan, item) {
    if (item.choices && !item.category) {
      const at = item.choices.indexOf(item.file);
      if (item.choices.length < 2) throw new AppError("NO_OTHER_FILE");
      return this.useMusic(plan, item, item.choices[(at + 1) % item.choices.length]);
    }
    return this.exchange(item, () => this.findOther(plan, item));
  }
  async findOther(plan, item) {
    for (let tries = 0; tries < 8; tries++) {
      const file = nextChoice(item, plan.sfx, this.index.files);
      if (!file) break;
      take(item, file);
      try {
        await this.useFile(item, file.path);
        return;
      } catch (error) {
        log("sounds", `Could not use ${file.name}`, error.message);
        await markUnusable(this.index, file.path, error);
      }
    }
    throw new AppError("NO_OTHER_FILE");
  }

  /** Give an item another recording. If that fails, it keeps the one it has, cuts and all. */
  async exchange(item, work) {
    const keys = ["variation", "libraryId", "trimStart", "trimEnd", "file", "part", "print", "label", "tone"], before = Object.fromEntries(keys.filter((k) => k in item).map((k) => [k, item[k]]));
    // Cuts made for the present take do not fit another one.
    delete item.trimStart;
    delete item.trimEnd;
    try {
      return await work();
    } catch (error) {
      for (const k of keys) delete item[k];
      Object.assign(item, before);
      throw error;
    }
  }

  /** A file of the user's choice for one sound. */
  replaceFile(item, path, options) {
    return this.exchange(item, () => {
      if (item.own) Object.assign(item, { file: path, part: null, print: undefined, label: basename(path).replace(/\.[^.]+$/, "").slice(0, 60) });
      return this.useFile(item, path, item.own ? undefined : options);
    });
  }

  /** A file of the user's choice for the music. */
  async useMusic(plan, section, path) {
    const before = section.file;
    section.file = path;
    try {
      await this.fetchMusic(plan);
    } catch (error) {
      section.file = before;
      throw error;
    }
  }

  /** Load the chosen files. Nothing is generated and nothing is paid for. */
  async loadOwn(plan) {
    const failed = [], open = plan.sfx.filter((s) => s.enabled && !s.audio);
    for (const [i, item] of open.entries()) {
      this.check();
      this.report("library", i / open.length, { count: open.length });
      try {
        await this.useFile(item, item.libraryId ? this.sounds.get(item.libraryId).path : item.file);
      } catch (error) {
        log("sounds", `Could not use ${item.file}`, error.message);
        await markUnusable(this.index, item.file, error);
        try {
          await this.nextFile(plan, item);
        } catch (last) {
          item.error = last.code || last.message;
          failed.push({ prompt: item.label, error: last });
        }
      }
      await sleep(0);
    }
    if (plan.music.length) await this.fetchMusic(plan);
    return { failed, spent: 0, balance: null, learned: {}, reused: open.length - failed.length };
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
      // The next part must not repeat this one.
      this.used.push(...plan.sfx.filter((x) => x.transition).map((x) => x.idea));
      const palette = [...new Set(plan.sfx.map((s) => s.reuseKey))].slice(0, 12).join(", ");
      previous = `${plan.summary} Sound palette: ${palette}.${plan.music.length ? ` The music ended with: ${plan.music[plan.music.length - 1].styles.join(", ")}.` : ""}${plan.concept ? ` Concept: ${plan.concept}` : ""}${plan.score ? ` Score: ${plan.score.key}, ${plan.score.bpm} BPM, ${plan.score.palette.join(", ")}. Use exactly the same.` : ""}`;
    }
    return mergePlans(plans, settings.level, this.design);
  }

  /** Get audio for every enabled sound and the music. It is kept on the plan items for review. */
  async generate(plan) {
    const { settings, keys } = this;
    this.library = this.library || (await openLibrary(this.timeline.project));
    // What earlier runs put into this project; new transitions must sound different.
    this.portraits = this.library.portraits();
    if (this.ownOnly) return this.loadOwn(plan);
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
    const first = job.items[0], base = first.variation || 0, gentle = !!first.gentle, passage = !!first.passage, ask = { category: first.category, duration: job.seconds, gentle, passage };
    let best = null, paid = 0, prompt = job.prompt, takes = job.takes;
    for (let take = 0; take < takes; take++) {
      this.check();
      const recording = await this.record({ prompt, seconds: job.seconds, loop: job.loop, variation: base + take * 100, influence: influenceFor(this.settings.promptInfluence, first.category, gentle) });
      if (recording.fresh) paid += job.seconds;
      const stereo = toStereo48k(decodeAudio(recording.bytes)), heard = listen(stereo, ask), print = passage ? portrait(stereo) : null;
      if (passage) this.judgePassage(stereo, first, heard, print);
      const score = scoreTake(stereo, ask) - heard.reasons.length * 8 - (gentle ? Math.max(0, steepest(stereo) - 6) * 0.5 : 0);
      if (this.heard) this.heard.checked++;
      if (!best || score > best.score) best = { ...recording, stereo, score, heard, print };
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
    if (passage) {
      this.portraits.set(first.reuseKey, best.print);
      first.print = best.print;
    }
    for (const item of job.items) {
      item.audio = best.stereo;
      item.source = best.path;
      item.error = null;
    }
    await remember(best.bytes, { description: job.idea, seconds: best.stereo[0].length / RATE, category: first.category, source: "generated" }).catch((error) => log("library", "Could not store a sound", error.message));
    return paid;
  }

  /** What only matters for a transition: a climb that lasts, and a sound not heard before. */
  judgePassage(stereo, item, heard, print) {
    if (item.category === "riser" && climax(stereo, "riser") < item.lead * 0.4) heard.reasons.push("early");
    for (const [key, other] of this.portraits || []) if (key !== item.reuseKey && apart(print, other) < SAME_SOUND) { heard.reasons.push("same"); break; }
    heard.ok = !heard.reasons.length;
  }

  /** Use an existing file for an item. It is copied beside the project, so the edit stays complete. */
  async useFile(item, path, { describe } = {}) {
    this.library = this.library || (await openLibrary(this.timeline.project));
    let bytes = await readBytes(path), stereo = toStereo48k(decodeAudio(bytes));
    if (item.part && item.file === path) {
      stereo = stereo.map((c) => c.slice(Math.round(item.part[0] * RATE), Math.round(item.part[1] * RATE)));
      bytes = new Uint8Array(encodeWav({ sampleRate: RATE, channels: stereo }));
    }
    // The path is part of the name: two folders can hold different files called "hit.wav".
    const copy = join(await ensureDir(this.library.cacheDir), `${hash(path + (item.part || "")).slice(0, 8)}_${basename(path).replace(/[^A-Za-z0-9._-]+/g, "_").slice(-60)}`);
    await writeBytes(copy, bytes);
    item.audio = stereo;
    item.source = copy;
    item.error = null;
    if (describe) item.libraryId = await remember(bytes, { description: describe, seconds: stereo[0].length / RATE, category: item.category, source: "elevenlabs-library" });
  }

  /** A new take of one sound, requested by the user during review. */
  async regenerate(item) {
    this.spare = 1;
    this.library = this.library || (await openLibrary(this.timeline.project));
    await this.exchange(item, async () => {
      item.variation = (item.variation || 0) + 1;
      item.libraryId = null;
      const [job] = generationJobs([{ ...item, enabled: true }]);
      job.items = [item];
      await this.fillJob(job);
    });
  }

  /** Get the music of a plan. What was there before stays until all of it has arrived. */
  async fetchMusic(plan) {
    const music = {}, { seconds, synced } = await this.gatherMusic(plan, music);
    this.music = music;
    this.synced = synced;
    return seconds;
  }
  async gatherMusic(plan, music) {
    const options = { ...this.options(), variation: this.musicTake || 0 }, { settings, keys } = this, own = plan.music.filter((m) => m.file);
    let seconds = 0, synced = 0;
    const load = async (path) => toStereo48k(decodeAudio(await readBytes(path)));
    if (settings.musicSource === "files" || this.ownOnly) {
      if (!own.length) throw new AppError("MUSIC_NO_FILES");
      let last = null;
      for (const m of plan.music) {
        // A section without its own file continues the previous one.
        last = m.file || last || own[0].file;
        music[m.id] = await load(last);
      }
      if (this.local && settings.syncMusic && plan.music.length === 1) {
        const [m] = plan.music, length = m.end - m.start, piece = loopTo(music[m.id], length).map((c) => c.slice(0, Math.ceil(length * RATE)));
        this.report("sync", 0);
        const { channels, moved, anchors } = await alignMusic(piece, this.sceneTimes().map((t) => t - m.start), async () => { await sleep(0); this.check(); });
        music[m.id] = channels;
        synced = anchors.length;
        log("sync", `${anchors.length} scene changes on a note, ${moved} moved`);
      }
      return { seconds, synced };
    }
    const add = (r, length) => {
      if (r.fresh) seconds += length;
      return toStereo48k(decodeAudio(r.bytes));
    };
    const generated = plan.music.filter((m) => !m.file);
    if (settings.musicShape === "score" && !own.length) {
      this.report("music", 0, { count: 1 });
      music.score = add(await generateMusic(keys.eleven, plan.music, options), plan.music[plan.music.length - 1].end - plan.music[0].start);
    } else {
      for (const m of own) music[m.id] = await load(m.file);
      for (const [i, m] of generated.entries()) {
        this.check();
        this.report("music", i / generated.length, { count: generated.length });
        // Extra length gives the crossfades real music instead of a loop.
        const length = m.end - m.start + SPARE;
        music[m.id] = add(await generateMusic(keys.eleven, [{ ...m, end: m.start + length }], options), length);
      }
    }
    if (music.score && settings.syncMusic) {
      this.report("sync", 0);
      const from = plan.music[0].start, { channels, moved, anchors } = await alignMusic(music.score, this.sceneTimes().map((t) => t - from), async () => { await sleep(0); this.check(); });
      music.score = channels;
      synced = anchors.length;
      log("sync", `${anchors.length} scene changes on a note, ${moved} moved`);
    }
    this.report("music", 1);
    return { seconds, synced };
  }

  /** Scene changes the music should meet, far enough apart to be felt. */
  sceneTimes() {
    const out = [];
    for (const t of transitionMap(this.film, "scenes")) if (!out.length || t.time - out[out.length - 1] >= 2.5) out.push(t.time);
    return out;
  }

  /** Our music that is already on the timeline, as it plays there. */
  async placedMusic() {
    const out = [], { sequence } = this.timeline;
    for (const track of await readAudioTracks(sequence)) {
      for (const clip of track.clips) {
        const name = this.library.has(clip.name) ? clip.name : `${clip.name}.wav`, entry = this.library.find(name);
        if (!entry || entry.kind !== "music") continue;
        try {
          const path = await this.library.clipPath(name), inPoint = await clipOffset(clip), all = toStereo48k(decodeAudio(await readBytes(path)));
          out.push({ name, entry, clip, track: track.index, start: clip.start, end: clip.end, channels: all.map((c) => c.slice(Math.round(inPoint * RATE), Math.round((inPoint + clip.end - clip.start) * RATE))), fixed: true });
        } catch (error) {
          log("music", `Could not read ${name}`, error.message);
        }
      }
    }
    return out;
  }

  /** Move notes of the placed music onto the scene changes, keeping every clip where it is. */
  async syncPlaced(music) {
    const { project, sequence, fps } = this.timeline, times = this.sceneTimes(), pause = async () => { await sleep(0); this.check(); };
    // A piece and its ending belong together, and what the user has worked on stays as it is.
    const ended = new Set(music.filter((m) => m.entry.ending).map((m) => basename(m.entry.ending.file)));
    let count = 0;
    for (const clip of music) {
      if (clip.entry.ending || ended.has(clip.name) || !(await untouched(clip.clip))) {
        log("sync", `${clip.name} is not adjusted`, clip.entry.ending || ended.has(clip.name) ? "it has an ending" : "it was changed by hand");
        continue;
      }
      const { channels, moved, anchors } = await alignMusic(clip.channels, times.map((t) => t - clip.start), pause);
      count += anchors.length;
      if (!moved) continue;
      const path = await this.library.clipPath(clipName("music", "sync")), placed = alignToFrames(channels, clip.start, fps);
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: placed.channels.map((c) => c.slice(0, Math.ceil(((clip.end - clip.start) * fps - 1e-3)) / fps * RATE + 1)) }));
      this.library.remember(path, { ...clip.entry, source: path, settings: { ...DEFAULT_CLIP, fadeIn: 0, fadeOut: 0 } });
      await this.library.save();
      await replaceOnTrack(project, sequence, { path, frame: placed.frame, track: clip.track, start: clip.start });
      clip.channels = channels;
    }
    log("sync", `${count} scene changes on a note in the placed music`);
    return count;
  }

  /** A new take of the whole score, or of every section's own piece. */
  async regenerateMusic(plan) {
    this.library = this.library || (await openLibrary(this.timeline.project));
    const before = this.musicTake || 0;
    this.musicTake = before + 1;
    try {
      await this.fetchMusic(plan);
    } catch (error) {
      this.musicTake = before;
      throw error;
    }
  }

  /** The music of one section, for listening before it is placed. */
  musicPreview(plan, section, seconds = 20) {
    const from = plan.music[0].start, source = this.music.score ? this.music.score.map((c) => c.slice(Math.round((section.start - from) * RATE), Math.round((Math.min(section.end, section.start + seconds) - from) * RATE))) : (this.music[section.id] || []).map((c) => c.slice(0, seconds * RATE));
    if (!source.length || !source[0].length) throw new AppError("SILENT_AUDIO");
    matchLoudness(source, -16, 3);
    return source;
  }

  render(item) {
    const r = renderSfx(item.audio, item, { rangeStart: 0, power: this.settings.power, levelFinish: resolveDesign(this.settings).finish, depth: this.settings.passageDepth, treat: this.settings.engineer === "off" ? null : this.settings.engineer, timelineFades: this.settings.timelineFades });
    // Shown with the sound: what was done to it, and why it fits.
    item.report = r.report;
    item.fades = r.fades;
    return r;
  }

  /** The sound as it will be heard on the timeline, fades included. */
  preview(item) {
    const r = this.render(item);
    return r.fades ? withFades(r.channels, fadePoints({ ...r.fades, from: 0, length: r.channels[0].length / RATE })) : r.channels;
  }

  /** Render everything with its current settings and put it on the timeline. */
  async place(plan) {
    const { settings, timeline, range } = this, { project, sequence } = timeline;
    const sounds = plan.sfx.filter((s) => s.enabled && s.audio), clips = [], fades = [], { fps } = timeline;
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
      hits: settings.level === "pro" && !this.design.transitions ? sounds.filter((x) => ["impact", "stinger"].includes(x.category) && x.importance >= 7).map((x) => x.time) : [],
      dropGaps: settings.level === "pro" && !resolveDesign(settings).calm,
    }) : [];
    await step(0.55);
    // A run without music still belongs to the music that is there.
    const existing = musicClips.length ? [] : await this.placedMusic();
    const bed = musicClips.length ? musicClips : existing;
    // Soft effects sit inside the music instead of on top of it.
    const seats = bed.length ? seatInMusic(rendered, bed) : rendered.map(() => 0);
    rendered.forEach((r, i) => {
      if (seats[i]) applyGain(r.channels, dbToGain(seats[i]));
    });
    const trims = await busGains([...rendered, ...bed.map((m) => ({ ...m, fixed: true }))], { pause });
    await step(0.6);
    for (const [i, r] of rendered.entries()) {
      const { item } = r, path = await this.library.clipPath(clipName("sfx", item.category));
      if (trims[i] < 1) applyGain(r.channels, trims[i]);
      const placed = alignToFrames(r.channels, r.start, fps);
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: placed.channels }));
      this.library.remember(path, {
        kind: "sfx", source: item.source, ...(item.file ? { from: item.file } : {}), ...(r.fades ? { timelineFades: true } : {}), settings: { ...r.settings, ...(r.fades ? { fadeIn: r.fades.fadeIn, fadeOut: r.fades.fadeOut } : {}), gain: r.settings.gain + seats[i] + gainToDb(trims[i]) }, production: r.production,
        sync: item.sync, lead: r.lead + placed.pad, loop: r.loop, label: item.label, prompt: item.prompt,
        ...(item.transition ? { moment: item.category, idea: item.idea || undefined, print: item.print } : {}),
      });
      const drawn = r.fades && fadePoints({ ...r.fades, from: placed.pad, length: placed.duration }).length, fade = drawn ? { path, fadeIn: r.fades.fadeIn, fadeOut: r.fades.fadeOut, from: placed.pad, length: placed.duration } : null;
      if (fade) fades.push(fade);
      clips.push({ path, fade, start: placed.start, frame: placed.frame, duration: placed.duration, item });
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
    // A run for transitions takes the place of earlier transitions, not of other effects.
    const kinds = [sounds.length && "sfx", musicClips.length && "music"].filter(Boolean), passage = (entry, name) => entry.kind !== "sfx" || !!entry.moment || /_(whoosh|riser)(\.wav)?$/.test(name);
    const earlier = settings.replaceEarlier ? { library: this.library, kinds, only: this.design.transitions ? passage : undefined } : null;
    const result = await placeClips(project, sequence, lanes, (lane) => (lane < sfxLanes ? `SFX ${lane + 1}` : `Music ${lane - sfxLanes + 1}`), earlier), { replaced } = result;
    if (earlier && sounds.length) await clearMarkers(timeline, this.library, this.design.transitions);
    let faded = result.faded || 0;
    if (fades.length && result.faded === null) {
      this.report("fades", 0.85);
      faded = await setFades(project, sequence, fades);
    }
    if (existing.length && settings.syncMusic && this.design.transitions) {
      this.report("sync", 0.9);
      this.synced = await this.syncPlaced(existing);
    }
    if (settings.addMarkers && sounds.length) {
      this.library.noteMarkers(timeline.name, sounds);
      await this.library.save();
      await addMarkers(project, sequence, sounds);
    }
    this.report("place", 1);
    return { sounds: sounds.length, music: musicClips.length, range, replaced, faded, unfaded: fades.length - faded, treated: sounds.filter((x) => x.report && x.report.amount > 0).length, stretched: sounds.filter((x) => x.report && x.report.stretch > 1.05).length, synced: this.synced || 0, transitions: new Set(sounds.filter((x) => x.transition).map((x) => x.transition.id)).size };
  }
}

/** When this edit was read before, or null: lets the panel say that no new scan is needed. */
export async function knownScan(timeline, settings) {
  return findScan(timeline, rangeOf(timeline, settings), settings.density);
}
/** Forget what was read of this edit; the next run starts from nothing. */
export const resetScan = (timeline) => forgetScan(timeline);

/** Remove what earlier runs placed, for a clean second attempt. */
export async function removeEarlier(timeline, kinds = ["sfx", "music"]) {
  const library = await openLibrary(timeline.project), count = await removeOurs(timeline.project, timeline.sequence, library, kinds);
  if (kinds.includes("sfx")) await clearMarkers(timeline, library);
  return count;
}

/** Markers go with the sounds they name. They are only a help, so a refusal does not stop a run. */
async function clearMarkers({ project, sequence, name }, library, transitionsOnly) {
  const ours = library.takeMarkers(name, transitionsOnly);
  if (!ours.length) return;
  try {
    await removeMarkers(project, sequence, ours);
    await library.save();
  } catch (error) {
    log("markers", "Could not remove earlier markers", error.message);
  }
}

/** Credits needed for the enabled items, using this account's own measured rate when known. */
export function estimateCredits(plan, settings) {
  const jobs = generationJobs(plan.sfx, settings.bestOfTwo ? LEVELS[settings.level].takes || 1 : 1), sfxSeconds = jobs.reduce((s, j) => s + j.seconds * j.takes, 0);
  const generated = settings.musicSource === "elevenlabs" && settings.source !== "folder" ? plan.music.filter((m) => !m.file) : [];
  const separate = settings.musicShape !== "score" || plan.music.some((m) => m.file), musicSeconds = generated.reduce((s, m) => s + m.end - m.start + (separate ? SPARE : 0), 0);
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
