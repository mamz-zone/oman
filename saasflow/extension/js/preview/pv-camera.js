/* SaaSFlow previews - Camera: shakes, camera rigs, lens & frame.
 * The shake math is the host's (same noise octaves, envelopes and decay), in comp pixels scaled to the stage. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2, fn = X.fnoise;
  var LEAD = 0.35, TAIL = 0.45;

  function lenOf(p, d) { return Math.max(num(p.length, d), 0.2); }
  // the scene moved by a shake: o = {dx, dy, r, s (extra %), blur (stage px), edges}
  function shaken(g, env, S, o) {
    var cx = W / 2, cy = H / 2, sc = 1 + (o.s || 0) / 100;
    if (o.edges === 'zoom') { sc += ((Math.abs(o.dx) + Math.abs(o.dy)) / Math.min(W, H) * 2.2) + Math.abs(o.r) * 0.016; }
    var L = env.layer();
    L.save();
    L.translate(cx + o.dx, cy + o.dy); L.rotate(o.r * Math.PI / 180); L.scale(sc, sc); L.translate(-cx, -cy);
    var w = S.canvas.width / env.px, h = S.canvas.height / env.px;
    if (o.edges === 'mirror') {
      for (var i = -1; i <= 1; i++) {
        for (var j = -1; j <= 1; j++) {
          // the neighbours are mirror images, like Motion Tile's mirrored edges
          L.save();
          if (i) { L.translate(i > 0 ? 2 * W : 0, 0); L.scale(-1, 1); }
          if (j) { L.translate(0, j > 0 ? 2 * H : 0); L.scale(1, -1); }
          L.drawImage(S.canvas, 0, 0, w, h);
          L.restore();
        }
      }
    } else {
      L.fillStyle = '#000'; L.fillRect(-W, -H, W * 3, H * 3);
      L.drawImage(S.canvas, 0, 0, w, h);
    }
    L.restore();
    env.blit(g, L, { blur: o.blur || 0 });
    return L;
  }
  // the envelope of the shake under the preview, with the playhead
  function envBar(g, env, amp, t0, t1) {
    var x0 = 40, x1 = W - 40, y = H - 10, h = 22, n = 80, mx = 0, k, a = [];
    for (k = 0; k <= n; k++) { var v = amp(t0 + (t1 - t0) * k / n); a.push(v); mx = Math.max(mx, v); }
    mx = mx || 1;
    g.save();
    V.rr(g, x0 - 8, y - h - 6, x1 - x0 + 16, h + 10, 8); g.fillStyle = 'rgba(10,6,24,.55)'; g.fill();
    g.beginPath(); g.moveTo(x0, y);
    for (k = 0; k <= n; k++) { g.lineTo(x0 + (x1 - x0) * k / n, y - 2 - (h - 4) * a[k] / mx); }
    g.lineTo(x1, y); g.closePath();
    g.fillStyle = V.vgrad(g, 0, y - h, 0, y, 'rgba(192,132,252,.55)', 'rgba(124,58,237,.15)'); g.fill();
    var px = x0 + (x1 - x0) * clamp((env.t - t0) / (t1 - t0), 0, 1);
    g.fillStyle = '#fff'; g.fillRect(px - 0.75, y - h - 2, 1.5, h + 2);
    g.restore();
  }
  // a shake preview from a function of the layer's time: f(T, u, p) -> {dx, dy, r, s} in comp px / degrees / %
  function shakePreview(defLen, f, extra) {
    return {
      dur: function (p) { return LEAD + lenOf(p, defLen) + TAIL; },
      draw: function (g, env) {
        var p = env.p, len = lenOf(p, defLen), T = env.t - LEAD, k = env.k, on = T >= 0 && T <= len;
        var o = on ? f(T, T / len, p) : { dx: 0, dy: 0, r: 0, s: 0 };
        var o2 = on && T > 0.02 ? f(T - 1 / 60, (T - 1 / 60) / len, p) : o;
        var vel = Math.hypot(o.dx - o2.dx, o.dy - o2.dy) * k;
        var S = X.sceneLayer(env);
        var L = shaken(g, env, S, { dx: o.dx * k, dy: o.dy * k, r: o.r, s: o.s, edges: p.edges || 'mirror', blur: clamp(num(p.blur, 60), 0, 100) / 100 * vel * 0.45 });
        if (extra) { extra(g, env, L, T, len, o); }
        envBar(g, env, function (tt) { var TT = tt - LEAD; if (TT < 0 || TT > len) { return 0; } var q = f(TT, TT / len, p); return Math.hypot(q.dx, q.dy) + Math.abs(q.r) * 8; }, 0, LEAD + len + TAIL);
      }
    };
  }

  P.camShake = shakePreview(2, function (T, u, p) {
    var F = num(p.frequency, 9), Rg = clamp(num(p.roughness, 55), 0, 100) / 100, sd = num(p.seed, 7), A = X.envl(u, p.shape || 'swell', 1.1), ax = p.axis || 'both';
    return {
      dx: (ax === 'y' ? 0 : 1) * num(p.amount, 32) * A * fn(T * F, sd, Rg),
      dy: (ax === 'x' ? 0 : 1) * num(p.amount, 32) * A * fn(T * F, sd + 17.3, Rg),
      r: num(p.rotation, 2.5) * A * fn(T * F * 0.8, sd + 41.9, Rg),
      s: num(p.zoom, 2) * A * Math.abs(fn(T * F * 0.6, sd + 77.1, Rg))
    };
  });
  P.handheld = shakePreview(5, function (T, u, p) {
    var sp = num(p.speed, 0.6), sd = num(p.seed, 7), sh = p.shape || 'constant', A = X.envl(u, sh, 1), len = u > 0 ? T / u : 5;
    if (sh === 'constant') { A = clamp(T / 0.4, 0, 1) * clamp((len - T) / 0.4, 0, 1); }
    return {
      dx: num(p.amount, 14) * A * (fn(T * sp, sd, 0.35) + 0.25 * fn(T * sp * 4.1, sd + 5, 0.5)),
      dy: num(p.amount, 14) * A * (fn(T * sp * 0.9, sd + 9, 0.35) + 0.25 * fn(T * sp * 3.7, sd + 13, 0.5)) + num(p.walk, 0) * A * (Math.abs(Math.sin(Math.PI * num(p.stepRate, 1.8) * T)) - 0.5),
      r: num(p.rotation, 0.8) * A * fn(T * sp * 0.7, sd + 21, 0.3),
      s: num(p.breathing, 1.2) * A * (0.5 + 0.5 * Math.sin(TAU * 0.18 * T + sd))
    };
  });
  P.earthquake = shakePreview(3, function (T, u, p) {
    var sd = num(p.seed, 7), A = X.envl(u, p.shape || 'swell', 1), Fq = num(p.frequency, 3.5);
    var B = 1 + num(p.aftershocks, 50) / 100 * Math.max(0, fn(T * 0.7, sd + 3, 0.2)) * 2;
    var Lx = fn(T * Fq, sd, 0.6), Ly = fn(T * Fq * 1.1, sd + 11, 0.6), Hx = V.noise(T * 38 + sd, 1), Hy = V.noise(T * 41 + sd * 2, 2);
    return {
      dx: A * B * (num(p.magnitude, 45) * Lx + num(p.rumble, 8) * Hx * 1.6),
      dy: A * B * (num(p.magnitude, 45) * 1.25 * Ly + num(p.rumble, 8) * Hy * 1.6),
      r: A * B * num(p.tilt, 1.5) * fn(T * Fq * 0.5, sd + 31, 0.4),
      s: A * 1.5 * Math.abs(Ly)
    };
  });
  P.impactShake = shakePreview(1.5, function (T, u, p) {
    var Tt = T - num(p.hit, 0), Ev = Tt < 0 ? 0 : Math.exp(-num(p.decay, 6) * Tt), Os = Tt < 0 ? 0 : Math.sin(TAU * num(p.frequency, 11) * Tt);
    var An = num(p.direction, 90) * Math.PI / 180, S = num(p.strength, 60), sd = num(p.seed, 7), Jt = num(p.jitter, 25) / 100 * S * Ev;
    return {
      dx: S * Ev * Os * Math.cos(An) + Jt * fn(T * 24, sd, 0.5),
      dy: S * Ev * Os * Math.sin(An) + Jt * fn(T * 24, sd + 9, 0.5),
      r: num(p.kick, 3) * Ev * Math.sin(TAU * num(p.frequency, 11) * 0.7 * Tt + 0.6),
      s: Tt < 0 ? 0 : num(p.punch, 8) * Math.exp(-Tt * 6) * (1 - Math.exp(-Tt * 60))
    };
  });
  P.shakeFlash = shakePreview(1.2, function (T, u, p) {
    var A = X.envl(u, p.shape || 'impact', 1.2), F = num(p.frequency, 12), sd = num(p.seed, 7);
    return { dx: num(p.amount, 40) * A * fn(T * F, sd, 0.6), dy: num(p.amount, 40) * A * fn(T * F, sd + 7.7, 0.6), r: num(p.rotation, 2) * A * fn(T * F * 0.8, sd + 19, 0.5), s: 0 };
  }, function (g, env, L, T) {
    var p = env.p;
    if (T < 0) { return; }
    var fl = num(p.flash, 85) / 100 * Math.exp(-T / Math.max(num(p.flashLength, 0.35), 0.01) * 2.5);
    if (fl <= 0.003) { return; }
    X.glowOnto(g, env, L, 30, num(p.glow, 80) / 100 * fl * 2, {});
    g.save(); g.globalAlpha = clamp(fl, 0, 1); g.fillStyle = p.flashColor || '#ffffff'; g.fillRect(0, 0, W, H); g.restore();
  });
  P.shakeLens = shakePreview(2, function (T, u, p) {
    var A = X.envl(u, p.shape || 'swell', 1.2), F = num(p.frequency, 8), sd = num(p.seed, 7);
    var Lv = A * (0.55 + 0.45 * Math.abs(fn(T * F * 0.9, sd + 99, 0.5)));
    return {
      dx: num(p.amount, 30) * A * fn(T * F, sd, 0.55), dy: num(p.amount, 30) * A * fn(T * F, sd + 6.1, 0.55),
      r: A * fn(T * F * 0.7, sd + 23, 0.4) * 1.5, s: A * 3 * Math.abs(fn(T * F * 0.5, sd + 51, 0.4)) + num(p.distortion, 35) * Lv * 0.06, lv: Lv
    };
  }, function (g, env, L, T, len, o) {
    var p = env.p, lv = o.lv || 0;
    if (lv <= 0.01) { return; }
    // colour fringing: red and blue copies pushed apart
    var ch = num(p.chroma, 12) * lv * env.k * 0.6;
    if (ch > 0.2) {
      // the frame split into red, green and blue, red and blue pushed apart, added back together
      g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore();
      [['#ff0000', -ch], ['#00ff00', 0], ['#0000ff', ch]].forEach(function (c) {
        var Q = env.layer();
        Q.fillStyle = '#000'; Q.fillRect(0, 0, W, H);
        Q.save(); Q.translate(c[1], 0); Q.drawImage(L.canvas, 0, 0, L.canvas.width / env.px, L.canvas.height / env.px); Q.restore();
        Q.save(); Q.setTransform(1, 0, 0, 1, 0, 0); Q.globalCompositeOperation = 'multiply'; Q.fillStyle = c[0]; Q.fillRect(0, 0, Q.canvas.width, Q.canvas.height); Q.restore();
        env.blit(g, Q, { op: 'lighter' });
      });
    }
    // zoom blur
    var zb = num(p.zoomBlur, 18) * lv / 100;
    for (var i = 1; i <= 5 && zb > 0.005; i++) {
      var s = 1 + zb * 0.12 * i, R = env.layer();
      R.save(); R.translate(W / 2, H / 2); R.scale(s, s); R.translate(-W / 2, -H / 2); R.drawImage(L.canvas, 0, 0, L.canvas.width / env.px, L.canvas.height / env.px); R.restore();
      env.blit(g, R, { a: 0.16 });
    }
    // barrel: darker, rounder corners
    var vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + clamp(num(p.distortion, 35) / 120 * lv, 0, 0.7) + ')');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  });
  function beatAmp(T, p) {
    var ev = p.every || 'b1', per = 60 / Math.max(num(p.bpm, 120), 1) * (ev === 'b2' ? 2 : (ev === 'b4' ? 4 : 1));
    var off = num(p.offset, 0) + (ev === 'off' ? per / 2 : 0), tb = T - off;
    var last = tb < 0 ? -1 : off + Math.floor(tb / per) * per, dt = last < -0.5 ? 999 : T - last;
    return { a: Math.exp(-num(p.decay, 9) * dt), dt: dt, per: per };
  }
  P.beatShake = shakePreview(4, function (T, u, p) {
    var b = beatAmp(T, p), sd = num(p.seed, 7), S = num(p.strength, 26);
    return { dx: S * b.a * fn(T * 22, sd, 0.5), dy: S * b.a * fn(T * 22, sd + 4.4, 0.5), r: b.a * 1.2 * fn(T * 18, sd + 8, 0.4), s: num(p.punch, 5) * b.a * (1 - Math.exp(-b.dt * 50)) };
  }, function (g, env, L, T) {
    var b = beatAmp(Math.max(T, 0), env.p);
    g.save();
    for (var i = 0; i < 4; i++) {
      var on = T >= 0 && Math.floor((T - num(env.p.offset, 0)) / b.per) % 4 === i;
      g.beginPath(); g.arc(W - 70 + i * 14, 22, 4.5, 0, TAU); g.fillStyle = on ? '#f0abfc' : 'rgba(255,255,255,.25)'; g.fill();
    }
    g.restore();
  });

  // ---------------------------------------------------------------- camera rigs (a small 3D set)
  function zoomOf(mm) { return 1920 * Math.max(mm, 1) / 36; }
  P.camRig = {
    dur: function () { return 8; },
    draw: function (g, env) {
      var p = env.p, t = env.t, d = num(p.drift, 0) / 100, Z = zoomOf(num(p.lens, 50));
      var cam = {
        tx: num(p.truck, 0) + d * 30 * fn(t * 0.5, 1, 0.3), ty: num(p.pedestal, 0) + d * 24 * fn(t * 0.45, 5, 0.3), tz: num(p.dolly, 0),
        ry: num(p.orbit, 0) + d * 1.2 * fn(t * 0.4, 9, 0.3), rx: -num(p.tilt, 0) + d * 0.9 * fn(t * 0.38, 13, 0.3), rz: num(p.roll, 0) + d * 0.6 * fn(t * 0.33, 17, 0.3),
        zoom: Z * env.k, dist: Z
      };
      // a gentle sweep from rest to the rig's values so the move reads (with nothing set: a small orbit as a demo)
      var e = V.E(clamp((t - 0.3) / 2.2, 0, 1), 'inout');
      ['tx', 'ty', 'tz', 'ry', 'rx', 'rz'].forEach(function (k) { cam[k] = cam[k] * e; });
      if (!num(p.dolly, 0) && !num(p.truck, 0) && !num(p.pedestal, 0) && !num(p.orbit, 0) && !num(p.tilt, 0) && !num(p.roll, 0)) {
        cam.ry = 22 * Math.sin(TAU * t / 8); cam.rx = -6 - 4 * Math.sin(TAU * t / 8 + 1); cam.tz = 200 * (0.5 - 0.5 * Math.cos(TAU * t / 8));
      }
      X.set3d(g, env, cam);
      if (p.dof) {
        // depth of field: the frame softened (the far cards in After Effects)
        var Lb = env.layer(); X.set3d(Lb, env, cam);
        env.blit(g, Lb, { a: 0.55, blur: clamp(num(p.blurLevel, 100), 0, 300) / 100 * 2.2 });
      }
      X.tag(g, Math.round(num(p.lens, 50)) + ' mm', 10, 10);
    }
  };
  P.orbitCam = {
    dur: function (p) { return 8; },
    draw: function (g, env) {
      var p = env.p, t = env.t, e = Math.max(num(p.ease, 1), 0.001), w = t < e ? t * t / (2 * e) : t - e / 2, Z = zoomOf(50);
      X.set3d(g, env, { tx: 0, ty: num(p.bob, 20) * Math.sin(t * 0.9), tz: 0, ry: num(p.startAngle, -20) + num(p.speed, 12) * w, rx: -num(p.tilt, 12), rz: 0, zoom: Z * env.k, dist: Z * Math.max(num(p.distance, 100), 1) / 100 });
    }
  };
  P.dollyZoom = {
    dur: function (p) { return LEAD + lenOf(p, 3) + 0.8; },
    draw: function (g, env) {
      var p = env.p, len = lenOf(p, 3), u = clamp((env.t - LEAD) / len, 0, 1), Z = zoomOf(50);
      var k = num(p.strength, 80) / 100 * V.E(u, p.easing || 'inout'), D = Z * Math.max(1 + k, 0.1);
      var sub = num(p.subject, 0);
      X.set3d(g, env, { tx: 0, ty: 0, tz: sub, ry: 0, rx: 0, rz: 0, zoom: D * env.k, dist: D });
      K.layerBar(g, env, LEAD, LEAD + len);
    }
  };
  P.kenBurns = {
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, u = V.E(clamp(env.t / env.dur, 0, 1), p.easing || 'inout');
      var s = (num(p.from, 100) + (num(p.to, 118) - num(p.from, 100)) * u) / 100;
      var S = X.sceneLayer(env);
      g.save();
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.translate(W / 2 + num(p.panX, -60) * u * env.k, H / 2 + num(p.panY, -24) * u * env.k);
      g.rotate(num(p.rotate, 0) * u * Math.PI / 180); g.scale(s, s); g.translate(-W / 2, -H / 2);
      g.drawImage(S.canvas, 0, 0, W, H);
      g.restore();
    }
  };
  P.vignette = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p;
      X.scene(g, env);
      var s = Math.max(num(p.size, 95), 1) / 100, rd = clamp(num(p.roundness, 70), 0, 100) / 100, soft = Math.max(num(p.softness, 420), 0) * env.k;
      var a = W / 2 * s * (1 + (1 - rd) * 0.25), b = H / 2 * s * (1 + (1 - rd) * 0.25), cy = H / 2 + num(p.offsetY, 0) * env.k;
      var L = env.layer();
      L.fillStyle = p.color || '#05020c'; L.fillRect(0, 0, W, H);
      L.save();
      L.globalCompositeOperation = 'destination-out';
      L.filter = 'blur(' + (soft * 0.5 * env.px).toFixed(1) + 'px)';
      L.beginPath(); L.ellipse(W / 2, cy, Math.max(a - soft * 0.3, 1), Math.max(b - soft * 0.3, 1), 0, 0, TAU); L.fill();
      L.restore();
      env.blit(g, L, { a: clamp(num(p.amount, 55), 0, 100) / 100 });
    }
  };
  var LB = { '239': 2.39, '200': 2, '185': 1.85, '133': 4 / 3, '100': 1, '56': 9 / 16 };
  P.letterbox = {
    dur: function (p) { return p.mode === 'static' ? 3 : 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, r = LB[p.ratio || '239'] || 2.39, vert = (W / H) < r, du = Math.max(num(p.duration, 0.8), 0.001), md = p.mode || 'in', ez = p.easing || 'inout';
      X.scene(g, env);
      var gap = vert ? Math.max((H - W / r) / 2, 0) : Math.max((W - H * r) / 2, 0);
      gap = Math.max(gap + num(p.extra, 0) * env.k, 0);
      var vin = (md === 'out' || md === 'static') ? 1 : V.E(clamp((t - 0.3) / du, 0, 1), ez);
      var vout = (md === 'out' || md === 'inout') ? 1 - V.Ei(clamp((t - (env.dur - 0.3 - du)) / du, 0, 1), ez) : 1;
      var k = Math.min(vin, vout), gg = gap * k;
      g.save(); g.fillStyle = p.color || '#000000';
      if (vert) { g.fillRect(0, 0, W, gg); g.fillRect(0, H - gg, W, gg); } else { g.fillRect(0, 0, gg, H); g.fillRect(W - gg, 0, gg, H); }
      g.restore();
      X.tag(g, ({ '239': '2.39:1', '200': '2:1', '185': '1.85:1', '133': '4:3', '100': '1:1', '56': '9:16' })[p.ratio || '239'], 10, 10);
    }
  };
})();
