import { dataDir, join, writeText } from "./files.js";

/** What the plugin did recently, kept so a fault can be located after it happened. */
const entries = [];
let lastError = null, saving = null;

export function log(area, message, detail = "") {
  entries.push({ time: new Date().toISOString().slice(11, 23), area, message, detail: String(detail).slice(0, 600) });
  if (entries.length > 400) entries.shift();
}

export function logError(area, error) {
  const e = error || {};
  lastError = { time: new Date().toISOString(), area, code: e.code || "", message: e.message || String(error), stack: String(e.stack || "").split("\n").slice(0, 8).join("\n") };
  log(area, `ERROR ${lastError.code || ""} ${lastError.message}`, lastError.stack);
  if (!saving) {
    saving = (async () => writeText(join(await dataDir(), "log.txt"), logText()))().catch(() => {}).then(() => (saving = null));
  }
}

/** Time an operation and record how it ended. */
export async function track(area, message, work) {
  const started = Date.now();
  try {
    const result = await work();
    log(area, message, `${Date.now() - started} ms`);
    return result;
  } catch (error) {
    if (!error || error.code !== "CANCELLED") log(area, `FAILED ${message}`, `${Date.now() - started} ms, ${(error && error.message) || error}`);
    throw error;
  }
}

export const recentError = () => lastError;
export const logText = () => entries.map((e) => `${e.time} [${e.area}] ${e.message}${e.detail ? ` | ${e.detail}` : ""}`).join("\n");
