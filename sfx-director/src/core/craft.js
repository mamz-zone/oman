/**
 * The last word on every ElevenLabs prompt. The planner writes the idea; this
 * adds the few technical instructions a recording needs to be usable, and keeps
 * hard language out of gentle sounds.
 */
export const MAX_PROMPT = 450;

const HARD = /\b(?:very |extremely |super |ultra |sharp |loud |hard |heavy |huge |massive )*(?:punchy|slam(?:s|ming)?|smash(?:es|ing)?|bang(?:s|ing)?|crash(?:es|ing)?|boom(?:s|ing|y)?|braams?|explosi(?:on|ons|ve)|aggressive|violent|harsh|brutal|whip(?:s|ping)?(?: crack)?|crack(?:s|ing)?|thunderous|thud|hits? hard|impact(?:s|ful)?|transients?|stabs?|sudden(?:ly)?|abrupt(?:ly)?|trailer|epic|powerful|dramatic|sharp|loud|metallic|distorted|fast|quick|snappy)\b,?\s*/gi;
const SOFTER = {
  whoosh: "soft slow movement of air, silky and warm",
  riser: "warm airy swell of soft tone and breath",
  ambience: "quiet natural air of the place",
  foley: "small delicate movement, close and quiet",
};

// Said positively where possible: naming an unwanted sound often produces it.
const GENTLE = {
  whoosh: "Fades in slowly from silence and fades out slowly, light, airy, quiet and delicate",
  riser: "Begins in silence, swells very slowly and evenly, then dissolves softly",
  ambience: "Steady, even and very quiet throughout",
  foley: "Recorded close, very quiet, soft edges, dry",
};
const FIRM = {
  whoosh: "One single clean pass",
  impact: "One single hit with natural decay",
  sub: "One single low hit, pure low end, smooth decay",
  riser: "One continuous build that ends exactly at its peak",
  ui: "One single short sound, close, dry and clean",
  pop: "One single short sound, close, dry and clean",
  foley: "One action, recorded close, natural",
  glitch: "One short burst with a clean stop",
  stinger: "One single accent with natural decay",
  ambience: "Steady, even background",
};

/** What every scene transition shares, whatever it is made of. */
const PASSAGE = {
  whoosh: "Deep and full bodied with a low warm rumble underneath, swells slowly out of silence, then a long echo dies away in a huge dark hall",
  riser: "Deep low foundation under it, swells slowly out of silence and keeps opening, then dissolves into the long echo of a huge dark hall",
};

/** Words of a hard sound removed; a description that was nothing else is replaced. */
export function soften(prompt, category) {
  const out = prompt.replace(HARD, "").replace(/\b(?:with|and|of|a|an|the)\s*(?=[,.;]|$)/gi, "").replace(/\s+([,.;])/g, "$1").replace(/([,;.])(?:\s*[,;.])+/g, "$1").replace(/^[\s,;.]+|[\s,;]+$/g, "").replace(/\s{2,}/g, " ");
  return out.split(/\s+/).length >= 4 ? out : [out, SOFTER[category] || SOFTER.whoosh].filter(Boolean).join(", ");
}

/** The finished prompt. The technical part always fits; the description gives way. */
export function craftPrompt(prompt, category, gentle, passage = false) {
  const tail = (passage && PASSAGE[category]) || (gentle ? GENTLE[category] : FIRM[category]) || FIRM.foley, base = (gentle ? soften(prompt, category) : prompt).trim().replace(/[\s.,;]+$/, "");
  const room = MAX_PROMPT - tail.length - 2;
  return `${base.length > room ? base.slice(0, room).replace(/[\s,;]+\S*$/, "") : base}. ${tail}`;
}

const FIXES = {
  sudden: "Extremely gentle: rises out of silence over a full second",
  late: "The sound starts immediately, with no silence before it",
  bass: "Light and airy, no low frequencies",
  thin: "Much deeper and heavier, a strong low body that fills the room",
  several: "Exactly one single sound, played once",
  empty: "The sound fills the whole length",
  early: "It keeps growing all the way and is loudest at the very end",
  same: "A rare, unmistakable character of its own, unlike any stock sound",
  weak: "Clear and present, close to the microphone",
};
/** Ask again, naming what was wrong with the last recording. */
export function correctPrompt(prompt, reasons) {
  const fix = reasons.map((r) => FIXES[r]).filter(Boolean).slice(0, 2).join(". ");
  return fix ? `${fix}. ${prompt}`.slice(0, MAX_PROMPT) : prompt;
}

/** How closely the model must follow the words: closer where a surprise would hurt. */
export const influenceFor = (base, category, gentle) => Math.round(Math.min(1, Math.max(0, gentle ? Math.max(base, 0.65) : ["ui", "pop", "impact"].includes(category) ? Math.max(base, 0.55) : base)) * 100) / 100;
