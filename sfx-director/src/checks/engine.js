import { diffSignatures, scanTimeline } from "../core/analysis.js";
import { MULTIBAND_EDGES, energy, multiband, splitBands } from "../core/bands.js";
import { GRID_X, GRID_Y, decodeBmp } from "../core/bmp.js";
import { castSounds } from "../core/casting.js";
import { MAX_PROMPT, craftPrompt } from "../core/craft.js";
import { ENDINGS, LENGTHS, buildEnding, nearestNote } from "../core/ending.js";
import { decodeAudio } from "../core/decode.js";
import { DEFAULT_CLIP, NEUTRAL_FX, RATE, renderClip } from "../core/dsp.js";
import { hear, heardAs, quickStereo } from "../core/ear.js";
import { bodyOf, chooseFades, engineer, fadePoints, fitLength, inspect } from "../core/engineer.js";
import { readFilm } from "../core/film.js";
import { CATEGORIES } from "../core/levels.js";
import { contour } from "../core/listen.js";
import { loudness } from "../core/loudness.js";
import { alignToFrames, duck, renderSfx, seatInMusic } from "../core/mix.js";
import { PRESET_IDS, presetFx } from "../core/presets.js";
import { busGains } from "../core/production.js";
import { formatFor } from "../core/prompts.js";
import { SAME_SOUND, alignMusic, apart, climax, noteStarts, portrait } from "../core/sync.js";
import { transitionMap, transitionSounds } from "../core/transitions.js";
import { GOALS, TYPE_IDS, resolveDesign, typeSettings } from "../core/types.js";
import { encodeWav } from "../core/wav.js";
import { sleep } from "../services/host.js";
import { need } from "./tools.js";

/* ---------- test material: always the same, so a result can be compared ---------- */
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function air(seconds, level, colour = 0.3, seed = 11) {
  const rnd = random(seed), x = new Float32Array(Math.round(seconds * RATE));
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y += colour * (rnd() - y);
    x[i] = (y / Math.sqrt(colour)) * 0.5 * level(i / RATE);
  }
  return [x, x.map((v, i) => v * 0.8 + (x[i - 40] || 0) * 0.2)];
}
const whoosh = (centre, width, colour, seed) => air(centre * 2, (t) => Math.exp(-(((t - centre) / width) ** 2)), colour, seed);
const riser = () => air(3.4, (t) => (t < 3 ? (t / 3) ** 2 : Math.exp(-(t - 3) * 20)), 0.2, 5);
function piano(times, seconds) {
  const x = new Float32Array(seconds * RATE), scale = [220, 261.6, 329.6, 392, 440, 523.3];
  times.forEach((t, k) => {
    const f = scale[(k * 5) % 6], from = Math.round(t * RATE);
    for (let i = 0; i < 2 * RATE && from + i < x.length; i++) {
      const s = i / RATE;
      x[from + i] += 0.2 * Math.exp(-s * 2.2) * Math.min(1, s * 250) * (Math.sin(2 * Math.PI * f * s) + 0.4 * Math.sin(4 * Math.PI * f * s));
    }
  });
  return [x, x.slice()];
}
const level = (x) => 10 * Math.log10(energy(x)), fixed = (v, d = 1) => v.toFixed(d);
const passage = { sync: "peak", category: "whoosh", gentle: true, passage: true, lead: 2.3, tail: 2, ring: 3, left: 30, preset: "none", intensity: 0, gain: 0, pan: 0, fadeIn: 0.02, fadeOut: 0.3, duration: 5 };

/** A picture of flat areas, as the scan keeps it. */
const picture = (k) => {
  const cells = new Float32Array(GRID_X * GRID_Y * 3), tones = [[40, 80, 140], [200, 140, 60], [30, 120, 50]][k];
  for (let i = 0; i < GRID_X * GRID_Y; i++) for (let c = 0; c < 3; c++) cells[i * 3 + c] = Math.max(0, Math.min(255, tones[c] + 50 * Math.sin((i % GRID_X) * 0.4 + k * 2 + c) + 30 * Math.cos(Math.floor(i / GRID_X) * 0.6 * (k + 1))));
  return cells;
};
/** Twelve seconds: a cut at 4 s and a dissolve from 7.4 to 8.6 s. */
function testFilm(like) {
  const shots = [0, 1, 2].map(picture), sign = (cells) => ({ ...like, cells, luma: cells.reduce((a, b) => a + b, 0) / cells.length });
  return async (f) => {
    const t = f / 25, m = Math.min(1, Math.max(0, (t - 7.4) / 1.2));
    return sign(t < 4 ? shots[0] : shots[1].map((v, i) => v + (shots[2][i] - v) * m));
  };
}

export const ENGINE_CHECKS = [
  /* what is done to the sound */
  { id: "sound.files", group: "sound", run: async () => {
    const x = whoosh(0.4, 0.15), back = decodeAudio(new Uint8Array(encodeWav({ sampleRate: RATE, channels: x })));
    let off = 0;
    for (let i = 0; i < x[0].length; i++) off = Math.max(off, Math.abs(back.channels[1][i] - x[1][i]));
    need(back.sampleRate === RATE && off < 1e-3, `Written and read back differ by ${off}`);
    return `${RATE} Hz, difference ${off.toExponential(1)}`;
  } },
  { id: "sound.multiband", group: "sound", run: async () => {
    const x = air(1, () => 1, 0.6), parts = splitBands(x[0], MULTIBAND_EDGES), sum = x[0].map((_, i) => parts.reduce((s, p) => s + p[i], 0)), off = Math.abs(level(sum) - level(x[0]));
    need(off < 0.1, `The bands do not add up: ${fixed(off, 2)} dB`);
    const { reduction } = multiband(x, [0, 1, 2, 3].map((b) => ({ threshold: b === 1 ? -40 : 20, ratio: 4, gain: 0 })));
    need(reduction[1] > 4 && !reduction[0] && !reduction[2] && !reduction[3], `Bands are not independent: ${reduction.join(", ")}`);
    return `4 bands at ${MULTIBAND_EDGES.join(", ")} Hz, difference ${fixed(off, 2)} dB, one band held by ${fixed(reduction[1])} dB alone`;
  } },
  { id: "sound.engineer", group: "sound", run: async () => {
    const thin = whoosh(0.8, 0.3, 1), before = inspect(thin), { channels, report } = engineer(thin, { category: "whoosh", gentle: true }), after = inspect(channels);
    need(after.bands[0].level > before.bands[0].level + 2, `No body gained: ${before.bands[0].level} to ${after.bands[0].level} dB`);
    need(report.distance <= 4, `Changed too much: ${report.distance}`);
    // A hit must keep its front: treatment never softens a blow.
    const hit = air(1, (t) => (t < 0.3 ? 0.05 : Math.exp(-(t - 0.3) * 9)), 0.2), jump = (x) => level(x[0].subarray(0.3 * RATE, 0.312 * RATE)) - level(x[0].subarray(0.24 * RATE, 0.29 * RATE)), kept = jump(engineer(hit, { category: "impact", gentle: false }).channels) - jump(hit);
    need(kept > -3, `A hit lost ${fixed(-kept)} dB of its front`);
    return `body ${before.bands[0].level} to ${after.bands[0].level} dB, air ${before.bands[3].level} to ${after.bands[3].level} dB, still the same sound (${report.distance} of 4)`;
  } },
  { id: "sound.length", group: "sound", run: async () => {
    const short = whoosh(0.4, 0.14), long = fitLength(short, { category: "whoosh", lead: 2.3, tail: 2 }), size = (x) => { const b = bodyOf(x, "whoosh"); return b.before + b.after; }, a = size(short), b = size(long.channels), distance = apart(portrait(short), portrait(long.channels));
    need(b > a * 1.35, `Only ${fixed(a, 2)} to ${fixed(b, 2)} s`);
    need(distance < SAME_SOUND, `The character changed: ${fixed(distance, 2)}`);
    return `${fixed(a, 2)} to ${fixed(b, 2)} s, stretched ${long.before}x, character change ${fixed(distance, 2)} of ${SAME_SOUND}`;
  } },
  { id: "sound.passage", group: "sound", run: async () => {
    const out = [];
    for (const own of [false, true]) {
      const r = renderSfx(whoosh(0.5, 0.18), { ...passage, time: 20, own }, { treat: "balanced", timelineFades: true }), env = contour(r.channels), top = env.reduce((a, b) => Math.max(a, b), -120), off = r.start + climax(r.channels, "whoosh") - 20, tail = env.slice(-20).reduce((a, b) => Math.max(a, b), -120);
      need(Math.abs(off) < 0.08, `The peak is ${fixed(off, 3)} s from the scene change`);
      need(tail < top - 24, `The end is still at ${fixed(tail - top)} dB`);
      need(env[2] < top - 24, `The beginning is already at ${fixed(env[2] - top)} dB`);
      out.push(`${fixed(r.channels[0].length / RATE)} s, peak ${Math.round(Math.abs(off) * 1000)} ms off, end ${fixed(tail - top, 0)} dB`);
      await sleep(0);
    }
    return out.join("; ");
  } },
  { id: "sound.endings", group: "sound", run: async () => {
    const song = piano(Array.from({ length: 22 }, (_, i) => 0.4 + i * 0.82), 18), at = nearestNote(song, 12.8), out = [], part = (c, a, b) => level(c[0].subarray(Math.max(0, Math.round(a * RATE)), Math.round(b * RATE)));
    need(at !== null && Math.abs(at - 12.7) < 0.03, `The stop is set at ${at === null ? "nothing" : fixed(at, 3)} s, the note is at 12.700 s`);
    for (const kind of ENDINGS) {
      const { channels: c, lead } = buildEnding({ stereo: song, at }, { kind, length: LENGTHS[kind][2], amount: 1, onNote: true, beat: 0.82 }), from = Math.round(at * RATE) - Math.round(lead * RATE), length = c[0].length / RATE;
      let seam = 0;
      for (let i = 0; i < 240; i++) seam = Math.max(seam, Math.abs(c[0][i] - song[0][from + i]));
      need(c.every((x) => x.every(Number.isFinite)) && seam < 0.01, `${kind}: a jump of ${fixed(seam, 3)} where it joins the music`);
      need(part(c, length - 0.1, length) < part(c, 0, lead) - 35, `${kind}: does not end in silence`);
      need(kind === "fade" || kind === "filter" || part(c, lead, lead + 0.4) > part(c, 0, lead) - 16, `${kind}: too quiet after the stop`);
      out.push(`${kind} ${fixed(length)} s`);
      await sleep(0);
    }
    return out.join(", ");
  } },
  { id: "sound.fades", group: "sound", run: async () => {
    const soft = whoosh(1.5, 0.5), cut = air(3, () => 0.6), a = chooseFades(soft, { category: "whoosh", gentle: true, moment: 1.5 }), b = chooseFades(cut, { category: "whoosh", gentle: true, moment: 1.5 }), points = fadePoints({ ...b, from: 0, length: 3 });
    need(b.fadeOut > a.fadeOut && b.fadeIn > a.fadeIn, "A sound that is cut off needs longer fades");
    need(points.length === 4 && points.every(([t], i) => !i || t > points[i - 1][0]), "Fade points are out of order");
    return `soft ${a.fadeIn}/${a.fadeOut} s, cut off ${b.fadeIn}/${b.fadeOut} s`;
  } },
  { id: "sound.effects", group: "sound", run: async () => {
    const x = whoosh(0.35, 0.12), broken = [], strong = { pitch: 5, speed: 1.4, eq: [6, -6, 6, -6, 6], lowCut: 300, highCut: 5000, reverb: 0.7, delay: 0.6, width: 1.8, chorus: 0.7, punch: 0.8, comp: 0.8, multiband: 0.9, drive: 0.7, crush: 0.5 };
    const good = (channels) => channels.every((c) => c.length && c.every(Number.isFinite)) && level(channels[0]) > -70;
    const list = [...Object.entries(strong).map(([k, v]) => [k, { [k]: v }]), ...PRESET_IDS.map((id) => [id, presetFx(id)])], missing = Object.keys(NEUTRAL_FX).filter((k) => !(k in strong) && !/Size|Time|Feedback|sweep/i.test(k));
    for (const [i, [name, fx]] of list.entries()) {
      if (!good(renderClip(x, { ...DEFAULT_CLIP, fx }, {}).channels)) broken.push(name);
      if (i % 4 === 0) await sleep(0);
    }
    for (const change of [{ reverse: true }, { trimStart: 0.1, trimEnd: 0.1 }, { pan: -1, panEnd: 1 }, { fadeIn: 0.2, fadeOut: 0.2 }]) if (!good(renderClip(x, { ...DEFAULT_CLIP, fx: {}, ...change }, {}).channels)) broken.push(Object.keys(change)[0]);
    need(!broken.length, `Broken: ${broken.join(", ")}`);
    need(!missing.length, `Not covered: ${missing.join(", ")}`);
    return `${Object.keys(strong).length} effects and ${PRESET_IDS.length} presets`;
  } },
  { id: "sound.loudness", group: "sound", run: async () => {
    // The reference tone of BS.1770: 997 Hz at full scale in both channels reads 0 LKFS.
    const x = Float32Array.from({ length: RATE * 2 }, (_, i) => 0.1 * Math.sin((2 * Math.PI * 997 * i) / RATE)), l = loudness([x, x], 1), got = typeof l === "number" ? l : l.max ?? l.integrated;
    need(Math.abs(got + 20) < 0.3, `Read ${got}, expected -20`);
    return `${fixed(got, 2)} LUFS for a tone of -20`;
  } },
  { id: "sound.mix", group: "sound", run: async () => {
    const loud = () => { const c = whoosh(0.8, 0.4).map((v) => v.map((s) => s * 1.4)); return { channels: c, start: 0, item: { time: 0.8, category: "whoosh", gentle: true } }; }, clips = [loud(), loud(), loud()], gains = await busGains(clips), sum = clips[0].channels[0].map((_, i) => clips.reduce((s, c, k) => s + c.channels[0][i] * gains[k], 0)), peak = sum.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    need(peak <= 1, `The sum still clips at ${fixed(peak, 2)}`);
    const f = alignToFrames(whoosh(0.3, 0.1), 1.013, 25);
    need(Math.abs(f.start * 25 - Math.round(f.start * 25)) < 1e-6 && Math.abs(f.start + f.pad - 1.013) < 1e-3, "Sounds do not keep their exact time between frames");
    return `three loud sounds together peak at ${fixed(20 * Math.log10(peak))} dB`;
  } },
  { id: "sound.music", group: "sound", run: async () => {
    const song = piano(Array.from({ length: 22 }, (_, i) => 0.4 + i * 0.82), 20), target = 9.05, { channels, anchors } = await alignMusic(song, [target], async () => sleep(0)), near = noteStarts(channels).reduce((b, n) => Math.min(b, Math.abs(n.time - target)), 9);
    need(anchors.length === 1 && near < 0.02 && channels[0].length === song[0].length, `Nearest note is ${fixed(near, 3)} s from the scene change`);
    const quiet = channels.map((c) => c.slice());
    duck(quiet, 0, [{ start: 5, end: 8 }], -9);
    const part = (x) => level(x[0].subarray(6 * RATE, 7 * RATE)), drop = part(quiet) - part(channels);
    need(drop < -7, `Music under speech only drops ${fixed(drop)} dB`);
    const seats = seatInMusic([{ channels: whoosh(0.8, 0.3), start: 8, item: { time: 8.8, gentle: true, category: "whoosh" }, production: {} }], [{ channels, start: 0 }]);
    need(seats.every(Number.isFinite), "A sound could not be seated in the music");
    return `a note lands ${Math.round(near * 1000)} ms from the scene change, ${fixed(drop)} dB under speech`;
  } },

  /* what decides about the sound */
  { id: "design.scan", group: "design", run: async (ctx) => {
    const signature = testFilm({}), first = await signature(0);
    need(diffSignatures(first, first).fraction === 0, "One picture differs from itself");
    const scan = await scanTimeline({ getSignature: signature, fps: 25, startFrame: 0, endFrame: 300, edits: [], spans: [] }), at = (t, d) => scan.events.some((e) => Math.abs((e.moment ?? e.time) - t) < d), list = scan.events.map((e) => `${e.type} ${fixed(e.moment ?? e.time, 2)}`).join(", ");
    need(at(4, 0.03), `The cut at 4.00 was not found: ${list}`);
    need(at(8, 0.3), `The dissolve around 8.00 was not found: ${list}`);
    ctx.film = await readFilm({ events: scan.events, samples: scan.samples, fps: 25, start: 0, end: 12 });
    return `${list}; ${ctx.film.shots.length} shots, ${ctx.film.pace}`;
  } },
  { id: "design.transitions", group: "design", needs: "design.scan", run: async (ctx) => {
    ctx.map = transitionMap(ctx.film, "cuts");
    need(ctx.map.length === 2, `${ctx.map.length} transitions instead of 2`);
    ctx.design = resolveDesign({ ...ctx.settings, goal: "transitions" });
    const { sfx } = transitionSounds([], { transitions: ctx.map, design: ctx.design, start: 0, end: 12, fps: 25, used: [], speech: [], language: ctx.settings.language, film: ctx.film, style: ctx.settings.transitionStyle, seed: "check", level: ctx.settings.level }, []);
    need(sfx.length >= 2 && sfx.every((x) => ["whoosh", "riser"].includes(x.category)), "Transitions did not get their sounds");
    need(new Set(sfx.map((x) => x.prompt)).size === sfx.length, "Two transitions got the same idea");
    ctx.planned = sfx;
    return sfx.map((x) => `${x.category} at ${fixed(x.time, 2)}`).join(", ");
  } },
  { id: "design.listening", group: "design", run: async () => {
    const kinds = { whoosh: whoosh(0.8, 0.3), riser: riser(), click: air(0.3, (t) => (t < 0.02 ? 1 : 0), 0.6) }, best = (x) => { const h = heardAs(hear(quickStereo({ sampleRate: RATE, channels: x }))); return Object.keys(h).sort((a, b) => h[b] - h[a])[0]; };
    const a = best(kinds.whoosh), b = best(kinds.riser), c = best(kinds.click);
    need(a === "whoosh", `A whoosh was heard as ${a}`);
    need(b === "riser", `A riser was heard as ${b}`);
    need(c !== "whoosh" && c !== "riser", `A click was heard as ${c}`);
    return `whoosh, riser, and a click as ${c}`;
  } },
  { id: "design.casting", group: "design", needs: "design.transitions", run: async (ctx) => {
    const file = (name, x) => ({ path: `/check/${name}`, name, folders: "", f: { ...hear(quickStereo({ sampleRate: RATE, channels: x })), print: portrait(x) } }), files = [];
    for (let i = 0; i < 6; i++) files.push(file(`W${i}.wav`, whoosh(0.6 + i * 0.12, 0.25 + i * 0.03, 0.1 + i * 0.14, 20 + i)));
    files.push(file("R1.wav", riser()), file("car horn.wav", piano([0.1], 2)), file("click.wav", air(0.3, (t) => (t < 0.02 ? 1 : 0), 0.6)));
    const items = ctx.planned.map((x) => ({ ...x })), empty = castSounds(items, files, { seed: 3 }), chosen = items.map((x) => x.file || "").filter(Boolean);
    need(!empty.length && chosen.length === items.length, `${empty.length} transitions got no sound`);
    need(new Set(chosen).size === chosen.length, "One file was used twice");
    need(!chosen.some((n) => /horn|click/.test(n)), `Chose ${chosen.join(", ")}`);
    return chosen.map((n) => n.replace("/check/", "")).join(", ");
  } },
  { id: "design.prompts", group: "design", run: async () => {
    let longest = 0;
    for (const c of CATEGORIES) for (const gentle of [true, false]) longest = Math.max(longest, craftPrompt("soft air moving across the room", c, gentle, c === "whoosh").length);
    need(longest <= MAX_PROMPT, `A description has ${longest} characters, the limit is ${MAX_PROMPT}`);
    for (const goal of Object.keys(GOALS)) for (const id of TYPE_IDS) {
      const design = resolveDesign({ ...typeSettings(id), goal }), format = formatFor({ design });
      need(design.categories && format.system.length > 500 && format.schema.type === "object", `${id} with ${goal} is incomplete`);
    }
    return `${TYPE_IDS.length} kinds of video, ${Object.keys(GOALS).length} goals, longest description ${longest} of ${MAX_PROMPT} characters`;
  } },
  { id: "design.pictures", group: "design", run: async () => {
    const width = 4, height = 2, stride = 12, b = new Uint8Array(54 + stride * height), v = new DataView(b.buffer);
    b[0] = 0x42;
    b[1] = 0x4d;
    v.setUint32(10, 54, true);
    v.setInt32(18, width, true);
    v.setInt32(22, height, true);
    v.setUint16(28, 24, true);
    b[54 + 1] = 200;
    const image = decodeBmp(b);
    need(image.bytes[image.at(0, 1) + 1] === 200, "A picture was read upside down");
    return undefined;
  } },
];
