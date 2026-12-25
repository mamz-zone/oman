/**
 * Professional endings for a piece of music that has to stop at a chosen
 * moment. Each one is made from the music itself, and starts with the untouched
 * music, so where it joins the clip nothing is heard.
 */
import { energy, filter, steep } from "./bands.js";
import { RATE, biquad, limit, resample } from "./dsp.js";
import { buildPassage, hall } from "./passage.js";
import { noteStarts } from "./sync.js";

export const ENDINGS = ["reverb", "echo", "riser", "tape", "filter", "hit", "fade"];
/** Seconds: what the length slider means for each kind, and where it starts. */
export const LENGTHS = { reverb: [1.5, 9, 4.5], echo: [1.5, 8, 4], riser: [1, 6, 3], tape: [0.4, 3, 1.2], filter: [1, 8, 3.5], hit: [1.5, 8, 4], fade: [1, 10, 4] };
/** These need a second sound beside the music: a rise and a whoosh, or a hit. */
export const NEEDS_SOUND = { riser: ["riser", "whoosh"], hit: ["impact"] };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), gainOf = (db) => 10 ** (db / 20), S = (seconds) => Math.round(seconds * RATE);
const peak = (stereo) => Math.max(...stereo.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
const both = (stereo, work) => stereo.map(work), silence = (n) => [new Float32Array(n), new Float32Array(n)];
const loud = (stereo, from, to) => { const a = Math.max(0, S(from)), b = Math.max(a + 1, S(to)); return Math.sqrt((energy(stereo[0].subarray(a, b)) + energy(stereo[1].subarray(a, b))) / 2); };
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
function addTo(out, sound, at, gain = 1) {
  out.forEach((x, c) => { const s = sound[c]; for (let i = Math.max(0, -at); i < s.length && at + i < x.length; i++) x[at + i] += s[i] * gain; });
}

/* ---------- the music around the stop ---------- */

/** Seconds of one beat, and how sure that is (0-1), from the notes before the stop. */
export function beatOf(stereo) {
  const step = 480, notes = noteStarts(stereo), n = Math.floor(stereo[0].length / step), line = new Float32Array(n + 8);
  for (const { time, strength } of notes) {
    const b = Math.round((time * RATE) / step);
    for (let k = -2; k <= 2; k++) if (b + k >= 0) line[b + k] = Math.max(line[b + k], strength * (1 - Math.abs(k) / 3));
  }
  let whole = 1e-9, best = { score: 0, lag: 0 };
  for (const v of line) whole += v * v;
  const at = (lag) => { let s = 0; for (let i = 0; i + lag < n; i++) s += line[i] * line[i + lag]; return s / whole / Math.max(0.2, 1 - lag / n); };
  for (let lag = 33; lag <= 100; lag++) {
    // Beats near 100 a minute are the likely ones; a real beat also repeats at twice its length.
    const score = (at(lag) + at(lag * 2) * 0.5) * Math.exp(-0.5 * (Math.log2(lag / 60) / 0.75) ** 2);
    if (score > best.score) best = { score, lag };
  }
  const sure = clamp((best.score - 0.35) / 0.7, 0, 1);
  return { seconds: best.lag ? (best.lag * step) / RATE : 0.6, sure };
}

/** Notes with their strength; those the bass or the kick plays too count more, for the beat falls on them. */
function weighed(stereo) {
  const notes = noteStarts(stereo), deep = both(stereo, (x) => steep(x, "lowpass", 150));
  if (loud(deep, 0, deep[0].length / RATE) < loud(stereo, 0, stereo[0].length / RATE) * 0.1) return notes;
  const low = noteStarts(deep);
  return notes.map((n) => ({ ...n, strength: n.strength + 0.7 * low.reduce((m, l) => (Math.abs(l.time - n.time) < 0.045 ? Math.max(m, l.strength) : m), 0) }));
}

const REACH = 0.3;
/** The note nearest to the wished moment, or null when there is none close by. */
export function nearestNote(stereo, at, reach = REACH) {
  let best = null;
  const from = Math.max(0, at - 5), part = both(stereo, (x) => x.subarray(S(from), S(at + 1.5)));
  if (part[0].length < RATE) return null;
  for (const { time, strength } of weighed(part)) {
    const off = Math.abs(from + time - at), score = strength - off * 2;
    if (off <= reach && score > -0.1 && (!best || score > best.score)) best = { time: from + time, score };
  }
  // A breath before it, so no other ending catches the front of the note.
  return best && Math.max(0, best.time - 0.01);
}

/** The kind that suits this music best, and why, in one word. */
export function suggest(stereo, at) {
  const before = both(stereo, (x) => x.subarray(S(Math.max(0, at - 12)), S(at))), near = loud(before, before[0].length / RATE - 1, before[0].length / RATE), all = loud(before, 0, before[0].length / RATE);
  if (near < all * 0.3) return { kind: "fade", why: "quiet" };
  const { seconds, sure } = beatOf(before);
  if (sure > 0.6) return seconds < 0.56 ? { kind: "hit", why: "driving" } : { kind: "echo", why: "beat" };
  return { kind: "reverb", why: "calm" };
}

/* ---------- parts ---------- */

/** The room answering to `send`, at `db` against the music just before the stop. */
function room(send, lead, seconds, db, reference, dark = 0.4) {
  const wet = hall(send, seconds, dark).map((x) => filter(x, biquad("highpass", 90)));
  const answer = Math.max(1e-6, loud(wet, lead, lead + 0.4)), gain = Math.min((reference * gainOf(db)) / answer, 60);
  return both(wet, (x) => x.map((v) => v * gain));
}
/** A filter that travels, from an exact copy of the sound to `to` Hz. */
function closing(stereo, from, until, { type, start, to, curve = 1 }) {
  return both(stereo, (x) => {
    const out = x.slice(), a = S(from), b = Math.max(a + 1, S(until)), B = 64, state = [0, 0, 0, 0];
    for (let i = a; i < x.length; i += B) {
      const p = clamp((i - a) / (b - a), 0, 1) ** curve, c = biquad(type, start * (to / start) ** p, 0.6);
      for (let j = i; j < Math.min(x.length, i + B); j++) {
        const v = x[j], y = c.b0 * v + state[0];
        state[0] = c.b1 * v - c.a1 * y + state[1];
        state[1] = c.b2 * v - c.a2 * y;
        const z = c.b0 * y + state[2];
        state[2] = c.b1 * y - c.a1 * z + state[3];
        state[3] = c.b2 * y - c.a2 * z;
        const blend = smooth((j - a) / S(0.15));
        out[j] = v * (1 - blend) + z * blend;
      }
    }
    return out;
  });
}
/** The last word of the music: it holds until the stop and is gone `soft` seconds later. */
function stopAt(stereo, lead, soft) {
  const at = S(lead), n = Math.max(1, S(soft));
  return both(stereo, (x) => { const out = x.slice(); for (let i = at; i < out.length; i++) out[i] *= i >= at + n ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (i - at)) / n); return out; });
}

/** A deep, dark hit taken from the strongest note of the music, played slower, with its own floor under it. */
function hitFromMusic(stereo, at) {
  const from = Math.max(0, at - 8), part = both(stereo, (x) => x.subarray(S(from), S(at + 0.6))), notes = weighed(part).filter((n) => n.time < part[0].length / RATE - 0.4).sort((a, b) => b.strength - a.strength);
  const start = S(notes.length ? notes[0].time : Math.max(0, part[0].length / RATE - 0.8)), size = S(1.1);
  const slow = (rate, cut, fall) => both(part, (x) => {
    const piece = new Float32Array(Math.ceil(size * rate) + 64);
    piece.set(x.subarray(start, Math.min(x.length, start + piece.length)));
    const y = steep(resample(piece, rate, size), "lowpass", cut);
    for (let i = 0; i < y.length; i++) y[i] *= Math.exp(-i / S(fall)) * smooth(i / 240) * smooth((y.length - i) / S(0.2));
    return y;
  });
  const body = slow(0.5, 1400, 0.22), floor = slow(0.25, 110, 0.42), a = loud(body, 0, 0.4), b = loud(floor, 0, 0.4);
  addTo(body, floor, 0, Math.min(12, (a / Math.max(1e-6, b)) * 1.3));
  return body;
}

/* ---------- the endings ---------- */

/**
 * @param {{stereo:[Float32Array,Float32Array], at:number}} music some seconds of it around the stop, and where in them it stops
 * @param {{kind:string, length:number, amount:number, onNote:boolean, beat:number, sounds?:object, most?:number, room?:number}} p
 *   `amount` 0-1.5; `sounds` other recordings to use, by category; `most` seconds it may reach back;
 *   `room` seconds free after the stop
 * @returns {{channels:[Float32Array,Float32Array], lead:number}} the stop is at `lead` seconds
 */
export function buildEnding({ stereo, at }, p) {
  const { kind, length, amount = 1, onNote = false, beat = 0.6, sounds = {}, most = Infinity, room: free = Infinity } = p;
  const wish = { reverb: Math.min(2, beat * 2), echo: beat + 0.1, riser: length + 0.2, tape: 0.2, filter: length + 0.2, hit: Math.min(2, beat * 2), fade: length + 0.1 }[kind];
  const lead = clamp(Math.min(wish, most), 0.1, at), after = { reverb: length + 1.5, echo: length + 2.5, riser: 4.5, tape: length + 2, filter: 2.6, hit: length + 1.5, fade: 1.2 }[kind], total = S(lead) + S(Math.min(after, free));
  const music = both(stereo, (x) => { const y = new Float32Array(total), from = S(at) - S(lead); y.set(x.subarray(from, Math.min(x.length, from + total))); return y; });
  const reference = Math.max(loud(music, lead - 0.8, lead), loud(music, Math.max(0, lead - 2), lead) * 0.7), wetDb = 20 * Math.log10(Math.max(0.02, amount)), soft = onNote ? clamp(beat * 0.55, 0.18, 0.42) : 0.035; // the note it lands on is still played
  /** The room opens towards the stop, so it blooms instead of switching on. */
  const send = (sound, before = 1.5) => both(sound, (x) => x.map((v, i) => v * smooth(1 - (lead - i / RATE) / Math.min(before, lead))));
  let out;

  if (kind === "reverb") {
    out = stopAt(music, lead, soft);
    addTo(out, room(send(out), lead, length * 1.05, -3.5 + wetDb, reference, 0.38), 0);
  } else if (kind === "echo") {
    out = stopAt(music, lead - 0.02, 0.02);
    // The last beat comes back in time, each time softer, darker and from the other side.
    const size = S(Math.min(beat, lead - 0.02)), count = Math.max(2, Math.round(length / beat)), fall = clamp(gainOf(-34 / count), 0.35, 0.82), from = S(lead) - size, edge = S(0.012);
    let last = both(music, (x) => { const y = x.slice(from, from + size + edge); for (let i = 0; i < edge; i++) { y[i] *= i / edge; y[y.length - 1 - i] *= i / edge; } return y; });
    const repeats = silence(total);
    for (let k = 1; k <= count; k++) {
      last = both(last, (x) => filter(filter(x, biquad("lowpass", Math.max(700, 9000 * 0.72 ** k), 0.6)), biquad("highpass", Math.min(320, 70 * 1.22 ** k), 0.6)));
      const side = (k % 2 ? 1 : -1) * 0.45, g = 0.95 * fall ** (k - 1) * Math.min(1.25, amount);
      addTo(repeats, [last[0].map((v) => v * (1 - Math.max(0, side))), last[1].map((v) => v * (1 + Math.min(0, side)))], S(lead) + (k - 1) * size, g);
    }
    addTo(out, repeats, 0);
    addTo(out, room(repeats, lead, Math.max(1.6, length * 0.6), -13 + wetDb, reference, 0.45), 0);
  } else if (kind === "tape") {
    // The machine is switched off at the stop: it runs down evenly until it stands still.
    const ran = Math.min(length, Math.max(0.2, (stereo[0].length / RATE - at) * 2)), start = S(lead), n = S(ran), cut = biquad("lowpass", 9000, 0.6);
    out = both(music, (x, c) => {
      const y = new Float32Array(total), src = stereo[c], base = S(at);
      y.set(x.subarray(0, start));
      for (let i = 0; i < n && start + i < total; i++) {
        const t = i / n, q = base + n * (t - (t * t) / 2), j = Math.floor(q), f = q - j, a = src[j - 1] || 0, b = src[j] || 0, d = src[j + 1] || 0, e = src[j + 2] || 0;
        y[start + i] = (b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)))) * Math.min(1, (1 - t) * 4) ** 0.7;
      }
      return y;
    });
    const low = both(out, (x) => { const y = x.slice(); y.fill(0, 0, start); return filter(y, cut); });
    if (amount > 0.02) addTo(out, room(low, lead, 1.8, -15 + wetDb, reference, 0.5), 0);
  } else if (kind === "filter") {
    const shut = closing(music, lead - Math.min(length, lead - 0.05), lead, { type: "lowpass", start: 16000, to: 20000 * (150 / 20000) ** clamp(0.55 + 0.45 * amount, 0.3, 1.1), curve: 0.8 }), a = lead - Math.min(length, lead - 0.05);
    out = both(shut, (x) => x.map((v, i) => { const y = clamp((i / RATE - a) / (lead - a), 0, 1); return v * (1 - 0.35 * y) * (y > 0.86 ? Math.cos(((y - 0.86) / 0.14) * (Math.PI / 2)) : 1); }));
    addTo(out, room(send(out, length), lead, 2.4, -12 + wetDb, reference, 0.55), 0);
  } else if (kind === "fade") {
    const a = lead - Math.min(length, lead - 0.05);
    out = both(music, (x) => x.map((v, i) => { const y = clamp((i / RATE - a) / (lead - a), 0, 1); return y >= 1 ? 0 : v * Math.cos((y ** 1.15 * Math.PI) / 2) ** 1.4; }));
    addTo(out, room(send(out, length), lead, 2, -22 + wetDb, reference, 0.5), 0);
  } else if (kind === "hit") {
    out = stopAt(music, lead - 0.02, 0.02);
    const hit = sounds.impact ? trimmed(sounds.impact) : hitFromMusic(stereo, at), top = loudest(hit), place = silence(total);
    addTo(place, hit, S(lead) - (sounds.impact ? S(top.at) : 0), (reference * gainOf(5 + wetDb)) / Math.max(1e-6, top.level));
    addTo(out, place, 0);
    addTo(out, room(place, lead, length, -5 + wetDb, reference, 0.5), 0);
  } else {
    // The music grows thinner while the rise takes its place; at the stop only the whoosh passes on.
    const rise = Math.min(length, lead - 0.05), thin = closing(music, lead - rise, lead, { type: "highpass", start: 20, to: 60 + 260 * Math.min(1, amount), curve: 1.5 });
    out = stopAt(thin, lead - 0.03, 0.03);
    const own = both(stereo, (x) => x.slice(Math.max(0, S(at - 4)), S(at))), tail = Math.min(1.1, free * 0.4), ring = clamp(free - tail, 0.3, 3.2);
    const shaped = (category, given, made, lead, tail, ring) => buildPassage(given || made(), { category, gentle: true, lead, tail, ring, depth: "deep", ...(given ? { own: true, engineer: "balanced", left: tail + ring } : {}) });
    const climb = shaped("riser", sounds.riser, () => own, rise, 0.35, Math.min(1.2, ring)), pass = shaped("whoosh", sounds.whoosh, () => air(own), Math.min(rise, 1.1), tail, ring), part = silence(total);
    addTo(part, climb, S(lead) - S(rise), 0.55 / Math.max(1e-6, loud(climb, rise - 0.3, rise)));
    addTo(part, pass, S(lead) - S(Math.min(rise, 1.1)), 1 / Math.max(1e-6, loud(pass, Math.min(rise, 1.1) - 0.15, Math.min(rise, 1.1) + 0.25)));
    addTo(out, part, 0, (reference * gainOf(1 + wetDb)) / Math.max(1e-6, loud(part, lead - 0.15, lead + 0.25)));
  }
  return { channels: finished(out, lead, free, clamp(peak(music), 0.89, 1)), lead };
}

/** Music has little air of its own: bring out what there is, smeared until no note is left. */
function air(stereo) {
  const n = S(3), y = both(stereo, (x) => { const z = new Float32Array(n); z.set(x.subarray(Math.max(0, x.length - n))); return filter(z, biquad("highpass", 300, 0.6)); }), wet = hall(hall(y, 2.5, 0.05), 1.5, 0.05);
  return both(wet, (x) => x.map((v, i) => v * (0.05 + 0.95 * Math.sin((Math.PI * i) / n) ** 2)));
}
/** Leading silence of a recorded hit would make it late. */
const trimmed = (stereo) => both(stereo, (x) => x.slice(0, S(6)));
function loudest(stereo) {
  const step = S(0.01), n = Math.floor(stereo[0].length / step), e = Array.from({ length: n }, (_, b) => loud(stereo, (b * step) / RATE, ((b + 1) * step) / RATE));
  let top = 0;
  e.forEach((v) => { top = Math.max(top, v); });
  const first = Math.max(0, e.findIndex((v) => v > top * 0.35)), at = (first * step) / RATE;
  return { at, level: loud(stereo, at, at + 0.35) };
}

/** Silence at the very end, no peak over -1 dB unless the music has them, nothing longer than it is heard, and an unchanged first moment. */
function finished(out, lead, free, allowed) {
  limit(out, 20 * Math.log10(allowed));
  let end = out[0].length;
  const block = S(0.02);
  while (end > S(lead) + block * 4 && Math.max(...out.map((x) => x.subarray(end - block, end).reduce((a, v) => Math.max(a, Math.abs(v)), 0))) < 0.0007) end -= block;
  const fade = Math.min(end - S(lead), S(Math.min(1.2, free === Infinity ? 1.2 : free * 0.4)));
  return both(out, (x) => { const y = x.slice(0, end); for (let i = 0; i < fade; i++) y[end - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade); return y; });
}
