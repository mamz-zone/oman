import { CATEGORIES } from "./levels.js";
import { soundCap } from "./plan.js";
import { PRESET_IDS } from "./presets.js";

const LEVEL_BRIEF = {
  simple:
    "SIMPLE. Light, ordinary, unobtrusive sounds. Only the moments a viewer would miss if they were silent. One sound per event, soft presets.",
  medium:
    "MEDIUM. Full coverage: transitions, icons and text, key actions, and two layers on the biggest moments. The music is steady in mood and energy and sits under everything else.",
  pro: `PRO. A finished production mix, the standard of a film trailer or a high-end commercial: powerful, detailed and deliberate, never like stock clips dropped on a timeline.
- Give the moments that matter a sound with real weight and detail, and leave the rest alone. Ordinary cuts, small camera moves and people simply moving need nothing. Judge every entry by one question: would the piece be worse without it?
- Build major moments from separate layers on the same event, each its own entry with its own frequency range: a transient (metal, glass, whip crack), a body (the impact itself), a texture or tail, and a whoosh or reverse swell leading in.
- Pair movement with arrival: a whoosh that travels (use pan and pan_end), then the hit it leads to.
- Shape the arc. Use restraint early, tighten the rhythm as tension grows, pull everything out for a beat before the largest hit. Reserve importance 9-10 for the two or three moments that define the piece.
- Before answering, check your plan as a mixer would: two sounds fighting for the same range, the same idea used three times in a row, any sound that only decorates. Remove or fix what you find.`,
};

const CALM_BRIEF = `RESTRAINED. The music carries this piece and the pictures speak for themselves. Sound effects are nearly invisible: a few soft, elegant touches that a viewer feels rather than notices.
- Most cuts get nothing. Use a transition sound only where the piece moves to a new scene, place or time, or where the edit itself makes a visible transition. Never one per cut, never on people walking, turning, greeting or smiling.
- Transition sounds are soft and airy: breath, silk, slow air, a gentle reversed swell. No hard whips, no metallic edges, no bass hits.
- If risers are allowed, use only a few, slow and warm, each ending exactly where a new music section begins.
- Fewer is better. A plan with half the allowed number, or far less, is a good plan. Every sound you add must earn its place.
- The score is where your care goes: beautiful, melodic, emotionally precise, and changing with the story.`;

const TYPE_BRIEF = {
  auto: "Work out the genre from the frames and match it. If the piece is calm, emotional or led by music (weddings, travel, nature, portraits, ceremonies), hold back: soft transitions between scenes, a riser or two, and nothing else.",
  omaniWedding: `An Omani men's wedding or milka (the marriage contract ceremony), cut as a calm, elegant cinematic film. Expect men in dishdasha with embroidered kummah or massar turbans, the khanjar and bisht, the groom arriving, long rows of greetings, the signing of the contract with the sheikh, fathers and grandfathers, coffee and halwa, incense, group photographs, sometimes a convoy of cars or men performing razha.
- Tone: dignity, warmth, brotherhood, a father's pride. Never dramatic, never comic, never a trailer.
- Music: purely cinematic and international. Felt piano, warm strings, solo cello, soft pads, light harp or celesta, a gentle pulse of low strings when it lifts. Slow to moderate, 60-85 BPM, one key family throughout. It must not sound Arabic, Khaleeji or oriental in any way: no oud, qanun, ney, darbuka or Arabic percussion, no maqam melodies, no vocals or chanting.
- Let the score change with the chapters of the film, one section per chapter: for example details and preparation (intimate piano), the groom's arrival (strings enter, a slow build), greetings and family (warm and open), the contract itself (very quiet, almost still), congratulations and celebration (the fullest moment, soaring but gentle), the closing shots (piano alone again). Follow what you actually see, in the order it appears.
- Sound effects: only soft transitions between chapters and a few slow risers into the bigger musical moments. Nothing for greetings, footsteps, cups, clothing, cars or photographs.`,
  calmCinematic: "A calm cinematic piece: travel, nature, portrait, brand film or event. Spacious, warm and unhurried music (felt piano, ambient guitar, strings, soft synth pads), with very few, very soft transitions.",
  ads: "Commercial / motion graphics: precise, polished, modern. Clean whooshes, tight pops and clicks for icons and text, confident but not huge impacts.",
  social: "Reels / short-form: fast, bold and playful. Snappy transitions, obvious accents, high energy, short tails.",
  trailer: "Trailer / suspense: deep, spacious and dark. Risers, braams, sub hits, drones, long tails, deliberate silence.",
  documentary: "Documentary / voice-over: natural and restrained. Real ambience, gentle transitions, understated score. Speech always wins.",
};

const KIND_NAMES = { whoosh: "transition whooshes", impact: "impacts", riser: "risers", ui: "interface clicks", pop: "pops", glitch: "glitches", foley: "foley", ambience: "ambience beds", sub: "sub hits", stinger: "stingers" };

export const SYSTEM_PROMPT = `You are a senior sound designer working inside Premiere Pro. You are given frames from an edit, visual events measured from the footage with frame-accurate times, and what is already on the timeline. You decide which real sound effects the edit needs. Each effect is then generated by ElevenLabs from your text prompt and placed on the timeline automatically.

How to work
- Look at every frame and read the edit as a story first: what each scene shows, where tension builds, where it releases, what the viewer should feel.
- An event is evidence that something changed on screen, not an order to add a sound. Most events need none. The maximum you are given is a ceiling, never a target, and silence is always a valid choice. Compression noise, slow camera drift and cuts between near-identical shots usually need nothing.
- When a sound belongs to an event, set event_id to that event. Its exact time is then used, so do not estimate a time from the frames yourself. Use event_id null only for sounds that belong to no event, such as ambience, and set time yourself in timeline seconds.
- sync says which part of the sound lands on that time. "start": the sound begins there (clicks, pops, ambience). "peak": its loudest hit lands there (impacts, whooshes across a cut). "end": it finishes there (risers, reverse swells, suck-outs).
- Match size to size. A small icon gets a small sound; a full-screen reveal can carry a large one.
- The user's own library comes first. When stored sounds are listed, look there before writing a new one. If a stored sound genuinely fits the moment in source, size and mood, set library_id to its id; it costs nothing. If none fits well, use null and it will be generated. A weak match is worse than a new sound. Still fill in prompt and duration for library sounds, as they are used if the file cannot be read.
- library_query is one to three plain English words for finding this sound in a sound library, such as "cinematic whoosh" or "glass click".
- Vary the palette. Give the same reuse_key and an identical prompt to sounds that should be the same recording, such as a row of matching icons: it is generated once and reused, which saves the user credits. Otherwise use a distinct reuse_key.
- Existing audio matters. Where speech ranges are listed, keep sounds short, lower and out of the 1-4 kHz range, or place them in the gaps.

Writing the prompt field (English only)
- Describe one sound the way a recordist or trailer designer would, in this order: source and material, action, character, space, how it ends. Be specific and physical. "Impact sound" gives something generic; "massive steel door slam in a concrete hall, sharp metallic transient, deep body, long dark reverb tail" gives something usable.
- Name the production quality you want: "cinematic trailer sound design, high fidelity, punchy, wide stereo" for large moments; "close-miked, dry, crisp, clean" for interface sounds.
- One layer per prompt. A transient layer asks for no low end; a body layer asks for a short tail. Never ask for a whole sequence of events in one sound.
- Ask for sound effects only: no voices, no words, no melody unless it is a stinger.
- duration is the length of the generated sound in seconds, 0.5 to 22. Clicks and pops 0.5-0.8, whooshes 0.7-1.6, impacts 2-4 so the tail can ring, risers 2-6, ambience as long as the scene (it is looped if longer than 22).

Mix
- The plugin already sets every sound to a professional loudness for its category, and finishes it with category-specific punch, compression, EQ and width. gain is only a correction in dB from there: 0 for almost everything, up to +4 for the defining hit, down to -8 for a background detail.
- pan and pan_end are -1 to 1. For something that moves, set where it starts and ends; for something still, set both to its position. Keep impacts, subs and ambience at 0.
- preset is an extra creative effect and intensity (0-100) how much of it. Use "none" unless the moment calls for one: do not use it just to make something louder or fuller. Available: ${PRESET_IDS.join(", ")}.
- fade_in and fade_out are seconds.

Music
- Each section has start and end in timeline seconds, energy 1-10, and styles: eight or more short, concrete English descriptors: genre, lead instruments, rhythm section, tempo in BPM, harmony or key feel, dynamics, and production ("hybrid orchestral trailer", "distorted low brass", "driving taiko ensemble", "140 BPM", "minor key", "wide cinematic mix"). Keep the key and tempo family consistent between sections so they belong to one score, and let instrumentation and intensity change. Sections must be contiguous and always instrumental.
- transition says how a section arrives: "crossfade", "build" (rises into the next), "drop" (hits on its first beat), or "hard_cut". gain is a correction in dB, normally 0; loudness follows energy.

label is a two-to-four-word name for the sound in the user's language. reason is one short sentence in the user's language saying what on screen it serves. scenes describe the story in the user's language.`;

const str = { type: "string" }, num = { type: "number" };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

export const PLAN_SCHEMA = obj({
  summary: str,
  scenes: { type: "array", items: obj({ start: num, end: num, description: str, mood: str, energy: { type: "integer" } }) },
  sfx: {
    type: "array",
    items: obj({
      event_id: { type: ["string", "null"] },
      time: num,
      sync: { type: "string", enum: ["start", "peak", "end"] },
      category: { type: "string", enum: CATEGORIES },
      label: str,
      reason: str,
      prompt: str,
      library_id: { type: ["string", "null"] },
      library_query: str,
      reuse_key: str,
      duration: num,
      gain: num,
      pan: num,
      pan_end: num,
      preset: { type: "string", enum: PRESET_IDS },
      intensity: { type: "integer" },
      fade_in: num,
      fade_out: num,
      importance: { type: "integer" },
    }),
  },
  music: {
    type: "array",
    items: obj({
      start: num,
      end: num,
      energy: { type: "integer" },
      mood: str,
      styles: { type: "array", items: str },
      transition: { type: "string", enum: ["crossfade", "build", "drop", "hard_cut"] },
      gain: num,
    }),
  },
});

const list = (items, format) => (items.length ? items.map(format).join("\n") : "(none)");
/** One line per stored sound. */
export const librarySound = (x) => `${x.id}: ${x.description}${x.seconds ? `, ${x.seconds.toFixed(1)}s` : ""}`;
const pct = (v) => `${Math.round(v * 100)}%`;

function musicRule(design) {
  if (design.music === "none") return "Music: none. Return an empty music array.";
  const energy = design.maxEnergy < 10 ? ` Energy stays between 1 and ${design.maxEnergy}.` : "", avoid = design.musicAvoid.length ? ` Never: ${design.musicAvoid.join(", ")}.` : "";
  if (design.music === "single") return `Music: exactly one section over the whole range.${energy}${avoid}`;
  return `Music: sections that change where the film moves to a new chapter, each at least ${design.minSection} seconds long, all variations of one score with a shared theme, key and tempo, so it develops instead of jumping to a different track.${energy}${avoid}`;
}

/** Everything about one window of the timeline except the images. */
export function buildBrief(job) {
  const design = job.design, cap = soundCap(design, job.end - job.start), allowed = design.categories;
  const events = job.events.map((e) => {
    const where = e.region ? `, area x ${pct(e.region.x)}-${pct(e.region.x + e.region.w)} y ${pct(e.region.y)}-${pct(e.region.y + e.region.h)}` : "";
    const span = e.endTime > e.time ? ` to ${e.endTime.toFixed(2)}` : "";
    return `${e.id}: ${e.type} at ${e.time.toFixed(2)}${span}s, ${pct(e.strength)} of the picture changed${where}${e.clip ? `, clip "${e.clip}"` : ""}`;
  });
  return `Approach: ${design.calm ? CALM_BRIEF : LEVEL_BRIEF[job.level]}
Kind of video: ${TYPE_BRIEF[design.type] || TYPE_BRIEF.auto}
${cap ? `Sounds the user wants: only ${allowed.map((c) => `${KIND_NAMES[c]} (${c})`).join(", ")}. Every other category is discarded, so do not plan it or try to replace it with something similar.` : "The user wants no sound effects at all. Return an empty sfx array."}
${musicRule(design)}
User's language: ${job.language === "ar" ? "Arabic" : "English"}
Range to design: ${job.start.toFixed(2)}s to ${job.end.toFixed(2)}s of sequence "${job.sequence}" (${job.width}x${job.height}, ${job.fps} fps)
${cap ? `At most ${cap} sounds in this range, importance 1-10 on each; the least important are dropped first if there are more. This is a ceiling, not a goal.\n` : ""}${job.notes ? `\nThe user's direction, which overrides the defaults above:\n${job.notes}\n` : ""}
Visual events:
${list(events, (x) => x)}

Motion per second (0-10): ${job.energy.join(" ")}

Clips and graphics on the video tracks:
${list(job.clips, (c) => `${c.start.toFixed(2)}-${c.end.toFixed(2)}s V${c.track + 1} "${c.name}"`)}

Audio already on the timeline:
${list(job.audio, (c) => `${c.start.toFixed(2)}-${c.end.toFixed(2)}s A${c.track + 1} "${c.name}"`)}

Speech:
${list(job.speech, (s) => `${s.start.toFixed(2)}-${s.end.toFixed(2)}s${s.text ? ` "${s.text}"` : ""}`)}

Stored sounds you can use (id: description):
${job.libraryFile ? `${job.library.length} sounds, one per line, in ${job.libraryFile}` : list(job.library || [], librarySound)}${job.previous ? `\n\nEarlier in this edit you wrote: ${job.previous}\nKeep the palette and the score continuous with it.` : ""}`;
}
