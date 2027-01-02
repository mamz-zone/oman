/**
 * One percentage for a whole run. A run passes through several steps, each of
 * which counts from nothing to everything for itself; here they become a single
 * number that only ever grows, whichever steps are left out on the way.
 */

/** Rough share of the time each step takes. Only the proportions matter. */
const WEIGHT = { folder: 4, scan: 42, frames: 10, listen: 30, plan: 4, waiting: 40, review: 10, library: 8, sfx: 40, music: 24, sync: 6, place: 18, fades: 4 };
/** Steps that wait for a single answer: nobody knows how far along it is. */
const OPEN = { plan: 45, waiting: 90, review: 30, sfx: 25, music: 35, sync: 6 };

/** The steps a run will go through, in their order. */
export function stepsOf({ run, own, local, known, api, music, sounds = true, auto }) {
  if (run === "rescan") return ["scan"];
  if (run === "listen") return ["listen"];
  const analyse = [own && "folder", !known && "scan", !local && "frames", !local && (api ? "plan" : "waiting"), !local && api && "review", own && "listen"];
  const generate = own ? [sounds && "library", music && "sync"] : [sounds && "library", sounds && "sfx", music && "music", music && "sync"];
  const place = ["place", "fades"];
  return [...(run === "analyse" ? analyse : []), ...(run === "generate" || (run === "analyse" && (auto || own)) ? generate : []), ...(run === "place" || (run === "analyse" && auto) ? place : [])].filter(Boolean);
}

export function createProgress(steps, now = Date.now) {
  const total = steps.reduce((sum, s) => sum + (WEIGHT[s] || 5), 0) || 1, spans = [];
  let from = 0;
  for (const name of steps) {
    const size = (WEIGHT[name] || 5) / total;
    spans.push({ name, from, size });
    from += size;
  }
  let at = 0, value = 0, since = now(), fraction = 0, ended = false;

  /** Where the run is now, between 0 and 1. Waiting for one answer moves ever more slowly, and never claims the step is over. */
  const read = () => {
    if (ended) return (value = 1);
    const span = spans[at];
    if (!span) return value;
    const seconds = (now() - since) / 1000, pace = OPEN[span.name], left = 1 - fraction;
    const reached = fraction + (pace ? left * 0.85 * (1 - Math.exp(-seconds / pace)) : 0);
    // The last step stops short of the end: 100 % is said when the work is done, not before.
    return (value = Math.max(value, Math.min(0.99, span.from + span.size * Math.min(1, reached))));
  };

  return {
    report(name, f = 0) {
      if (ended) return value;
      read();
      // A step that comes back later in the run is the later one; a step nobody expected changes nothing.
      let next = spans.findIndex((s, i) => i >= at && s.name === name);
      if (next < 0) return value;
      const clean = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 0));
      if (next !== at || clean !== fraction) since = now();
      fraction = next === at ? Math.max(fraction, clean) : clean;
      at = next;
      return read();
    },
    read,
    finish() {
      ended = true;
      return (value = 1);
    },
  };
}
