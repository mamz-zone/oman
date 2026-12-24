import test from "node:test";
import assert from "node:assert/strict";
import { createHost } from "./mock-host.mjs";
import { PHRASES } from "../src/core/phrases.js";
import { bestMeaning, meaningOf, support, surelyOther } from "../src/core/meaning.js";
import { fitness, hear, namedAs } from "../src/core/ear.js";
import { FRAMES, melPicture, tenSeconds } from "../src/hearing/mel.js";
import { closeSounds, hearAll, hearFor, openSounds, understoodCount } from "../src/services/sound-index.js";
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
  for (const [name, make] of Object.entries(files)) host.files.set(`${root}/${name}`, new Uint8Array(encodeWav({ sampleRate: RATE, channels: make() })));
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

test("base64 matches Node in both directions", () => {
  for (const n of [0, 1, 2, 3, 512, 4097]) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 73 + 11) & 255);
    assert.equal(toBase64(bytes), Buffer.from(bytes).toString("base64"));
    assert.deepEqual(fromBase64(toBase64(bytes)), bytes);
  }
});
