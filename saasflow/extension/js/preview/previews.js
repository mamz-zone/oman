/* SaaSFlow preview - one live preview per tool.
 * Each preview ports the math of the rig the host script builds in After Effects (same easing curves,
 * timing, styles and order) onto the 640 x 360 stage. A preview is { dur(p, env), draw(g, env) } plus,
 * where it helps, handles() for draggable points and setupTime() for the frame shown while dragging.
 * Distances in comp pixels are scaled by env.k (comp -> stage); text effects scale with the text (kt). */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var V = SF.pv, W = V.W, H = V.H, C = V.C;
  var E = V.E, Ei = V.Ei, clamp = V.clamp, mix = V.mix, smooth = V.smooth, rnd = V.rnd, num = V.num;
  var P = {};
  var TAU = Math.PI * 2;

  // ------------------------------------------------------------------ shared
  // a clip drawn for Premiere Pro (V.ro().cut) has no lead in or tail, and its length (V.ro().len) sets the hold:
  // cutT(lead or tail), holdT(the preview's hold, the time the moves take)
  function cutT(v) { return V.ro().cut ? 0 : v; }
  function holdT(v, used) { var R = V.ro(); return R.cut && R.len > 0 ? Math.max(R.len - used, 0) : v; }
  // virtual layer timeline for In / Out / In-and-Out rigs; span = time one pass takes
  function timeline(mode, span, o) {
    o = o || {};
    var lead = cutT(o.lead === undefined ? 0.35 : o.lead), tail = cutT(o.tail === undefined ? 0.45 : o.tail);
    var hold = holdT(o.hold === undefined ? 1.3 : o.hold, (mode === 'inout' ? 2 : 1) * span);
    if (mode === 'out') { var out1 = lead + hold + span; return { t0: lead, out: out1, dur: out1 + tail }; }
    if (mode === 'inout') { var out2 = lead + span + hold + span; return { t0: lead, out: out2, dur: out2 + tail }; }
    return { t0: lead, out: lead + span + hold, dur: lead + span + hold };
  }
  function TB(g, env, split, o) {
    var opts = { split: split || 'letters' };
    if (o) { for (var k in o) { if (o.hasOwnProperty(k)) { opts[k] = o[k]; } } }
    return V.textBlock(g, env.text, opts);
  }
  // comp text is assumed ~4.7% of the comp width (90 px in 1920): text-relative distances scale with it
  function ktOf(b, env) { return b.size / (0.047 * env.compW); }
  function drawLines(g, b, color) {
    g.save();
    g.font = b.font; g.fillStyle = color || V.ink(); g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.direction = b.rtl ? 'rtl' : 'ltr';
    b.lines.forEach(function (ln) { g.fillText(ln.s, ln.x + ln.w / 2, ln.cy + b.size * 0.36); });
    g.restore();
  }
  // the layer a tool acts on: the selected text, or a UI card
  var CARD = { x: W / 2 - 165, y: H / 2 - 95, w: 330, h: 190 };
  function target(g, env, o) {
    if (env.target === 'text') {
      var b = TB(g, env, 'letters', o && o.text);
      return { text: true, b: b, rect: b.rect, cx: b.rect.x + b.rect.w / 2, cy: b.rect.y + b.rect.h / 2, scale: ktOf(b, env) };
    }
    var R = (o && o.card) || CARD;
    return { text: false, rect: R, cx: R.x + R.w / 2, cy: R.y + R.h / 2, scale: 0.5 };
  }
  function drawTarget(x, env, T, color) {
    if (T.text) { drawLines(x, T.b, color); return; }
    V.card(x, T.rect.x, T.rect.y, T.rect.w, T.rect.h, { kind: 'hero', title: env.text, px: env.px });
  }
  // draws fn() as one layer with a transform about (cx, cy): {dx, dy, s | sx, sy, rot, a, blur}
  function asLayer(g, env, cx, cy, tf, fn) {
    var a = tf.a === undefined ? 1 : tf.a;
    var sx = tf.sx === undefined ? (tf.s === undefined ? 1 : tf.s) : tf.sx;
    var sy = tf.sy === undefined ? (tf.s === undefined ? 1 : tf.s) : tf.sy;
    if (a <= 0.004 || Math.abs(sx) < 0.002 || Math.abs(sy) < 0.002) { return; }
    var direct = a >= 0.999 && !(tf.blur > 0.2);
    var x = direct ? g : env.layer();
    x.save();
    x.translate(cx + (tf.dx || 0), cy + (tf.dy || 0));
    if (tf.rot) { x.rotate(tf.rot * Math.PI / 180); }
    if (sx !== 1 || sy !== 1) { x.scale(sx, sy); }
    x.translate(-cx, -cy);
    fn(x);
    x.restore();
    if (!direct) { env.blit(g, x, { a: a, blur: tf.blur }); }
  }
  function E01(t, d, m) { return E(clamp(t / Math.max(d, 0.001), 0, 1), m); }
  function dirOf(v, env) { return (v && v !== 'auto') ? v : ((env.target === 'text' && env.rtl) ? 'rtl' : 'ltr'); }
  // little layer bar under a preview: shows where the layer starts and ends, and the playhead
  function layerBar(g, env, tin, tout, ramps) {
    var x0 = 40, x1 = W - 40, y = H - 18, dur = env.dur;
    function X(t) { return x0 + (x1 - x0) * clamp(t / dur, 0, 1); }
    g.save();
    V.rr(g, x0, y - 3, x1 - x0, 6, 3); g.fillStyle = 'rgba(196,181,253,.10)'; g.fill();
    V.rr(g, X(tin), y - 3, Math.max(X(tout) - X(tin), 2), 6, 3); g.fillStyle = V.vgrad(g, x0, 0, x1, 0, 'rgba(124,58,237,.75)', 'rgba(196,181,253,.75)'); g.fill();
    (ramps || []).forEach(function (r) { V.rr(g, X(r[0]), y - 3, Math.max(X(r[1]) - X(r[0]), 1), 6, 3); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill(); });
    g.fillStyle = '#fff'; g.fillRect(X(env.t) - 0.75, y - 7, 1.5, 14);
    g.restore();
  }

  // ------------------------------------------------------------------ TEXT
  function textAnimTimes(p, N) {
    var G = Math.max(num(p.delay, 0.04), 0), D = Math.max(num(p.duration, 0.7), 0.001);
    var M = Math.max(N - 1, 0);
    if (p.order === 'center' || p.order === 'edges') { M = M / 2; }
    var span = M * G + D, T = timeline(p.mode, span);
    T.G = G; T.D = D; T.M = M; T.t1 = T.out - span;
    return T;
  }
  P.textAnim = {
    dur: function (p, env) { return textAnimTimes(p, TB(env.g, env, p.split).units.length).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, b = TB(g, env, p.split), N = b.units.length, T = textAnimTimes(p, N), kt = ktOf(b, env);
      var M0 = Math.max(N - 1, 0), amt = num(p.amount, 40), blur = Math.max(num(p.blur, 5), 0);
      b.units.forEach(function (u, i) {
        var I = i;
        if (p.order === 'backward') { I = M0 - i; }
        else if (p.order === 'center') { I = Math.abs(i - M0 / 2); }
        else if (p.order === 'edges') { I = M0 / 2 - Math.abs(i - M0 / 2); }
        else if (p.order === 'random') { I = rnd(i * 13 + 7) * M0; }
        var aIn = 1 - E(clamp((t - T.t0 - I * T.G) / T.D, 0, 1), p.easing);
        var aOut = Ei(clamp((t - T.t1 - I * T.G) / T.D, 0, 1), p.easing);
        var a = p.mode === 'in' ? aIn : (p.mode === 'out' ? aOut : (t < T.t1 ? aIn : aOut));
        var A = amt * kt, dx = 0, dy = 0, s = 1, rot = 0;
        switch (p.style) {
          case 'rise': case 'elastic': dy = A; break;
          case 'drop': dy = -A; break;
          case 'left': dx = -A; break;
          case 'right': dx = A; break;
          case 'rotateIn': dy = 0.6 * A; rot = 75; break;
          case 'scaleUp': case 'pop': s = 0; break;
          case 'zoom': s = 2.6; break;
          case 'blurIn': s = 1.25; break;
          case 'spread': dx = (u.vis - (N - 1) / 2) * (amt / 1000) * b.size * 4; break;
          default: break;
        }
        V.drawUnit(g, u, b, { dx: dx * a, dy: dy * a, s: 1 + (s - 1) * a, rot: rot * a, a: 1 - a, blur: blur * kt * 0.5 * a });
      });
    }
  };

  function typingSched(p, src) {
    var unit = p.unit === 'words' ? 'words' : 'chars', sp = Math.max(num(p.speed, 15), 0.1), hu = clamp(num(p.humanize, 30) / 100, 0, 1);
    var L = src.length, cuts = [], k;
    if (unit === 'words') {
      for (k = 0; k < L; k++) { var ch = src.charAt(k); if (ch === ' ' || ch === '\r' || ch === '\n') { cuts.push(k + 1); } }
      if (!cuts.length || cuts[cuts.length - 1] !== L) { cuts.push(L); }
    } else { for (k = 1; k <= L; k++) { cuts.push(k); } }
    var durs = [], tot = 0;
    cuts.forEach(function (c, j) {
      var d = ((unit === 'words' ? 4 : 1) / sp) * (1 + hu * 0.8 * (rnd(j * 17 + 3) * 2 - 1));
      var lc = src.charAt(c - 1);
      if (hu > 0 && ' .,،!?؟'.indexOf(lc) >= 0) { d = d * (1 + hu); }
      d = Math.max(d, 0.004);
      durs.push(d); tot += d;
    });
    return { cuts: cuts, durs: durs, tot: tot };
  }
  function typingTimes(p, src) {
    var S = typingSched(p, src), lead = cutT(0.35), del = S.tot * 0.45, tail = cutT(0.7), r = { S: S, t0: lead };
    if (p.mode === 'out') { r.tOut = holdT(1.0, del); r.dur = r.tOut + del + tail; }
    else if (p.mode === 'inout') { r.tOut = lead + S.tot + holdT(1.4, S.tot + del); r.dur = r.tOut + del + tail; }
    else { r.tOut = Infinity; r.dur = lead + S.tot + holdT(1.7, S.tot); }
    return r;
  }
  P.typing = {
    dur: function (p, env) { return typingTimes(p, TB(env.g, env, 'lines').text).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, b = TB(g, env, 'lines'), src = b.text, R = typingTimes(p, src), S = R.S, U = S.cuts.length;
      function count(el, f) {
        if (el <= 0) { return 0; }
        var acc = 0;
        for (var j = 0; j < U; j++) { acc += S.durs[j] * f; if (acc > el) { return j; } }
        return U;
      }
      var n, busy;
      if (p.mode === 'in' || (p.mode === 'inout' && t < R.tOut)) { n = count(t - R.t0, 1); busy = t >= R.t0 && n < U; }
      else { n = U - count(t - R.tOut, 0.45); busy = t >= R.tOut && n > 0; }
      var cut = n <= 0 ? 0 : S.cuts[Math.min(n, U) - 1];
      var cur = p.cursor === 'bar' ? '|' : (p.cursor === 'underscore' ? '_' : '');
      var bl = Math.max(num(p.blink, 2), 0), show = true;
      if (!busy && bl > 0) { show = Math.floor(t * bl * 2) % 2 === 0; }
      var lines = (src.substr(0, cut) + (show ? cur : '')).split('\n');
      g.save();
      g.font = b.font; g.fillStyle = V.ink(); g.textBaseline = 'alphabetic'; g.direction = b.rtl ? 'rtl' : 'ltr'; g.textAlign = 'start';
      lines.forEach(function (ln, li) { if (b.lines[li]) { g.fillText(ln, b.rtl ? b.x + b.w : b.x, b.lines[li].cy + b.size * 0.36); } });
      g.restore();
    }
  };

  function explodeTimes(p, N) {
    var du = Math.max(num(p.duration, 1.1), 0.001), st = Math.max(num(p.stagger, 0.02), 0), span = du + ((N - 1) / 2) * st;
    if (p.mode === 'in') { return { t0: cutT(0.35), dur: cutT(0.35) + span + holdT(1.4, span), du: du, st: st }; }
    var h = holdT(0.7, span);
    return { t0: h, dur: h + span + cutT(0.6), du: du, st: st };
  }
  P.exploder = {
    dur: function (p, env) { return explodeTimes(p, TB(env.g, env, p.split === 'words' ? 'words' : 'letters').units.length).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, b = TB(g, env, p.split === 'words' ? 'words' : 'letters'), N = b.units.length, T = explodeTimes(p, N), kt = ktOf(b, env);
      var Cn = (N - 1) / 2, S = Math.max(num(p.strength, 320), 1), rn = clamp(num(p.randomness, 60) / 100, 0, 1), G = num(p.gravity, 250);
      var seed = Math.round(num(p.seed, 1)), blur = Math.max(num(p.blur, 8), 0);
      b.units.forEach(function (u, i) {
        var raw = clamp((t - T.t0 - Math.abs(i - Cn) * T.st) / T.du, 0, 1);
        var Pp = p.mode === 'in' ? 1 - E(raw, p.easing) : E(raw, p.easing);
        var sd = i * 31 + seed * 101, rx = rnd(sd) * 2 - 1, ry = rnd(sd + 0.5) * 2 - 1;
        var cx = N > 1 ? (i - Cn) / Math.max(Cn, 0.5) : 0;
        if (b.rtl) { cx = -cx; }
        var dx = cx * (1 - rn) + rx * rn, dy = -0.6 * (1 - rn) * (1 - Math.abs(cx)) + ry * rn;
        var ax = dx * Pp, ay = dy * Pp + (G / S) * Pp * Pp;
        var v = clamp((p.mode === 'in' ? 1 - raw : raw) * 1.4 - 0.4, 0, 1);
        V.drawUnit(g, u, b, {
          dx: ax * num(p.strength, 320) * kt, dy: ay * num(p.strength, 320) * kt,
          rot: num(p.rotation, 180) * (rnd(i * 53 + seed * 7) * 2 - 1) * Pp, s: 1 - 0.6 * v, a: 1 - v, blur: blur * v * kt * 0.5
        });
      });
    }
  };

  function counterText(p, P01) {
    var a = num(p.from, 0), b = num(p.to, 1000), dec = Math.round(clamp(num(p.decimals, 0), 0, 6));
    var v = a + (b - a) * P01, s = Math.abs(v).toFixed(dec), neg = v < 0 && parseFloat(s) !== 0;
    var parts = s.split('.'), ip = parts[0], fp = parts.length > 1 ? parts[1] : '';
    var sep = { comma: ',', space: ' ', dot: '.', none: '' }[p.separator];
    if (sep === undefined) { sep = ','; }
    var ds = p.separator === 'dot' ? ',' : '.';
    if (p.digits === 'arabic') { if (p.separator === 'comma' || p.separator === 'dot') { sep = '٬'; } ds = '٫'; }
    var o = '';
    for (var k = 0; k < ip.length; k++) { if (k > 0 && (ip.length - k) % 3 === 0) { o += sep; } o += ip.charAt(k); }
    var r = (neg ? '-' : '') + o + (dec > 0 ? ds + fp : '');
    if (p.digits === 'arabic') { r = r.replace(/[0-9]/g, function (d) { return String.fromCharCode(1632 + Number(d)); }); }
    return (p.prefix || '') + r + (p.suffix || '');
  }
  P.counter = {
    dur: function (p) { var D = Math.max(num(p.duration, 2), 0.001); return cutT(0.35) + D + holdT(1.5, D); },
    draw: function (g, env) {
      var p = env.p, D = Math.max(num(p.duration, 2), 0.001), P01 = E01(env.t - cutT(0.35), D, p.easing);
      var str = counterText(p, P01), widest = counterText(p, 1).length >= counterText(p, 0).length ? counterText(p, 1) : counterText(p, 0);
      var rtl = V.isRTL((p.prefix || '') + (p.suffix || ''));
      g.save();
      // on a clear frame (Premiere Pro) only the number, at the size, place and colour asked for
      var R = V.ro(), size = V.fs(74), lim = R.maxW || 470, X = W / 2 + R.dx, Y = H / 2 + R.dy;
      g.font = V.font(size, 700, widest);
      var w = g.measureText(widest).width;
      if (w > lim) { size = size * lim / w; }
      var cw = Math.min(560, Math.max(260, Math.min(w, 470) + 90)), ch = size * 1.6 + 46;
      if (env.clean) {
        g.font = V.font(size, 700, str); g.fillStyle = V.ink(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = rtl ? 'rtl' : 'ltr';
        g.fillText(str, X, Y + size * 0.36);
        g.restore();
        return;
      }
      V.card(g, W / 2 - cw / 2, H / 2 - ch / 2, cw, ch, { kind: 'plain', px: env.px, r: 16 });
      g.font = V.font(size, 700, str);
      g.fillStyle = V.vgrad(g, 0, H / 2 - size * 0.5, 0, H / 2 + size * 0.5, '#ffffff', '#ddd6fe');
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = rtl ? 'rtl' : 'ltr';
      g.fillText(str, W / 2, H / 2 + size * 0.36 + 4);
      var bw = cw - 48, by = H / 2 + ch / 2 - 16;
      V.rr(g, W / 2 - bw / 2, by, bw, 4, 2); g.fillStyle = 'rgba(196,181,253,.14)'; g.fill();
      var fx = bw * clamp(P01, 0, 1.1);
      V.rr(g, rtl ? W / 2 + bw / 2 - fx : W / 2 - bw / 2, by, fx, 4, 2); g.fillStyle = V.vgrad(g, W / 2 - bw / 2, 0, W / 2 + bw / 2, 0, '#7c3aed', '#f0abfc'); g.fill();
      g.restore();
    }
  };

  // ------------------------------------------------------------------ ANIMATE
  var SEQ_ELS = [
    { x: 40, y: 32, w: 560, h: 44, kind: 'bar' },
    { x: 40, y: 90, w: 176, h: 98, kind: 'kpi', value: '$48.2k' },
    { x: 232, y: 90, w: 176, h: 98, kind: 'kpi', value: '12,480', accent: C.pink, seed: 2 },
    { x: 424, y: 90, w: 176, h: 98, kind: 'kpi', value: '98.6%', accent: C.blue, seed: 4 },
    { x: 40, y: 202, w: 344, h: 124, kind: 'chart' },
    { x: 400, y: 202, w: 200, h: 124, kind: 'list' }
  ];
  // order of the members, as the host sorts them (layer order = top layer first)
  function memberOrder(els, mode) {
    var idx = els.map(function (e, i) { return i; });
    if (mode === 'reverse') { return idx.reverse(); }
    if (mode === 'random') { return idx.map(function (i) { return { i: i, r: rnd(i * 7.31 + 3) }; }).sort(function (a, b) { return a.r - b.r; }).map(function (o) { return o.i; }); }
    if (mode === 'position' || mode === 'rtl') {
      var sg = mode === 'rtl' ? -1 : 1;
      return idx.sort(function (a, b) {
        var A = els[a], B = els[b], ay = A.y + A.h / 2, by = B.y + B.h / 2;
        if (Math.abs(ay - by) > 8) { return ay - by; }
        return sg * ((A.x + A.w / 2) - (B.x + B.w / 2));
      });
    }
    return idx;
  }
  function seqTimes(p, n) {
    var stg = Math.max(num(p.stagger, 0.08), 0), du = Math.max(num(p.duration, 0.6), 0.001);
    var T = timeline(p.mode, (n - 1) * stg + du);
    T.stg = stg; T.du = du;
    return T;
  }
  P.uiSequence = {
    dur: function (p) { return seqTimes(p, SEQ_ELS.length).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = SEQ_ELS.length, T = seqTimes(p, n), ord = memberOrder(SEQ_ELS, p.order), Di = num(p.distance, 60) * env.k;
      ord.forEach(function (ei, k) {
        var el = SEQ_ELS[ei];
        var T0 = T.t0 + k * T.stg, T1 = T.out - ((n - 1) * T.stg + T.du) + k * T.stg;
        var In = 1 - E(clamp((t - T0) / T.du, 0, 1), p.easing), Out = Ei(clamp((t - T1) / T.du, 0, 1), p.easing);
        var isOut = p.mode === 'out' || (p.mode === 'inout' && t >= T1), A = isOut ? Out : In, sg = isOut ? -1 : 1;
        var tf = { dx: 0, dy: 0, s: 1, a: 1 - clamp(A, 0, 1), blur: 0 };
        switch (p.style) {
          case 'fadeUp': tf.dy = Di * A * sg; break;
          case 'fadeDown': tf.dy = -Di * A * sg; break;
          case 'slideLeft': tf.dx = Di * A * sg; break;
          case 'slideRight': tf.dx = -Di * A * sg; break;
          case 'scale': tf.s = 1 - 0.25 * A; break;
          case 'pop': tf.s = 1 - A; break;
          case 'blur': tf.dy = Di * 0.25 * A * sg; tf.blur = clamp(A, 0, 1) * 28 * env.k * 0.5; break;
          default: break;
        }
        asLayer(g, env, el.x + el.w / 2, el.y + el.h / 2, tf, function (x) { V.card(x, el.x, el.y, el.w, el.h, { kind: el.kind, value: el.value, accent: el.accent, seed: el.seed, px: env.px }); });
      });
    }
  };

  function spring(t, F, K, El) {
    if (t <= 0) { return 0; }
    var w = TAU * F, o = 1 - Math.exp(-K * t) * Math.cos(w * t), c = w * 0.85, cr = 1 - Math.exp(-c * t) * (1 + c * t);
    return cr + (o - cr) * El;
  }
  function dropF(t, F, K, El) {
    if (t <= 0) { return 0; }
    return 1 - Math.exp(-K * t * (1.6 - El)) * Math.abs(Math.cos(Math.PI * F * t));
  }
  P.bounce = {
    dur: function (p) { var K = Math.max(num(p.decay, 5), 0.1); return 0.4 + (p.mode === 'keys' ? 0.5 : 0) + clamp(5 / K, 0.9, 3.4) + 0.6; },
    draw: function (g, env) {
      var p = env.p, t = env.t, t0 = 0.4, T = target(g, env);
      var El = clamp(num(p.elasticity, 55) / 100, 0, 1), F = Math.max(num(p.frequency, 2.6), 0.1), K = Math.max(num(p.decay, 5), 0.1);
      var tf = { dx: 0, dy: 0, s: 1, a: 1 }, ts = t - t0;
      if (p.mode === 'pop') { tf.s = spring(ts, F, K, El); }
      else if (p.mode === 'drop' || p.mode === 'slide') {
        var R = (1 - (p.mode === 'drop' ? dropF(ts, F, K, El) : spring(ts, F, K, El))) * num(p.distance, 320) * env.k;
        if (p.direction === 'bottom') { tf.dy = R; } else if (p.direction === 'top') { tf.dy = -R; } else if (p.direction === 'left') { tf.dx = -R; } else { tf.dx = R; }
        if (ts <= 0) { tf.a = 0; }
      } else {
        // keyframes: a move from A to B over 0.5 s, then the rig adds inertia after the last key
        var X = 230 * env.k * 1.4, k1 = t0, k2 = t0 + 0.5, vel = (2 * X) / 0.5;
        if (t < k1) { tf.dx = -X; }
        else if (t < k2) { tf.dx = -X + 2 * X * (t - k1) / 0.5; }
        else { var tt = t - k2; tf.dx = X + vel * Math.sin(F * tt * TAU) / Math.exp(K * tt) * (0.02 + El * 0.08); }
        g.save();
        g.setLineDash([3, 5]); g.strokeStyle = 'rgba(196,181,253,.35)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(T.cx - X, T.cy); g.lineTo(T.cx + X, T.cy); g.stroke();
        [-X, X].forEach(function (d) { g.save(); g.translate(T.cx + d, T.cy); g.rotate(Math.PI / 4); g.fillStyle = '#c4b5fd'; g.fillRect(-4, -4, 8, 8); g.restore(); });
        g.restore();
        tf.s = 0.55;
      }
      asLayer(g, env, T.cx, T.cy, tf, function (x) { drawTarget(x, env, T); });
    }
  };

  var CAR_KINDS = ['hero', 'chart', 'profile', 'kpi', 'list', 'tile', 'form', 'hero'];
  var CAR_ACC = [C.v, C.pink, C.blue, C.green, C.amber, C.v2, C.pink, C.blue];
  function carouselCount(env) { return env.n >= 2 ? Math.min(env.n, 8) : 5; }
  function pinOf(p, k) {
    var d = [[0.12, 0.62], [0.5, 0.46], [0.88, 0.62]][k - 1], v = p['pin' + k];
    var q = (v && v.length === 2) ? v : d;
    return [q[0] * W, q[1] * H];
  }
  // the carousel's offset at time t: steps, step size, a step count, reverse and the active item
  function carouselOff(p, t, n) {
    var el = Math.max(t, 0), off = 0, rev = p.reverse ? -1 : 1;
    if (p.motion === 'step') {
      var ho = Math.max(num(p.hold, 1.2), 0), tr = Math.max(num(p.transition, 0.8), 0.001), seg = ho + tr;
      var K = Math.floor(el / seg), fr = clamp((el - K * seg - ho) / tr, 0, 1), mx = Math.max(Math.round(num(p.steps, 0)), 0);
      if (mx > 0 && K >= mx) { K = mx; fr = 0; }
      off = (K + E(fr, p.easing)) * Math.max(Math.round(num(p.stepSize, 1)), 1) * rev;
    } else if (p.motion === 'continuous') { off = el * num(p.speed, 0.25) * rev; }
    return off + (num(p.active, 1) - 1);
  }
  // perspective of After Effects' default camera (zoom 2666.7 for a 1920 px comp), centred on the comp
  function proj(env, X, Y, Z) {
    var zm = 2666.7 * env.k, f = zm / Math.max(zm + Z, 1);
    return [W / 2 + (X - W / 2) * f, H / 2 + (Y - H / 2) * f, f];
  }
  // a w x h card painted by paint(x, cx, cy) and mapped onto a plane turned around Y (it.yr) or X (it.xr), in strips
  function plane3d(g, env, it, w, h, paint) {
    var src = env.layer();
    paint(src, W / 2, H / 2);
    var out = (it.a < 0.999 || it.blur > 0.2) ? env.layer() : g;
    var px = env.px, hw = w / 2, hh = h / 2, n = 28, k, u0, u1;
    var sx0 = (W / 2 - hw) * px, sy0 = (H / 2 - hh) * px, sw = w * px, sh = h * px;
    var byX = !!it.xr, rad = (byX ? it.xr : it.yr) * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    for (k = 0; k < n; k++) {
      u0 = k / n; u1 = (k + 1) / n;
      if (byX) {
        // local y turns toward +z: (0, cos, sin)
        var v0 = -hh + u0 * h, v1 = -hh + u1 * h;
        var a0 = proj(env, it.x - hw, it.y + v0 * co, it.z + v0 * si), b0 = proj(env, it.x + hw, it.y + v0 * co, it.z + v0 * si);
        var a1 = proj(env, it.x - hw, it.y + v1 * co, it.z + v1 * si), b1 = proj(env, it.x + hw, it.y + v1 * co, it.z + v1 * si);
        if (a1[1] - a0[1] <= 0.01) { continue; }
        var xl = (a0[0] + a1[0]) / 2, xr = (b0[0] + b1[0]) / 2;
        out.drawImage(src.canvas, sx0, sy0 + u0 * sh, sw, sh / n, xl, a0[1], xr - xl, a1[1] - a0[1] + 0.4);
      } else {
        // local x turns toward -z: (cos, 0, -sin), so a positive angle brings the right edge closer
        var q0 = -hw + u0 * w, q1 = -hw + u1 * w;
        var p0 = proj(env, it.x + q0 * co, it.y, it.z - q0 * si), p1 = proj(env, it.x + q1 * co, it.y, it.z - q1 * si);
        if (p1[0] - p0[0] <= 0.01) { continue; }
        var top = H / 2 + (it.y - hh - H / 2) * (p0[2] + p1[2]) / 2, bot = H / 2 + (it.y + hh - H / 2) * (p0[2] + p1[2]) / 2;
        out.drawImage(src.canvas, sx0 + u0 * sw, sy0, sw / n, sh, p0[0], top, p1[0] - p0[0] + 0.4, bot - top);
      }
    }
    if (out !== g) { env.blit(g, out, { a: it.a, blur: it.blur }); }
  }
  P.carousel = {
    dur: function (p, env) {
      var n = carouselCount(env);
      if (p.motion === 'step') {
        var seg = Math.max(num(p.hold, 1.2), 0) + Math.max(num(p.transition, 0.8), 0.001), mx = Math.max(Math.round(num(p.steps, 0)), 0);
        return mx > 0 ? mx * seg + Math.max(num(p.hold, 1.2), 1) : n * seg;
      }
      if (p.motion === 'continuous') { var sp = Math.abs(num(p.speed, 0.25)); return sp > 0.001 ? clamp(n / sp, 2, 40) : 4; }
      return 4;
    },
    handles: function (p) {
      if (p.style !== 'line') { return []; }
      return [1, 2, 3].map(function (k) { var q = pinOf(p, k); return { id: 'pin' + k, x: q[0], y: q[1], label: String(k) }; });
    },
    draw: function (g, env) {
      var p = env.p, n = carouselCount(env), off = carouselOff(p, env.t, n), sty = p.style || 'radial', k;
      var cen = [W / 2, H / 2], Ds = clamp(num(p.depthScale, 35) / 100, 0, 1), Df = clamp(num(p.depthFade, 45) / 100, 0, 1);
      var Fs = Math.max(num(p.focusScale, 100), 0) / 100, Db = Math.max(num(p.depthBlur, 0), 0) * env.k;
      var ry = num(p.rotY, 0), iw = 150, ih = 96, sp = Math.max(num(p.spacing, 420), 1) * env.k;
      var items = [];
      if (sty === 'line') {
        var P1 = pinOf(p, 1), P2 = pinOf(p, 2), P3 = pinOf(p, 3);
        var Qc = [2 * P2[0] - (P1[0] + P3[0]) / 2, 2 * P2[1] - (P1[1] + P3[1]) / 2];
        var M = 40, len = [0], prev = P1, q;
        var bz = function (u) { var a1 = (1 - u) * (1 - u), b1 = 2 * (1 - u) * u, c1 = u * u; return [a1 * P1[0] + b1 * Qc[0] + c1 * P3[0], a1 * P1[1] + b1 * Qc[1] + c1 * P3[1]]; };
        for (q = 1; q <= M; q++) { var pk = bz(q / M); len.push(len[q - 1] + Math.sqrt(Math.pow(pk[0] - prev[0], 2) + Math.pow(pk[1] - prev[1], 2))); prev = pk; }
        var tot = Math.max(len[M], 0.001);
        g.save();
        g.setLineDash([4, 6]); g.strokeStyle = 'rgba(196,181,253,.3)'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(P1[0], P1[1]); g.quadraticCurveTo(Qc[0], Qc[1], P3[0], P3[1]); g.stroke();
        g.restore();
        for (k = 0; k < n; k++) {
          var D = k - off;
          D = ((D % n) + n) % n;
          if (D >= n / 2) { D -= n; }
          var S = tot / 2 + D * sp, Sc = clamp(S, 0, tot), U = 1, pt;
          for (q = 1; q <= M; q++) { if (len[q] >= Sc) { U = ((q - 1) + (Sc - len[q - 1]) / Math.max(len[q] - len[q - 1], 0.0001)) / M; break; } }
          pt = bz(U);
          if (S < 0 || S > tot) {
            var e1 = bz(S < 0 ? 0 : 1), e2 = bz(S < 0 ? 0.02 : 0.98), gx = e1[0] - e2[0], gy = e1[1] - e2[1], gl = Math.max(Math.sqrt(gx * gx + gy * gy), 0.001);
            var over = S < 0 ? -S : S - tot;
            pt = [e1[0] + gx / gl * over, e1[1] + gy / gl * over];
          }
          var dep = Math.min(Math.abs(D), 2) / 2, fade = clamp(Math.min(S, tot - S) / (sp * 0.6) + 0.5, 0, 1), foc = 1 - clamp(Math.abs(D), 0, 1);
          var yr = -ry * clamp(D / 1.5, -1, 1);
          items.push({ k: k, z: dep, x: pt[0], y: pt[1], s: (1 - Ds * dep) * (1 + (Fs - 1) * foc), sx: Math.cos(yr * Math.PI / 180), a: (1 - Df * dep) * fade, blur: Db * Math.max(dep, 1 - foc) });
        }
      } else {
        var rad = num(p.radius, 520) * env.k, rx = num(p.rotX, 22) * Math.PI / 180, ang = num(p.sideAngle, 55), so = num(p.stackOffset, 44) * env.k;
        var ex = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.exitDir] || [-1, 0];
        for (k = 0; k < n; k++) {
          var L = (((k - off) % n) + n) % n, Dd = L >= n / 2 ? L - n : L, fo = 1 - clamp(Math.abs(Dd), 0, 1);
          var it = { k: k, x: cen[0], y: cen[1], z: 0, s: 1, sx: 1, yr: 0, xr: 0, rot: 0, a: 1, depth: 0, plane: false };
          if (sty === 'coverflow') {
            var AD = Math.abs(Dd), sg = Dd < 0 ? -1 : 1, A1 = Math.min(AD, 1);
            it.x = cen[0] + (AD <= 1 ? Dd * sp : sg * (sp + (AD - 1) * sp * 0.35));
            it.z = A1 * sp * 0.8 + Math.max(AD - 1, 0) * sp * 0.02;
            it.yr = sg * ang * A1; it.plane = Math.abs(it.yr) > 0.05;
            it.depth = clamp(AD / 3, 0, 1); it.a = clamp((n / 2 - AD) * 2, 0, 1);
          } else if (sty === 'stack') {
            var Qs = L > n - 1 ? L - n : L;
            if (Qs < 0) {
              var A = -Qs, dist = Math.max(W, H) * 0.55 * A;
              it.x = cen[0] + ex[0] * dist; it.y = cen[1] + ex[1] * dist; it.z = -80 * env.k * Math.sin(Math.PI * A);
              it.rot = (ex[0] !== 0 ? ex[0] : 1) * ang * 0.35 * A; it.a = clamp((1 - A) / 0.45, 0, 1);
            } else {
              it.y = cen[1] - Qs * so; it.z = Qs * 40 * env.k; it.depth = clamp(Qs / 3, 0, 1);
              it.a = clamp(3 - Qs, 0, 1);
              if (n > 2) { it.a = Math.min(it.a, clamp(n - 1 - Qs, 0, 1)); }
            }
          } else if (sty === 'wheel') {
            var ph = Dd * TAU / Math.max(n, 6);
            it.y = cen[1] + rad * Math.sin(ph); it.z = rad * (1 - Math.cos(ph));
            it.depth = (1 - Math.cos(ph)) / 2; it.a = clamp(Math.cos(ph) * 2.5 + 0.25, 0, 1);
            if (p.faceCamera === false) { it.xr = ph * 180 / Math.PI; it.plane = Math.abs(it.xr) > 0.05; }
          } else {
            var th = ((k - off) / n) * TAU + ry * Math.PI / 180;
            it.x = cen[0] + rad * Math.sin(th); it.y = cen[1] + rad * (Math.cos(th) - 1) * Math.sin(rx); it.z = rad * Math.cos(rx) * (1 - Math.cos(th));
            it.depth = (1 - Math.cos(th)) / 2;
            if (p.faceCamera === false) { it.sx = Math.cos(th); }
          }
          it.s = (1 - Ds * it.depth) * (1 + (Fs - 1) * fo);
          it.a *= (1 - Df * it.depth);
          it.blur = Db * Math.max(it.depth, 1 - fo);
          items.push(it);
        }
      }
      items.sort(function (a, b) { return b.z - a.z; });
      items.forEach(function (it) {
        var opts = { kind: CAR_KINDS[it.k % 8], accent: CAR_ACC[it.k % 8], title: it.k ? 'Screen ' + (it.k + 1) : env.text, px: env.px, seed: it.k };
        if (it.a <= 0.004) { return; }
        if (it.plane) {
          plane3d(g, env, it, iw * it.s, ih * it.s, function (x, cx, cy) {
            x.save(); x.translate(cx, cy); x.scale(it.s, it.s); x.translate(-cx, -cy);
            V.card(x, cx - iw / 2, cy - ih / 2, iw, ih, opts);
            x.restore();
          });
          return;
        }
        var pr = sty === 'line' ? [it.x, it.y, 1] : proj(env, it.x, it.y, it.z), sc = it.s * pr[2];
        asLayer(g, env, pr[0], pr[1], { s: sc, sx: sc * it.sx, sy: sc, a: it.a, rot: it.rot, blur: it.blur }, function (x) {
          V.card(x, pr[0] - iw / 2, pr[1] - ih / 2, iw, ih, opts);
        });
      });
    }
  };

  function ioTimes(p) {
    var id = Math.max(num(p.inDur, 0.6), 0.001), od = Math.max(num(p.outDur, 0.5), 0.001), tin = 0.3, tout = tin + id + 1.5 + od;
    return { tin: tin, tout: tout, id: id, od: od, dur: tout + 0.5 };
  }
  P.autoInOut = {
    dur: function (p) { return ioTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, T = ioTimes(p), Tg = target(g, env), Di = num(p.distance, 80) * (Tg.text ? Tg.scale : env.k);
      layerBar(g, env, T.tin, T.tout, [[T.tin, T.tin + T.id], [T.tout - T.od, T.tout]]);
      if (t < T.tin || t >= T.tout) { return; }
      var mid = (T.tin + T.tout) / 2, isIn = t < mid, sty = isIn ? p.inStyle : p.outStyle;
      var A = isIn ? 1 - E(clamp((t - T.tin) / T.id, 0, 1), p.easing) : Ei(clamp((t - (T.tout - T.od)) / T.od, 0, 1), p.easing);
      if (sty === 'none') { A = 0; }
      var sg = isIn ? -1 : 1, tf = { dx: 0, dy: 0, s: 1, rot: 0, a: 1 - clamp(A, 0, 1), blur: 0 };
      if (sty === 'up') { tf.dy = -Di * A * sg; }
      else if (sty === 'down') { tf.dy = Di * A * sg; }
      else if (sty === 'left') { tf.dx = -Di * A * sg; }
      else if (sty === 'right') { tf.dx = Di * A * sg; }
      else if (sty === 'scale') { tf.s = 1 - 0.3 * A; }
      else if (sty === 'pop') { tf.s = 1 - A; }
      else if (sty === 'blur') { tf.blur = clamp(A, 0, 1) * 30 * env.k * 0.5; }
      else if (sty === 'rotate') { tf.rot = 30 * A * sg; }
      asLayer(g, env, Tg.cx, Tg.cy, tf, function (x) { drawTarget(x, env, Tg); });
    }
  };

  var FLOAT_TILES = [{ x: 95, y: 112, w: 130, h: 136, accent: C.v }, { x: 255, y: 112, w: 130, h: 136, accent: C.pink, accent2: C.v }, { x: 415, y: 112, w: 130, h: 136, accent: C.blue, accent2: C.v2 }];
  var PHASES = [0.137, 0.583, 0.871];
  P.float = {
    dur: function (p) { return Math.max(num(p.period, 3), 0.1); },
    draw: function (g, env) {
      var p = env.p, pe = Math.max(num(p.period, 3), 0.1), am = num(p.amplitude, 14), ro = num(p.rotation, 2), sc = num(p.scale, 0);
      var T = env.target === 'text' ? target(g, env) : null;
      var els = T ? [{ cx: T.cx, cy: T.cy, text: true }] : FLOAT_TILES.map(function (e) { return { cx: e.x + e.w / 2, cy: e.y + e.h / 2, e: e }; });
      var kk = T ? T.scale : env.k;
      els.forEach(function (el, i) {
        var ph = (els.length > 1 ? PHASES[i] : 0) * (p.randomize === false ? 0 : 1);
        var w = TAU * (env.t / pe + ph), dx = 0, dy = 0;
        if (p.style === 'vertical') { dy = am * Math.sin(w); }
        else if (p.style === 'horizontal') { dx = am * Math.sin(w); }
        else { dx = am * Math.sin(w); dy = am * 0.5 * Math.sin(2 * w); }
        var tf = { dx: dx * kk, dy: dy * kk, rot: ro * Math.sin(w + 1.3), s: 1 + (sc / 100) * Math.sin(2 * w + 0.5) };
        asLayer(g, env, el.cx, el.cy, tf, function (x) {
          if (el.text) { drawTarget(x, env, T); } else { V.card(x, el.e.x, el.e.y, el.e.w, el.e.h, { kind: 'tile', accent: el.e.accent, accent2: el.e.accent2, px: env.px }); }
        });
      });
    }
  };

  var FORM = { x: W / 2 - 130, y: H / 2 - 92, w: 260, h: 184 };
  P.shake = {
    dur: function (p) { return p.style === 'wiggle' ? 4 : 0.5 + Math.max(num(p.duration, 0.55), 0.01) + 1.1; },
    draw: function (g, env) {
      var p = env.p, t0 = p.style === 'wiggle' ? 0.3 : 0.5, T = env.t - t0;
      var S = num(p.strength, 22), F = Math.max(num(p.frequency, 9), 0.1), du = Math.max(num(p.duration, 0.55), 0.01), ro = num(p.rotation, 0);
      var envl = 0;
      if (p.style === 'wiggle') { envl = T >= 0 ? clamp(T / 0.25, 0, 1) : 0; }
      else if (T >= 0 && T <= du) { envl = Math.pow(1 - T / du, 2); }
      var w = TAU * F * T, dx = 0, dy = 0, rot;
      if (p.style === 'error') { dx = S * envl * Math.sin(w); }
      else if (p.style === 'impact') { dx = S * envl * Math.sin(w + 1.1); dy = S * 0.8 * envl * Math.sin(w * 1.37 + 2.3); }
      else { dx = S * envl * V.noise(T * F, 3.1); dy = S * envl * V.noise(T * F, 7.7); }
      rot = p.style === 'wiggle' ? ro * envl * V.noise(T * F, 11.3) : ro * envl * Math.sin(w + 0.5);
      var Tg = env.target === 'text' ? target(g, env) : null, kk = Tg ? Tg.scale : env.k * 1.4;
      var cx = Tg ? Tg.cx : FORM.x + FORM.w / 2, cy = Tg ? Tg.cy : FORM.y + FORM.h / 2;
      asLayer(g, env, cx, cy, { dx: dx * kk, dy: dy * kk, rot: rot }, function (x) {
        if (Tg) { drawTarget(x, env, Tg); } else { V.card(x, FORM.x, FORM.y, FORM.w, FORM.h, { kind: 'form', error: p.style === 'error' ? 1 : 0, px: env.px, r: 14 }); }
      });
    }
  };

  // ------------------------------------------------------------------ PATHS
  // a path of bezier segments (stage px), flattened with its arc lengths: positions are shares of the length
  function flattenPath(Vv, I, O, closed) {
    var n = Vv.length, pts = [Vv[0].slice()], segs = closed ? n : n - 1, i, k;
    for (i = 0; i < segs; i++) {
      var a = Vv[i], d = Vv[(i + 1) % n], b = [a[0] + O[i][0], a[1] + O[i][1]], c = [d[0] + I[(i + 1) % n][0], d[1] + I[(i + 1) % n][1]];
      for (k = 1; k <= 48; k++) {
        var u = k / 48, v = 1 - u;
        pts.push([v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]]);
      }
    }
    var acc = [0];
    for (i = 1; i < pts.length; i++) { acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    return { pts: pts, acc: acc, len: acc[acc.length - 1] };
  }
  function pathAt(F, u) {
    var want = clamp(u, 0, 1) * F.len, lo = 1, hi = F.acc.length - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (F.acc[mid] < want) { lo = mid + 1; } else { hi = mid; } }
    var seg = (F.acc[lo] - F.acc[lo - 1]) || 1, w = (want - F.acc[lo - 1]) / seg, a = F.pts[lo - 1], b = F.pts[lo];
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  }
  function strokePart(g, F, u0, u1) {
    if (u1 - u0 <= 0.0005) { return; }
    var n = Math.max(2, Math.ceil((u1 - u0) * 180));
    g.beginPath();
    for (var k = 0; k <= n; k++) { var q = pathAt(F, u0 + (u1 - u0) * k / n); if (k) { g.lineTo(q[0], q[1]); } else { g.moveTo(q[0], q[1]); } }
    g.stroke();
  }
  // Trim Paths: the window [a, b] moved by o (shares of the length) wraps past the end, like After Effects
  function trimWindows(a, b, o) {
    var w0 = a + o, w1 = b + o, sh = Math.floor(w0);
    w0 -= sh; w1 -= sh;
    if (w1 - w0 >= 1) { return [[0, 1]]; }
    return w1 <= 1 ? [[w0, w1]] : [[w0, 1], [0, w1 - 1]];
  }
  // a swoosh, a ring and a tick
  var DRAW_PATHS = [
    flattenPath([[70, 262], [236, 214], [372, 250]], [[0, 0], [-70, 16], [-60, -10]], [[60, -28], [70, -16], [0, 0]], false),
    flattenPath([[468, 122], [522, 176], [468, 230], [414, 176]], [[-29.8, 0], [0, -29.8], [29.8, 0], [0, 29.8]], [[29.8, 0], [0, 29.8], [-29.8, 0], [0, -29.8]], true),
    flattenPath([[442, 178], [462, 200], [496, 154]], [[0, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [0, 0]], false)
  ];
  P.pathDraw = {
    dur: function (p) { var du = Math.max(num(p.duration, 1.5), 0.05); return p.mode === 'loop' ? Math.min(du * 2, 12) : timeline(p.mode, du).dur; },
    draw: function (g, env) {
      var p = env.p, du = Math.max(num(p.duration, 1.5), 0.05), a = 0, b = 1, o = 0;
      if (p.mode === 'loop') {
        b = clamp(num(p.length, 30), 0, 100) / 100;
        o = (p.direction === 'reverse' ? -1 : 1) * env.t / du;
      } else {
        var T = timeline(p.mode, du);
        T.du = du; T.t1 = T.out - du;
        var q = transP(T, p, env.t), Pp = E(q.P, p.easing);
        if (!q.isOut) {
          if (p.direction === 'reverse') { a = 1 - Pp; } else if (p.direction === 'center') { a = 0.5 - 0.5 * Pp; b = 0.5 + 0.5 * Pp; } else { b = Pp; }
        } else if (p.direction === 'reverse') { b = 1 - Pp; } else if (p.direction === 'center') { a = 0.5 * Pp; b = 1 - 0.5 * Pp; } else { a = Pp; }
      }
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.lineWidth = 2; g.strokeStyle = 'rgba(196,181,253,.16)'; g.setLineDash([3, 6]);
      DRAW_PATHS.forEach(function (F) { strokePart(g, F, 0, 1); });
      g.setLineDash([]);
      g.lineWidth = 7; g.strokeStyle = V.vgrad(g, 60, 0, 560, 0, '#a78bfa', '#f0abfc');
      var wins = b > a ? trimWindows(a, b, o) : [];
      if (p.sequential) {
        // one by one: the window runs over all paths as one line, in stacking order
        var total = 0, acc0 = 0;
        DRAW_PATHS.forEach(function (F) { total += F.len; });
        DRAW_PATHS.forEach(function (F) {
          var s0 = acc0 / total, s1 = (acc0 + F.len) / total;
          acc0 += F.len;
          wins.forEach(function (w) {
            var lo = Math.max(w[0], s0), hi = Math.min(w[1], s1);
            if (hi > lo) { strokePart(g, F, (lo - s0) / (s1 - s0), (hi - s0) / (s1 - s0)); }
          });
        });
      } else {
        DRAW_PATHS.forEach(function (F) { wins.forEach(function (w) { strokePart(g, F, w[0], w[1]); }); });
      }
      g.restore();
    }
  };

  // the guide path SaaSFlow draws when the selection holds no path (same curve, in stage px)
  var GUIDE = flattenPath([[0.1 * W, 0.62 * H], [0.5 * W, 0.5 * H], [0.9 * W, 0.38 * H]], [[0, 0], [-0.16 * W, 0], [-0.14 * W, 0.3 * H]],
    [[0.14 * W, -0.3 * H], [0.16 * W, 0], [0, 0]], false);
  var CHIP_COLS = ['#7c3aed', '#a855f7', '#6366f1', '#c026d3'];
  function followChip(x, cx, cy, rot, i) {
    x.save();
    x.translate(cx, cy);
    x.rotate(rot * Math.PI / 180);
    x.shadowColor = 'rgba(4,1,14,.5)'; x.shadowBlur = 12; x.shadowOffsetY = 4;
    V.rr(x, -32, -20, 64, 40, 12);
    x.fillStyle = V.vgrad(x, -32, -20, 32, 20, CHIP_COLS[i % CHIP_COLS.length], '#c4b5fd');
    x.fill();
    x.shadowColor = 'transparent';
    x.beginPath(); x.moveTo(-11, 0); x.lineTo(10, 0); x.moveTo(3, -7); x.lineTo(10, 0); x.lineTo(3, 7);
    x.strokeStyle = '#fff'; x.lineWidth = 3.2; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke();
    x.restore();
  }
  P.followPath = {
    dur: function (p, env) {
      var du = Math.max(num(p.duration, 2.5), 0.05), n = clamp((env && env.n) || 1, 1, 4), dl = Math.max(num(p.delay, 0.15), 0) * (n - 1);
      if (p.mode === 'manual') { return 3; }
      if (p.mode === 'once') { return Math.min(0.4 + du + dl + 1, 14); }
      return Math.min(0.4 + du * 2 + dl, 14);
    },
    draw: function (g, env) {
      var p = env.p, du = Math.max(num(p.duration, 2.5), 0.05), n = clamp(env.n || 1, 1, 4), i;
      g.save();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(167,139,250,.55)'; g.setLineDash([6, 7]); g.lineCap = 'round';
      strokePart(g, GUIDE, 0, 1);
      g.setLineDash([]);
      [0, 1].forEach(function (u) { var q = pathAt(GUIDE, u); g.beginPath(); g.arc(q[0], q[1], 4.5, 0, TAU); g.fillStyle = 'rgba(196,181,253,.75)'; g.fill(); });
      g.restore();
      for (i = n - 1; i >= 0; i--) {
        var tx = (env.t - 0.4 - i * Math.max(num(p.delay, 0.15), 0)) / du, u = 0, back = false;
        if (p.mode === 'manual') { u = clamp(num(p.progress, 50) / 100, 0, 1); }
        else if (p.mode === 'loop') { u = Math.max(tx, 0); u -= Math.floor(u); }
        else if (p.mode === 'pingpong') { var kk = Math.floor(Math.max(tx, 0)); u = E(Math.max(tx, 0) - kk, p.easing); if (kk % 2 === 1) { u = 1 - u; back = true; } }
        else { u = E(clamp(tx, 0, 1), p.easing); }
        if (p.reverse) { u = 1 - u; back = !back; }
        u = clamp(u + (num(p.offset, 0) + i * num(p.spacing, 0)) / 100, 0, 1);
        var c = pathAt(GUIDE, u), A = pathAt(GUIDE, u - 0.002), B = pathAt(GUIDE, u + 0.002), rot = 0;
        if (p.orient !== false) { rot = Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI + (back ? 180 : 0) + num(p.angle, 0); }
        followChip(g, c[0], c[1], rot, i);
      }
    }
  };

  // ------------------------------------------------------------------ QUICK FX
  P.pulse = {
    dur: function (p) { return Math.min(Math.max(num(p.period, 1.2), 0.1) * 3, 12); },
    draw: function (g, env) {
      var p = env.p, pe = Math.max(num(p.period, 1.2), 0.05), am = num(p.amount, 8) / 100, ph = env.t / pe - Math.floor(env.t / pe), w;
      if (p.style === 'heartbeat') { w = Math.exp(-Math.pow((ph - 0.14) / 0.06, 2)) + 0.7 * Math.exp(-Math.pow((ph - 0.36) / 0.07, 2)); }
      else if (p.style === 'pop') { w = ph < 0.1 ? ph / 0.1 : Math.exp(-(ph - 0.1) * 9); }
      else { w = 0.5 - 0.5 * Math.cos(TAU * ph); }
      var T = target(g, env);
      asLayer(g, env, T.cx, T.cy, { s: 1 + am * w }, function (x) { drawTarget(x, env, T); });
    }
  };
  var PIVOTS = { top: [0.5, 0], center: [0.5, 0.5], bottom: [0.5, 1], left: [0, 0.5], right: [1, 0.5] };
  function pin(g, x, y) {
    g.save();
    g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fillStyle = 'rgba(139,92,246,.35)'; g.fill();
    g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.fillStyle = '#fff'; g.fill();
    g.restore();
  }
  P.swing = {
    dur: function (p) { return Math.min(Math.max(num(p.period, 1.6), 0.1) * 3, 12); },
    draw: function (g, env) {
      var p = env.p, pe = Math.max(num(p.period, 1.6), 0.05), dc = Math.max(num(p.decay, 0), 0), f = PIVOTS[p.pivot] || PIVOTS.top;
      var th = num(p.angle, 14) * Math.sin(TAU * env.t / pe) * Math.exp(-dc * env.t);
      var T = target(g, env), px = T.rect.x + T.rect.w * f[0], py = T.rect.y + T.rect.h * f[1];
      asLayer(g, env, px, py, { rot: th }, function (x) { drawTarget(x, env, T); });
      pin(g, px, py);
    }
  };
  P.spin = {
    dur: function (p) {
      var du = Math.max(num(p.duration, 2), 0.05), re = num(p.repeat, 0);
      if (p.style === 'loop') { return Math.min(du * 2, 12); }
      return Math.min(0.3 + (re > 0 ? Math.max(re, du) * 2 : du + 1), 14);
    },
    draw: function (g, env) {
      var p = env.p, du = Math.max(num(p.duration, 2), 0.01), n = Math.max(Math.round(num(p.turns, 1)), 1), sg = p.reverse ? -1 : 1, re = num(p.repeat, 0);
      var t = env.t - (p.style === 'loop' ? 0 : 0.3), th = 0, sx = 1, sy = 1;
      if (p.style !== 'loop' && re > 0 && t > 0) { re = Math.max(re, du); t -= re * Math.floor(t / re); }
      if (t > 0) {
        if (p.style === 'loop') { th = sg * 360 * n * t / du; }
        else if (p.style === 'once') { th = sg * 360 * n * E(clamp(t / du, 0, 1), p.easing); }
        else { var c = Math.cos(TAU * n * E(clamp(t / du, 0, 1), p.easing)); if (p.style === 'flipX') { sx = c; } else { sy = c; } }
      }
      var T = target(g, env);
      asLayer(g, env, T.cx, T.cy, { rot: th, sx: sx, sy: sy }, function (x) { drawTarget(x, env, T); });
    }
  };
  P.blink = {
    dur: function (p) { var du = num(p.duration, 0); return du > 0 ? Math.min(du + 1.2, 14) : 3; },
    draw: function (g, env) {
      var p = env.p, f = Math.max(num(p.speed, 2), 0.05), du = num(p.duration, 0), mn = clamp(num(p.minOpacity, 0), 0, 100) / 100, t = env.t, k = 1;
      if (du <= 0 || t < du) {
        var ph = t * f - Math.floor(t * f);
        if (p.style === 'strobe') { k = ph < 0.5 ? 1 : 0; }
        else if (p.style === 'flicker') { var s = Math.floor(t * f * 6); k = rnd(s * 3.1 + 17) < 0.3 ? 0.4 * rnd(s * 1.9 + 5) : 1; }
        else { k = clamp(0.5 + 2.5 * Math.cos(TAU * ph), 0, 1); }
      }
      var T = target(g, env);
      asLayer(g, env, T.cx, T.cy, { a: mn + (1 - mn) * k }, function (x) { drawTarget(x, env, T); });
    }
  };
  P.jelly = {
    dur: function (p) { var re = num(p.repeat, 0); return re > 0 ? Math.min(re * 2, 12) : 2.6; },
    draw: function (g, env) {
      var p = env.p, t = env.t - 0.25, am = num(p.amount, 18) / 100, fq = Math.max(num(p.frequency, 2.5), 0.1), dc = Math.max(num(p.decay, 2.5), 0), re = num(p.repeat, 0);
      if (re > 0 && t > 0) { t -= re * Math.floor(t / re); }
      var w = t > 0 ? am * Math.sin(TAU * fq * t) * Math.exp(-dc * t) : 0;
      var T = target(g, env), py = p.pivot === 'center' ? T.cy : T.rect.y + T.rect.h;
      asLayer(g, env, T.cx, py, { sx: 1 + w, sy: 1 - w }, function (x) { drawTarget(x, env, T); });
    }
  };
  // jumps, a flicker and Wave Warp's square-wave slices, from the same hashed numbers as the rig
  P.glitch = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, F = Math.max(num(p.frequency, 1), 0.05), ln = Math.max(num(p.length, 0.25), 0.02), seed = Math.round(num(p.seed, 1)), am = num(p.strength, 28), G = 0;
      var slot = Math.floor(t * F), at = rnd(slot * 13 + seed * 977) * Math.max(1 / F - ln, 0), inn = t - slot / F - at;
      if (rnd(slot * 29 + seed * 311) < 0.85 && inn >= 0 && inn < ln) { G = 1; }
      var fr = Math.floor(t * 24) + seed * 131, T = target(g, env), k = T.text ? T.scale : env.k;
      var jx = G * am * (rnd(fr * 7.1) * 2 - 1) * k, jy = G * am * 0.12 * (rnd(fr * 3.7 + 1) * 2 - 1) * k, js = G * (rnd(fr * 5.3 + 2) * 2 - 1);
      var a = G ? 0.75 + 0.25 * Math.abs(js) : 1;
      if (!G || p.slices === false) { asLayer(g, env, T.cx, T.cy, { dx: jx, dy: jy, a: a }, function (x) { drawTarget(x, env, T); }); return; }
      var L = env.layer();
      L.save(); L.translate(jx, jy); drawTarget(L, env, T); L.restore();
      var h = Math.abs(am) * (0.4 + 0.6 * rnd(fr * 9.7 + 3)) * k, wv = Math.max((16 + 180 * rnd(fr * 2.3 + 4)) * k, 3), ph = rnd(fr * 4.9 + 5), sc = env.px;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = a;
      for (var m = Math.floor(2 * ph); m < 4000; m++) {
        var y0 = (m / 2 - ph) * wv, y1 = y0 + wv / 2;
        if (y0 >= H) { break; }
        var a0 = Math.max(y0, 0), a1 = Math.min(y1, H);
        if (a1 <= a0) { continue; }
        var off = (m % 2 === 0 ? 1 : -1) * h, sy = Math.floor(a0 * sc), sh = Math.ceil(a1 * sc) - sy;
        g.drawImage(L.canvas, 0, sy, W * sc, sh, Math.round(off * sc), sy, W * sc, sh);
      }
      g.restore();
    }
  };
  // the layer's outline, for glows
  function silhouette(x, T) {
    if (T.text) { drawLines(x, T.b, '#fff'); return; }
    V.rr(x, T.rect.x, T.rect.y, T.rect.w, T.rect.h, 16); x.fillStyle = '#fff'; x.fill();
  }
  P.neon = {
    dur: function () { return 3.2; },
    draw: function (g, env) {
      var p = env.p, t = env.t, I = clamp(num(p.intensity, 85), 0, 100) / 100, rad = Math.max(num(p.radius, 24), 0), pu = clamp(num(p.pulse, 0), 0, 100) / 100, fk = 1;
      if (p.flicker) { var fl = Math.floor(t * 14); if (rnd(fl * 3.3 + 7) < 0.1) { fk = 0.15 + 0.4 * rnd(fl * 1.7 + 2); } }
      var K = (1 - pu * (0.5 - 0.5 * Math.cos(TAU * t / 1.6))) * fk;
      var T = target(g, env), k = T.text ? T.scale : env.k, col = p.color || '#c084fc', L = env.layer();
      // three glows at distance 0, wide to tight (the rig's drop shadows)
      [[2.4, 0.55], [1, 0.85], [0.35, 1]].forEach(function (gl) {
        var al = Math.min(I * gl[1] * K, 1);
        if (al <= 0.003) { return; }
        L.save();
        L.shadowColor = V.rgba(col, al); L.shadowBlur = Math.max(rad * gl[0] * k, 0.5) * env.px; L.shadowOffsetX = 4000 * env.px;
        L.translate(-4000, 0);
        silhouette(L, T);
        L.restore();
      });
      drawTarget(L, env, T);
      env.blit(g, L, { a: fk });
    }
  };
  P.shine = {
    dur: function (p) { var du = Math.max(num(p.duration, 0.9), 0.05), re = num(p.repeat, 2.5); return Math.min(0.3 + (re > 0 ? Math.max(re, du) * 2 : du + 1.4), 14); },
    draw: function (g, env) {
      var p = env.p, du = Math.max(num(p.duration, 0.9), 0.05), re = num(p.repeat, 2.5), t = env.t - 0.3;
      if (re > 0) { re = Math.max(re, du); if (t > 0) { t -= re * Math.floor(t / re); } }
      var pr = t / du, T = target(g, env), R = T.rect, k = T.text ? T.scale : env.k;
      // light text, so a white sweep shows on it
      if (T.text) { drawLines(g, T.b, '#c9bcf7'); } else { drawTarget(g, env, T); }
      if (pr < 0 || pr > 1) { return; }
      var ang = clamp(num(p.angle, -25), -75, 75), w = Math.max(num(p.width, 70), 1) * k, I = Math.max(num(p.intensity, 80), 0) / 100;
      var mg = w + Math.abs(Math.tan(ang * Math.PI / 180)) * R.h / 2 + 20 * k, x0 = R.x - mg, x1 = R.x + R.w + mg;
      var cx = x0 + (x1 - x0) * E(clamp(pr, 0, 1), p.easing), cy = R.y + R.h / 2, col = p.color || '#ffffff';
      var L = env.layer();
      silhouette(L, T);
      L.globalCompositeOperation = 'source-in';
      L.translate(cx, cy);
      L.rotate(ang * Math.PI / 180);
      var gr = L.createLinearGradient(-w / 2, 0, w / 2, 0);
      gr.addColorStop(0, V.rgba(col, 0)); gr.addColorStop(0.5, V.rgba(col, Math.min(0.95 * I, 1))); gr.addColorStop(1, V.rgba(col, 0));
      L.fillStyle = gr;
      L.fillRect(-w / 2, -R.h * 3 - 400, w, R.h * 6 + 800);
      env.blit(g, L, { op: 'lighter' });
    }
  };

  // ------------------------------------------------------------------ TRANSITIONS
  // alpha ramp along the wipe axis: visible between u0 and u1, feathered by f
  function rampMask(x, ax, R, u0, u1, f, pad) {
    var lo = -pad - f - 2, hi = ax.A + pad + f + 2, span = hi - lo;
    var a = ax.at(lo, 0), b = ax.at(hi, 0), gr = x.createLinearGradient(a[0], a[1], b[0], b[1]);
    function st(u, al) { gr.addColorStop(clamp((u - lo) / span, 0, 1), 'rgba(0,0,0,' + al + ')'); }
    if (u1 <= u0) { return false; }
    if (f <= 0.01) { st(u0, 0); st(u0, 1); st(u1, 1); st(u1, 0); }
    else {
      var m = (u0 + u1) / 2;
      st(Math.min(u0 - f / 2, m), 0); st(Math.min(u0 + f / 2, m), Math.min(1, (u1 - u0) / f)); st(Math.max(u1 - f / 2, m), Math.min(1, (u1 - u0) / f)); st(Math.max(u1 + f / 2, m), 0);
    }
    x.fillStyle = gr;
    x.fillRect(R.x - 400, R.y - 400, R.w + 800, R.h + 800);
    return true;
  }
  function transTimes(p) { var du = Math.max(num(p.duration, 0.8), 0.001), T = timeline(p.mode, du); T.du = du; T.t1 = T.out - du; return T; }
  function transP(T, p, t) {
    var isOut = p.mode === 'out' || (p.mode === 'inout' && t >= T.t1);
    return { isOut: isOut, P: isOut ? clamp((t - T.t1) / T.du, 0, 1) : clamp((t - T.t0) / T.du, 0, 1) };
  }
  P.wipeReveal = {
    dur: function (p) { return transTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, T = transTimes(p), q = transP(T, p, t), Tg = target(g, env), R = Tg.rect;
      var ax = V.wipeAxis(R, dirOf(p.direction, env)), A = ax.A, block = p.style === 'block';
      var F = block ? 0 : Math.max(num(p.softness, 8), 0) * env.k, pad = F + 4, U0 = -pad, U1 = A + pad, half = q.P < 0.5, Q = 0;
      if (block) {
        Q = E(clamp(half ? q.P * 2 : q.P * 2 - 1, 0, 1), p.easing);
        if (!q.isOut) { U1 = half ? U0 : A * Q; } else if (!half) { U1 = U0; }
      } else {
        var edge = -F + E(q.P, p.easing) * (A + 2 * F);
        if (!q.isOut) { U1 = edge; } else { U0 = edge; }
      }
      var L = env.layer();
      drawTarget(L, env, Tg);
      L.globalCompositeOperation = 'destination-in';
      if (!rampMask(L, ax, R, U0, U1, F, pad)) { L.clearRect(-1000, -1000, 3000, 3000); }
      env.blit(g, L);
      if (block && q.P > 0 && q.P < 1) {
        var b0 = half ? 0 : A * Q, b1 = half ? A * Q : A;
        g.save(); g.beginPath(); ax.band(g, b0, b1, 0, ax.B); g.fillStyle = p.color || '#8b5cf6'; g.fill(); g.restore();
      }
    }
  };

  function sm01(x) { return smooth(x); }
  P.gradientReveal = {
    dur: function (p) { return transTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, T = transTimes(p), q = transP(T, p, t);
      var ang = num(p.angle, 90), soft = clamp(num(p.softness, 45) / 100, 0.02, 1);
      if (env.target === 'text') {
        var b = TB(g, env, 'letters'), N = b.units.length, kt = ktOf(b, env), Pp = E(q.P, p.easing);
        var c1 = V.hex2rgb(p.color1 || '#f0abfc'), c2 = V.hex2rgb(p.color2 || '#8b5cf6'), white = [255, 255, 255], tint = p.tint === false ? 0 : 1;
        var rtl = Math.sin(ang * Math.PI / 180) < -0.0001;
        if (b.rtl) { rtl = !rtl; }
        b.units.forEach(function (u, i) {
          var pos = N > 1 ? i / (N - 1) : 0;
          if (rtl) { pos = 1 - pos; }
          var edge = (q.isOut ? -2.1 * soft : -0.5 * soft) + Pp * (1 + 2.6 * soft), G = (edge - pos) / soft, vis = sm01(G + 0.5);
          if (q.isOut) { vis = 1 - vis; G = -G; }
          var A1 = (1 - sm01((G - 0.4) / 0.6)) * tint, A2 = (1 - sm01((G - 1.2) / 0.8)) * tint;
          var col = V.mixRGB(V.mixRGB(white, c2, A2), c1, A1);
          V.drawUnit(g, u, b, { a: vis, blur: Math.max(num(p.blur, 6), 0) * (1 - vis) * kt * 0.5, color: V.css(col) });
        });
        return;
      }
      // other layers: an angled soft mask
      var Tg = target(g, env), R = Tg.rect, Qe = E(q.P, p.easing), a = ang * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);
      var cx = R.x + R.w / 2, cy = R.y + R.h / 2, halfL = (Math.abs(R.w * ux) + Math.abs(R.h * uy)) / 2, F = soft * 2 * halfL;
      var S = -halfL - F + Qe * (2 * halfL + 2 * F), ext = halfL + F + 20;
      var L = env.layer();
      drawTarget(L, env, Tg);
      L.globalCompositeOperation = 'destination-in';
      var gr = L.createLinearGradient(cx - ux * ext, cy - uy * ext, cx + ux * ext, cy + uy * ext);
      var f0 = clamp((S - F / 2 + ext) / (2 * ext), 0, 1), f1 = clamp((S + F / 2 + ext) / (2 * ext), 0, 1);
      gr.addColorStop(0, q.isOut ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
      gr.addColorStop(f0, q.isOut ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
      gr.addColorStop(Math.max(f1, f0), q.isOut ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
      gr.addColorStop(1, q.isOut ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
      L.fillStyle = gr; L.fillRect(R.x - 400, R.y - 400, R.w + 800, R.h + 800);
      env.blit(g, L);
    }
  };

  P.pixelWipe = {
    dur: function (p) { var d = Math.max(num(p.duration, 1.3), 0.001), T = timeline(p.mode, d); return T.dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, du = Math.max(num(p.duration, 1.3), 0.001), T = timeline(p.mode, du);
      T.du = du; T.t1 = T.out - du;
      var q = transP(T, p, t), Tg = target(g, env), R = Tg.rect, ax = V.wipeAxis(R, dirOf(p.direction, env));
      var rows = Math.max(Math.round(num(p.pixels, 10)), 1), rag = clamp(num(p.ragged, 60) / 100, 0, 1) * 0.5, bl = clamp(num(p.softness, 35) / 100, 0, 1) * 0.5;
      var seed = Math.round(num(p.seed, 1)), A = ax.A, B = ax.B, px = Math.max(B / rows, 0.5), Q = E(q.P, p.easing), trav = A * (1 + bl + rag);
      var Cc = [], Ld = [], j;
      for (j = 0; j < rows; j++) {
        var rj = rnd(j * 7 + seed * 131), EC = Q * trav - bl * A - rag * A * rj, EL = EC + bl * A;
        Cc.push(EC >= A ? A : clamp(Math.floor(EC / px) * px, 0, A));
        Ld.push(EL >= A ? A : clamp(Math.floor(EL / px) * px, 0, A));
      }
      var pad = 4, L = env.layer();
      function edge(e) { return e >= A ? A + pad : (e <= 0 ? -pad : e); }
      L.save();
      L.beginPath();
      for (j = 0; j < rows; j++) {
        var v0 = j === 0 ? -pad : j * px, v1 = j === rows - 1 ? B + pad : (j + 1) * px;
        if (q.isOut) { if (A + pad > edge(Ld[j])) { ax.band(L, edge(Ld[j]), A + pad, v0, v1); } }
        else if (edge(Cc[j]) > -pad) { ax.band(L, -pad, edge(Cc[j]), v0, v1); }
      }
      L.clip();
      drawTarget(L, env, Tg);
      L.restore();
      env.blit(g, L);
      if (q.P > 0 && q.P < 1) {
        g.save();
        g.beginPath();
        for (j = 0; j < rows; j++) { if (Ld[j] > Cc[j]) { ax.band(g, Cc[j], Ld[j], j * px, (j + 1) * px); } }
        g.fillStyle = p.color || '#c4b5fd';
        g.fill();
        g.restore();
      }
    }
  };

  // the Shape Reveal mask at openness K, as the rig builds it (centre in % of the layer, covering at every rotation)
  function revealPath(x, p, R, K, k) {
    var cx = R.x + R.w * num(p.centerX, 50) / 100, cy = R.y + R.h * num(p.centerY, 50) / 100, F = Math.max(num(p.feather, 0), 0) * k;
    var rot = num(p.rotation, 0) * Math.PI / 180, cs = Math.cos(rot), sn = Math.sin(rot);
    var Ax = Math.max(cx - R.x, R.x + R.w - cx) + F + 4 * k, By = Math.max(cy - R.y, R.y + R.h - cy) + F + 4 * k;
    var Hx = Ax * Math.abs(cs) + By * Math.abs(sn), Hy = Ax * Math.abs(sn) + By * Math.abs(cs), Rad = Math.hypot(Ax, By);
    var sh = p.shape || 'circle', i, pts = [];
    function at(px, py) { return [cx + px * cs - py * sn, cy + px * sn + py * cs]; }
    function poly(l) { x.moveTo(l[0][0], l[0][1]); for (var j = 1; j < l.length; j++) { x.lineTo(l[j][0], l[j][1]); } x.closePath(); }
    x.beginPath();
    if (sh === 'circle') { x.arc(cx, cy, Math.max(Rad * K, 0), 0, TAU); }
    else if (sh === 'diamond') { poly([at(0, -2 * Hy * K), at(2 * Hx * K, 0), at(0, 2 * Hy * K), at(-2 * Hx * K, 0)]); }
    else if (sh === 'blinds') {
      var N = Math.max(Math.round(num(p.count, 8)), 1), Sw = 2 * Hx / N;
      for (i = 0; i < N; i++) { var xa = -Hx + i * Sw + Sw * (1 - K) / 2, xb = xa + Sw * Math.min(K, 1); poly([at(xa, Hy), at(xa, -Hy), at(xb, -Hy), at(xb, Hy)]); }
    } else if (sh === 'clock' && K < 0.999) {
      var R2 = Rad * 1.5, Sp = TAU * K, M = Math.max(Math.ceil(36 * K), 2);
      pts.push(at(0, 0));
      for (i = 0; i <= M; i++) { var aa = -Math.PI / 2 + Sp * i / M; pts.push(at(R2 * Math.cos(aa), R2 * Math.sin(aa))); }
      poly(pts);
    } else if (sh === 'star') {
      var Np = Math.max(Math.round(num(p.points, 5)), 3), Ri = 1.02 * Rad / Math.cos(Math.PI / Np) * K, Tw = (1 - Math.min(K, 1)) * Math.PI / Np;
      for (i = 0; i < 2 * Np; i++) { var as = -Math.PI / 2 + Tw + i * Math.PI / Np, rs = i % 2 === 0 ? 2 * Ri : Ri; pts.push(at(rs * Math.cos(as), rs * Math.sin(as))); }
      poly(pts);
    } else {
      var Wx = sh === 'splitV' ? Hx : Hx * K, Wy = sh === 'splitH' ? Hy : Hy * K;
      if (sh === 'clock') { Wx = Hx * 1.5; Wy = Hy * 1.5; }
      poly([at(-Wx, -Wy), at(Wx, -Wy), at(Wx, Wy), at(-Wx, Wy)]);
    }
  }
  P.shapeReveal = {
    dur: function (p) { return transTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, T = transTimes(p), q = transP(T, p, env.t), Tg = target(g, env), k = Tg.text ? Tg.scale : env.k;
      var Q = E(q.P, p.easing), K = Math.max(q.isOut ? 1 - Q : Q, 0);
      if (K <= 0.0005) { return; }
      var M = env.layer();
      revealPath(M, p, Tg.rect, K, k);
      M.fillStyle = '#000'; M.fill();
      var F = Math.max(num(p.feather, 0), 0) * k, Mb = M;
      if (F > 0.3) { Mb = env.layer(); env.blit(Mb, M, { blur: F * 0.4 }); }
      var L = env.layer();
      drawTarget(L, env, Tg);
      env.blit(L, Mb, { op: 'destination-in' });
      env.blit(g, L);
    }
  };
  // Mosaic: blocks shrink from the block size down to one pixel (the untouched layer)
  var pixCanvas = null;
  P.pixelate = {
    dur: function (p) { return transTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, T = transTimes(p), q = transP(T, p, env.t), Tg = target(g, env), k = Tg.text ? Tg.scale : env.k;
      var Q = E(q.P, p.easing), K = clamp(q.isOut ? Q : 1 - Q, 0, 1), st = Math.round(num(p.steps, 0));
      if (st > 0) { K = Math.ceil(K * st - 1e-6) / st; }
      var a = 1;
      if (p.fade !== false) { a = q.isOut ? 1 - clamp((q.P - 0.6) / 0.4, 0, 1) : clamp(q.P / 0.4, 0, 1); }
      if (a <= 0.004) { return; }
      var L = env.layer();
      drawTarget(L, env, Tg);
      var cell = Math.pow(Math.max(num(p.size, 64), 1), K) * k * env.px;
      if (cell <= 1.01) { env.blit(g, L, { a: a }); return; }
      var cw = L.canvas.width, ch = L.canvas.height, sw = Math.max(1, Math.round(cw / cell)), shh = Math.max(1, Math.round(ch / cell));
      if (!pixCanvas) { pixCanvas = document.createElement('canvas'); }
      pixCanvas.width = sw; pixCanvas.height = shh;
      var sx = pixCanvas.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(L.canvas, 0, 0, sw, shh);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = a; g.imageSmoothingEnabled = false;
      g.drawImage(pixCanvas, 0, 0, cw, ch);
      g.restore();
    }
  };

  // ------------------------------------------------------------------ INTERACTION
  var DASH = V.dashLayout(24, 20, 592, 320);
  function ctr(r) { return [r.x + r.w / 2, r.y + r.h / 2]; }
  var CUR_TARGETS = [DASH.nav[2], DASH.kpi[1], DASH.button];
  function cursorStart(p) { var v = p.startPoint; var q = (v && v.length === 2) ? v : [0.82, 0.86]; return [q[0] * W, q[1] * H]; }
  P.cursor = {
    dur: function (p) { return 0.5 + CUR_TARGETS.length * (Math.max(num(p.moveTime, 0.7), 0.05) + Math.max(num(p.holdTime, 0.8), 0)) + 0.9; },
    handles: function (p) { var s = cursorStart(p); return [{ id: 'startPoint', x: s[0], y: s[1], label: '' }]; },
    setupTime: function () { return 0; },
    draw: function (g, env) {
      var p = env.p, n = CUR_TARGETS.length, mv = Math.max(num(p.moveTime, 0.7), 0.05), ho = Math.max(num(p.holdTime, 0.8), 0), seg = mv + ho;
      var el = env.t - 0.5, K = el <= 0 ? -1 : Math.floor(el / seg), inn = (K >= 0 && K < n) ? el - K * seg : 0;
      var onT = K >= n || (K >= 0 && inn >= mv), Kc = Math.floor((el - mv) / seg), tc = -1;
      if (el >= mv && Kc >= 0 && Kc < n) { tc = el - mv - Kc * seg; }
      V.dash(g, DASH, { px: env.px });
      function tgt(k) { return k <= 0 ? cursorStart(p) : ctr(CUR_TARGETS[k - 1]); }
      var pos;
      if (K < 0) { pos = tgt(0); }
      else if (K >= n) { pos = tgt(n); }
      else if (inn >= mv) { pos = tgt(K + 1); }
      else {
        var a = tgt(K), b = tgt(K + 1), u = E(inn / mv, p.easing), dx = b[0] - a[0], dy = b[1] - a[1], bw = Math.sin(Math.PI * u) * num(p.arc, 14) / 100;
        pos = [a[0] + dx * u - dy * bw, a[1] + dy * u + dx * bw];
      }
      var press = 1;
      if (p.click !== false && tc >= 0) { var xx = (tc - 0.04) / 0.24; if (xx > 0 && xx < 1) { press = 1 - 0.18 * Math.sin(Math.PI * xx); } }
      var hand = p.style === 'hand' || (p.style === 'auto' && onT);
      var s = Math.max(num(p.size, 100), 1) / 100 * 0.8 * 1.6; // the host's CURSOR_K
      var rr = tc >= 0 ? clamp((tc - 0.04) / 0.6, 0, 1) : 1, rd = (8 + 64 * E(rr, 1)) * s;
      var ro = (p.ripple !== false && tc >= 0.04 && tc <= 0.64) ? 1 - clamp((tc - 0.04) / 0.6, 0, 1) : 0;
      if (ro > 0) {
        g.save();
        g.globalAlpha = ro;
        g.beginPath(); g.arc(pos[0], pos[1], rd / 2, 0, TAU);
        g.fillStyle = V.rgba(p.rippleColor || '#a78bfa', 0.22); g.fill();
        g.lineWidth = 3 * s; g.strokeStyle = p.rippleColor || '#a78bfa'; g.stroke();
        g.restore();
      }
      V.pointer(g, pos[0], pos[1], s * press, hand, p.color || '#ffffff', 1, env.px);
    }
  };

  var HOVER_TILES = [{ x: 112, y: 122, w: 120, h: 128, accent: C.v }, { x: 260, y: 122, w: 120, h: 128, accent: C.pink, accent2: C.v }, { x: 408, y: 122, w: 120, h: 128, accent: C.blue, accent2: C.v2 }];
  var HOVER_PERIOD = TAU / 0.75;
  function hoverPath(t) { return [W / 2 + 205 * Math.sin(t * 0.75), 186 + 30 * Math.sin(t * 1.5 + 0.6)]; }
  P.hover = {
    dur: function () { return HOVER_PERIOD; },
    draw: function (g, env) {
      var p = env.p, real = env.ptr.inside, manual = p.mode === 'manual';
      var rad = Math.max(num(p.radius, 150), 1) * env.k, sm = Math.max(num(p.smooth, 0.15), 0);
      function tip(ago) { if (real) { return env.ptr.at(ago) || [env.ptr.x, env.ptr.y]; } return hoverPath(env.t - ago); }
      HOVER_TILES.forEach(function (e) {
        var c = [e.x + e.w / 2, e.y + e.h / 2], Wt = 0, dir = [0, -1], side = 1;
        if (!manual) {
          var acc = 0;
          for (var i = 0; i < 6; i++) {
            var q = tip(sm * i / 5), d = Math.sqrt(Math.pow(q[0] - c[0], 2) + Math.pow(q[1] - c[1], 2)), qd = clamp(1 - d / rad, 0, 1);
            acc += qd * qd * (3 - 2 * qd);
          }
          Wt = acc / 6;
          var a0 = tip(0), dl = Math.max(Math.sqrt(Math.pow(a0[0] - c[0], 2) + Math.pow(a0[1] - c[1], 2)), 0.001);
          dir = [(a0[0] - c[0]) / dl, (a0[1] - c[1]) / dl];
          side = clamp((a0[0] - c[0]) / (rad * 0.5), -1, 1);
        } else {
          Wt = num(p.amount, 0) > 0 ? clamp(num(p.amount, 0) / 100, 0, 1) : 0.5 - 0.5 * Math.cos(TAU * env.t / 2.4);
        }
        var K = 1 + (p.animScale !== false ? num(p.scale, 40) / 100 * Wt : 0);
        var rot = p.animRotation ? num(p.angle, 15) * Wt * side * (p.move === 'away' ? -1 : 1) : 0;
        var tx = 0, ty = 0, Di = num(p.distance, 30) * env.k;
        if (p.animPosition) {
          if (p.move === 'toward' && !manual) { tx = dir[0] * Di * Wt; ty = dir[1] * Di * Wt; }
          else if (p.move === 'away' && !manual) { tx = -dir[0] * Di * Wt; ty = -dir[1] * Di * Wt; }
          else { ty = -Di * Wt; }
        }
        asLayer(g, env, c[0], c[1], { dx: tx, dy: ty, s: K, rot: rot }, function (x) {
          V.card(x, e.x, e.y, e.w, e.h, { kind: 'tile', accent: e.accent, accent2: e.accent2, px: env.px });
        });
      });
      if (!manual) {
        var q0 = tip(0);
        g.save();
        g.setLineDash([3, 5]); g.strokeStyle = 'rgba(196,181,253,.28)'; g.lineWidth = 1;
        g.beginPath(); g.arc(q0[0], q0[1], rad, 0, TAU); g.stroke();
        g.restore();
        if (!real) { V.pointer(g, q0[0], q0[1], 0.8, false, '#ffffff', 1, env.px); }
      }
    }
  };

  function zoomTimes(p) {
    var I = Math.max(num(p.inDur, 0.8), 0.001), Hh = Math.max(num(p.hold, 1.5), 0), O = Math.max(num(p.outDur, 0.8), 0.001);
    return { t0: 0.5, I: I, Hh: Hh, O: O, dur: 0.5 + I + (p.mode === 'in' ? 1.6 : Hh + O + 0.8) };
  }
  var ZDASH = V.dashLayout(20, 18, 600, 324);
  function zoomFocus(p) { var v = p.focus; return (v && v.length === 2) ? [v[0] * W, v[1] * H] : [ZDASH.frame.x + ZDASH.frame.w / 2, ZDASH.frame.y + ZDASH.frame.h / 2]; }
  function zoomK(p, t) {
    var T = zoomTimes(p), s = t - T.t0, K = 0;
    if (s > 0) {
      if (s < T.I) { K = E(s / T.I, p.easing); }
      else if (p.mode === 'in' || s < T.I + T.Hh) { K = 1; }
      else { K = 1 - E(clamp((s - T.I - T.Hh) / T.O, 0, 1), p.easing); }
    }
    return K;
  }
  P.smartZoom = {
    dur: function (p) { return zoomTimes(p).dur; },
    setupTime: function () { return 0; },
    handles: function (p, env) {
      var F = zoomFocus(p), K = zoomK(p, env.t), c = p.centerFocus === false ? 0 : 1;
      return [{ id: 'focus', x: F[0] + (W / 2 - F[0]) * K * c, y: F[1] + (H / 2 - F[1]) * K * c, label: '' }];
    },
    draw: function (g, env) {
      var p = env.p, K = zoomK(p, env.t), Z = Math.max(num(p.zoom, 180), 1) / 100, Zf = 1 + (Z - 1) * K, c = p.centerFocus === false ? 0 : 1, F = zoomFocus(p);
      g.save();
      g.beginPath(); g.rect(0, 0, W, H); g.clip();
      g.translate(F[0] + (W / 2 - F[0]) * K * c, F[1] + (H / 2 - F[1]) * K * c);
      g.scale(Zf, Zf);
      g.translate(-F[0], -F[1]);
      V.dash(g, ZDASH, { px: env.px });
      g.restore();
    }
  };

  P.spotlight = {
    dur: function (p) { return transTimes(p).dur; },
    draw: function (g, env) {
      var p = env.p, t = env.t, T = transTimes(p), isOut = p.mode === 'out' || (p.mode === 'inout' && t >= T.t1);
      var Z = isOut ? 1 - E(clamp((t - T.t1) / T.du, 0, 1), p.easing) : E(clamp((t - T.t0) / T.du, 0, 1), p.easing);
      if (p.mode === 'out' && t < T.t1) { Z = 1; }
      V.dash(g, DASH, { px: env.px });
      if (Z <= 0.0001) { return; }
      var targets = env.n >= 2 ? [DASH.kpi[1], DASH.chart] : [DASH.kpi[1]];
      var iris = (1 - Z) * Math.max(W, H), k = env.k;
      var M = env.layer();
      M.fillStyle = '#fff';
      targets.forEach(function (r) {
        var pad = num(p.padding, 18) * k + iris;
        V.rr(M, r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad, Math.max(num(p.roundness, 18), 0) * k + iris * 0.5);
        M.fill();
      });
      var fe = Math.max(num(p.feather, 10), 0) * k * 0.5, bl = Math.max(num(p.blur, 6), 0) * Z * k * 0.5;
      if (bl > 0.2) {
        var S = env.layer();
        V.dash(S, DASH, { px: env.px });
        var Bb = env.layer();
        env.blit(Bb, S, { blur: bl });
        env.blit(Bb, M, { op: 'destination-out', blur: fe });
        env.blit(g, Bb);
      }
      var Dm = env.layer();
      Dm.fillStyle = p.color || '#07040d';
      Dm.fillRect(0, 0, W, H);
      env.blit(Dm, M, { op: 'destination-out', blur: fe });
      env.blit(g, Dm, { a: clamp(num(p.dim, 65), 0, 100) / 100 * Z });
    }
  };

  // ------------------------------------------------------------------ APPEARANCE
  function blobs(x, t) {
    var B = [['#7c3aed', 0.26, 0.42, 150], ['#f0abfc', 0.7, 0.36, 130], ['#38bdf8', 0.5, 0.78, 120], ['#c4b5fd', 0.86, 0.74, 110]];
    B.forEach(function (b, i) {
      var a = TAU * t / 8 + i * 1.7, cx = W * (b[1] + 0.12 * Math.sin(a)), cy = H * (b[2] + 0.12 * Math.cos(a * (i % 2 ? 1 : 2) + i));
      var gr = x.createRadialGradient(cx, cy, 4, cx, cy, b[3]);
      gr.addColorStop(0, V.rgba(b[0], 0.95)); gr.addColorStop(1, V.rgba(b[0], 0));
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
    });
  }
  var GLASS_CONTENT = { x: W / 2 - 120, y: H / 2 - 50, w: 240, h: 100 };
  P.glass = {
    dur: function () { return 8; },
    draw: function (g, env) {
      var p = env.p, t = env.t;
      blobs(g, t);
      var isText = env.target === 'text', b = isText ? TB(g, env, 'letters', { maxW: 420, maxH: 150, size: 48 }) : null;
      var s = isText ? ktOf(b, env) : 0.5, R = isText ? b.rect : GLASS_CONTENT;
      var pad = Math.max(num(p.padding, 20), 0) * s, x0 = R.x - pad, y0 = R.y - pad, w = R.w + 2 * pad, h = R.h + 2 * pad;
      var rr = Math.max(0, Math.min(num(p.roundness, 24) * s, w / 2, h / 2));
      var L = env.layer();
      blobs(L, t);
      g.save();
      V.rr(g, x0, y0, w, h, rr); g.clip();
      env.blit(g, L, { blur: Math.max(num(p.blur, 30), 0) * s * 0.5 });
      g.restore();
      g.save();
      V.rr(g, x0, y0, w, h, rr);
      g.fillStyle = V.rgba(p.tint || '#ffffff', clamp(num(p.tintOpacity, 14), 0, 100) / 100); g.fill();
      var bw = Math.max(num(p.borderWidth, 1.5), 0) * Math.max(s, 0.6);
      if (bw > 0) { g.lineWidth = bw; g.strokeStyle = V.rgba(p.borderColor || '#ffffff', clamp(num(p.border, 35), 0, 100) / 100); g.stroke(); }
      g.restore();
      if (isText) { drawLines(g, b); return; }
      var c = GLASS_CONTENT, ic = 46;
      V.rr(g, c.x + 14, c.y + (c.h - ic) / 2, ic, ic, 13); g.fillStyle = V.vgrad(g, c.x, c.y, c.x + 60, c.y + 60, '#7c3aed', '#f0abfc'); g.fill();
      g.beginPath(); g.arc(c.x + 14 + ic / 2, c.y + c.h / 2, 9, 0, TAU); g.fillStyle = '#fff'; g.fill();
      V.line(g, c.x + 76, c.y + 32, 120, 9, 'rgba(255,255,255,.95)');
      V.line(g, c.x + 76, c.y + 50, 140, 6, 'rgba(255,255,255,.6)');
      V.line(g, c.x + 76, c.y + 63, 96, 6, 'rgba(255,255,255,.45)');
    }
  };

  P.gradient = {
    dur: function (p) { var s = Math.abs(num(p.speed, 0)); return s > 0.01 ? clamp(360 / s, 1, 30) : 4; },
    draw: function (g, env) {
      var p = env.p, isText = env.target === 'text', b = isText ? TB(g, env, 'letters', { size: 64 }) : null;
      var R = isText ? b.rect : { x: W / 2 - 150, y: H / 2 - 90, w: 300, h: 180 };
      var cx = R.x + R.w / 2, cy = R.y + R.h / 2, a = (num(p.angle, 90) + num(p.speed, 0) * env.t) * Math.PI / 180;
      var ux = Math.sin(a), uy = -Math.cos(a), sp = Math.max(num(p.spread, 100), 1) / 100, gr;
      if (p.shape === 'radial') {
        var rad = Math.max(R.w, R.h) / 2 * sp;
        gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rad, 1));
      } else {
        var hh = (Math.abs(R.w * ux) + Math.abs(R.h * uy)) / 2 * sp;
        gr = g.createLinearGradient(cx - ux * hh, cy - uy * hh, cx + ux * hh, cy + uy * hh);
      }
      gr.addColorStop(0, p.color1 || '#7c3aed'); gr.addColorStop(1, p.color2 || '#f0abfc');
      var blend = clamp(num(p.blend, 0), 0, 100) / 100;
      function shape(x, fill) {
        if (isText) { drawLines(x, b, fill); return; }
        x.save();
        V.rr(x, R.x, R.y, R.w, R.h, 26); x.fillStyle = fill; x.fill();
        x.globalCompositeOperation = 'destination-out';
        x.beginPath(); x.arc(R.x + 52, R.y + 52, 22, 0, TAU); x.fill();
        V.rr(x, R.x + 30, R.y + R.h - 56, R.w * 0.5, 14, 7); x.fill();
        V.rr(x, R.x + 30, R.y + R.h - 34, R.w * 0.32, 10, 5); x.fill();
        x.restore();
      }
      shape(g, gr);
      if (blend > 0) { g.save(); g.globalAlpha = blend; shape(g, isText ? '#ffffff' : '#1f1738'); g.restore(); }
    }
  };

  P.shadow = {
    light: true,
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, isText = env.target === 'text', b = isText ? TB(g, env, 'letters', { size: 64 }) : null;
      var s = isText ? ktOf(b, env) : 0.5, bob = 3 * Math.sin(TAU * env.t / 4);
      var op = clamp(num(p.opacity, 35), 0, 100) / 100, amb = op * 0.6 * clamp(num(p.ambient, 50) / 100, 0, 2);
      var a = num(p.angle, 180) * Math.PI / 180, dist = Math.max(num(p.distance, 18), 0) * s, soft = Math.max(num(p.softness, 40), 0) * s;
      var R = { x: W / 2 - 150, y: H / 2 - 88 + bob, w: 300, h: 176 };
      function silhouette(x, color) {
        if (isText) { x.save(); x.translate(0, bob); drawLines(x, b, color); x.restore(); return; }
        V.rr(x, R.x, R.y, R.w, R.h, 18); x.fillStyle = color; x.fill();
      }
      function shadowPass(alpha, d, blur) {
        if (alpha <= 0.002) { return; }
        g.save();
        g.shadowColor = V.rgba(p.color || '#0b0614', alpha);
        g.shadowBlur = blur * env.px;
        g.shadowOffsetX = Math.sin(a) * d * env.px;
        g.shadowOffsetY = -Math.cos(a) * d * env.px;
        silhouette(g, isText ? '#2e1065' : '#ffffff');
        g.restore();
      }
      shadowPass(amb, dist * 0.25, soft * 2.5 + 10 * s);
      shadowPass(op, dist, soft);
      if (isText) { g.save(); g.translate(0, bob); drawLines(g, b, '#2e1065'); g.restore(); return; }
      g.save();
      V.rr(g, R.x, R.y, R.w, R.h, 18); g.fillStyle = '#ffffff'; g.fill();
      V.rr(g, R.x + 22, R.y + 22, 44, 44, 12); g.fillStyle = V.vgrad(g, R.x, R.y, R.x + 70, R.y + 70, '#7c3aed', '#c084fc'); g.fill();
      V.line(g, R.x + 80, R.y + 30, 130, 10, '#2e1065');
      V.line(g, R.x + 80, R.y + 50, 90, 7, '#a397c4');
      V.line(g, R.x + 22, R.y + 92, 250, 7, '#d9d2ee');
      V.line(g, R.x + 22, R.y + 108, 200, 7, '#d9d2ee');
      V.rr(g, R.x + R.w - 116, R.y + R.h - 44, 94, 26, 13); g.fillStyle = V.vgrad(g, R.x, 0, R.x + R.w, 0, '#6d28d9', '#a78bfa'); g.fill();
      g.restore();
    }
  };

  // ------------------------------------------------------------------ UTILITIES
  P.smartEase = {
    dur: function () { return 3.4; },
    draw: function (g, env) {
      var p = env.p, f = V.bezier(num(p.x1, 0.75), num(p.y1, 0), num(p.x2, 0.25), num(p.y2, 1)), t = env.t;
      var xa = 120, xb = 520, y = 168, v;
      if (t < 0.35) { v = 0; } else if (t < 1.55) { v = f((t - 0.35) / 1.2); } else if (t < 2.05) { v = 1; } else if (t < 3.25) { v = 1 - f((t - 2.05) / 1.2); } else { v = 0; }
      g.save();
      g.strokeStyle = 'rgba(196,181,253,.22)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(xa, y + 52); g.lineTo(xb, y + 52); g.stroke();
      for (var i = 0; i <= 16; i++) {
        var gx = xa + (xb - xa) * f(i / 16);
        g.beginPath(); g.arc(gx, y + 52, i % 4 === 0 ? 3.2 : 2.2, 0, TAU); g.fillStyle = i % 4 === 0 ? '#c4b5fd' : 'rgba(196,181,253,.55)'; g.fill();
      }
      [xa, xb].forEach(function (kx) { g.save(); g.translate(kx, y + 52); g.rotate(Math.PI / 4); g.fillStyle = '#f0abfc'; g.fillRect(-5, -5, 10, 10); g.restore(); });
      var cx = xa + (xb - xa) * v;
      g.shadowColor = 'rgba(124,58,237,.55)'; g.shadowBlur = 18 * env.px;
      V.rr(g, cx - 34, y - 34, 68, 68, 18); g.fillStyle = V.vgrad(g, cx - 34, y - 34, cx + 34, y + 34, '#7c3aed', '#c4b5fd'); g.fill();
      g.shadowColor = 'transparent';
      g.beginPath(); g.arc(cx, y, 11, 0, TAU); g.fillStyle = '#fff'; g.fill();
      g.restore();
    }
  };

  // keyframes of the demo property: piecewise linear, so 'continue' has a speed to keep
  var LK = [[1.5, 0], [2.0, 90], [2.5, 120]];
  function keyVal(t) {
    if (t <= LK[0][0]) { return LK[0][1]; }
    for (var i = 1; i < LK.length; i++) { if (t <= LK[i][0]) { var a = LK[i - 1], b = LK[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } }
    return LK[LK.length - 1][1];
  }
  function mod(a, b) { return ((a % b) + b) % b; }
  function loopVal(p, t) {
    var nk = Math.max(Math.round(num(p.keys, 0)), 0), last = LK.length - 1, side = p.side || 'out', type = p.type || 'cycle';
    var ka, kb, Ld, e, cyc, r;
    if (t > LK[last][0] && (side === 'out' || side === 'both')) {
      ka = LK[nk > 0 ? Math.max(last - nk, 0) : 0]; kb = LK[last]; Ld = kb[0] - ka[0];
      if (type === 'continue') { var v0 = (LK[last][1] - LK[last - 1][1]) / (LK[last][0] - LK[last - 1][0]); return kb[1] + v0 * (t - kb[0]); }
      if (type === 'pingpong') { e = t - kb[0]; cyc = Math.floor(e / Ld); r = e - cyc * Ld; return keyVal(cyc % 2 === 0 ? kb[0] - r : ka[0] + r); }
      var tt = ka[0] + mod(t - ka[0], Ld), v = keyVal(tt);
      if (type === 'offset') { v += Math.floor((t - ka[0]) / Ld) * (kb[1] - ka[1]); }
      return v;
    }
    if (t < LK[0][0] && (side === 'in' || side === 'both')) {
      ka = LK[0]; kb = LK[nk > 0 ? Math.min(nk, last) : last]; Ld = kb[0] - ka[0];
      if (type === 'continue') { var v1 = (LK[1][1] - LK[0][1]) / (LK[1][0] - LK[0][0]); return ka[1] + v1 * (t - ka[0]); }
      if (type === 'pingpong') { e = ka[0] - t; cyc = Math.floor(e / Ld); r = e - cyc * Ld; return keyVal(cyc % 2 === 0 ? ka[0] + r : kb[0] - r); }
      var t2 = ka[0] + mod(t - ka[0], Ld), v2 = keyVal(t2);
      if (type === 'offset') { v2 += Math.floor((t - ka[0]) / Ld) * (kb[1] - ka[1]); }
      return v2;
    }
    return keyVal(t);
  }
  var LOOP_DUR = 4.6;
  P.loop = {
    dur: function () { return LOOP_DUR; },
    draw: function (g, env) {
      var p = env.p, i, lo = Infinity, hi = -Infinity, N = 92;
      for (i = 0; i <= N; i++) { var s = loopVal(p, LOOP_DUR * i / N); lo = Math.min(lo, s); hi = Math.max(hi, s); }
      var span = Math.max(hi - lo, 1), x0 = 90, x1 = W - 90;
      function X(v) { return x0 + (x1 - x0) * (v - lo) / span; }
      var gx0 = 40, gx1 = W - 40, gy0 = 236, gy1 = 326;
      function GX(t) { return gx0 + (gx1 - gx0) * t / LOOP_DUR; }
      function GY(v) { return gy1 - 8 - (gy1 - gy0 - 16) * (v - lo) / span; }
      g.save();
      V.rr(g, gx0 - 8, gy0 - 8, gx1 - gx0 + 16, gy1 - gy0 + 16, 10); g.fillStyle = 'rgba(255,255,255,.03)'; g.fill(); g.strokeStyle = C.line; g.stroke();
      g.fillStyle = 'rgba(124,58,237,.16)'; g.fillRect(GX(LK[0][0]), gy0 - 8, GX(LK[2][0]) - GX(LK[0][0]), gy1 - gy0 + 16);
      g.beginPath();
      for (i = 0; i <= 160; i++) { var tt = LOOP_DUR * i / 160, yy = GY(loopVal(p, tt)); if (i) { g.lineTo(GX(tt), yy); } else { g.moveTo(GX(tt), yy); } }
      g.strokeStyle = '#c4b5fd'; g.lineWidth = 1.8; g.lineJoin = 'round'; g.stroke();
      LK.forEach(function (k) { g.save(); g.translate(GX(k[0]), GY(k[1])); g.rotate(Math.PI / 4); g.fillStyle = '#f0abfc'; g.fillRect(-4, -4, 8, 8); g.restore(); });
      g.fillStyle = '#fff'; g.fillRect(GX(env.t) - 0.75, gy0 - 8, 1.5, gy1 - gy0 + 16);
      var cx = X(loopVal(p, env.t)), cy = 128;
      g.strokeStyle = 'rgba(196,181,253,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 - 30, cy + 46); g.lineTo(x1 + 30, cy + 46); g.stroke();
      g.shadowColor = 'rgba(124,58,237,.5)'; g.shadowBlur = 16 * env.px;
      V.rr(g, cx - 32, cy - 32, 64, 64, 18); g.fillStyle = V.vgrad(g, cx - 32, cy - 32, cx + 32, cy + 32, '#7c3aed', '#f0abfc'); g.fill();
      g.shadowColor = 'transparent';
      g.beginPath(); g.arc(cx, cy, 10, 0, TAU); g.fillStyle = '#fff'; g.fill();
      g.restore();
    }
  };

  var ANCHORS = { tl: [0, 0], t: [0.5, 0], tr: [1, 0], l: [0, 0.5], c: [0.5, 0.5], r: [1, 0.5], bl: [0, 1], b: [0.5, 1], br: [1, 1] };
  P.anchor = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, f = ANCHORS[p.pos] || ANCHORS.c, R = { x: W / 2 - 130, y: H / 2 - 78, w: 260, h: 156 };
      var ax = R.x + f[0] * R.w, ay = R.y + f[1] * R.h, ph = TAU * env.t / 3;
      g.save();
      g.setLineDash([4, 5]); g.strokeStyle = 'rgba(196,181,253,.35)'; g.lineWidth = 1.2;
      V.rr(g, R.x, R.y, R.w, R.h, 14); g.stroke();
      g.restore();
      asLayer(g, env, ax, ay, { rot: 12 * Math.sin(ph), s: 1 + 0.07 * Math.sin(ph + 1.2), a: 0.96 }, function (x) {
        V.card(x, R.x, R.y, R.w, R.h, { kind: 'hero', title: env.text, px: env.px, r: 14 });
      });
      g.save();
      g.strokeStyle = '#fff'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(ax, ay, 7, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(ax - 13, ay); g.lineTo(ax - 4, ay); g.moveTo(ax + 4, ay); g.lineTo(ax + 13, ay);
      g.moveTo(ax, ay - 13); g.lineTo(ax, ay - 4); g.moveTo(ax, ay + 4); g.lineTo(ax, ay + 13); g.stroke();
      g.beginPath(); g.arc(ax, ay, 2.2, 0, TAU); g.fillStyle = '#f0abfc'; g.fill();
      g.restore();
    }
  };

  SF.previews = P;
  SF.previewUtil = { counterText: counterText, loopVal: loopVal, typingSched: typingSched };
  // shared pieces for the previews in preview/pv-*.js
  SF.pvk = { timeline: timeline, cutT: cutT, holdT: holdT, TB: TB, ktOf: ktOf, drawLines: drawLines, target: target, drawTarget: drawTarget, asLayer: asLayer,
    E01: E01, dirOf: dirOf, layerBar: layerBar, CARD: CARD };
})();
