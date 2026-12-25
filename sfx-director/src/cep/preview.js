import { RATE } from "../core/dsp.js";
import { AppError } from "../services/errors.js";

let context = null, playing = null;

/** The panel is a browser here, so it plays sounds itself, straight from memory. */
export async function playPreview(channels) {
  const Context = globalThis.AudioContext;
  if (!Context) throw new AppError("PREVIEW_FAILED", "no audio output");
  try {
    context = context || new Context();
    if (context.state === "suspended") await context.resume();
    if (playing) playing.stop();
    const buffer = context.createBuffer(channels.length, channels[0].length, RATE);
    channels.forEach((x, c) => buffer.getChannelData(c).set(x));
    playing = context.createBufferSource();
    playing.buffer = buffer;
    playing.connect(context.destination);
    playing.start();
  } catch (error) {
    throw new AppError("PREVIEW_FAILED", error.message);
  }
}
