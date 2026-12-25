import { decodeBmp, frameSignature } from "../core/bmp.js";
import { diffSignatures } from "../core/analysis.js";
import { TEST, need, testFiles, warn } from "../checks/tools.js";
import { readBytes } from "../services/files.js";
import { ppro, sleep } from "../services/host.js";
import { FrameExporter } from "./frames.js";
import { discard } from "./library.js";
import { frameClock, readAudioTracks, tick, transaction } from "./timeline.js";

/** Checks of the calls this plugin makes to Premiere, one per step, so a failure names the exact call. */
export const API_CHECKS = [
  { id: "api", group: "env", run: async () => {
    const wanted = { Project: ["getActiveProject"], Exporter: ["exportSequenceFrame"], SequenceEditor: ["getEditor"], TickTime: ["createWithSeconds"], SourceMonitor: ["openFilePath", "play"], ClipProjectItem: ["cast"], FolderItem: ["cast"], TrackItemSelection: ["createEmptySelection"], Markers: ["getMarkers"] };
    const missing = Object.entries(wanted).flatMap(([c, ms]) => ms.filter((m) => !ppro()[c] || typeof ppro()[c][m] !== "function").map((m) => `${c}.${m}`));
    need(!missing.length, `Missing: ${missing.join(", ")}`);
  } },
];

export const FRAME_CHECKS = [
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
  { id: "frames.picture", group: "timeline", needs: "frames.bmp", run: async (ctx) => {
    const bytes = await readBytes(await ctx.exporter.picture(ctx.frame));
    need(bytes[0] === 0xff && bytes[1] === 0xd8, `Not a JPEG: starts with ${bytes[0]} ${bytes[1]}`);
    return `${Math.round(bytes.length / 1024)} KB`;
  } },
];

/** In a temporary sequence. The checks after these place, fade and replace sounds in ctx.test. */
export const EDIT_CHECKS = [
  { id: "edit.import", group: "edit", full: true, needs: "timeline", run: async (ctx) => {
    await testFiles(ctx, [4, 1]);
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
    return `${await ctx.test.getAudioTrackCount()} audio tracks, ${(await frameClock(ctx.test)).fps.toFixed(2)} fps`;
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
];

function overwrite(ctx, at, track) {
  const editor = ppro().SequenceEditor.getEditor(ctx.test);
  transaction(ctx.timeline.project, `${TEST}: overwrite`, (add) => add(editor.createOverwriteItemAction(ctx.items[1], tick(at), 0, track)));
}

/** Remove everything the editing checks made and return to the user's sequence. */
export async function cleanUp(ctx) {
  const problems = [], step = async (name, work) => {
    try {
      await work();
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  };
  const { project, sequence } = ctx.timeline || {};
  if (ctx.test) await step("deleteSequence", async () => need(await project.deleteSequence(ctx.test), "returned false"));
  if (ctx.files) await step("remove test files", async () => discard(project, /^sfxtest_/));
  if (ctx.bin) await step("remove bin", async () => {
    const root = await project.getRootItem();
    transaction(project, `${TEST}: clean up`, (add) => add(root.createRemoveItemAction(ctx.bin)));
  });
  if (ctx.test) await step("setActiveSequence", async () => {
    const active = await project.getActiveSequence();
    if (!active || active.name !== sequence.name) await project.setActiveSequence(sequence);
  });
  return problems;
}
