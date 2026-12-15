/* SaaSFlow preview - Text (2.0). Each preview runs the same math as its rig: per-unit timing with order and
 * stagger, the wave, the drift, the soft front, the decoded / rotated / stretched / vowelled strings, the
 * timer text, and the shapes that follow the text box (highlight, underline, box). */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, W = V.W, H = V.H;
  var E = V.E, Ei = V.Ei, clamp = V.clamp, num = V.num, rnd = V.rnd, mix = V.mix;
  var TAU = Math.PI * 2;
  var P = SF.previews;
  var AR_SAMPLE = 'ابدأ رحلتك معنا اليوم';
  var AR_VOWELED = 'مَرْحَبًا بِكُمْ فِي عَالَمِ الحَرَكَة';

  // ------------------------------------------------------------------ shared
  function TB(g, env, split) { return K.TB(g, env, split === 'words' || split === 'lines' ? split : 'letters'); }
  function orderOf(p, i, M) {
    var I = i, Mx = M;
    if (p.order === 'backward') { I = M - i; }
    else if (p.order === 'center') { I = Math.abs(i - M / 2); Mx = M / 2; }
    else if (p.order === 'edges') { I = M / 2 - Math.abs(i - M / 2); Mx = M / 2; }
    else if (p.order === 'random') { I = rnd(i * 7.31 + 3.7) * M; }
    return { I: I, M: Mx };
  }
  function unitTimes(p, N, o) {
    o = o || {};
    var G = Math.max(num(p.stagger, o.stagger === undefined ? 0.04 : o.stagger), 0), D = Math.max(num(p.duration, o.dur || 0.6), 0.001);
    var M = orderOf(p, 0, Math.max(N - 1, 0)).M, span = M * G + D, T = K.timeline(p.mode || 'in', span);
    T.G = G; T.D = D; T.span = span; T.t1 = T.out - span;
    return T;
  }
  // amount 1 = away, 0 = home; away = -1 while leaving (rigs that exit on the other side)
  function unitAmt(p, T, i, N, t) {
    var I = orderOf(p, i, Math.max(N - 1, 0)).I;
    var aIn = 1 - E(clamp((t - T.t0 - I * T.G) / T.D, 0, 1), p.easing), aOut = Ei(clamp((t - T.t1 - I * T.G) / T.D, 0, 1), p.easing);
    if (p.mode === 'out') { return { a: aOut, away: -1 }; }
    if (p.mode === 'inout' && t >= T.t1) { return { a: aOut, away: -1 }; }
    return { a: p.mode === 'inout' || p.mode === 'in' || !p.mode ? aIn : aIn, away: 1 };
  }
  function hexRgb(h) {
    h = String(h || '#ffffff').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function tint(hex, a) {
    var c = hexRgb(hex), w = hexRgb(V.ink());
    a = clamp(a, 0, 1);
    return 'rgb(' + Math.round(mix(w[0], c[0], a)) + ',' + Math.round(mix(w[1], c[1], a)) + ',' + Math.round(mix(w[2], c[2], a)) + ')';
  }
  // one unit with skew and a 3D flip squeeze: {dx, dy, s, sx, sy, rot, skew, a, blur, color}
  function drawU(g, u, b, tf) {
    var a = tf.a === undefined ? 1 : tf.a;
    if (a <= 0.004) { return; }
    var s = tf.s === undefined ? 1 : tf.s, sx = (tf.sx === undefined ? 1 : tf.sx) * s, sy = (tf.sy === undefined ? 1 : tf.sy) * s;
    if (Math.abs(sx) < 0.003 || Math.abs(sy) < 0.003) { return; }
    g.save();
    g.globalAlpha *= clamp(a, 0, 1);
    if (tf.blur > 0.25) { g.filter = 'blur(' + tf.blur.toFixed(2) + 'px)'; }
    g.translate(u.cx + (tf.dx || 0), u.cy + (tf.dy || 0));
    if (tf.rot) { g.rotate(tf.rot * Math.PI / 180); }
    if (tf.skew) { g.transform(1, 0, -Math.tan(clamp(tf.skew, -80, 80) * Math.PI / 180), 1, 0, 0); }
    g.scale(sx, sy);
    g.font = b.font; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = b.rtl ? 'rtl' : 'ltr';
    g.fillStyle = tf.color || V.ink();
    g.fillText(u.s, -u.w / 2, u.base - u.cy);
    g.restore();
  }
  // a whole string centred at (cx, cy), fitted to maxW
  function drawStr(g, s, o) {
    o = o || {};
    var R = V.ro(), size = V.fs(o.size || 60), maxW = R.maxW || o.maxW || 560, lines = String(s).split(/\r\n|\r|\n/), w = 0, k;
    g.save();
    g.font = V.font(size, o.weight || 700, s);
    for (k = 0; k < lines.length; k++) { w = Math.max(w, g.measureText(lines[k]).width); }
    if (w > maxW) { size = size * maxW / w; }
    // lines one under the other, all inside the frame
    if (R.maxH && lines.length > 1 && lines.length * size * 1.25 > R.maxH) { size = R.maxH / (lines.length * 1.25); }
    g.font = V.font(size, o.weight || 700, s);
    g.fillStyle = o.color || V.ink();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (o.blur > 0.25) { g.filter = 'blur(' + o.blur.toFixed(2) + 'px)'; }
    if (o.a !== undefined) { g.globalAlpha *= clamp(o.a, 0, 1); }
    var x = (o.x === undefined ? W / 2 : o.x) + R.dx, y = (o.y === undefined ? H / 2 : o.y) + R.dy;
    for (k = 0; k < lines.length; k++) {
      g.direction = V.isRTL(lines[k]) ? 'rtl' : 'ltr';
      g.fillText(lines[k], x, y + (k - (lines.length - 1) / 2) * size * 1.25 + size * 0.36);
    }
    g.restore();
    return size;
  }
  function hasArabic(s) { return /[؀-ۿ]/.test(s || ''); }
  // a plain glass plate behind a big readout
  function plate(g, x, y, w, h) {
    if (V.ro().clean) { return; }
    g.save();
    V.rr(g, x, y, w, h, 18);
    g.fillStyle = 'rgba(20,15,31,.72)'; g.fill();
    g.strokeStyle = 'rgba(196,181,253,.22)'; g.lineWidth = 1; g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------ Text Animator Pro
  P.textPro = {
    dur: function (p, env) { return unitTimes(p, TB(env.g, env, p.split).units.length, { dur: 0.6 }).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split), N = b.units.length, T = unitTimes(p, N, { dur: 0.6 }), kt = K.ktOf(b, env);
      var d3 = !!p.threeD;
      b.units.forEach(function (u, i) {
        var a = unitAmt(p, T, i, N, env.t).a;
        var cm = p.colorMode, ca = cm === 'from' ? a : (cm === 'to' ? 1 - a : (cm === 'flash' ? 4 * a * (1 - a) : 0));
        var tr = num(p.tracking, 0) * b.size / 1000 * (u.vis - (N - 1) / 2) * a;
        var z = d3 ? num(p.offsetZ, 0) * a : 0, zs = 1 / Math.max(0.2, 1 + z / 1600);
        drawU(g, u, b, {
          dx: (num(p.offsetX, 0) * kt * a + tr) * zs, dy: num(p.offsetY, 60) * kt * a * zs,
          s: (1 + (num(p.scale, 100) / 100 - 1) * a) * zs, rot: num(p.rotation, 0) * a, skew: num(p.skew, 0) * a,
          sx: d3 ? Math.cos(num(p.rotateY, 0) * a * Math.PI / 180) : 1, sy: d3 ? Math.cos(num(p.rotateX, 0) * a * Math.PI / 180) : 1,
          a: 1 - (1 - clamp(num(p.opacity, 0), 0, 100) / 100) * a, blur: Math.max(num(p.blur, 0), 0) * kt * 0.5 * a,
          color: ca > 0.01 ? tint(p.color || '#c084fc', ca) : null
        });
      });
    }
  };

  // ------------------------------------------------------------------ Text Wave
  function waveVal(p, i, N, t, phase, positive) {
    var I = p.direction === 'backward' ? N - 1 - i : i;
    var tt = t - K.cutT(0.2), rp = Math.max(num(p.ramp, 0.4), 0), env = tt < 0 ? 0 : (rp > 0 ? clamp(tt / rp, 0, 1) : 1);
    env = env * env * (3 - 2 * env);
    var w = Math.sin(TAU * num(p.frequency, 1) * tt - I * num(p.spread, 30) * Math.PI / 180 + phase);
    if (p.shape === 'bounce') { w = Math.abs(w); } else if (p.shape === 'snappy') { w = (w < 0 ? -1 : 1) * Math.pow(Math.abs(w), 0.3); }
    if (positive && p.shape !== 'bounce') { w = (w + 1) / 2; }
    return w * env;
  }
  P.textWave = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split), N = b.units.length, kt = K.ktOf(b, env), t = env.t;
      b.units.forEach(function (u, i) {
        var y = waveVal(p, i, N, t, 0, false), x = waveVal(p, i, N, t, Math.PI / 2, false), r = waveVal(p, i, N, t, Math.PI / 4, false);
        var sc = waveVal(p, i, N, t, 0, true), fd = waveVal(p, i, N, t, Math.PI, true);
        drawU(g, u, b, { dx: num(p.waveX, 0) * kt * x, dy: -num(p.waveY, 18) * kt * y, rot: num(p.rotation, 0) * r,
          s: 1 + num(p.scale, 0) / 100 * sc, a: 1 - clamp(num(p.fade, 0), 0, 100) / 100 * fd });
      });
    }
  };

  // ------------------------------------------------------------------ Cinematic Title
  P.cinematicTitle = {
    dur: function (p, env) { var N = TB(env.g, env, p.split).units.length, T = unitTimes(p, N, { dur: 1, stagger: 0.05 }); return V.ro().cut ? T.dur : Math.max(T.dur, 4.2); },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split), N = b.units.length, T = unitTimes(p, N, { dur: 1, stagger: 0.05 }), kt = K.ktOf(b, env);
      var dur = V.ro().cut ? T.dur : Math.max(T.dur, 4.2), u01 = clamp((env.t - T.t0) / Math.max(dur - T.t0, 0.001), 0, 1);
      var trk = num(p.trackFrom, 0) + (num(p.trackTo, 40) - num(p.trackFrom, 0)) * u01;
      var zoom = (num(p.zoomFrom, 100) + (num(p.zoomTo, 106) - num(p.zoomFrom, 100)) * u01) / 100;
      g.save();
      g.translate(b.cx, b.cy); g.scale(zoom, zoom); g.translate(-b.cx, -b.cy);
      b.units.forEach(function (u, i) {
        var a = unitAmt(p, T, i, N, env.t).a;
        drawU(g, u, b, { dx: trk * b.size / 1000 * (u.vis - (N - 1) / 2), s: 1 + (num(p.letterScale, 120) / 100 - 1) * a, a: 1 - a,
          blur: Math.max(num(p.blur, 30), 0) * kt * 0.5 * a });
      });
      g.restore();
    }
  };

  // ------------------------------------------------------------------ Mask Slide Reveal
  P.textMaskSlide = {
    dur: function (p, env) { return unitTimes(p, TB(env.g, env, p.split).units.length, { stagger: 0.05 }).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split), N = b.units.length, T = unitTimes(p, N, { stagger: 0.05 }), kt = K.ktOf(b, env);
      var R = b.rect, pad = num(p.padding, 12) * kt, dist = b.size * 1.3 * num(p.distance, 110) / 100;
      var dir = p.direction || 'up', vx = 0, vy = dist;
      if (dir === 'down') { vy = -dist; } else if (dir === 'left') { vx = dist * 2; vy = 0; } else if (dir === 'right') { vx = -dist * 2; vy = 0; }
      g.save();
      g.beginPath();
      if (dir === 'up' || dir === 'down') { g.rect(0, R.y - pad, W, R.h + 2 * pad); } else { g.rect(R.x - pad, 0, R.w + 2 * pad, H); }
      g.clip();
      b.units.forEach(function (u, i) {
        var q = unitAmt(p, T, i, N, env.t), m = q.a * q.away;
        drawU(g, u, b, { dx: vx * m, dy: vy * m, rot: num(p.rotation, 0) * m, a: p.fade ? 1 - q.a : 1, blur: Math.max(num(p.blur, 0), 0) * kt * 0.5 * q.a });
      });
      g.restore();
      // the edge the units come from (not on a clear frame)
      if (env.clean) { return; }
      g.save();
      g.strokeStyle = 'rgba(196,181,253,.22)'; g.setLineDash([4, 4]); g.lineWidth = 1;
      if (dir === 'up' || dir === 'down') { g.beginPath(); g.moveTo(R.x - 30, dir === 'up' ? R.y + R.h + pad : R.y - pad); g.lineTo(R.x + R.w + 30, dir === 'up' ? R.y + R.h + pad : R.y - pad); g.stroke(); }
      g.restore();
    }
  };

  // ------------------------------------------------------------------ Soft Wipe Reveal
  function softTimes(p) {
    var D = Math.max(num(p.duration, 1.2), 0.05), m = p.mode || 'in';
    var T = K.timeline(m, D, { hold: m === 'out' ? 0.55 : (m === 'inout' ? 1.3 : 1.4) });
    T.D = D; T.t1 = T.out - D;
    return T;
  }
  function softAmts(p, N, t, T0, D, t1) {
    var F = Math.max(num(p.feather, 6), 0.01), M = Math.max(N - 1, 0), out = [];
    function front(u) { return -1 + (M + 1 + F) * u; }
    var fi = front(E(clamp((t - T0) / D, 0, 1), p.easing)), fo = front(Ei(clamp((t - t1) / D, 0, 1), p.easing));
    for (var i = 0; i < N; i++) {
      var I = orderOf(p, i, M).I;
      var aIn = 1 - clamp((fi - I) / F, 0, 1), aOut = clamp((fo - I) / F, 0, 1);
      out.push(p.mode === 'out' ? aOut : (p.mode === 'inout' ? (t < t1 ? aIn : aOut) : aIn));
    }
    return out;
  }
  P.textSoftWipe = {
    dur: function (p) { return softTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split), N = b.units.length, kt = K.ktOf(b, env), T = softTimes(p);
      var A = softAmts(p, N, env.t, T.t0, T.D, T.t1);
      b.units.forEach(function (u, i) {
        var a = A[i], edge = p.edgeGlow ? clamp(4 * a * (1 - a), 0, 1) : 0;
        drawU(g, u, b, { dy: num(p.rise, 0) * kt * a, a: 1 - a, blur: Math.max(num(p.blur, 12), 0) * kt * 0.5 * a, color: edge > 0.02 ? tint(p.edgeColor || '#f0abfc', edge) : null });
      });
    }
  };

  // ------------------------------------------------------------------ Scramble Text (same rules as the host block)
  var SETS = { letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', symbols: '!<>-_\\/[]{}=+*^?#$%&@', binary: '01', hex: '0123456789ABCDEF', digits: '0123456789' };
  function arSet() { var s = 'ا'; for (var a = 1576; a <= 1610; a++) { if (a < 1595 || a > 1600) { s += String.fromCharCode(a); } } return s; }
  function isSp(ch) { return ch === ' ' || ch === '\r' || ch === '\n' || ch === '\t' || ch === '\u0003' || ch === ' '; }
  function scrambled(p, src, t, T0, T1) {
    var D = Math.max(num(p.duration, 1.5), 0.01), Wn = clamp(num(p.window, 0.4), 0.01, D), rate = Math.max(num(p.rate, 20), 1), sd = num(p.seed, 1);
    var cs = p.charset || 'auto';
    if (cs === 'auto') { cs = hasArabic(src) ? 'arabic' : 'letters'; }
    var set = cs === 'arabic' ? arSet() : (SETS[cs] || SETS.letters);
    var idx = [], n = 0, k;
    for (k = 0; k < src.length; k++) { if (isSp(src.charAt(k))) { idx.push(-1); } else { idx.push(n); n++; } }
    var M = Math.max(n - 1, 1), fr = Math.floor(t * rate), out = '';
    var outPh = p.mode === 'out' || (p.mode === 'inout' && t >= T1);
    for (k = 0; k < src.length; k++) {
      var ch = src.charAt(k), j = idx[k];
      if (j < 0) { out += ch; continue; }
      var o = j / M;
      if (p.order === 'backward') { o = 1 - o; } else if (p.order === 'center') { o = Math.abs(o - 0.5) * 2; } else if (p.order === 'edges') { o = 1 - Math.abs(o - 0.5) * 2; }
      else if (p.order === 'random') { o = rnd(j * 3.17 + sd); }
      var st;
      if (!outPh) { var res = T0 + o * (D - Wn) + Wn; st = t >= res ? 2 : ((p.style !== 'wave' || t >= res - Wn) ? 1 : 0); }
      else { var brk = T1 + o * (D - Wn); st = t < brk ? 2 : ((p.style !== 'wave' || t < brk + Wn) ? 1 : 0); }
      if (st === 2) { out += ch; }
      else if (st === 1) {
        var pk = set.charAt(Math.floor(rnd(k * 1.731 + fr * 0.917 + sd * 13.1) * set.length) % set.length);
        if (cs === 'letters' && ch !== ch.toUpperCase()) { pk = pk.toLowerCase(); }
        out += pk;
      }
    }
    return out;
  }
  function scrTimes(p) {
    var D = Math.max(num(p.duration, 1.5), 0.1), m = p.mode || 'in';
    var T = K.timeline(m, D, { hold: m === 'inout' ? 1.2 : (m === 'out' ? 0.45 : 1.5), tail: m === 'inout' ? 0.5 : 1.05 });
    T.D = D;
    return T;
  }
  P.scrambleText = {
    dur: function (p) { return scrTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, 'lines'), T = scrTimes(p), T0 = T.t0, T1 = T.out - T.D;
      var lines = b.text.split('\n');
      lines.forEach(function (ln, li) {
        var s = scrambled(p, ln, env.t, T0, T1);
        var bl = b.lines[li];
        g.save();
        g.font = b.font; g.fillStyle = V.ink(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = V.isRTL(ln) ? 'rtl' : 'ltr';
        g.fillText(s, bl ? bl.x + bl.w / 2 : W / 2, (bl ? bl.cy : H / 2) + b.size * 0.36);
        g.restore();
      });
    }
  };

  // ------------------------------------------------------------------ Word Rotator
  function splitWords(s) {
    s = String(s || '');
    var parts = s.indexOf('|') >= 0 ? s.split('|') : s.split(/[,\r\n،]/);
    return parts.map(function (w) { return w.trim(); }).filter(function (w) { return w !== ''; });
  }
  function rotState(p, words, t) {
    var hd = Math.max(num(p.hold, 1.2), 0), tr = Math.max(num(p.transition, 0.6), 0.001), cy = hd + tr, el = Math.max(t - K.cutT(0.35), 0);
    var k = Math.floor(el / cy), u = el - k * cy, tp = u > hd ? clamp((u - hd) / tr, 0, 1) : 0, n = words.length;
    if (p.loop === false && k >= n - 1) { k = n - 1; tp = 0; }
    return { a: k % n, b: (k + 1) % n, tp: tp, tr: tr };
  }
  P.wordRotator = {
    dur: function (p, env) {
      var w = splitWords(p.words);
      if (w.length < 2) { w = env && env.text ? splitWords(env.text) : []; }
      return K.cutT(0.35) + Math.max(w.length, 2) * (Math.max(num(p.hold, 1.2), 0) + Math.max(num(p.transition, 0.6), 0.05)) + K.cutT(0.05);
    },
    hint: function (p) { return splitWords(p.words).length < 2 ? ['Type two or more words separated by |', 'اكتب كلمتين أو أكثر وافصل بينها بـ |'] : null; },
    draw: function (g, env) {
      var p = env.p, words = splitWords(p.words);
      if (words.length < 2) { words = splitWords(env.text); }
      if (words.length < 2) { words = env.lang === 'ar' ? ['نصمم', 'نحرّك', 'نبدع'] : ['Design', 'Motion', 'Story']; }
      var S = rotState(p, words, env.t), sty = p.style || 'slide', wa = words[S.a], wb = words[S.b];
      var cur = S.tp < 0.5 ? wa : wb, shown = cur, m = 0;
      if (sty === 'type' && S.tp > 0) { shown = S.tp < 0.5 ? wa.substr(0, Math.round(wa.length * (1 - S.tp * 2))) : wb.substr(0, Math.round(wb.length * (S.tp - 0.5) * 2)); }
      else if (sty === 'scramble' && S.tp > 0) {
        var nn = Math.round(wa.length + (wb.length - wa.length) * S.tp), okN = Math.floor(nn * S.tp), set = hasArabic(wb) ? arSet() : SETS.letters;
        shown = '';
        for (var k = 0; k < nn; k++) { shown += (k < okN && k < wb.length) ? wb.charAt(k) : set.charAt(Math.floor(rnd(k * 2.31 + Math.floor(env.t * 24) * 0.71) * set.length) % set.length); }
      } else if ((sty === 'slide' || sty === 'fade') && S.tp > 0) {
        m = S.tp < 0.5 ? Ei(clamp(S.tp * 2, 0, 1), p.easing) : -(1 - E(clamp((S.tp - 0.5) * 2, 0, 1), p.easing));
      }
      if (sty === 'type' && p.cursor !== false && (S.tp > 0 || Math.floor(env.t * 2) % 2 === 0)) { shown += '|'; }
      var pre = p.prefix || '', suf = p.suffix || '', all = pre + words.reduce(function (a, w) { return a.length > w.length ? a : w; }, '') + suf;
      var R = V.ro(), rtl = V.isRTL(all), size = V.fs(58), lim = R.maxW || 540, CX = W / 2 + R.dx, CY = H / 2 + R.dy;
      g.save();
      g.font = V.font(size, 700, all);
      var wAll = g.measureText(all).width;
      if (wAll > lim) { size = size * lim / wAll; }
      var f = V.font(size, 700, all);
      g.font = f;
      g.direction = rtl ? 'rtl' : 'ltr';
      var wp = g.measureText(pre).width, ws = g.measureText(suf).width, ww = g.measureText(shown).width;
      var total = wp + ww + ws, x0 = CX - total / 2, y = CY + size * 0.36;
      // slot box
      var slotX = rtl ? x0 + ws : x0 + wp, slotW = Math.max(ww, size * 0.5);
      if (!env.clean) { V.rr(g, slotX - 8, CY - size * 0.62, slotW + 16, size * 1.24, 10); g.fillStyle = 'rgba(124,58,237,.16)'; g.fill(); }
      g.fillStyle = env.clean ? V.ink() : '#ddd6fe'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      if (pre) { g.fillText(pre, rtl ? x0 + ws + ww : x0, y); }
      if (suf) { g.fillText(suf, rtl ? x0 : x0 + wp + ww, y); }
      g.beginPath(); g.rect(slotX - 8, CY - size * 0.62, slotW + 16, size * 1.24); g.clip();
      var dist = size * 0.9 * num(p.distance, 100) / 100, am = Math.abs(m);
      g.globalAlpha = 1 - am;
      if (am > 0.02 && num(p.blur, 6) > 0) { g.filter = 'blur(' + (num(p.blur, 6) * 0.4 * am).toFixed(2) + 'px)'; }
      g.fillStyle = V.ink();
      g.fillText(shown, slotX, y - (sty === 'slide' ? dist * m : 0));
      g.restore();
    }
  };

  // ------------------------------------------------------------------ text decorations
  function decoP(p, t, T) {
    var D = Math.max(num(p.duration, 0.6), 0.001);
    var pi = E(clamp((t - T.t0) / D, 0, 1), p.easing), po = 1 - Ei(clamp((t - (T.out)) / D, 0, 1), p.easing);
    if (p.mode === 'out') { return po; }
    if (p.mode === 'inout') { return t < T.out ? pi : po; }
    return pi;
  }
  function decoTimes(p) { return K.timeline(p.mode || 'in', Math.max(num(p.duration, 0.6), 0.05)); }
  function decoDir(p, b) { var d = p.direction || 'auto'; return d === 'auto' ? (b.rtl ? 'rtl' : 'ltr') : d; }
  function drawText(g, b) { K.drawLines(g, b); }

  P.textHighlight = {
    dur: function (p) { return decoTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, 'lines'), kt = K.ktOf(b, env), T = decoTimes(p), q = decoP(p, env.t, T);
      var R = b.rect, px = num(p.padX, 14) * kt, py = num(p.padY, 6) * kt, ht = clamp(num(p.height, 100), 1, 200) / 100;
      var fw = R.w + 2 * px, fh = R.h + 2 * py, h = fh * ht, cx = R.x + R.w / 2, cy = R.y + R.h / 2 + fh * (1 - ht) / 2 + num(p.offset, 0) / 100 * R.h;
      var w = fw * clamp(q, 0, 1.5), dir = decoDir(p, b), x = cx - w / 2;
      if (dir === 'ltr') { x = cx - fw / 2; } else if (dir === 'rtl') { x = cx + fw / 2 - w; }
      if (w > 0.5) {
        g.save();
        g.translate(cx, cy); g.transform(1, 0, -Math.tan(num(p.skew, -8) * Math.PI / 180), 1, 0, 0); g.translate(-cx, -cy);
        V.rr(g, x, cy - h / 2, w, h, Math.min(num(p.roundness, 6) * kt, h / 2, w / 2));
        g.globalAlpha = clamp(num(p.opacity, 85), 0, 100) / 100;
        g.globalCompositeOperation = p.blend === 'multiply' ? 'multiply' : (p.blend === 'screen' ? 'screen' : (p.blend === 'overlay' ? 'overlay' : 'source-over'));
        g.fillStyle = p.color || '#a855f7'; g.fill();
        g.restore();
      }
      drawText(g, b);
    }
  };
  function linePts(p, R, kt, second) {
    var sty = p.style || 'underline', ex = num(p.extend, 4) * kt, off = num(p.offset, 8) * kt, amp = num(p.waveSize, 6) * kt, len = Math.max(num(p.waveLength, 36), 4) * kt;
    var x0 = R.x - ex, x1 = R.x + R.w + ex, y = R.y + R.h + off, pts = [];
    if (sty === 'strike') { y = R.y + R.h * 0.55 + off; } else if (sty === 'overline') { y = R.y - off; }
    if (second) { y += Math.max(num(p.width, 6) * kt * 2.2, 6 * kt); }
    if (sty === 'wavy' && !second) {
      var n = Math.round(clamp((x1 - x0) / (len / 8), 2, 400));
      for (var k = 0; k <= n; k++) { var xx = x0 + (x1 - x0) * k / n; pts.push([xx, y + amp * Math.sin(TAU * (xx - x0) / len)]); }
    } else if (sty === 'zigzag' && !second) {
      var m = Math.max(Math.round((x1 - x0) / (len / 2)), 1);
      for (var j = 0; j <= m; j++) { pts.push([x0 + (x1 - x0) * j / m, y + (j % 2 === 0 ? -amp : amp)]); }
    } else { pts = [[x0, y], [x1, y]]; }
    return pts;
  }
  function trimmed(g, pts, a0, a1) {
    var L = 0, seg = [], i;
    for (i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    var s0 = L * a0, s1 = L * a1, acc = 0, started = false;
    g.beginPath();
    for (i = 1; i < pts.length; i++) {
      var d0 = acc, d1 = acc + seg[i - 1];
      if (d1 >= s0 && d0 <= s1) {
        var u0 = seg[i - 1] ? clamp((s0 - d0) / seg[i - 1], 0, 1) : 0, u1 = seg[i - 1] ? clamp((s1 - d0) / seg[i - 1], 0, 1) : 1;
        var ax = mix(pts[i - 1][0], pts[i][0], u0), ay = mix(pts[i - 1][1], pts[i][1], u0), bx = mix(pts[i - 1][0], pts[i][0], u1), by = mix(pts[i - 1][1], pts[i][1], u1);
        if (!started) { g.moveTo(ax, ay); started = true; }
        g.lineTo(bx, by);
      }
      acc = d1;
    }
    if (started) { g.stroke(); }
  }
  P.textUnderline = {
    dur: function (p) { return decoTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, 'lines'), kt = K.ktOf(b, env), T = decoTimes(p), q = clamp(decoP(p, env.t, T), 0, 1), dir = decoDir(p, b);
      var a0 = dir === 'rtl' ? 1 - q : (dir === 'center' ? 0.5 - q / 2 : 0), a1 = dir === 'rtl' ? 1 : (dir === 'center' ? 0.5 + q / 2 : q);
      drawText(g, b);
      if (q <= 0.001) { return; }
      g.save();
      g.strokeStyle = p.color || '#c084fc'; g.lineWidth = Math.max(num(p.width, 6) * kt, 0.6); g.lineCap = 'round'; g.lineJoin = 'round';
      trimmed(g, linePts(p, b.rect, kt, false), a0, a1);
      if (p.style === 'double') { trimmed(g, linePts(p, b.rect, kt, true), a0, a1); }
      g.restore();
    }
  };
  P.textBox = {
    dur: function (p) { return decoTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, 'lines'), kt = K.ktOf(b, env), T = decoTimes(p), q = decoP(p, env.t, T), sty = p.style || 'grow';
      if (sty === 'static') { q = 1; }
      var R = b.rect, fw = R.w + 2 * num(p.padX, 32) * kt, fh = R.h + 2 * num(p.padY, 18) * kt, cx = R.x + R.w / 2, cy = R.y + R.h / 2;
      var w = (sty === 'wipe' || sty === 'wipeRtl') ? fw * clamp(q, 0, 1.5) : fw, x = cx - w / 2;
      if (sty === 'wipe') { x = cx - fw / 2; } else if (sty === 'wipeRtl') { x = cx + fw / 2 - w; }
      var s = sty === 'grow' ? Math.max(q, 0) : 1, a = sty === 'fade' ? clamp(q, 0, 1) : (q > 0.001 ? 1 : 0);
      if (a > 0 && s > 0.002 && w > 0.5) {
        g.save();
        g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
        g.globalAlpha = a;
        var r = Math.min(num(p.roundness, 24) * kt, fh / 2, w / 2);
        V.rr(g, x, cy - fh / 2, w, fh, r);
        g.globalAlpha = a * clamp(num(p.fillOpacity, 100), 0, 100) / 100; g.fillStyle = p.fill || '#7c3aed'; g.fill();
        if (num(p.strokeWidth, 0) > 0) { g.globalAlpha = a; g.lineWidth = num(p.strokeWidth, 0) * kt; g.strokeStyle = p.stroke || '#f0abfc'; g.stroke(); }
        g.restore();
      }
      drawText(g, b);
    }
  };

  // ------------------------------------------------------------------ Word Emphasis
  // the emphasis' times: words from..to, one after another
  function wcTimes(p) {
    var f = Math.max(Math.round(num(p.from, 1)), 1), to = Math.max(Math.round(num(p.to, 0)), f);
    var span = Math.max(num(p.duration, 0.45), 0.001) + (to - f) * Math.max(num(p.stagger, 0.06), 0), R = V.ro();
    var dur = p.mode === 'pulse' ? 4 : (p.mode === 'inout' ? 3.6 : 2.6);
    if (R.cut) { dur = R.len > 0 ? R.len : (p.mode === 'pulse' ? 4 : (p.mode === 'inout' ? 2 * span + 1.3 : span + 1.3)); }
    return { t0: K.cutT(0.5), dur: dur, t1: dur - K.cutT(0.4) - span };
  }
  P.wordColor = {
    dur: function (p) { return wcTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, b = TB(g, env, p.split === 'letters' ? 'letters' : 'words'), N = b.units.length, kt = K.ktOf(b, env);
      var f = Math.max(Math.round(num(p.from, 1)), 1), to = Math.round(num(p.to, 0));
      if (to < f) { to = f; }
      var D = Math.max(num(p.duration, 0.45), 0.001), G = Math.max(num(p.stagger, 0.06), 0), T = wcTimes(p), t0 = T.t0, t1 = T.t1;
      function amt(j) {
        var a = E(clamp((env.t - t0 - j * G) / D, 0, 1), p.easing);
        if (p.mode === 'inout' && env.t >= t1) { a = 1 - Ei(clamp((env.t - t1 - j * G) / D, 0, 1), p.easing); }
        if (p.mode === 'pulse') { a = a * (0.5 - 0.5 * Math.cos(TAU * num(p.rate, 1) * Math.max(env.t - t0 - j * G, 0))); }
        return a;
      }
      b.units.forEach(function (u, i) {
        var k = i + 1, inR = k >= f && k <= to;
        if (inR) {
          var a = amt(k - f);
          drawU(g, u, b, { s: 1 + (num(p.scale, 112) / 100 - 1) * a, dy: -num(p.lift, 0) * kt * a, color: tint(p.color || '#f0abfc', a) });
        } else {
          drawU(g, u, b, { a: 1 - clamp(num(p.dim, 0), 0, 100) / 100 * amt(0) });
        }
      });
    }
  };

  // ------------------------------------------------------------------ Kashida (the host's joining rules)
  function dual(c) { return c === 1574 || c === 1576 || (c >= 1578 && c <= 1582) || (c >= 1587 && c <= 1594) || (c >= 1601 && c <= 1607) || c === 1609 || c === 1610 || c === 1662 || c === 1670 || c === 1705 || c === 1711 || c === 1740; }
  function joins(c) { return (c >= 1570 && c <= 1610 && c !== 1600) || c === 1662 || c === 1670 || c === 1688 || c === 1705 || c === 1711 || c === 1740; }
  function isMark(c) { return (c >= 1611 && c <= 1631) || c === 1648 || (c >= 1750 && c <= 1773); }
  function stretched(p, s, P01) {
    var mx = Math.max(Math.round(num(p.amount, 4)), 0), pl = p.placement || 'best', jts = [], wd = 0, pc = 0, k, c;
    for (k = 0; k < s.length; k++) {
      c = s.charCodeAt(k);
      if (isMark(c)) { continue; }
      if (joins(c) || c === 1600) {
        if (dual(pc) && joins(c) && !(pc === 1604 && (c === 1570 || c === 1571 || c === 1573 || c === 1575))) { jts.push([k, wd]); }
        pc = c;
      } else { pc = 0; wd++; }
    }
    var sel = [];
    jts.forEach(function (j, i) {
      var first = i === 0 || jts[i - 1][1] !== j[1], last = i === jts.length - 1 || jts[i + 1][1] !== j[1];
      if (pl === 'all' || (pl === 'best' && last) || (pl === 'first' && first)) { sel.push(j[0]); }
    });
    if (!sel.length || !mx) { return s; }
    var tot = Math.round(mx * clamp(P01, 0, 1.5) * sel.length), base = Math.floor(tot / sel.length), xtra = tot - base * sel.length, out = '', q = 0;
    for (k = 0; k < s.length; k++) {
      if (q < sel.length && sel[q] === k) { var cnt = base + (q < xtra ? 1 : 0); for (var j = 0; j < cnt; j++) { out += 'ـ'; } q++; }
      out += s.charAt(k);
    }
    return out;
  }
  P.kashida = {
    dur: function (p) { var D = Math.max(num(p.duration, 1.2), 0.1); return p.motion === 'breathe' ? D * 2 + K.cutT(0.4) : (p.motion === 'static' ? 2 : K.cutT(0.4) + D + K.holdT(1.3, D)); },
    draw: function (g, env) {
      var p = env.p, D = Math.max(num(p.duration, 1.2), 0.1), t0 = K.cutT(0.4), P01 = 1, src = (env.clean || hasArabic(env.text)) ? env.text : AR_SAMPLE;
      if (p.motion === 'grow') { P01 = E(clamp((env.t - t0) / D, 0, 1), p.easing); }
      else if (p.motion === 'shrink') { P01 = 1 - E(clamp((env.t - t0) / D, 0, 1), p.easing); }
      else if (p.motion === 'breathe') { P01 = 0.5 - 0.5 * Math.cos(TAU * Math.max(env.t - t0, 0) / D); }
      var lines = src.split(/\r\n|\r|\n/).slice(0, 3);
      var sz = 64 - lines.length * 8;
      lines.forEach(function (ln, i) { drawStr(g, stretched(p, ln, P01), { size: sz, maxW: 580, y: H / 2 + (i - (lines.length - 1) / 2) * sz * 1.4 }); });
    }
  };

  // ------------------------------------------------------------------ Harakat
  function vowelled(p, s, t, T0, T1, D) {
    var nb = 0, k, c;
    for (k = 0; k < s.length; k++) { c = s.charCodeAt(k); if (!isMark(c) && !isSp(s.charAt(k))) { nb++; } }
    var pi = E(clamp((t - T0) / D, 0, 1), p.easing), po = 1 - Ei(clamp((t - T1) / D, 0, 1), p.easing);
    var P01 = p.mode === 'out' ? po : (p.mode === 'inout' ? (t < T1 ? pi : po) : pi);
    var blinkOn = t < T0 || Math.floor((t - T0) * Math.max(num(p.rate, 1), 0.01) * 2) % 2 === 0;
    var out = '', bi = -1;
    for (k = 0; k < s.length; k++) {
      c = s.charCodeAt(k);
      if (!isMark(c)) { if (!isSp(s.charAt(k))) { bi++; } out += s.charAt(k); continue; }
      var show = true;
      if (p.style === 'hide') { show = false; }
      else if (p.style === 'blink') { show = blinkOn; }
      else { var o = p.order === 'random' ? rnd(Math.max(bi, 0) * 1.37 + 0.71) : Math.max(bi, 0) / Math.max(nb - 1, 1); show = P01 >= 1 || o < P01; }
      if (show) { out += s.charAt(k); }
    }
    return out;
  }
  function hkTimes(p) {
    var D = Math.max(num(p.duration, 1.5), 0.1), m = p.mode || 'in', T;
    if (p.style && p.style !== 'reveal') { T = { t0: K.cutT(0.4), out: Infinity, dur: K.cutT(3) || (V.ro().len > 0 ? V.ro().len : 3) }; }
    else { T = K.timeline(m, D, { lead: m === 'out' ? 0 : 0.4, hold: m === 'inout' ? 1 : (m === 'out' ? 0.8 : 1.4), tail: m === 'out' ? 1 : 0.4 }); }
    if (m === 'out' && T.out !== Infinity) { T.t0 = T.out - D; }
    T.D = D;
    return T;
  }
  P.harakat = {
    dur: function (p) { return hkTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, T = hkTimes(p), D = T.D, T0 = T.t0, T1 = T.out - D;
      var src = (env.clean || /[ً-ْ]/.test(env.text || '')) ? env.text : AR_VOWELED;
      drawStr(g, vowelled(p, src, env.t, T0, T1, D), { size: 60, maxW: 580 });
    }
  };

  // ------------------------------------------------------------------ Arabic Digits
  function digitsOf(p, s) {
    var tg = p.digits || 'arabic', pu = p.punctuation !== false, out = '';
    function dg(c) { if (c >= 48 && c <= 57) { return c - 48; } if (c >= 1632 && c <= 1641) { return c - 1632; } if (c >= 1776 && c <= 1785) { return c - 1776; } return -1; }
    for (var k = 0; k < s.length; k++) {
      var c = s.charCodeAt(k), d = dg(c), ch = s.charAt(k);
      if (d >= 0) { out += String.fromCharCode(tg === 'western' ? 48 + d : (tg === 'eastern' ? 1776 + d : 1632 + d)); continue; }
      if (pu) {
        var pd = k > 0 && dg(s.charCodeAt(k - 1)) >= 0, nd = k < s.length - 1 && dg(s.charCodeAt(k + 1)) >= 0;
        if (tg !== 'western') {
          if (ch === ',') { ch = pd && nd ? '٬' : '،'; } else if (ch === '.' && pd && nd) { ch = '٫'; }
          else if (ch === '?') { ch = '؟'; } else if (ch === ';') { ch = '؛'; } else if (ch === '%') { ch = '٪'; }
        } else {
          if (ch === '،' || ch === '٬') { ch = ','; } else if (ch === '٫') { ch = '.'; } else if (ch === '؟') { ch = '?'; } else if (ch === '؛') { ch = ';'; } else if (ch === '٪') { ch = '%'; }
        }
      }
      out += ch;
    }
    return out;
  }
  P.arabicDigits = {
    dur: function () { return 2.4; },
    draw: function (g, env) {
      var p = env.p, src = (env.clean || /[0-9٠-٩۰-۹]/.test(env.text || '')) ? env.text : (env.lang === 'ar' ? 'خصم 25% على 1,250.50 ريال؟' : 'Save 25% on 1,250.50 today?');
      var done = digitsOf(p, src), u = clamp((env.t - 0.5) / 0.5, 0, 1);
      // on a clear frame (Premiere Pro): the text with its digits changed
      if (env.clean) { drawStr(g, done, { size: 56, maxW: 580 }); return; }
      plate(g, W / 2 - 280, H / 2 - 110, 560, 220);
      drawStr(g, src, { size: 26, maxW: 500, y: H / 2 - 52, color: 'rgba(221,214,254,.55)', weight: 600 });
      g.save(); g.strokeStyle = 'rgba(196,181,253,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, H / 2 - 30); g.lineTo(W / 2, H / 2 - 12); g.moveTo(W / 2 - 6, H / 2 - 18); g.lineTo(W / 2, H / 2 - 11); g.lineTo(W / 2 + 6, H / 2 - 18); g.stroke(); g.restore();
      drawStr(g, u < 1 ? src : done, { size: 50, maxW: 500, y: H / 2 + 30, a: u < 1 ? 1 - u * 0.6 : 1 });
      if (u > 0 && u < 1) { drawStr(g, done, { size: 50, maxW: 500, y: H / 2 + 30, a: u }); }
    }
  };

  // ------------------------------------------------------------------ Timer (the host's format rules)
  function timerText(p, el) {
    var mo = p.mode === 'clock' ? 2 : 1, A = num(p.from, 60), B = num(p.to, 0), sp = Math.max(num(p.speed, 1), 0), e = Math.max(el, 0) * sp, v, down = false;
    if (mo === 2) { v = (Math.round(num(p.hour, 9)) * 3600 + Math.round(num(p.minute, 41)) * 60 + e) % 86400; }
    else { var dir = B >= A ? 1 : -1; down = dir < 0; v = A + dir * e; if ((dir > 0 && v > B) || (dir < 0 && v < B)) { v = B; } }
    var fm = p.format || 'auto';
    if (fm === 'auto') { fm = (mo === 2 || Math.max(Math.abs(A), Math.abs(B)) >= 3600) ? 'hhmmss' : 'mmss'; }
    var x = Math.abs(v), I = down ? Math.ceil(x - 1e-6) : Math.floor(x + 1e-6), lz = p.leadingZero !== false, ar = p.digits === 'arabic';
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function f1(n) { return lz ? p2(n) : String(n); }
    var o;
    if (fm === 'mmss') { o = f1(Math.floor(I / 60)) + ':' + p2(I % 60); }
    else if (fm === 'hhmmss') {
      var hh = Math.floor(I / 3600), sf = '';
      if (mo === 2 && p.hour12) { sf = (hh % 24 < 12) ? (ar ? ' ص' : ' AM') : (ar ? ' م' : ' PM'); hh = hh % 12; if (hh === 0) { hh = 12; } }
      o = f1(hh) + ':' + p2(Math.floor((I % 3600) / 60)) + ':' + p2(I % 60) + sf;
    } else if (fm === 'ss') { o = String(I); }
    else if (fm === 'mmsscc') { var cs = Math.floor(x * 100 + 1e-6); o = f1(Math.floor(cs / 6000)) + ':' + p2(Math.floor(cs / 100) % 60) + '.' + p2(cs % 100); }
    else {
      var dd = Math.floor(I / 86400), hr = Math.floor((I % 86400) / 3600), mi = Math.floor((I % 3600) / 60), se = I % 60, lb = ar ? ['ي', 'س', 'د', 'ث'] : ['d', 'h', 'm', 's'];
      o = (dd > 0 ? dd + lb[0] + ' ' : '') + ((dd > 0 || hr > 0) ? p2(hr) + lb[1] + ' ' : '') + p2(mi) + lb[2] + ' ' + p2(se) + lb[3];
    }
    if (v < 0 && I > 0) { o = '-' + o; }
    if (ar) { o = o.replace(/[0-9]/g, function (d) { return String.fromCharCode(1632 + Number(d)); }); }
    return o;
  }
  P.timer = {
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, el = env.t - K.cutT(0.3), str = timerText(p, el);
      var cw = 440, ch = 170;
      plate(g, W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);
      g.save();
      var size = drawStr(g, str, { size: 72, maxW: cw - 60, y: env.clean ? H / 2 : H / 2 - 6, color: env.clean ? '' : '#ffffff' });
      g.restore();
      if (env.clean) { return size; }
      // a ring that runs with the seconds
      var sec = ((el * Math.max(num(p.speed, 1), 0)) % 1 + 1) % 1;
      g.save();
      g.strokeStyle = 'rgba(196,181,253,.18)'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2 - cw / 2 + 30, H / 2 + ch / 2 - 24); g.lineTo(W / 2 + cw / 2 - 30, H / 2 + ch / 2 - 24); g.stroke();
      g.strokeStyle = V.vgrad(g, W / 2 - cw / 2, 0, W / 2 + cw / 2, 0, '#7c3aed', '#f0abfc'); g.lineCap = 'round';
      g.beginPath(); g.moveTo(W / 2 - cw / 2 + 30, H / 2 + ch / 2 - 24); g.lineTo(W / 2 - cw / 2 + 30 + (cw - 60) * sec, H / 2 + ch / 2 - 24); g.stroke();
      g.restore();
      return size;
    }
  };
})();
