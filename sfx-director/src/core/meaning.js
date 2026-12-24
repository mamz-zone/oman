import { fromBase64 } from "../services/bytes.js";
import { PHRASES } from "./phrases.js";

/** Small numbers packed in text, back to numbers of length one. */
function unpack(base64) {
  const bytes = fromBase64(base64), out = new Float32Array(bytes.length);
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    const v = bytes[i];
    out[i] = v > 127 ? v - 256 : v;
    sum += out[i] * out[i];
  }
  const size = Math.sqrt(sum) || 1;
  return out.map((v) => v / size);
}
let table = null;
const SHARP = 25;

/**
 * What a sound is, 0-1 for every group of phrases, adding up to 1. A group
 * counts by its best phrase: one of them is enough to describe a sound.
 */
export function meaningOf(packed) {
  table = table || Object.entries(PHRASES).map(([kind, list]) => [kind, list.map(unpack)]);
  const x = unpack(packed), raw = table.map(([kind, list]) => [kind, Math.exp(SHARP * Math.max(...list.map((y) => { let s = 0; for (let i = 0; i < 512; i++) s += x[i] * y[i]; return s; })))]), all = raw.reduce((s, [, v]) => s + v, 0);
  return Object.fromEntries(raw.map(([kind, v]) => [kind, Math.round((v / all) * 1000) / 1000]));
}

const clamp = (v) => Math.max(0, Math.min(1, v));
/** Things no transition is made of. */
const OTHER = ["voice", "animal", "vehicle", "bell", "music", "object", "game"];

/**
 * How far the meaning supports a use, as a factor on what the shape says. The
 * model knows what a thing is; how it rises and falls is measured far better
 * by the plugin's own ear, so a riser only has to be moving air or tension.
 */
export function support(m, kind) {
  if (!m) return 1;
  if (kind === "whoosh") return clamp((m.whoosh + m.riser * 0.6 - 0.5) / 0.35);
  if (kind === "riser") return clamp((m.riser + m.whoosh * 0.8 + m.ambience * 0.5 - 0.12) / 0.3);
  if (kind === "music") return clamp((m.music + m.bell * 0.3) / 0.5);
  if (kind === "ambience") return clamp((m.ambience + m.object * 0.2) / 0.5);
  if (kind === "impact" || kind === "sub" || kind === "stinger") return clamp((m.impact + m.music * 0.3 + m.riser * 0.3) / 0.45);
  if (kind === "pop" || kind === "ui") return clamp((m.pop + m.bell * 0.5 + m.game * 0.5) / 0.45);
  if (kind === "glitch") return clamp((m.glitch + m.game * 0.4) / 0.45);
  return 1;
}
/** True when the model is sure the sound is something a transition is not. */
export const surelyOther = (m) => !!m && OTHER.some((k) => m[k] >= 0.7);
/** The group that describes a sound best. */
export const bestMeaning = (m) => Object.entries(m).sort((a, b) => b[1] - a[1])[0][0];
