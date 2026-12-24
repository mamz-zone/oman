import { eqResponse, waveform } from "../core/dsp.js";
import { h } from "./dom.js";

/** Drawings made of plain boxes: they look the same in every UXP version and resize with the panel. */

export const COLORS = {
  whoosh: "#6fb7e8", impact: "#f0783c", riser: "#e9b949", ui: "#9ad17b", pop: "#9ad17b",
  glitch: "#c58af0", foley: "#c9b79a", ambience: "#5f8f86", sub: "#b4523a", stinger: "#e9b949",
};

const box = (left, top, width, height, color, opacity) =>
  h("div", { class: "mark", style: { left, top: `${top}px`, width, height: `${height}px`, backgroundColor: color, ...(opacity ? { opacity: String(opacity) } : {}) } });

/**
 * The whole range at a glance: motion on top, one stroke per sound in the
 * middle, then speech and the music's intensity. Time runs left to right, as on
 * the timeline, in both languages.
 */
export function drawStrip({ start, end, energy, sfx, music, speech }) {
  const at = (t) => Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100)), pct = (v) => `${v.toFixed(3)}%`, span = (a, b) => pct(Math.max(0.3, at(b) - at(a)));
  const marks = [];
  energy.forEach((e, i) => {
    const height = Math.round(2 + (e / 10) * 20);
    marks.push(box(pct(at(start + i)), 26 - height, span(start + i, start + i + 0.9), height, "#3d3d3d"));
  });
  for (const s of sfx) {
    if (s.category === "ambience") marks.push(box(pct(at(s.time)), 60, span(s.time, s.time + s.duration), 2, COLORS.ambience, s.enabled ? 1 : 0.25));
    else {
      const height = Math.round(8 + s.importance * 2);
      marks.push(box(pct(Math.min(99.4, at(s.time))), 58 - height, "2px", height, COLORS[s.category], s.enabled ? 1 : 0.25));
    }
  }
  for (const s of speech) marks.push(box(pct(at(s.start)), 65, span(s.start, s.end), 3, "#8a8378"));
  for (const m of music) {
    const height = Math.round(3 + m.energy * 2);
    marks.push(box(pct(at(m.start)), 96 - height, span(m.start, m.end), height, "#6a57a8"));
  }
  return h("div", { class: "drawing strip" }, marks);
}

export function drawWave(channels) {
  const bars = 120, peaks = waveform(channels, bars);
  return h("div", { class: "drawing wave" }, Array.from(peaks, (p, i) => {
    const height = Math.max(1, Math.round(Math.min(1, p) * 66));
    return box(`${((i / bars) * 100).toFixed(3)}%`, Math.round((72 - height) / 2), "0.5%", height, "#f0783c");
  }));
}

export function drawEq(fx) {
  const bars = 72, middle = 45, marks = [100, 1000, 10000].map((f) => box(`${((Math.log(f / 20) / Math.log(1000)) * 100).toFixed(2)}%`, 0, "1px", 90, "#303030"));
  for (let i = 0; i < bars; i++) {
    const db = Math.max(-24, Math.min(24, eqResponse(fx, 20 * 1000 ** ((i + 0.5) / bars)))), height = Math.max(2, Math.round((Math.abs(db) / 24) * 42));
    marks.push(box(`${((i / bars) * 100).toFixed(3)}%`, db >= 0 ? middle - height : middle, "1%", height, Math.abs(db) < 0.2 ? "#6d5145" : "#f0783c"));
  }
  return h("div", { class: "drawing eq" }, marks);
}
