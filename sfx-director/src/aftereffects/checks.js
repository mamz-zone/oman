import { diffSignatures } from "../core/analysis.js";
import { frameSignature } from "../core/bmp.js";
import { decodePng } from "../core/png.js";
import { TEST, need } from "../checks/tools.js";
import { readBytes } from "../services/files.js";
import { ae } from "../services/host.js";
import { FrameExporter } from "./frames.js";
import { discard } from "./library.js";
import { transaction } from "./timeline.js";

/** Checks of the calls this plugin makes to After Effects. */
export const API_CHECKS = [
  { id: "api", group: "env", run: async () => {
    const module = ae(), { app } = module, missing = [];
    for (const [object, names, label] of [[app, ["beginUndoGroup", "endUndoGroup"], "app"], [module, ["ImportOptions", "MarkerValue"], "module"], [app.project, ["importFile", "item"], "project"], [app.project && app.project.items, ["addComp", "addFolder"], "project.items"]]) {
      for (const name of names) if (!object || typeof object[name] !== "function") missing.push(`${label}.${name}`);
    }
    const comp = app.project && app.project.activeItem;
    if (comp && typeof comp.numLayers === "number") for (const name of ["layer", "saveFrameToPng"]) if (typeof comp[name] !== "function") missing.push(`comp.${name}`);
    need(!missing.length, `Missing: ${missing.join(", ")}`);
    return `After Effects ${app.version || "?"}`;
  } },
];

export const FRAME_CHECKS = [
  { id: "frames.bmp", group: "timeline", needs: "timeline", run: async (ctx) => {
    const x = (ctx.exporter = new FrameExporter(ctx.timeline)), t = ctx.timeline;
    await x.prepare();
    ctx.frame = Math.floor((t.duration * t.fps) / 2);
    const started = Date.now(), image = await x.image(ctx.frame);
    ctx.signature = frameSignature(image);
    return `${image.width}x${image.height}, ${Date.now() - started} ms with preparation`;
  } },
  { id: "frames.repeat", group: "timeline", needs: "frames.bmp", run: async (ctx) => {
    const same = diffSignatures(ctx.signature, await ctx.exporter.signature(ctx.frame));
    need(same.fraction < 0.01, `Saving the same frame twice gave different pictures (${Math.round(same.fraction * 100)}%)`);
    const started = Date.now(), count = Math.min(6, Math.floor(ctx.timeline.duration * ctx.timeline.fps));
    for (let i = 0; i < count; i++) await ctx.exporter.signature(i);
    const each = (Date.now() - started) / count;
    return `${Math.round(each)} ms per frame, about ${Math.round((each * 8 * 60) / 1000)} s of scanning per minute of video`;
  } },
  { id: "frames.picture", group: "timeline", needs: "frames.bmp", run: async (ctx) => {
    const bytes = await readBytes(await ctx.exporter.picture(ctx.frame)), image = decodePng(bytes);
    return `${image.width}x${image.height}, ${Math.round(bytes.length / 1024)} KB`;
  } },
];

/** A temporary composition; the checks after this one place, fade and replace sounds in it. */
export const EDIT_CHECKS = [
  { id: "edit.sequence", group: "edit", full: true, needs: "timeline", run: async (ctx) => {
    const { project, fps } = ctx.timeline;
    ctx.test = transaction(project, `${TEST}: composition`, () => project.native.items.addComp(TEST, 320, 180, 1, 12, fps));
    need(ctx.test && ctx.test.numLayers === 0, "items.addComp returned nothing");
  } },
];

/** Remove everything the editing checks made. */
export async function cleanUp(ctx) {
  const problems = [], { project } = ctx.timeline || {};
  for (const [name, work] of [["composition", () => ctx.test && transaction(project, `${TEST}: clean up`, () => ctx.test.remove())], ["test files", () => ctx.files && discard(project, /^sfxtest_/)]]) {
    try {
      await work();
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  }
  return problems;
}
