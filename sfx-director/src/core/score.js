/** One musical identity for the whole film, and a tempo whose bars fall on the edit. */
const TEMPO = /\b\d{2,3}\s*-?\s*(?:\d{2,3}\s*)?bpm\b/i, KEY = /\b[A-G](?:#|b|\s?sharp|\s?flat)?\s+(?:major|minor)\b|\b(?:major|minor) key\b/i;

/** How far, in beats of a bar, the section changes fall from the nearest bar line. */
export function barError(bpm, points) {
  const bar = 240 / bpm;
  return points.reduce((s, t) => s + Math.abs(t / bar - Math.round(t / bar)), 0) / Math.max(1, points.length);
}

/** The whole-number tempo near the wanted one that best meets the section changes. */
export function fitTempo(wanted, points) {
  const base = Math.round(Math.max(45, Math.min(180, wanted)));
  if (!points.length) return base;
  let best = base, score = Infinity;
  for (let bpm = Math.round(base * 0.92); bpm <= Math.round(base * 1.08); bpm++) {
    const s = barError(bpm, points) + Math.abs(bpm - base) / base / 4;
    if (s < score) [best, score] = [bpm, s];
  }
  return best;
}

/** Give every section the shared key, tempo and lead instruments, and remove its own. */
export function unifyScore(sections, score, gentle) {
  if (!sections.length || !score) return sections;
  const from = sections[0].start, bpm = fitTempo(score.bpm, sections.slice(1).map((s) => s.start - from));
  const shared = [`${bpm} BPM`, score.key, ...score.palette.slice(0, 4)].filter(Boolean);
  for (const s of sections) {
    const own = s.styles.filter((x) => !TEMPO.test(x) && !KEY.test(x) && !shared.some((y) => y.toLowerCase() === x.toLowerCase()));
    s.styles = [...own.slice(0, 11), ...shared, ...(gentle ? ["smooth dynamics", "soft attacks", "legato"] : [])].slice(0, 18);
    s.bpm = bpm;
  }
  return sections;
}
