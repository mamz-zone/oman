import { hash } from "./bytes.js";
import { dataDir, ensureDir, exists, join, readJson, remove, writeText } from "./files.js";
import { fs } from "./host.js";
import { log } from "./log.js";

/**
 * What the picture scan found, kept so the same edit is never scanned twice,
 * even after Premiere restarts. It is found again by the video on the timeline:
 * moving, trimming or replacing a clip makes a new scan; sounds do not.
 */
const RANK = { fast: 0, accurate: 1, every: 2 }, KEEP = 20, VERSION = 2;

export function scanKey(timeline) {
  const r = (v) => Math.round(v * 1000) / 1000, items = (list) => list.map((c) => [c.name, r(c.start), r(c.end), c.track]);
  return hash(JSON.stringify([VERSION, timeline.name, timeline.fps, timeline.width, timeline.height, items(timeline.clips), items(timeline.transitions), ...(timeline.look ? [timeline.look] : [])]));
}
const folder = async () => ensureDir(join(await dataDir(), "scans"));
/** A long stretch without one change or movement is more likely a picture that could not be read than a film: never relied on. */
const isStill = (scan) => !scan.events.length && !!scan.film && !scan.film.motion && scan.end - scan.start > 20;
const covers = (scan, range, density) => scan && scan.start <= range[0] + 1e-3 && scan.end >= range[1] - 1e-3 && (RANK[scan.density] ?? 0) >= (RANK[density] ?? 1);

/** The saved scan for this edit and range, or null. */
export async function findScan(timeline, range, density) {
  try {
    const saved = await readJson(join(await folder(), `${scanKey(timeline)}.json`), null);
    return covers(saved, range, density) && !isStill(saved) ? saved : null;
  } catch {
    return null;
  }
}

export async function saveScan(timeline, scan) {
  if (isStill(scan)) return;
  try {
    const dir = await folder();
    await writeText(join(dir, `${scanKey(timeline)}.json`), JSON.stringify(scan));
    const dated = [];
    for (const name of await fs().readdir(dir)) if (/^[0-9a-f]+\.json$/.test(name)) dated.push({ name, saved: (await readJson(join(dir, name), {})).saved || 0 });
    for (const old of dated.sort((a, b) => b.saved - a.saved).slice(KEEP)) await remove(join(dir, old.name));
  } catch (error) {
    // Only costs time later; the run itself has everything it needs.
    log("scan", "Could not store the scan", error.message);
  }
}

export async function forgetScan(timeline) {
  const path = join(await folder(), `${scanKey(timeline)}.json`);
  if (await exists(path)) await remove(path);
}
