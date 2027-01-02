import { decodeBmp, frameSignature } from "../core/bmp.js";
import { decodePng } from "../core/png.js";
import { AppError } from "../services/errors.js";
import { clearGenerated, ensureDir, exists, isWindows, join, readBytes, remove, tempDir } from "../services/files.js";
import { ppro, sleep } from "../services/host.js";
import { log } from "../services/log.js";

const SCAN_LONG_EDGE = 192, PLAN_LONG_EDGE = 560;
/** BMP is the quickest to read, but Premiere writes it on Windows only: on a Mac it refuses the format. */
const scanType = () => (isWindows() ? "bmp" : "png");

const fit = (w, h, edge) => {
  const k = edge / Math.max(w, h), even = (v) => Math.max(2, Math.round((v * k) / 2) * 2);
  return { width: even(w), height: even(h) };
};

/** Exports sequence frames to a temporary folder. One export at a time: older builds drop parallel ones. */
export class FrameExporter {
  constructor(timeline) {
    this.timeline = timeline;
    this.scanSize = fit(timeline.width, timeline.height, SCAN_LONG_EDGE);
    this.planSize = fit(timeline.width, timeline.height, PLAN_LONG_EDGE);
    this.queue = Promise.resolve();
  }

  /** `edit` names the pictures, so those of an edit that was already read are used again. */
  async prepare(edit = "x") {
    this.edit = edit;
    this.dir = await ensureDir(join(await tempDir(), "frames"));
    await clearGenerated(this.dir, new RegExp(`^(s\\d+\\.(bmp|png)(\\.(bmp|png))?|p\\d+\\.jpg|p_(?!${edit}_)[0-9a-z]+_\\d+\\.jpg(\\.jpg)?)$`));
    // The exporter's folder argument is documented with a trailing separator.
    this.folder = this.dir + (isWindows() ? "\\" : "/");
  }

  /** The finished file. Some versions of Premiere write the ending twice: "s5.png.png". */
  async find(name) {
    for (const path of [join(this.dir, name), join(this.dir, name + name.slice(name.lastIndexOf(".")))]) if (await exists(path)) return path;
    return null;
  }

  export(frame, name, size) {
    const run = async () => {
      const { sequence, fps } = this.timeline;
      // Aim at the middle of the frame so rounding can never select its neighbour.
      const time = ppro().TickTime.createWithSeconds((frame + 0.5) / fps);
      const started = Date.now();
      let ok;
      try {
        ok = await ppro().Exporter.exportSequenceFrame(sequence, time, name, this.folder, size.width, size.height);
      } catch (error) {
        // Premiere can refuse with a bare text instead of an error.
        throw new AppError("FRAME_EXPORT", `${name}: ${(error && error.message) || error}`);
      }
      for (let wait = 0; wait < 40; wait++) {
        const path = await this.find(name);
        if (path) {
          this.count = (this.count || 0) + 1;
          this.totalMs = (this.totalMs || 0) + Date.now() - started;
          if (this.count % 1000 === 1) log("frames", `Exported ${name}`, `${this.count} frames, ${Math.round(this.totalMs / this.count)} ms each`);
          return path;
        }
        await sleep(25);
      }
      throw new AppError("FRAME_EXPORT", `${name} (${ok})`);
    };
    const result = this.queue.then(run);
    this.queue = result.then(() => {}, () => {});
    return result;
  }

  /** A small picture for the scan; its file is deleted once it is read. */
  async image(frame) {
    const type = scanType(), path = await this.export(frame, `s${frame}.${type}`, this.scanSize);
    // Windows locks a file while it is being written: then it is simply not ready yet.
    const read = () => readBytes(path).catch(() => new Uint8Array(0));
    let bytes = await read();
    for (let retry = 0; retry < 25; retry++) {
      try {
        const result = type === "bmp" ? decodeBmp(bytes) : decodePng(bytes);
        await remove(path);
        return result;
      } catch (error) {
        if (!/Truncated|Not a /.test(error.message)) throw new AppError("FRAME_FORMAT", error.message);
        await sleep(40);
        bytes = await read();
      }
    }
    throw new AppError("FRAME_FORMAT");
  }

  /** The numbers the scan compares. */
  async signature(frame) {
    return frameSignature(await this.image(frame));
  }

  /** Premiere exports straight from the sequence, so nothing is left behind. */
  close() {}

  async picture(frame) {
    const name = `p_${this.edit}_${frame}.jpg`;
    return (await this.find(name)) || this.export(frame, name, this.planSize);
  }
}
