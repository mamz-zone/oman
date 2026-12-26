import test from "node:test";
import assert from "node:assert/strict";
import { createHost } from "./mock-host.mjs";
import { rms, song } from "./ending-song.mjs";
import { ENDINGS, LENGTHS, beatOf, buildEnding, nearestNote, suggest } from "../src/core/ending.js";
import { RATE } from "../src/core/dsp.js";
import { decodeWav, encodeWav } from "../src/core/wav.js";
import { applyEnding, currentMusic, gatherSounds, hearEnding, lengthRange, loadMusic, makeEnding, removeEnding } from "../src/ending.js";
import { removeEarlier } from "../src/pipeline.js";
import { loadSelectedClip } from "../src/clip.js";
import { readTimeline } from "../src/premiere/timeline.js";
import { closeSounds } from "../src/services/sound-index.js";
import { DEFAULT_SETTINGS } from "../src/services/settings.js";

const music = song(), at = nearestNote(music, 14.7), usual = (kind, more = {}) => buildEnding({ stereo: music, at }, { kind, length: LENGTHS[kind][2], onNote: true, beat: 0.8, ...more });

test("the stop lands on the nearest note, the beat is known, and a kind is suggested", () => {
  assert.ok(Math.abs(at - 14.79) < 0.02, `${at}`);
  assert.equal(nearestNote(song({ beat: 3 }), 8), null, "no note close by");
  const { seconds } = beatOf(music.map((c) => c.subarray(3 * RATE, 15 * RATE)));
  assert.ok(Math.abs(seconds - 0.8) < 0.02, `${seconds}`);
  assert.ok(ENDINGS.includes(suggest(music, at).kind));
});

test("every ending joins without a jump, rings on after the stop and ends in silence", () => {
  for (const kind of ENDINGS) for (const amount of [0, 1, 1.5]) {
    const { channels: c, lead } = usual(kind, { amount }), from = Math.round(at * RATE) - Math.round(lead * RATE), length = c[0].length / RATE;
    for (let i = 0; i < 480; i++) assert.ok(Math.abs(c[0][i] - music[0][from + i]) < 0.004, `${kind} differs at sample ${i}`);
    assert.ok(c.every((x) => x.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)), kind);
    assert.ok(rms(c, length - 0.05, length) < -62, `${kind} ends at ${rms(c, length - 0.05, length)}`);
    // Never a click: no step far beyond those of the music.
    const step = (x) => x.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - x[i - 1])) : 0), 0);
    assert.ok(step(c[0]) < step(music[0]) * 2.6, `${kind} steps ${step(c[0])} against ${step(music[0])}`);
  }
});

test("each kind does what its name says", () => {
  const level = (kind, a, b) => { const r = usual(kind); return rms(r.channels, r.lead + a, r.lead + b); }, before = rms(music, at - 2, at);
  assert.ok(level("reverb", 0.6, 1) > before - 20 && level("reverb", 3.4, 3.8) < before - 25, "the hall rings and fades");
  const echo = usual("echo"), beats = [0, 1, 2, 3].map((k) => rms(echo.channels, echo.lead + k * 0.8, echo.lead + k * 0.8 + 0.4));
  assert.ok(beats.every((v, i) => !i || v < beats[i - 1] - 2), `echoes fall: ${beats}`);
  assert.ok(level("hit", 0, 0.3) > before + 1, "the hit stands out");
  assert.ok(level("fade", 0, 0.2) < before - 14);
  // A tape that stops falls in pitch: fewer crossings as it runs down.
  const tape = usual("tape"), crossings = (a, b) => { let n = 0; const x = tape.channels[0]; for (let i = Math.round((tape.lead + a) * RATE); i < (tape.lead + b) * RATE; i++) if (x[i] >= 0 !== x[i + 1] >= 0) n++; return n; };
  assert.ok(crossings(0.8, 1) < crossings(0, 0.2) * 0.6, `${crossings(0.8, 1)} against ${crossings(0, 0.2)}`);
  const riser = usual("riser"), r = (a, b) => rms(riser.channels, riser.lead + a, riser.lead + b);
  assert.ok(r(-0.2, 0.3) > r(1.2, 1.6) + 8 && r(1.2, 1.6) > r(2.6, 3) + 6, "it peaks at the stop and leaves slowly");
  for (const [kind, short, long] of [["reverb", 2, 8], ["echo", 2, 7], ["hit", 2, 7]]) assert.ok(usual(kind, { length: long }).channels[0].length > usual(kind, { length: short }).channels[0].length + RATE, `${kind} follows its length`);
  assert.ok(usual("reverb", { room: 1 }).channels[0].length <= RATE * (usual("reverb").lead + 1) + 1, "never longer than the space left");
});

const wav = (channels) => new Uint8Array(encodeWav({ sampleRate: RATE, channels }));
function setup(options = {}, clip = {}) {
  const host = createHost({ frameFile: async () => new Uint8Array(), duration: 40, voice: { name: "song.wav", start: 2, end: 22, inPoint: 1, ...clip }, ...options }), item = host.audio[0].items[0];
  globalThis.__sfxHost = host.modules;
  item.source.duration = 24;
  item.selected = true;
  host.files.set(`${host.home}/Movies/song.wav`, wav(music));
  host.log.playhead = 14.2; // 13.2 s into the song; its nearest note is at 13.2
  return { host, items: () => host.audio.flatMap((t) => t.items), named: (re) => host.audio.flatMap((t) => t.items).filter((i) => re.test(i.name)) };
}
/** What the timeline plays between two times, from the files on it. */
const played = (host, from, to) => { const out = new Float32Array(Math.round((to - from) * RATE)); for (const i of host.audio[0].items) { const x = decodeWav(host.files.get(i.source.path)).channels[0]; for (let k = 0; k < out.length; k++) { const t = from + k / RATE; if (t >= i.start - 1e-9 && t < i.end - 1e-9) out[k] += x[Math.round((t - i.start + i.inPoint) * RATE)] || 0; } } return out; };

test("an ending is put on the timeline, swapped, moved and undone", async () => {
  const { host, items, named } = setup(), level = (await items()[0].getComponentChain()).getComponentAtIndex(0).getParam(1);
  level.value = 0.09;
  let m = await loadMusic();
  assert.ok(Math.abs(m.stop - 14.19) < 0.02 && m.onNote, `${m.stop}`);
  assert.deepEqual([m.source, m.kind, m.old], ["playhead", null, null]);
  const made = makeEnding(m, { kind: "reverb" }), heard = hearEnding(m, made);
  assert.ok(heard[0].length > made.channels[0].length + RATE);
  assert.deepEqual(await applyEnding(m, made), { kept: true, extras: 0 });
  let [cut] = named(/song/), [end] = named(/ending_reverb/);
  assert.equal(items().length, 2, "nothing of the music is left behind the ending");
  assert.ok(Math.abs(cut.end - end.start) < 1e-6 && end.start < m.stop, "no gap");
  assert.equal((await end.getComponentChain()).getComponentAtIndex(0).getParam(1).value, 0.09, "at the clip's volume");
  // Across the joint the timeline plays exactly the music, sample for sample.
  const joint = played(host, end.start - 0.1, end.start + 0.05), whole = music[0].subarray(Math.round((end.start - 0.1 - 1) * RATE));
  joint.forEach((v, i) => assert.ok(Math.abs(v - whole[i]) < 2e-3, `sample ${i}: ${v} against ${whole[i]}`));

  m = await loadMusic({ again: m });
  assert.deepEqual([m.kind, m.end, Math.abs(m.stop - 14.19) < 0.02], ["reverb", 22, true]);
  await applyEnding(m, makeEnding(m, { kind: "tape" }));
  assert.equal(items().length, 2);
  assert.ok(named(/ending_tape/).length === 1 && Math.abs(named(/song/)[0].end - named(/ending_tape/)[0].start) < 1e-6);

  // Later than the first stop: the music comes back up to the new one.
  host.log.playhead = 19;
  items().forEach((i) => (i.selected = /ending/.test(i.name)));
  m = await loadMusic();
  assert.ok(m.old && Math.abs(m.stop - 18.99) < 0.03, `found from its ending: ${m.stop}`);
  await applyEnding(m, makeEnding(m, { kind: "hit" }));
  [cut] = named(/song/); [end] = named(/ending_hit/);
  assert.ok(items().length === 2 && Math.abs(cut.end - end.start) < 1e-6);
  const mid = played(host, 16, 16.2);
  mid.forEach((v, i) => assert.ok(Math.abs(v - music[0][15 * RATE + i]) < 2e-3));

  m = await loadMusic({ again: m });
  await removeEnding(m);
  assert.deepEqual(items().map((i) => [i.name, i.start, i.end]), [["song.wav", 2, 22]]);
});

test("other endings one after another do not creep backwards", async () => {
  const { items, named } = setup();
  let m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "riser" }));
  const first = named(/song/)[0].end;
  for (const kind of ["reverb", "echo", "riser", "echo", "riser"]) {
    m = await loadMusic({ again: m });
    await applyEnding(m, makeEnding(m, { kind }));
    assert.equal(named(/song/)[0].end, first, kind);
  }
  assert.equal(items().length, 2);
  // Moved by the user as a pair, it comes back whole at its new place.
  const [cut] = named(/song/), [end] = named(/_ending_/);
  for (const i of [cut, end]) { i.start += 3; i.end += 3; }
  cut.selected = true;
  await removeEnding(await currentMusic(await loadMusic()));
  assert.deepEqual(items().map((i) => [i.name, i.start, i.end]), [["song.wav", 5, 25]]);
});

test("the next clip is never touched, and neither is another piece of the same song", async () => {
  const { host, items } = setup(), first = items()[0], next = Object.assign(Object.create(Object.getPrototypeOf(first)), first, { start: 23, end: 30, inPoint: 3, selected: false });
  host.audio[0].items.push(next);
  host.log.playhead = 21;
  const m = await loadMusic(), made = makeEnding(m, { kind: "reverb", length: 9 });
  await applyEnding(m, made);
  assert.ok(items().some((i) => i.start === 23 && i.end === 30 && i.inPoint === 3), "the neighbour is whole");
  assert.equal(items().length, 3);
  assert.ok(items().find((i) => /ending/.test(i.name)).end <= 23 + 1e-6);
});

test("the end of the clip, short music, and clear errors", async () => {
  const { host, items } = setup();
  assert.equal((await loadMusic({ where: "end", snap: false })).stop, 22);
  host.log.playhead = 35;
  assert.deepEqual((({ source, stop }) => [source, stop])(await loadMusic({ snap: false })), ["end", 22]);
  host.log.playhead = 10;
  items()[0].selected = false;
  assert.equal((await loadMusic()).name, "song.wav", "the only music under the playhead needs no selection");
  host.log.playhead = 30;
  await assert.rejects(loadMusic(), (e) => e.code === "NO_MUSIC_SELECTED");
  const stuck = setup({ noStretch: true }), m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "echo" }));
  await assert.rejects(loadMusic({ again: m }).then(removeEnding), (e) => e.code === "RESTORE_BY_HAND");
  assert.equal(stuck.items().length, 1);
  setup({}, { end: 2.3 });
  await assert.rejects(loadMusic({ where: "end" }), (e) => e.code === "MUSIC_TOO_SHORT");
  setup({}, { end: 6 });
  const short = await loadMusic({ where: "end" });
  assert.ok(lengthRange(short, "fade")[1] < 4 && lengthRange(short, "reverb")[1] === 9);
  for (const kind of ENDINGS) assert.ok(makeEnding(short, { kind, length: 9 }).lead <= 4, kind);
});

test("riser, whoosh and hit come from the user's folder; another take is another sound", async () => {
  const { host } = setup(), folder = `${host.home}/sounds`;
  closeSounds();
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1, noise = (s, level, k) => { let y = 0; const x = Float32Array.from({ length: s * RATE }, (_, i) => ((y += k * (rnd() - y)) / Math.sqrt(k)) * 0.6 * level(i / RATE)); return wav([x, x.slice()]); };
  host.dirs.add(folder);
  for (const k of [0.05, 0.12, 0.3]) { host.files.set(`${folder}/Whoosh ${k}.wav`, noise(1.6, (t) => Math.exp(-(((t - 0.8) / 0.3) ** 2)), k)); host.files.set(`${folder}/Riser ${k}.wav`, noise(4, (t) => (t < 3.6 ? (t / 3.6) ** 2 : Math.exp(-(t - 3.6) * 20)), k)); }
  for (const k of [0.02, 0.05]) host.files.set(`${folder}/Deep Impact ${k}.wav`, noise(2.5, (t) => Math.exp(-t * 2.5), k));
  const m = await loadMusic(), options = { settings: { ...DEFAULT_SETTINGS, libraryFolder: folder }, keys: {}, library: m.library };
  globalThis.fetch = async () => assert.fail("no network");
  const one = await gatherSounds("riser", "folder", options), two = await gatherSounds("riser", "folder", { ...options, take: 1 }), hit = await gatherSounds("hit", "folder", options);
  assert.deepEqual(Object.keys(one.sounds), ["riser", "whoosh"]);
  assert.ok(one.names[0] !== two.names[0] && one.names[1] !== two.names[1], `${one.names} / ${two.names}`);
  assert.ok(hit.sounds.impact, "a hit is found");
  for (const [kind, found] of [["riser", one], ["hit", hit]]) { const e = makeEnding(m, { kind, sounds: found.sounds }), own = makeEnding(m, { kind }); assert.ok(rms(e.channels, e.lead - 0.2, e.lead + 0.4) > -40 && e.channels[0].some((v, i) => Math.abs(v - (own.channels[0][i] || 0)) > 0.01), kind); }
  assert.deepEqual(await gatherSounds("reverb", "folder", options), { sounds: {}, names: [] });
  await assert.rejects(gatherSounds("riser", "folder", { ...options, settings: DEFAULT_SETTINGS }), (e) => e.code === "NO_SOUND_FOLDER");
  await assert.rejects(gatherSounds("hit", "eleven", options), (e) => e.code === "ELEVEN_KEY");
});

test("ElevenLabs is asked for a calm deep sound, once", async () => {
  setup();
  const m = await loadMusic(), asked = [];
  globalThis.fetch = async (url, o) => { asked.push(JSON.parse(o.body)); return new Response(wav(song({ seconds: 3 })), { status: 200 }); };
  const go = (take) => gatherSounds("riser", "eleven", { settings: DEFAULT_SETTINGS, keys: { eleven: "k" }, library: m.library, take });
  await go(0); await go(0);
  assert.equal(asked.length, 2, "one riser and one whoosh, kept for later");
  await go(1);
  assert.equal(asked.length, 4);
  assert.match(asked[0].text, /riser|swell/i);
});

test("music made by the plugin keeps its ending: it is removed with it, and a scan or an edit still works", async () => {
  const { host, items } = setup(), m0 = await loadMusic();
  m0.library.remember(`${host.home}/Movies/song.wav`, { kind: "music", source: `${host.home}/Movies/song.wav`, settings: {} });
  await m0.library.save();
  const m = await loadMusic();
  await applyEnding(m, makeEnding(m, { kind: "filter" }));
  items().forEach((i) => (i.selected = /ending/.test(i.name)));
  assert.equal((await loadSelectedClip()).entry.ending.kind, "filter");
  assert.equal(await removeEarlier(await readTimeline(), ["music"]), 2);
  assert.equal(items().length, 0);
});
