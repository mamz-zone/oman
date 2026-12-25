/** Choosing from the user's own sounds: the right file for every moment, and none twice. */
import { fitness } from "./ear.js";
import { similarity } from "./bank.js";
import { SAME_SOUND, apart } from "./sync.js";

const SOFT = /soft|slow|smooth|gentle|calm|deep|dark|cinematic|warm|air|ambient|long|ناعم|هادئ|هادي|بطي|عميق|سينمائ|خفيف|طويل/i, HARD = /fast|quick|hard|aggressive|distort|glitch|cartoon|comic|funny|whip|laser|8 ?bit|retro|sharp|short|سريع|قوي|حاد|كرتون|مضحك|قصير/i;
const display = (file) => file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
export { display as fileLabel };

/** Small, steady difference between files, so equal ones are not always taken in the same order. */
const dice = (text, seed) => { let h = seed >>> 0; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 2654435761); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

/** Suitability of one file for one planned sound; `null` when it does not serve at all. */
export function suit(file, item, seed = 1) {
  const fit = fitness(file, item.category);
  if (fit === null) return null;
  const f = file.f || {}, name = `${file.name} ${file.folders}`;
  let score = fit * 3 + (file.m ? 0.35 : 0) + dice(file.path, seed) * 0.15;
  if (item.idea) score += similarity(item.idea, `${file.folders} ${file.name}`) * 1.5;
  if (item.gentle) {
    score += (SOFT.test(name) ? 0.5 : 0) - (HARD.test(name) ? 0.7 : 0);
    if (file.f) score += f.deep * 0.9 - Math.max(0, f.air - 0.35) * 1.2 - (f.rise < 0.12 ? 0.7 : 0);
  } else if (HARD.test(name)) score += 0.15;
  if (file.f && item.passage) {
    const body = Math.max(0.05, f.rise + f.fall), wanted = item.category === "riser" ? item.lead * 0.8 : (item.lead + item.tail) * (item.gentle ? 0.5 : 0.35);
    const apart2 = Math.log2(body / wanted);
    // Too short is worse than too long: a long sound can be faded, a short one only stretched so far.
    score -= Math.min(2.2, apart2 < 0 ? -apart2 * 0.6 : apart2 * 0.3);
    if (item.transition && item.transition.to - item.transition.from > 0.7 && apart2 < -1.6) score -= 0.8;
    if (item.transition && item.transition.size === "chapter") score += f.deep * 0.5;
  } else if (file.f && item.duration) score -= Math.min(1, Math.abs(Math.log2(Math.max(0.05, f.seconds) / item.duration)) * 0.2);
  return score;
}

const DIFFERENT = 4.2;
/**
 * Give every item a file. The most important choose first; a file is used once,
 * and one that sounds like a chosen one is passed over. `item.choices` keeps the
 * next best, for a change of mind. Items nothing suits are returned.
 */
export function castSounds(items, files, { used = new Set(), seed = 1 } = {}) {
  const taken = new Set(items.map((x) => x.file).filter(Boolean)), prints = [], empty = [], folders = new Map();
  const ranked = new Map(items.map((item) => [item, files.map((file) => ({ file, score: suit(file, item, seed) })).filter((c) => c.score !== null).map((c) => ({ ...c, score: c.score - (used.has(c.file.path) ? 1.6 : 0) })).sort((a, b) => b.score - a.score).slice(0, 160)]));
  for (const item of items.slice().sort((a, b) => b.importance - a.importance || a.time - b.time)) {
    if (item.file) continue;
    let best = null;
    for (const c of ranked.get(item)) {
      if (taken.has(c.file.path)) continue;
      let score = c.score + (folders.get(item.category) === c.file.folders ? 0.2 : 0);
      if (c.file.f && c.file.f.print) {
        const near = prints.reduce((least, p) => Math.min(least, apart(p, c.file.f.print)), Infinity);
        if (near < SAME_SOUND) continue;
        if (near < DIFFERENT) score -= 0.6;
      }
      if (!best || score > best.score) best = { ...c, score };
      else if (c.score + 0.2 < best.score) break;
    }
    item.choices = ranked.get(item).slice(0, 40).map((c) => c.file.path);
    if (!best) {
      empty.push(item);
      continue;
    }
    take(item, best.file);
    taken.add(best.file.path);
    if (best.file.f && best.file.f.print) prints.push(best.file.f.print);
    folders.set(item.category, best.file.folders);
  }
  return empty;
}

export function take(item, file) {
  item.file = file.path;
  item.label = display(file).slice(0, 60);
  item.own = true;
  item.print = (file.f && file.f.print) || undefined;
  item.tone = (file.f && file.f.tone) || 0;
  // A file that holds a series gives its best single sound.
  item.part = file.f && file.f.parts > 1 && file.f.part && (file.named || {})[item.category] ? file.f.part : null;
}

/** The next file for one item that nobody else in the plan uses. */
export function nextChoice(item, items, files) {
  const others = new Set(items.filter((x) => x !== item).map((x) => x.file)), list = item.choices || [], at = list.indexOf(item.file), byPath = new Map(files.map((f) => [f.path, f]));
  for (let k = 1; k <= list.length; k++) {
    const path = list[(at + k + list.length) % list.length];
    if (path !== item.file && !others.has(path) && byPath.has(path)) return byPath.get(path);
  }
  return null;
}

/** Music for the whole range, best first. */
export function castMusic(files, { seconds, gentle, seed = 1 }) {
  return files.map((file) => {
    const fit = fitness(file, "music");
    if (fit === null) return null;
    const f = file.f || {}, name = `${file.name} ${file.folders}`;
    return { file, score: fit * 3 + dice(file.path, seed) * 0.2 + (gentle ? (SOFT.test(name) || /piano|بيانو/i.test(name) ? 0.8 : 0) - (HARD.test(name) ? 0.8 : 0) - (f.air || 0) : 0) - (f.seconds ? Math.max(0, Math.log2(seconds / f.seconds)) * 0.5 : 0.3) };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map((c) => c.file);
}
