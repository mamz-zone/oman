import { eqResponse, waveform } from "../core/dsp.js";
import { h } from "./dom.js";

export const COLORS = {
  whoosh: "#6fb7e8", impact: "#f0783c", riser: "#e9b949", ui: "#9ad17b", pop: "#9ad17b",
  glitch: "#c58af0", foley: "#c9b79a", ambience: "#5f8f86", sub: "#b4523a", stinger: "#e9b949",
};

const canvas = (width, height, cls) => h("canvas", { width, height, class: cls, style: { width: `${width}px`, height: `${height}px` } });

/**
 * The whole range at a glance: picture energy on top, one stroke per sound in
 * the middle, then speech and the music's intensity. Time runs left to right,
 * as on the timeline, in both languages.
 */
export function drawStrip(width, { start, end, energy, sfx, music, speech }) {
  const H = 96, el = canvas(width, H, "strip"), c = el.getContext("2d");
  const x = (t) => ((t - start) / (end - start)) * width;
  c.fillStyle = "#161616";
  c.fillRect(0, 0, width, H);
  c.fillStyle = "#3a3a3a";
  energy.forEach((e, i) => {
    const height = 2 + (e / 10) * 22;
    c.fillRect(x(start + i), 28 - height, Math.max(1, x(start + 1) - x(start) - 1), height);
  });
  for (const s of sfx) {
    c.fillStyle = COLORS[s.category];
    c.globalAlpha = s.enabled ? 1 : 0.22;
    const strength = Math.max(8, Math.min(26, 30 + s.gain));
    if (s.category === "ambience") c.fillRect(x(s.time), 59, Math.max(2, x(s.time + s.duration) - x(s.time)), 2);
    else c.fillRect(Math.min(width - 2, x(s.time)), 58 - strength, 2, strength);
  }
  c.globalAlpha = 1;
  c.fillStyle = "#8a8378";
  for (const s of speech) c.fillRect(x(s.start), 64, Math.max(1, x(s.end) - x(s.start)), 3);
  if (music.length) {
    c.beginPath();
    c.moveTo(x(music[0].start), H);
    music.forEach((m) => {
      const y = H - 3 - (m.energy / 10) * 20;
      c.lineTo(x(m.start), y);
      c.lineTo(x(m.end) - 1, y);
    });
    c.lineTo(x(music[music.length - 1].end), H);
    c.closePath();
    c.fillStyle = "#5a4a8c";
    c.fill();
  }
  return el;
}

export function drawWave(width, channels) {
  const H = 72, el = canvas(width, H, "wave"), c = el.getContext("2d");
  c.fillStyle = "#161616";
  c.fillRect(0, 0, width, H);
  if (!channels) return el;
  c.fillStyle = "#f0783c";
  const peaks = waveform(channels, Math.floor(width / 2));
  peaks.forEach((p, i) => {
    const height = Math.max(1, p * (H - 6));
    c.fillRect(i * 2, (H - height) / 2, 1, height);
  });
  return el;
}

export function drawEq(width, fx) {
  const H = 90, el = canvas(width, H, "eq"), c = el.getContext("2d");
  const y = (db) => H / 2 - (Math.max(-24, Math.min(24, db)) / 24) * (H / 2 - 4);
  const x = (f) => (Math.log(f / 20) / Math.log(1000)) * width;
  c.fillStyle = "#161616";
  c.fillRect(0, 0, width, H);
  c.fillStyle = "#2c2c2c";
  for (const f of [100, 1000, 10000]) c.fillRect(x(f), 0, 1, H);
  c.fillRect(0, y(0), width, 1);
  c.beginPath();
  for (let px = 0; px <= width; px += 2) {
    const v = y(eqResponse(fx, 20 * 1000 ** (px / width)));
    if (px === 0) c.moveTo(px, v);
    else c.lineTo(px, v);
  }
  c.strokeStyle = "#f0783c";
  c.lineWidth = 2;
  c.stroke();
  return el;
}
