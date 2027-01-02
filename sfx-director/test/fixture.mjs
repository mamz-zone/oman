import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { decodeBmp, frameSignature } from "../src/core/bmp.js";

export const TMP = fileURLToPath(new URL("./.tmp/", import.meta.url));
export const FPS = 25;
export const VIDEO_SECONDS = 12;

/**
 * 12 s test edit with known events:
 *  3.00 cut, 4.52 icon pops in, 6.00-6.80 crossfade, 8.40 white flash (3 frames),
 *  10.00 cut to moving noise-free scene.
 */
export function buildVideo() {
  mkdirSync(TMP, { recursive: true });
  const out = `${TMP}edit.mp4`;
  if (!existsSync(out)) {
    const filter = [
      "color=c=0x204060:s=640x360:r=25:d=3[a]",
      "color=c=0xc08040:s=640x360:r=25:d=3.8,drawbox=x=60:y=60:w=70:h=70:color=white:t=fill:enable='gte(t,1.52)'[b]",
      "color=c=0x103010:s=640x360:r=25:d=4,drawbox=c=white:t=fill:enable='between(t,2.4,2.5)'[c]",
      "gradients=s=640x360:r=25:d=2:c0=red:c1=blue:x0=0:y0=0:x1=640:y1=360:speed=0.02[d]",
      "[a][b]concat=n=2[ab]",
      "[ab]settb=1/25,fps=25[ab1];[c]settb=1/25,fps=25[c1]",
      "[ab1][c1]xfade=transition=fade:duration=0.8:offset=6[abc]",
      "[abc][d]concat=n=2,trim=duration=12[v]",
    ].join(";");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-filter_complex", filter, "-map", "[v]", "-c:v", "libx264", "-qp", "10", "-r", "25", out]);
    mkdirSync(`${TMP}bmp`, { recursive: true });
    mkdirSync(`${TMP}jpg`, { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-vf", "scale=160:90", "-start_number", "0", `${TMP}bmp/%05d.bmp`]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-vf", "scale=512:288", "-q:v", "4", "-start_number", "0", `${TMP}jpg/%05d.jpg`]);
  }
  if (!existsSync(`${TMP}png/00299.png`)) {
    mkdirSync(`${TMP}png`, { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-start_number", "0", "-i", `${TMP}bmp/%05d.bmp`, "-pix_fmt", "rgba", "-start_number", "0", `${TMP}png/%05d.png`]);
  }
  return out;
}

/** The picture of a frame in the format that was asked for. */
export const framePath = (frame, ext) => `${TMP}${ext}/${String(frame).padStart(5, "0")}.${ext}`;
export const bmpPath = (frame) => `${TMP}bmp/${String(frame).padStart(5, "0")}.bmp`;
export const signatureOf = (frame) => frameSignature(decodeBmp(readFileSync(bmpPath(frame))));
