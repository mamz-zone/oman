import "../polyfills.js";
import { decodeMp3File, isMp3 } from "@ts-audio/mp3";
import { decodeAiff, decodeWav, tag } from "./wav.js";

/** Decode WAV, AIFF or MP3 by content, never by file extension. */
export function decodeAudio(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 16) throw new Error("EMPTY_AUDIO");
  const head = tag(bytes, 0), kind = tag(bytes, 8);
  let audio;
  if (head === "RIFF" && kind === "WAVE") audio = decodeWav(bytes);
  else if (head === "FORM" && (kind === "AIFF" || kind === "AIFC")) audio = decodeAiff(bytes);
  else if (isMp3(bytes)) {
    const r = decodeMp3File(bytes);
    audio = { sampleRate: r.sampleRate, channels: r.channels };
  } else throw new Error("UNSUPPORTED_AUDIO");
  if (!audio.channels.length || !audio.channels[0].length) throw new Error("EMPTY_AUDIO");
  return audio;
}
