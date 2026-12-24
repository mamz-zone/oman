import { diffSignatures } from "./core/analysis.js";
import { decodeBmp, frameSignature } from "./core/bmp.js";
import { RATE } from "./core/dsp.js";
import { encodeWav } from "./core/wav.js";
import { FrameExporter } from "./premiere/frames.js";
import { activeContext, readAudioTracks, readTimeline, tick, transaction } from "./premiere/timeline.js";
import { testClaude } from "./services/claude-api.js";
import { prepareWorkspace } from "./services/claude-code.js";
import { copyText, readText as readClipboard } from "./services/clipboard.js";
import { getBalance } from "./services/elevenlabs.js";
import { dataDir, dirname, ensureDir, exists, homeDir, join, readBytes, readText, remove, tempDir, writeBytes, writeText } from "./services/files.js";
import { os, ppro, sleep, uxp } from "./services/host.js";
import { downloadsFolder, listSounds } from "./services/library.js";
import { bestMeaning, meaningOf } from "./core/meaning.js";
import { isIncluded, resetHearing, startHearing, state, understand } from "./services/hearing.js";
import { heardCount, openSounds } from "./services/sound-index.js";
import { log, logText, recentError } from "./services/log.js";

const need = (ok, message) => {
  if (!ok) throw new Error(message);
};
const warn = (detail) => ({ status: "warn", detail });
const TEST = "SFX Director test";

/**
 * Checks run inside Premiere, one API call per step, so a failure names the
 * exact call. `full` checks edit a temporary sequence that is deleted again;
 * the user's own sequence is only ever read.
 */
const CHECKS = [
  /* environment */
  { id: "host", group: "env", run: async () => {
    const h = uxp().host || {}, v = uxp().versions || {};
    return `${h.name || "?"} ${h.version || "?"}, UXP ${v.uxp || "?"}, plugin ${v.plugin || "?"}, ${os().platform()} ${os().release ? os().release() : ""}`;
  } },
  { id: "api", group: "env", run: async () => {
    const wanted = { Project: ["getActiveProject"], Exporter: ["exportSequenceFrame"], SequenceEditor: ["getEditor"], TickTime: ["createWithSeconds"], SourceMonitor: ["openFilePath", "play"], ClipProjectItem: ["cast"], FolderItem: ["cast"], TrackItemSelection: ["createEmptySelection"], Markers: ["getMarkers"] };
    const missing = Object.entries(wanted).flatMap(([c, ms]) => ms.filter((m) => !ppro()[c] || typeof ppro()[c][m] !== "function").map((m) => `${c}.${m}`));
    need(!missing.length, `Missing: ${missing.join(", ")}`);
  } },

  /* interface */
  { id: "ui.slider", group: "ui", run: async (ctx) => ctx.probeSlider() },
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
    need(await startHearing(), state().reason);
    return `CLAP ready after ${state().ms} ms`;
  } },
  { id: "hearing.sound", group: "hearing", full: true, needs: "hearing.start", run: async () => {
    if (!(await isIncluded())) return warn("Skipped: no hearing model");
    // Air that rises and passes: it must be understood as a whoosh.
    let y = 0, seed = 7;
    const x = Float32Array.from({ length: 48000 }, (_, i) => { seed = (seed * 16807) % 2147483647; y += 0.35 * ((seed / 2147483647) * 2 - 1 - y); return y * Math.exp(-(((i / 48000 - 0.45) / 0.16) ** 2)); }), packed = await understand([x, x]);
    need(packed, state().reason || "no answer");
    const m = meaningOf(packed), best = bestMeaning(m);
    return `${best} ${Math.round(m[best] * 100)} %, whoosh ${Math.round(m.whoosh * 100)} %, ${state().last} ms for one sound`;
  } },

  /* files */
  { id: "files.data", group: "files", run: async () => roundTrip(await dataDir()) },
  { id: "files.temp", group: "files", run: async () => roundTrip(await tempDir()) },
  { id: "files.workspace", group: "files", run: async () => roundTrip(await prepareWorkspace()) },
  { id: "files.project", group: "files", run: async () => {
    const { project } = await activeContext();
    if (!project.path) return warn("The project has not been saved yet");
    return roundTrip(dirname(project.path));
  } },
  { id: "files.library", group: "files", run: async (ctx) => {
    const own = ctx.settings.libraryFolder ? await openSounds(ctx.settings.libraryFolder, { fresh: true }) : null;
    return `${(await listSounds("")).length} stored, ${own ? `${own.files.length} in the user's folder, ${heardCount(own)} known by ear, ${own.other} unsupported` : "no folder chosen"}`;
  } },
  { id: "files.downloads", group: "files", run: async (ctx) => {
    const dir = downloadsFolder(ctx.settings);
    return (await exists(dir)) ? dir : warn(`Not found: ${dir}`);
  } },

  /* timeline and frames */
  { id: "timeline", group: "timeline", run: async (ctx) => {
    ctx.timeline = await readTimeline();
    const t = ctx.timeline;
    return `"${t.name}" ${t.width}x${t.height}, ${t.fps} fps, ${t.duration.toFixed(2)} s, ${t.clips.length} video clips, ${t.audio.length} audio tracks`;
  } },
  { id: "frames.bmp", group: "timeline", needs: "timeline", run: async (ctx) => {
    const x = (ctx.exporter = new FrameExporter(ctx.timeline)), t = ctx.timeline;
    await x.prepare();
    const frame = Math.floor((t.duration * t.fps) / 2), started = Date.now(), path = await x.export(frame, "s0.bmp", x.scanSize);
    const image = decodeBmp(await readBytes(path));
    ctx.signature = frameSignature(image);
    ctx.frame = frame;
    return `${image.width}x${image.height}, ${Date.now() - started} ms`;
  } },
  { id: "frames.repeat", group: "timeline", needs: "frames.bmp", run: async (ctx) => {
    const same = diffSignatures(ctx.signature, await ctx.exporter.signature(ctx.frame));
    need(same.fraction < 0.01, `Exporting the same frame twice gave different pictures (${Math.round(same.fraction * 100)}%)`);
    const started = Date.now(), count = Math.min(12, Math.floor(ctx.timeline.duration * ctx.timeline.fps));
    for (let i = 0; i < count; i++) await ctx.exporter.signature(i);
    const each = (Date.now() - started) / count, minute = (each * 8 * 60) / 1000;
    return `${Math.round(each)} ms per frame, about ${Math.round(minute)} s of scanning per minute of video`;
  } },
  { id: "frames.jpg", group: "timeline", needs: "frames.bmp", run: async (ctx) => {
    const bytes = await readBytes(await ctx.exporter.picture(ctx.frame));
    need(bytes[0] === 0xff && bytes[1] === 0xd8, `Not a JPEG: starts with ${bytes[0]} ${bytes[1]}`);
    return `${Math.round(bytes.length / 1024)} KB`;
  } },

  /* services */
  { id: "eleven", group: "services", run: async (ctx) => {
    need(ctx.keys.eleven, "No ElevenLabs key saved");
    const b = await getBalance(ctx.keys.eleven);
    return b ? `${b.tier}, ${b.left} credits left` : warn("The key may not read the balance (User Read)");
  } },
  { id: "claude", group: "services", run: async (ctx) => {
    if (ctx.settings.planner !== "api") return "Claude app";
    need(ctx.keys.claude, "No Claude API key saved");
    await testClaude(ctx.keys.claude, ctx.settings.claudeModel);
    return ctx.settings.claudeModel;
  } },

  /* editing, in a temporary sequence */
  { id: "edit.import", group: "edit", full: true, needs: "timeline", run: async (ctx) => {
    const dir = await ensureDir(join(await tempDir(), "diagnostics"));
    ctx.files = [];
    for (const [i, length] of [4, 1].entries()) {
      const path = join(dir, `sfxtest_${Date.now().toString(36)}_${i}.wav`);
      // Silence: only the editing calls are under test.
      await writeBytes(path, encodeWav({ sampleRate: RATE, channels: [new Float32Array(RATE * length), new Float32Array(RATE * length)] }));
      ctx.files.push(path);
    }
    const { project } = ctx.timeline, root = await project.getRootItem();
    transaction(project, `${TEST}: bin`, (add) => add(root.createBinAction(TEST, false)));
    ctx.bin = (await root.getItems()).find((i) => i.name === TEST && ppro().FolderItem.cast(i));
    need(ctx.bin, "FolderItem.createBinAction did not create the bin");
    need(await project.importFiles(ctx.files, true, ctx.bin, false), "Project.importFiles returned false");
    for (let i = 0; i < 15; i++) {
      ctx.items = await ppro().FolderItem.cast(ctx.bin).getItems();
      if (ctx.items.length >= 2) break;
      await sleep(150);
    }
    need(ctx.items.length >= 2, `Only ${ctx.items.length} of 2 files appeared in the bin`);
    ctx.items.sort((a, b) => (a.name < b.name ? -1 : 1));
    return ctx.items.map((i) => i.name).join(", ");
  } },
  { id: "edit.sequence", group: "edit", full: true, needs: "edit.import", run: async (ctx) => {
    const { project } = ctx.timeline;
    ctx.test = await project.createSequenceFromMedia(TEST, [ppro().ClipProjectItem.cast(ctx.items[0])], ctx.bin);
    need(ctx.test, "Project.createSequenceFromMedia returned nothing");
    return `${await ctx.test.getAudioTrackCount()} audio tracks`;
  } },
  { id: "edit.newtrack", group: "edit", full: true, needs: "edit.sequence", run: async (ctx) => {
    const before = await ctx.test.getAudioTrackCount();
    overwrite(ctx, 1, before);
    const after = await ctx.test.getAudioTrackCount();
    need(after === before + 1, `createOverwriteItemAction past the last track: ${before} tracks before, ${after} after`);
    ctx.track = before;
    return `${before} to ${after} tracks`;
  } },
  { id: "edit.position", group: "edit", full: true, needs: "edit.newtrack", run: async (ctx) => {
    const clip = (await readAudioTracks(ctx.test))[ctx.track].clips[0];
    need(clip, "The clip is not on the new track");
    const off = Math.abs(clip.start - 1), length = clip.end - clip.start;
    need(off < 0.04, `Asked for 1.000 s, got ${clip.start.toFixed(3)} s`);
    return `start ${clip.start.toFixed(3)} s, length ${length.toFixed(3)} s, item name "${clip.name}"`;
  } },
  { id: "edit.batch", group: "edit", full: true, needs: "edit.newtrack", run: async (ctx) => {
    const editor = ppro().SequenceEditor.getEditor(ctx.test), item = ctx.items[1];
    transaction(ctx.timeline.project, `${TEST}: batch`, (add) => {
      for (const t of [3, 5, 7]) add(editor.createOverwriteItemAction(item, tick(t), 0, ctx.track));
    });
    const n = (await readAudioTracks(ctx.test))[ctx.track].clips.length;
    need(n === 4, `Expected 4 clips after a batch of 3, found ${n}`);
  } },
  { id: "edit.name", group: "edit", full: true, needs: "edit.newtrack", run: async (ctx) => {
    const track = await ctx.test.getAudioTrack(ctx.track);
    transaction(ctx.timeline.project, `${TEST}: name`, (add) => add(track.createSetNameAction("SFX test")));
    const name = (await ctx.test.getAudioTrack(ctx.track)).name;
    return name === "SFX test" ? undefined : warn(`Track is still called "${name}"`);
  } },
  { id: "edit.remove", group: "edit", full: true, needs: "edit.newtrack", run: async (ctx) => {
    const clip = (await readAudioTracks(ctx.test))[ctx.track].clips[0];
    let failure = null;
    ppro().TrackItemSelection.createEmptySelection((selection) => {
      try {
        selection.addItem(clip.item, true);
        transaction(ctx.timeline.project, `${TEST}: remove`, (add) => add(ppro().SequenceEditor.getEditor(ctx.test).createRemoveItemsAction(selection, false, ppro().Constants.MediaType.AUDIO, false)));
      } catch (error) {
        failure = error;
      }
    });
    if (failure) throw failure;
    const left = (await readAudioTracks(ctx.test))[ctx.track].clips;
    need(!left.some((c) => Math.abs(c.start - clip.start) < 0.01), "createRemoveItemsAction left the clip in place");
  } },
  { id: "edit.marker", group: "edit", full: true, needs: "edit.sequence", run: async (ctx) => {
    const markers = await ppro().Markers.getMarkers(ctx.test);
    transaction(ctx.timeline.project, `${TEST}: marker`, (add) => add(markers.createAddMarkerAction("test", "Comment", tick(1), tick(0), "")));
  } },
  { id: "edit.monitor", group: "edit", full: true, needs: "edit.import", run: async (ctx) => {
    need(await ppro().SourceMonitor.openFilePath(ctx.files[1]), "SourceMonitor.openFilePath returned false");
    await ppro().SourceMonitor.play(1);
    await sleep(250);
    if (ppro().SourceMonitor.closeClip) await ppro().SourceMonitor.closeClip();
  } },
];

function overwrite(ctx, at, track) {
  const editor = ppro().SequenceEditor.getEditor(ctx.test);
  transaction(ctx.timeline.project, `${TEST}: overwrite`, (add) => add(editor.createOverwriteItemAction(ctx.items[1], tick(at), 0, track)));
}

async function roundTrip(dir) {
  const path = join(dir, `sfxdirector_test_${Date.now().toString(36)}.txt`), text = "اختبار test";
  await writeText(path, text);
  const back = await readText(path);
  await remove(path);
  need(back === text, "Text read back differs from what was written");
  return dir;
}

/** Remove everything the editing checks made and return to the user's sequence. */
async function cleanUp(ctx) {
  const problems = [], step = async (name, work) => {
    try {
      await work();
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  };
  const { project, sequence } = ctx.timeline || {};
  if (ctx.test) await step("deleteSequence", async () => need(await project.deleteSequence(ctx.test), "returned false"));
  if (ctx.bin) await step("remove bin", async () => {
    const root = await project.getRootItem();
    transaction(project, `${TEST}: clean up`, (add) => add(root.createRemoveItemAction(ctx.bin)));
  });
  if (ctx.test) await step("setActiveSequence", async () => {
    const active = await project.getActiveSequence();
    if (!active || active.name !== sequence.name) await project.setActiveSequence(sequence);
  });
  for (const path of ctx.files || []) await remove(path);
  return problems;
}

export const checkIds = (full) => CHECKS.filter((c) => full || !c.full).map((c) => c.id);

/** Run the checks. `onResult` receives each one as it finishes. */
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
        const detail = [error.code, error.detail || error.message].filter(Boolean).join(": ");
        add({ id: check.id, group: check.group, status: "fail", detail, code: error.code, ms: Date.now() - started, stack: String(error.stack || "").split("\n").slice(1, 6).join("\n") });
      }
    }
  } finally {
    if (full && (ctx.bin || ctx.test)) {
      const problems = await cleanUp(ctx);
      add({ id: "edit.cleanup", group: "edit", status: problems.length ? "warn" : "ok", detail: problems.join("; "), ms: 0 });
    }
  }
  return results;
}

/** Report for Claude or the developer. API keys are never included and the home folder is shortened. */
export function buildReport(ctx, results, full) {
  const home = homeDir(), hide = (text) => String(text).split(home).join("~").replace(/sk[-_][A-Za-z0-9_-]{8,}/g, "[key]");
  const { settings } = ctx, error = recentError(), line = (r) => `- **${r.status.toUpperCase()}** \`${r.id}\` (${r.ms} ms)${r.detail ? `: ${r.detail}` : ""}${r.stack ? `\n  \`\`\`\n  ${r.stack.replace(/\n/g, "\n  ")}\n  \`\`\`` : ""}`;
  return hide(`# SFX Director diagnostics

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
