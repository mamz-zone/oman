import { encodeWav } from "../core/wav.js";
import { RATE } from "../core/dsp.js";
import { AppError } from "../services/errors.js";
import { clearGenerated, ensureDir, join, tempDir, writeBytes } from "../services/files.js";

let counter = 0, player = null;

/** After Effects has no Source Monitor, so the panel plays the sound itself. */
export async function playPreview(channels) {
  const dir = await ensureDir(join(await tempDir(), "previews"));
  if (counter === 0) await clearGenerated(dir, /^preview_\d+\.wav$/);
  const name = `preview_${++counter}.wav`, path = join(dir, name);
  await writeBytes(path, encodeWav({ sampleRate: RATE, channels }));
  const plain = path.replace(/\\/g, "/"), tried = [];
  for (const src of [`plugin-temp:/previews/${name}`, `file://${plain.startsWith("/") ? "" : "/"}${plain}`]) {
    try {
      await play(src);
      return;
    } catch (error) {
      tried.push(error.message);
    }
  }
  throw new AppError("PREVIEW_FAILED", tried.join(" / "));
}

/** UXP plays sound files through its video element. */
function play(src) {
  if (player) {
    player.pause();
    player.remove();
  }
  player = document.createElement("video");
  player.className = "player";
  return new Promise((resolve, reject) => {
    let ready = false;
    const start = () => {
      if (ready) return;
      ready = true;
      player.play();
      resolve();
    };
    for (const event of ["loadedmetadata", "loadeddata", "canplay"]) player.addEventListener(event, start);
    player.addEventListener("error", () => reject(new Error(`Could not play ${src.split(":")[0]}`)));
    player.setAttribute("src", src);
    document.body.appendChild(player);
    setTimeout(() => (ready ? null : reject(new Error(`No answer for ${src.split(":")[0]}`))), 4000);
  });
}
