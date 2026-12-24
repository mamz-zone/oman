/**
 * Minimal BMP reader for the small scan frames Premiere exports.
 * Handles 24- and 32-bit uncompressed images, bottom-up or top-down.
 */
export function decodeBmp(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) throw new Error("Not a BMP file");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dataOffset = view.getUint32(10, true);
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const bpp = view.getUint16(28, true);
  const compression = view.getUint32(30, true);
  if (bpp !== 24 && bpp !== 32) throw new Error(`Unsupported BMP depth: ${bpp}`);
  // 3 = BI_BITFIELDS; Premiere-style 32-bit files keep the usual BGRA order.
  if (compression !== 0 && compression !== 3) throw new Error(`Unsupported BMP compression: ${compression}`);
  const height = Math.abs(rawHeight);
  const step = bpp / 8;
  const stride = Math.ceil((width * step) / 4) * 4;
  if (dataOffset + stride * height > bytes.length) throw new Error("Truncated BMP file");
  return {
    width,
    height,
    /** Byte offset of the blue sample; green and red follow. */
    at(x, y) {
      const row = rawHeight > 0 ? height - 1 - y : y;
      return dataOffset + row * stride + x * step;
    },
    bytes,
  };
}

export const GRID_X = 32;
export const GRID_Y = 18;

/** Reduce a frame to a 32×18 grid of average RGB: enough to see cuts, pops and motion. */
export function frameSignature(image) {
  const { width, height, bytes } = image;
  const cells = new Float32Array(GRID_X * GRID_Y * 3);
  let luma = 0;
  for (let gy = 0; gy < GRID_Y; gy++) {
    const y0 = Math.floor((gy * height) / GRID_Y);
    const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * height) / GRID_Y));
    for (let gx = 0; gx < GRID_X; gx++) {
      const x0 = Math.floor((gx * width) / GRID_X);
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * width) / GRID_X));
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        for (let x = x0; x < x1 && x < width; x++) {
          const o = image.at(x, y);
          b += bytes[o];
          g += bytes[o + 1];
          r += bytes[o + 2];
          n++;
        }
      }
      const i = (gy * GRID_X + gx) * 3;
      cells[i] = r / n;
      cells[i + 1] = g / n;
      cells[i + 2] = b / n;
      luma += (0.2126 * r + 0.7152 * g + 0.0722 * b) / n;
    }
  }
  return { cells, luma: luma / (GRID_X * GRID_Y) };
}
