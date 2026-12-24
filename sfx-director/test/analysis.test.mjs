import test from "node:test";
import assert from "node:assert/strict";
import { scanTimeline } from "../src/core/analysis.js";
import { framesForShots, readFilm } from "../src/core/film.js";
import { buildVideo, signatureOf, FPS, VIDEO_SECONDS } from "./fixture.mjs";

buildVideo();
const base = { getSignature: async (f) => signatureOf(f), fps: FPS, startFrame: 0, endFrame: VIDEO_SECONDS * FPS };
const near = (events, type, time, tolerance = 1 / FPS + 1e-6) =>
  events.find((e) => (Array.isArray(type) ? type.includes(e.type) : e.type === type) && Math.abs(e.time - time) <= tolerance);

for (const density of ["fast", "accurate", "every"]) {
  test(`finds every event frame-accurately (${density})`, async () => {
    const { events, framesRead } = await scanTimeline({ ...base, density });
    const dump = JSON.stringify(events.map((e) => [e.type, e.time, e.endTime, e.strength]));
    assert.ok(near(events, "cut", 3), dump);
    assert.ok(near(events, "element", 4.52), dump);
    const fade = near(events, "transition", 6, 0.12);
    assert.ok(fade && Math.abs(fade.endTime - 6.8) <= 0.26, dump);
    if (density !== "fast") assert.ok(near(events, ["flash", "cut"], 8.4), dump);
    assert.ok(near(events, "cut", 10), dump);
    assert.ok(events.length <= 7, `too many false events: ${dump}`);
    if (density !== "every") assert.ok(framesRead < 200, `read ${framesRead} frames`);
  });
}

test("locates the icon on screen", async () => {
  const { events } = await scanTimeline({ ...base, density: "accurate" });
  const icon = near(events, "element", 4.52);
  assert.ok(icon.region.x < 0.15 && icon.region.w < 0.2, JSON.stringify(icon.region));
});

test("timeline edits are exact, and invisible edits are dropped", async () => {
  const { events } = await scanTimeline({ ...base, density: "fast", edits: [{ frame: 75, name: "B" }, { frame: 40, name: "invisible" }] });
  assert.equal(events.find((e) => e.frame === 75).source, "timeline");
  assert.ok(!events.some((e) => e.frame === 40));
  assert.equal(events.filter((e) => Math.abs(e.frame - 75) < 4).length, 1);
});

test("shaky footage does not fire constantly but its cut is found", async () => {
  let seed = 1;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Array.from({ length: 250 }, (_, f) => {
    const cells = new Float32Array(32 * 18 * 3);
    for (let i = 0; i < cells.length; i++) cells[i] = (f < 120 ? 70 : 190) + rand() * 50;
    return { cells, luma: f < 120 ? 95 : 215 };
  });
  const { events } = await scanTimeline({ getSignature: async (f) => noise[f], fps: 25, startFrame: 0, endFrame: 250, density: "accurate" });
  assert.ok(events.some((e) => e.frame === 120 && e.type === "cut"), JSON.stringify(events));
  assert.ok(events.length <= 3, `${events.length} events`);
});

test("cancelling stops the scan", async () => {
  await assert.rejects(scanTimeline({ ...base, isCancelled: () => true }), /CANCELLED/);
});

test("the shot list follows cuts and dissolves, and every shot is shown to the planner", async () => {
  const { events, samples } = await scanTimeline({ ...base, density: "accurate" }), film = await readFilm({ events, samples, fps: FPS, start: 0, end: 12 });
  const starts = film.shots.map((s) => s.start), how = (t) => film.shots.find((s) => Math.abs(s.start - t) < 0.15)?.how;
  assert.deepEqual([how(3), how(6.4), how(10)], ["cut", "dissolve", "cut"], JSON.stringify(starts));
  assert.ok(film.shots.every((s, i) => i === 0 || s.start === film.shots[i - 1].end) && film.shots[film.shots.length - 1].end === 12);
  const frames = framesForShots(film, events, FPS, 16);
  assert.ok(frames.length <= 16);
  for (const s of film.shots) assert.ok(frames.some((f) => new RegExp(`shot ${s.n}\\b`).test(f.label)), `shot ${s.n} not shown`);
  assert.deepEqual(frames.map((f) => f.frame), frames.map((f) => f.frame).slice().sort((a, b) => a - b));
});
