/**
 * Knows a sound file by listening to it: how it rises and falls, how deep or
 * airy it is, whether it is one sound or a series. Names help, but many
 * collections are named with codes, so the ear has the last word.
 */
import { RATE, landmarks } from "./dsp.js";
import { contour, separate } from "./listen.js";
import { support, surelyOther } from "./meaning.js";
import { climax, portrait } from "./sync.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
/** 1 inside [a, b], falling to 0 over `soft` on either side. */
const within = (v, a, b, soft) => clamp(1 - Math.max(a - v, v - b, 0) / soft, 0, 1);

/** Any rate to 48 kHz stereo by straight lines: exact enough to judge by, and quick. */
export function quickStereo({ sampleRate, channels }, seconds = 14) {
  const ratio = sampleRate / RATE, n = Math.min(Math.floor((channels[0].length - 1) / ratio), Math.round(seconds * RATE)), pair = [channels[0], channels[1] || channels[0]];
  if (n < 1) return [new Float32Array(1), new Float32Array(1)];
  return pair.map((x) => {
    if (ratio === 1) return x.slice(0, n);
    const y = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = i * ratio, k = p | 0;
      y[i] = x[k] + (x[k + 1] - x[k]) * (p - k);
    }
    return y;
  });
}

/**
 * How much of a note there is around a moment: horns, bells, voices and animals
 * repeat themselves exactly from one cycle to the next, moving air does not.
 */
function pitched(x, at) {
  const D = 4, n = 2400, from = Math.max(0, Math.min(x.length - (n + 700) * D, at - (n * D) / 2)), y = new Float32Array(n + 700);
  let slow = 0;
  for (let i = 0; i < y.length; i++) {
    let s = 0;
    for (let k = 0; k < D; k++) s += x[from + i * D + k] || 0;
    // Rumble repeats slowly by nature and would pass for a note.
    slow += 0.06 * (s - slow);
    y[i] = s - slow;
  }
  let own = 1e-9, best = 0, fell = false;
  for (let i = 0; i < n; i += 2) own += y[i] * y[i];
  for (let lag = 6; lag < 700; lag += lag < 80 ? 1 : 2) {
    let a = 0, b = 1e-9;
    for (let i = 0; i < n; i += 2) { a += y[i] * y[i + lag]; b += y[i + lag] * y[i + lag]; }
    const same = a / Math.sqrt(own * b);
    // The first slope only says that neighbouring samples are alike.
    if (same < 0.2) fell = true;
    else if (fell && same > best) best = same;
  }
  return best;
}

/** Everything the choice needs, small enough to keep for thousands of files. */
export function hear(stereo, seconds = stereo[0].length / RATE) {
  const m = landmarks(stereo);
  if (m.silent) return { seconds: round(seconds), silent: true };
  const env = contour(stereo), top = env.reduce((a, b) => Math.max(a, b), -120), w = climax(stereo, "whoosh"), r = climax(stereo, "riser"), at = clamp(Math.round(w * 100), 0, env.length - 1);
  let first = 0, last = env.length - 1;
  while (first < at && env[first] < top - 24) first++;
  while (last > at && env[last] < top - 24) last--;
  // How steadily the level climbs up to its top: 1 for a clean rise.
  const climb = env.slice(first, Math.max(first + 2, Math.round(r * 100))).map((v) => Math.max(top - 40, v)), n = climb.length;
  let sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0;
  climb.forEach((v, i) => { sx += i; sy += v; sxy += i * v; sxx += i * i; syy += v * v; });
  const rising = (n * sxy - sx * sy) / Math.sqrt(Math.max(1e-6, (n * sxx - sx * sx) * (n * syy - sy * sy)));
  // Evenness: share of the time within 9 dB of the top.
  const even = env.filter((v) => v > top - 9).length / Math.max(1, last - first + 1);
  // One smooth hill, or many bumps: the shortest way up and down against the way actually travelled.
  const line = [];
  for (let b = 0; b < env.length; b += 2) { let s = 0, c = 0; for (let k = Math.max(0, b - 3); k <= Math.min(env.length - 1, b + 3); k++, c++) s += env[k]; line.push(Math.max(top - 30, s / c)); }
  let travelled = 0, peak = -120;
  line.forEach((v, i) => { peak = Math.max(peak, v); if (i) travelled += Math.abs(v - line[i - 1]); });
  const smooth = (2 * peak - line[0] - line[line.length - 1]) / Math.max(1e-6, travelled);
  const p = portrait(stereo), bands = Array.from({ length: 9 }, (_, b) => p.slice(b * 6, b * 6 + 6).reduce((s, v) => s + 10 ** (v / 10), 0)), all = bands.reduce((a, b) => a + b, 1e-9);
  // Noise crosses zero irregularly; tones do not.
  const x = stereo[0], from = Math.max(0, Math.round((w - 0.15) * RATE)), to = Math.min(x.length, from + Math.round(0.3 * RATE)), gaps = [];
  let previous = from;
  for (let i = from + 1; i < to; i++) if ((x[i] >= 0) !== (x[i - 1] >= 0)) { gaps.push(i - previous); previous = i; }
  const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length), spread = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, gaps.length)) / Math.max(1, mean);
  const tone = pitched(x, Math.round(w * RATE));
  const parts = separate(stereo), main = parts.reduce((a, b) => (b.level > a.level ? b : a), parts[0]), i = parts.indexOf(main);
  // Where the main one of a series can be cut out, half way into the gaps around it.
  const part = parts.length > 1 ? [round(i ? Math.max(main.from - 0.4, (parts[i - 1].to + main.from) / 2) : Math.max(0, main.from - 0.4)), round(parts[i + 1] ? Math.min(main.to + 0.8, (main.to + parts[i + 1].from) / 2) : main.to + 0.8)] : null;
  return {
    seconds: round(seconds), whoosh: round(w), riser: round(r), rise: round((at - first) / 100), fall: round((last - at) / 100), start: round((first) / 100),
    rising: round(rising), even: round(even), smooth: round(smooth), parts: parts.length, deep: round((bands[0] + bands[1]) / all), air: round((bands[6] + bands[7] + bands[8]) / all), noise: round(clamp(spread, 0, 1.5)), tone: round(tone), ...(part ? { part } : {}), print: p.map(Math.round),
  };
}

/** 0-1 for each use a sound may have, from what was heard alone. */
export function heardAs(f) {
  if (!f || f.silent) return {};
  const body = f.rise + f.fall, air = clamp((0.62 - (f.tone || 0)) / 0.14, 0, 1), one = f.parts === 1 ? 1 : f.parts === 2 ? 0.6 : 0.25, noisy = clamp((f.noise - 0.3) / 0.35, 0, 1), hill = clamp((f.smooth - 0.35) / 0.35, 0, 1);
  const climbs = within(f.riser / Math.max(0.1, f.seconds), 0.68, 1, 0.12) * clamp((f.rising - 0.55) / 0.35, 0, 1) * (f.fall < f.rise * 0.3 ? 1 : 0) * (f.rise > 1 ? 1 : 0);
  return {
    // What only climbs is a riser, however airy it is.
    whoosh: (1 - 0.6 * climbs) * within(body, 0.25, 4, 1.5) * within(f.rise, 0.1, 2.5, 0.12) * within(f.fall, 0.08, 3.5, 0.6) * one * (0.45 + 0.55 * noisy) * (0.15 + 0.85 * air) * clamp(1.55 - f.even, 0, 1) * hill,
    riser: within(f.seconds, 1.2, 12, 1.5) * within(f.riser / Math.max(0.1, f.seconds), 0.62, 1, 0.15) * clamp((f.rising - 0.45) / 0.4, 0, 1) * within(f.rise, 0.8, 11, 0.7) * (f.parts <= 2 ? 1 : 0.4) * (0.4 + 0.6 * hill) * within(f.fall / Math.max(0.1, body), 0, 0.3, 0.2),
    impact: within(f.rise, 0, 0.09, 0.08) * within(f.fall, 0.35, 6, 0.3) * one * clamp(f.deep * 2.2, 0.15, 1),
    pop: within(f.rise, 0, 0.06, 0.06) * within(body, 0.01, 0.35, 0.25) * one * clamp(1.2 - f.deep, 0, 1),
    ambience: within(f.seconds, 6, 600, 3) * clamp((f.even - 0.35) / 0.35, 0, 1) * noisy,
    music: within(f.seconds, 32, 900, 24),
  };
}

/* ---------- names ---------- */

/** Arabic words need their own edges: "زر" (button) is also inside "رايزر" (riser). */
const arabic = (...list) => `(?:^|[^\\u0621-\\u064a])(?:ال)?(?:${list.join("|")})(?![\\u0621-\\u064a])`;
const any = (latin, ...words) => new RegExp(`${latin.source}|${arabic(...words)}`, "i");
const NAMES = {
  whoosh: any(/whoo+sh|woo+sh|swoo?sh|swish|sweep|swipe|fly ?by|pass ?by|transition|\btrans\b|movement|swirl|suck|wind ?pass/, "انتقال", "انتقالات", "ترانزشن", "ترانزيشن", "ترانزيشنات", "ووش", "سووش", "وش", "سويش", "هواء", "مرور", "تنقل"),
  riser: any(/riser?s?\b|rising|build ?up|uplift|tension|swell|reverse|crescendo|ramp ?up|pre ?hit/, "رايزر", "رايزرات", "تصاعد", "تصاعدي", "صعود", "تمهيد", "بناء", "عكسي"),
  impact: any(/impact|hit|boom|slam|braam|thud|punch|drop|explo|stomp|kick/, "ضربة", "ضربات", "ضرب", "انفجار", "انفجارات", "صدمة", "ارتطام", "بوم", "امباكت"),
  sub: any(/\bsub\b|low ?end|rumble|bass ?drop|\b808\b/, "عمق", "باس"),
  pop: any(/\bpop|bubble|plop|blip/, "فقاعة", "فقاعات", "بوب"),
  ui: any(/click|\bui\b|button|\btap|beep|notif|interface|\btick|mouse/, "ضغطة", "نقرة", "نقرات", "زر", "ازرار", "أزرار", "كليك", "تنبيه", "اشعار", "إشعار", "اشعارات", "إشعارات"),
  glitch: any(/glitch|digital|static|\bdata|error|distort/, "تشويش", "جلتش", "خلل", "غليتش", "قليتش"),
  foley: any(/foley|cloth|\bfoot|\bstep|paper|\bdoor|\bkeys?\b|\bhand|fabric/, "خطوات", "قماش", "ورق", "باب", "ابواب", "أبواب", "حركة"),
  ambience: any(/ambien|atmos|room ?tone|nature|forest|\brain|crowd|\bcity|drone|\bwind\b|\bsea\b|ocean/, "اجواء", "أجواء", "جو", "طبيعة", "مطر", "بحر", "رياح", "غابة", "مدينة"),
  stinger: any(/sting|logo|reveal|orchestra|\bident/, "شعار", "لوغو", "كشف"),
  music: any(/music|\bsongs?\b|\btrack|melody|\bscore|piano|cinematic ?(?:bed|theme)/, "موسيقى", "موسيقي", "موسيقا", "اغنية", "أغنية", "اغاني", "أغاني", "لحن", "الحان", "ألحان", "بيانو", "عزف"),
};
/** What the file's name and its folders say it is, 0-1 for each use. The name counts more than its folders. */
export function namedAs(name, folders) {
  const plain = (s) => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\-.+]+/g, " "), own = plain(name), around = plain(folders), out = {};
  for (const [kind, words] of Object.entries(NAMES)) out[kind] = words.test(own) ? 1 : words.test(around) ? 0.7 : 0;
  // "Transition" says where a sound is used, not what it is, so a more exact word wins.
  if (out.whoosh && /transition|\btrans\b|انتقال|ترانز/i.test(own) && !/whoo?sh|swoo?sh|swish|sweep|ووش|سووش/i.test(own) && ["riser", "impact", "glitch", "sub", "stinger"].some((k) => out[k] === 1)) out.whoosh = 0.3;
  // "Whoosh hit" is a whoosh with an ending; "reverse whoosh" leads into something.
  if (out.riser === 1 && /revers/i.test(own) && out.whoosh === 1) out.riser = 0.8;
  if (out.whoosh === 1 && out.impact === 1) out.impact = 0.6;
  return out;
}

/** Words that say nothing against a use: qualities, brands of file, and things that move air. */
const NEUTRAL = /^(?:cinematic|cine|air|airy|wind|energy|burst|magic|magical|portal|space|sci|scifi|deep|dark|light|epic|effects?|sounds?|audio|new|final|untitled|short|long|slow|fast|quick|soft|hard|smooth|big|small|low|high|mid|heavy|loud|clean|wet|dry|stereo|mono|loop|part|take|version|vol|volume|pack|preview|copy|design|designed|abstract|motion|video|film|movie|trailer|modern|elegant|warm|cold|jet|flying|passing|speed|power|power[a-z]*|studio|zoom|free|premium|sample|samples|wave|noise|tonal|texture|element|elements|sfx|fx|wav|mp3|مؤثر|مؤثرات|صوت|اصوات|أصوات|جديد|سينمائي|هادئ|هادي|ناعم|سريع|بطيء|قوي|خفيف|عميق|طويل|قصير|فيديو|مونتاج|نسخة)$/i;
/** True when a name plainly names some other thing, such as "truck horn". Codes name nothing. */
export function saysOther(name) {
  const list = String(name).replace(/\.[^.]+$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").split(/[^A-Za-z\u0621-\u064a]+/).filter((w) => w.length >= 3);
  // Letters without a vowel, or in long hexadecimal strings, are codes and not words.
  return list.some((w) => !NEUTRAL.test(w) && (/[\u0621-\u064a]/.test(w) || (/[aeiouy]/i.test(w) && /[^aeiou]/i.test(w) && w.length >= 4 && !/^[a-f]+$/i.test(w))));
}

/** How well a file serves a use, from name and sound together. `null` when nothing speaks for it. */
export function fitness(file, kind) {
  const name = (file.named || {})[kind] || 0, others = Math.max(0, ...Object.entries(file.named || {}).filter(([k]) => k !== kind).map(([, v]) => v));
  if (!file.f) return name ? name * 0.5 : null;
  if (file.f.silent) return null;
  const meaning = file.m, shape = heardAs(file.f)[kind === "ui" ? "pop" : kind === "sub" || kind === "stinger" ? "impact" : kind] ?? 0.4, sense = support(meaning, kind), heard = shape * (0.15 + 0.85 * sense);
  // A clear name is trusted when the sound does not contradict it; without one the sound must be convincing.
  if (name < 0.5 && others === 1) return null; // its name says it is something else
  if (name === 1 && file.f.parts > 1 && file.f.part) return 0.6; // a series, of which one is taken
  // A telling name is doubted only when the model is sure it hears something else.
  if (name && surelyOther(meaning) && !["music", "foley", "ambience", "ui", "pop"].includes(kind)) return name * 0.3;
  if (name) return name * 0.45 + heard * 0.55 < 0.35 && heard < 0.12 ? null : name * 0.45 + heard * 0.55;
  // Without a word for it, only files whose name says nothing are judged by ear alone.
  if (others >= 0.7 || saysOther(file.name)) return null;
  if (meaning && sense < 0.5) return null;
  // Heard and understood is worth more than heard alone.
  return heard > 0.55 ? heard * (meaning ? 0.8 : 0.6) : null;
}
