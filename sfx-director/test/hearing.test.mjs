import test from "node:test";
import assert from "node:assert/strict";
import { createHost } from "./mock-host.mjs";
import { PHRASES } from "../src/core/phrases.js";
import { bestMeaning, meaningOf, support, surelyOther } from "../src/core/meaning.js";
import { fitness, hear, namedAs } from "../src/core/ear.js";
import { FRAMES, melPicture, tenSeconds } from "../src/hearing/mel.js";
import { closeSounds, folderCounts, hearAll, hearFor, heardCount, markUnusable, openSounds, understoodCount } from "../src/services/sound-index.js";
import { listSounds } from "../src/services/library.js";
import { resetHearing, startHearing, state, understand } from "../src/services/hearing.js";
import { encodeWav } from "../src/core/wav.js";
import { RATE } from "../src/core/dsp.js";
import { fromBase64, toBase64 } from "../src/services/bytes.js";

const phrase = (kind) => PHRASES[kind][0];
let seed = 9;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const whoosh = () => { let y = 0; const x = Float32Array.from({ length: 1.6 * RATE }, (_, i) => ((y += 0.3 * (rnd() - y)) * Math.exp(-(((i / RATE - 0.8) / 0.3) ** 2)))); return [x, x.slice()]; };

/** A WebView that answers like the hearing page. `says` maps a call number to a group of phrases. */
function setup({ included = true, says = () => "whoosh", start = "ready", files = {} } = {}) {
  const host = createHost({ frameFile: async () => new Uint8Array(1) }), listeners = new Set(), root = `${host.home}/S`, log = { views: 0, heard: 0 };
  globalThis.__sfxHost = host.modules;
  if (included) { host.dirs.add("plugin:/hearing"); host.files.set("plugin:/hearing/model.js", new Uint8Array(1)); }
  const send = (data) => setTimeout(() => listeners.forEach((f) => f({ data })), 0);
  globalThis.window = { addEventListener: (n, f) => listeners.add(f) };
  globalThis.document = {
    createElement: () => ({ setAttribute() {}, addEventListener() {}, parentNode: null, postMessage: ({ id, audio }) => { const kind = says(++log.heard, audio); if (kind) send(kind === "error" ? { hearing: "heard", id, error: "broken" } : { hearing: "heard", id, meaning: phrase(kind), ms: 5 }); } }),
    body: { appendChild: (v) => { log.views++; v.parentNode = { removeChild: () => (v.parentNode = null) }; send(start === "ready" ? { hearing: "ready", ms: 3 } : { hearing: "failed", reason: "no engine" }); } },
  };
  host.dirs.add(root);
  for (const [name, make] of Object.entries(files)) name.split("/").slice(0, -1).reduce((at, part) => (host.dirs.add(`${at}/${part}`), `${at}/${part}`), root), host.files.set(`${root}/${name}`, new Uint8Array(encodeWav({ sampleRate: RATE, channels: make() })));
  resetHearing();
  closeSounds();
  return { host, root, log };
}
test.after(() => { delete globalThis.window; delete globalThis.document; resetHearing(); });

test("the table tells its own phrases apart", () => {
  for (const kind of Object.keys(PHRASES)) for (const p of PHRASES[kind]) {
    const m = meaningOf(p);
    assert.equal(bestMeaning(m), kind);
    assert.ok(Math.abs(Object.values(m).reduce((a, b) => a + b, 0) - 1) < 0.01);
  }
  assert.ok(support(meaningOf(phrase("whoosh")), "whoosh") > 0.8 && support(meaningOf(phrase("voice")), "whoosh") < 0.2 && surelyOther(meaningOf(phrase("vehicle"))));
});

test("the model sees ten seconds, whatever the length", () => {
  const short = tenSeconds(Float32Array.from({ length: 150000 }, (_, i) => i + 1));
  assert.deepEqual([short.length, short[150000], short[450000]], [480000, 1, 0], "whole repeats, then silence");
  assert.equal(tenSeconds(new Float32Array(900000)).length, 480000);
  const picture = melPicture(Float32Array.from({ length: 48000 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / 48000)));
  assert.equal(picture.length, FRAMES * 64);
  const middle = Array.from(picture.slice(50 * 64, 51 * 64)), loudest = middle.indexOf(Math.max(...middle));
  assert.ok(loudest > 14 && loudest < 21, `1 kHz lies in band ${loudest}`);
});

test("a sound that only looks like a whoosh is refused once it is understood", () => {
  const f = hear(whoosh()), file = (name, m) => ({ path: name, name, folders: "", named: namedAs(name, ""), f, m: m && meaningOf(phrase(m)) });
  assert.ok(fitness(file("SK_01.wav", "whoosh"), "whoosh") > fitness(file("SK_01.wav"), "whoosh"));
  for (const other of ["voice", "vehicle", "animal", "object"]) assert.equal(fitness(file("SK_01.wav", other), "whoosh"), null, other);
  assert.ok(fitness(file("whoosh 1.wav", "voice"), "whoosh") < 0.5 && fitness(file("whoosh 1.wav", "whoosh"), "whoosh") > 0.8);
});

test("only likely sounds are sent to the model, and what it says is kept", async () => {
  const files = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`SK_${i}.wav`, whoosh])), { root, log } = setup({ files, says: (n) => (n % 2 ? "whoosh" : "vehicle") });
  const index = await openSounds(root), found = await hearFor(index, { whoosh: 2 }, { onProgress() {}, check() {} });
  assert.deepEqual([log.views, log.heard, understoodCount(index), found.whoosh], [1, 6, 6, 3]);
  const again = await openSounds(root, { fresh: true });
  assert.equal(understoodCount(again), 6);
  await hearFor(again, { whoosh: 2 }, { onProgress() {}, check() {} });
  assert.equal(log.heard, 6, "nothing is judged twice");
});

test("without the model, or when it cannot start, the plugin goes on by ear", async () => {
  for (const options of [{ included: false }, { start: "failed" }]) {
    const { root } = setup({ ...options, files: { "SK_1.wav": whoosh, "whoosh.wav": whoosh } }), index = await openSounds(root), found = await hearFor(index, { whoosh: 1 }, { onProgress() {}, check() {} });
    assert.ok(found.whoosh >= 1 && understoodCount(index) === 0);
    assert.equal(state().state, "unavailable");
    assert.ok(state().reason);
    assert.equal(await startHearing(), false, "it is not tried again for every sound");
  }
});

test("a sound the model fails on is skipped, and Stop works in between", async () => {
  const { root } = setup({ files: { "SK_1.wav": whoosh, "SK_2.wav": whoosh }, says: (n) => (n === 1 ? "error" : "whoosh") }), index = await openSounds(root);
  await hearAll(index, {});
  assert.equal(understoodCount(index), 1);
  assert.equal(typeof (await understand(whoosh())), "string");
  const other = setup({ files: { "SK_1.wav": whoosh, "SK_2.wav": whoosh } }), next = await openSounds(other.root);
  let calls = 0;
  await assert.rejects(hearAll(next, { check: () => { if (++calls > 2) throw new Error("CANCELLED"); } }), /CANCELLED/);
});

/** Folders as deep as real collections: eight levels, folder names with dots, one large folder first. */
const deep = () => Object.fromEntries([...Array.from({ length: 12 }, (_, i) => `A big pack/SK_${i}.wav`), "B/SK_20.wav", "C v1.25/x/SK_21.wav", "D/1/2/3/4/5/6/7/SK_22.wav", "SK_23.wav"].map((n) => [n, whoosh]));

test("stopped half way, ear and model have been in every folder, and go on from there", async () => {
  const { root, host, log } = setup({ files: deep() }), index = await openSounds(root);
  assert.equal(index.files.length, 16);
  let last = null;
  await assert.rejects(hearAll(index, { onProgress: (p) => (last = p), check: () => { if (heardCount(index) >= 6) throw new Error("CANCELLED"); } }), /CANCELLED/);
  const rows = Object.fromEntries(folderCounts(index).map((r) => [r.name, r]));
  for (const name of ["A big pack", "B", "C v1.25", "D", ""]) assert.ok(rows[name].heard >= 1, `${name} was heard`);
  assert.equal(rows.D.inside, 1);
  assert.ok(understoodCount(index) >= 2 && last.all === 16 && last.able, "the model works while the ear goes on");
  const next = await openSounds(root, { fresh: true }), known = heardCount(next), asked = log.heard;
  assert.ok(known >= 6 && understoodCount(next) === understoodCount(index), "all of it was kept");
  await hearAll(next, {});
  assert.deepEqual([heardCount(next), understoodCount(next), log.heard], [16, 16, asked + 16 - understoodCount(index)], "every file, and none twice");
  assert.equal((await listSounds(root)).filter((x) => x.source === "folder").length, 16, "the folder beside ElevenLabs is searched as deeply");
  host.files.set(`${root}/B/_SK_20.wav`, Uint8Array.from([0, 5, 22, 7, ...new Array(300).fill(0)]));
  assert.equal((await openSounds(root, { fresh: true })).files.length, 16, "a Mac companion file is no sound");
});

test("a run with enough sounds still gets to know more folders", async () => {
  const { root } = setup({ files: { ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`A/whoosh ${i}.wav`, whoosh])), "B/deep/SK_1.wav": whoosh, "C/SK_2.wav": whoosh } }), index = await openSounds(root);
  await hearFor(index, { whoosh: 1 }, { onProgress() {}, check() {} });
  assert.ok(folderCounts(index).every((r) => r.heard === r.files && r.understood > 0));
});

test("a file without a sound in it is offered once at most", async () => {
  const { root, host } = setup({ files: { "whoosh.wav": whoosh } });
  host.files.set(`${root}/whoosh broken.wav`, new Uint8Array(20000));
  const index = await openSounds(root), broken = index.files.find((f) => /broken/.test(f.name));
  await markUnusable(index, broken.path, new Error("EIO: the device is not ready"));
  assert.ok(!broken.f, "a drive that is away says nothing about the file");
  await markUnusable(index, broken.path, new Error("UNSUPPORTED_AUDIO"));
  assert.equal(fitness((await openSounds(root, { fresh: true })).files.find((f) => /broken/.test(f.name)), "whoosh"), null);
});

test("base64 matches Node in both directions", () => {
  for (const n of [0, 1, 2, 3, 512, 4097]) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 73 + 11) & 255);
    assert.equal(toBase64(bytes), Buffer.from(bytes).toString("base64"));
    assert.deepEqual(fromBase64(toBase64(bytes)), bytes);
  }
});
