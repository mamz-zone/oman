/**
 * Runs inside a small WebView of the plugin: a browser engine, because the
 * plugin's own one is not made for models. Everything it needs lies beside it,
 * and it can reach nothing else. The model and its engine arrive as scripts,
 * the one way of loading files that works from a folder on every system.
 */
import * as ort from "onnxruntime-web/wasm";
import { FRAMES, melPicture } from "./mel.js";

const host = window.uxpHost || window.parent, tell = (message) => host.postMessage(message, "*");
const parts = {};

function bytesOf(base64) {
  const text = atob(base64), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}
window.hearingPart = (name, list) => {
  // Long files come in pieces, so no single string gets too large.
  const pieces = list.map(bytesOf), all = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) { all.set(p, at); at += p.length; }
  parts[name] = all;
};
const load = (name) =>
  new Promise((done, fail) => {
    const script = document.createElement("script");
    script.src = `./${name}.js`;
    script.onload = () => (parts[name] ? done(parts[name]) : fail(new Error(`${name} is empty`)));
    script.onerror = () => fail(new Error(`${name} could not be loaded`));
    document.head.appendChild(script);
  });

const session = (async () => {
  const started = Date.now();
  ort.env.wasm.wasmBinary = (await load("engine")).buffer;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  const model = await load("model"), made = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  delete parts.model;
  delete parts.engine;
  tell({ hearing: "ready", ms: Date.now() - started });
  return made;
})();
session.catch((error) => tell({ hearing: "failed", reason: String((error && error.message) || error).slice(0, 300) }));

const toBase64 = (bytes) => {
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
};
/** What a sound means, as 512 numbers of one byte. */
async function understand(wave) {
  const made = await session, input = new ort.Tensor("float32", melPicture(wave), [1, 1, FRAMES, 64]), v = (await made.run({ input_features: input })).audio_embeds.data;
  let top = 0;
  for (const x of v) top = Math.max(top, Math.abs(x));
  return toBase64(Uint8Array.from(v, (x) => Math.round((x / top) * 127) & 255));
}

let queue = Promise.resolve();
window.addEventListener("message", ({ data }) => {
  if (!data || data.hearing !== "hear") return;
  queue = queue.then(async () => {
    const started = Date.now();
    try {
      const raw = bytesOf(data.audio), wave = Float32Array.from(new Int16Array(raw.buffer, 0, raw.length >> 1), (x) => x / 32768);
      tell({ hearing: "heard", id: data.id, meaning: await understand(wave), ms: Date.now() - started });
    } catch (error) {
      tell({ hearing: "heard", id: data.id, error: String((error && error.message) || error).slice(0, 300) });
    }
  });
});
tell({ hearing: "loading" });
