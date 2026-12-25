import { toBase64 } from "./bytes.js";
import { exists } from "./files.js";
import { sleep } from "./host.js";
import { log } from "./log.js";

/**
 * The hearing model (CLAP) in a small WebView. It is started only when sounds
 * are to be judged, and closed again when it has been idle, because it holds
 * about 200 MB. If this Premiere cannot run it, everything else goes on
 * without it, and `state()` says why.
 */
const PAGE = "plugin:/hearing/index.html", START_MS = 90000, SOUND_MS = 30000, IDLE_MS = 90000;
let view = null, starting = null, status = { state: "idle" }, waiting = new Map(), count = 0, idle = 0;

export const state = () => status;
export const isIncluded = () => exists("plugin:/hearing/model.js");

function receive(event) {
  let data = event && event.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return;
    }
  }
  if (!data || typeof data.hearing !== "string") return;
  if (data.hearing === "ready") status.done && status.done({ ms: data.ms });
  else if (data.hearing === "failed") status.done && status.done({ reason: data.reason });
  else if (data.hearing === "heard") {
    const answer = waiting.get(data.id);
    waiting.delete(data.id);
    if (answer) answer(data);
  }
}

function close() {
  if (view && view.parentNode) view.parentNode.removeChild(view);
  view = null;
  starting = null;
  for (const answer of waiting.values()) answer({ error: "closed" });
  waiting = new Map();
}

/** The model needs a browser from 2021 or later (WebAssembly SIMD); After Effects 2022 to 2024 bring an older one. */
const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
export const TOO_OLD = "the browser inside this program is too old for it";
const tooOld = () => Boolean(globalThis.__sfxOldPanel) && !WebAssembly.validate(SIMD);

/** Whether this package has the model and this program could run it. */
export const canHear = async () => !tooOld() && isIncluded();

/** Start the model once. Resolves with true when it can hear. */
export function startHearing() {
  if (status.state === "unavailable") return Promise.resolve(false);
  starting = starting || (async () => {
    if (!(await isIncluded())) {
      status = { state: "unavailable", reason: "not included in this package" };
      return false;
    }
    if (tooOld()) {
      status = { state: "unavailable", reason: TOO_OLD };
      return false;
    }
    let done;
    const result = new Promise((resolve) => (done = resolve));
    status = { state: "starting", done };
    window.addEventListener("message", receive);
    try {
      view = document.createElement("webview");
      view.setAttribute("id", "hearing");
      view.setAttribute("width", "8px");
      view.setAttribute("height", "8px");
      // Some versions deliver the messages to the element, others to the window.
      view.addEventListener("message", receive);
      view.addEventListener("loaderror", (e) => done({ reason: `the page did not load (${(e && (e.message || e.code)) || "unknown"})` }));
      view.setAttribute("src", PAGE);
      document.body.appendChild(view);
    } catch (error) {
      done({ reason: error.message });
    }
    const timer = setTimeout(() => done({ reason: `no answer within ${START_MS / 1000} s` }), START_MS), answer = await result;
    clearTimeout(timer);
    if (answer.reason) {
      close();
      status = { state: "unavailable", reason: answer.reason };
      log("hearing", "The hearing model cannot run here", answer.reason);
      return false;
    }
    status = { state: "ready", ms: answer.ms };
    log("hearing", `CLAP is ready after ${answer.ms} ms`);
    return true;
  })();
  return starting;
}
/** Let a failed start be tried again, for the check tab. */
export function resetHearing() {
  close();
  status = { state: "idle" };
}

function pack(wave) {
  const bytes = new Uint8Array(wave.length * 2);
  for (let i = 0; i < wave.length; i++) {
    const s = Math.round(Math.max(-1, Math.min(1, wave[i])) * 32767);
    bytes[2 * i] = s & 255;
    bytes[2 * i + 1] = (s >> 8) & 255;
  }
  return toBase64(bytes);
}

/** The meaning of a sound (stereo, 48 kHz), packed as text, or null when it could not be heard. */
export async function understand([l, r]) {
  if (!(await startHearing())) return null;
  clearTimeout(idle);
  const id = ++count, n = Math.min(l.length, 480000), wave = new Float32Array(n);
  for (let i = 0; i < n; i++) wave[i] = (l[i] + r[i]) / 2;
  const answer = await new Promise((resolve) => {
    waiting.set(id, resolve);
    const timer = setTimeout(() => { waiting.delete(id); resolve({ error: "too slow" }); }, SOUND_MS), finish = waiting.get(id);
    waiting.set(id, (data) => { clearTimeout(timer); finish(data); });
    view.postMessage({ hearing: "hear", id, audio: pack(wave) });
  });
  idle = setTimeout(() => { if (!waiting.size && status.state === "ready") { close(); status = { state: "idle" }; } }, IDLE_MS);
  if (idle && idle.unref) idle.unref();
  if (answer.error) {
    log("hearing", "A sound could not be understood", answer.error);
    if (answer.error === "too slow") {
      close();
      status = { state: "unavailable", reason: `slower than ${SOUND_MS / 1000} s for one sound` };
    }
    return null;
  }
  status.last = answer.ms;
  await sleep(0);
  return answer.meaning;
}
