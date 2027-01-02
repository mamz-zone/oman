import { ENGINE_CHECKS } from "./checks/engine.js";
import { need, roundTrip, testFiles, warn } from "./checks/tools.js";
import { scanTimeline } from "./core/analysis.js";
import { decodeAudio } from "./core/decode.js";
import { RATE } from "./core/dsp.js";
import { fadePoints } from "./core/engineer.js";
import { bestMeaning, meaningOf } from "./core/meaning.js";
import { formatFor } from "./core/prompts.js";
import { resolveDesign } from "./core/types.js";
import { HOST } from "./premiere/about.js";
import { API_CHECKS, EDIT_CHECKS, FRAME_CHECKS, cleanUp } from "./premiere/checks.js";
import { addMarkers, placeClips, removeMarkers, removeOurs, replaceOnTrack, setFades } from "./premiere/place.js";
import { LENGTHENS, bringBack, joinEnding, playhead, roomAfter } from "./premiere/ending.js";
import { playPreview } from "./premiere/preview.js";
import { activeContext, editPoints, frameClock, guessVoiceTracks, markTranscripts, readAudioTracks, readTimeline } from "./premiere/timeline.js";
import { testClaude } from "./services/claude-api.js";
import { prepareWorkspace } from "./services/claude-code.js";
import { copyText, readText as readClipboard } from "./services/clipboard.js";
import { getAccount } from "./services/elevenlabs.js";
import { basename, dataDir, dirname, exists, homeDir, join, readBytes, remove, tempDir, writeText } from "./services/files.js";
import { TOO_OLD, isIncluded, resetHearing, startHearing, state, understand } from "./services/hearing.js";
import { os, sleep, uxp } from "./services/host.js";
import { downloadsFolder, listSounds } from "./services/library.js";
import { log, logText, recentError } from "./services/log.js";
import { openLibrary } from "./services/registry.js";
import { findScan, forgetScan, saveScan } from "./services/scan-cache.js";
import { loadSettings, secrets } from "./services/settings.js";
import { heardCount, openSounds, understoodCount } from "./services/sound-index.js";

/**
 * Checks of everything the plugin does. Each one names the exact step that
 * failed. `full` checks edit a temporary sequence that is deleted again; the
 * user's own sequence is only ever read. No check costs credits.
 */
const CHECKS = [
  /* environment */
  { id: "host", group: "env", run: async () => {
    const h = uxp().host || {}, v = uxp().versions || {};
    return `${h.name || "?"} ${h.version || "?"}, UXP ${v.uxp || "?"}, plugin ${v.plugin || "?"}, ${os().platform()} ${os().release ? os().release() : ""}`;
  } },
  ...API_CHECKS,
  { id: "settings", group: "env", run: async (ctx) => {
    const saved = await loadSettings(), changed = Object.keys(ctx.settings).filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(ctx.settings[k]));
    need(!changed.length, `Not stored: ${changed.join(", ")}`);
    return `${Object.keys(saved).length} settings`;
  } },
  { id: "keys", group: "env", run: async () => {
    const name = "check", value = "تجربة 123";
    await secrets.set(name, value);
    const back = await secrets.get(name);
    await secrets.set(name, "");
    need(back === value, "A stored value came back different");
    need(!(await secrets.get(name)), "A removed value is still there");
  } },

  /* interface */
  { id: "ui.slider", group: "ui", run: async (ctx) => ctx.probeSlider() },
  { id: "ui.motion", group: "ui", run: async (ctx) => ctx.probeMotion() },
  { id: "ui.layout", group: "ui", run: async (ctx) => {
    await sleep(150); // UXP measures new elements as 0x0 until it has drawn them
    const found = ctx.auditLayout();
    ctx.interface = ctx.describeInterface();
    return found.length ? warn(found.slice(0, 12).join("; ")) : undefined;
  } },
  { id: "ui.text", group: "ui", run: async (ctx) => ctx.textMode },
  { id: "clipboard", group: "ui", run: async () => {
    const before = await readClipboard(), result = await copyText("SFX Director");
    if (typeof before === "string" && before) await copyText(before);
    need(result.ok, result.tried.join(" / "));
    return result.tried.join(" / ");
  } },

  /* hearing */
  { id: "hearing.start", group: "hearing", full: true, run: async () => {
    if (!(await isIncluded())) return warn("This package does not include the hearing model");
    resetHearing();
    const ready = await startHearing(), old = state().reason === TOO_OLD;
    if (old) return warn("Needs After Effects 2025 or later. Sounds are judged by measurement alone");
    need(ready, state().reason);
    return `CLAP ready after ${state().ms} ms`;
  } },
  { id: "hearing.sound", group: "hearing", full: true, needs: "hearing.start", run: async () => {
    if (!(await isIncluded()) || state().reason === TOO_OLD) return warn("Skipped: no hearing model");
    // Air that rises and passes: it must be understood as a whoosh.
    let y = 0, seed = 7;
    const x = Float32Array.from({ length: 48000 }, (_, i) => { seed = (seed * 16807) % 2147483647; y += 0.35 * ((seed / 2147483647) * 2 - 1 - y); return y * Math.exp(-(((i / 48000 - 0.45) / 0.16) ** 2)); }), packed = await understand([x, x]);
    need(packed, state().reason || "no answer");
    const m = meaningOf(packed), best = bestMeaning(m);
    return `${best} ${Math.round(m[best] * 100)} %, whoosh ${Math.round(m.whoosh * 100)} %, ${state().last} ms for one sound`;
  } },

  /* sound engine and decisions */
  ...ENGINE_CHECKS,

  /* files */
  { id: "files.data", group: "files", run: async () => roundTrip(await dataDir()) },
  { id: "files.temp", group: "files", run: async () => roundTrip(await tempDir()) },
  { id: "files.workspace", group: "files", run: async () => roundTrip(await prepareWorkspace()) },
  { id: "files.project", group: "files", run: async () => {
    const { project } = await activeContext();
    if (!project.path) return warn("The project has not been saved yet");
    return roundTrip(dirname(project.path));
  } },
  { id: "files.library", group: "files", run: async (ctx) => `${(await listSounds("")).length} stored`.concat(ctx.settings.libraryFolder ? "" : ", no folder of your own chosen") },
  { id: "files.folder", group: "files", run: async (ctx) => {
    if (!ctx.settings.libraryFolder) return ctx.settings.source === "folder" ? warn("Your own sounds are chosen as the source, but no folder is set") : "No folder chosen";
    need(await exists(ctx.settings.libraryFolder), `The folder is gone: ${ctx.settings.libraryFolder}`);
    const own = (ctx.own = await openSounds(ctx.settings.libraryFolder, { fresh: true }));
    if (!own.files.length) return warn(`No readable sounds in ${ctx.settings.libraryFolder}`);
    return `${own.files.length} sounds, ${heardCount(own)} heard, ${understoodCount(own)} understood by CLAP, ${own.told} known from the other program, ${own.other} in formats that cannot be read`;
  } },
  { id: "files.decode", group: "files", needs: "files.folder", run: async (ctx) => {
    if (!ctx.own || !ctx.own.files.length) return "Nothing to read";
    // One file of every kind in the folder is really opened.
    const kinds = new Map(), done = [];
    for (const f of ctx.own.files) {
      const kind = f.name.replace(/^.*\./, "").toLowerCase(), list = kinds.get(kind) || [];
      if (list.length < 8) list.push(f);
      kinds.set(kind, list);
    }
    for (const [kind, list] of kinds) {
      const f = list.sort((a, b) => (a.size || 0) - (b.size || 0))[0], started = Date.now();
      try {
        const a = decodeAudio(await readBytes(f.path));
        done.push(`${kind} ${(a.channels[0].length / a.sampleRate).toFixed(1)} s in ${Date.now() - started} ms`);
      } catch (error) {
        throw new Error(`${f.name}: ${error.message}`);
      }
    }
    return done.join(", ");
  } },
  { id: "files.downloads", group: "files", run: async (ctx) => {
    const dir = downloadsFolder(ctx.settings);
    return (await exists(dir)) ? dir : warn(`Not found: ${dir}`);
  } },
  { id: "files.registry", group: "files", run: async () => {
    const { project } = await activeContext(), library = await openLibrary(project);
    await library.save();
    return `${library.ideas().length} ideas remembered, ${library.usedFiles().size} of your files in use`;
  } },
  { id: "files.scans", group: "files", run: async () => {
    const t = { name: `check ${Date.now()}`, fps: 25, width: 2, height: 2, clips: [], transitions: [] }, scan = { start: 0, end: 5, density: "accurate", saved: Date.now(), events: [{ time: 1 }], energy: [], film: {} };
    await saveScan(t, scan);
    const back = await findScan(t, [0, 5], "accurate"), longer = await findScan(t, [0, 9], "accurate");
    await forgetScan(t);
    need(back && back.events.length === 1, "A stored scan was not found again");
    need(!longer, "A scan was used for a range it does not cover");
  } },

  /* timeline and frames */
  { id: "timeline", group: "timeline", run: async (ctx) => {
    ctx.timeline = await readTimeline();
    const t = ctx.timeline;
    return `"${t.name}" ${t.width}x${t.height}, ${t.fps} fps, ${t.duration.toFixed(2)} s, ${t.clips.length} video clips, ${t.audio.length} audio tracks`;
  } },
  { id: "timeline.voice", group: "timeline", needs: "timeline", run: async (ctx) => {
    const { audio } = ctx.timeline;
    await markTranscripts(audio);
    const guess = guessVoiceTracks(audio);
    return `${audio.reduce((n, t) => n + t.clips.length, 0)} sounds, ${guess.length ? `speech on ${guess.length} of ${audio.length} tracks` : "no speech track recognised"}, ${audio.flatMap((t) => t.clips).filter((c) => c.transcribed).length} transcripts`;
  } },
  { id: "timeline.ours", group: "timeline", needs: "timeline", run: async (ctx) => {
    const library = await openLibrary(ctx.timeline.project), ours = ctx.timeline.audio.flatMap((t) => t.clips).map((c) => library.find(c.name) || library.find(`${c.name}.wav`)).filter(Boolean), lost = [];
    for (const e of ours) if (e.source && !(await exists(e.source))) lost.push(basename(e.source));
    return lost.length ? warn(`${ours.length} placed, originals missing for ${lost.length}: ${lost.slice(0, 5).join(", ")}`) : `${ours.length} placed by the plugin, all originals found`;
  } },
  ...FRAME_CHECKS,
  { id: "frames.scan", group: "timeline", full: true, needs: "frames.repeat", run: async (ctx) => {
    // The real scan, on six seconds around the middle of the film.
    const t = ctx.timeline, end = Math.floor(t.duration * t.fps), from = Math.max(0, Math.min(end - Math.round(6 * t.fps), Math.floor(end / 2 - 3 * t.fps))), to = Math.min(end, from + Math.round(6 * t.fps)), started = Date.now();
    const scan = await scanTimeline({ getSignature: (f) => ctx.exporter.signature(f), fps: t.fps, startFrame: from, endFrame: to, edits: editPoints(t), spans: [] });
    return `${((to - from) / t.fps).toFixed(1)} s read in ${((Date.now() - started) / 1000).toFixed(1)} s: ${scan.events.map((e) => `${e.type} ${e.time.toFixed(2)}`).join(", ") || "no changes"}`;
  } },

  /* services */
  { id: "eleven", group: "services", run: async (ctx) => {
    if (!ctx.keys.eleven && ctx.settings.source === "folder") return "Not needed: your own sounds are the source";
    need(ctx.keys.eleven, "No ElevenLabs key saved");
    const a = await getAccount(ctx.keys.eleven);
    return a && a.tier ? `${a.tier}, ${a.left} credits left` : warn("The key may not read the balance (User Read)");
  } },
  { id: "claude", group: "services", run: async (ctx) => {
    if (ctx.settings.planner !== "api") return "Claude app";
    need(ctx.keys.claude, "No Claude API key saved");
    await testClaude(ctx.keys.claude, ctx.settings.claudeModel);
    return ctx.settings.claudeModel;
  } },
  { id: "claude.request", group: "services", run: async (ctx) => {
    const design = resolveDesign(ctx.settings), { system, schema } = formatFor({ design }), dir = await prepareWorkspace(system), missing = [];
    for (const f of [["settings.json"], ["skills", "sfx", "SKILL.md"]]) if (!(await exists(join(dir, ".claude", ...f)))) missing.push(f.join("/"));
    need(!missing.length, `Missing in ${dir}: ${missing.join(", ")}`);
    return `${Object.keys(schema.properties).length} parts in the plan, folder ready`;
  } },

  /* editing, in a temporary sequence. It has a frame rate of its own, so frames are always counted with that one. */
  ...EDIT_CHECKS,
  { id: "edit.place", group: "edit", full: true, needs: "edit.sequence", run: async (ctx) => {
    const { project } = ctx.timeline, { fps } = await frameClock(ctx.test), [a, b] = await testFiles(ctx, [2, 2]);
    await placeClips(project, ctx.test, [{ path: a, frame: Math.round(1.5 * fps), lane: 0 }, { path: b, frame: Math.round(2.5 * fps), lane: 1 }], (lane) => `SFX ${lane + 1}`);
    const tracks = await readAudioTracks(ctx.test), find = (path) => tracks.flatMap((t) => t.clips.map((c) => ({ ...c, track: t.index }))).find((c) => basename(path).startsWith(c.name.replace(/\.wav$/, ""))), one = find(a), two = find(b);
    need(one && two, "A placed sound is not there");
    need(Math.abs(one.start - Math.round(1.5 * fps) / fps) < 0.002, `Asked for 1.500 s, got ${one.start.toFixed(3)} s`);
    need(one.track !== two.track, "Two overlapping sounds share a track");
    ctx.placed = { path: a, start: one.start };
    return `at ${one.start.toFixed(3)} and ${two.start.toFixed(3)} s, on their own tracks`;
  } },
  { id: "edit.fades", group: "edit", full: true, needs: "edit.place", run: async (ctx) => {
    const fade = { path: ctx.placed.path, fadeIn: 0.5, fadeOut: 0.8, from: 0, length: 2 };
    need(await setFades(ctx.timeline.project, ctx.test, [fade]), "The volume line took no keyframes. Sounds stay safe: turn off \"Fades on the timeline\" and they are put in the file");
    return `${fadePoints(fade).length} points: up in 0.5 s, down in 0.8 s`;
  } },
  { id: "edit.replace", group: "edit", full: true, needs: "edit.place", run: async (ctx) => {
    const { project } = ctx.timeline, { fps } = await frameClock(ctx.test), [next] = await testFiles(ctx, [2]), same = (c, path) => basename(path).startsWith(c.name.replace(/\.wav$/, "")), at = (await readAudioTracks(ctx.test)).find((t) => t.clips.some((c) => same(c, ctx.placed.path)));
    await replaceOnTrack(project, ctx.test, { path: next, frame: Math.round(ctx.placed.start * fps), track: at.index });
    const clips = (await readAudioTracks(ctx.test)).flatMap((t) => t.clips);
    need(clips.some((c) => same(c, next)) && !clips.some((c) => same(c, ctx.placed.path)), "The old sound is still there");
    ctx.placed.path = next;
  } },
  { id: "edit.markers", group: "edit", full: true, needs: "edit.sequence", run: async (ctx) => {
    const list = [{ time: 1, label: "test marker", reason: "" }];
    await addMarkers(ctx.timeline.project, ctx.test, list);
    const removed = await removeMarkers(ctx.timeline.project, ctx.test, list);
    need(removed === 1, `${removed} markers found again instead of 1`);
  } },
  { id: "edit.clear", group: "edit", full: true, needs: "edit.replace", run: async (ctx) => {
    const before = (await readAudioTracks(ctx.test)).flatMap((t) => t.clips).length, name = basename(ctx.placed.path).replace(/\.wav$/, ""), library = { find: (n) => (n.replace(/\.wav$/, "") === name ? { kind: "sfx" } : null) };
    need((await removeOurs(ctx.timeline.project, ctx.test, library, ["sfx"])) === 1, "Nothing was removed");
    const after = (await readAudioTracks(ctx.test)).flatMap((t) => t.clips).length;
    need(after === before - 1, `${before} sounds before, ${after} after: only one should go`);
  } },
  { id: "edit.ending", group: "edit", full: true, needs: "edit.sequence", run: async (ctx) => {
    const { project } = ctx.timeline, { fps } = await frameClock(ctx.test), [song, first, second, third] = await testFiles(ctx, [6, 2, 3, 2]), same = (c, path) => basename(path).startsWith(c.name.replace(/\.wav$/, "")), at = (s) => Math.round(s * fps), clips = async () => (await readAudioTracks(ctx.test)).flatMap((t) => t.clips);
    need(Number.isFinite(await playhead(ctx.timeline.sequence)), "The playhead position could not be read");
    await placeClips(project, ctx.test, [{ path: song, frame: at(1), lane: 0 }], () => "SFX 1");
    const find = async (path) => (await clips()).find((c) => same(c, path)), music = await find(song), { start, end } = music, places = [[first, 4, null], [second, 3, first], ...(LENGTHENS ? [[third, 5, second]] : [])], last = places[places.length - 1][0];
    need((await roomAfter(ctx.test, music, end)) > 0, "The space after the music could not be read");
    let result = null;
    for (const [path, stop, old] of places) {
      result = await joinEnding(project, ctx.test, { clip: await find(song), path, frame: at(stop), end, old: old && (await find(old)) });
      const now = (await clips()).filter((c) => same(c, song)), tail = await find(path);
      need(result && tail && Math.abs(tail.start - at(stop) / fps) < 0.002, `Asked for ${stop}.000 s, the ending is ${tail ? `at ${tail.start.toFixed(3)} s` : "missing"}`);
      need(now.length === 1 && Math.abs(now[0].end - tail.start) < 0.002, `${now.length} pieces of music are left, the first ends at ${now[0] ? now[0].end.toFixed(3) : "?"} s`);
      need(Math.abs(now[0].start - start) < 0.002, `The music moved from ${start.toFixed(3)} to ${now[0].start.toFixed(3)} s`);
      need(!old || !(await find(old)), "The earlier ending is still there");
    }
    const back = await bringBack(project, ctx.test, { clip: await find(song), old: await find(last), end }), whole = await find(song);
    need(!(await find(last)), "The ending was not removed");
    need(whole && Math.abs(whole.start - start) < 0.002, "The music did not come back to its place");
    if (!back || Math.abs(whole.end - end) > 0.05) return warn(`Placed and swapped. The music was not lengthened again: it ends at ${whole.end.toFixed(3)} instead of ${end.toFixed(3)} s`);
    return result.kept ? "placed, swapped and undone" : warn("Placed, swapped and undone, but the volume was not copied");
  } },
  { id: "edit.monitor", group: "edit", full: true, run: async () => {
    // A soft short tone, so it can be heard that listening works.
    const x = Float32Array.from({ length: RATE * 0.6 }, (_, i) => 0.08 * Math.sin((2 * Math.PI * 440 * i) / RATE) * Math.sin((Math.PI * i) / (RATE * 0.6)) ** 2);
    await playPreview([x, x.slice()]);
    await sleep(700);
    return "You should have heard one soft tone";
  } },
];

export const checkIds = (full) => CHECKS.filter((c) => full || !c.full).map((c) => c.id);

/** Run the checks. `onResult` receives each one as it finishes. */
/** How many checks a run will make. */
export const countChecks = (full) => CHECKS.filter((c) => full || !c.full).length;

export async function runDiagnostics(ctx, { full, onResult, isCancelled = () => false }) {
  const results = [], failed = new Set();
  log("check", full ? "Full check started" : "Quick check started");
  const add = (r) => {
    results.push(r);
    log("check", `${r.status.toUpperCase()} ${r.id}`, r.detail);
    onResult(r);
  };
  try {
    for (const check of CHECKS) {
      if ((check.full && !full) || isCancelled()) continue;
      if (check.needs && failed.has(check.needs)) {
        failed.add(check.id);
        add({ id: check.id, group: check.group, status: "skip", detail: check.needs, ms: 0 });
        continue;
      }
      const started = Date.now();
      try {
        const out = await check.run(ctx), r = out && typeof out === "object" ? out : { status: "ok", detail: out || "" };
        add({ id: check.id, group: check.group, ms: Date.now() - started, ...r });
      } catch (error) {
        failed.add(check.id);
        // The host may refuse with a bare text, which has neither code nor message.
        const detail = [error.code, error.detail || error.message || String(error)].filter(Boolean).join(": ");
        add({ id: check.id, group: check.group, status: "fail", detail, code: error.code, ms: Date.now() - started, stack: String(error.stack || "").split("\n").slice(1, 6).join("\n") });
      }
    }
  } finally {
    if (ctx.exporter) await ctx.exporter.close();
    if (full && (ctx.bin || ctx.test || ctx.files)) {
      const problems = await cleanUp(ctx);
      add({ id: "edit.cleanup", group: "edit", status: problems.length ? "warn" : "ok", detail: problems.join("; "), ms: 0 });
    }
    for (const path of ctx.files || []) await remove(path);
  }
  return results;
}

/** Report for Claude or the developer. API keys are never included and the home folder is shortened. */
export function buildReport(ctx, results, full) {
  const home = homeDir(), hide = (text) => String(text).split(home).join("~").replace(/sk[-_][A-Za-z0-9_-]{8,}/g, "[key]");
  const { settings } = ctx, error = recentError(), line = (r) => `- **${r.status.toUpperCase()}** \`${r.id}\` (${r.ms} ms)${r.detail ? `: ${r.detail}` : ""}${r.stack ? `\n  \`\`\`\n  ${r.stack.replace(/\n/g, "\n  ")}\n  \`\`\`` : ""}`;
  return hide(`# SFX Director diagnostics

Host: ${HOST.name}
Language: ${settings.language === "ar" ? "Arabic" : "English"}
Date: ${new Date().toISOString()}
Check: ${full ? "full" : "quick"}
Result: ${results.filter((r) => r.status === "fail").length} failed, ${results.filter((r) => r.status === "warn").length} warnings, ${results.filter((r) => r.status === "ok").length} passed

## Checks

${results.map(line).join("\n")}

## Last error

${error ? `${error.time} in ${error.area}: ${error.code} ${error.message}\n\n\`\`\`\n${error.stack}\n\`\`\`` : "None recorded."}

## Settings

\`\`\`json
${JSON.stringify(settings, null, 1)}
\`\`\`

## Interface measurements

${ctx.interface || ctx.describeInterface()}

## Recent activity

\`\`\`
${logText()}
\`\`\`
`);
}

export async function saveReport(text) {
  const root = await prepareWorkspace(), path = join(root, "diagnostics", "report.md");
  await writeText(path, text);
  return { root, path };
}
