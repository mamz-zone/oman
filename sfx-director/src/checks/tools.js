import { ensureDir, join, readText, remove, tempDir, writeBytes, writeText } from "../services/files.js";
import { RATE } from "../core/dsp.js";
import { encodeWav } from "../core/wav.js";

export const need = (ok, message) => {
  if (!ok) throw new Error(message);
};
export const warn = (detail) => ({ status: "warn", detail });
export const TEST = "SFX Director test";

export async function roundTrip(dir) {
  const path = join(dir, `sfxdirector_test_${Date.now().toString(36)}.txt`), text = "اختبار test";
  await writeText(path, text);
  const back = await readText(path);
  await remove(path);
  need(back === text, "Text read back differs from what was written");
  return dir;
}

/** Quiet test recordings on disk: only the editing calls are under test. */
export async function testFiles(ctx, lengths) {
  const dir = await ensureDir(join(await tempDir(), "diagnostics")), out = [];
  for (const [i, length] of lengths.entries()) {
    const path = join(dir, `sfxtest_${Date.now().toString(36)}${(ctx.files || []).length + i}.wav`);
    await writeBytes(path, encodeWav({ sampleRate: RATE, channels: [new Float32Array(RATE * length), new Float32Array(RATE * length)] }));
    out.push(path);
  }
  ctx.files = [...(ctx.files || []), ...out];
  return out;
}
