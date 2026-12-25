import { RATE, dbToGain, landmarks, limit, mapMoment, renderClip, FADE_CURVES } from "./dsp.js";
import { POWER, TARGETS, loudness, matchLoudness, musicTarget } from "./loudness.js";
import { ease, steady } from "./listen.js";
import { chooseFades, engineer } from "./engineer.js";
import { buildPassage } from "./passage.js";
import { climax } from "./sync.js";
import { FINISH, GENTLE_FINISH } from "./production.js";
import { presetFx } from "./presets.js";

/** Loudness and finishing for a category; stored with the clip so later edits sound the same. */
export function productionFor(category, power, levelFinish, gentle = false, passage = null, treat = null) {
  const p = POWER[power] || POWER.strong, t = TARGETS[category] || TARGETS.foley;
  if (passage) return { category, target: gentle ? -26 : t.target + p.gain, window: 0.6, finish: 0, passage: { ...passage, category, gentle, ...(treat ? { engineer: treat } : {}) } };
  // Gentle sounds have one place in the mix, however strong the rest is.
  if (gentle) return { category, target: Math.min(t.target, -20) + POWER.soft.gain, window: Math.max(0.4, t.window), finish: 1, gentle: true, ...(treat ? { engineer: treat } : {}) };
  return { category, target: t.target + p.gain, window: t.window, finish: Math.min(1.3, p.finish * levelFinish), ...(treat ? { engineer: treat } : {}) };
}

/** renderClip options that apply a stored production setting. */
export const productionOptions = (production, loop, onReport = () => {}) => ({
  // Looping comes after processing: a minute of ambience costs no more than its recording.
  repeat: loop ? (stereo) => loopTo(stereo, loop) : null,
  ...(production
    ? {
        finish: production.finish > 0.01 ? { fx: production.gentle ? (production.category === "ambience" ? FINISH.ambience : GENTLE_FINISH) : FINISH[production.category], amount: production.finish } : null,
        level: (stereo) => {
          // A transition was treated while it was built; every other sound is treated here.
          if (production.engineer) {
            const { channels, report } = engineer(stereo, production, production.engineer);
            channels.forEach((x, c) => stereo[c].set(x));
            onReport(report);
          }
          matchLoudness(stereo, production.target, production.window);
        },
      }
    : {}),
});

/**
 * Render one planned sound and work out where it must start so that its start,
 * hit or end lands on the event. `lead` is how much of the render falls before
 * the clip's start.
 */
export function renderSfx(recording, item, { rangeStart = 0, power = "strong", levelFinish = 1, depth = "deep", treat = null, timelineFades = false } = {}) {
  const production = productionFor(item.category, power, levelFinish, item.gentle, item.passage ? { lead: item.lead, tail: item.tail, ring: item.ring, depth: item.own || depth !== "none" ? depth : "light", ...(item.own ? { own: true, left: item.left, tone: item.tone || 0 } : {}) } : null, (item.treat ?? treat) === "off" ? null : item.treat ?? treat), stereo = prepareTake(recording, production), raw = landmarks(stereo);
  if (item.passage) raw.peak = item.lead;
  if (raw.silent) throw new Error("SILENT_AUDIO");
  const loop = item.category === "ambience" && item.duration > stereo[0].length / RATE + 0.05 ? item.duration : 0;
  const trimStart = item.trimStart ?? (item.passage || item.category === "ambience" ? 0 : Math.max(0, raw.onset - (item.gentle ? 0.4 : 0.004)));
  const settings = { ...clipSettings(item), trimStart };
  // Fades that go on the timeline are not in the file: only its edges are made safe.
  if (timelineFades) Object.assign(settings, { fadeIn: 0.004, fadeOut: 0.02 });
  let report = stereo.report || null;
  const { channels, duration } = renderClip(stereo, settings, presetFx(item.preset), productionOptions(production, loop, (x) => (report = x)));
  // Measured on the recording and mapped through the edits, because effects blur what they return.
  const offset = item.sync === "start" ? 0 : mapMoment(item.sync === "peak" ? raw.peak : raw.end, stereo[0].length / RATE, settings, presetFx(item.preset));
  let start = item.time - offset + (item.nudge || 0);
  if (item.passage && !(item.fx && item.fx.speed)) {
    // Finishing and fades can move the loudest moment a little: aim with what will be heard.
    const heard = climax(channels, item.category);
    if (Math.abs(heard - offset) < 0.3) start = item.time - heard + (item.nudge || 0);
  }
  let out = channels, lead = 0;
  if (start < rangeStart) {
    // The build-up would begin before the sequence does: drop its beginning, keep the hit in place.
    const cut = Math.round((rangeStart - start) * RATE);
    out = channels.map((c) => c.slice(cut));
    lead = start - rangeStart;
    start = rangeStart;
  }
  const fades = timelineFades ? (item.fadesByHand ? { fadeIn: item.fadeIn, fadeOut: item.fadeOut } : chooseFades(out, { category: item.category, gentle: item.gentle, moment: Math.max(0, item.time + (item.nudge || 0) - start), loop })) : null;
  return { channels: out, start, duration: Math.min(duration, out[0].length / RATE), settings, lead, loop, production, report, fades };
}

/**
 * What happens to a recording before any editing: a transition is built from
 * it, and a gentle sound can never start suddenly. Kept, because listening,
 * placing and editing all ask for the same result.
 */
const built = new WeakMap();
export function prepareTake(stereo, production) {
  if (!production) return stereo;
  if (!production.passage) return production.gentle ? ease(stereo) : stereo;
  const key = JSON.stringify(production.passage), known = built.get(stereo);
  if (known && known.key === key) return known.result;
  // A silent recording has nothing to build from; the caller reports it.
  const result = landmarks(stereo).silent ? stereo : buildPassage(stereo, production.passage);
  built.set(stereo, { key, result });
  return result;
}

/** The editable part of a planned sound, shared with the clip editor. */
export function clipSettings(item) {
  return {
    preset: item.preset,
    intensity: item.intensity,
    gain: item.gain,
    pan: item.pan,
    panEnd: item.panEnd ?? null,
    fadeIn: item.fadeIn,
    fadeOut: item.fadeOut,
    fadeCurve: item.fadeCurve || "smooth",
    trimStart: item.trimStart || 0,
    trimEnd: item.trimEnd || 0,
    reverse: !!item.reverse,
    fx: item.fx || {},
  };
}

/** Repeat a recording with overlapping joins until it covers `seconds`. */
export function loopTo(stereo, seconds, overlap = 1.5) {
  const n = stereo[0].length, target = Math.round(seconds * RATE);
  if (n >= target) return stereo;
  const cross = Math.min(Math.round(overlap * RATE), n >> 2), hop = n - cross;
  return stereo.map((x) => {
    const out = new Float32Array(target);
    for (let start = 0; start < target; start += hop) {
      for (let i = 0; i < n && start + i < target; i++) {
        let g = 1;
        if (start > 0 && i < cross) g = Math.sin(((i / cross) * Math.PI) / 2);
        if (i >= hop) g *= Math.cos((((i - hop) / cross) * Math.PI) / 2);
        out[start + i] += x[i] * g;
      }
    }
    return out;
  });
}

/** Speech ranges joined when the pause between them is too short to be worth rising for. */
export function mergeRanges(ranges, gap = 0.7) {
  const out = [];
  for (const r of ranges.slice().sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && r.start - last.end <= gap) last.end = Math.max(last.end, r.end);
    else out.push({ start: r.start, end: r.end });
  }
  return out;
}

/** Lower a music clip under speech with eased ramps. */
export function duck(stereo, clipStart, ranges, amountDb, attack = 0.35, release = 0.8) {
  if (!ranges.length || amountDb >= 0) return;
  const floor = dbToGain(amountDb), smooth = FADE_CURVES.smooth, n = stereo[0].length;
  // Merged ranges are at least attack + release apart, so their windows never overlap.
  for (const r of mergeRanges(ranges, attack + release)) {
    const from = Math.max(0, Math.floor((r.start - attack - clipStart) * RATE)), to = Math.min(n, Math.ceil((r.end + release - clipStart) * RATE));
    for (let i = from; i < to; i++) {
      const t = clipStart + i / RATE;
      const depth = t < r.start ? smooth(Math.max(0, (t - r.start + attack) / attack)) : t > r.end ? smooth(Math.max(0, 1 - (t - r.end) / release)) : 1;
      const g = 1 + (floor - 1) * depth;
      stereo[0][i] *= g;
      stereo[1][i] *= g;
    }
  }
}

const OVERLAP = { crossfade: 2, build: 1.2, drop: 0.08, hard_cut: 0.03 };

/**
 * Cut music to its sections. `sources` maps section id to audio, or holds one
 * continuous piece under "score" that already follows the sections.
 * Neighbouring clips overlap for the crossfade, so they alternate between tracks.
 * `hits` are the times of big impacts: the music makes room for each one, and
 * falls silent just before a drop. `pause` is awaited between stages, so long
 * music does not freeze the panel.
 */
export async function buildMusic(sections, sources, { pause = async () => {}, speech = [], duckDb = -9, hits = [], power = "strong", dropGaps = false, musicLevel = 0 } = {}) {
  if (!sections.length) return [];
  const lift = Math.max(-1, (POWER[power] || POWER.strong).gain / 2) + musicLevel, target = (s) => musicTarget(s.energy) + s.gain + lift + (s.lift || 0);
  const slice = (stereo, from, to) => stereo.map((c) => c.subarray(Math.max(0, Math.round(from * RATE)), Math.round(to * RATE)));
  const clips = [];
  if (sources.score) {
    const from = sections[0].start, length = Math.round((sections[sections.length - 1].end - from) * RATE);
    const fitted = sources.score.map((c) => c.slice(0, length));
    // Bring each section to its loudness, but keep most of the performance's own dynamics.
    const wanted = sections.map((s) => target(s) - loudness(slice(fitted, s.start - from, s.end - from), 3));
    await pause();
    const middle = wanted.reduce((sum, g) => sum + g, 0) / wanted.length;
    const gains = wanted.map((g) => dbToGain(Math.max(middle - 6, Math.min(middle + 6, g))));
    const ramp = 0.6 * RATE;
    fitted.forEach((c) => {
      let index = 0;
      for (let i = 0; i < c.length; i++) {
        const t = from + i / RATE;
        while (index < sections.length - 1 && t >= sections[index].end) index++;
        const before = index ? gains[index - 1] : gains[0];
        const length = sections[index].transition === "drop" ? 0.02 * RATE : sections[index].gentle ? 3 * ramp : ramp;
        c[i] *= before + (gains[index] - before) * Math.min(1, ((t - sections[index].start) * RATE) / length);
      }
    });
    clips.push({ id: "score", start: from, channels: fitted, track: 0, fadeIn: 0.4, fadeOut: 2 });
  } else {
    for (const [i, s] of sections.entries()) {
      const source = sources[s.id];
      if (!source) continue;
      const next = sections[i + 1], tail = next ? OVERLAP[next.transition] : 0, head = i ? OVERLAP[s.transition] : 0.4;
      const start = i ? s.start - head / 2 : s.start;
      const end = s.end + tail / 2;
      const fitted = loopTo(source, end - start).map((c) => c.slice(0, Math.round((end - start) * RATE)));
      matchLoudness(fitted, target(s), 3);
      clips.push({ id: s.id, start, channels: fitted, track: i % 2, fadeIn: head, fadeOut: next ? tail : 2 });
      await pause();
    }
  }
  const talking = (t) => speech.some((s) => t > s.start - 0.5 && t < s.end + 0.2);
  const gaps = dropGaps ? sections.slice(1).filter((s) => s.transition === "drop" && !talking(s.start)).map((s) => ({ start: s.start - 0.26, end: s.start - 0.012 })) : [];
  // Quiet chapters may grow, but never jump.
  const quiet = sections.filter((s) => s.gentle);
  for (const c of clips) {
    await pause();
    if (quiet.length) steady(c.channels, c.start, (t) => quiet.some((s) => t >= s.start && t < s.end));
    await pause();
    fade(c.channels, c.fadeIn, c.fadeOut);
    duck(c.channels, c.start, speech, duckDb);
    duck(c.channels, c.start, hits.map((t) => ({ start: t, end: t + 0.14 })), -5, 0.03, 0.55);
    duck(c.channels, c.start, gaps, -48, 0.07, 0.01);
    await pause();
    limit(c.channels);
    c.duration = c.channels[0].length / RATE;
  }
  return clips;
}

function fade(stereo, a, b) {
  const n = stereo[0].length, fa = Math.min(n >> 1, Math.round(a * RATE)), fb = Math.min(n >> 1, Math.round(b * RATE)), curve = FADE_CURVES.equal;
  for (const c of stereo) {
    for (let i = 0; i < fa; i++) c[i] *= curve(i / fa);
    for (let i = 0; i < fb; i++) c[n - 1 - i] *= curve(i / fb);
  }
}

/** Assign overlapping clips to as few tracks as possible. */
export function packTracks(clips) {
  const ends = [];
  return clips
    .slice()
    .sort((a, b) => a.start - b.start)
    .map((c) => {
      let t = ends.findIndex((e) => e <= c.start + 1e-6);
      if (t < 0) t = ends.push(0) - 1;
      ends[t] = c.start + c.duration;
      return { ...c, lane: t };
    });
}

/**
 * Premiere moves a clip's start to a whole frame and cuts its end to one. Start
 * the clip on the frame before instead, with the difference as silence inside
 * it, so the sound itself stays exactly where it was aimed.
 */
export function alignToFrames(channels, start, fps) {
  const frame = Math.max(0, Math.floor(start * fps + 1e-4)), pad = Math.max(0, Math.round((start - frame / fps) * RATE));
  const frames = Math.ceil(((pad + channels[0].length) / RATE) * fps - 1e-4), length = Math.ceil((frames / fps) * RATE) + 1;
  const out = channels.map((c) => {
    const x = new Float32Array(Math.max(length, pad + c.length));
    x.set(c, pad);
    return x;
  });
  return { channels: out, start: frame / fps, frame, pad: pad / RATE, duration: frames / fps };
}

/**
 * Seat gentle effects inside the music: each is set a fixed distance below the
 * score as it plays at that moment, so none stands out and none disappears.
 * Returns a gain in dB for every clip.
 */
const BELOW = { whoosh: 5, riser: 5.5, ambience: 13, foley: 9, pop: 8, ui: 8 };
export function seatInMusic(rendered, music) {
  return rendered.map(({ item, channels, ...clip }) => {
    if (!item.gentle) return 0;
    // A transition is weighed against the music around its moment, not under its whole echo.
    const start = item.passage ? item.time - 1 : clip.start, duration = item.passage ? 2.5 : clip.duration;
    const bed = music.map((m) => {
      const from = Math.round((start - m.start) * RATE), a = Math.max(0, from), b = Math.min(m.channels[0].length, from + Math.round(duration * RATE));
      return b - a > RATE / 4 ? loudness(m.channels.map((c) => c.subarray(a, b)), 1.5) : -120;
    }).reduce((a, b) => Math.max(a, b), -120);
    if (bed < -60) return 0;
    const change = bed - (BELOW[item.category] || 7) + (item.gain || 0) - loudness(channels, 0.4);
    return Math.max(-20, Math.min(5, change));
  });
}
