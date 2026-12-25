import { need } from "../checks/tools.js";
import { diffSignatures } from "../core/analysis.js";
import { frameSignature } from "../core/bmp.js";
import { decodePng } from "../core/png.js";
import { readBytes } from "../services/files.js";
import { FrameExporter } from "./frames.js";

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
