/* SaaSFlow previews - Looks, part 2 (2.0): glass & metals, gradients & colour, stylize, blur & focus, warp,
 * mirrors & optics. They follow the host rigs' math where it is cheap (gradient frames, toner slots, looks,
 * envelopes, easing) and stand in for AE's pixel effects with canvas tricks (strips, rings, pixel passes). */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2, D2R = Math.PI / 180;

  // ---------------------------------------------------------------- shared pieces
  var CV = {};
  // a plain canvas (1 unit = 1 px, stage size unless given) for pixel passes
  function cv(name, w, h) {
    var c = CV[name];
    w = w || W; h = h || H;
    if (!c) { c = CV[name] = document.createElement('canvas'); }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }
  function ctx2(c) { return c.getContext('2d', { willReadFrequently: true }); }
  // what a layer look works on: the selected text, else the sample comp (standing in for footage or a UI capture)
  function source(env, o) {
    if (env.target === 'text') { return X.targetLayer(env).L; }
    return X.sceneLayer(env, o || { kind: 'neon' });
  }
  var BALLS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
  // the sample comp with a row of coloured balls (for the colour tools); orb: a lit ball that moves
  function colorSource(env, o) {
    o = o || {};
    if (env.target === 'text' && !o.scene) { return X.targetLayer(env).L; }
    var S = X.sceneLayer(env, { kind: 'neon' });
    if (o.balls !== false) {
      BALLS.forEach(function (c, i) {
        var x = W * 0.2 + i * W * 0.6 / 7, y = H * 0.935;
        var gr = S.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, c); gr.addColorStop(1, V.css(V.mixRGB(V.hex2rgb(c), [0, 0, 0], 0.45)));
        S.fillStyle = gr; S.beginPath(); S.arc(x, y, 9.5, 0, TAU); S.fill();
      });
    }
    if (o.orb !== undefined) { orb(S, o.orb); }
    return S;
  }
  // a glowing ball on a loop (moving content for the time-based looks)
  function orb(x, t) {
    var a = TAU * t / 3, cx = W / 2 + Math.cos(a) * W * 0.27, cy = H * 0.5 + Math.sin(a * 2) * H * 0.18;
    var gr = x.createRadialGradient(cx - 8, cy - 8, 2, cx, cy, 34);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#f0abfc'); gr.addColorStop(0.6, '#8b5cf6'); gr.addColorStop(1, 'rgba(76,29,149,0)');
    x.save(); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, 34, 0, TAU); x.fill(); x.restore();
  }
  // runs fn(data) over the pixels of layer src at stage size; returns the canvas
  function pixels(src, fn) {
    var c = cv('px'), x = ctx2(c);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.filter = 'none';
    x.clearRect(0, 0, W, H);
    x.drawImage(src.canvas, 0, 0, W, H);
    var id = x.getImageData(0, 0, W, H);
    fn(id.data);
    x.putImageData(id, 0, 0);
    return c;
  }
  // a stage-size canvas (or layer) onto g: {a, op, filter}
  function put(g, c, o) {
    o = o || {};
    g.save();
    if (o.a !== undefined) { g.globalAlpha = clamp(o.a, 0, 1); }
    if (o.op) { g.globalCompositeOperation = o.op; }
    if (o.filter) { g.filter = o.filter; }
    g.drawImage(c.canvas || c, 0, 0, W, H);
    g.restore();
  }
  function luma(d, i) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
  function clip255(v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }
  // Brightness & Contrast, roughly: b and c in -100..100
  function bc(v, b, c) { v = v + b * 1.1; v = (v - 128) * (c >= 0 ? 1 + c / 60 : 1 + c / 110) + 128; return clip255(v); }
  // the stops of a gradient tool and the colour at u along them (cyclic wraps from the last stop to the first), as the host's sfAt
  function stopsOf(p) {
    var n = clamp(Math.round(num(p.stops, 3)), 2, 5), out = [];
    for (var i = 1; i <= n; i++) { out.push(V.hex2rgb(p['color' + i] || '#ffffff')); }
    return out;
  }
  function at(cols, u, cyc) {
    var n = cols.length, x, i, f;
    if (cyc) { u = u - Math.floor(u); x = u * n; i = Math.floor(x); f = x - i; i = i % n; return V.mixRGB(cols[i], cols[(i + 1) % n], f); }
    u = clamp(u, 0, 1); x = u * (n - 1); i = Math.min(Math.floor(x), n - 2); f = x - i;
    return V.mixRGB(cols[i], cols[i + 1], f);
  }
  // CC Toner, Pentone: luminance 0..255 onto five colours (dark to light) as a lookup table
  function toner(sl) {
    var lut = new Float32Array(256 * 3);
    for (var i = 0; i < 256; i++) {
      var x = i / 255 * (sl.length - 1), k = Math.min(Math.floor(x), sl.length - 2), f = x - k, c = V.mixRGB(sl[k], sl[k + 1], f);
      lut[i * 3] = c[0]; lut[i * 3 + 1] = c[1]; lut[i * 3 + 2] = c[2];
    }
    return lut;
  }
  // a cheap seeded random stream (film grain, noise)
  function rng(seed) { var s = (Math.floor(seed) * 9301 + 49297) % 233280 + 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // grain: random grey (or colour) cells, cell size in stage px, new each seed
  function grain(cell, seed, color) {
    var w = Math.max(8, Math.round(W / cell)), h = Math.max(8, Math.round(H / cell)), c = cv('grain', w, h), x = c.getContext('2d');
    var id = x.createImageData(w, h), d = id.data, r = rng(seed);
    for (var i = 0; i < d.length; i += 4) {
      var v = r() * 255;
      d[i] = v; d[i + 1] = color ? r() * 255 : v; d[i + 2] = color ? r() * 255 : v; d[i + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    return c;
  }
  // copies layer S onto dst in strips: vertical strips move up and down by off(x), else rows move sideways by off(y)
  function strips(dst, env, S, vertical, n, off) {
    var px = env.px, i, a, b, o;
    for (i = 0; i < n; i++) {
      if (vertical) {
        a = W * i / n; b = W / n; o = off(a + b / 2);
        dst.drawImage(S.canvas, a * px, 0, b * px, H * px, a, o, b + 0.35, H);
      } else {
        a = H * i / n; b = H / n; o = off(a + b / 2);
        dst.drawImage(S.canvas, 0, a * px, W * px, b * px, o, a, W, b + 0.35);
      }
    }
  }
  // barrel (c > 0) or pincushion (c < 0) bend in two strip passes: rows, then columns
  function barrel(env, S, c, n) {
    var px = env.px, A = env.layer(), B = env.layer(), N = n || 72, i, v, s, a, b;
    for (i = 0; i < N; i++) {
      a = H * i / N; b = H / N; v = (a + b / 2 - H / 2) / (H / 2); s = Math.max(0.05, 1 + c * (0.25 - v * v));
      A.drawImage(S.canvas, 0, a * px, W * px, b * px, W / 2 - W * s / 2, a, W * s, b + 0.35);
    }
    for (i = 0; i < N; i++) {
      a = W * i / N; b = W / N; v = (a + b / 2 - W / 2) / (W / 2); s = Math.max(0.05, 1 + c * (0.25 - v * v));
      B.drawImage(A.canvas, a * px, 0, b * px, H * px, a, H / 2 - H * s / 2, b + 0.35, H * s);
    }
    return B;
  }
  // the rim of mask M on the side the light comes from (AE angles: 0 = up, clockwise): M minus M moved away from the light
  function rim(env, M, ang, width, color) {
    var a = ang * D2R, dx = Math.sin(a) * width, dy = -Math.cos(a) * width, R = env.layer();
    env.blit(R, M);
    R.save(); R.setTransform(1, 0, 0, 1, 0, 0);
    R.globalCompositeOperation = 'destination-out'; R.drawImage(M.canvas, -dx * env.px, -dy * env.px);
    R.globalCompositeOperation = 'source-in'; R.fillStyle = color; R.fillRect(0, 0, R.canvas.width, R.canvas.height);
    R.restore();
    return R;
  }
  // one or two colour channels of layer S (hex '#ff0000' keeps red), its alpha kept
  function channel(env, S, hex) {
    var L = env.layer();
    env.blit(L, S);
    L.save(); L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalCompositeOperation = 'multiply'; L.fillStyle = hex; L.fillRect(0, 0, L.canvas.width, L.canvas.height);
    L.globalCompositeOperation = 'destination-in'; L.drawImage(S.canvas, 0, 0);
    L.restore();
    return L;
  }
  // keeps only what is inside mask M (its alpha)
  function maskBy(L, M) { L.save(); L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'destination-in'; L.drawImage(M.canvas, 0, 0); L.restore(); return L; }
  // a soft band of light across the frame: centre (x, y), running along angle a (radians), width w
  function band(x, cx, cy, a, w, color, alpha) {
    if (alpha <= 0.003) { return; }
    x.save(); x.translate(cx, cy); x.rotate(a);
    var gr = x.createLinearGradient(-w / 2, 0, w / 2, 0);
    gr.addColorStop(0, V.rgba(color, 0)); gr.addColorStop(0.5, V.rgba(color, alpha)); gr.addColorStop(1, V.rgba(color, 0));
    x.fillStyle = gr; x.fillRect(-w / 2, -H * 2, w, H * 4);
    x.restore();
  }
  // the running mean of n copies of S drawn through tf(x, k, n) (radial, spin and directional blurs)
  function smear(env, S, n, tf) {
    var acc = env.layer();
    acc.save(); acc.globalCompositeOperation = 'lighter'; acc.globalAlpha = 1 / n;
    for (var k = 0; k < n; k++) { acc.save(); tf(acc, k, n); acc.drawImage(S.canvas, 0, 0, W, H); acc.restore(); }
    acc.restore();
    return acc;
  }
  function centerOf(p) { return [W / 2 + num(p.centerX, 0) / 100 * W / 2, H / 2 + num(p.centerY, 0) / 100 * H / 2]; }
  function dashedLine(g, x0, y0, x1, y1) {
    g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([4, 4]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore();
  }
  var E = V.E;
  function E01(u, m) { return E(clamp(u, 0, 1), m || 'inout'); }

  // ================================================================ glass & metals
  // a rounded card whose edge can wobble like liquid (lq 0..1, size in stage px, phase ph)
  function blobRect(x, R, rad, lq, size, ph) {
    var n = 96, pts = [], i;
    for (i = 0; i < n; i++) {
      var u = i / n, per = 2 * (R.w + R.h), s = u * per, px, py, nx, ny;
      // walk the rounded rect's outline (approximated by its box, corners rounded after)
      if (s < R.w) { px = R.x + s; py = R.y; nx = 0; ny = -1; }
      else if (s < R.w + R.h) { px = R.x + R.w; py = R.y + s - R.w; nx = 1; ny = 0; }
      else if (s < 2 * R.w + R.h) { px = R.x + R.w - (s - R.w - R.h); py = R.y + R.h; nx = 0; ny = 1; }
      else { px = R.x; py = R.y + R.h - (s - 2 * R.w - R.h); nx = -1; ny = 0; }
      // pull the corners in so the outline reads as rounded
      var cxr = clamp(px, R.x + rad, R.x + R.w - rad), cyr = clamp(py, R.y + rad, R.y + R.h - rad), dx = px - cxr, dy = py - cyr, dl = Math.sqrt(dx * dx + dy * dy);
      if (dl > rad) { px = cxr + dx / dl * rad; py = cyr + dy / dl * rad; }
      var w = lq > 0 ? V.noise(s / Math.max(size, 4), ph) * lq * 14 : 0;
      pts.push([px + nx * w, py + ny * w]);
    }
    x.beginPath();
    for (i = 0; i <= n; i++) {
      var a = pts[i % n], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (i === 0) { x.moveTo(mx, my); } else { x.quadraticCurveTo(a[0], a[1], mx, my); }
    }
    x.closePath();
  }
  P.liquidGlass = {
    dur: function (p) { return num(p.glossSweep, 0) > 0 ? clamp(1 / num(p.glossSweep, 1), 1.5, 6) : (num(p.liquid, 0) > 0 ? 5 : 3); },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, S = X.sceneLayer(env, { kind: 'neon' });
      orb(S, t);
      env.blit(g, S);
      // the glass: the selected text, else a card floating over the comp
      var M = env.layer(), R, lq = clamp(num(p.liquid, 0), 0, 100) / 100;
      if (env.target === 'text') {
        var tl = X.targetLayer(env);
        R = tl.T.rect;
        if (lq > 0) { strips(M, env, tl.L, true, 120, function (x) { return V.noise(x / Math.max(num(p.liquidSize, 140) * k, 4), t * num(p.liquidSpeed, 0.6)) * lq * 8; }); }
        else { env.blit(M, tl.L); }
      } else {
        R = { x: W / 2 - 150, y: H / 2 - 86, w: 300, h: 172 };
        blobRect(M, R, 30, lq, Math.max(num(p.liquidSize, 140), 10) * k * 2, t * num(p.liquidSpeed, 0.6));
        M.fillStyle = '#fff'; M.fill();
      }
      var cx = R.x + R.w / 2, cy = R.y + R.h / 2;
      // the body: what is behind, bulged through an elliptical lens the size of the glass x Lens Size
      var ref = clamp(num(p.refraction, 45), 0, 100) / 100 * 2.2 * (p.lens === 'concave' ? -1 : 1);
      var ls = Math.max(num(p.lensSize, 110), 20) / 100, rx = R.w / 2 * ls, ry = R.h / 2 * ls;
      var B = env.layer(), N = 14, i;
      B.drawImage(S.canvas, 0, 0, W, H);
      for (i = 0; i < N; i++) {
        var q = 1 - i / N, s = Math.max(0.2, 1 + ref * 0.16 * (1 - q * q));
        B.save(); B.beginPath(); B.ellipse(cx, cy, rx * q, ry * q, 0, 0, TAU); B.clip();
        B.translate(cx, cy); B.scale(s, s); B.translate(-cx, -cy);
        B.drawImage(S.canvas, 0, 0, W, H);
        B.restore();
      }
      var Gb = env.layer(), fr = Math.max(num(p.frost, 10), 0) * k;
      env.blit(Gb, B, { blur: fr });
      // dispersion: red and blue split outwards
      var ds = Math.max(num(p.dispersion, 6), 0) * k * 0.6;
      if (ds > 0.2) {
        var Dl = env.layer();
        [[channel(env, Gb, '#ff0000'), 1], [channel(env, Gb, '#00ff00'), 0], [channel(env, Gb, '#0000ff'), -1]].forEach(function (q, i) {
          var sx = 1 + q[1] * ds / Math.max(R.w, 1), sy = 1 + q[1] * ds / Math.max(R.h, 1);
          Dl.save(); if (i) { Dl.globalCompositeOperation = 'lighter'; }
          Dl.translate(cx, cy); Dl.scale(sx, sy); Dl.translate(-cx, -cy);
          Dl.drawImage(q[0].canvas, 0, 0, W, H); Dl.restore();
        });
        Gb = Dl;
      }
      // tint and brightness
      var ta = clamp(num(p.tintAmount, 18), 0, 100) / 100, br = num(p.brightness, 8) / 100;
      Gb.save();
      if (ta > 0) { Gb.globalAlpha = ta; Gb.fillStyle = p.tint || '#ffffff'; Gb.fillRect(0, 0, W, H); }
      if (br) { Gb.globalAlpha = Math.abs(br) * 0.5; Gb.fillStyle = br > 0 ? '#ffffff' : '#000000'; Gb.fillRect(0, 0, W, H); }
      Gb.restore();
      env.blit(g, maskBy(Gb, M));
      // the layer itself, faintly, through the glass (Layer Through Glass)
      var shw = clamp(num(p.show, 30), 0, 100) / 100;
      if (shw > 0 && env.target === 'text') { env.blit(g, M, { a: shw * 0.7 }); }
      // lit rims: the edge facing the light and a fainter back rim, softened, Screen-like
      var la = num(p.lightAngle, -45), ew = Math.max(num(p.edgeWidth, 5), 0) * k * 1.2 + 0.6, el = Math.max(num(p.edgeLight, 120), 0) / 100;
      var col = p.edgeColor || '#ffffff', soft = Math.max(num(p.edgeSoft, 1), 0) * k;
      var R1 = rim(env, M, la, ew, col), R2 = rim(env, M, la + 180, ew * 0.6, col);
      env.blit(g, R1, { a: Math.min(el, 1), blur: soft, op: 'screen' });
      env.blit(g, R2, { a: Math.min(el, 1) * clamp(num(p.backRim, 35), 0, 100) / 100, blur: soft, op: 'screen' });
      if (el > 1) { X.glowOnto(g, env, R1, ew * 3, (el - 1) * 1.5, {}); }
      // gloss: a soft band of light across the glass, still or sweeping
      var gs = clamp(num(p.gloss, 30), 0, 100) / 100;
      if (gs > 0) {
        var sw = num(p.glossSweep, 0), u = sw > 0 ? ((t * sw) % 1) * 2.4 - 1.2 : num(p.glossPos, -30) / 100, a = la * D2R;
        var Lg = env.layer();
        band(Lg, cx + Math.cos(a) * u * R.w / 2, cy + Math.sin(a) * u * R.h / 2, a, Math.max(num(p.glossWidth, 70), 2) * k * 1.4, col, gs * 0.9);
        env.blit(g, maskBy(Lg, M), { op: 'screen' });
      }
    }
  };

  var METALS = {
    chrome: ['#f8fafc', '#cbd5e1', '#1e293b', '#94a3b8', '#e2e8f0'], gold: ['#fff7d6', '#f5c542', '#7a4a06', '#d99a1e', '#ffe9a3'],
    rose: ['#fff1ee', '#f4b6a6', '#7c3a2d', '#d98e7a', '#ffd9cf'], silver: ['#ffffff', '#d4d4d8', '#52525b', '#a1a1aa', '#f4f4f5'],
    copper: ['#ffe4d1', '#e9925b', '#5a2410', '#c56a37', '#ffc9a3']
  };
  function hexMix(a, b, t) { return V.css(V.mixRGB(V.hex2rgb(a), V.hex2rgb(b), t)); }
  P.chrome = {
    dur: function (p) { return num(p.shineSpeed, 0.35) > 0 ? clamp(1 / num(p.shineSpeed, 0.35), 1.5, 6) : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, tl = X.targetLayer(env), T = tl.T, R = T.rect;
      var a = p.colorA || '#f8fafc', b = p.colorB || '#1e293b';
      var pal = METALS[p.metal] || [a, hexMix(a, b, 0.35), b, hexMix(a, b, 0.55), hexMix(a, b, 0.15)];
      // the vertical ramp around the horizon mapped through the palette (top to bottom)
      var mid = R.y + R.h * clamp(num(p.horizon, 52), 10, 90) / 100, sp = R.h * Math.max(num(p.bands, 100), 5) / 200;
      var Mt = env.layer(), gr = Mt.createLinearGradient(0, mid - sp, 0, mid + sp);
      pal.forEach(function (c, i) { gr.addColorStop(i / 4, c); });
      Mt.fillStyle = gr; Mt.fillRect(0, 0, W, H);
      // bevel: light on the edge towards the light, shade on the far edge
      var bv = Math.max(num(p.bevel, 5), 0) * k * 1.3, la = num(p.lightAngle, -50), bl = clamp(num(p.bevelLight, 60), 0, 100) / 100;
      if (bv > 0.2) {
        env.blit(Mt, rim(env, tl.L, la, bv, '#ffffff'), { a: bl, blur: bv * 0.4 });
        env.blit(Mt, rim(env, tl.L, la + 180, bv, '#000000'), { a: bl * 0.7, blur: bv * 0.4 });
      }
      // shine: a band that sweeps across the text
      var sh = clamp(num(p.shine, 55), 0, 100) / 100, ss = num(p.shineSpeed, 0.35);
      if (sh > 0) {
        var u = ss > 0 ? ((t * ss) % 1) * 1.6 - 0.3 : 0.3;
        band(Mt, R.x + R.w * u, R.y + R.h / 2, (la + 90) * D2R, Math.max(num(p.shineWidth, 40), 2) * k * 1.5, '#ffffff', sh);
      }
      maskBy(Mt, tl.L);
      var c = num(p.contrast, 15);
      put(g, Mt, { filter: c ? 'contrast(' + (1 + c / 100).toFixed(2) + ')' : '' });
    }
  };

  // ================================================================ gradients & colour
  P.proGradient = {
    dur: function (p) { return (p.animate && p.animate !== 'none') || num(p.hueSpeed, 0) ? 6 : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, tl = X.targetLayer(env), R = tl.T.rect;
      var cols = stopsOf(p), an = p.animate || 'none', T = t * num(p.speed, 0.5), sh = p.shape || 'linear';
      // the gradient's frame, as the host rig works it out
      var A = (num(p.angle, 135) + (an === 'rotate' ? T * 45 : 0) + (an === 'wander' ? V.noise(T * 0.35 + 7.1) * 40 : 0)) * D2R;
      var d = [Math.sin(A), -Math.cos(A)], w = Math.max(R.w, 1), h = Math.max(R.h, 1);
      var sc = Math.max(num(p.scale, 100), 1) / 100 * (an === 'breathe' ? 1 + 0.3 * Math.sin(T * Math.PI) : 1);
      var cx = R.x + w / 2 + num(p.centerX, 0) / 100 * w / 2 + (an === 'wander' ? V.noise(T * 0.4 + 3.3) * w * 0.25 : 0);
      var cy = R.y + h / 2 + num(p.centerY, 0) / 100 * h / 2 + (an === 'wander' ? V.noise(T * 0.4 + 9.9) * h * 0.25 : 0);
      if (sh === 'radial' && an === 'rotate') { cx += Math.cos(T * 1.6) * w * 0.18; cy += Math.sin(T * 1.6) * h * 0.18; }
      var hl = Math.max((Math.abs(d[0]) * w + Math.abs(d[1]) * h) / 2 * sc, 0.5), rr = Math.max(Math.sqrt(w * w + h * h) / 2 * sc, 1);
      var ph = an === 'flow' ? T * 0.5 : 0, cyc = an === 'flow', G = env.layer(), i;
      if (sh === 'corners') {
        // four corners, clockwise from the top left, blended across the (turned) frame
        var C4 = [at(cols, ph, true), at(cols, 0.25 + ph, true), at(cols, 0.75 + ph, true), at(cols, 0.5 + ph, true)];
        var ro = A - Math.PI * 0.75, co = Math.cos(ro), si = Math.sin(ro), fw = w * sc, fh = h * sc;
        var cc = cv('corners'), x = ctx2(cc), id = x.createImageData(W, H), dd = id.data;
        for (var yy = 0; yy < H; yy++) {
          for (var xx = 0; xx < W; xx++) {
            var dx = xx - cx, dy = yy - cy, u = clamp((dx * co + dy * si) / fw + 0.5, 0, 1), v = clamp((-dx * si + dy * co) / fh + 0.5, 0, 1), o = (yy * W + xx) * 4;
            for (var ch = 0; ch < 3; ch++) { dd[o + ch] = (C4[0][ch] * (1 - u) + C4[1][ch] * u) * (1 - v) + (C4[2][ch] * (1 - u) + C4[3][ch] * u) * v; }
            dd[o + 3] = 255;
          }
        }
        x.putImageData(id, 0, 0);
        put(G, cc);
      } else {
        var gr = sh === 'radial' ? G.createRadialGradient(cx, cy, 0, cx, cy, rr) : G.createLinearGradient(cx - d[0] * hl, cy - d[1] * hl, cx + d[0] * hl, cy + d[1] * hl);
        for (i = 0; i <= 4; i++) { gr.addColorStop(i / 4, V.css(at(cols, (sh === 'reflected' ? Math.abs(i / 2 - 1) : i / 4) + ph, cyc))); }
        G.fillStyle = gr; G.fillRect(0, 0, W, H);
      }
      // hue, saturation, grain
      var hue = num(p.hue, 0) + t * num(p.hueSpeed, 0), sat = 1 + clamp(num(p.saturation, 0), -100, 100) / 100, gn = clamp(num(p.grain, 0), 0, 100) / 100;
      var Gt = env.layer();
      put(Gt, G, { filter: 'hue-rotate(' + hue.toFixed(1) + 'deg) saturate(' + sat.toFixed(2) + ')' });
      if (gn > 0) { Gt.save(); Gt.globalCompositeOperation = 'overlay'; Gt.globalAlpha = Math.min(gn * 2.2, 1); Gt.imageSmoothingEnabled = false; Gt.drawImage(grain(1.2, Math.floor(t * 24), false), 0, 0, W, H); Gt.restore(); }
      maskBy(Gt, tl.L);
      // mix lays the gradient over the layer's own colours
      var mx = clamp(num(p.mix, 100), 0, 100) / 100;
      if (mx < 1) { env.blit(g, tl.L); }
      env.blit(g, Gt, { a: mx });
      // radiance: light added over the layer and round it (On Top, as the host's glow is since 2.0.9)
      var ra = Math.max(num(p.radiance, 0), 0) / 100;
      if (ra > 0) { X.glowOnto(g, env, Gt, Math.max(num(p.radianceSize, 40), 1) * k * 0.6, ra * 1.4, {}); }
    }
  };

  P.gradientMap = {
    dur: function (p) { return num(p.cycle, 0) > 0 ? clamp(1 / num(p.cycle, 1), 2, 8) : 3; },
    draw: function (g, env) {
      var p = env.p, S = colorSource(env, { balls: false }), cols = stopsOf(p), cs = Math.max(num(p.cycle, 0), 0), rv = !!p.reverse;
      var of = num(p.shift, 0) / 100 + env.t * cs, sl = [];
      for (var k = 0; k <= 4; k++) { sl.push(at(cols, (rv ? 1 - k / 4 : k / 4) + of, cs > 0)); }
      var lut = toner(sl), b = num(p.brightness, 0), c = num(p.contrast, 0), mx = clamp(num(p.mix, 100), 0, 100) / 100;
      // one-colour text: the colours run across it at the angle (Map By: Auto on text)
      var across = p.mapBy === 'across' || ((p.mapBy || 'auto') === 'auto' && env.target === 'text');
      var an = num(p.angle, 90) * Math.PI / 180, ux = Math.sin(an), uy = -Math.cos(an);
      put(g, pixels(S, function (d) {
        var x0 = W, x1 = 0, y0 = H, y1 = 0, i, x, y;
        if (across) {
          for (i = 0; i < d.length; i += 4) { if (d[i + 3]) { x = (i / 4) % W; y = Math.floor(i / 4 / W); if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; } } }
        }
        var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hl = Math.max((Math.abs((x1 - x0) * ux) + Math.abs((y1 - y0) * uy)) / 2, 0.5);
        for (i = 0; i < d.length; i += 4) {
          if (!d[i + 3]) { continue; }
          var l;
          if (across) { x = (i / 4) % W; y = Math.floor(i / 4 / W); l = Math.round(clamp(0.5 + ((x - cx) * ux + (y - cy) * uy) / (2 * hl), 0, 1) * 255) * 3; }
          else { l = Math.round(bc(luma(d, i), b, c)) * 3; }
          d[i] += (lut[l] - d[i]) * mx; d[i + 1] += (lut[l + 1] - d[i + 1]) * mx; d[i + 2] += (lut[l + 2] - d[i + 2]) * mx;
        }
      }));
    }
  };

  // the looks of the Color Grade rig: shadow, mid, highlight, toning %, saturation, contrast, temperature, fade, exposure
  var GRADES = {
    natural: ['#000000', '#808080', '#ffffff', 0, 0, 0, 0, 0, 0], tealOrange: ['#0b4f5c', '#8f8170', '#ffbe85', 38, 12, 12, 6, 0, 0],
    warm: ['#3b2416', '#a88468', '#ffe0b5', 30, -12, -6, 22, 14, 4], cool: ['#08142e', '#3f5d85', '#cfe2ff', 42, -22, 12, -32, 4, -8],
    vintage: ['#2e2a1c', '#9a8c66', '#f2deae', 36, -30, -14, 16, 26, 2], bleach: ['#151515', '#7f7f7f', '#f2f2f2', 40, -45, 32, 0, 0, 0],
    noir: ['#000000', '#808080', '#ffffff', 100, -100, 38, 0, 6, 0], pastel: ['#5e5c86', '#d6c3df', '#fff4ee', 32, -28, -28, 0, 30, 8],
    cyber: ['#16002e', '#ff2f9f', '#36f4ff', 42, 26, 22, -12, 0, 0]
  };
  P.colorGrade = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, S = colorSource(env, { scene: true }), s = clamp(num(p.strength, 80), 0, 100) / 100, G = GRADES[p.look];
      if (!G) { var sc = p.shadowTone || '#1d3557', hc = p.highlightTone || '#ffd6a5'; G = [sc, hexMix(sc, hc, 0.5), hc, num(p.toning, 35), 0, 0, 0, 0, 0]; }
      var tp = (num(p.temperature, 0) + G[6] * s) / 100, tn = num(p.tint, 0) / 100, fd = clamp(num(p.fade, 0) + G[7] * s, 0, 100) / 100, kk = 1 - fd * 0.22, lift = fd * 22 / 100 * 255;
      var ton = clamp(G[3] * s, 0, 100) / 100, ex = (num(p.exposure, 0) + G[8] * s) * 0.75, ct = clamp(num(p.contrast, 0) + G[5] * s, -100, 100);
      var sat = 1 + clamp(num(p.saturation, 0) + G[4] * s, -100, 100) / 100;
      var tl = toner([V.hex2rgb(G[0]), V.hex2rgb(G[1]), V.hex2rgb(G[2])]);
      put(g, pixels(S, function (d) {
        for (var i = 0; i < d.length; i += 4) {
          var r = clip255(d[i] * (1 + tp * 0.14) * kk + lift), gg = clip255(d[i + 1] * (1 - tn * 0.12) * kk + lift), b = clip255(d[i + 2] * (1 - tp * 0.14) * kk + lift);
          var l = Math.round(0.299 * r + 0.587 * gg + 0.114 * b) * 3;
          r += (tl[l] - r) * ton; gg += (tl[l + 1] - gg) * ton; b += (tl[l + 2] - b) * ton;
          r = bc(r, ex, ct); gg = bc(gg, ex, ct); b = bc(b, ex, ct);
          var m = 0.299 * r + 0.587 * gg + 0.114 * b;
          d[i] = m + (r - m) * sat; d[i + 1] = m + (gg - m) * sat; d[i + 2] = m + (b - m) * sat;
        }
      }));
    }
  };

  P.hueCycle = {
    dur: function (p) { var v = Math.abs(num(p.speed, 90)) || 90; return clamp(360 / v, 1.5, 8) + Math.min(Math.max(num(p.start, 0), 0), 2); },
    draw: function (g, env) {
      var p = env.p, S = colorSource(env), st = Math.min(Math.max(num(p.start, 0), 0), 2), tt = Math.max(env.t - st, 0), v = num(p.speed, 90), h = 0;
      if (p.mode === 'swing') { h = num(p.range, 60) * Math.sin(tt * v / 360 * TAU); }
      else if (p.mode === 'steps') { var stp = 360 / Math.max(Math.round(num(p.steps, 6)), 1); h = Math.floor(tt * Math.abs(v) / stp) * stp * (v < 0 ? -1 : 1); }
      else { h = tt * v; }
      h += num(p.offset, 0);
      var sat = 1 + clamp(num(p.saturation, 0), -100, 100) / 100, li = 1 + clamp(num(p.lightness, 0), -100, 100) / 100 * 0.6;
      // white or one-colour text has no hue to turn: tinted with the base colour first (Colorize: Auto on text)
      var cz = p.colorize === 'on' || ((p.colorize || 'auto') === 'auto' && env.target === 'text');
      if (cz) {
        var bc0 = V.hex2rgb(p.base || '#ef4444');
        S = pixels(S, function (d) {
          for (var i = 0; i < d.length; i += 4) { if (!d[i + 3]) { continue; } var l = luma(d, i) / 255; d[i] = bc0[0] * l; d[i + 1] = bc0[1] * l; d[i + 2] = bc0[2] * l; }
        });
      }
      put(g, S, { filter: 'hue-rotate(' + h.toFixed(1) + 'deg) saturate(' + sat.toFixed(2) + ') brightness(' + li.toFixed(2) + ')' });
    }
  };

  // hue (degrees) and saturation (0..1) of r, g, b into HS
  var HS = [0, 0];
  function hueOf(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h;
    if (d < 1e-6) { HS[0] = 0; HS[1] = 0; return HS; }
    if (mx === r) { h = ((g - b) / d) % 6; } else if (mx === g) { h = (b - r) / d + 2; } else { h = (r - g) / d + 4; }
    h *= 60; if (h < 0) { h += 360; }
    HS[0] = h; HS[1] = d / mx;
    return HS;
  }
  P.colorPop = {
    hint: ['Previewed on a picture: for images and video', 'المعاينة على صورة: للصور والفيديو'],
    dur: function (p) { return p.animate && p.animate !== 'none' ? Math.max(num(p.duration, 1), 0.05) + 1.5 + Math.min(Math.max(num(p.start, 0), 0), 2) : 3; },
    draw: function (g, env) {
      // a one-colour text has no colours to keep or drain: shown on the picture
      var p = env.p, S = colorSource(env, { scene: true }), kc = V.hex2rgb(p.keep || '#ef4444'), kh = hueOf(kc[0], kc[1], kc[2]).slice();
      var tol = clamp(num(p.tolerance, 22), 0, 100) / 100, soft = clamp(num(p.softness, 12), 0, 100) / 100, am = clamp(num(p.amount, 100), 0, 100) / 100;
      if (p.animate === 'in' || p.animate === 'out') {
        var u = clamp((env.t - 0.6 - Math.min(Math.max(num(p.start, 0), 0), 2)) / Math.max(num(p.duration, 1), 0.05), 0, 1);
        am *= p.animate === 'in' ? E(u, 'inout') : 1 - E(u, 'inout');
      }
      var rgbMode = p.match === 'rgb';
      put(g, pixels(S, function (d) {
        for (var i = 0; i < d.length; i += 4) {
          var r = d[i], gg = d[i + 1], b = d[i + 2], dist;
          if (rgbMode) { dist = Math.sqrt((r - kc[0]) * (r - kc[0]) + (gg - kc[1]) * (gg - kc[1]) + (b - kc[2]) * (b - kc[2])) / 441; }
          else { var hs = hueOf(r, gg, b), dh = Math.abs(hs[0] - kh[0]); if (dh > 180) { dh = 360 - dh; } dist = hs[1] < 0.18 ? 1 : dh / 180; }
          var keep = dist <= tol ? 1 : (soft > 0 ? clamp(1 - (dist - tol) / soft, 0, 1) : 0), k = am * (1 - keep);
          if (k <= 0) { continue; }
          var m = 0.299 * r + 0.587 * gg + 0.114 * b;
          d[i] = r + (m - r) * k; d[i + 1] = gg + (m - gg) * k; d[i + 2] = b + (m - b) * k;
        }
      }));
    }
  };

  // ================================================================ stylize
  var BLEND = { overlay: 'overlay', soft: 'soft-light', screen: 'screen', multiply: 'multiply' };
  P.filmGrain = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, S = X.sceneLayer(env, { kind: 'neon' });
      orb(S, env.t);
      env.blit(g, S);
      var cell = Math.max(num(p.size, 120), 100) / 100 * 1.15, seed = Math.floor(env.t * clamp(num(p.rate, 24), 1, 60));
      var gc = grain(cell, seed + 1, !!p.color), soft = Math.max(num(p.softness, 0.5), 0) * env.k * 1.5;
      g.save();
      g.globalCompositeOperation = BLEND[p.mode] || 'overlay';
      g.globalAlpha = clamp(num(p.amount, 35), 0, 100) / 100;
      g.imageSmoothingEnabled = soft > 0.3;
      if (soft > 0.3) { g.filter = 'blur(' + (soft * env.px).toFixed(2) + 'px)'; }
      g.drawImage(gc, 0, 0, W, H);
      g.restore();
    }
  };

  P.posterize = {
    hint: ['Previewed on a picture: for images and video', 'المعاينة على صورة: للصور والفيديو'],
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, rate = Math.max(num(p.rate, 0), 0), tt = rate >= 1 ? Math.floor(env.t * rate) / rate : env.t;
      var S = colorSource(env, { orb: tt, scene: true }), n = clamp(Math.round(num(p.levels, 6)), 2, 32) - 1;
      var sat = 1 + clamp(num(p.saturation, 15), -100, 100) / 100, c = num(p.contrast, 10);
      put(g, pixels(S, function (d) {
        for (var i = 0; i < d.length; i += 4) {
          var r = bc(d[i], 0, c), gg = bc(d[i + 1], 0, c), b = bc(d[i + 2], 0, c), m = 0.299 * r + 0.587 * gg + 0.114 * b;
          r = clip255(m + (r - m) * sat); gg = clip255(m + (gg - m) * sat); b = clip255(m + (b - m) * sat);
          d[i] = Math.round(r / 255 * n) / n * 255; d[i + 1] = Math.round(gg / 255 * n) / n * 255; d[i + 2] = Math.round(b / 255 * n) / n * 255;
        }
      }));
      if (rate >= 1) { X.tag(g, rate + ' fps', 10, 10); }
    }
  };

  // red one way, cyan the other: colour bleed / channel split of layer S by dx stage px
  function chroma(env, S, dx, blur) {
    var Rl = channel(env, S, '#ff0000'), Cl = channel(env, S, '#00ffff');
    var O = env.layer();
    O.save(); O.translate(-dx / 2, 0); O.filter = blur > 0.2 ? 'blur(' + (blur * env.px).toFixed(2) + 'px)' : 'none'; O.drawImage(Cl.canvas, 0, 0, W, H); O.restore();
    O.save(); O.globalCompositeOperation = 'lighter'; O.translate(dx / 2, 0); O.filter = blur > 0.2 ? 'blur(' + (blur * env.px).toFixed(2) + 'px)' : 'none'; O.drawImage(Rl.canvas, 0, 0, W, H); O.restore();
    return O;
  }
  function scanlines(g, step, alpha) {
    if (alpha <= 0.003) { return; }
    g.save(); g.fillStyle = 'rgba(0,0,0,' + clamp(alpha, 0, 1) + ')';
    for (var y = 0; y < H; y += step * 2) { g.fillRect(0, y, W, step); }
    g.restore();
  }
  function specks(g, seed, n, color) {
    var r = rng(seed);
    g.save(); g.fillStyle = color || 'rgba(255,255,255,.75)';
    for (var i = 0; i < n; i++) { g.fillRect(r() * W, r() * H, 1 + r() * 14, 0.6 + r() * 0.8); }
    g.restore();
  }
  P.vhs = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, am = clamp(num(p.amount, 100), 0, 100) / 100, S = X.sceneLayer(env, { kind: 'neon' });
      orb(S, t);
      // wobble plus tracking glitches: rows pushed sideways
      var wob = num(p.wobble, 4) * k * 1.4 * am, gl = clamp(num(p.glitch, 30), 0, 100) / 100 * am, seg = Math.floor(t / 0.25);
      var burst = V.rnd(seg * 7.13) < gl * 0.6, by = V.rnd(seg * 3.7) * H, bh = 10 + V.rnd(seg * 1.9) * 40, bo = (V.rnd(seg * 5.3) - 0.5) * 90 * gl;
      var Wl = env.layer();
      strips(Wl, env, S, false, 90, function (y) {
        var o = Math.sin(y * 0.045 + t * 7) * wob * 0.5 + V.noise(y * 0.08, t * 3) * wob;
        if (burst && y > by && y < by + bh) { o += bo; }
        return o;
      });
      // colour bleed, washed colours
      var Cb = chroma(env, Wl, num(p.bleed, 8) * k * 0.9 * am, num(p.bleed, 8) * k * 0.25 * am);
      var sat = 1 + clamp(num(p.saturation, -20), -100, 100) / 100 * am, wa = clamp(num(p.washed, 25), 0, 100) / 100 * am;
      put(g, Cb, { filter: 'saturate(' + sat.toFixed(2) + ') contrast(' + (1 - wa * 0.35).toFixed(2) + ') brightness(' + (1 + wa * 0.12).toFixed(2) + ')' });
      // noise and scanlines
      var nz = clamp(num(p.noise, 18), 0, 100) / 100 * am;
      if (nz > 0) {
        g.save(); g.globalAlpha = nz * 0.35; g.globalCompositeOperation = 'screen'; g.drawImage(grain(1.6, Math.floor(t * 30), false), 0, 0, W, H); g.restore();
        specks(g, Math.floor(t * 30) + 3, Math.round(nz * 40));
      }
      scanlines(g, Math.max(1, num(p.lineSize, 2) * k * 1.5), clamp(num(p.scanlines, 25), 0, 100) / 100 * am * 0.8);
    }
  };

  P.crt = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, am = clamp(num(p.amount, 100), 0, 100) / 100, S = X.sceneLayer(env, { kind: 'neon' });
      orb(S, t);
      var B = chroma(env, S, num(p.bleed, 4) * k * 0.9 * am, 0);
      scanlines(B, Math.max(1, num(p.lineSize, 2) * k * 1.5), clamp(num(p.scanlines, 35), 0, 100) / 100 * am * 0.85);
      var C = barrel(env, B, clamp(num(p.curvature, 35), 0, 100) / 100 * 0.28 * am);
      // the dark glass around the picture
      g.save(); g.fillStyle = '#05030c'; g.fillRect(0, 0, W, H); g.restore();
      var fl = 1 - clamp(num(p.flicker, 20), 0, 100) / 100 * am * 0.18 * (0.5 + 0.5 * Math.sin(t * 47) * V.noise(t * 9, 2));
      put(g, C, { filter: 'brightness(' + fl.toFixed(3) + ')' });
      var gw = Math.max(num(p.glow, 60), 0) / 100 * am;
      if (gw > 0) { X.glowOnto(g, env, C, 9, gw * 0.55, {}); }
      var nz = clamp(num(p.noise, 8), 0, 100) / 100 * am;
      if (nz > 0) { g.save(); g.globalAlpha = nz * 0.5; g.globalCompositeOperation = 'screen'; g.drawImage(grain(1.4, Math.floor(t * 30), false), 0, 0, W, H); g.restore(); }
      // vignette of the tube
      var vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.55 * am).toFixed(2) + ')');
      g.save(); g.fillStyle = vg; g.fillRect(0, 0, W, H); g.restore();
    }
  };

  // ================================================================ blur & focus
  P.tiltShift = {
    dur: function (p) { return num(p.drift, 0) > 0 ? clamp(num(p.driftTime, 6), 2, 8) : 3; },
    draw: function (g, env) {
      var p = env.p, k = env.k, S = X.sceneLayer(env, { kind: 'neon' });
      var dr = clamp(num(p.drift, 0), 0, 50) / 100, dt = Math.max(num(p.driftTime, 6), 0.5);
      var f = clamp(num(p.focus, 55) / 100 + dr * Math.sin(TAU * env.t / Math.min(dt, 8)), 0, 1);
      var a = num(p.angle, 0) * D2R, half = clamp(num(p.band, 22), 0, 100) / 100 * H / 2, soft = Math.max(num(p.softness, 240), 0) * k;
      env.blit(g, S);
      var B = env.layer();
      env.blit(B, S, { blur: Math.max(num(p.blur, 26), 0) * k * 0.7 });
      var e0 = half + soft / 2, tot = Math.max(2 * e0, 0.001), s1 = Math.min(soft / tot, 0.5);
      B.save(); B.globalCompositeOperation = 'destination-out';
      B.translate(W / 2, H * f); B.rotate(a);
      var gr = B.createLinearGradient(0, -e0, 0, e0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(s1, 'rgba(0,0,0,1)'); gr.addColorStop(1 - s1, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      B.fillStyle = gr; B.fillRect(-W * 2, -e0, W * 4, 2 * e0);
      B.restore();
      env.blit(g, B);
      // the focus band's edges
      g.save(); g.translate(W / 2, H * f); g.rotate(a);
      dashedLine(g, -W, -half, W, -half); dashedLine(g, -W, half, W, half);
      g.restore();
    }
  };

  // the sample move for motion tools: a quick slide in, a hold and a quick slide out (stage px, at time t)
  function slideX(t) {
    var u = t % 2.6;
    if (u < 0.55) { return -W * 0.62 * (1 - E(u / 0.55, 'expo')); }
    if (u < 1.7) { return 0; }
    if (u < 2.25) { return W * 0.62 * (1 - E(1 - (u - 1.7) / 0.55, 'expo')); }
    return W * 0.62;
  }
  P.motionStreak = {
    dur: function () { return 2.6; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, tl = X.targetLayer(env), fps = num(env.fps, 30) || 30;
      var x = slideX(t), vx = x - slideX(t - 1 / fps), len, ang;
      if (p.mode === 'fixed') { len = Math.max(num(p.length, 30), 0) * k * 2; ang = num(p.angle, 90); }
      else { len = Math.min(Math.abs(vx) * Math.max(num(p.shutter, 100), 0) / 200 * 2.2, Math.max(num(p.maxLength, 250), 0) * k * 2); ang = 90; }
      // AE's Directional Blur: 0 = vertical, 90 = horizontal
      var a = ang * D2R, ux = Math.sin(a), uy = -Math.cos(a), n = len > 1 ? Math.min(24, Math.ceil(len / 3) + 2) : 1;
      var M = smear(env, tl.L, n, function (L, i, nn) { var s = nn > 1 ? (i / (nn - 1) - 0.5) * len : 0; L.translate(x + ux * s, uy * s); });
      env.blit(g, M);
      if (p.mode !== 'fixed') { X.tag(g, Math.round(Math.abs(vx) / k) + ' px/f', 10, 10); }
    }
  };

  var BURST_ENV = { burst: 'swell', 'in': 'rampUp', out: 'rampDown', hold: 'const' };
  P.zoomBurst = {
    dur: function (p) { return Math.max(num(p.duration, 1), 0.1) + 1.2; },
    draw: function (g, env) {
      var p = env.p, d = Math.max(num(p.duration, 1), 0.1), u = (env.t - 0.5) / d, S = X.sceneLayer(env, { kind: 'neon' });
      var e = X.envl(u, BURST_ENV[p.animate] || 'swell'), c = centerOf(p), am = clamp(num(p.amount, 45), 0, 100) / 100 * e, spin = p.type === 'spin';
      if (am > 0.004) {
        var M = smear(env, S, 14, function (L, i, n) {
          var f = i / (n - 1);
          L.translate(c[0], c[1]);
          if (spin) { L.rotate((f - 0.5) * am * 24 * D2R); } else { var s = 1 + f * am * 0.55; L.scale(s, s); }
          L.translate(-c[0], -c[1]);
        });
        env.blit(g, M);
      } else { env.blit(g, S); }
      var fl = clamp(num(p.flash, 0), 0, 100) / 100 * e;
      if (fl > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,' + (fl * 0.85).toFixed(3) + ')'; g.fillRect(0, 0, W, H); g.restore(); }
      K.layerBar(g, env, 0.5, 0.5 + d);
    }
  };

  P.focusPull = {
    dur: function (p) { var d = Math.max(num(p.duration, 0.8), 0.05), s = Math.min(Math.max(num(p.start, 0), 0), 2); return p.mode === 'pulse' ? 3 : (p.mode === 'inout' ? Math.max(2 * d + s + 1, 3) : Math.max(d + s + 1, 2.5)); },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, tl = X.targetLayer(env), d = Math.max(num(p.duration, 0.8), 0.05), z = p.easing || 'inout';
      var s = Math.min(Math.max(num(p.start, 0), 0), 2), uu = (t - s) / d, uo = (t - (env.dur - d)) / d, kk = 0;
      if (p.mode === 'out') { kk = E01(uu, z); }
      else if (p.mode === 'inout') { kk = Math.max(1 - E01(uu, z), E01(uo, z)); }
      else if (p.mode === 'pulse') { kk = 0.5 - 0.5 * Math.cos(TAU * t / env.dur); }
      else { kk = 1 - E01(uu, z); }
      var bl = Math.max(num(p.blur, 40), 0) * k * kk * 0.8, bo = Math.max(num(p.bloom, 40), 0) / 100 * kk;
      if (bo > 0) { X.glowOnto(g, env, tl.L, bl * 1.6 + 4, bo * 0.9, {}); }
      env.blit(g, tl.L, { blur: bl });
    }
  };

  // ================================================================ warp
  // nested discs (outer first), each drawn through tf(L, q) where q runs 1 (edge) to 0 (centre)
  function rings(g, S, c, rx, ry, n, tf) {
    for (var i = 0; i < n; i++) {
      var q = 1 - i / n;
      g.save(); g.beginPath(); g.ellipse(c[0], c[1], Math.max(rx * q, 0.5), Math.max(ry * q, 0.5), 0, 0, TAU); g.clip();
      g.translate(c[0], c[1]); tf(g, q); g.translate(-c[0], -c[1]);
      g.drawImage(S.canvas, 0, 0, W, H);
      g.restore();
    }
  }
  P.ripple = {
    dur: function (p) { return clamp(Math.max(num(p.grow, 0), 0) + Math.min(Math.max(num(p.start, 0), 0), 2) + 2.5, 3, 9); },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, S = source(env), c = centerOf(p);
      var gr = Math.max(num(p.grow, 0), 0), st = Math.min(Math.max(num(p.start, 0), 0), 2);
      var R = clamp(num(p.radius, 60), 0, 100) / 100 * Math.sqrt(W * W + H * H) / 2 * (gr > 0 ? clamp((t - st) / gr, 0, 1) : (t >= st ? 1 : 0));
      env.blit(g, S);
      if (R < 2) { return; }
      var ww = Math.max(num(p.waveWidth, 40), 2) * k * 1.6, hh = num(p.waveHeight, 40) / 100, sp = num(p.speed, 1.5), N = Math.min(56, Math.ceil(R / 4)), i;
      for (i = 0; i < N; i++) {
        var r0 = R * (1 - (i + 1) / N), r1 = R * (1 - i / N), rm = (r0 + r1) / 2, ph = (rm / ww - t * sp) * TAU, fall = 1 - rm / R;
        var s = 1 + Math.sin(ph) * hh * 0.07 * fall;
        g.save(); g.beginPath(); g.arc(c[0], c[1], r1 + 0.4, 0, TAU); g.arc(c[0], c[1], Math.max(r0, 0), 0, TAU, true); g.clip();
        g.translate(c[0], c[1]); g.scale(s, s); g.translate(-c[0], -c[1]);
        g.drawImage(S.canvas, 0, 0, W, H);
        var lit = Math.max(0, Math.cos(ph)) * hh * 0.22 * fall;
        if (lit > 0.004) { g.setTransform(env.px, 0, 0, env.px, 0, 0); g.fillStyle = 'rgba(255,255,255,' + lit.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
        g.restore();
      }
    }
  };

  function waveAt(type, x) {
    var f = x - Math.floor(x);
    if (type === 'square') { return f < 0.5 ? 1 : -1; }
    if (type === 'triangle') { return f < 0.5 ? 4 * f - 1 : 3 - 4 * f; }
    if (type === 'saw') { return 2 * f - 1; }
    if (type === 'smooth') { return clamp(V.noise(x * 1.7, 3.1) * 1.5, -1, 1); }
    return Math.sin(x * TAU);
  }
  P.waveWarp = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, tl = X.targetLayer(env), dir = num(p.direction, 90) * D2R;
      var vertical = Math.abs(Math.sin(dir)) >= Math.abs(Math.cos(dir)), sgn = vertical ? (Math.sin(dir) >= 0 ? 1 : -1) : (Math.cos(dir) <= 0 ? 1 : -1);
      var ht = Math.max(num(p.height, 16), 0) * k * 1.6, wd = Math.max(num(p.width, 220), 2) * k, sp = num(p.speed, 1);
      var fl = clamp(num(p.flutter, 15), 0, 100) / 100, fs = Math.max(num(p.flutterSize, 140), 10) * k;
      strips(g, env, tl.L, vertical, vertical ? 160 : 90, function (x) {
        return ht * waveAt(p.type, x / wd - t * sp * sgn) + (fl > 0 ? ht * fl * 1.5 * V.noise(x / fs, t * 1.6) : 0);
      });
    }
  };

  P.bulge = {
    dur: function (p) { return num(p.pulse, 0) > 0 ? clamp(2 / Math.max(num(p.pulseSpeed, 1), 0.25), 1, 6) : (num(p.follow, 0) ? 4 : 3); },
    draw: function (g, env) {
      var p = env.p, t = env.t, S = colorSource(env, { balls: false }), c = centerOf(p), fol = num(p.follow, 0) > 0;
      if (fol) { c = [W / 2 + Math.sin(TAU * t / 4) * W * 0.26, H / 2 + Math.sin(TAU * t / 2) * H * 0.14]; }
      var r = clamp(num(p.radius, 45), 1, 200) / 100 * Math.max(W, H) / 2 * 0.6;
      var st = num(p.strength, 1) * (1 + clamp(num(p.pulse, 0), 0, 100) / 100 * Math.sin(TAU * num(p.pulseSpeed, 1) * t));
      env.blit(g, S);
      rings(g, S, c, r, r, 22, function (L, q) { var s = Math.max(0.15, 1 + st * 0.3 * (1 - q * q)); L.scale(s, s); });
      g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); g.arc(c[0], c[1], r, 0, TAU); g.stroke(); g.restore();
      if (fol) { X.tag(g, 'follow', c[0] - 18, c[1] + r + 6); }
    }
  };

  P.twirl = {
    dur: function (p) { var d = Math.max(num(p.duration, 1), 0.05); return p.mode === 'spin' ? 4 : (p.mode === 'in' || p.mode === 'out' ? Math.max(d + 1.5, 2.5) : 3); },
    draw: function (g, env) {
      var p = env.p, t = env.t, S = colorSource(env, { balls: false }), c = centerOf(p), a = num(p.angle, 180), d = Math.max(num(p.duration, 1), 0.05), z = p.easing || 'inout';
      var st = Math.min(Math.max(num(p.start, 0), 0), 2), v = a;
      if (p.mode === 'spin') { v = a + Math.max(t - st, 0) * num(p.speed, 90); }
      else if (p.mode === 'in') { v = a * (1 - E01((t - st - 0.4) / d, z)); }
      else if (p.mode === 'out') { v = a * E01((t - (env.dur - d - 0.3)) / d, z); }
      var r = clamp(num(p.radius, 50), 0, 100) / 100 * Math.max(W, H) / 2;
      env.blit(g, S);
      if (r < 1) { return; }
      rings(g, S, c, r, r, 40, function (L, q) { L.rotate(v * D2R * (1 - q) * (1 - q)); });
    }
  };

  P.heatHaze = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, k = env.k, S = source(env), am = Math.max(num(p.amount, 12), 0) * k * 0.9, sz = Math.max(num(p.size, 60), 2) * k;
      var sp = num(p.speed, 1.5), rise = num(p.rise, 90) * k, det = clamp(num(p.detail, 2), 1, 10);
      var L = env.layer();
      strips(L, env, S, false, 120, function (y) {
        var yy = (y + rise * t) / sz, o = V.noise(yy, t * sp * 0.5);
        if (det > 1) { o += V.noise(yy * 2.3 + 5, t * sp) * 0.5 * Math.min(det - 1, 1); }
        if (det > 3) { o += V.noise(yy * 5.1 + 9, t * sp * 1.3) * 0.25; }
        return o * am;
      });
      env.blit(g, L, { blur: Math.max(num(p.blur, 0.6), 0) * k * 1.5 });
    }
  };

  // ================================================================ mirrors & optics
  P.kaleido = {
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, t = env.t, S = colorSource(env, { orb: t }), c = centerOf(p), dr = clamp(num(p.drift, 0), 0, 100) / 100;
      if (dr > 0 || p.floating) { var f = p.floating ? 1 : dr; c = [c[0] + V.noise(t * 0.3, 1.3) * W * 0.25 * f, c[1] + V.noise(t * 0.3, 7.7) * H * 0.25 * f]; }
      var rot = (num(p.rotation, 0) + num(p.spin, 20) * t) * D2R, z = 0.45 + Math.max(num(p.size, 40), 1) / 70, n = 8, wa = TAU / n, R = Math.sqrt(W * W + H * H);
      for (var i = 0; i < n; i++) {
        g.save(); g.translate(c[0], c[1]); g.rotate(rot + i * wa);
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, -wa / 2 - 0.01, wa / 2 + 0.01); g.closePath(); g.clip();
        if (i % 2) { g.scale(1, -1); }
        g.scale(z, z);
        g.drawImage(S.canvas, -W / 2, -H / 2, W, H);
        g.restore();
      }
    }
  };

  // reflects S across the line through c turned a degrees from vertical, onto the side x' > 0 (or < 0)
  function reflectOnto(g, S, c, a, side) {
    var R = W + H;
    g.save(); g.translate(c[0], c[1]); g.rotate(a);
    g.beginPath(); g.rect(side > 0 ? 0 : -R, -R, R, 2 * R); g.clip();
    g.scale(-1, 1); g.rotate(-a); g.translate(-c[0], -c[1]);
    g.drawImage(S.canvas, 0, 0, W, H);
    g.restore();
  }
  P.mirror = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, S = colorSource(env, { orb: env.t }), c = centerOf(p), side = p.flip ? -1 : 1, mode = p.mode || 'h';
      env.blit(g, S);
      if (mode === 'quad') {
        var Q = env.layer();
        env.blit(Q, S); reflectOnto(Q, S, c, 0, side);
        var Q2 = env.layer(); env.blit(Q2, Q);
        reflectOnto(Q2, Q, c, Math.PI / 2, side);
        env.blit(g, Q2);
        dashedLine(g, c[0], 0, c[0], H); dashedLine(g, 0, c[1], W, c[1]);
      } else {
        var a = mode === 'v' ? Math.PI / 2 : (mode === 'angle' ? num(p.angle, 30) * D2R : 0);
        reflectOnto(g, S, c, a, side);
        g.save(); g.translate(c[0], c[1]); g.rotate(a); dashedLine(g, 0, -W, 0, W); g.restore();
      }
    }
  };

  P.fisheye = {
    dur: function (p) { return num(p.pulse, 0) > 0 ? clamp(2 / Math.max(num(p.pulseSpeed, 1), 0.25), 1, 6) : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, S = colorSource(env, { balls: false });
      var am = clamp(num(p.amount, 45), 0, 100) / 100 * (1 + clamp(num(p.pulse, 0), 0, 100) / 100 * Math.sin(TAU * num(p.pulseSpeed, 1) * t));
      put(g, barrel(env, S, p.mode === 'pinch' ? -am * 0.45 : am * 0.65));
    }
  };

  // rect to polar: each column of S becomes a wedge round c (top at the centre); polar to rect: the reverse
  function polar(env, S, c, R, toPolar, n) {
    var L = env.layer(), dth = TAU / n, i;
    for (i = 0; i < n; i++) {
      var th = (i + 0.5) * dth, u = [Math.sin(th), -Math.cos(th)], v = [Math.cos(th), Math.sin(th)], xc = W * (i + 0.5) / n;
      L.save();
      if (toPolar) {
        L.beginPath(); L.moveTo(c[0], c[1]); L.arc(c[0], c[1], R, th - dth / 2 - Math.PI / 2 - 0.012, th + dth / 2 - Math.PI / 2 + 0.012); L.closePath(); L.clip();
        var k2 = TAU * R / W;
        L.transform(k2 * v[0], k2 * v[1], R / H * u[0], R / H * u[1], c[0] - xc * k2 * v[0], c[1] - xc * k2 * v[1]);
      } else {
        var a = W / n / (R * dth), b = H / R;
        L.beginPath(); L.rect(xc - W / n / 2 - 0.2, 0, W / n + 0.4, H); L.clip();
        L.transform(a * v[0], b * u[0], a * v[1], b * u[1], xc - a * (c[0] * v[0] + c[1] * v[1]), -b * (c[0] * u[0] + c[1] * u[1]));
      }
      L.drawImage(S.canvas, 0, 0, W, H);
      L.restore();
    }
    return L;
  }
  P.polarWarp = {
    dur: function (p) { var d = Math.max(num(p.duration, 1), 0.05); return p.animate && p.animate !== 'none' ? Math.max(d + Math.min(Math.max(num(p.start, 0), 0), 2) + 1.4, 2.5) : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, S = colorSource(env, { orb: t }), am = clamp(num(p.amount, 100), 0, 100) / 100;
      var d = Math.max(num(p.duration, 1), 0.05), st = Math.min(Math.max(num(p.start, 0), 0), 2), z = p.easing || 'inout';
      if (p.animate === 'in') { am *= E01((t - st - 0.4) / d, z); }
      else if (p.animate === 'out') { am *= 1 - E01((t - st - 0.4) / d, z); }
      env.blit(g, S, { a: 1 - am });
      if (am <= 0.004) { return; }
      var c = [W / 2, H / 2], Wp = polar(env, S, c, H * 0.48, p.type !== 'pr', 120);
      env.blit(g, Wp, { a: am });
    }
  };
})();
