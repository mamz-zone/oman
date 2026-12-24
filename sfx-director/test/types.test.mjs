import test from "node:test";
import assert from "node:assert/strict";
import { normalizePlan, mergePlans, splitWindows } from "../src/core/plan.js";
import { PACE, TYPE_IDS, TYPES, levelSettings, resolveDesign, typeSettings } from "../src/core/types.js";
import { buildBrief } from "../src/core/prompts.js";
import { compositionPlan } from "../src/services/elevenlabs.js";
import { CATEGORIES } from "../src/core/levels.js";

// The shape of the run the user complained about: 172 s, a cut every 2.5 s, one sound a second, music changing every 10 s.
const END = 172, events = Array.from({ length: 68 }, (_, i) => ({ id: `E${i + 1}`, time: 2.5 * (i + 1), endTime: 2.5 * (i + 1), abrupt: true, type: i % 4 ? "cut" : "element", strength: i % 4 ? 0.9 : 0.05 }));
const overkill = {
  summary: "", scenes: [],
  sfx: Array.from({ length: 178 }, (_, i) => ({ event_id: i % 2 ? events[i % 68].id : null, time: i * 0.96, sync: "peak", category: CATEGORIES[i % CATEGORIES.length], label: "x", reason: "", prompt: `p${i}`, reuse_key: `${i}`, duration: 2, gain: 0, pan: 0, pan_end: 0, preset: "none", intensity: 0, fade_in: 0, fade_out: 0, importance: 1 + (i % 10) })),
  music: Array.from({ length: 16 }, (_, i) => ({ start: i * 10.75, end: (i + 1) * 10.75, energy: 10, mood: "", styles: [`s${i}`], transition: "drop", gain: 0 })),
};
const plan = (settings) => {
  const design = resolveDesign(settings), ctx = { level: settings.level, design, language: "ar", start: 0, end: END, fps: 50, events, speech: [] };
  return { design, ...mergePlans([normalizePlan(overkill, ctx)], settings.level, design) };
};

test("an Omani wedding gets a few soft transitions and risers, and calm chaptered music", () => {
  const { sfx, music, design } = plan(typeSettings("omaniWedding"));
  assert.ok(sfx.length > 0 && sfx.length <= 14, `${sfx.length} sounds instead of 178`);
  assert.ok(sfx.every((s) => ["whoosh", "riser"].includes(s.category)));
  for (const s of sfx.filter((x) => x.category === "whoosh")) assert.ok(events.find((e) => e.id === s.eventId).strength > 0.4, "transitions only where the picture changes");
  for (const c of ["whoosh", "riser"]) sfx.filter((s) => s.category === c).forEach((s, i, a) => i && assert.ok(s.time - a[i - 1].time >= design.spacing - 0.01));
  assert.ok(music.length >= 4 && music.length <= 10, `${music.length} sections`);
  assert.ok(music.every((m) => m.end - m.start >= PACE.medium && m.energy <= 7 && m.transition !== "drop"));
  assert.equal(music[music.length - 1].end, END);
  const { chunks } = compositionPlan(music);
  assert.ok(chunks.every((c) => ["oud", "darbuka", "vocals"].every((x) => c.negative_styles.includes(x))));
});

test("calm cinematic has transitions only; the same plan as an ad is fuller", () => {
  const calm = plan(typeSettings("calmCinematic")), ad = plan(typeSettings("ads"));
  assert.ok(calm.sfx.length <= 11 && calm.sfx.every((s) => s.category === "whoosh"));
  assert.ok(ad.sfx.length > calm.sfx.length * 2 && ad.sfx.every((s) => !["foley", "ambience", "glitch"].includes(s.category)));
});

test("a kind left out never appears, not even as an added layer", () => {
  const { sfx } = plan({ ...typeSettings("trailer"), kinds: ["hits"] });
  assert.ok(sfx.length && sfx.every((s) => ["impact", "sub", "stinger"].includes(s.category)));
  assert.deepEqual(plan({ ...typeSettings("trailer"), kinds: ["music"] }).sfx, []);
  assert.deepEqual(plan({ ...typeSettings("trailer"), perMinute: 0 }).sfx, []);
  assert.deepEqual(plan({ ...typeSettings("omaniWedding"), kinds: ["transitions"] }).music, []);
});

test("without a chosen type the levels are lighter than before", () => {
  assert.ok(plan(levelSettings("pro")).sfx.filter((s) => !s.layer).length <= 69, "was 178");
  assert.equal(plan(levelSettings("simple")).music.length, 0);
});

test("saved types bring back their controls, notes and rules", () => {
  const customTypes = [{ id: "own-1", name: "ملكة سلطان", base: "omaniWedding", notes: "اترك المصافحة هادئة", set: { ...typeSettings("omaniWedding"), perMinute: 2 } }];
  const settings = { ...typeSettings("own-1", customTypes), customTypes }, design = resolveDesign(settings);
  assert.deepEqual([settings.type, design.type, design.calm, design.perMinute, design.brief], ["own-1", "omaniWedding", true, 2, "اترك المصافحة هادئة"]);
  assert.ok(plan(settings).sfx.length <= 6);
});

test("the brief states the user's choice plainly", () => {
  const settings = typeSettings("omaniWedding"), job = { level: "pro", design: resolveDesign(settings), language: "ar", start: 0, end: END, sequence: "x", width: 1, height: 1, fps: 50, events, energy: [], clips: [], audio: [], speech: [], frames: [] };
  const brief = buildBrief(job);
  for (const x of [/RESTRAINED/, /only transition whooshes \(whoosh\), risers \(riser\)\./, /At most 14 sounds/, /ceiling, not a goal/, /must not sound Arabic/, /each at least 16 seconds/]) assert.match(brief, x);
  assert.ok(!/Build major moments from separate layers/.test(brief));
  const none = buildBrief({ ...job, design: resolveDesign({ ...settings, perMinute: 0 }) });
  assert.match(none, /no sound effects at all/);
  for (const id of TYPE_IDS) assert.ok(buildBrief({ ...job, design: resolveDesign(typeSettings(id)) }).length > 500 && TYPES[id]);
});

test("long videos planned in parts still keep the music's pace", () => {
  const settings = typeSettings("omaniWedding"), design = resolveDesign(settings), windows = splitWindows(events, 0, END, "pro");
  const parts = windows.map((w) => normalizePlan({ sfx: [], music: overkill.music }, { level: "pro", design, start: w.start, end: w.end, fps: 50, events, speech: [] }));
  const { music } = mergePlans(parts, "pro", design);
  assert.ok(music.every((m) => m.end - m.start >= PACE.medium - 0.1), JSON.stringify(music.map((m) => m.end - m.start)));
  music.slice(1).forEach((m, i) => assert.equal(m.start, music[i].end));
});
