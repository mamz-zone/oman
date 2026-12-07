/* SaaSFlow previews - Physics (Gravity, Orbit, Wind, Magnet), light transitions (Light Leak, Flash, Blur
 * Dissolve) and 3D transitions (Flip 3D, Cube Turn, Page Curl). The motion is the host rigs' math, in comp
 * pixels scaled to the stage (env.k); 3D goes through the kit's projector with AE's default camera. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, E = V.E, TAU = Math.PI * 2, D2R = Math.PI / 180;
  var LEAD = 0.35;

  function smooth01(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  // transition progress (0 at rest, 1 away) and the preview length for in / out / in-and-out
  function trDur(p) { var d = Math.max(num(p.duration, 0.8), 0.05); return p.mode === 'inout' ? LEAD + 2 * d + 1.6 : LEAD + d + 1.3; }
  function trK(p, t, dur) {
    var d = Math.max(num(p.duration, 0.8), 0.05), z = p.easing || 'smooth', m = p.mode || 'in';
    var kin = 1 - E(clamp((t - LEAD) / d, 0, 1), z), kout = E(clamp((t - (dur - 0.45 - d)) / d, 0, 1), z);
    if (m === 'out') { return kout; }
    if (m === 'inout') { return t < dur / 2 ? kin : kout; }
    return kin;
  }
  function floor(g, y) {
    g.save(); g.strokeStyle = 'rgba(196,181,253,.28)'; g.lineWidth = 1.2; g.setLineDash([4, 5]);
    g.beginPath(); g.moveTo(40, y); g.lineTo(W - 40, y); g.stroke(); g.restore();
  }

  // ================================================================ physics
  // the host's ballistics in comp px: {y up, x, th, aq (squash), gr (on the ground), hide}
  function ballistic(p, t) {
    var md = p.mode || 'drop', h = Math.max(num(p.height, 700), 0), gr = Math.max(num(p.gravity, 4000), 1), re = clamp(num(p.bounce, 45) / 100, 0, 0.95);
    var sd = p.side === 'right' ? -1 : 1, di = num(p.distance, 500), sp = num(p.spin, 0), sq = clamp(num(p.squash, 18) / 100, 0, 0.8);
    var o = { y: 0, x: 0, th: 0, aq: 0, gr: false, hide: false };
    if (md === 'fall') {
      var v0 = Math.sqrt(2 * gr * h * 0.25), tf = Math.max(t, 0);
      o.y = v0 * tf - 0.5 * gr * tf * tf; o.x = sd * di * tf; o.th = sp * tf;
      return o;
    }
    var t1 = Math.sqrt(2 * h / gr);
    if (t < 0) { o.y = h; o.hide = true; o.th = sp; if (md === 'toss') { o.x = -sd * di; } return o; }
    if (t < t1) { o.y = h - 0.5 * gr * t * t; var r1 = 1 - t / t1; o.th = sp * r1; if (md === 'toss') { o.x = -sd * di * r1; } return o; }
    o.gr = true;
    var vi = gr * t1, v = vi * re, u = t - t1, n = 0;
    while (n < 40 && v > 2) { var db = 2 * v / gr; if (u < db) { break; } u -= db; vi = v; v *= re; n++; }
    if (v > 2) { o.y = Math.max(v * u - 0.5 * gr * u * u, 0); }
    o.aq = sq * (u < 0.14 ? Math.sin(Math.PI * u / 0.14) : 0) * (t1 > 0 ? vi / (gr * t1) : 0);
    return o;
  }
  P.gravity = {
    dur: function (p) {
      if (p.mode === 'fall') { return 2.4; }
      var h = Math.max(num(p.height, 700), 0), gr = Math.max(num(p.gravity, 4000), 1), re = clamp(num(p.bounce, 45) / 100, 0, 0.95);
      var t1 = Math.sqrt(2 * h / gr), v = gr * t1 * re, tt = t1;
      for (var i = 0; i < 40 && v > 2; i++) { tt += 2 * v / gr; v *= re; }
      return clamp(LEAD + tt + 0.9, 1.6, 7);
    },
    draw: function (g, env) {
      var p = env.p, k = env.k, T = K.target(g, env), o = ballistic(p, env.t - LEAD);
      floor(g, T.rect.y + T.rect.h + 1);
      if (o.hide) { return; }
      var px = T.cx, py = o.gr ? T.rect.y + T.rect.h : T.cy;
      K.asLayer(g, env, px, py, { dx: o.x * k, dy: -o.y * k, rot: o.th, sx: 1 + o.aq, sy: 1 - o.aq }, function (x) { K.drawTarget(x, env, T); });
    }
  };

  function orbitAt(p, t) {
    var rd = Math.max(num(p.radius, 160), 0), pe = Math.max(num(p.period, 4), 0.05), dr = p.reverse ? -1 : 1, ph = num(p.phase, 0) * D2R;
    var tl = num(p.tilt, 0) * D2R, tp = Math.max(t, 0), ri = Math.max(num(p.rampIn, 0.6), 0);
    var rk = ri > 0 ? smooth01(tp / ri) : (t >= 0 ? 1 : 0);
    var a = ph + dr * TAU * tp / pe, lx, ly;
    if (p.path === 'eight') { lx = rd * Math.sin(a); ly = rd * Math.sin(a) * Math.cos(a); } else { lx = rd * Math.cos(a); ly = rd * Math.sin(a); }
    lx *= rk; ly *= rk;
    var lz = ly * Math.sin(tl);
    ly *= Math.cos(tl);
    var d01 = rd > 0.001 ? clamp((lz / rd + 1) / 2, 0, 1) : 0.5;
    return { x: lx, y: ly, z: lz, s: 1 - clamp(num(p.depthScale, 30), 0, 100) / 100 * (d01 - 0.5), rot: p.align === 'follow' ? (a - ph) / D2R : 0 };
  }
  P.orbit = {
    dur: function (p) { return clamp(Math.max(num(p.period, 4), 0.2) * 2 + num(p.rampIn, 0.6), 2, 10); },
    draw: function (g, env) {
      var p = env.p, k = env.k, T = K.target(g, env), n = env.n >= 2 ? Math.min(env.n, 5) : 1;
      var rd = Math.max(num(p.radius, 160), 0) * k, tl = num(p.tilt, 0) * D2R;
      g.save(); g.strokeStyle = 'rgba(196,181,253,.22)'; g.setLineDash([3, 5]);
      if (p.path === 'eight') {
        g.beginPath();
        for (var j = 0; j <= 64; j++) { var aa = j / 64 * TAU, ex = T.cx + rd * Math.sin(aa), ey = T.cy + rd * Math.sin(aa) * Math.cos(aa) * Math.cos(tl); if (j) { g.lineTo(ex, ey); } else { g.moveTo(ex, ey); } }
        g.stroke();
      } else { g.beginPath(); g.ellipse(T.cx, T.cy, Math.max(rd, 0.5), Math.max(rd * Math.abs(Math.cos(tl)), 0.5), 0, 0, TAU); g.stroke(); }
      g.restore();
      var items = [];
      for (var i = 0; i < n; i++) {
        var q = {}, key;
        for (key in p) { if (p.hasOwnProperty(key)) { q[key] = p[key]; } }
        if (n > 1 && p.spread !== false) { q.phase = num(p.phase, 0) + i * 360 / n; }
        var o = orbitAt(q, env.t);
        o.i = i;
        items.push(o);
      }
      items.sort(function (a, b) { return b.z - a.z; });
      var sc = n > 1 ? 0.55 : 1;
      items.forEach(function (o) {
        K.asLayer(g, env, T.cx, T.cy, { dx: o.x * k, dy: o.y * k, s: o.s * sc, rot: o.rot }, function (x) { K.drawTarget(x, env, T); });
      });
    }
  };

  var PIV = { bottom: [0.5, 1], top: [0.5, 0], left: [0, 0.5], right: [1, 0.5] };
  P.wind = {
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, k = env.k, t = env.t, T = K.target(g, env);
      var st = num(p.strength, 10), gu = clamp(num(p.gust, 60) / 100, 0, 1), spd = Math.max(num(p.speed, 1), 0.01), fl = clamp(num(p.flutter, 30) / 100, 0, 2), sd = num(p.seed, 1);
      var dir = p.from === 'right' ? -1 : 1, pv = p.pivot || 'bottom', ri = Math.max(num(p.rampIn, 1), 0);
      var rk = ri > 0 ? smooth01(t / ri) : 1;
      var gs = clamp(0.5 + 0.6 * X.fnoise(t * spd * 0.3, sd, 0.4), 0, 1);
      var lean = st * ((1 - gu) * 0.6 + gu * gs), sw = st * 0.3 * Math.sin(t * spd * 2.2 + 1.3 * X.fnoise(t * 0.4, sd + 5, 0.3)) * (0.35 + 0.65 * gs);
      var ft = st * fl * 0.35 * X.fnoise(t * spd * 7, sd + 9, 0.7), b = (lean + sw + ft) * rk;
      var th = (pv === 'top' ? -dir : dir) * b, f = PIV[pv] || PIV.bottom;
      var dx = dir * num(p.drift, 0) * (st !== 0 ? b / st : 0) * k;
      // wind streaks
      g.save(); g.strokeStyle = 'rgba(196,181,253,.25)'; g.lineWidth = 1.2; g.lineCap = 'round';
      for (var i = 0; i < 7; i++) {
        var sp = (t * spd * 220 + i * 97) % (W + 160) - 80, y = 40 + i * 42 + 8 * Math.sin(t * 2 + i);
        var x0 = dir > 0 ? sp : W - sp;
        g.globalAlpha = 0.3 + 0.7 * gs;
        g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + dir * (30 + 40 * gs), y); g.stroke();
      }
      g.restore();
      var px = T.rect.x + T.rect.w * f[0], py = T.rect.y + T.rect.h * f[1];
      K.asLayer(g, env, px, py, { dx: dx, rot: th }, function (x) { K.drawTarget(x, env, T); });
      g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + dx, py, 3, 0, TAU); g.fill(); g.restore();
    }
  };

  // a grid of small cards round the stage centre, pushed by a magnet on its path
  P.magnet = {
    dur: function (p) { var pd = Math.max(num(p.pathDur, 3), 0.2); return p.path === 'static' ? 3 : (p.path === 'sweep' ? clamp(pd * 2, 2, 12) : clamp(pd, 2, 12)); },
    draw: function (g, env) {
      var p = env.p, k = env.k, t = env.t, n = env.n >= 2 ? Math.min(env.n, 16) : 12, cols = n <= 4 ? n : (n <= 9 ? 3 : 4), rows = Math.ceil(n / cols);
      var pa = p.path || 'sweep', z = num(p.pathSize, 500) * k, pe = Math.max(num(p.pathDur, 3), 0.1);
      var mAt = function (tt) {
        var a = TAU * Math.max(tt, 0) / pe, x = 0, y = 0;
        if (pa === 'sweep') { x = -z * Math.cos(a / 2); } else if (pa === 'orbit') { x = z * Math.cos(a); y = z * 0.55 * Math.sin(a); }
        else if (pa === 'eight') { x = z * Math.sin(a); y = z * 0.35 * Math.sin(2 * a); }
        return [W / 2 + x, H / 2 + y];
      };
      var M = mAt(t - Math.max(num(p.lag, 0.08), 0)), Mn = mAt(t), md = p.mode || 'repel';
      var st = num(p.strength, 160) * k, rd = Math.max(num(p.radius, 380), 1) * k, gx = 150 * 0.62, gy = 100 * 0.62;
      for (var i = 0; i < n; i++) {
        var c = i % cols, r = Math.floor(i / cols), x0 = W / 2 + (c - (cols - 1) / 2) * gx, y0 = H / 2 + (r - (rows - 1) / 2) * gy;
        var vx = x0 - M[0], vy = y0 - M[1], ds = Math.sqrt(vx * vx + vy * vy), u = ds / rd, f = u < 1 ? Math.pow(1 - u * u, 2) : 0;
        var ux = ds > 0.001 ? vx / ds : 0, uy = ds > 0.001 ? vy / ds : -1, ox = 0, oy = 0;
        if (md === 'repel') { ox = ux * st * f; oy = uy * st * f; }
        else if (md === 'attract') { var pl = Math.min(Math.abs(st) * f, ds * 0.9); ox = -ux * pl; oy = -uy * pl; }
        else { ox = -uy * st * f; oy = ux * st * f; }
        var s = (1 + num(p.scale, 15) / 100 * f) * 0.4, rot = num(p.tilt, 10) * f * ux * (md === 'attract' ? -1 : 1);
        g.save();
        g.globalAlpha = clamp(1 - clamp(num(p.fade, 0) / 100, 0, 1) * f, 0, 1);
        g.translate(x0 + ox, y0 + oy); g.rotate(rot * D2R); g.scale(s, s);
        V.card(g, -75, -48, 150, 96, { kind: ['kpi', 'chart', 'list', 'tile'][i % 4], title: i ? 'Card ' + (i + 1) : env.text, px: env.px, seed: i, shadow: false });
        g.restore();
      }
      // the magnet and its reach
      g.save();
      var gr = g.createRadialGradient(Mn[0], Mn[1], 2, Mn[0], Mn[1], rd);
      gr.addColorStop(0, 'rgba(240,171,252,.22)'); gr.addColorStop(1, 'rgba(240,171,252,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(Mn[0], Mn[1], rd, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(240,171,252,.35)'; g.setLineDash([3, 4]); g.beginPath(); g.arc(Mn[0], Mn[1], rd, 0, TAU); g.stroke();
      g.setLineDash([]); g.fillStyle = '#fff'; g.strokeStyle = V.C.pink; g.lineWidth = 2;
      g.beginPath(); g.arc(Mn[0], Mn[1], 6, 0, TAU); g.fill(); g.stroke();
      g.restore();
    }
  };

  // ================================================================ light transitions
  var LEAK = { warm: ['#ff9e40', '#ff4573'], sunset: ['#ff731a', '#c7299e'], cool: ['#4dc7ff', '#755cff'], purple: ['#bf85fc', '#ed4a99'] };
  function rgba(hex, a) { var c = V.hex2rgb(hex); return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a.toFixed(3) + ')'; }
  P.lightLeak = {
    dur: function (p) { return Math.max(num(p.duration, 1.2), 0.1) + 1.1; },
    draw: function (g, env) {
      var p = env.p, d = Math.max(num(p.duration, 1.2), 0.1), u = (env.t - 0.5) / d;
      env.blit(g, X.sceneLayer(env, { kind: 'neon' }));
      K.layerBar(g, env, 0.5, 0.5 + d);
      if (u < 0 || u > 1) { return; }
      var ev = smooth01(u < 0.35 ? u / 0.35 : (1 - u) / 0.65), it = clamp(num(p.intensity, 85), 0, 100) / 100 * ev;
      var cols = p.palette === 'custom' ? [p.colorA || '#ffb347', p.colorB || '#ff4f8b'] : (LEAK[p.palette] || LEAK.warm);
      var r = num(p.size, 70) / 100 * W * 0.5, mo = p.motion || 'ltr';
      var c1 = [W * (-0.25 + 1.5 * u), H * (0.35 + 0.1 * Math.sin(Math.PI * u))], c2 = [c1[0] + r * 0.55, c1[1] + r * 0.3];
      if (mo === 'rtl') { c1 = [W - c1[0], c1[1]]; c2 = [c1[0] - r * 0.55, c1[1] + r * 0.3]; }
      if (mo === 'burst') { r *= 0.3 + 1.2 * u; c1 = [W / 2, H / 2]; c2 = [W / 2 + r * 0.25, H / 2 + r * 0.2]; }
      if (mo === 'drift') { c1 = [W * (0.3 + 0.4 * u), H * 0.3]; c2 = [W * (0.72 - 0.3 * u), H * 0.66]; }
      g.save(); g.globalCompositeOperation = 'lighter';
      [[c1, cols[0], r], [c2, cols[1], r * 0.8]].forEach(function (b) {
        var gr = g.createRadialGradient(b[0][0], b[0][1], 0, b[0][0], b[0][1], b[2]);
        gr.addColorStop(0, rgba(b[1], 0.9 * it)); gr.addColorStop(0.45, rgba(b[1], 0.42 * it)); gr.addColorStop(1, rgba(b[1], 0));
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      });
      var fl = clamp(num(p.flash, 25), 0, 100) / 100 * 1.5 * Math.pow(ev, 4) * 0.4;
      if (fl > 0.003) { g.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
      g.restore();
    }
  };
  function flashEnv(p, u) {
    var st = p.style || 'flash', pk = clamp(num(p.peak, 35) / 100, 0.05, 0.95), k;
    if (u <= 0 || u >= 1) { return 0; }
    if (st === 'flash' || st === 'burn') { k = u < pk ? Math.pow(u / pk, 2) : Math.exp(-(u - pk) / (1 - pk) * 4) * smooth01((1 - u) / 0.12); }
    else if (st === 'dip') { var hw = 0.12; k = u < pk - hw ? smooth01(u / Math.max(pk - hw, 0.01)) : (u > pk + hw ? smooth01((1 - u) / Math.max(1 - pk - hw, 0.01)) : 1); }
    else { var ns = Math.max(Math.round(num(p.strobes, 3)), 1), q = u * ns; k = (q - Math.floor(q)) < 0.4 ? 1 - 0.5 * u : 0; }
    return k * clamp(num(p.intensity, 100) / 100, 0, 1);
  }
  P.flashTrans = {
    dur: function (p) { return Math.max(num(p.duration, 0.8), 0.1) + 1.3; },
    draw: function (g, env) {
      var p = env.p, d = Math.max(num(p.duration, 0.8), 0.1), u = (env.t - 0.6) / d, k = flashEnv(p, u), st = p.style || 'flash';
      // the cut: the sample comp before the peak, a second look after it
      var cut = 0.6 + d * clamp(num(p.peak, 35) / 100, 0.05, 0.95), S = X.sceneLayer(env, { kind: env.t < cut ? 'neon' : 'plain' });
      env.blit(g, S);
      if (env.t >= cut) { g.save(); g.fillStyle = 'rgba(124,58,237,.18)'; g.fillRect(0, 0, W, H); g.restore(); }
      var bl = clamp(num(p.bloom, 40), 0, 100) / 100 * k;
      if (bl > 0.01) { X.glowOnto(g, env, S, 26, bl * 1.4, {}); }
      g.save();
      if (st === 'burn') { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,244,230,' + (0.75 * k).toFixed(3) + ')'; }
      else { g.fillStyle = rgba(p.color || '#ffffff', k); }
      g.fillRect(0, 0, W, H);
      g.restore();
      K.layerBar(g, env, 0.6, 0.6 + d);
    }
  };
  // a layer drawn several times along a streak (directional), a zoom or a spin, then faded together
  function smearDraw(g, env, T, type, amt, ang, cx, cy, tf) {
    var n = 9, L = env.layer();
    for (var i = 0; i < n; i++) {
      var f = i / (n - 1) - 0.5, q = { a: 1 / n * 1.6, s: tf.s, dx: 0, dy: 0, rot: 0 };
      if (type === 'dir') { q.dx = Math.cos(ang * D2R) * amt * f; q.dy = Math.sin(ang * D2R) * amt * f; }
      else if (type === 'zoom') { q.s = tf.s * (1 + f * amt / 120); }
      else { q.rot = f * amt / 4; }
      L.save(); L.globalAlpha = Math.min(q.a, 1);
      L.translate(cx + q.dx, cy + q.dy); L.rotate(q.rot * D2R); L.scale(q.s, q.s); L.translate(-cx, -cy);
      K.drawTarget(L, env, T); L.restore();
    }
    env.blit(g, L, { a: tf.a });
  }
  P.blurDissolve = {
    dur: trDur,
    draw: function (g, env) {
      var p = env.p, k = env.k, kk = trK(p, env.t, env.dur), T = K.target(g, env), type = p.type || 'soft';
      var am = Math.max(num(p.amount, 60), 0) * k * kk, s = 1 + (num(p.scale, 108) / 100 - 1) * kk, a = p.fade === false ? 1 : clamp(1 - kk, 0, 1);
      var gw = Math.max(num(p.glow, 40), 0) / 100 * kk;
      if (gw > 0.01 && a > 0.01) {
        var G = env.layer();
        K.asLayer(G, env, T.cx, T.cy, { s: s }, function (x) { K.drawTarget(x, env, T); });
        X.glowOnto(g, env, G, am * 1.5 + 3, gw * a, {});
      }
      if (type === 'soft' || am < 0.5) { K.asLayer(g, env, T.cx, T.cy, { s: s, a: a, blur: type === 'soft' ? am : 0 }, function (x) { K.drawTarget(x, env, T); }); return; }
      smearDraw(g, env, T, type === 'spin' ? 'spin' : type, type === 'dir' ? am * 1.5 : am, num(p.angle, 0), T.cx, T.cy, { s: s, a: a });
    }
  };

  // ================================================================ 3D transitions
  function cam(env) { var d = 2667 * env.k; return { dist: d, zoom: d }; }
  // right-handed turns as in the host: Y (ax 1) or X (ax 2), point relative to the pivot
  function turn(v, ax, th) {
    var c = Math.cos(th * D2R), s = Math.sin(th * D2R);
    if (ax === 1) { return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; }
    return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
  }
  // draws fn (in stage coordinates over rect R) as a flat quad turned th round the pivot Q (stage x, y, depth z)
  function quad(g, env, R, Q, ax, th, dz, a, fn) {
    if (!(a > 0.004)) { return null; }
    var C = cam(env);
    var pt = function (x, y) {
      var q = turn([x - Q[0], y - Q[1], -Q[2]], ax, th);
      return X.project(C, [Q[0] + q[0] - W / 2, Q[1] + q[1] - H / 2, Q[2] + q[2] + dz]);
    };
    var p0 = pt(R.x, R.y), p1 = pt(R.x + R.w, R.y), p2 = pt(R.x, R.y + R.h);
    if (!p0 || !p1 || !p2) { return null; }
    g.save();
    g.globalAlpha = clamp(a, 0, 1);
    g.transform((p1[0] - p0[0]) / R.w, (p1[1] - p0[1]) / R.w, (p2[0] - p0[0]) / R.h, (p2[1] - p0[1]) / R.h, p0[0], p0[1]);
    g.translate(-R.x, -R.y);
    fn(g);
    g.restore();
    return p0;
  }
  var FLIP = { flipY: [1, 1, 0.5, 0.5], flipX: [2, 1, 0.5, 0.5], doorL: [1, -1, 0, 0.5], doorR: [1, 1, 1, 0.5], foldT: [2, 1, 0.5, 0], foldB: [2, -1, 0.5, 1] };
  P.flip3d = {
    dur: trDur,
    draw: function (g, env) {
      var p = env.p, kk = trK(p, env.t, env.dur), T = K.target(g, env), f = FLIP[p.style] || FLIP.flipY, R = T.rect;
      var th = (p.reverse ? -1 : 1) * f[1] * num(p.angle, 90) * kk;
      var Q = [R.x + R.w * f[2], R.y + R.h * f[3], 0], a = p.fade === false ? 1 : clamp(1 - kk, 0, 1);
      quad(g, env, R, Q, f[0], th, num(p.push, 0) * env.k * kk, a, function (x) { K.drawTarget(x, env, T); });
      g.save(); g.fillStyle = '#fff'; g.globalAlpha = 0.8;
      if (p.style && p.style !== 'flipY' && p.style !== 'flipX') { g.beginPath(); g.arc(Q[0], Q[1], 3, 0, TAU); g.fill(); }
      g.restore();
    }
  };
  var CUBE_KINDS = ['hero', 'chart', 'kpi', 'list', 'profile', 'form'];
  P.cubeTurn = {
    dur: function (p, env) {
      var n = env && env.n >= 2 ? Math.min(env.n, 6) : 3, s = Math.max(num(p.hold, 1.5), 0) + Math.max(num(p.duration, 0.9), 0.05);
      return clamp(p.loop ? n * s : (n - 1) * s + 0.8, 2, 14);
    },
    draw: function (g, env) {
      var p = env.p, n = env.n >= 2 ? Math.min(env.n, 6) : 3, di = p.direction || 'left', ax = (di === 'left' || di === 'right') ? 1 : 2;
      var sg = (di === 'left' || di === 'down') ? 1 : -1, ho = Math.max(num(p.hold, 1.5), 0), du = Math.max(num(p.duration, 0.9), 0.05), S = ho + du;
      var z = p.easing || 'inout', t = env.t, lp = !!p.loop;
      if (lp && t > 0) { t -= n * S * Math.floor(t / (n * S)); }
      var w = 260, h = 150, R = { x: W / 2 - w / 2, y: H / 2 - h / 2, w: w, h: h }, hw = (ax === 1 ? w : h) / 2;
      var faces = [];
      for (var i = 0; i < n; i++) {
        var ti = i * S, to = ti + ho, pp = 0;
        if (i > 0 && t < ti - du) { pp = -1; }
        else if (i > 0 && t < ti) { pp = -(1 - E(clamp((t - (ti - du)) / du, 0, 1), z)); }
        else if (t >= to && (i < n - 1 || lp)) { pp = t >= to + du ? 1 : E(clamp((t - to) / du, 0, 1), z); }
        if (lp && i === 0 && t >= n * S - du) { pp = -(1 - E(clamp((t - (n * S - du)) / du, 0, 1), z)); }
        if (Math.abs(pp) >= 0.999) { continue; }
        var th = sg * 90 * pp, ctr = turn([0, 0, -hw], ax, th);
        faces.push({ i: i, th: th, z: ctr[2], push: clamp(num(p.push, 20), 0, 200) / 100 * hw * Math.sin(Math.PI * Math.min(Math.abs(pp), 1)) });
      }
      faces.sort(function (a, b) { return b.z - a.z; });
      faces.forEach(function (fc) {
        var shade = clamp(num(p.shade, 40), 0, 100) / 100 * Math.abs(Math.sin(fc.th * D2R)) * 0.8;
        quad(g, env, R, [W / 2, H / 2, hw], ax, fc.th, fc.push, 1, function (x) {
          V.card(x, R.x, R.y, R.w, R.h, { kind: CUBE_KINDS[fc.i % 6], title: fc.i ? 'Slide ' + (fc.i + 1) : env.text, px: env.px, seed: fc.i, shadow: false });
          if (shade > 0.01) { V.rr(x, R.x, R.y, R.w, R.h, 12); x.fillStyle = 'rgba(0,0,0,' + shade.toFixed(3) + ')'; x.fill(); }
        });
      });
    }
  };
  // a page fold: the corner's half-plane is reflected over the fold line and shown as the paper back
  P.pageCurl = {
    dur: function (p) { var d = Math.max(num(p.duration, 1.2), 0.05); return p.mode === 'inout' ? LEAD + 2 * d + 1.6 : LEAD + d + 1.3; },
    draw: function (g, env) {
      var p = env.p, q = {}, key;
      for (key in p) { if (p.hasOwnProperty(key)) { q[key] = p[key]; } }
      if (!q.mode) { q.mode = 'out'; }
      var kk = clamp(trK(q, env.t, env.dur), 0, 1), T = K.target(g, env), R = T.rect;
      // what the page uncovers
      g.save(); V.rr(g, R.x + 6, R.y + 6, R.w - 12, R.h - 12, 10); g.strokeStyle = 'rgba(196,181,253,.25)'; g.setLineDash([4, 4]); g.stroke(); g.restore();
      if (kk >= 0.999) { return; }
      var co = p.corner || 'br', cx = (co === 'br' || co === 'tr') ? R.x + R.w : R.x, cy = (co === 'br' || co === 'bl') ? R.y + R.h : R.y;
      var vx = (2 * R.x + R.w - cx) - cx, vy = (2 * R.y + R.h - cy) - cy, lf = num(p.arc, 12) / 100 * Math.sin(Math.PI * kk);
      var fx = cx + vx * 2 * kk - vy * lf, fy = cy + vy * 2 * kk + vx * lf;
      if (kk <= 0.001) { K.drawTarget(g, env, T); return; }
      // fold line: perpendicular bisector of corner -> fold point; n points from the line towards the corner
      var mx = (cx + fx) / 2, my = (cy + fy) / 2, nx = cx - fx, ny = cy - fy, nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      var far = W + H, tx = -ny, ty = nx;
      var A1 = [mx + tx * far, my + ty * far], A2 = [mx - tx * far, my - ty * far];
      // the page away from the corner stays
      g.save(); g.beginPath(); g.moveTo(A1[0], A1[1]); g.lineTo(A2[0], A2[1]); g.lineTo(A2[0] - nx * far, A2[1] - ny * far); g.lineTo(A1[0] - nx * far, A1[1] - ny * far); g.closePath(); g.clip();
      K.drawTarget(g, env, T); g.restore();
      // the flap: the corner side of the page mirrored over the fold line
      var refl = function (x, y) { var d = (x - mx) * nx + (y - my) * ny; return [x - 2 * d * nx, y - 2 * d * ny]; };
      var corners = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]], poly = [];
      for (var i = 0; i < 4; i++) {
        var a = corners[i], b = corners[(i + 1) % 4], da = (a[0] - mx) * nx + (a[1] - my) * ny, db = (b[0] - mx) * nx + (b[1] - my) * ny;
        if (da >= 0) { poly.push(refl(a[0], a[1])); }
        if ((da >= 0) !== (db >= 0)) { var s = da / (da - db); poly.push(refl(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s)); }
      }
      if (poly.length < 3) { return; }
      g.save();
      g.beginPath(); poly.forEach(function (pt, j) { if (j) { g.lineTo(pt[0], pt[1]); } else { g.moveTo(pt[0], pt[1]); } }); g.closePath();
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.shadowOffsetX = -nx * 4; g.shadowOffsetY = -ny * 4;
      g.globalAlpha = 0.35 + 0.65 * clamp(num(p.backOpacity, 80), 0, 100) / 100;
      var gr = g.createLinearGradient(mx, my, mx - nx * 60, my - ny * 60);
      gr.addColorStop(0, V.css(V.mixRGB(V.hex2rgb(p.paper || '#f5f3ff'), [0, 0, 0], 0.28))); gr.addColorStop(1, p.paper || '#f5f3ff');
      g.fillStyle = gr; g.fill();
      g.restore();
    }
  };
})();
