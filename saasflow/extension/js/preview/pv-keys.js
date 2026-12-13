/* SaaSFlow previews - Keyframes: Curve Studio, math curves, physics on keys, timing and keyframe utilities.
 * The physics and the math curves run the host's own expression math on a sample animation; the timing tools
 * show a small timeline before and after, the way the keys will move in After Effects. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, P = SF.previews;
  var W = V.W, C = V.C, clamp = V.clamp, num = V.num, TAU = Math.PI * 2, FPS = 30, FD = 1 / FPS;

  // ------------------------------------------------------------------ pieces
  function diamond(g, x, y, r, fill) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fillStyle = fill; g.fill(); }
  function holdKey(g, x, y, r, fill) { g.fillStyle = fill; g.fillRect(x - r * 0.8, y - r, r * 1.6, r * 2); }
  function panel(g, x, y, w, h) { V.rr(g, x, y, w, h, 12); g.fillStyle = 'rgba(255,255,255,.035)'; g.fill(); g.strokeStyle = C.line; g.lineWidth = 1; g.stroke(); }
  function text(g, s, x, y, o) {
    o = o || {};
    g.save();
    g.font = V.font(o.size || 10, o.weight || 700, s); g.fillStyle = o.color || C.faint;
    g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; g.direction = V.isRTL(s) ? 'rtl' : 'ltr';
    g.fillText(s, x, y);
    g.restore();
  }
  function tr(env, en, ar) { return env.lang === 'ar' ? ar : en; }
  // the moving object: a rounded square (or a ball) in the purple gradient with a soft glow
  function puck(g, env, cx, cy, o) {
    o = o || {};
    var s = o.size || 56;
    g.save();
    g.translate(cx, cy);
    if (o.rot) { g.rotate(o.rot); }
    g.scale(o.sx || 1, o.sy || 1);
    g.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    g.shadowColor = 'rgba(124,58,237,.55)'; g.shadowBlur = 16 * env.px;
    if (o.ball) { g.beginPath(); g.arc(0, 0, s / 2, 0, TAU); } else { V.rr(g, -s / 2, -s / 2, s, s, s * 0.28); }
    g.fillStyle = V.vgrad(g, -s / 2, -s / 2, s / 2, s / 2, o.c1 || '#7c3aed', o.c2 || '#c4b5fd'); g.fill();
    g.shadowColor = 'transparent';
    if (!o.ball) { g.beginPath(); g.arc(0, 0, s * 0.15, 0, TAU); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(); }
    g.restore();
  }
  // the dashed outline of where the keys alone would put the object
  function ghost(g, cx, cy, s, ball) {
    g.save();
    g.setLineDash([4, 4]); g.strokeStyle = 'rgba(196,181,253,.5)'; g.lineWidth = 1.5;
    if (ball) { g.beginPath(); g.arc(cx, cy, s / 2, 0, TAU); } else { V.rr(g, cx - s / 2, cy - s / 2, s, s, s * 0.28); }
    g.stroke();
    g.restore();
  }
  function track(g, x0, x1, y) { g.strokeStyle = 'rgba(196,181,253,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  // a value graph of f(t) over t0..t1 in box R, with an optional dashed ghost curve, keys and the playhead
  function graph(g, R, o) {
    var t0 = o.t0, t1 = o.t1, n = o.n || 180, lo = o.lo, hi = o.hi, i, v;
    var samples = [];
    for (i = 0; i <= n; i++) { samples.push(o.f(t0 + (t1 - t0) * i / n)); }
    if (lo === undefined) {
      lo = Infinity; hi = -Infinity;
      for (i = 0; i <= n; i++) { v = samples[i]; lo = Math.min(lo, v); hi = Math.max(hi, v); if (o.ghost) { v = o.ghost(t0 + (t1 - t0) * i / n); lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      var pad = (hi - lo) * 0.14 || 1; lo -= pad; hi += pad;
    }
    var X = function (t) { return R.x + (t - t0) / (t1 - t0) * R.w; }, Y = function (val) { return R.y + R.h - (val - lo) / (hi - lo) * R.h; };
    panel(g, R.x - 10, R.y - 10, R.w + 20, R.h + 20);
    if (o.band) { g.fillStyle = 'rgba(124,58,237,.14)'; g.fillRect(X(o.band[0]), R.y - 10, X(o.band[1]) - X(o.band[0]), R.h + 20); }
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (o.ghost) {
      g.beginPath();
      for (i = 0; i <= n; i++) { var tg = t0 + (t1 - t0) * i / n; if (i) { g.lineTo(X(tg), Y(o.ghost(tg))); } else { g.moveTo(X(tg), Y(o.ghost(tg))); } }
      g.setLineDash([4, 4]); g.strokeStyle = 'rgba(196,181,253,.4)'; g.lineWidth = 1.4; g.stroke(); g.setLineDash([]);
    }
    g.beginPath();
    for (i = 0; i <= n; i++) { var tt = t0 + (t1 - t0) * i / n; if (i) { g.lineTo(X(tt), Y(samples[i])); } else { g.moveTo(X(tt), Y(samples[i])); } }
    g.strokeStyle = o.color || C.v2; g.lineWidth = 2; g.stroke();
    g.restore();
    (o.keys || []).forEach(function (k) { if (k[2] === 'hold') { holdKey(g, X(k[0]), Y(k[1]), 4.5, C.pink); } else { diamond(g, X(k[0]), Y(k[1]), 5, k[2] || C.pink); } });
    if (o.t !== undefined && o.t >= t0 && o.t <= t1) {
      g.fillStyle = '#fff'; g.fillRect(X(o.t) - 0.75, R.y - 10, 1.5, R.h + 20);
      g.beginPath(); g.arc(X(o.t), Y(o.f(o.t)), 3.5, 0, TAU); g.fill();
    }
    if (o.label) { text(g, o.label, R.x - 2, R.y - 1, { size: 9 }); }
    return { X: X, Y: Y };
  }
  // timeline rows: each row {keys: [{t, c?, a?}], bar: [in, out]?}; the playhead at t
  function timeline(g, R, rows, t0, t1, t, o) {
    o = o || {};
    var X = function (tt) { return R.x + (tt - t0) / (t1 - t0) * R.w; }, rh = R.h / rows.length;
    panel(g, R.x - 12, R.y - 8, R.w + 24, R.h + 16);
    rows.forEach(function (r, i) {
      var y = R.y + rh * (i + 0.5);
      if (r.bar) { V.rr(g, X(r.bar[0]), y - rh * 0.3, X(r.bar[1]) - X(r.bar[0]), rh * 0.6, 6); g.fillStyle = r.barColor || 'rgba(124,58,237,.2)'; g.fill(); }
      if (r.keys.length > 1) { g.fillStyle = 'rgba(196,181,253,.25)'; g.fillRect(X(r.keys[0].t), y - 1, X(r.keys[r.keys.length - 1].t) - X(r.keys[0].t), 2); }
      r.keys.forEach(function (k) {
        g.save(); g.globalAlpha = k.a === undefined ? 1 : k.a;
        if (k.hold) { holdKey(g, X(k.t), y, 4.5, k.c || C.pink); } else { diamond(g, X(k.t), y, 5.5, k.c || C.pink); }
        g.restore();
      });
    });
    if (o.line !== undefined) { g.save(); g.setLineDash([3, 4]); g.strokeStyle = C.amber; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X(o.line), R.y - 8); g.lineTo(X(o.line), R.y + R.h + 8); g.stroke(); g.restore(); }
    if (t !== null && t !== undefined && t >= t0 && t <= t1) { g.fillStyle = '#fff'; g.fillRect(X(t) - 0.75, R.y - 8, 1.5, R.h + 16); }
    return X;
  }
  // keyed value: linear (or eased with ease(u)) between [t, v] keys
  function keyed(K, t, ease) {
    if (t <= K[0][0]) { return K[0][1]; }
    for (var i = 1; i < K.length; i++) {
      if (t <= K[i][0]) { var a = K[i - 1], b = K[i], u = (t - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * (ease ? ease(u, i - 1) : u); }
    }
    return K[K.length - 1][1];
  }
  // the key at or before t, counted from 1 (0 before the first), like the host's sfN
  function keyN(K, t) { var n = 0; for (var i = 0; i < K.length; i++) { if (K[i][0] <= t + 1e-9) { n = i + 1; } } return n; }
  function smooth(u) { return u * u * (3 - 2 * u); }
  function easeIO(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  // a small memo: the samples of a heavy curve, made again only when the settings change
  function memo() { var key = null, val = null; return function (k, make) { if (k !== key) { key = k; val = make(); } return val; }; }

  // ------------------------------------------------------------------ Curve Studio
  function bz(a, b, s) { var u = 1 - s; return 3 * u * u * s * a + 3 * u * s * s * b + s * s * s; }
  function dbz(a, b, s) { var u = 1 - s; return 3 * u * u * a + 6 * u * s * (b - a) + 3 * s * s * (1 - b); }
  function easeOf(p) {
    var c = [clamp(num(p.x1, 0.75), 0, 1), num(p.y1, 0), clamp(num(p.x2, 0.25), 0, 1), num(p.y2, 1)];
    // one side only: the other side keeps the keys' own (here: linear) timing
    if (p.side === 'out') { c[2] = 2 / 3; c[3] = 2 / 3; } else if (p.side === 'in') { c[0] = 1 / 3; c[1] = 1 / 3; }
    return c;
  }
  P.smartEase = {
    dur: function () { return 3.4; },
    draw: function (g, env) {
      var c = easeOf(env.p), f = V.bezier(c[0], c[1], c[2], c[3]), t = env.t, u = -1, v, i;
      if (t < 0.35) { v = 0; } else if (t < 1.55) { u = (t - 0.35) / 1.2; v = f(u); } else if (t < 2.05) { v = 1; } else if (t < 3.25) { u = (t - 2.05) / 1.2; v = 1 - f(u); } else { v = 0; }
      var xa = 130, xb = 510, y = 86;
      g.save();
      track(g, xa, xb, y + 46);
      // where the object is on every 16th of the move: tight dots are slow, far apart is fast
      for (i = 0; i <= 16; i++) {
        var gx = xa + (xb - xa) * f(i / 16);
        g.beginPath(); g.arc(gx, y + 46, i % 4 === 0 ? 3.2 : 2.2, 0, TAU); g.fillStyle = i % 4 === 0 ? C.v2 : 'rgba(196,181,253,.5)'; g.fill();
      }
      diamond(g, xa, y + 46, 6, C.pink); diamond(g, xb, y + 46, 6, C.pink);
      puck(g, env, xa + (xb - xa) * v, y, { size: 58 });
      // the curve (value) and its speed
      var R1 = { x: 52, y: 198, w: 240, h: 124 }, R2 = { x: 348, y: 198, w: 240, h: 124 };
      var lo = Math.min(0, c[1], c[3]), hi = Math.max(1, c[1], c[3]);
      for (i = 0; i <= 40; i++) { var yy = bz(c[1], c[3], i / 40); lo = Math.min(lo, yy); hi = Math.max(hi, yy); }
      var pd = (hi - lo) * 0.1; lo -= pd; hi += pd;
      var X1 = function (x) { return R1.x + x * R1.w; }, Y1 = function (val) { return R1.y + R1.h - (val - lo) / (hi - lo) * R1.h; };
      panel(g, R1.x - 10, R1.y - 10, R1.w + 20, R1.h + 20);
      g.strokeStyle = 'rgba(196,181,253,.14)'; g.lineWidth = 1;
      [0, 1].forEach(function (k) { g.beginPath(); g.moveTo(X1(0), Y1(k)); g.lineTo(X1(1), Y1(k)); g.stroke(); });
      g.strokeStyle = 'rgba(221,214,254,.45)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(X1(0), Y1(0)); g.lineTo(X1(c[0]), Y1(c[1])); g.moveTo(X1(1), Y1(1)); g.lineTo(X1(c[2]), Y1(c[3])); g.stroke();
      g.strokeStyle = V.vgrad(g, R1.x, 0, R1.x + R1.w, 0, '#8b5cf6', '#e9d5ff'); g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X1(0), Y1(0)); g.bezierCurveTo(X1(c[0]), Y1(c[1]), X1(c[2]), Y1(c[3]), X1(1), Y1(1)); g.stroke();
      diamond(g, X1(0), Y1(0), 5, C.pink); diamond(g, X1(1), Y1(1), 5, C.pink);
      [[c[0], c[1]], [c[2], c[3]]].forEach(function (q) { g.beginPath(); g.arc(X1(q[0]), Y1(q[1]), 4, 0, TAU); g.fillStyle = '#fff'; g.fill(); });
      // speed: dy/dx along the curve, 1 = the average speed of the move
      var sp = [], smax = 1.4, smin = 0;
      for (i = 0; i <= 120; i++) {
        var s = i / 120, dx = dbz(c[0], c[2], s), dy = dbz(c[1], c[3], s), q = dx > 1e-4 ? dy / dx : (dy >= 0 ? 9 : -6);
        q = clamp(q, -6, 9); sp.push([bz(c[0], c[2], s), q]); smax = Math.max(smax, q); smin = Math.min(smin, q);
      }
      smax *= 1.1; smin = smin < 0 ? smin * 1.1 : 0;
      var X2 = function (x) { return R2.x + x * R2.w; }, Y2 = function (val) { return R2.y + R2.h - (val - smin) / (smax - smin) * R2.h; };
      panel(g, R2.x - 10, R2.y - 10, R2.w + 20, R2.h + 20);
      g.strokeStyle = 'rgba(196,181,253,.14)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(X2(0), Y2(0)); g.lineTo(X2(1), Y2(0)); g.stroke();
      g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X2(0), Y2(1)); g.lineTo(X2(1), Y2(1)); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(X2(sp[0][0]), Y2(0));
      sp.forEach(function (q2) { g.lineTo(X2(q2[0]), Y2(q2[1])); });
      g.lineTo(X2(sp[sp.length - 1][0]), Y2(0)); g.closePath();
      g.fillStyle = 'rgba(139,92,246,.22)'; g.fill();
      g.beginPath(); sp.forEach(function (q2, k) { if (k) { g.lineTo(X2(q2[0]), Y2(q2[1])); } else { g.moveTo(X2(q2[0]), Y2(q2[1])); } });
      g.strokeStyle = V.vgrad(g, R2.x, 0, R2.x + R2.w, 0, '#8b5cf6', '#e9d5ff'); g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke();
      if (u >= 0) {
        // the playhead on both graphs (u is time along the move)
        var lo2 = 0, hi2 = 1, sx = u;
        for (i = 0; i < 26; i++) { sx = (lo2 + hi2) / 2; if (bz(c[0], c[2], sx) < u) { lo2 = sx; } else { hi2 = sx; } }
        var d1 = dbz(c[0], c[2], sx), d2 = dbz(c[1], c[3], sx), sv = clamp(d1 > 1e-4 ? d2 / d1 : 9, smin, smax);
        g.fillStyle = '#fff';
        g.fillRect(X1(u) - 0.75, R1.y - 10, 1.5, R1.h + 20); g.beginPath(); g.arc(X1(u), Y1(bz(c[1], c[3], sx)), 4, 0, TAU); g.fill();
        g.fillRect(X2(u) - 0.75, R2.y - 10, 1.5, R2.h + 20); g.beginPath(); g.arc(X2(u), Y2(sv), 4, 0, TAU); g.fill();
      }
      text(g, tr(env, 'VALUE', 'القيمة'), R1.x - 2, R1.y - 1, { size: 9 });
      text(g, tr(env, 'SPEED', 'السرعة'), R2.x - 2, R2.y - 1, { size: 9 });
      g.restore();
    }
  };

  // ------------------------------------------------------------------ Math Curves (the host's sfMath)
  function sfEl(x, n, am) { var w = (2 * n + 0.5) * Math.PI, A = 0.02 + 0.5 * am, d = -Math.log(A) * w / Math.PI; return 1 - Math.exp(-d * x) * Math.cos(w * x); }
  function sfBo(x, n, am) {
    var r = 0.25 + 0.6 * am, s = 0, k;
    for (k = 1; k <= n; k++) { s += Math.pow(r, k); }
    var T0 = 1 / (1 + 2 * s), gr = 2 / (T0 * T0);
    if (x < T0) { return (x / T0) * (x / T0); }
    var tc = T0;
    for (k = 1; k <= n; k++) {
      var dk = 2 * T0 * Math.pow(r, k);
      if (x < tc + dk) { var tau = x - tc, vk = Math.pow(r, k) * 2 / T0; return 1 - (vk * tau - gr * tau * tau / 2); }
      tc += dk;
    }
    return 1;
  }
  function sfSp(x, n, am) {
    var w = Math.PI * (n + 0.5), z = 0.06 + 0.5 * (1 - am), d = z * w;
    function h(u) { return 1 - Math.exp(-d * u) * (Math.cos(w * u) + (d / w) * Math.sin(w * u)); }
    return h(x) / h(1);
  }
  function sfMath(u, ty, am, n) {
    var s = 3.4 * am, s2 = s * 1.525, q;
    if (ty === 1) { return sfEl(u, n, am); }
    if (ty === 2) { return 1 - sfEl(1 - u, n, am); }
    if (ty === 3) { return u < 0.5 ? (1 - sfEl(1 - 2 * u, n, am)) / 2 : (1 + sfEl(2 * u - 1, n, am)) / 2; }
    if (ty === 4) { return sfBo(u, n, am); }
    if (ty === 5) { return 1 - sfBo(1 - u, n, am); }
    if (ty === 6) { return u < 0.5 ? (1 - sfBo(1 - 2 * u, n, am)) / 2 : (1 + sfBo(2 * u - 1, n, am)) / 2; }
    if (ty === 7) { q = u - 1; return 1 + (s + 1) * q * q * q + s * q * q; }
    if (ty === 8) { return (s + 1) * u * u * u - s * u * u; }
    if (ty === 9) { q = 2 * u; if (q < 1) { return q * q * ((s2 + 1) * q - s2) / 2; } q -= 2; return (q * q * ((s2 + 1) * q + s2) + 2) / 2; }
    if (ty === 10) { return sfSp(u, n, am); }
    if (ty === 11) { return Math.min(Math.floor(u * n + 1e-6) / n, 1); }
    return u * u * u * (u * (6 * u - 15) + 10);
  }
  var MATH = ['elasticOut', 'elasticIn', 'elasticInOut', 'bounceOut', 'bounceIn', 'bounceInOut', 'backOut', 'backIn', 'backInOut', 'spring', 'steps', 'smoother'];
  var MK = [[0.4, 0], [1.7, 1], [3.0, 0.3]];
  function mathVal(p, t) {
    var ty = MATH.indexOf(p.curve) + 1 || 1, am = clamp(num(p.amount, 45), 0, 100) / 100, n = Math.max(Math.round(num(p.count, 3)), 1), seg = p.segments || 'all';
    return keyed(MK, t, function (u, s) {
      var use = seg === 'all' || (seg === 'first' && s === 0) || (seg === 'last' && s === MK.length - 2);
      return use ? sfMath(u, ty, am, n) : u;
    });
  }
  P.mathEase = {
    dur: function () { return 3.8; },
    draw: function (g, env) {
      var p = env.p, v = mathVal(p, env.t), xa = 120, xb = 520;
      track(g, xa, xb, 136);
      MK.forEach(function (k) { diamond(g, xa + (xb - xa) * k[1], 136, 6, C.pink); });
      puck(g, env, xa + (xb - xa) * v, 92, { size: 56 });
      graph(g, { x: 50, y: 196, w: 540, h: 124 }, { t0: 0, t1: 3.8, f: function (tt) { return mathVal(p, tt); }, ghost: function (tt) { return keyed(MK, tt); },
        keys: MK, t: env.t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };

  // ------------------------------------------------------------------ Overshoot / Key Bounce (comp pixels, linear keys)
  var OK = [[0.3, 0], [0.9, 640], [1.5, 1000]];
  function velAt(K, n) { var a = K[n - 2], b = K[n - 1]; return (b[1] - a[1]) / ((b[0] - a[0]) || 1); }
  function overVal(p, t) {
    var base = keyed(OK, t), n = keyN(OK, t);
    if (n < 2 || (p.keys === 'last' && n !== OK.length)) { return base; }
    var T = t - OK[n - 1][0], w = Math.max(num(p.freq, 2.5), 0.05) * TAU;
    var k = (num(p.amount, 50) / 1000) * Math.sin(w * T) / Math.exp(Math.max(num(p.decay, 6), 0.05) * T);
    return base + velAt(OK, n) * k;
  }
  P.overshoot = {
    dur: function () { return 3.4; },
    draw: function (g, env) {
      var p = env.p, X = function (v) { return 110 + v * 0.42; };
      track(g, X(0), X(1000), 136);
      OK.forEach(function (k) { diamond(g, X(k[1]), 136, 6, C.pink); });
      ghost(g, X(keyed(OK, env.t)), 92, 56);
      puck(g, env, X(overVal(p, env.t)), 92, { size: 56 });
      graph(g, { x: 50, y: 196, w: 540, h: 124 }, { t0: 0, t1: 3.4, f: function (tt) { return overVal(p, tt); }, ghost: function (tt) { return keyed(OK, tt); }, keys: OK, t: env.t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };
  var BK = [[0.3, 0], [0.6, 800]];
  function bounceVal(p, t) {
    var base = keyed(BK, t), n = keyN(BK, t);
    if (n < 2) { return base; }
    var vel = velAt(BK, n), sp = Math.abs(vel);
    if (!(sp > 0)) { return base; }
    var e = clamp(num(p.elasticity, 55), 0, 95) / 100, T1 = Math.max(num(p.time, 0.3), 0.02), nb = Math.max(Math.round(num(p.bounces, 3)), 1);
    var Hh = sp * e, G = 2 * Hh / T1, T = t - BK[n - 1][0], c = 0, du = T1, i = 1;
    while (T > c + du && i < nb) { c += du; Hh *= e; du *= e; i++; }
    if (T > c + du || Hh <= 0) { return base; }
    var x = T - c, off = x * (Hh - G * x / 2);
    return base - vel * (off / sp);
  }
  P.bounceKeys = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, Y = function (v) { return 30 + v * 0.17; }, cx = 320;
      g.strokeStyle = 'rgba(196,181,253,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 120, Y(800) + 24); g.lineTo(cx + 120, Y(800) + 24); g.stroke();
      diamond(g, cx + 150, Y(0), 6, C.pink); diamond(g, cx + 150, Y(800), 6, C.pink);
      ghost(g, cx, Y(keyed(BK, env.t)), 48, true);
      puck(g, env, cx, Y(bounceVal(p, env.t)), { size: 48, ball: true });
      graph(g, { x: 50, y: 210, w: 540, h: 110 }, { t0: 0, t1: 3, f: function (tt) { return -bounceVal(p, tt); }, ghost: function (tt) { return -keyed(BK, tt); },
        keys: BK.map(function (k) { return [k[0], -k[1]]; }), t: env.t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };

  // ------------------------------------------------------------------ Elastic End (the host's expression, on one number with eased keys)
  var EK = [[0.3, 0], [1.1, 420], [1.9, 1000]];
  function eeKey(t) { return keyed(EK, t, smooth); }
  // what key k (counted from 1) changes at time t, or null: the same steps as the host's sfEnd
  function eeEnd(p, k, t, s0) {
    var ty = p.style === 'bounce' ? 2 : 1, ns = clamp(Math.round(num(p.swings, 2)), 1, 20), du = Math.max(num(p.duration, 0.8), 0.02);
    var dd = 1 - clamp(num(p.decay, 50), 0, 100) / 100, on = p.timing === 'on';
    var t0 = EK[k - 2][0], t1 = EK[k - 1][0], dT = t1 - t0, Dd = du, A = EK[k - 2][1], B = EK[k - 1][1], L = Math.abs(B - A);
    if (!(dT > 0) || !(L > 1e-6)) { return null; }
    if ((on ? t < t0 : t < t0 + 0.2 * dT) || t > t1 + du + 2 * dT) { return null; }
    if (on) { Dd = Math.min(du, 0.6 * dT); }
    var e = Math.min(FD / 4, dT / 40);
    if (Math.abs(B - eeKey(t1 - e)) > 0.5 * L) { return null; }
    var dir = B - eeKey(t1 - 0.1 * dT);
    dir = Math.abs(dir) > L * 1e-4 ? (dir > 0 ? 1 : -1) : (B > A ? 1 : -1);
    var a0 = t0 + 0.2 * dT, st = 0.55 * dT / 12, p0 = eeKey(a0) * dir, sv = [], sp = -1, j = 0, i, p1, dn, dj = 0;
    for (i = 0; i < 12; i++) { p1 = eeKey(a0 + (i + 1) * st) * dir; sv.push(p1 - p0); if (p1 - p0 >= 0.995 * sp) { sp = Math.max(sp, p1 - p0); j = i; } p0 = p1; }
    if (j > 0 && j < 11) { dn = sv[j - 1] - 2 * sv[j] + sv[j + 1]; if (dn < -1e-9 * L) { dj = clamp(0.5 * (sv[j - 1] - sv[j + 1]) / dn, -0.5, 0.5); } }
    var ts = a0 + (j + 0.5 + dj) * st, mu = (ts - t0) / dT;
    var us = (eeKey(ts) - B) * dir, ws = (eeKey(ts + e) - eeKey(ts - e)) * dir / (2 * e);
    if (!(us < -1e-4 * L)) { return null; }
    ws = Math.max(ws, 0.05 * L / dT);
    var P = s0 * L, q = Math.sqrt(dd), tpN = Dd / (2 * ns + 1), lam = dT, g, lo, hi, it;
    var Sx = on ? 0.6 * dT : Dd + 1.5 * dT, Tx = on ? 0.6 * Sx : 0.6 * (Dd + dT);
    // nothing in the settle moves faster than three times the keys' own speed: it takes longer instead, up to
    // Sx, and the last swings that still do not fit are left out (as in After Effects)
    function geo(lm) {
      var w = ws * dT / lm, V = 3 * ws, m, tp = 0, T1 = 0, hh = 0, S, nn, Tq, hm;
      if (ty === 2) {
        for (nn = ns; nn >= 1; nn--) {
          Tq = (q < 0.999999) ? (1 - q) / (1 - Math.pow(q, nn)) : 1 / nn;
          T1 = Math.max(4 * P / V, Dd * Tq); if (nn === 1 || T1 / Tq <= Sx) { break; }
        }
        T1 = Math.min(T1, Sx * Tq); m = clamp(4 * P / T1, w, Math.min(1.6 * w, Math.max(w, V))); S = T1 / Tq;
      } else {
        m = clamp(Math.PI * P / (2 * tpN), 0.6 * w, 1.6 * w); tp = Math.PI * P / (2 * m);
        if (tp > 0.6 * Dd) { tp = 0.6 * Dd; m = Math.PI * P / (2 * tp); }
        if (m > V) { tp = Math.min(Math.PI * P / (2 * V), Tx); m = Math.PI * P / (2 * tp); }
        hm = Math.PI * P / (2 * Math.max(V, m));
        for (nn = ns; nn >= 1; nn--) {
          hh = Math.max((Math.max(Dd, tp / 0.6) - tp) / nn, hm * (nn > 1 ? 1 + dd : 1)); if (nn === 1 || tp + nn * hh <= Sx) { break; }
        }
        hh = Math.min(hh, (Sx - tp) / nn); S = tp + nn * hh;
      }
      var Ta = -2 * us / (w + m);
      return { w: w, m: m, tp: tp, T1: T1, hh: hh, n: nn, Ta: Ta, tc: t0 + mu * lm + Ta, S: S };
    }
    g = geo(dT);
    if (on && g.tc + g.S > t1) {
      lo = 0.02 * dT; hi = dT;
      for (it = 0; it < 30; it++) { lam = (lo + hi) / 2; g = geo(lam); if (g.tc + g.S > t1) { hi = lam; } else { lo = lam; } }
      lam = lo; g = geo(lam);
    }
    var base = function (x) { return (lam >= dT || x <= t0) ? eeKey(x) : (x >= t0 + lam ? B : eeKey(t0 + (x - t0) * dT / lam)); };
    var tsl = t0 + mu * lam, x = t - g.tc, y = 0, a, c, Ti, Hi, hh, z, n, Ei, Ej;
    if (t < tsl) { return on ? base(t) - eeKey(t) : null; }
    if (x < 0) {
      a = (t - tsl) / g.Ta;
      y = us + g.Ta * (g.w * a + (g.m - g.w) * (a * a * a - a * a * a * a / 2));
    } else if (x > g.S) {
      if (t >= t1) { return null; }
    } else if (ty === 2) {
      c = 0; Ti = g.T1; Hi = P;
      for (i = 0; i < g.n && Ti > 1e-6; i++) { if (x < c + Ti) { y = -4 * Hi * (x - c) * (Ti - x + c) / (Ti * Ti); break; } c += Ti; Ti *= q; Hi *= dd; }
    } else if (x < g.tp) { y = P * Math.sin(Math.PI * x / (2 * g.tp)); } else {
      hh = g.hh; z = x - g.tp; n = Math.floor(z / hh);
      if (n < g.n) { Ei = P * Math.pow(-dd, n); Ej = (n + 1 < g.n) ? P * Math.pow(-dd, n + 1) : 0; y = Ei + (Ej - Ei) * (1 - Math.cos(Math.PI * (z - n * hh) / hh)) / 2; }
    }
    var nw = B + dir * y;
    return t >= t1 ? nw - B : nw - eeKey(t);
  }
  function eeVal(p, t) {
    var v = eeKey(t), n = keyN(EK, t), s0 = clamp(num(p.strength, 20), 0, 200) / 100, lo, hi, k, c;
    if (!(s0 > 0)) { return v; }
    if (p.keys === 'every') { lo = Math.max(2, n - 8); hi = Math.min(EK.length, n + 1); } else { lo = (n >= EK.length - 1) ? EK.length : 0; hi = lo; }
    for (k = lo; k >= 2 && k <= hi; k++) { c = eeEnd(p, k, t, s0); if (c !== null) { v += c; } }
    return v;
  }
  P.elasticEnd = {
    dur: function () { return 3.6; },
    draw: function (g, env) {
      var p = env.p, ball = p.style === 'bounce', X = function (v) { return 90 + v * 0.38; };
      track(g, X(0), X(1000), 136);
      EK.forEach(function (k, i) { diamond(g, X(k[1]), 136, 6, (p.keys === 'every' || i === EK.length - 1) ? C.pink : 'rgba(244,114,182,.4)'); });
      ghost(g, X(eeKey(env.t)), 92, 56, ball);
      puck(g, env, X(eeVal(p, env.t)), 92, { size: 56, ball: ball });
      graph(g, { x: 50, y: 196, w: 540, h: 124 }, { t0: 0, t1: 3.6, f: function (tt) { return eeVal(p, tt); }, ghost: eeKey, keys: EK, t: env.t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };

  // ------------------------------------------------------------------ Spring (semi-implicit Euler, a quarter frame a step, like the host)
  var SK = [[0.3, 0], [0.55, 1], [1.8, 1], [2.05, 0.25]];
  function springVal(p, t) {
    if (t <= SK[0][0]) { return keyed(SK, t); }
    var w = Math.max(num(p.freq, 2.2), 0.05) * TAU, z = 1 - 0.97 * clamp(num(p.bounce, 45), 0, 100) / 100;
    var k = w * w, dm = 2 * z * w, M = clamp(5 / (z * w), 0.5, 8);
    var T0 = Math.max(SK[0][0], t - M), st = Math.min(Math.max(Math.ceil((t - T0) / (FD / 4)), 1), 1500), h = (t - T0) / st;
    var x = keyed(SK, T0), v = 0;
    for (var i = 1; i <= st; i++) { var ac = (keyed(SK, T0 + i * h) - x) * k - v * dm; v += ac * h; x += v * h; }
    return x;
  }
  var springMemo = memo();
  P.springKeys = {
    dur: function () { return 3.6; },
    draw: function (g, env) {
      var p = env.p, X = function (v) { return 120 + v * 400; };
      var key = num(p.freq, 2.2) + '|' + num(p.bounce, 45), N = 150;
      var tab = springMemo(key, function () { var a = []; for (var i = 0; i <= N; i++) { a.push(springVal(p, 3.6 * i / N)); } return a; });
      var f = function (tt) { var q = clamp(tt / 3.6 * N, 0, N), i0 = Math.floor(q), i1 = Math.min(i0 + 1, N); return tab[i0] + (tab[i1] - tab[i0]) * (q - i0); };
      track(g, X(0), X(1), 136);
      [0, 1, 0.25].forEach(function (v) { diamond(g, X(v), 136, 6, C.pink); });
      ghost(g, X(keyed(SK, env.t)), 92, 56);
      puck(g, env, X(springVal(p, env.t)), 92, { size: 56 });
      graph(g, { x: 50, y: 196, w: 540, h: 124 }, { t0: 0, t1: 3.6, n: N, f: f, ghost: function (tt) { return keyed(SK, tt); }, keys: SK, t: env.t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };

  // ------------------------------------------------------------------ Squash & Stretch (the host's velocity and impact look-back)
  function sqPos(t) {
    var u;
    if (t <= 0.3) { return 300; }
    if (t < 1.0) { u = (t - 0.3) / 0.7; return 300 + 1200 * u * u; }
    if (t <= 1.6) { return 1500; }
    if (t < 2.3) { u = (t - 1.6) / 0.7; return 1500 - 1200 * u * u; }
    return 300;
  }
  function sqVel(t) { return (sqPos(t + FD / 2) - sqPos(t - FD / 2)) / FD; }
  function sqScale(p, t) {
    var am = num(p.stretch, 30) / 100, im = num(p.impact, 40) / 100, ref = Math.max(num(p.speed, 1500), 1);
    var vn = sqVel(t), sx = 1 + am * Math.min(Math.abs(vn) / ref, 1.5), sy = 1;
    if (im > 0) {
      var bx = 0, best = 0;
      for (var j = 1; j <= 8; j++) {
        var dx = Math.max(Math.abs(sqVel(t - j * FD)) - Math.abs(vn), 0) / ref * Math.exp(-j / 3);
        if (dx > best) { best = dx; bx = dx; }
      }
      bx = Math.min(bx, 1.5);
      sx = sx / (1 + im * bx); sy = sy * (1 + im * bx);
    }
    var q = Math.sqrt(sx * sy);
    return [sx / q, sy / q];
  }
  P.squashStretch = {
    dur: function () { return 2.9; },
    draw: function (g, env) {
      var p = env.p, s = sqScale(p, env.t), x = sqPos(env.t) / 3, y = 100;
      g.strokeStyle = 'rgba(196,181,253,.3)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(100 - 34, 50); g.lineTo(100 - 34, 150); g.moveTo(500 + 34, 50); g.lineTo(500 + 34, 150); g.stroke();
      ghost(g, x, y, 64, true);
      puck(g, env, x, y, { size: 64, ball: true, sx: s[0], sy: s[1] });
      graph(g, { x: 50, y: 206, w: 540, h: 114 }, { t0: 0, t1: 2.9, f: function (tt) { return sqScale(p, tt)[0] * 100; }, ghost: function (tt) { return sqScale(p, tt)[1] * 100; },
        keys: [[0.3, 100], [1.0, 100], [1.6, 100], [2.3, 100]], t: env.t, label: tr(env, 'SCALE  X ━  Y ┅', 'الحجم  X ━  Y ┅') });
    }
  };

  // ------------------------------------------------------------------ Stop Motion
  function smPos(t) { var u = smooth(clamp((t - 0.3) / 2, 0, 1)); return [140 + 360 * u, 120 - Math.sin(Math.PI * u) * 60, u * 1.4]; }
  function smVal(p, t) {
    var f = Math.max(num(p.fps, 8), 0.5), stp = Math.floor(t * f + 1e-4), held = smPos(stp / f), wb = num(p.wobble, 0) / 100;
    if (wb > 0) {
      var prev = smPos((stp - 1) / f), j = wb * 0.5 * Math.hypot(held[0] - prev[0], held[1] - prev[1]);
      held = [held[0] + (V.rnd(stp * 7.13) * 2 - 1) * j, held[1] + (V.rnd(stp * 3.71 + 9) * 2 - 1) * j, held[2]];
    }
    return held;
  }
  P.stopMotion = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, sm = smPos(env.t), st = smVal(p, env.t), i;
      g.save();
      g.strokeStyle = 'rgba(196,181,253,.22)'; g.lineWidth = 2; g.setLineDash([3, 5]);
      g.beginPath(); for (i = 0; i <= 40; i++) { var q = smPos(0.3 + 2 * i / 40); if (i) { g.lineTo(q[0], q[1]); } else { g.moveTo(q[0], q[1]); } } g.stroke();
      g.restore();
      ghost(g, sm[0], sm[1], 52);
      puck(g, env, st[0], st[1], { size: 52, rot: st[2] });
      graph(g, { x: 50, y: 206, w: 540, h: 114 }, { t0: 0, t1: 3, n: 240, f: function (tt) { return smVal(p, tt)[0]; }, ghost: function (tt) { return smPos(tt)[0]; },
        keys: [[0.3, 140], [2.3, 500]], t: env.t, label: tr(env, 'POSITION X', 'الموضع X') });
    }
  };

  // ------------------------------------------------------------------ timing tools: a lane before and after
  // the sample keys of the timing previews: [time, value] with an S curve between them
  var TK = [[0.3, 0], [0.9, 1], [1.5, 0.45]];
  function laneVal(K, t, ease) { return keyed(K, t, ease || function (u) { return easeIO(u); }); }
  function laneObjects(g, env, before, after, t, ease, labels) {
    var X = function (v) { return 150 + v * 360; };
    text(g, labels[0], 40, 62, { color: C.faint, size: 9 });
    text(g, labels[1], 40, 140, { color: C.v2, size: 9 });
    track(g, X(0), X(1), 86); track(g, X(0), X(1), 164);
    puck(g, env, X(laneVal(before, t, ease)), 62, { size: 40, alpha: 0.45 });
    puck(g, env, X(laneVal(after, t, ease)), 140, { size: 40 });
  }
  function laneRows(before, after) {
    return [{ keys: before.map(function (k) { return { t: k[0], c: 'rgba(240,171,252,.45)' }; }) }, { keys: after.map(function (k) { return { t: k[0] }; }) }];
  }
  function retimed(p) {
    var a = clamp(num(p.amount, 50), 10, 400) / 100, first = TK[0][0], last = TK[TK.length - 1][0], ph = 1.1, pv;
    pv = p.pivot === 'last' ? last : (p.pivot === 'playhead' ? ph : (p.pivot === 'center' ? (first + last) / 2 : first));
    return TK.map(function (k) { return [pv + (k[0] - pv) * a, k[1]]; });
  }
  P.retime = {
    dur: function (p) { var r = retimed(p); return Math.max(2.4, r[r.length - 1][0] + 0.8, TK[TK.length - 1][0] + 0.8); },
    draw: function (g, env) {
      var p = env.p, r = retimed(p), d = P.retime.dur(p), lab = [tr(env, 'BEFORE', 'قبل'), tr(env, 'AFTER', 'بعد')];
      var t = env.t, off = Math.min(0, r[0][0]);
      laneObjects(g, env, TK, r, t, null, lab);
      timeline(g, { x: 60, y: 222, w: 520, h: 84 }, laneRows(TK, r), off - 0.1, d, t, { line: p.pivot === 'playhead' ? 1.1 : undefined });
    }
  };
  P.reverseKeys = {
    dur: function () { return 2.4; },
    draw: function (g, env) {
      var before = [[0.3, 0], [1.5, 1]], after = [[0.3, 1], [1.5, 0]];
      // the curve plays backwards too: fast-then-slow becomes slow-then-fast
      var easeB = function (u) { return 1 - Math.pow(1 - u, 3); };
      var X = function (v) { return 150 + v * 360; }, t = env.t;
      text(g, tr(env, 'BEFORE', 'قبل'), 40, 62, { size: 9 }); text(g, tr(env, 'AFTER', 'بعد'), 40, 140, { size: 9, color: C.v2 });
      track(g, X(0), X(1), 86); track(g, X(0), X(1), 164);
      puck(g, env, X(keyed(before, t, easeB)), 62, { size: 40, alpha: 0.45 });
      puck(g, env, X(keyed(before, 1.8 - t, easeB)), 140, { size: 40 });
      timeline(g, { x: 60, y: 222, w: 520, h: 84 }, [
        { keys: before.map(function (k) { return { t: k[0], c: 'rgba(240,171,252,.45)' }; }) },
        { keys: after.map(function (k) { return { t: k[0] }; }) }], 0, 2.4, t);
    }
  };
  function mirrored(p) {
    var hold = Math.max(num(p.hold, 15), 0) * FD, go = [[0.3, 0], [0.9, 1]], back = [[0.9 + hold, 1], [1.5 + hold, 0]];
    return { go: go, back: back, hold: hold };
  }
  P.mirrorKeys = {
    dur: function (p) { return mirrored(p).hold + 2.2; },
    draw: function (g, env) {
      var m = mirrored(env.p), t = env.t, all = m.go.concat(m.back), X = function (v) { return 150 + v * 360; };
      var val = function (tt) { return keyed(all, tt, function (u) { return easeIO(u); }); };
      track(g, X(0), X(1), 136);
      puck(g, env, X(val(t)), 92, { size: 56 });
      var d = m.hold + 2.2;
      graph(g, { x: 50, y: 200, w: 540, h: 118 }, { t0: 0, t1: d, f: val, keys: m.go.map(function (k) { return [k[0], k[1]]; }).concat(m.back.map(function (k) { return [k[0], k[1], C.v2]; })),
        band: m.hold > 0 ? [0.9, 0.9 + m.hold] : null, t: t, label: tr(env, 'VALUE', 'القيمة') });
    }
  };

  // ------------------------------------------------------------------ Stagger / Randomize: five layers
  var NL = 5;
  function staggerOffsets(p) {
    var n = NL, step = num(p.offset, 4) * FD, ord = [], i;
    for (i = 0; i < n; i++) { ord.push({ k: i, r: V.rnd(num(p.seed, 7) * 31.7 + i * 7.3) }); }
    if (p.order === 'bottom') { ord.reverse(); } else if (p.order === 'random') { ord.sort(function (a, b) { return a.r - b.r; }); }
    var mid = (n - 1) / 2, out = [];
    for (i = 0; i < n; i++) {
      var rank = p.order === 'center' ? Math.abs(ord[i].k - mid) * 2 : i, u = rank / (n - 1);
      if (p.spacing === 'in') { u = u * u; } else if (p.spacing === 'out') { u = 1 - (1 - u) * (1 - u); }
      out[ord[i].k] = step * (n - 1) * u;
    }
    return out;
  }
  function rowsScene(g, env, starts, ends, vals, t, t1) {
    var top = 34, rh = 34, i;
    for (i = 0; i < NL; i++) {
      var y = top + rh * i + rh / 2, v = vals(i, t);
      track(g, 70, 300, y + 12);
      V.rr(g, 70 + v * 190, y - 11, 40, 22, 8);
      g.fillStyle = V.vgrad(g, 70, y - 11, 110, y + 11, '#7c3aed', '#c4b5fd'); g.fill();
    }
    var rows = [];
    for (i = 0; i < NL; i++) { rows.push({ keys: [{ t: starts[i] }, { t: ends[i] }] }); }
    timeline(g, { x: 350, y: top, w: 250, h: rh * NL }, rows, 0, t1, t);
  }
  P.staggerKeys = {
    dur: function (p) { var o = staggerOffsets(p), lo = Math.min.apply(null, o), hi = Math.max.apply(null, o); return 0.3 + (hi - lo) + 0.5 + 0.9; },
    draw: function (g, env) {
      var p = env.p, o = staggerOffsets(p), lo = Math.min.apply(null, o), d = P.staggerKeys.dur(p), starts = [], ends = [];
      for (var i = 0; i < NL; i++) { starts.push(0.3 + o[i] - lo); ends.push(0.8 + o[i] - lo); }
      rowsScene(g, env, starts, ends, function (k, tt) { return easeIO(clamp((tt - starts[k]) / 0.5, 0, 1)); }, env.t, d);
      graphNote(g, env, tr(env, 'one after another', 'واحدة بعد الأخرى'));
    }
  };
  function graphNote(g, env, s) { text(g, s, 320, 228, { align: 'center', size: 10, color: C.faint }); }
  function randomized(p) {
    var tj = Math.max(num(p.time, 4), 0) * FD, vj = Math.max(num(p.value, 0), 0) / 100, seed = num(p.seed, 7), out = [], i;
    for (i = 0; i < NL; i++) {
      var r1 = V.rnd(seed * 13.1 + i * 3.7) * 2 - 1, r2 = V.rnd(seed * 5.3 + i * 11.9) * 2 - 1, r3 = V.rnd(seed * 2.9 + i * 17.3) * 2 - 1;
      var a = 0.4 + r1 * tj, b = 1.0 + (p.mode === 'key' ? r2 * Math.min(tj, 0.27) : r1 * tj);
      out.push({ a: a, b: b, end: clamp(1 + r3 * vj, 0, 1.6) });
    }
    return out;
  }
  P.randomKeys = {
    dur: function () { return 2.6; },
    draw: function (g, env) {
      var R = randomized(env.p), starts = R.map(function (r) { return r.a; }), ends = R.map(function (r) { return r.b; });
      rowsScene(g, env, starts, ends, function (k, tt) { return easeIO(clamp((tt - R[k].a) / Math.max(R[k].b - R[k].a, 0.05), 0, 1)) * R[k].end; }, env.t, 2.6);
      graphNote(g, env, tr(env, 'same animation, organic timing', 'نفس الحركة بتوقيت طبيعي'));
    }
  };

  // ------------------------------------------------------------------ Align Keys: four layers line up
  var AL = [{ bar: [0.2, 2.6], k: [0.5, 1.0] }, { bar: [0.6, 3.2], k: [1.3, 1.6, 2.1] }, { bar: [0.1, 2.2], k: [0.9, 1.4] }, { bar: [0.9, 3.4], k: [2.2, 2.7] }];
  P.alignKeys = {
    dur: function () { return 3.4; },
    draw: function (g, env) {
      var p = env.p, ph = 1.7, last = p.edge === 'last', mix = smooth(clamp((env.t - 0.9) / 0.6, 0, 1)), rows = [];
      var target = function (r) { return p.to === 'in' ? r.bar[0] : (p.to === 'out' ? r.bar[1] : (p.to === 'zero' ? 0 : ph)); };
      AL.forEach(function (r) {
        var from = last ? r.k[r.k.length - 1] : r.k[0], dt = target(r) - from;
        rows.push({ bar: r.bar, keys: r.k.map(function (k) { return { t: k + dt * mix }; }) });
      });
      timeline(g, { x: 70, y: 46, w: 500, h: 240 }, rows, 0, 3.6, null, { line: p.to === 'in' || p.to === 'out' ? undefined : (p.to === 'zero' ? 0 : ph) });
      text(g, mix < 0.5 ? tr(env, 'BEFORE', 'قبل') : tr(env, 'AFTER', 'بعد'), 320, 318, { align: 'center', size: 10, color: mix < 0.5 ? C.faint : C.v2 });
    }
  };

  // ------------------------------------------------------------------ Bake Keys / Simplify Keys
  function wig(t) { return 0.5 + 0.28 * Math.sin(t * 2.3) + 0.12 * Math.sin(t * 5.7 + 1) + 0.05 * Math.sin(t * 11.3 + 2); }
  // Ramer-Douglas-Peucker on [t, v] points; tol in value units
  function rdp(pts, tol) {
    if (pts.length < 3) { return pts.slice(); }
    var keep = [0, pts.length - 1], stack = [[0, pts.length - 1]];
    while (stack.length) {
      var s = stack.pop(), a = pts[s[0]], b = pts[s[1]], best = -1, bi = -1;
      for (var i = s[0] + 1; i < s[1]; i++) {
        var v = a[1] + (b[1] - a[1]) * (pts[i][0] - a[0]) / ((b[0] - a[0]) || 1), d = Math.abs(pts[i][1] - v);
        if (d > best) { best = d; bi = i; }
      }
      if (best > tol) { keep.push(bi); stack.push([s[0], bi], [bi, s[1]]); }
    }
    keep.sort(function (x, y) { return x - y; });
    return keep.map(function (k) { return pts[k]; });
  }
  P.bakeKeys = {
    dur: function () { return 3.6; },
    draw: function (g, env) {
      var p = env.p, step = Math.max(Math.round(num(p.step, 1)), 1), ra = p.range === 'comp' ? [0, 3.6] : (p.range === 'layer' ? [0.3, 3.3] : [0.7, 2.9]);
      var sweep = ra[0] + (ra[1] - ra[0]) * clamp(env.t / 2.6, 0, 1), pts = [], t;
      for (t = ra[0]; t <= ra[1] + 1e-6; t += step * FD) { pts.push([t, wig(t)]); }
      if (p.simplify) { pts = rdp(pts, clamp(num(p.tolerance, 0.5), 0.05, 10) / 100 * 1.2); }
      var shown = pts.filter(function (q) { return q[0] <= sweep + 1e-6; });
      var R = { x: 50, y: 60, w: 540, h: 200 };
      var M = graph(g, R, { t0: 0, t1: 3.6, lo: 0, hi: 1, f: wig, band: ra, t: sweep, label: tr(env, 'EXPRESSION → KEYFRAMES', 'التعبير ← مفاتيح') });
      shown.forEach(function (q) { diamond(g, M.X(q[0]), M.Y(q[1]), 3.6, C.pink); });
      text(g, shown.length + ' ' + tr(env, 'keys', 'مفتاح'), 320, 300, { align: 'center', size: 11, color: C.v2 });
    }
  };
  function noisyKeys() { var a = []; for (var i = 0; i <= 54; i++) { var t = 0.3 + i * 2 * FD; a.push([t, wig(t) + (V.rnd(i * 3.1) - 0.5) * 0.012]); } return a; }
  var NOISY = noisyKeys();
  P.reduceKeys = {
    dur: function () { return 3.2; },
    draw: function (g, env) {
      var p = env.p, tol = clamp(num(p.tolerance, 2), 0.1, 20) / 100, kept = rdp(NOISY, tol * 0.9), fade = smooth(clamp((env.t - 1) / 0.7, 0, 1));
      var keptSet = {};
      kept.forEach(function (q) { keptSet[q[0].toFixed(4)] = 1; });
      var R = { x: 50, y: 60, w: 540, h: 200 };
      var M = graph(g, R, { t0: 0, t1: 4.2, lo: 0, hi: 1, f: function (tt) { return fade < 1 ? keyed(NOISY, tt) : keyed(kept, tt, p.smooth ? function (u) { return easeIO(u) * 0.5 + u * 0.5; } : null); },
        label: tr(env, 'KEYFRAMES', 'المفاتيح') });
      NOISY.forEach(function (q) {
        var on = keptSet[q[0].toFixed(4)];
        g.save(); g.globalAlpha = on ? 1 : 1 - fade;
        diamond(g, M.X(q[0]), M.Y(q[1]), on ? 4.2 : 3.4, on ? C.pink : 'rgba(240,171,252,.8)');
        g.restore();
      });
      var n = Math.round(NOISY.length + (kept.length - NOISY.length) * fade);
      text(g, NOISY.length + ' → ' + n + ' ' + tr(env, 'keys', 'مفتاح'), 320, 300, { align: 'center', size: 11, color: C.v2 });
    }
  };

  // ------------------------------------------------------------------ Key Type: four Position keys, timed and shaped the chosen way
  var KT = [[0.35, 150, 178], [1.1, 290, 72], [1.9, 425, 168], [2.6, 520, 80]];
  // roving keys: the middle ones spread out so the speed is even along the path
  function ktTimes(kind) {
    if (kind !== 'rove') { return KT.map(function (k) { return k[0]; }); }
    var len = [0], tot = 0, i;
    for (i = 1; i < KT.length; i++) { tot += Math.hypot(KT[i][1] - KT[i - 1][1], KT[i][2] - KT[i - 1][2]); len.push(tot); }
    return len.map(function (l) { return KT[0][0] + (KT[KT.length - 1][0] - KT[0][0]) * l / tot; });
  }
  // a point on segment i at u: straight lines, or a smooth curve through the keys
  function ktPoint(i, u, curved) {
    var a = KT[i], b = KT[i + 1];
    if (!curved) { return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
    var p0 = KT[Math.max(i - 1, 0)], p3 = KT[Math.min(i + 2, KT.length - 1)], u2 = u * u, u3 = u2 * u, out = [];
    for (var d = 1; d <= 2; d++) {
      var m1 = (b[d] - p0[d]) / 2, m2 = (p3[d] - a[d]) / 2;
      out.push((2 * u3 - 3 * u2 + 1) * a[d] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * b[d] + (u3 - u2) * m2);
    }
    return out;
  }
  function ktAt(kind, t) {
    var T = ktTimes(kind), n = KT.length, curved = kind !== 'straight', i;
    if (t <= T[0]) { return ktPoint(0, 0, curved); }
    if (t >= T[n - 1]) { return ktPoint(n - 2, 1, curved); }
    for (i = 1; i < n; i++) { if (t <= T[i]) { break; } }
    var u = (t - T[i - 1]) / (T[i] - T[i - 1]);
    if (kind === 'hold') { u = 0; } else if (kind === 'bezier') { u = smooth(u); }
    return ktPoint(i - 1, u, curved);
  }
  P.keyType = {
    dur: function () { return 3.2; },
    draw: function (g, env) {
      var kind = env.p.kind || 'auto', t = env.t, curved = kind !== 'straight', T = ktTimes(kind), i, k;
      g.save();
      g.strokeStyle = 'rgba(196,181,253,.3)'; g.lineWidth = 2; g.setLineDash([3, 5]);
      g.beginPath();
      for (i = 0; i < KT.length - 1; i++) {
        for (k = 0; k <= 24; k++) { var q = ktPoint(i, k / 24, curved); if (i === 0 && k === 0) { g.moveTo(q[0], q[1]); } else { g.lineTo(q[0], q[1]); } }
      }
      g.stroke();
      g.restore();
      KT.forEach(function (kk) { if (kind === 'hold') { holdKey(g, kk[1], kk[2], 5, C.pink); } else { diamond(g, kk[1], kk[2], 6, C.pink); } });
      var o = ktAt(kind, t);
      puck(g, env, o[0], o[1], { size: 40 });
      graph(g, { x: 50, y: 218, w: 540, h: 100 }, { t0: 0, t1: 3.2, lo: 120, hi: 550, n: 240, f: function (tt) { return ktAt(kind, tt)[0]; },
        keys: KT.map(function (kk, j) { return [T[j], kk[1], kind === 'hold' ? 'hold' : undefined]; }), t: t, label: tr(env, 'POSITION X', 'الموضع X') });
    }
  };
})();
