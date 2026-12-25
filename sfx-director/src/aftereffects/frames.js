import { FOLDER } from "../services/registry.js";
import { frameSignature } from "../core/bmp.js";
import { decodePng } from "../core/png.js";
import { AppError } from "../services/errors.js";
import { clearGenerated, ensureDir, exists, join, readBytes, remove, tempDir } from "../services/files.js";
import { sleep } from "../services/host.js";
import { log } from "../services/log.js";
import { ourFolder } from "./library.js";
import { transaction } from "./timeline.js";

const SCAN_EDGE = 192, PLAN_EDGE = 560, NAME = "SFX Director scan", PATIENCE = 90000;
const even = (v) => Math.max(2, Math.round(v / 2) * 2);

/**
 * Saves small frames of a composition. After Effects renders at full size,
 * which is far too slow for a scan, so the composition is shown inside a
 * temporary one that renders small. The user's own is never changed, and the
 * temporary ones are removed by close().
 */
export class FrameExporter {
  constructor(timeline) {
    this.timeline = timeline;
    this.queue = Promise.resolve();
    this.stages = {};
  }

  async prepare(edit = "x") {
    this.edit = edit;
    this.dir = await ensureDir(join(await tempDir(), "frames"));
    await clearGenerated(this.dir, new RegExp(`^(s\\d+\\.png|t\\d+\\.png|p\\d+\\.jpg|p_(?!${edit}_)[0-9a-z]+_\\d+\\.(jpg|png))$`));
    this.close(); // left over from a run that was interrupted
  }

  /** Rendering at a fraction of the size is fastest. Where saved frames ignore it, a small composition is used. */
  async stage(edge) {
    if (this.stages[edge]) return this.stages[edge];
    const { width, height } = this.timeline, factor = Math.max(1, Math.round(Math.max(width, height) / edge));
    let comp = this.build(width, height, factor);
    if (factor > 1) {
      const probe = decodePng(await this.save(comp, 0, `t${edge}.png`));
      if (probe.width > (width / factor) * 1.5) {
        log("frames", "Saved frames ignore the resolution setting", `${probe.width}x${probe.height}`);
        transaction(this.timeline.project, "SFX Director: read frames", () => comp.remove());
        const k = edge / Math.max(width, height);
        comp = this.build(even(width * k), even(height * k), 1);
      }
    }
    return (this.stages[edge] = comp);
  }

  build(width, height, factor) {
    const { project, sequence, fps, duration } = this.timeline;
    return transaction(project, "SFX Director: read frames", () => {
      const comp = project.native.items.addComp(NAME, width, height, sequence.pixelAspect || 1, duration, fps), layer = comp.layers.add(sequence);
      comp.parentFolder = ourFolder(project);
      layer.startTime = 0;
      if (width !== this.timeline.width) layer.property("ADBE Transform Group").property("ADBE Scale").setValue([(width / this.timeline.width) * 100, (height / this.timeline.height) * 100]);
      comp.resolutionFactor = [factor, factor];
      return comp;
    });
  }

  /** Save one frame and wait until the file is whole: After Effects writes it in its own time. */
  save(comp, frame, name) {
    const run = async () => {
      // Just inside the frame, so rounding in either direction still finds it.
      const path = join(this.dir, name), started = Date.now(), call = comp.saveFrameToPng((frame + 0.2) / this.timeline.fps, path);
      let nudged = false;
      for (;;) {
        if (await exists(path)) {
          const bytes = await readBytes(path), n = bytes.length;
          // Every PNG ends with the same closing block.
          if (n > 45 && bytes[n - 8] === 0x49 && bytes[n - 7] === 0x45 && bytes[n - 6] === 0x4e && bytes[n - 5] === 0x44) {
            this.count = (this.count || 0) + 1;
            this.totalMs = (this.totalMs || 0) + Date.now() - started;
            if (this.count % 1000 === 1) log("frames", `Saved ${name}`, `${this.count} frames, ${Math.round(this.totalMs / this.count)} ms each`);
            return bytes;
          }
        }
        const waited = Date.now() - started;
        if (waited > PATIENCE) throw new AppError("FRAME_EXPORT", name);
        if (waited > 4000 && !nudged && call && typeof call.wait === "function") {
          nudged = true;
          call.wait();
        }
        await sleep(waited < 300 ? 8 : 60);
      }
    };
    const result = this.queue.then(run);
    this.queue = result.then(() => {}, () => {});
    return result;
  }

  async image(frame) {
    const name = `s${frame}.png`, bytes = await this.save(await this.stage(SCAN_EDGE), frame, name);
    await remove(join(this.dir, name));
    try {
      return decodePng(bytes);
    } catch (error) {
      throw new AppError("FRAME_FORMAT", error.message);
    }
  }
  async signature(frame) {
    return frameSignature(await this.image(frame));
  }

  /** Heavy compositions are read with fewer samples; every edit point is still looked at exactly. */
  async pace(density, frame) {
    await this.signature(frame);
    const started = Date.now();
    for (let i = 1; i <= 2; i++) await this.signature(frame + i);
    const each = (Date.now() - started) / 2;
    log("frames", `${Math.round(each)} ms per frame`);
    return density === "every" || each < 400 ? density : "fast";
  }

  /** A larger picture for Claude. */
  async picture(frame) {
    const name = `p_${this.edit}_${frame}.png`, path = join(this.dir, name);
    if (!(await exists(path))) await this.save(await this.stage(PLAN_EDGE), frame, name);
    return path;
  }

  /** Remove every temporary composition. */
  close() {
    this.stages = {};
    try {
      const { project } = this.timeline, { native } = project, old = [];
      for (let i = 1; i <= native.numItems; i++) if (native.item(i).name === NAME) old.push(native.item(i));
      if (old.length) transaction(project, "SFX Director: read frames", () => {
        const folder = old[0].parentFolder;
        old.forEach((c) => c.remove());
        // The folder was made for this composition when nothing else is in it.
        if (folder && folder.name === FOLDER && folder.numItems === 0) folder.remove();
      });
    } catch (error) {
      log("frames", "Could not remove the temporary composition", error.message);
    }
  }
}
