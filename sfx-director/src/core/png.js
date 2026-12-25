/**
 * Small PNG reader for the frames After Effects saves: 8 or 16 bits, grey,
 * colour or palette, with or without transparency. Same shape as the BMP
 * reader, so everything after it treats both alike.
 */
const LENGTH = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const FAR_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Lookup table: the next `max` bits give the symbol and its length. */
function table(lengths) {
  const max = Math.max(1, ...lengths), count = new Uint16Array(max + 2), next = new Uint16Array(max + 2), out = new Uint16Array(1 << max);
  for (const l of lengths) if (l) count[l]++;
  for (let l = 1; l <= max; l++) next[l + 1] = (next[l] + count[l]) << 1;
  lengths.forEach((l, symbol) => {
    if (!l) return;
    let code = next[l]++, turned = 0;
    for (let i = 0; i < l; i++, code >>= 1) turned = (turned << 1) | (code & 1);
    for (let i = turned; i < 1 << max; i += 1 << l) out[i] = (symbol << 4) | l;
  });
  return { out, max };
}
const FIXED = [table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), table(Array(30).fill(5))];

/** Unpack a zlib stream whose unpacked size is known. */
export function inflate(input, size) {
  const out = new Uint8Array(size);
  let at = 2, held = 0, bits = 0, n = 0;
  const need = (k) => {
    while (bits < k) {
      if (at >= input.length + 4) throw new Error("Truncated PNG file");
      held |= (input[at++] || 0) << bits;
      bits += 8;
    }
  };
  const take = (k) => {
    if (!k) return 0;
    need(k);
    const v = held & ((1 << k) - 1);
    held >>>= k;
    bits -= k;
    return v;
  };
  const symbol = ({ out: t, max }) => {
    need(max);
    const e = t[held & ((1 << max) - 1)], l = e & 15;
    if (!l) throw new Error("Damaged PNG data");
    held >>>= l;
    bits -= l;
    return e >> 4;
  };
  for (let last = 0; !last; ) {
    last = take(1);
    const type = take(2);
    if (type === 0) {
      take(bits & 7);
      const length = take(16);
      take(16);
      for (let i = 0; i < length; i++) out[n++] = take(8);
      continue;
    }
    if (type === 3) throw new Error("Damaged PNG data");
    let [codes, distances] = FIXED;
    if (type === 2) {
      const a = take(5) + 257, b = take(5) + 1, c = take(4) + 4, small = Array(19).fill(0), lengths = [];
      for (let i = 0; i < c; i++) small[ORDER[i]] = take(3);
      const t = table(small);
      while (lengths.length < a + b) {
        const s = symbol(t);
        if (s < 16) lengths.push(s);
        else {
          const value = s === 16 ? lengths[lengths.length - 1] : 0;
          for (let r = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); r > 0; r--) lengths.push(value);
        }
      }
      codes = table(lengths.slice(0, a));
      distances = table(lengths.slice(a, a + b));
    }
    for (;;) {
      const s = symbol(codes);
      if (s < 256) out[n++] = s;
      else if (s === 256) break;
      else {
        const length = LENGTH[s - 257] + take(LENGTH_BITS[s - 257]), d = symbol(distances), far = FAR[d] + take(FAR_BITS[d]);
        if (far > n) throw new Error("Damaged PNG data");
        for (let i = 0; i < length; i++, n++) out[n] = out[n - far];
      }
    }
    if (n > size) throw new Error("Damaged PNG data");
  }
  if (n < size) throw new Error("Truncated PNG file");
  return out;
}

const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

export function decodePng(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (b.length < 45 || b[0] !== 0x89 || b[1] !== 0x50 || b[2] !== 0x4e || b[3] !== 0x47) throw new Error("Not a PNG file");
  const long = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0, data = [];
  let head = null, palette = null, done = false;
  for (let o = 8; o + 12 <= b.length; ) {
    const length = long(o), type = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]), at = o + 8;
    if (at + length + 4 > b.length) break;
    if (type === "IHDR") head = { width: long(at), height: long(at + 4), depth: b[at + 8], colour: b[at + 9], interlaced: b[at + 12] };
    else if (type === "PLTE") palette = b.subarray(at, at + length);
    else if (type === "IDAT") data.push(b.subarray(at, at + length));
    else if (type === "IEND") done = true;
    o = at + length + 4;
  }
  // After Effects writes the file while we look at it.
  if (!done || !head) throw new Error("Truncated PNG file");
  const { width, height, depth, colour } = head;
  if (head.interlaced || (depth !== 8 && depth !== 16) || !CHANNELS[colour]) throw new Error(`Unsupported PNG: ${depth} bit, type ${colour}`);
  const packed = new Uint8Array(data.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const d of data) {
    packed.set(d, p);
    p += d.length;
  }
  const size = depth / 8, step = CHANNELS[colour] * size, row = width * step, raw = inflate(packed, (row + 1) * height), bytes = new Uint8Array(width * height * 4);
  let before = new Uint8Array(row);
  for (let y = 0; y < height; y++) {
    const from = y * (row + 1), filter = raw[from], line = raw.subarray(from + 1, from + 1 + row);
    for (let i = 0; i < row; i++) {
      const a = i >= step ? line[i - step] : 0, up = before[i], c = i >= step ? before[i - step] : 0;
      if (filter === 1) line[i] += a;
      else if (filter === 2) line[i] += up;
      else if (filter === 3) line[i] += (a + up) >> 1;
      else if (filter === 4) {
        const e = a + up - c, pa = Math.abs(e - a), pb = Math.abs(e - up), pc = Math.abs(e - c);
        line[i] += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
    }
    before = line;
    for (let x = 0; x < width; x++) {
      const i = x * step, o = (y * width + x) * 4;
      let r = line[i], g = r, v = r, alpha = 255;
      if (colour === 3) [r, g, v] = [palette[r * 3], palette[r * 3 + 1], palette[r * 3 + 2]];
      else if (colour === 2 || colour === 6) [g, v] = [line[i + size], line[i + 2 * size]];
      if (colour === 4) alpha = line[i + size];
      if (colour === 6) alpha = line[i + 3 * size];
      // Transparent parts count as the black behind them.
      bytes[o] = (v * alpha) / 255;
      bytes[o + 1] = (g * alpha) / 255;
      bytes[o + 2] = (r * alpha) / 255;
      bytes[o + 3] = alpha;
    }
  }
  return { width, height, bytes, at: (x, y) => (y * width + x) * 4 };
}
