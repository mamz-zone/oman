import { decodeAudio } from "../core/decode.js";
import { fitness, hear, namedAs, quickStereo } from "../core/ear.js";
import { meaningOf } from "../core/meaning.js";
import { hash } from "./bytes.js";
import { AppError } from "./errors.js";
import { dataDir, ensureDir, join, readBytes, readRecord, writeRecord } from "./files.js";
import { startHearing, understand } from "./hearing.js";
import { sleep } from "./host.js";
import { log } from "./log.js";
import { findSounds, spread } from "./sound-files.js";

/**
 * The user's own sound folder. All files are listed at once; listening takes
 * longer, so it goes where it is needed first and is remembered: every run
 * knows the collection better, and nothing is listened to twice.
 */
const VERSION = 1;
let open = null;

/** Open a folder: its files with what is already known about them. Fails when it cannot be read. */
export async function openSounds(root, { onProgress = () => {}, fresh = false } = {}) {
  if (!root) throw new AppError("NO_SOUND_FOLDER");
  if (open && open.root === root && !fresh && Date.now() - open.listed < 60000) return open;
  const store = join(await ensureDir(join(await dataDir(), "sounds")), `${hash(root)}.json`), saved = await readRecord(store, {}), known = saved.version === VERSION && saved.heard ? saved.heard : {};
  const { files, other, unread } = await findSounds(root, { onProgress });
  if (!files.length) throw new AppError(unread ? "SOUND_FOLDER_UNREADABLE" : "SOUND_FOLDER_EMPTY", root);
  for (const file of files) {
    file.named = namedAs(file.name, file.folders);
    const old = known[file.key];
    if (old && (!file.size || !old.s || old.s === file.size)) {
      file.f = old.f;
      if (old.e) { file.e = old.e; file.m = meaningOf(old.e); }
    }
  }
  open = { root, store, files, other, unread, listed: Date.now() };
  log("sounds", `${files.length} files, ${files.filter((f) => f.f).length} known by ear`, other ? `${other} in formats that cannot be read` : "");
  return open;
}

/** Forget the listing, so the next use reads the folder again. */
export const closeSounds = () => void (open = null);

export const heardCount = (index) => index.files.filter((f) => f.f).length;
/** What is known about each folder inside the chosen one, with everything deeper counted in. */
export function folderCounts(index) {
  const tops = new Map();
  for (const f of index.files) {
    const row = tops.get(f.top) || { name: f.top, files: 0, heard: 0, understood: 0, inside: new Set() };
    row.files++;
    if (f.f) row.heard++;
    if (f.m || (f.f && f.f.silent)) row.understood++;
    if (f.dir !== f.top) row.inside.add(f.dir);
    tops.set(f.top, row);
  }
  return [...tops.values()].map((r) => ({ ...r, inside: r.inside.size }));
}

async function save(index) {
  const heard = {};
  for (const file of index.files) if (file.f) heard[file.key] = { s: file.size, f: file.f, ...(file.e ? { e: file.e } : {}) };
  await writeRecord(index.store, { version: VERSION, heard }).catch((error) => log("sounds", "Could not store what was heard", error.message));
}

/** The start of a file, decoded: enough to know it by. */
async function openStart(file) {
    if (file.size > 150e6) throw new Error("very large");
    const bytes = await readBytes(file.path).catch((error) => { throw Object.assign(new Error(error.message), { away: true }); }), most = /\.mp3$/i.test(file.name) ? 900e3 : 5e6, part = bytes.length > most ? bytes.slice(0, most) : bytes;
    const audio = decodeAudio(part);
    return { audio, seconds: (audio.channels[0].length / audio.sampleRate) * (bytes.length / part.length) };
}

/** Listen to one file: its shape, measured by the plugin's own ear. Returns its audio when it could be opened. */
async function listenTo(file) {
  try {
    const { audio, seconds } = await openStart(file);
    file.f = hear(quickStereo(audio), seconds);
    return audio;
  } catch (error) {
    // A drive that is away for a moment says nothing about the sound.
    if (!error.away) file.f = { silent: true, bad: true };
    log("sounds", `Could not listen to ${file.name}`, error.message);
    return null;
  }
}

/** A file that turned out to hold no sound is not offered again. */
export async function markUnusable(index, path, error) {
  const file = index && index.files.find((f) => f.path === path);
  if (!file || !/^(UNSUPPORTED|EMPTY)_AUDIO$|^(Invalid|Unsupported) /.test(error.message)) return;
  file.f = { silent: true, bad: true };
  await save(index);
}

/** Ask the model about audio that is already open. */
async function grasp(file, audio) {
  const packed = await understand(quickStereo(audio, 10)).catch(() => null);
  if (!packed) return;
  file.e = packed;
  file.m = meaningOf(packed);
}

/** Listen to files in the given order until `enough()` or the time is over. Returns how many. */
export async function listenThrough(index, queue, { enough = () => false, budgetMs = Infinity, onProgress = () => {}, check = () => {} } = {}) {
  const started = Date.now();
  let done = 0;
  try {
    for (const file of queue) {
      check();
      if (enough() || Date.now() - started > budgetMs) break;
      await listenTo(file);
      onProgress(++done, queue.length);
      if (done % 400 === 0) await save(index);
      await sleep(0);
    }
  } finally {
    if (done) await save(index);
  }
  return done;
}

/** Ask the hearing model what files are. Returns false when it cannot run here. */
export async function understandFiles(index, files, { check = () => {}, onProgress = () => {}, enough = () => false, budgetMs = Infinity } = {}) {
  const queue = files.filter((f) => !f.m && f.f && !f.f.silent);
  if (!queue.length) return true;
  if (!(await startHearing())) return false;
  const started = Date.now();
  let done = 0;
  try {
    for (const file of queue) {
      check();
      if (enough() || Date.now() - started > budgetMs) break;
      const opened = await openStart(file).catch(() => null);
      if (opened) await grasp(file, opened.audio);
      onProgress(++done, queue.length);
      if (done % 100 === 0) await save(index);
    }
  } finally {
    if (done) await save(index);
  }
  return true;
}

const shuffled = (list, seed) => list.map((x, i) => [Math.imul((i + 1) ^ seed, 2654435761) >>> 0, x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Files that may serve one of these uses and are not understood yet: from every folder in turn, its best first. */
const likelyFor = (index, kinds) => spread(index.files.filter((f) => f.f && !f.m).map((f) => [Math.max(...kinds.map((k) => fitness(f, k) ?? 0)), f]).filter(([v]) => v > 0.3).sort((a, b) => b[0] - a[0]).map(([, f]) => f));
const MORE_MS = 8000;

/**
 * Know enough good sounds for a plan. Files whose names promise the right kind
 * are heard first. Only if they are too few are files without a telling name
 * tried, for a limited time; the next run continues where this one stopped.
 */
export async function hearFor(index, needs, { seed = 1, onProgress, check, budgetMs = 100000 } = {}) {
  const kinds = Object.keys(needs), good = (kind) => index.files.filter((f) => f.f && (fitness(f, kind) ?? 0) >= 0.5).length, target = (kind) => Math.min(120, Math.max(24, needs[kind] * 4));
  for (const kind of kinds) {
    const named = index.files.filter((f) => !f.f && f.named[kind]), queue = [...spread(shuffled(named.filter((f) => f.named[kind] === 1), seed)), ...spread(shuffled(named.filter((f) => f.named[kind] < 1), seed))];
    let count = good(kind), looked = 0;
    await listenThrough(index, queue, { check, onProgress: (n, all) => { if (++looked % 8 === 0) count = good(kind); onProgress(Math.min(1, Math.max(count / target(kind), n / all)), kind); }, enough: () => count >= target(kind) });
  }
  const short = () => kinds.filter((k) => good(k) < Math.ceil(needs[k] * 1.5));
  if (short().length) {
    // Effects are short, so mid-sized files without a telling name are the likely ones.
    const quiet = index.files.filter((f) => !f.f && Math.max(...Object.values(f.named)) === 0 && (!f.size || (f.size > 6000 && f.size < 8e6)));
    let missing = short(), n = 0;
    await listenThrough(index, spread(shuffled(quiet, seed)), { check, budgetMs, onProgress: (done, all) => { if (++n % 12 === 0) missing = short(); onProgress(done / all, "any"); }, enough: () => !missing.length });
  }
  // What looks right is then understood, best first, until enough of it holds.
  for (const kind of kinds) {
    const enough = Math.max(10, Math.ceil(needs[kind] * 2.5)), sure = () => index.files.filter((f) => f.m && (fitness(f, kind) ?? 0) >= 0.45).length;
    const likely = likelyFor(index, [kind]).slice(0, 150);
    const able = await understandFiles(index, likely, { check, budgetMs: 90000, enough: () => sure() >= enough, onProgress: (n, all) => onProgress(Math.min(1, Math.max(sure() / enough, n / all)), "clap") });
    if (!able) break;
  }
  // Enough for this run is not the whole folder: every run also gets to know some more of every folder.
  await listenThrough(index, spread(shuffled(index.files.filter((f) => !f.f), seed)), { check, budgetMs: MORE_MS, onProgress: (n, all) => onProgress(n / all, "more") });
  await understandFiles(index, likelyFor(index, kinds), { check, budgetMs: MORE_MS, onProgress: (n, all) => onProgress(n / all, "more") });
  return Object.fromEntries(kinds.map((k) => [k, good(k)]));
}

/** Pieces of music: named so, or large enough to be one. */
export async function hearMusic(index, { onProgress, check }) {
  const large = (f) => f.size > (/\.mp3$/i.test(f.name) ? 1.2e6 : 9e6), queue = index.files.filter((f) => !f.f && (f.named.music || large(f))).sort((a, b) => b.named.music - a.named.music || b.size - a.size).slice(0, 60);
  await listenThrough(index, queue, { check, budgetMs: 60000, onProgress: (n, all) => onProgress(n / all, "music") });
}

/**
 * Get to know the whole folder: the ear and the model work side by side, and
 * take a file from every folder in turn. Whenever it is stopped, all folders
 * are equally far, and the next time goes on from there.
 */
export async function hearAll(index, { check = () => {}, onProgress = () => {} } = {}) {
  const able = await startHearing(), useful = (f) => Math.max(f.named.whoosh || 0, f.named.riser || 0), first = (list) => spread(list.sort((a, b) => useful(b) - useful(a)));
  const lacks = (f) => able && f.f && !f.f.silent && !f.m, all = index.files.length, times = { ear: [0, 0], model: [0, 0] };
  const took = (kind, from) => { times[kind][0] += Date.now() - from; times[kind][1]++; }, each = (kind) => times[kind][0] / Math.max(1, times[kind][1]);
  const asked = new Set(); // what the model failed on is not tried twice in one go
  let heard = 0, saved = Date.now(), asking = null;
  const tell = (file) => {
    const open = index.files.filter((f) => !f.f).length, dumb = able ? index.files.filter((f) => !f.f || lacks(f)).length : 0;
    // A few files say too little about how long the rest takes.
    onProgress({ heard: all - open, understood: index.files.filter((f) => f.m || (f.f && f.f.silent)).length, all, able, folder: file.dir, seconds: heard + times.model[1] < 12 ? null : (open * each("ear") + dumb * each("model")) / 1000 });
  };
  const ask = async (file, audio) => { asked.add(file); const from = Date.now(); await grasp(file, audio); took("model", from); };
  const keep = async () => { if (Date.now() - saved > 30000) { await save(index); saved = Date.now(); } };
  try {
    // A file that could not be opened may have been repaired or fully copied since.
    for (const file of first(index.files.filter((f) => !f.f || f.f.bad))) {
      check();
      const from = Date.now(), audio = await listenTo(file);
      took("ear", from);
      heard++;
      if (audio && !asking && lacks(file)) asking = ask(file, audio).finally(() => (asking = null));
      tell(file);
      await keep();
      await sleep(0);
    }
    await asking;
    for (const file of first(index.files.filter((f) => lacks(f) && !asked.has(f)))) {
      check();
      const opened = await openStart(file).catch(() => null);
      if (opened) await ask(file, opened.audio);
      tell(file);
      await keep();
    }
  } finally {
    await asking;
    await save(index);
  }
  return heard;
}
export const understoodCount = (index) => index.files.filter((f) => f.m).length;
