/**
 * The picture of a sound that CLAP looks at: 64 mel bands over ten seconds, in
 * dB. It must match the picture the model was trained on exactly, so the
 * numbers here follow its published feature settings.
 */
const RATE = 48000, N = 1024, HOP = 480, BANDS = 64, LOW = 50, HIGH = 14000;
export const SAMPLES = 480000, FRAMES = 1001;

const LOG = 27 / Math.log(6.4);
const toMel = (f) => (f >= 1000 ? 15 + Math.log(f / 1000) * LOG : (3 * f) / 200), toHertz = (m) => (m >= 15 ? 1000 * Math.exp((m - 15) / LOG) : (200 * m) / 3);

/** Slaney-style triangles, each with the same area. Only their non-zero parts are kept. */
const filters = (() => {
  const from = toMel(LOW), to = toMel(HIGH), edge = Array.from({ length: BANDS + 2 }, (_, i) => toHertz(from + ((to - from) * i) / (BANDS + 1)));
  return Array.from({ length: BANDS }, (_, b) => {
    const [l, c, r] = edge.slice(b, b + 3), start = Math.ceil((l * N) / RATE), weights = [];
    for (let k = start; k <= N / 2 && (k * RATE) / N < r; k++) {
      const f = (k * RATE) / N;
      weights.push((Math.max(0, Math.min((f - l) / (c - l), (r - f) / (r - c))) * 2) / (r - l));
    }
    return { start, weights: Float64Array.from(weights) };
  });
})();
const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const reversed = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= ((i >> b) & 1) << (9 - b); return r; });
const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N)), sin = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N));

function fft(re, im) {
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1, step = N / size;
    for (let s = 0; s < N; s += size) for (let k = 0, t = 0; k < half; k++, t += step) {
      const a = s + k, b = a + half, x = re[b] * cos[t] - im[b] * sin[t], y = re[b] * sin[t] + im[b] * cos[t];
      re[b] = re[a] - x;
      im[b] = im[a] - y;
      re[a] += x;
      im[a] += y;
    }
  }
}

/** A short sound is repeated as often as it fits, a long one is cut: always ten seconds. */
export function tenSeconds(wave) {
  if (wave.length >= SAMPLES) return wave.subarray(0, SAMPLES);
  const out = new Float32Array(SAMPLES);
  for (let i = 0; wave.length && i + wave.length <= SAMPLES; i += wave.length) out.set(wave, i);
  return out;
}

/** @param {Float32Array} wave mono, 48 kHz. Returns FRAMES x 64 values, frame by frame. */
export function melPicture(wave) {
  const x = tenSeconds(wave), out = new Float32Array(FRAMES * BANDS), re = new Float64Array(N), im = new Float64Array(N), power = new Float64Array(N / 2 + 1);
  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < N; i++) {
      // The edges are mirrored, so the first and last frames are centred on them.
      let p = f * HOP - N / 2 + reversed[i];
      if (p < 0) p = -p;
      else if (p >= SAMPLES) p = 2 * SAMPLES - 2 - p;
      re[i] = x[p] * hann[reversed[i]];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k <= N / 2; k++) power[k] = re[k] * re[k] + im[k] * im[k];
    filters.forEach(({ start, weights }, b) => {
      let s = 0;
      for (let k = 0; k < weights.length; k++) s += weights[k] * power[start + k];
      out[f * BANDS + b] = 10 * Math.log10(Math.max(1e-10, s));
    });
  }
  return out;
}
