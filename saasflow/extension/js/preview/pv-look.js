/* SaaSFlow previews - Looks: glow & light */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2;

  function mixHex(a, b, t) { return V.css(V.mixRGB(V.hex2rgb(a), V.hex2rgb(b), clamp(t, 0, 1))); }

  // ---------------------------------------------------------------- Glow: stacked passes, each wider and fainter
  P.glow = {
    dur: function (p) { return (num(p.pulse, 0) > 0 || num(p.flicker, 0) > 0) ? 4 : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, tl = X.targetLayer(env), k = tl.T.text ? tl.T.scale : env.k * 1.25;
      var pu = 1 + num(p.pulse, 0) / 100 * Math.sin(TAU * num(p.pulseSpeed, 1) * t);
      var fl = 1 - num(p.flicker, 0) / 100 * Math.max(0, V.noise(t * 9.3, 1.7) * 1.6 + (V.rnd(Math.floor(t * 24)) < 0.06 ? 0.8 : 0));
      var kk = Math.max(pu * Math.max(fl, 0), 0);
      var n = Math.round(clamp(num(p.passes, 3), 1, 4)), R0 = Math.max(num(p.radius, 40), 0), sp = Math.max(num(p.spread, 2.2), 1);
      var fo = clamp(num(p.falloff, 45), 0, 100) / 100, I = Math.max(num(p.intensity, 120), 0) / 100;
      // Auto: a tinted glow comes from the layer's shape (full strength), one in the layer's own colours from its bright parts
      var byShape = p.basedOn === 'alpha' || (p.basedOn !== 'color' && p.colors !== 'original');
      var thr = clamp(num(p.threshold, 55), 0, 100) / 100, base = byShape ? 1 : 1.15 - thr * 0.75;
      var mid = clamp(num(p.midpoint, 50), 0, 100) / 100;
      var G = env.layer();
      for (var i = 0; i < n; i++) {
        var src = tl.L;
        if (p.colors === 'tint') { src = X.tinted(env, tl.L, p.colorA || '#a855f7'); }
        else if (p.colors === 'ab') { src = X.tinted(env, tl.L, mixHex(p.colorA || '#a855f7', p.colorB || '#22d3ee', n > 1 ? Math.pow(i / (n - 1), 0.4 + mid * 1.6) : mid)); }
        X.glowOnto(G, env, src, R0 * Math.pow(sp, i) * k * 0.45, I * Math.pow(1 - fo, i) * kk * base, { dims: p.dims });
      }
      if (p.composite === 'top') { env.blit(g, tl.L); env.blit(g, G, { op: 'lighter' }); }
      else if (p.composite === 'only') { env.blit(g, G, { op: 'lighter' }); }
      else { env.blit(g, G, { op: 'lighter' }); env.blit(g, tl.L); }
    }
  };

  // ---------------------------------------------------------------- Bloom: highlights of the whole frame bleed light
  P.bloom = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, S = X.sceneLayer(env, { kind: 'neon', t: env.t });
      env.blit(g, S);
      var thr = clamp(num(p.threshold, 72), 0, 100) / 100, k = env.k;
      // the bright pass: crush everything under the threshold
      var B = env.layer();
      B.save(); B.setTransform(1, 0, 0, 1, 0, 0);
      B.filter = 'brightness(' + (0.7 + (1 - thr) * 1.1).toFixed(2) + ') contrast(' + (1.3 + thr * 3).toFixed(2) + ') saturate(1.4)';
      B.drawImage(S.canvas, 0, 0);
      B.restore();
      var src = p.tintOn ? X.tinted(env, B, p.tint || '#ffd7a8') : B;
      var mix = clamp(num(p.mix, 100), 0, 100) / 100, I = Math.max(num(p.intensity, 70), 0) / 100, R = Math.max(num(p.radius, 140), 0);
      var G = env.layer();
      X.glowOnto(G, env, src, R * 0.35 * k * 0.6, Math.max(num(p.core, 60), 0) / 100 * 2.2, {});
      X.glowOnto(G, env, src, R * k * 0.45, I * 3, {});
      if (num(p.streak, 0) > 0) { X.glowOnto(G, env, src, R * 2.6 * k * 0.5, num(p.streak, 0) / 100 * 2.4, { dims: 'h' }); }
      env.blit(g, G, { op: 'lighter', a: mix });
    }
  };

  // ---------------------------------------------------------------- Light Rays: beams streaming out of the layer
  P.lightRays = {
    dur: function (p) { return (num(p.sweep, 0) > 0 || num(p.flicker, 0) > 0) ? Math.max(2, 1 / Math.max(num(p.sweepSpeed, 0.3), 0.1)) : 3; },
    draw: function (g, env) {
      var p = env.p, t = env.t, tl = X.targetLayer(env), R = tl.T.rect;
      var u = num(p.originX, 50) / 100 + num(p.sweep, 0) / 100 * Math.sin(TAU * num(p.sweepSpeed, 0.3) * t);
      var ox = R.x + R.w * u, oy = R.y + R.h * num(p.originY, 30) / 100;
      var I = Math.max(num(p.intensity, 180), 0) / 100 * (1 - num(p.flicker, 0) / 100 * Math.max(0, V.noise(t * 7.1, 3)));
      var src = p.fromSource === false ? X.tinted(env, tl.L, p.color || '#fde68a') : tl.L;
      var soft = clamp(num(p.softness, 55), 0, 100) / 100;
      // as CC Light Rays: only what lies within Source Size (a share of the layer's short side) of the centre
      // streams out, away from it; the letters' strokes break the light into beams
      var rr = Math.max(Math.min(R.w, R.h) * Math.max(num(p.radius, 20), 0) / 100, 0.5);
      var M = env.layer();
      M.drawImage(src.canvas, 0, 0, src.canvas.width / env.px, src.canvas.height / env.px);
      M.globalCompositeOperation = 'destination-in';
      var mg = M.createRadialGradient(ox, oy, rr * (1 - soft * 0.6), ox, oy, rr);
      mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      M.fillStyle = mg; M.fillRect(0, 0, W, H);
      var steps = 24, reach = 1.5 + I * 4, Rz = env.layer();
      for (var i = 1; i <= steps; i++) {
        var s = 1 + reach * Math.pow(i / steps, 1.6);
        Rz.save();
        Rz.globalAlpha = clamp(I * 0.22 * (1 - i / (steps + 1)), 0, 1);
        Rz.globalCompositeOperation = 'lighter';
        Rz.translate(ox, oy); Rz.scale(s, s); Rz.translate(-ox, -oy);
        Rz.drawImage(M.canvas, 0, 0, M.canvas.width / env.px, M.canvas.height / env.px);
        Rz.restore();
      }
      env.blit(g, Rz, { blur: 1 + soft * 3 });
      env.blit(g, tl.L);
    }
  };

  // ---------------------------------------------------------------- Lens Flare
  function flareCenter(p, t, dur) {
    var c = (p.center && p.center.length === 2) ? [p.center[0] * W, p.center[1] * H] : [W * 0.3, H * 0.25], sp = num(p.speed, 0.5);
    if (p.path === 'drift') { c = [c[0] + Math.sin(t * sp * 1.7) * W * 0.06, c[1] + Math.cos(t * sp * 1.1) * H * 0.04]; }
    else if (p.path === 'sweep') { var u = clamp(t / dur, 0, 1); c = [-0.1 * W + u * 1.2 * W, c[1] - Math.sin(u * Math.PI) * H * 0.08]; }
    else if (p.path === 'follow') { c = [W / 2 + Math.sin(t * 1.3) * W * 0.22, H * 0.42 + Math.cos(t * 0.9) * H * 0.12]; }
    return c;
  }
  P.lensFlare = {
    dur: function (p) { return p.path === 'sweep' ? 5 : 4; },
    handles: function (p, env) { if (p.path === 'follow') { return []; } var c = flareCenter(p, 0, 4); return [{ id: 'center', x: c[0], y: c[1], label: '' }]; },
    setupTime: function () { return 0; },
    draw: function (g, env) {
      var p = env.p, t = env.t, c = flareCenter(p, t, env.dur);
      X.scene(g, env, {});
      if (p.path === 'follow') { g.save(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([3, 3]); g.strokeRect(c[0] - 26, c[1] - 18, 52, 36); g.restore(); }
      var fade = clamp(t / Math.max(num(p.fadeIn, 0.4), 0.001), 0, 1), mix = clamp(num(p.mix, 100), 0, 100) / 100;
      var B = Math.max(num(p.brightness, 110), 0) / 100 * (1 - num(p.flicker, 10) / 100 * Math.max(0, V.noise(t * 11, 5))) * fade * mix;
      if (B <= 0.003) { return; }
      var L = env.layer(), lens = p.lens || 'zoom';
      // core
      var r0 = 34 * B + 10, rg = L.createRadialGradient(c[0], c[1], 0, c[0], c[1], r0 * 3);
      rg.addColorStop(0, 'rgba(255,255,255,' + clamp(B, 0, 1) + ')'); rg.addColorStop(0.12, 'rgba(255,240,220,' + clamp(B * 0.8, 0, 1) + ')');
      rg.addColorStop(0.4, 'rgba(255,170,90,' + clamp(B * 0.22, 0, 1) + ')'); rg.addColorStop(1, 'rgba(255,120,60,0)');
      L.fillStyle = rg; L.fillRect(0, 0, W, H);
      // star rays
      L.save(); L.translate(c[0], c[1]); L.globalCompositeOperation = 'lighter';
      var rays = lens === 'p105' ? 6 : (lens === 'p35' ? 4 : 8);
      for (var i = 0; i < rays; i++) {
        L.rotate(TAU / rays);
        var len = (lens === 'p35' ? 220 : 150) * B * (0.6 + 0.4 * V.rnd(i * 3.1));
        var lg = L.createLinearGradient(0, 0, len, 0); lg.addColorStop(0, 'rgba(255,245,230,' + clamp(B * 0.55, 0, 1) + ')'); lg.addColorStop(1, 'rgba(255,245,230,0)');
        L.fillStyle = lg; L.fillRect(0, -0.8, len, 1.6);
      }
      L.restore();
      // ghosts along the line through the frame centre
      var vx = W / 2 - c[0], vy = H / 2 - c[1];
      var ghosts = lens === 'p105' ? [[0.5, 9, '#a5f3fc'], [1.2, 18, '#c4b5fd'], [1.7, 6, '#fde68a'], [2.1, 26, '#86efac']]
        : (lens === 'p35' ? [[0.7, 14, '#fda4af'], [1.4, 30, '#93c5fd'], [1.9, 9, '#fde68a']]
          : [[0.35, 7, '#fde68a'], [0.8, 16, '#a5f3fc'], [1.25, 10, '#f0abfc'], [1.6, 34, '#93c5fd'], [2.05, 12, '#86efac']]);
      L.globalCompositeOperation = 'lighter';
      ghosts.forEach(function (gh) {
        var x = c[0] + vx * gh[0], y = c[1] + vy * gh[0], r = gh[1] * (0.7 + B * 0.3);
        var gr = L.createRadialGradient(x, y, r * 0.1, x, y, r);
        gr.addColorStop(0, V.rgba(gh[2], 0.05 * B)); gr.addColorStop(0.75, V.rgba(gh[2], 0.22 * B)); gr.addColorStop(1, V.rgba(gh[2], 0));
        L.fillStyle = gr; L.beginPath(); L.arc(x, y, r, 0, TAU); L.fill();
      });
      env.blit(g, L, { op: 'lighter' });
    }
  };
})();
