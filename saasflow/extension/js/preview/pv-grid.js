/* SaaSFlow previews - Grids & layouts: Grid Builder (focus camera, 3D wall, builds), manual focus keys for grids
 * and carousels, radial, scatter and deck layouts. The math follows the host expressions, in stage pixels. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, E = V.E, TAU = Math.PI * 2, D2R = Math.PI / 180;
  var KINDS = ['kpi', 'chart', 'list', 'hero', 'profile', 'tile', 'bar', 'form'];
  var ACC = [V.C.v, V.C.pink, V.C.blue, V.C.green, V.C.amber, V.C.v2, V.C.red, V.C.v];

  function count(env, d) { return env.n >= 2 ? Math.min(env.n, 12) : d; }
  function hashN(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function opts(env, k) { return { kind: KINDS[k % 8], accent: ACC[k % 8], title: k ? 'Card ' + (k + 1) : env.text, px: env.px, seed: k, shadow: false }; }
  // a card centred on (x, y): scale sx/sy, rotation (deg), opacity, blur (stage px)
  function item(g, env, it, w, h) {
    if (!(it.a > 0.004) || !(Math.abs(it.sx) > 0.002) || !(Math.abs(it.sy) > 0.002)) { return; }
    g.save();
    g.globalAlpha = clamp(it.a, 0, 1);
    if (it.blur > 0.3) { g.filter = 'blur(' + it.blur.toFixed(1) + 'px)'; }
    g.translate(it.x, it.y);
    if (it.rot) { g.rotate(it.rot * D2R); }
    g.scale(it.sx, it.sy);
    V.card(g, -w / 2, -h / 2, w, h, opts(env, it.k));
    g.restore();
  }
  // a card in 3D: centre c (stage px, 0 = stage centre), turned rx then ry (degrees), drawn as an affine quad
  function rot3(v, rx, ry) {
    var cy = Math.cos(ry * D2R), sy = Math.sin(ry * D2R), cx = Math.cos(rx * D2R), sx = Math.sin(rx * D2R);
    var x1 = v[0] * cy + v[2] * sy, z1 = -v[0] * sy + v[2] * cy;
    return [x1, v[1] * cx - z1 * sx, v[1] * sx + z1 * cx];
  }
  function cam(env) { var d = 2667 * env.k; return { dist: d, zoom: d }; }
  function quad(g, env, it, w, h) {
    if (!(it.a > 0.004)) { return; }
    var C = cam(env), c = [it.x - W / 2, it.y - H / 2, it.z || 0];
    var hw = w * it.sx / 2, hh = h * it.sy / 2;
    var pt = function (u, v) { var q = rot3([u, v, 0], it.rx || 0, it.ry || 0); return X.project(C, [c[0] + q[0], c[1] + q[1], c[2] + q[2]]); };
    var p0 = pt(-hw, -hh), p1 = pt(hw, -hh), p2 = pt(-hw, hh);
    if (!p0 || !p1 || !p2) { return; }
    g.save();
    g.globalAlpha = clamp(it.a, 0, 1);
    if (it.blur > 0.3) { g.filter = 'blur(' + it.blur.toFixed(1) + 'px)'; }
    g.transform((p1[0] - p0[0]) / w, (p1[1] - p0[1]) / w, (p2[0] - p0[0]) / h, (p2[1] - p0[1]) / h, p0[0], p0[1]);
    V.card(g, 0, 0, w, h, opts(env, it.k));
    g.restore();
  }
  function depthOf(env, it) { var p = X.project(cam(env), [it.x - W / 2, it.y - H / 2, it.z || 0]); return p ? p[2] : 0; }
  // a little keyframe track along the bottom of the stage: diamonds at times ks over [0, dur], playhead at t
  function keyTrack(g, env, ks, dur, lbl) {
    var x0 = 70, x1 = W - 70, y = H - 26;
    g.save();
    V.rr(g, x0 - 14, y - 13, x1 - x0 + 28, 26, 9); g.fillStyle = 'rgba(10,6,24,.66)'; g.fill();
    g.strokeStyle = 'rgba(196,181,253,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    ks.forEach(function (k) {
      var x = x0 + (x1 - x0) * clamp(k.t / dur, 0, 1), s = 5.5;
      g.globalAlpha = k.a === undefined ? 1 : k.a;
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath();
      g.fillStyle = k.hold ? V.C.amber : V.C.v2; g.fill();
      if (k.v !== undefined) { g.font = '700 9px ' + V.FONT_EN; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.direction = 'ltr'; g.fillText(String(k.v), x, y - 7); }
    });
    g.globalAlpha = 1;
    var px = x0 + (x1 - x0) * clamp(env.t / dur, 0, 1);
    g.strokeStyle = V.C.pink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, y - 11); g.lineTo(px, y + 11); g.stroke();
    if (lbl) { X.tag(g, lbl, x0 - 12, y - 40); }
    g.restore();
  }

  // ---------------------------------------------------------------- Grid Builder
  function gridModel(p, env, n) {
    var k = env.k, Co = clamp(Math.round(num(p.columns, 3)), 1, n), Ro = Math.ceil(n / Co), fl = p.flow || 'rows';
    var Cu = fl === 'cols' ? Math.ceil(n / Ro) : Co;
    var cw = (num(p.cellW, 0) > 0 ? num(p.cellW, 0) : 360) * k, ch = (num(p.cellH, 0) > 0 ? num(p.cellH, 0) : 220) * k;
    var gx = num(p.gapX, 40) * k, gy = num(p.gapY, 40) * k, px = cw + gx, py = ch + gy, of = num(p.brick, 0) / 100;
    var cell = function (i) {
      i = clamp(Math.round(i), 0, n - 1);
      var r, c;
      if (fl === 'cols') { r = i % Ro; c = Math.floor(i / Ro); }
      else { r = Math.floor(i / Co); c = i % Co; if (fl === 'rtl' || (fl === 'snake' && r % 2 === 1)) { c = Co - 1 - c; } }
      var x = (c - (Cu - 1) / 2) * px, y = (r - (Ro - 1) / 2) * py;
      if (Ro > 1) { x += (r % 2 === 1 ? 0.5 : -0.5) * of * px; }
      return [x, y, r, c];
    };
    return { Co: Co, Ro: Ro, Cu: Cu, cw: cw, ch: ch, px: px, py: py, of: of, gw: Cu * px - gx + (Ro > 1 ? Math.abs(of) * px : 0), gh: Ro * py - gy, cell: cell };
  }
  function gridFocus(p, t, n) {
    var f = num(p.focus, 1) - 1, mo = p.motion || 'manual';
    if (mo !== 'manual' && t > 0) {
      var ho = Math.max(num(p.hold, 1.2), 0), mv = Math.max(num(p.move, 0.8), 0.01), seg = ho + mv;
      var kk = Math.floor(t / seg), fr = clamp((t - kk * seg - ho) / mv, 0, 1);
      f += kk + E(fr, p.easing || 'inout');
    }
    if (mo === 'loop') { f = f - n * Math.floor(f / n); } else { f = clamp(f, 0, n - 1); }
    return f;
  }
  function gridBuildTime(p, n) { return (p.build && p.build !== 'none') ? Math.max(num(p.buildDur, 0.6), 0.05) + Math.max(num(p.stagger, 0.06), 0) * (n - 1) : 0; }
  P.gridBuilder = {
    dur: function (p, env) {
      var n = count(env, 6), b = gridBuildTime(p, n) + (p.buildOut ? gridBuildTime(p, n) + 0.6 : 0);
      if (p.motion === 'step' || p.motion === 'loop') { return clamp(n * (Math.max(num(p.hold, 1.2), 0) + Math.max(num(p.move, 0.8), 0.01)) + 0.4, Math.max(3, b + 1), 30); }
      return Math.max(3, b + 1.2);
    },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = count(env, 6), M = gridModel(p, env, n), is3 = !!p.threeD;
      var f = gridFocus(p, t, n), lp = p.motion === 'loop', f0 = Math.floor(f), ft = f - f0, f1 = lp ? (f0 + 1) % n : Math.min(f0 + 1, n - 1);
      var qa = M.cell(f0), qb = M.cell(f1), Q = [0, 1, 2, 3].map(function (j) { return qa[j] + (qb[j] - qa[j]) * ft; });
      var B = p.fitFrame ? Math.min(W * 0.9 / Math.max(M.gw, 1), H * 0.9 / Math.max(M.gh, 1)) : 1;
      var Cl = Math.min(W / M.cw, H / M.ch), zm = clamp(num(p.zoom, 0), 0, 100) / 100;
      var ze = zm * (1 - clamp(num(p.travel, 30), 0, 100) / 100 * Math.sin(Math.PI * ft)), zs = B * Math.pow(Cl / B, ze);
      var bs = p.build || 'scale', bo = p.buildOrder || 'forward', bd = Math.max(num(p.buildDur, 0.6), 0.01), sg = Math.max(num(p.stagger, 0.06), 0);
      var dur = this.dur(p, env), items = [];
      for (var i = 0; i < n; i++) {
        var me = M.cell(i), dr = me[2] - Q[2], dc = me[3] - Q[3], w = clamp(1 - Math.sqrt(dr * dr + dc * dc), 0, 1);
        var ba = 1;
        if (bs !== 'none') {
          var rk = i, mr = n - 1;
          if (bo === 'backward') { rk = n - 1 - i; }
          else if (bo === 'center') { var u = me[3] - (M.Cu - 1) / 2, v = me[2] - (M.Ro - 1) / 2; rk = Math.sqrt(u * u + v * v); mr = Math.sqrt(Math.pow((M.Cu - 1) / 2, 2) + Math.pow((M.Ro - 1) / 2, 2)); }
          else if (bo === 'diagonal') { rk = me[2] + me[3]; mr = M.Ro + M.Cu - 2; }
          else if (bo === 'random') { rk = hashN(i + 7.31) * (n - 1); }
          ba = E(clamp((t - rk * sg) / bd, 0, 1), p.buildEase || 'back');
          if (p.buildOut) { ba = Math.min(ba, 1 - E(clamp((t - (dur - 0.15 - bd - mr * sg + rk * sg)) / bd, 0, 1), p.buildEase || 'back')); }
        }
        var bc = clamp(ba, 0, 1), dist = num(p.buildDist, 120) * env.k;
        var K = clamp(num(p.cellScale, 100), 0, 1000) / 100 * zs * (1 + (num(p.focusScale, 100) / 100 - 1) * w);
        if (bs === 'scale') { K *= Math.max(ba, 0); }
        if (bs === 'fly' && !is3) { K *= 1 + 2 * (1 - bc); }
        var dm = clamp(num(p.dim, 100), 0, 100) / 100;
        var it = { k: i, a: (dm + (1 - dm) * w) * ((bs === 'none' || bs === 'scale') ? 1 : bc), blur: num(p.blur, 0) * (1 - w) * env.k * 1.5, sx: K, sy: K, rx: 0, ry: 0, rot: 0 };
        var pa = 1 - Math.pow(1 - zm, 3), x = (me[0] - pa * Q[0]) * zs, y = (me[1] - pa * Q[1]) * zs, z = 0;
        if (is3) {
          var cv = num(p.curve, 0) * D2R;
          if (Math.abs(cv) > 0.001) { var Rc = Math.max(M.gw * zs, 1) / Math.abs(cv), ph = x / Rc, sn = cv > 0 ? 1 : -1; x = Rc * Math.sin(ph); z = -sn * Rc * (1 - Math.cos(ph)); it.ry += sn * ph / D2R; }
          z -= num(p.depth, 0) * env.k * w;
          if (bs === 'fly') { z -= (1 - bc) * dist * 6; }
          if (bs === 'flip') { it.rx -= 90 * (1 - bc); }
          var q = rot3([x, y, z], num(p.tiltX, 0), num(p.tiltY, 0));
          x = q[0]; y = q[1]; z = q[2]; it.rx += num(p.tiltX, 0); it.ry += num(p.tiltY, 0);
        } else if (bs === 'flip') { it.sy *= bc; }
        if (bs === 'rise') { y += (1 - bc) * dist; }
        it.x = W / 2 + x; it.y = H / 2 + y; it.z = z;
        items.push(it);
      }
      var w0 = 360 * env.k, h0 = 220 * env.k;
      if (num(p.cellW, 0) > 0 && p.fit === 'fit') { var fk = Math.min(M.cw / w0, M.ch / h0); items.forEach(function (it) { it.sx *= fk; it.sy *= fk; }); }
      if (is3) {
        items.sort(function (a, b) { return depthOf(env, a) - depthOf(env, b); });
        items.forEach(function (it) { quad(g, env, it, w0, h0); });
      } else { items.forEach(function (it) { item(g, env, it, w0, h0); }); }
    }
  };

  // ---------------------------------------------------------------- manual focus keys: an overview with the camera frame
  function keysPlan(p, n) {
    var op = p.op || 'go', from = op === 'prev' ? 3 : 2, to;
    if (op === 'next') { to = from >= n ? 1 : from + 1; }
    else if (op === 'prev') { to = from <= 1 ? n : from - 1; }
    else { to = Math.round(num(p.cell, 0)) >= 1 ? Math.min(Math.round(num(p.cell, 0)), n) : 5; if (op === 'go') { from = 1; } }
    var mv = Math.max(num(p.move, 0.8), 0), t0 = 0.5;
    return { op: op, from: from, to: to, t0: t0, mv: mv, t1: t0 + mv, hold: Math.max(num(p.hold, 1), 0) };
  }
  function keyValue(K, t, ease) {
    if (K.mv <= 0) { return t >= K.t0 ? K.to : K.from; }
    if (ease === 'hold') { return t >= K.t1 ? K.to : K.from; }
    var u = clamp((t - K.t0) / K.mv, 0, 1);
    u = ease === 'linear' ? u : (ease === 'strong' ? V.smooth(V.smooth(u)) : V.smooth(u));
    return K.from + (K.to - K.from) * u;
  }
  function keyMarks(K, ease, t, dur) {
    if (K.op === 'clear') { var a = clamp(1 - (t - 0.8) / 0.6, 0, 1); return [{ t: K.t0, v: K.from, a: a }, { t: K.t0 + 0.8, v: K.to, a: a }, { t: K.t0 + 1.6, v: K.from, a: a }]; }
    var hold = ease === 'hold';
    if (K.mv <= 0) { return [{ t: K.t0, v: K.to, hold: hold }]; }
    return [{ t: K.t0, v: K.from, hold: hold }, { t: K.t1, v: K.to, hold: hold }];
  }
  P.gridKey = {
    dur: function (p) { var K = keysPlan(p, 6); return Math.max(3, K.t1 + K.hold + 0.6); },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = 6, K = keysPlan(p, n), dur = this.dur(p);
      var M = gridModel({ columns: 3, gapX: 40, gapY: 40 }, env, n), f = keyValue(K, t, p.ease) - 1;
      if (K.op === 'clear') { f = K.from - 1; }
      var sc = 1.05, oy = -24;
      for (var i = 0; i < n; i++) {
        var me = M.cell(i), d = Math.abs(i - f), w = clamp(1 - d, 0, 1);
        item(g, env, { k: i, x: W / 2 + me[0] * sc, y: H / 2 + oy + me[1] * sc, sx: sc * (1 + 0.06 * w), sy: sc * (1 + 0.06 * w), a: 0.55 + 0.45 * w }, 360 * env.k, 220 * env.k);
      }
      var a = M.cell(Math.floor(f)), b = M.cell(Math.min(Math.floor(f) + 1, n - 1)), u = f - Math.floor(f);
      var cx = W / 2 + (a[0] + (b[0] - a[0]) * u) * sc, cy = H / 2 + oy + (a[1] + (b[1] - a[1]) * u) * sc, fw = 360 * env.k * sc + 16, fh = 220 * env.k * sc + 16;
      g.save();
      g.strokeStyle = V.C.pink; g.lineWidth = 2; g.setLineDash([7, 5]);
      V.rr(g, cx - fw / 2, cy - fh / 2, fw, fh, 10); g.stroke();
      g.restore();
      keyTrack(g, env, keyMarks(K, p.ease, t, dur), dur, 'Focus Cell ' + (Math.round((f + 1) * 10) / 10));
    }
  };
  P.carouselKey = {
    dur: function (p) { var K = keysPlan(p, 5); return Math.max(3, K.t1 + K.hold + 0.6); },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = 5, K = keysPlan(p, n), dur = this.dur(p), off = keyValue(K, t, p.ease) - 1;
      if (K.op === 'clear') { off = K.from - 1; }
      var sp = 150, items = [];
      for (var i = 0; i < n; i++) {
        var D = i - off;
        D = ((D % n) + n) % n; if (D >= n / 2) { D -= n; }
        var AD = Math.abs(D), sg = D < 0 ? -1 : 1, A1 = Math.min(AD, 1);
        items.push({ k: i, x: W / 2 + (AD <= 1 ? D * sp : sg * (sp + (AD - 1) * sp * 0.35)), y: H / 2 - 26, z: A1 * 110 + Math.max(AD - 1, 0) * 6, ry: sg * 55 * A1, rx: 0,
          sx: 1, sy: 1, a: clamp((n / 2 - AD) * 2, 0, 1) * (1 - 0.35 * clamp(AD / 3, 0, 1)) });
      }
      items.sort(function (a, b) { return b.z - a.z; });
      items.forEach(function (it) { quad(g, env, it, 170, 108); });
      keyTrack(g, env, keyMarks(K, p.ease, t, dur), dur, 'Active Item ' + (Math.round((off + 1) * 10) / 10));
    }
  };

  // ---------------------------------------------------------------- Radial Layout
  P.radialLayout = {
    dur: function (p) { return (num(p.spin, 0) !== 0) ? 6 : Math.max(3, (p.build !== 'none' ? num(p.buildDur, 1) * 1.6 : 0) + 1.4); },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = count(env, 8), k = env.k, sh = p.shape || 'circle', rd = num(p.radius, 360) * k, a0 = num(p.startAngle, -90), ar = num(p.arc, 180);
      var dir = p.reverse ? -1 : 1, items = [], bu = p.build || 'burst', du = Math.max(num(p.buildDur, 1), 0.01);
      for (var i = 0; i < n; i++) {
        var th, R = rd;
        if (sh === 'arc') { th = a0 + dir * (n > 1 ? (i / (n - 1) - 0.5) * Math.min(ar, 360) : 0); }
        else if (sh === 'spiral') { th = a0 + dir * i * ar / n; R = rd + i * num(p.growth, 40) * k; }
        else if (sh === 'sunflower') { th = a0 + dir * i * 137.508; R = num(p.spacing, 70) * k * Math.sqrt(i + 0.5); }
        else { th = a0 + dir * i * 360 / n; }
        th += num(p.turn, 0) + num(p.spin, 0) * t;
        var ex = clamp(num(p.expand, 100), 0, 500) / 100, pop = clamp(clamp(num(p.reveal, 100), 0, 100) / 100 * n - i, 0, 1);
        if (bu === 'burst') { ex *= E(clamp(t / du, 0, 1), p.easing || 'back'); pop = Math.min(pop, clamp(t / du * 3, 0, 1)); }
        else if (bu === 'reveal') { var st = du / n; pop = Math.min(pop, E(clamp((t - i * st) / Math.max(st * 2.5, 0.01), 0, 1), p.easing || 'back')); }
        var lx = R * ex * Math.cos(th * D2R), ly = R * ex * Math.sin(th * D2R), tl = num(p.tilt, 0) * D2R, lz = ly * Math.sin(tl);
        ly *= Math.cos(tl);
        var d01 = R * ex > 0.001 ? clamp((lz / (R * ex) + 1) / 2, 0, 1) : 0, ds = clamp(num(p.depthScale, 0), 0, 100) / 100;
        var s = Math.max(pop, 0) * (1 - ds * d01) * 0.62, al = p.align === 'out' ? th + 90 : (p.align === 'in' ? th - 90 : 0);
        items.push({ k: i, x: W / 2 + lx, y: H / 2 + ly, z: lz, sx: s, sy: s, rot: al, a: clamp(pop * 4, 0, 1) * (1 - ds * 0.6 * d01) });
      }
      g.save(); g.strokeStyle = 'rgba(196,181,253,.18)'; g.setLineDash([3, 5]);
      g.beginPath(); g.ellipse(W / 2, H / 2, 4, 4, 0, 0, TAU); g.stroke(); g.restore();
      items.sort(function (a, b) { return b.z - a.z; });
      items.forEach(function (it) { item(g, env, it, 150, 96); });
    }
  };

  // ---------------------------------------------------------------- Scatter & Assemble
  var HOME = [[-160, -78], [0, -78], [160, -78], [-160, 46], [0, 46], [160, 46], [-80, 150], [80, 150]];
  P.scatterLayout = {
    dur: function (p, env) { var n = count(env, 6); return p.motion === 'manual' ? 4 : Math.max(3, num(p.duration, 1.2) + num(p.stagger, 0.05) * (n - 1) + 1.4); },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = Math.min(count(env, 6), 8), k = env.k, mo = p.motion || 'assemble', items = [];
      for (var i = 0; i < n; i++) {
        var sd = Math.round(num(p.seed, 1)) * 17.17 + i * 3.731, a = clamp(num(p.amount, 100), 0, 100) / 100;
        if (mo !== 'manual') {
          var od = p.order || 'random', rk = od === 'backward' ? n - 1 - i : (od === 'random' ? hashN(sd + 9.1) * (n - 1) : i);
          var p2 = E(clamp((t - 0.4 - rk * Math.max(num(p.stagger, 0.05), 0)) / Math.max(num(p.duration, 1.2), 0.01), 0, 1), p.easing || 'expo');
          a = mo === 'assemble' ? 1 - p2 : p2;
        }
        var h1 = hashN(sd + 1.1) - 0.5, h2 = hashN(sd + 2.2) - 0.5, h3 = hashN(sd + 3.3) - 0.5, h4 = hashN(sd + 4.4) - 0.5;
        var dr = num(p.drift, 0) * k * Math.min(Math.abs(a), 1);
        var dx = dr * (Math.sin(t * 0.9 + h1 * 40) + 0.5 * Math.sin(t * 1.7 + h2 * 40)) / 1.5, dy = dr * (Math.sin(t * 0.8 + h3 * 40) + 0.5 * Math.sin(t * 1.5 + h4 * 40)) / 1.5;
        var sx = h1 * num(p.width, 1600) * k + dx, sy = h2 * num(p.height, 900) * k + dy, sz = h3 * num(p.depth, 0) * k;
        var hm = HOME[i % 8], scl = 1 + h4 * 2 * clamp(num(p.scaleRange, 40), 0, 100) / 100, s = (1 + a * (scl - 1)) * 0.78;
        var per = 1 + sz * a / 900;
        items.push({ k: i, x: W / 2 + hm[0] + (sx - hm[0]) * a, y: H / 2 - 20 + hm[1] + (sy - hm[1] + 20) * a, sx: s / per, sy: s / per, z: sz * a,
          rot: a * h3 * 2 * num(p.rotate, 90), a: 1 - clamp(a, 0, 1) * (1 - clamp(num(p.fade, 0), 0, 100) / 100), blur: clamp(a, 0, 1) * num(p.blur, 8) * k * 1.5 });
      }
      items.sort(function (a, b) { return b.z - a.z; });
      items.forEach(function (it) { item(g, env, it, 150, 96); });
    }
  };

  // ---------------------------------------------------------------- Deck & Fan
  P.deckLayout = {
    dur: function (p, env) { var n = count(env, 5); return p.motion === 'manual' ? (num(p.lift, 0) > 0 ? 3 : 2.5) : Math.max(3, num(p.duration, 0.9) + num(p.stagger, 0.06) * (n - 1) + 1.6); },
    draw: function (g, env) {
      var p = env.p, t = env.t, n = Math.min(count(env, 5), 9), k = env.k, st = p.style || 'fan', mo = p.motion || 'out', items = [];
      for (var i = n - 1; i >= 0; i--) {
        var u = i - (n - 1) / 2, sd = Math.round(num(p.seed, 1)) * 11.3 + i * 2.917, a = clamp(num(p.spread, 100), 0, 100) / 100;
        if (mo !== 'manual') { var p2 = E(clamp((t - 0.4 - i * Math.max(num(p.stagger, 0.06), 0)) / Math.max(num(p.duration, 0.9), 0.01), 0, 1), p.easing || 'back'); a = mo === 'out' ? p2 : 1 - p2; }
        var fx = 0, fy = 0, fr = 0, ms = num(p.messy, 6);
        if (st === 'fan') { var ph = u * num(p.angle, 10) * D2R, R = num(p.radius, 900) * k; fx = R * Math.sin(ph); fy = R * (1 - Math.cos(ph)); fr = ph / D2R; }
        else if (st === 'cascade') { fx = u * num(p.offsetX, 60) * k; fy = u * num(p.offsetY, 40) * k; }
        else if (st === 'pile') { fx = (hashN(sd + 1.7) - 0.5) * 2 * num(p.offsetX, 60) * k; fy = (hashN(sd + 2.9) - 0.5) * 2 * num(p.offsetY, 40) * k; fr = (hashN(sd + 4.1) - 0.5) * 2 * ms; }
        else { fx = u * (num(p.spacing, 0) > 0 ? num(p.spacing, 0) * k : 150); }
        if (st !== 'pile') { fr += (hashN(sd + 4.1) - 0.5) * 2 * ms * 0.25; }
        var lx = fx * a, ly = fy * a - (1 - a) * i * 1.5, rz = fr * a, s = 0.82;
        if (Math.round(num(p.lift, 0)) === i + 1) { var la = num(p.liftAmount, 120) * k * clamp(t / 0.5, 0, 1); lx += la * Math.sin(rz * D2R); ly -= la * Math.cos(rz * D2R); s *= 1.06; }
        items.push({ k: i, x: W / 2 + lx, y: H / 2 - 30 + ly, sx: s, sy: s, rot: rz, a: 1 });
      }
      items.forEach(function (it) { item(g, env, it, 110, 160); });
    }
  };
})();
