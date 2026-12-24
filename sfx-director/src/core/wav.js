/** WAV / AIFF reading and 24-bit WAV writing. Audio is {sampleRate, channels: Float32Array[]}. */

export function encodeWav({ sampleRate, channels }) {
  const n = channels[0].length, ch = channels.length;
  const bytesPerFrame = ch * 3;
  const dataSize = n * bytesPerFrame;
  const buffer = new ArrayBuffer(44 + dataSize + (dataSize & 1));
  const view = new DataView(buffer), out = new Uint8Array(buffer);
  ascii(out, 0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  ascii(out, 8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, ch, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, 24, true);
  ascii(out, 36, "data");
  view.setUint32(40, dataSize, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      const v = Math.round(s * 8388607);
      out[o++] = v & 255;
      out[o++] = (v >> 8) & 255;
      out[o++] = (v >> 16) & 255;
    }
  }
  return buffer;
}

export function decodeWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 12, fmt = null, data = null;
  while (o + 8 <= bytes.length) {
    const id = tag(bytes, o), size = view.getUint32(o + 4, true), body = o + 8;
    if (id === "fmt ") {
      let format = view.getUint16(body, true);
      if (format === 0xfffe && size >= 26) format = view.getUint16(body + 24, true);
      fmt = { format, channels: view.getUint16(body + 2, true), sampleRate: view.getUint32(body + 4, true), bits: view.getUint16(body + 14, true) };
    } else if (id === "data") {
      data = { start: body, size: Math.min(size, bytes.length - body) };
      if (fmt) break;
    }
    o = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error("Invalid WAV file");
  if (fmt.format !== 1 && fmt.format !== 3) throw new Error(`Unsupported WAV encoding: ${fmt.format}`);
  return deinterleave(view, data.start, data.size, fmt, true);
}

export function decodeAiff(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 12, fmt = null, data = null, little = false;
  while (o + 8 <= bytes.length) {
    const id = tag(bytes, o), size = view.getUint32(o + 4, false), body = o + 8;
    if (id === "COMM") {
      fmt = { format: 1, channels: view.getUint16(body, false), bits: view.getUint16(body + 6, false), sampleRate: extended80(view, body + 8) };
      if (size >= 22) {
        const type = tag(bytes, body + 18);
        if (type === "sowt") little = true;
        else if (type === "fl32" || type === "FL32") fmt.format = 3;
        else if (type !== "NONE") throw new Error(`Unsupported AIFF encoding: ${type}`);
      }
    } else if (id === "SSND") data = { start: body + 8 + view.getUint32(body, false), size: size - 8 };
    o = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error("Invalid AIFF file");
  return deinterleave(view, data.start, Math.min(data.size, bytes.length - data.start), fmt, little);
}

function deinterleave(view, start, size, fmt, little) {
  const width = fmt.bits >> 3, frames = Math.floor(size / (width * fmt.channels));
  const channels = Array.from({ length: fmt.channels }, () => new Float32Array(frames));
  let o = start;
  const read =
    fmt.format === 3
      ? width === 8 ? () => view.getFloat64(o, little) : () => view.getFloat32(o, little)
      : width === 1 ? () => (little ? (view.getUint8(o) - 128) / 128 : view.getInt8(o) / 128)
      : width === 2 ? () => view.getInt16(o, little) / 32768
      : width === 3 ? () => (little
          ? ((view.getInt8(o + 2) << 16) | view.getUint16(o, true)) / 8388608
          : ((view.getInt8(o) << 16) | view.getUint16(o + 1, false)) / 8388608)
      : width === 4 ? () => view.getInt32(o, little) / 2147483648
      : null;
  if (!read) throw new Error(`Unsupported bit depth: ${fmt.bits}`);
  for (let i = 0; i < frames; i++) for (let c = 0; c < fmt.channels; c++, o += width) channels[c][i] = read();
  return { sampleRate: fmt.sampleRate, channels };
}

function extended80(view, o) {
  const exponent = ((view.getUint8(o) & 0x7f) << 8) | view.getUint8(o + 1);
  return view.getUint32(o + 2, false) * 2 ** (exponent - 16383 - 31);
}
function ascii(out, o, text) {
  for (let i = 0; i < text.length; i++) out[o + i] = text.charCodeAt(i);
}
export function tag(bytes, o) {
  return String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
}
