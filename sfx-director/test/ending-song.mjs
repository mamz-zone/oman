import { RATE } from "../src/core/dsp.js";
/** A calm piece with a note every `beat` seconds, over a held chord. */
export function song({ seconds = 24, beat = 0.8, from = 0.4 } = {}) {
  const n = Math.round(seconds * RATE), x = new Float32Array(n), notes = [220, 277.2, 329.6, 440];
  for (let i = 0; i < n; i++) x[i] = 0.03 * (Math.sin((2 * Math.PI * 110 * i) / RATE) + Math.sin((2 * Math.PI * 165 * i) / RATE));
  for (let k = 0; from + k * beat < seconds - 0.1; k++) {
    const s = Math.round((from + k * beat) * RATE), f = notes[k % 4];
    for (let i = 0; i < 2 * RATE && s + i < n; i++) x[s + i] += 0.2 * Math.min(1, i / 150) * Math.exp(-i / RATE / 0.7) * (Math.sin((2 * Math.PI * f * i) / RATE) + 0.4 * Math.sin((4 * Math.PI * f * i) / RATE) * Math.exp(-i / RATE));
  }
  return [x, x.map((v) => v * 0.9)];
}
export const rms = (c, from, to) => { let s = 0, n = 0; for (let i = Math.max(0, Math.round(from * RATE)); i < Math.min(c[0].length, Math.round(to * RATE)); i++, n++) s += (c[0][i] ** 2 + c[1][i] ** 2) / 2; return 10 * Math.log10(s / Math.max(1, n) + 1e-12); };
