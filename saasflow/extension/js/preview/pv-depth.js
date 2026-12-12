/* SaaSFlow previews - Looks: reflections, shadows, outlines, borders; Utilities: the effect stack */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2;

  // the target lifted a little so a reflection or shadow has room under it
  function lifted(env, dy, color) { var o = env.target === 'text' ? { text: { maxW: 460, maxH: 120, size: 54 } } : { card: { x: W / 2 - 140, y: H / 2 - 120 + (dy || 0), w: 280, h: 160 } }; if (color) { o.color = color; } return X.targetLayer(env, o); }
  // draws layer L onto g moved by (dx, dy) stage px (blit itself ignores g's transform)
  function blitAt(g, env, L, dx, dy) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L.canvas, dx * env.px, dy * env.px); g.restore(); }
  function scaleOf(T, env) { return T.text ? T.scale : 0.5; }
  // the layer L flipped about one edge of rect R: o = {side, gap, stretch (1 = same), skew (deg), len (0..1 of the size), soft (0..1)}
  function flipped(env, L, R, o) {
    var F = env.layer(), side = o.side || 'bottom', vert = side === 'bottom' || side === 'top', fw = (side === 'bottom' || side === 'right') ? 1 : -1;
    var ax = side === 'bottom' ? R.y + R.h : (side === 'top' ? R.y : (side === 'left' ? R.x : R.x + R.w));
    var st = Math.max(o.stretch, 0.02), sk = Math.tan(clamp(o.skew || 0, -85, 85) * Math.PI / 180), g = o.gap || 0;
    F.save();
    if (vert) {
      F.translate(R.x + R.w / 2, ax + fw * g); F.transform(1, 0, -sk * fw, 1, 0, 0); F.scale(1, -st); F.translate(-(R.x + R.w / 2), -ax);
    } else {
      F.translate(ax + fw * g, R.y + R.h / 2); F.transform(1, -sk * fw, 0, 1, 0, 0); F.scale(-st, 1); F.translate(-ax, -(R.y + R.h / 2));
    }
    F.drawImage(L.canvas, 0, 0, L.canvas.width / env.px, L.canvas.height / env.px);
    F.restore();
    // the fade: opaque at the edge, gone at len
    var size = (vert ? R.h : R.w) * st, len = Math.max(size * clamp(o.len, 0, 1), 0.5), soft = clamp(o.soft === undefined ? 1 : o.soft, 0, 1);
    var a0 = ax + fw * g, a1 = a0 + fw * len, gr = vert ? F.createLinearGradient(0, a0, 0, a1) : F.createLinearGradient(a0, 0, a1, 0);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(clamp(1 - soft, 0, 0.999), 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    F.save(); F.globalCompositeOperation = 'destination-in'; F.fillStyle = gr;
    if (vert) { F.fillRect(-W, Math.min(a0, a1) - (fw < 0 ? 0 : 2), W * 3, Math.abs(a1 - a0) + 2); } else { F.fillRect(Math.min(a0, a1) - (fw < 0 ? 0 : 2), -H, Math.abs(a1 - a0) + 2, H * 3); }
    F.restore();
    return F;
  }
  function fillOver(F, color, a) { if (a <= 0) { return; } F.save(); F.setTransform(1, 0, 0, 1, 0, 0); F.globalCompositeOperation = 'source-atop'; F.globalAlpha = clamp(a, 0, 1); F.fillStyle = color; F.fillRect(0, 0, F.canvas.width, F.canvas.height); F.restore(); }
  function floorLine(g, y) { g.save(); var gr = g.createLinearGradient(0, y, 0, H); gr.addColorStop(0, 'rgba(124,58,237,.10)'); gr.addColorStop(1, 'rgba(124,58,237,0)'); g.fillStyle = gr; g.fillRect(0, y, W, H - y); g.strokeStyle = 'rgba(196,181,253,.18)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.restore(); }

  P.reflection = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, side = p.side || 'bottom', tl = lifted(env, side === 'top' ? 80 : 0), T = tl.T, R = T.rect, s = scaleOf(T, env);
      if (side === 'bottom') { floorLine(g, R.y + R.h + num(p.gap, 0) * s); }
      var F = flipped(env, tl.L, R, { side: side, gap: num(p.gap, 0) * s, stretch: num(p.stretch, 100) / 100, skew: num(p.skew, 0), len: num(p.length, 60) / 100, soft: num(p.softness, 100) / 100 });
      if (p.mode === 'shadow') { fillOver(F, p.color || '#000000', 1); } else if (p.mode === 'tint') { fillOver(F, p.color || '#000000', num(p.tint, 45) / 100); }
      env.blit(g, F, { a: clamp(num(p.opacity, 40), 0, 100) / 100, blur: num(p.blur, 2) * s });
      env.blit(g, tl.L);
    }
  };
  P.waterReflect = {
    dur: function (p) { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, tl = lifted(env, 0), T = tl.T, R = T.rect, s = scaleOf(T, env), wl = R.y + R.h + num(p.gap, 4) * s;
      g.save(); var gr = g.createLinearGradient(0, wl, 0, H); gr.addColorStop(0, V.rgba(p.color || '#1e3a8a', 0.35)); gr.addColorStop(1, V.rgba(p.color || '#1e3a8a', 0.05)); g.fillStyle = gr; g.fillRect(0, wl, W, H - wl); g.restore();
      var F = flipped(env, tl.L, R, { side: 'bottom', gap: num(p.gap, 4) * s, stretch: num(p.stretch, 100) / 100, len: num(p.length, 80) / 100, soft: 1 });
      fillOver(F, p.color || '#1e3a8a', num(p.tint, 30) / 100);
      // waves: each row slides sideways
      var Q = env.layer(), hgt = Math.max(num(p.waveHeight, 5), 0) * s * 1.4, wid = Math.max(num(p.waveWidth, 70), 4) * s, sp = num(p.speed, 1.2), tb = num(p.turbulence, 12) / 100;
      for (var y = wl; y < H; y += 2) {
        var dx = hgt * Math.sin(TAU * (y - wl) / wid - t * sp * 4) * (0.4 + 0.6 * (y - wl) / (H - wl)) + tb * 6 * s * V.noise(y * 0.05, t * sp);
        Q.drawImage(F.canvas, 0, y * env.px, F.canvas.width, 2 * env.px, dx, y, W, 2);
      }
      env.blit(g, Q, { a: clamp(num(p.opacity, 55), 0, 100) / 100, blur: num(p.blur, 1.5) * s });
      env.blit(g, tl.L);
    }
  };
  P.castShadow = {
    light: true,
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, tl = lifted(env, 10, '#2e1065'), T = tl.T, R = T.rect, s = scaleOf(T, env), fl = R.y + R.h + num(p.gap, 0) * s;
      floorLine(g, fl);
      var F = flipped(env, tl.L, R, { side: 'bottom', gap: num(p.gap, 0) * s, stretch: num(p.length, 45) / 100, skew: num(p.angle, 40), len: 1, soft: num(p.fade, 85) / 100 });
      fillOver(F, p.color || '#05020c', 1);
      env.blit(g, F, { a: clamp(num(p.opacity, 55), 0, 100) / 100, blur: num(p.blur, 6) * s });
      // the light source, on the side the shadow leans away from (a positive angle leans it to the left)
      var lx = W / 2 + Math.sin(num(p.angle, 40) * Math.PI / 180) * 220;
      g.save(); var lg = g.createRadialGradient(lx, 24, 0, lx, 24, 60); lg.addColorStop(0, 'rgba(250,204,21,.55)'); lg.addColorStop(1, 'rgba(250,204,21,0)'); g.fillStyle = lg; g.fillRect(lx - 60, 0, 120, 90); g.restore();
      env.blit(g, tl.L);
    }
  };
  P.longShadow = {
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, tl = X.targetLayer(env), s = scaleOf(tl.T, env);
      // long shadows live on flat colour: a bright tile behind the layer
      var R0 = tl.T.rect, pad = 34, tx = R0.x - pad, ty = R0.y - pad, tw = R0.w + pad * 2, th = R0.h + pad * 2;
      g.save(); V.rr(g, tx, ty, tw, th, 22); g.fillStyle = V.vgrad(g, tx, ty, tx + tw, ty + th, '#8b5cf6', '#c084fc'); g.fill(); g.restore();
      g.save(); V.rr(g, tx, ty, tw, th, 22); g.clip();
      var S = X.tinted(env, tl.L, p.color || '#1b0b3a'), a = num(p.angle, 135) * Math.PI / 180;
      var len = Math.max(num(p.length, 400), 0) * s * env.t / env.dur * 1.6;
      len = Math.min(len, Math.max(num(p.length, 400), 0) * s);
      var dx = Math.sin(a), dy = -Math.cos(a), n = Math.max(1, Math.ceil(len / 1.5));
      var Q = env.layer();
      for (var i = 1; i <= n; i++) { Q.drawImage(S.canvas, 0, 0, S.canvas.width / env.px, S.canvas.height / env.px); Q.translate(dx * len / n, dy * len / n); }
      env.blit(g, Q, { a: clamp(num(p.opacity, 70), 0, 100) / 100, blur: num(p.blur, 0) * s });
      g.restore();
      env.blit(g, tl.L);
    }
  };
  P.contactShadow = {
    light: true,
    dur: function () { return 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, lift = 60 * Math.max(0, Math.sin(TAU * t / env.dur));
      var tl = lifted(env, 0, '#2e1065'), T = tl.T, R = T.rect, s = scaleOf(T, env), fy = R.y + R.h + 22;
      floorLine(g, fy);
      var k = 1 / (1 + lift / Math.max(R.w, 1) * clamp(num(p.falloff, 50), 0, 100) / 25 * 3);
      var w = R.w * num(p.width, 90) / 100 * (0.45 + 0.55 * k), h = Math.max(num(p.height, 26), 0.5) * s * 1.6 * (0.6 + 0.4 * k);
      var E = env.layer();
      E.beginPath(); E.ellipse(R.x + R.w / 2, fy, Math.max(w / 2, 1), Math.max(h / 2, 0.5), 0, 0, TAU); E.fillStyle = p.color || '#05020c'; E.fill();
      env.blit(g, E, { a: clamp(num(p.opacity, 45), 0, 100) / 100 * k * 1.4, blur: Math.max(num(p.blur, 22), 0) * s * 0.7 });
      blitAt(g, env, tl.L, 0, -lift);
    }
  };
  P.outline = {
    dur: function (p) { return num(p.pulse, 0) > 0 ? Math.max(1 / Math.max(num(p.pulseSpeed, 1), 0.2), 1) * 2 : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, tl = X.targetLayer(env), s = scaleOf(tl.T, env) * 1.4;
      var pu = 1 + num(p.pulse, 0) / 100 * Math.sin(TAU * num(p.pulseSpeed, 1) * t), w = Math.max(num(p.width, 6), 0) * s * pu;
      var S = X.tinted(env, tl.L, p.color || '#c084fc'), O = env.layer();
      for (var i = 0; i < 24; i++) { var a = TAU * i / 24; O.drawImage(S.canvas, Math.cos(a) * w, Math.sin(a) * w, S.canvas.width / env.px, S.canvas.height / env.px); }
      if (w > 0) { O.drawImage(S.canvas, 0, 0, S.canvas.width / env.px, S.canvas.height / env.px); }
      var op = clamp(num(p.opacity, 100), 0, 100) / 100;
      if (num(p.glow, 0) > 0) { var gr = num(p.glowSize, 0) > 0 ? num(p.glowSize, 0) * s : Math.max(w * 4, 16 * s); X.glowOnto(g, env, O, gr, num(p.glow, 0) / 100 * 2 * pu * op, {}); }
      env.blit(g, O, { a: op, blur: num(p.softness, 0.5) * s });
      env.blit(g, tl.L);
    }
  };
  function rrPoints(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    var pts = [], k, n = 10;
    function arc(cx, cy, a0) { for (k = 0; k <= n; k++) { var a = a0 + Math.PI / 2 * k / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } }
    arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
    pts.push(pts[0].slice());
    return pts;
  }
  P.dashedBorder = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, t = env.t, tl = X.targetLayer(env), T = tl.T, R = T.rect, s = scaleOf(T, env) * 1.2, pd = num(p.padding, 18) * s;
      env.blit(g, tl.L);
      var pts = rrPoints(R.x - pd, R.y - pd, R.w + 2 * pd, R.h + 2 * pd, num(p.roundness, 18) * s);
      var acc = [0], i;
      for (i = 1; i < pts.length; i++) { acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
      var total = acc[acc.length - 1], u = p.drawOn === false ? 1 : V.E(clamp((t - 0.3) / Math.max(num(p.drawTime, 0.9), 0.01), 0, 1), p.easing || 'inout');
      var want = total * u;
      g.save();
      g.strokeStyle = p.color || '#c084fc'; g.lineWidth = Math.max(num(p.width, 3), 0.5) * s; g.lineCap = 'round'; g.lineJoin = 'round';
      g.setLineDash([Math.max(num(p.dash, 14), 0.1) * s, Math.max(num(p.gap, 10), 0) * s]);
      g.lineDashOffset = num(p.speed, 40) * s * t;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < pts.length && acc[i] <= want; i++) { g.lineTo(pts[i][0], pts[i][1]); }
      if (i < pts.length && want > acc[i - 1]) { var f = (want - acc[i - 1]) / (acc[i] - acc[i - 1]); g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); }
      g.stroke();
      g.restore();
    }
  };

  // ---------------------------------------------------------------- effect stack: shadow + glow, then glow first
  P.effectOrder = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var t = env.t, k = V.smooth(clamp((t - 1.4) / 0.8, 0, 1));
      var b = K.TB(g, env, 'letters', { size: 46, maxW: 360 }), L = env.layer();
      K.drawLines(L, b, '#ffffff');
      // the shadow
      var Sh = X.tinted(env, L, '#000000'), SL = env.layer();
      SL.drawImage(Sh.canvas, 10, 12, Sh.canvas.width / env.px, Sh.canvas.height / env.px);
      // glow over (text + shadow) before, over the text alone after
      var mixA = env.layer(); env.blit(mixA, SL, { blur: 3 }); env.blit(mixA, L);
      var gA = X.tinted(env, mixA, '#a855f7'), gB = X.tinted(env, L, '#a855f7');
      X.glowOnto(g, env, gA, 16, 2.2 * (1 - k), {});
      env.blit(g, SL, { a: 0.85, blur: 3 });
      X.glowOnto(g, env, gB, 16, 2.2 * k, {});
      env.blit(g, L);
      // the stack, top to bottom
      var ar = env.lang === 'ar', NM = { glow: ar ? 'التوهج' : 'Glow', shadow: ar ? 'الظل' : 'Shadow' };
      var items = k < 0.5 ? ['shadow', 'glow'] : ['glow', 'shadow'];
      g.save();
      g.font = '600 11px ' + (ar ? V.FONT_AR : V.FONT_EN); g.textBaseline = 'middle'; g.direction = ar ? 'rtl' : 'ltr'; g.textAlign = ar ? 'right' : 'left';
      items.forEach(function (it, i) {
        var y = H - 64 + i * 26, x0 = ar ? W - 118 : 14;
        V.rr(g, x0, y, 104, 22, 7); g.fillStyle = it === 'glow' ? 'rgba(168,85,247,.35)' : 'rgba(255,255,255,.10)'; g.fill();
        g.fillStyle = '#ede9fe'; g.fillText((i + 1) + '. ' + NM[it], ar ? x0 + 94 : x0 + 10, y + 11.5);
      });
      g.restore();
    }
  };
  P.copyRig = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var t = env.t, cards = [0, 1, 2].map(function (i) { return { x: 60 + i * 190, y: H / 2 - 60, w: 140, h: 100 }; });
      cards.forEach(function (R, i) {
        var on = i === 0 || t > 0.8 + i * 0.7, bob = on ? 6 * Math.sin(TAU * (t - i * 0.3) / 2) : 0;
        if (on) { g.save(); g.shadowColor = 'rgba(192,132,252,.9)'; g.shadowBlur = 22 * env.px; V.rr(g, R.x, R.y - bob, R.w, R.h, 12); g.fillStyle = 'rgba(124,58,237,.35)'; g.fill(); g.restore(); }
        V.card(g, R.x, R.y - bob, R.w, R.h, { kind: i === 1 ? 'chart' : 'kpi', px: env.px, seed: i, shadow: false });
        if (i > 0) {
          var u = clamp((t - 0.2 - i * 0.7) / 0.6, 0, 1);
          if (u > 0 && u < 1) {
            var x0 = cards[0].x + cards[0].w / 2, x1 = R.x + R.w / 2, x = x0 + (x1 - x0) * V.E(u, 'inout'), y = R.y - 26 - 30 * Math.sin(Math.PI * u);
            g.save(); g.fillStyle = '#f0abfc'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.restore();
          }
        }
      });
    }
  };
  P.cleanup = {
    dur: function () { return 3.5; },
    draw: function (g, env) {
      var t = env.t, k = V.smooth(clamp((t - 1.2) / 0.6, 0, 1)), R = { x: W / 2 - 140, y: H / 2 - 80, w: 280, h: 160 };
      if (k < 1) { g.save(); g.globalAlpha = 1 - k; g.shadowColor = 'rgba(192,132,252,.95)'; g.shadowBlur = 30 * env.px; V.rr(g, R.x, R.y, R.w, R.h, 14); g.fillStyle = 'rgba(124,58,237,.5)'; g.fill(); g.restore(); }
      V.card(g, R.x, R.y + 8 * (1 - k) * Math.sin(TAU * t), R.w, R.h, { kind: 'hero', title: env.text, px: env.px });
      for (var i = 0; i < 10 && k > 0 && k < 1; i++) {
        var a = TAU * i / 10, d = 160 * k;
        g.save(); g.globalAlpha = 1 - k; g.fillStyle = '#f0abfc'; g.beginPath(); g.arc(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d * 0.6, 3, 0, TAU); g.fill(); g.restore();
      }
    }
  };
})();
