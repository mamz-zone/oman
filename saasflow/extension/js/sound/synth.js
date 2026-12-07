/* SaaSFlow sound synth - original motion-design sounds made from scratch (noise, oscillators, filters,
 * envelopes, a small room reverb). The same code renders the built-in library (build/sounds.mjs, in Node)
 * and the panel's Sound Designer, so a designed sound is exactly what gets saved.
 * render(type, params) -> { sr, data: Float32Array (mono, -1..1) }; wav(data, sr) -> Uint8Array (16-bit PCM). */
(function (root) {
  'use strict';
  var SR = 22050, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- building blocks
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function buf(sec) { return new Float32Array(Math.max(1, Math.round(sec * SR))); }
  // RBJ biquad; f(i) gives the cutoff at sample i (updated every 16 samples)
  function biquad(x, type, f, q) {
    var y = new Float32Array(x.length), b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) {
      if ((i & 15) === 0) {
        var fc = clamp(typeof f === 'function' ? f(i) : f, 20, SR * 0.45), w = TAU * fc / SR, cw = Math.cos(w), al = Math.sin(w) / (2 * (q || 0.707));
        var a0 = 1 + al;
        if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
        else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
        else { b0 = al; b1 = 0; b2 = -al; }
        a1 = -2 * cw; a2 = 1 - al;
        b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
      }
      var v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  function noise(n, r, color) {
    var x = new Float32Array(n), b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (var i = 0; i < n; i++) {
      var w = r() * 2 - 1;
      if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; x[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
      else if (color === 'brown') { last = (last + 0.02 * w) / 1.02; x[i] = last * 3.5; }
      else { x[i] = w; }
    }
    return x;
  }
  // oscillator with frequency f(i) (Hz); polyBLEP keeps saw and square clean
  function blep(t, dt) {
    if (t < dt) { t /= dt; return t + t - t * t - 1; }
    if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
    return 0;
  }
  function osc(n, type, f, ph0) {
    var x = new Float32Array(n), ph = ph0 || 0;
    for (var i = 0; i < n; i++) {
      var fr = typeof f === 'function' ? f(i) : f, dt = clamp(fr / SR, 0, 0.49), v;
      if (type === 'sine') { v = Math.sin(TAU * ph); }
      else if (type === 'tri') { v = 1 - 4 * Math.abs(ph - 0.5); }
      else if (type === 'saw') { v = 2 * ph - 1 - blep(ph, dt); }
      else { v = (ph < 0.5 ? 1 : -1) + blep(ph, dt) - blep((ph + 0.5) % 1, dt); }
      x[i] = v;
      ph += dt; if (ph >= 1) { ph -= 1; }
    }
    return x;
  }
  // amplitude envelope: attack a, hold h, decay d (seconds), curve k (higher = snappier)
  function env(n, a, h, d, k) {
    var x = new Float32Array(n), A = a * SR, Hh = h * SR, D = Math.max(1, d * SR);
    for (var i = 0; i < n; i++) {
      var v;
      if (i < A) { v = Math.pow(i / A, 1.6); }
      else if (i < A + Hh) { v = 1; }
      else { var u = (i - A - Hh) / D; v = u >= 1 ? 0 : Math.pow(1 - u, k || 2); }
      x[i] = v;
    }
    return x;
  }
  function mul(a, b) { for (var i = 0; i < a.length; i++) { a[i] *= typeof b === 'number' ? b : b[i]; } return a; }
  function mix(a, b, g, at) { var o = Math.round((at || 0) * SR); for (var i = 0; i < b.length && i + o < a.length; i++) { if (i + o >= 0) { a[i + o] += b[i] * (g === undefined ? 1 : g); } } return a; }
  function drive(x, k) { if (k <= 0) { return x; } var n = Math.tanh(1 + k); for (var i = 0; i < x.length; i++) { x[i] = Math.tanh(x[i] * (1 + k)) / n; } return x; }
  function crush(x, bits, hold) {
    var q = Math.pow(2, bits - 1), h = 0, v = 0;
    for (var i = 0; i < x.length; i++) { if (h-- <= 0) { v = Math.round(x[i] * q) / q; h = hold; } x[i] = v; }
    return x;
  }
  // a small room: four combs and two all-passes (Schroeder), wet amount w, size s (0..1)
  function reverb(x, w, s, tailSec) {
    if (w <= 0.001) { return x; }
    var n = x.length + Math.round((tailSec || 0) * SR), y = new Float32Array(n), dry = new Float32Array(n);
    dry.set(x);
    var combs = [1116, 1188, 1277, 1356].map(function (d) { return Math.round(d * (0.5 + s * 0.6) * SR / 44100); }), fb = 0.72 + s * 0.24;
    combs.forEach(function (d) {
      var line = new Float32Array(d), p = 0, lp = 0;
      for (var i = 0; i < n; i++) { var o = line[p]; lp = o * 0.7 + lp * 0.3; line[p] = dry[i] + lp * fb; p = (p + 1) % d; y[i] += o * 0.25; }
    });
    [556, 441].forEach(function (d0) {
      var d = Math.round(d0 * SR / 44100), line = new Float32Array(d), p = 0;
      for (var i = 0; i < n; i++) { var b = line[p], v = -y[i] + b; line[p] = y[i] + b * 0.5; p = (p + 1) % d; y[i] = v; }
    });
    for (var j = 0; j < n; j++) { y[j] = dry[j] * (1 - w * 0.5) + y[j] * w; }
    return y;
  }
  function echo(x, sec, fb, w, tailSec) {
    var d = Math.max(1, Math.round(sec * SR)), n = x.length + Math.round((tailSec || 0) * SR), y = new Float32Array(n);
    y.set(x);
    for (var i = d; i < n; i++) { y[i] += y[i - d] * fb * (i - d < x.length ? w : 1); }
    return y;
  }
  function finish(x, gainDb) {
    var pk = 0, i;
    for (i = 0; i < x.length; i++) { if (!isFinite(x[i])) { x[i] = 0; } pk = Math.max(pk, Math.abs(x[i])); }
    var g = pk > 0 ? Math.pow(10, (gainDb === undefined ? -1 : gainDb) / 20) / pk : 0;
    var fi = Math.min(64, x.length >> 2), fo = Math.min(Math.round(0.012 * SR), x.length >> 2);
    for (i = 0; i < x.length; i++) {
      var e = 1;
      if (i < fi) { e = i / fi; }
      if (i > x.length - fo) { e = Math.min(e, (x.length - i) / fo); }
      x[i] *= g * e;
    }
    // trim silence at the end
    var end = x.length;
    while (end > SR * 0.05 && Math.abs(x[end - 1]) < 0.0008) { end--; }
    return end < x.length ? x.slice(0, end) : x;
  }
  function sweep(n, a, b, curve) { return function (i) { var u = i / n; return a * Math.pow(b / a, curve ? Math.pow(u, curve) : u); }; }

  // ---------------------------------------------------------------- recipes
  // p: len (s), pitch (-12..12 semitones), bright (0..1), punch (0..1), tail (0..1), seed (int)
  function st(p) { return Math.pow(2, (p.pitch || 0) / 12); }
  var R = {};
  R.whoosh = function (p, r) {
    var len = p.len, n = Math.round(len * SR), k = st(p), peak = 0.55 + (r() - 0.5) * 0.1;
    var x = noise(n, r, 'pink');
    var f = function (i) { var u = i / n, b = u < peak ? u / peak : 1 - (u - peak) / (1 - peak); return (300 + 2600 * Math.pow(b, 1.4) * (0.5 + p.bright)) * k; };
    x = biquad(x, 'bp', f, 0.9 + p.bright * 1.6);
    var e = new Float32Array(n);
    for (var i = 0; i < n; i++) { var u = i / n; e[i] = u < peak ? Math.pow(u / peak, 2.2) : Math.pow(1 - (u - peak) / (1 - peak), 1.6); }
    return reverb(mul(x, e), p.tail * 0.6, 0.5, p.tail * 0.8);
  };
  R.swoosh = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = noise(n, r, 'white');
    x = biquad(x, 'bp', sweep(n, 4500 * k, 700 * k), 1.2 + p.bright);
    x = biquad(x, 'hp', 300, 0.7);
    return reverb(mul(x, env(n, p.len * 0.25, 0, p.len * 0.75, 2.4)), p.tail * 0.5, 0.4, p.tail * 0.6);
  };
  R.riser = function (p, r) {
    var len = p.len, n = Math.round(len * SR), k = st(p);
    var x = noise(n, r, 'white');
    x = biquad(x, 'bp', sweep(n, 400 * k, 6000 * k, 1.6), 1.5);
    var tone = osc(n, 'saw', sweep(n, 110 * k, 440 * k * (1 + p.bright), 1.4));
    mix(tone, osc(n, 'saw', sweep(n, 110.7 * k, 443 * k * (1 + p.bright), 1.4)), 0.8);
    tone = biquad(tone, 'lp', sweep(n, 400, 5000 * (0.4 + p.bright)), 1.2);
    mix(x, tone, 0.45);
    var e = new Float32Array(n);
    for (var i = 0; i < n; i++) { e[i] = Math.pow(i / n, 2.4); }
    return reverb(mul(x, e), p.tail * 0.55, 0.6, p.tail * 1.2);
  };
  R.downer = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = noise(n, r, 'pink');
    x = biquad(x, 'bp', sweep(n, 5000 * k, 250 * k, 0.6), 1.4);
    mix(x, biquad(osc(n, 'saw', sweep(n, 520 * k, 55 * k, 0.7)), 'lp', 1800 * (0.4 + p.bright), 1), 0.5);
    return reverb(mul(x, env(n, 0.02, 0, p.len, 1.2)), p.tail * 0.5, 0.6, p.tail);
  };
  R.impact = function (p, r) {
    var len = p.len, n = Math.round(len * SR), k = st(p);
    var kick = osc(n, 'sine', function (i) { return (40 + 110 * Math.exp(-i / (0.045 * SR))) * k; });
    mul(kick, env(n, 0.002, 0.04, len * 0.9, 2.2));
    var crack = biquad(noise(n, r, 'white'), 'lp', 2500 * (0.4 + p.bright), 0.8);
    mul(crack, env(n, 0.001, 0, 0.18, 3));
    mix(kick, crack, 0.55 + p.bright * 0.4);
    drive(kick, p.punch * 3);
    return reverb(kick, p.tail * 0.5, 0.75, p.tail * 1.5);
  };
  R.hit = function (p, r) {
    var len = p.len, n = Math.round(len * SR), k = st(p), x = R.impact({ len: len, pitch: p.pitch - 5, bright: p.bright, punch: p.punch, tail: 0, seed: p.seed }, r);
    // a metallic ring on top
    var ring = new Float32Array(n);
    [1, 2.76, 5.4, 8.93].forEach(function (m, j) { mix(ring, mul(osc(n, 'sine', 180 * k * m * (1 + (r() - 0.5) * 0.02)), env(n, 0.001, 0, len * (0.9 - j * 0.18), 2)), 0.3 / (j + 1)); });
    mix(x, ring, 0.6 * (0.4 + p.bright));
    return reverb(x, 0.35 + p.tail * 0.5, 0.85, 0.6 + p.tail * 1.6);
  };
  R.click = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = osc(n, 'sine', 2400 * k * (0.6 + p.bright));
    mix(x, biquad(noise(n, r, 'white'), 'hp', 3000, 0.7), 0.4 + p.bright * 0.4);
    return reverb(mul(x, env(n, 0.0005, 0.002, p.len * 0.8, 4)), p.tail * 0.3, 0.2, p.tail * 0.25);
  };
  R.tap = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = biquad(noise(n, r, 'white'), 'bp', 1400 * k * (0.6 + p.bright), 2.4);
    mix(x, osc(n, 'sine', function (i) { return (520 + 300 * Math.exp(-i / (0.006 * SR))) * k; }), 0.5);
    return reverb(mul(x, env(n, 0.0008, 0, p.len, 5)), p.tail * 0.3, 0.2, p.tail * 0.25);
  };
  R.pop = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p);
    var x = osc(n, 'sine', function (i) { var u = i / n; return (280 + 900 * (1 - Math.exp(-u * 9)) * (0.5 + p.bright)) * k; });
    return reverb(mul(x, env(n, 0.002, 0.01, p.len * 0.9, 3)), p.tail * 0.4, 0.3, p.tail * 0.4);
  };
  R.glitch = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n), i = 0;
    while (i < n) {
      var seg = Math.round((0.012 + r() * 0.05) * SR), kind = r(), fq = (120 + r() * 1800) * k, s;
      if (kind < 0.4) { s = osc(seg, 'square', fq); }
      else if (kind < 0.7) { s = biquad(noise(seg, r, 'white'), 'bp', fq * 2, 3); }
      else if (kind < 0.85) { s = new Float32Array(seg); }
      else { s = osc(seg, 'saw', function (j) { return fq * (1 + j / seg * 3); }); }
      mul(s, 0.35 + r() * 0.65);
      x.set(s.subarray(0, Math.min(seg, n - i)), i);
      i += seg;
    }
    crush(x, 4 + Math.round(p.bright * 6), Math.round(2 + (1 - p.bright) * 6));
    return reverb(mul(x, env(n, 0.003, p.len * 0.7, p.len * 0.3, 1)), p.tail * 0.3, 0.3, p.tail * 0.4);
  };
  function bell(n, f, len, r, bright) {
    var x = new Float32Array(n);
    [[1, 1], [2.01, 0.5], [3.0, 0.32 * (0.4 + bright)], [4.17, 0.2 * bright], [5.43, 0.12 * bright]].forEach(function (h) {
      mix(x, mul(osc(n, 'sine', f * h[0], r()), env(n, 0.002, 0, len / (1 + h[0] * 0.35), 2.2)), h[1]);
    });
    return x;
  }
  R.chime = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n), notes = [880, 1108.7, 1318.5];
    notes.forEach(function (f, j) { mix(x, bell(n, f * k, p.len * 0.9, r, p.bright), 0.6, j * 0.09); });
    return reverb(x, 0.25 + p.tail * 0.5, 0.6, p.tail * 1.2);
  };
  R.ding = function (p, r) {
    var n = Math.round(p.len * SR), x = bell(n, 1318.5 * st(p), p.len, r, p.bright);
    return reverb(x, 0.2 + p.tail * 0.5, 0.6, p.tail * 1.2);
  };
  R.success = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n), notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (f, j) { mix(x, mul(osc(n, 'tri', f * k), env(n, 0.004, 0.03, 0.35, 2.4)), 0.5, j * 0.075); });
    x = biquad(x, 'lp', 2500 + p.bright * 6000, 0.7);
    return reverb(x, 0.2 + p.tail * 0.4, 0.5, p.tail);
  };
  R.error = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n), d = p.len * 0.42;
    [311.1, 233.1].forEach(function (f, j) { mix(x, mul(osc(Math.round(d * SR), 'square', f * k), env(Math.round(d * SR), 0.004, d * 0.5, d * 0.45, 1.5)), 0.4, j * d * 1.05); });
    x = biquad(x, 'lp', 1200 + p.bright * 3000, 0.7);
    return reverb(x, p.tail * 0.4, 0.4, p.tail * 0.6);
  };
  R.notify = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n);
    [987.8, 1318.5].forEach(function (f, j) { mix(x, mul(osc(n, 'sine', f * k), env(n, 0.003, 0.02, p.len * 0.55, 2.6)), 0.55, j * 0.11); });
    return reverb(x, 0.15 + p.tail * 0.5, 0.5, p.tail);
  };
  R.typing = function (p, r) {
    var n = Math.round(p.len * SR), x = new Float32Array(n), t = 0.01;
    while (t < p.len - 0.05) {
      var s = R.tap({ len: 0.05, pitch: p.pitch + (r() - 0.5) * 3, bright: p.bright, tail: 0 }, r);
      mix(x, s, 0.5 + r() * 0.5, t);
      t += 0.06 + r() * 0.12 * (1.2 - p.punch);
    }
    return reverb(x, p.tail * 0.25, 0.2, p.tail * 0.3);
  };
  R.swipe = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = biquad(noise(n, r, 'white'), 'bp', sweep(n, 1200 * k, 5200 * k * (0.5 + p.bright)), 2.2);
    return reverb(mul(x, env(n, p.len * 0.15, 0, p.len * 0.85, 2.6)), p.tail * 0.3, 0.3, p.tail * 0.4);
  };
  R.sparkle = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n), m = 10 + Math.round(p.bright * 18);
    for (var j = 0; j < m; j++) {
      var at = r() * p.len * 0.8, f = (1800 + r() * 3600) * k, d = 0.08 + r() * 0.2, s = Math.round(d * SR);
      mix(x, mul(osc(s, 'sine', f), env(s, 0.002, 0, d, 3)), 0.25 + r() * 0.3, at);
    }
    return reverb(x, 0.35 + p.tail * 0.5, 0.7, 0.4 + p.tail * 1.2);
  };
  R.laser = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), mod = osc(n, 'sine', 55 * k);
    var x = osc(n, 'square', function (i) { return (2400 * Math.exp(-i / (p.len * SR * 0.25)) + 180) * k * (1 + mod[i] * 0.06); });
    x = biquad(x, 'lp', 1500 + p.bright * 5000, 1);
    return echo(mul(x, env(n, 0.002, 0, p.len, 1.4)), 0.09, 0.3 * p.tail, 1, p.tail * 0.4);
  };
  R.thump = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = new Float32Array(n);
    [0, 0.26].forEach(function (at, j) {
      var s = Math.round(0.22 * SR), b = osc(s, 'sine', function (i) { return (48 + 60 * Math.exp(-i / (0.03 * SR))) * k; });
      mix(x, mul(b, env(s, 0.003, 0.02, 0.2, 2.4)), j ? 0.75 : 1, at);
    });
    return drive(reverb(x, p.tail * 0.3, 0.4, p.tail * 0.4), p.punch * 2);
  };
  R.shutter = function (p, r) {
    var n = Math.round(p.len * SR), x = new Float32Array(n);
    [0, 0.07].forEach(function (at, j) {
      var s = Math.round(0.05 * SR), b = biquad(noise(s, r, 'white'), 'bp', (j ? 2600 : 3400) * st(p), 1.6);
      mix(x, mul(b, env(s, 0.0005, 0.004, 0.04, 3)), 0.8, at);
    });
    return reverb(x, p.tail * 0.3, 0.2, p.tail * 0.2);
  };
  R.sub = function (p, r) {
    var n = Math.round(p.len * SR), k = st(p), x = osc(n, 'sine', sweep(n, 95 * k, 32 * k, 0.6));
    mix(x, osc(n, 'sine', sweep(n, 190 * k, 64 * k, 0.6)), 0.25 * p.bright);
    return drive(mul(x, env(n, 0.01, p.len * 0.1, p.len * 0.85, 1.6)), p.punch * 2.5);
  };
  R.tick = function (p, r) {
    var n = Math.round(p.len * SR), x = biquad(noise(n, r, 'white'), 'bp', 2200 * st(p) * (0.6 + p.bright), 6);
    return reverb(mul(x, env(n, 0.0004, 0, p.len, 6)), p.tail * 0.3, 0.2, p.tail * 0.2);
  };
  R.scribble = function (p, r) {
    var n = Math.round(p.len * SR), x = biquad(noise(n, r, 'pink'), 'bp', 3200 * st(p), 1.1), lfo = osc(n, 'sine', 7 + p.bright * 9);
    for (var i = 0; i < n; i++) { x[i] *= 0.3 + 0.7 * Math.abs(lfo[i]); }
    return mul(x, env(n, 0.03, p.len * 0.6, p.len * 0.35, 1.5));
  };
  R.bubble = function (p, r) {
    var n = Math.round(p.len * SR), x = new Float32Array(n), m = 4 + Math.round(p.punch * 6);
    for (var j = 0; j < m; j++) { mix(x, R.pop({ len: 0.09, pitch: p.pitch + (r() - 0.5) * 10, bright: p.bright, tail: 0 }, r), 0.6, r() * (p.len - 0.1)); }
    return reverb(x, p.tail * 0.4, 0.3, p.tail * 0.3);
  };

  var TYPES = Object.keys(R);
  var DEF = { len: 1, pitch: 0, bright: 0.5, punch: 0.4, tail: 0.3, seed: 1 };
  // natural lengths per type (the designer starts there)
  var LEN = { whoosh: 1.1, swoosh: 0.6, riser: 3, downer: 2, impact: 1.6, hit: 2.4, click: 0.06, tap: 0.08, pop: 0.16, glitch: 0.7, chime: 1.4, ding: 1.2,
    success: 0.9, error: 0.6, notify: 0.8, typing: 1.6, swipe: 0.35, sparkle: 1.6, laser: 0.5, thump: 0.6, shutter: 0.2, sub: 2.2, tick: 0.05, scribble: 1, bubble: 1 };
  function render(type, params) {
    var p = {}, k;
    for (k in DEF) { if (DEF.hasOwnProperty(k)) { p[k] = DEF[k]; } }
    p.len = LEN[type] || 1;
    for (k in (params || {})) { if (params.hasOwnProperty(k) && params[k] !== undefined && params[k] !== null) { p[k] = Number(params[k]); } }
    p.len = clamp(p.len, 0.03, 12); p.bright = clamp(p.bright, 0, 1); p.punch = clamp(p.punch, 0, 1); p.tail = clamp(p.tail, 0, 1); p.pitch = clamp(p.pitch, -24, 24);
    var fnR = R[type] || R.whoosh;
    return { sr: SR, data: finish(fnR(p, rng(Math.round(p.seed) * 7919 + type.length * 104729))) };
  }
  // 16-bit mono PCM WAV
  function wav(data, sr) {
    var n = data.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), i;
    function s(o, t) { for (var j = 0; j < t.length; j++) { v.setUint8(o + j, t.charCodeAt(j)); } }
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) { v.setInt16(44 + i * 2, Math.round(clamp(data[i], -1, 1) * 32767), true); }
    return new Uint8Array(b);
  }
  // peaks for drawing: m columns of [min, max]
  function peaks(data, m) {
    var out = [], per = data.length / m;
    for (var c = 0; c < m; c++) {
      var a = Math.floor(c * per), b = Math.max(a + 1, Math.floor((c + 1) * per)), lo = 0, hi = 0;
      for (var i = a; i < b && i < data.length; i++) { if (data[i] < lo) { lo = data[i]; } if (data[i] > hi) { hi = data[i]; } }
      out.push([lo, hi]);
    }
    return out;
  }
  var api = { SR: SR, TYPES: TYPES, LEN: LEN, render: render, wav: wav, peaks: peaks };
  root.SFSynth = api;
  if (typeof module === 'object' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
