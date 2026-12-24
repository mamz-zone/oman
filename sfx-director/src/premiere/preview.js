import { encodeWav } from "../core/wav.js";
import { RATE } from "../core/dsp.js";
import { clearGenerated, ensureDir, join, tempDir, writeBytes } from "../services/files.js";
import { ppro } from "../services/host.js";
import { AppError } from "../services/errors.js";

let counter = 0;

/** Play audio through Premiere's Source Monitor, so it is heard on the user's own output. */
export async function playPreview(channels) {
  const dir = await ensureDir(join(await tempDir(), "previews"));
  if (counter === 0) await clearGenerated(dir, /^preview_\d+\.wav$/);
  const path = join(dir, `preview_${++counter}.wav`);
  await writeBytes(path, encodeWav({ sampleRate: RATE, channels }));
  const monitor = ppro().SourceMonitor;
  if (!(await monitor.openFilePath(path))) throw new AppError("PREVIEW_FAILED");
  await monitor.play(1);
}
