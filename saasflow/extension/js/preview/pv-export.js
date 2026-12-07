/* SaaSFlow previews - Export: a template going to an editing app (with protected intro and outro), master
 * controls on copies of a template, a render, frames saved from the timeline, social versions and saved looks. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, X = SF.pvkit, P = SF.previews, C = V.C;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2;
  function pad5(n) { var s = String(n); while (s.length < 5) { s = '0' + s; } return s; }
  function sm(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  function seg(t, a, b) { return sm((t - a) / (b - a)); }
  function txt(g, s, x, y, size, color, align, weight) {
    g.font = V.font(size, weight || 600, s);
    g.fillStyle = color || C.text; g.textAlign = align || 'left'; g.textBaseline = 'middle';
    g.direction = V.isRTL(s) ? 'rtl' : 'ltr';
    g.fillText(s, x, y);
    g.direction = 'ltr';
  }
  function fit(g, s, max, size, weight) {
    var z = size;
    g.font = V.font(z, weight || 600, s);
    while (z > 7 && g.measureText(s).width > max) { z -= 0.5; g.font = V.font(z, weight || 600, s); }
    return z;
  }
  // a small app window with a title bar
  function win(g, x, y, w, h, title) {
    g.save();
    g.shadowColor = 'rgba(4,1,14,.55)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
    V.rr(g, x, y, w, h, 10); g.fillStyle = '#140d27'; g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = 1; g.strokeStyle = 'rgba(167,139,250,.28)'; g.stroke();
    V.rr(g, x, y, w, 20, 10); g.fillStyle = 'rgba(139,92,246,.14)'; g.fill();
    ['#fb7185', '#fbbf24', '#34d399'].forEach(function (c, i) { g.beginPath(); g.arc(x + 11 + i * 9, y + 10, 2.6, 0, TAU); g.fillStyle = c; g.fill(); });
    txt(g, title, x + w / 2, y + 10.5, 9.5, 'rgba(237,233,254,.75)', 'center', 600);
    g.restore();
  }
  // a document icon with its extension
  function fileIcon(g, x, y, w, h, ext, col, a) {
    g.save();
    g.globalAlpha *= a === undefined ? 1 : a;
    var f = w * 0.3;
    g.beginPath(); g.moveTo(x, y + 4); g.quadraticCurveTo(x, y, x + 4, y); g.lineTo(x + w - f, y); g.lineTo(x + w, y + f); g.lineTo(x + w, y + h - 4);
    g.quadraticCurveTo(x + w, y + h, x + w - 4, y + h); g.lineTo(x + 4, y + h); g.quadraticCurveTo(x, y + h, x, y + h - 4); g.closePath();
    g.fillStyle = V.vgrad(g, x, y, x + w, y + h, '#2a1f4d', '#1a1233'); g.fill();
    g.lineWidth = 1.2; g.strokeStyle = col || '#c4b5fd'; g.stroke();
    g.beginPath(); g.moveTo(x + w - f, y); g.lineTo(x + w - f, y + f); g.lineTo(x + w, y + f); g.strokeStyle = col || '#c4b5fd'; g.stroke();
    V.rr(g, x + w * 0.12, y + h * 0.62, w * 0.76, h * 0.22, 4); g.fillStyle = col || '#8b5cf6'; g.fill();
    txt(g, ext, x + w / 2, y + h * 0.73, Math.min(11, w * 0.2), '#140d27', 'center', 800);
    g.restore();
  }
  // a caption pill; Arabic text is drawn right to left
  function tg(g, s, x, y) {
    if (!V.isRTL(s)) { X.tag(g, s, x, y); return; }
    g.save();
    g.font = V.font(10, 600, s); g.direction = 'rtl';
    var w = g.measureText(s).width + 14;
    V.rr(g, x, y, w, 18, 9); g.fillStyle = 'rgba(10,6,24,.62)'; g.fill();
    g.fillStyle = 'rgba(237,233,254,.9)'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText(s, x + w - 7, y + 9.5);
    g.restore();
  }
  function lock(g, x, y, s, col) {
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.3;
    g.beginPath(); g.arc(x, y - s * 0.25, s * 0.32, Math.PI, 0); g.stroke();
    V.rr(g, x - s * 0.45, y - s * 0.25, s * 0.9, s * 0.7, 2); g.fill();
    g.restore();
  }
  function hatch(g, x, y, w, h, col) {
    g.save(); V.rr(g, x, y, w, h, 3); g.clip();
    g.strokeStyle = col; g.lineWidth = 1;
    for (var k = -h; k < w + h; k += 5) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + h, y); g.stroke(); }
    g.restore();
  }
  // the sample comp as a picture (drawn once per frame on an offscreen layer)
  function sceneShot(env) { return X.sceneLayer(env); }
  function drawShot(g, env, L, x, y, w, h, r) {
    g.save();
    V.rr(g, x, y, w, h, r === undefined ? 6 : r); g.clip();
    g.drawImage(L.canvas, x, y, w, h);
    g.restore();
  }
  var NAMES = { en: ['Sara Ali', 'Omar Hassan', 'Lina Saad', 'Yousef Amin', 'Maya Noor'], ar: ['سارة علي', 'عمر حسن', 'لينا سعد', 'يوسف أمين', 'مايا نور'] };
  var ROLES = { en: ['Designer', 'Producer', 'Founder', 'Engineer', 'Host'], ar: ['مصممة', 'منتج', 'مؤسسة', 'مهندس', 'مقدمة'] };
  var ACC = ['#8b5cf6', '#f0abfc', '#7dd3fc', '#34d399', '#fbbf24'];
  function lowerThird(g, x, y, w, h, name, role, acc, u) {
    var rtl = V.isRTL(name), sw = w * sm(u);
    if (sw < 2) { return; }
    g.save();
    V.rr(g, rtl ? x + w - sw : x, y, sw, h, h * 0.22); g.clip();
    V.rr(g, x, y, w, h, h * 0.22); g.fillStyle = 'rgba(20,12,40,.9)'; g.fill();
    g.fillStyle = acc; g.fillRect(rtl ? x + w - 4 : x, y, 4, h);
    var tx = rtl ? x + w - 12 : x + 12, al = rtl ? 'right' : 'left';
    var z = fit(g, name, w - 24, h * 0.34, 700);
    txt(g, name, tx, y + h * 0.36, z, '#fff', al, 700);
    txt(g, role, tx, y + h * 0.72, h * 0.22, acc, al, 600);
    g.restore();
  }

  // ---------------------------------------------------------------- Export to Premiere
  P.mogrtExport = {
    dur: function () { return 6; },
    hint: ['The clip stretches on the right: protected ends keep their timing.', 'الكليب يتمدد على اليمين: الأطراف المحمية تحتفظ بتوقيتها.'],
    draw: function (g, env) {
      var t = env.t, p = env.p, ar = env.lang === 'ar', L = sceneShot(env);
      env.backdrop(g, false);
      // the comp in After Effects
      win(g, 18, 52, 214, 170, 'After Effects');
      drawShot(g, env, L, 26, 78, 198, 112);
      var rows = [];
      if (p.texts !== false) { rows.push(['T', ar ? 'النص' : 'Text']); }
      if (p.rigs !== false) { rows.push(['~', ar ? 'التوهج · الشدة' : 'Glow · Intensity']); }
      if (p.colors) { rows.push(['#', ar ? 'البطاقة · التعبئة' : 'Card · Fill']); }
      rows.forEach(function (r, i) {
        var a = seg(t, 0.2 + i * 0.25, 0.6 + i * 0.25), yy = 200 + i * 0;
        g.save(); g.globalAlpha = a;
        V.rr(g, 28 + i * 66, yy, 62, 16, 8); g.fillStyle = 'rgba(139,92,246,.25)'; g.fill();
        txt(g, r[0] + ' ' + r[1], 59 + i * 66, yy + 8.5, 7.5, '#ede9fe', 'center', 600);
        g.restore();
      });
      // the template travels
      var u = seg(t, 1.1, 2.4), fx = 236 + u * 150, fy = 120 - Math.sin(u * Math.PI) * 40;
      g.save(); g.setLineDash([3, 5]); g.strokeStyle = 'rgba(196,181,253,.35)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(238, 140); g.quadraticCurveTo(312, 60, 392, 140); g.stroke(); g.restore();
      fileIcon(g, fx - 2, fy - 4, 40, 50, '.mogrt', '#c4b5fd', t < 2.6 ? 1 : 1 - seg(t, 2.6, 3));
      // the editing app: viewer, controls, timeline
      win(g, 392, 44, 232, 292, 'Premiere Pro');
      var newTxt = ar ? 'عرض جديد' : 'New Launch', typed = t > 3.4 ? Math.floor(clamp((t - 3.4) / 1.2, 0, 1) * newTxt.length) : 0;
      var shown = typed ? newTxt.slice(0, typed) : env.text;
      drawShot(g, env, L, 400, 70, 216, 112);
      if (p.texts !== false) {
        g.save(); V.rr(g, 408, 156, 200, 18, 6); g.fillStyle = 'rgba(12,7,32,.78)'; g.fill();
        txt(g, shown, 508, 165.5, fit(g, shown, 190, 10, 700), '#fff', 'center', 700); g.restore();
      }
      var y0 = 192;
      rows.forEach(function (r, i) {
        var a = seg(t, 2.6 + i * 0.2, 3.0 + i * 0.2), yy = y0 + i * 24;
        g.save(); g.globalAlpha = a;
        txt(g, r[1], ar ? 612 : 404, yy + 8, 8.5, 'rgba(237,233,254,.7)', ar ? 'right' : 'left', 600);
        var bx = ar ? 404 : 500, bw = 112;
        if (r[0] === 'T') {
          V.rr(g, bx, yy, bw, 16, 5); g.fillStyle = '#0c0720'; g.fill(); g.strokeStyle = 'rgba(167,139,250,.5)'; g.stroke();
          txt(g, shown, bx + bw / 2, yy + 8.5, fit(g, shown, bw - 8, 8.5, 600), '#fff', 'center', 600);
        } else if (r[0] === '~') {
          var v = 0.35 + 0.4 * sm((t - 3) / 2);
          V.rr(g, bx, yy + 6, bw, 4, 2); g.fillStyle = 'rgba(167,139,250,.22)'; g.fill();
          V.rr(g, bx, yy + 6, bw * v, 4, 2); g.fillStyle = '#a78bfa'; g.fill();
          g.beginPath(); g.arc(bx + bw * v, yy + 8, 5, 0, TAU); g.fillStyle = '#fff'; g.fill();
        } else {
          V.rr(g, bx, yy + 1, 26, 14, 4); g.fillStyle = t > 4.6 ? '#f0abfc' : '#8b5cf6'; g.fill();
        }
        g.restore();
      });
      // the clip on the timeline stretches; protected ends keep their length
      var pr = clamp(num(p.protect, 0), 0, 10), ty = 300, tx0 = 404, full = 208;
      var str = 0.62 + 0.38 * (0.5 - 0.5 * Math.cos(clamp((t - 2.8) / 3.2, 0, 1) * Math.PI));
      var cw = full * str, endW = pr > 0 ? Math.min(cw * 0.3, 18 + pr * 6) : 0;
      V.rr(g, tx0, ty - 22, full, 1, 0); g.fillStyle = 'rgba(167,139,250,.2)'; g.fill();
      g.save(); V.rr(g, tx0, ty, cw, 24, 5); g.fillStyle = V.vgrad(g, tx0, 0, tx0 + cw, 0, '#6d28d9', '#a855f7'); g.fill(); g.restore();
      if (endW) {
        hatch(g, tx0, ty, endW, 24, 'rgba(255,255,255,.45)');
        hatch(g, tx0 + cw - endW, ty, endW, 24, 'rgba(255,255,255,.45)');
        lock(g, tx0 + endW / 2, ty + 12, 9, '#fff');
        lock(g, tx0 + cw - endW / 2, ty + 12, 9, '#fff');
      }
      txt(g, (p.name || '').trim() || 'Promo', tx0 + cw / 2, ty + 12.5, 8.5, '#fff', 'center', 700);
      tg(g, pr > 0 ? (ar ? 'محمي ' : 'Protected ') + pr.toFixed(1) + 's' : (ar ? 'يتمدد كله' : 'Stretches whole'), tx0, ty - 18);
      var where = p.where === 'docs' ? 'Documents/SaaSFlow/MOGRT' : (p.where === 'ask' ? (ar ? 'مكان تختاره' : 'A place you pick') : 'Motion Graphics Templates');
      tg(g, where, 18, 236 + (p.colors ? 4 : 0));
    }
  };

  // ---------------------------------------------------------------- Master Controls
  P.masterControls = {
    dur: function () { return 5; },
    draw: function (g, env) {
      var t = env.t, p = env.p, ar = env.lang === 'ar', lang = ar ? 'ar' : 'en';
      var n = clamp(Math.round(num(p.copies, 1)), 1, 20), shown = Math.min(n, 5), gap = clamp(num(p.gap, 140), 0, 600);
      env.backdrop(g, false);
      // the template comp, left
      win(g, 18, 58, 190, 150, ar ? 'تركيبة القالب' : 'Template comp');
      lowerThird(g, 32, 106, 162, 44, ar ? 'الاسم' : 'Name', ar ? 'الوظيفة' : 'Role', ACC[0], 1);
      var props = [];
      if (p.texts !== false) { props.push(ar ? 'النص' : 'Text'); }
      if (p.rigs !== false) { props.push(ar ? 'اللون' : 'Accent'); }
      if (p.colors) { props.push(ar ? 'التعبئة' : 'Fill'); }
      props.forEach(function (s, i) {
        g.save(); V.rr(g, 32 + i * 54, 168, 50, 16, 8); g.fillStyle = 'rgba(139,92,246,.3)'; g.fill();
        txt(g, s, 57 + i * 54, 176.5, 8, '#ede9fe', 'center', 700); g.restore();
      });
      // the copies, right: each its own text and color
      var sp = shown > 1 ? Math.min(52, 150 / (shown - 1)) : 0;
      if (gap === 0) { sp = 6; }
      var lh = (shown > 1 && gap > 0) ? Math.min(44, sp - 5) : 44, top = 140 - (lh + (shown - 1) * sp) / 2;
      for (var i = 0; i < shown; i++) {
        var u = seg(t, 0.3 + i * 0.35, 0.9 + i * 0.35), yy = top + i * sp;
        var nm = NAMES[lang][i], role = ROLES[lang][i], typed = Math.floor(clamp((t - 0.9 - i * 0.35) / 0.8, 0, 1) * nm.length);
        lowerThird(g, 250, yy, 230, lh, nm.slice(0, Math.max(1, typed)), role, ACC[i % ACC.length], u);
      }
      if (n > shown) { tg(g, '+' + (n - shown), 486, top + (shown - 1) * sp + 14); }
      // the Essential Properties of the first copy
      var a = seg(t, 2.6, 3.1);
      if (a > 0 && p.texts !== false) {
        g.save(); g.globalAlpha = a;
        win(g, 250, 250, 230, 92, ar ? 'الخصائص الأساسية' : 'Essential Properties');
        txt(g, ar ? 'النص' : 'Text', ar ? 470 : 260, 286, 9, 'rgba(237,233,254,.7)', ar ? 'right' : 'left', 600);
        V.rr(g, ar ? 262 : 340, 278, 128, 16, 5); g.fillStyle = '#0c0720'; g.fill(); g.strokeStyle = 'rgba(167,139,250,.5)'; g.stroke();
        txt(g, NAMES[lang][0], ar ? 326 : 404, 286.5, 8.5, '#fff', 'center', 600);
        if (p.rigs !== false) {
          txt(g, ar ? 'اللون' : 'Accent', ar ? 470 : 260, 314, 9, 'rgba(237,233,254,.7)', ar ? 'right' : 'left', 600);
          V.rr(g, ar ? 262 : 340, 307, 26, 14, 4); g.fillStyle = ACC[0]; g.fill();
        }
        g.restore();
      }
      tg(g, (ar ? 'النسخ: ' : 'Copies: ') + n, 18, 220);
    }
  };

  // ---------------------------------------------------------------- Quick Render
  var EXT = { mp4: '.mp4', alpha: '.mov', png: '.png', lossless: '.mov', audio: '.wav' };
  P.quickRender = {
    dur: function () { return 4.5; },
    draw: function (g, env) {
      var t = env.t, p = env.p, ar = env.lang === 'ar', L = sceneShot(env), fmt = p.format || 'mp4', go = p.go || 'now';
      var draft = p.quality === 'draft', whole = p.range === 'comp';
      env.backdrop(g, false);
      win(g, 36, 46, 568, 290, go === 'ame' ? 'Media Encoder' : (ar ? 'قائمة الرندر' : 'Render Queue'));
      drawShot(g, env, L, 56, 76, 208, 117);
      if (fmt === 'alpha') {
        g.save(); V.rr(g, 56, 76, 208, 117, 6); g.clip();
        for (var cy = 0; cy < 8; cy++) { for (var cx = 0; cx < 14; cx++) { if ((cx + cy) % 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(56 + cx * 15, 76 + cy * 15, 15, 15); } } }
        g.restore();
      }
      var speed = draft ? 1.7 : 1, u = go === 'queue' ? 0 : clamp((t - 0.4) / (2.6 / speed), 0, 1);
      var total = whole ? 300 : 150, fr = Math.round(u * total);
      txt(g, 'Promo', 282, 88, 14, '#fff', 'left', 700);
      txt(g, (whole ? (ar ? 'كل التركيبة' : 'Whole comp') : (ar ? 'منطقة العمل' : 'Work area')) + ' · ' + (draft ? (ar ? 'مسودة' : 'Draft') : (ar ? 'أفضل جودة' : 'Best')), 282, 108, 9.5, 'rgba(237,233,254,.6)', 'left', 600);
      // the comp's timeline with the range
      V.rr(g, 282, 124, 300, 6, 3); g.fillStyle = 'rgba(167,139,250,.16)'; g.fill();
      V.rr(g, whole ? 282 : 342, 124, whole ? 300 : 150, 6, 3); g.fillStyle = 'rgba(167,139,250,.55)'; g.fill();
      // progress
      V.rr(g, 282, 150, 300, 12, 6); g.fillStyle = 'rgba(12,7,32,.9)'; g.fill();
      if (u > 0) { V.rr(g, 282, 150, Math.max(12, 300 * u), 12, 6); g.fillStyle = V.vgrad(g, 282, 0, 582, 0, '#7c3aed', '#f0abfc'); g.fill(); }
      var st = go === 'queue' ? (ar ? 'في القائمة' : 'Queued') : (u < 1 ? (ar ? 'إطار ' : 'Frame ') + fr + ' / ' + total : (ar ? 'تم' : 'Done'));
      txt(g, st, 282, 176, 10, u >= 1 ? '#34d399' : 'rgba(237,233,254,.75)', 'left', 700);
      // the output
      var a = go === 'queue' ? seg(t, 0.4, 0.9) : seg(t, 0.4 + 2.6 / speed, 0.8 + 2.6 / speed), ext = EXT[fmt] || '.mp4';
      if (a > 0) {
        g.save(); g.globalAlpha = a;
        if (fmt === 'png') {
          for (var k = 3; k >= 0; k--) { fileIcon(g, 70 + k * 12, 218 - k * 6, 54, 70, '.png', '#c4b5fd'); }
        } else if (fmt === 'audio') {
          fileIcon(g, 70, 218, 54, 70, ext, '#7dd3fc');
          g.strokeStyle = '#7dd3fc'; g.lineWidth = 1.4; g.beginPath();
          for (var s = 0; s <= 24; s++) { var xx = 80 + s * 1.4, yy = 240 + Math.sin(s * 1.3) * 7 * Math.sin(s / 24 * Math.PI); if (s) { g.lineTo(xx, yy); } else { g.moveTo(xx, yy); } }
          g.stroke();
        } else { fileIcon(g, 70, 218, 54, 70, ext, fmt === 'alpha' ? '#f0abfc' : '#c4b5fd'); }
        var name = 'Promo' + (fmt === 'png' ? '_00000' : '') + ext;
        txt(g, name, 150, 240, 12, '#fff', 'left', 700);
        var where = p.where === 'docs' ? 'Documents/SaaSFlow/Renders' : (p.where === 'ask' ? (ar ? 'مجلد تختاره' : 'A folder you pick') : (ar ? 'بجانب المشروع/Renders' : 'Next to the project/Renders'));
        txt(g, where, 150, 260, 9.5, 'rgba(237,233,254,.6)', 'left', 600);
        if (go === 'ame') { tg(g, ar ? 'يكمل في Media Encoder' : 'Continues in Media Encoder', 150, 274); }
        g.restore();
      }
      tg(g, { mp4: 'MP4 · H.264', alpha: 'Alpha · RGB+A', png: 'PNG sequence', lossless: 'Lossless', audio: 'Audio · WAV' }[fmt] || 'MP4', 56, 200);
    }
  };

  // ---------------------------------------------------------------- Save Frame
  P.saveFrame = {
    dur: function () { return 4.8; },
    draw: function (g, env) {
      var t = env.t, p = env.p, ar = env.lang === 'ar', L = sceneShot(env), when = p.when || 'now';
      env.backdrop(g, false);
      var x0 = 40, x1 = 600, ty = 300, D = 10;
      var times;
      if (when === 'markers') { times = [1.2, 3.6, 6.1, 8.4]; }
      else if (when === 'step') { var st = Math.max(0.1, num(p.step, 1)); times = []; for (var q = 0; q < D - 1e-6 && times.length < 40; q += st) { times.push(q); } }
      else { times = [4.2]; }
      // the timeline with its frames
      V.rr(g, x0, ty, x1 - x0, 26, 6); g.fillStyle = 'rgba(20,12,40,.92)'; g.fill();
      for (var k = 0; k < 14; k++) { V.rr(g, x0 + 4 + k * 40, ty + 4, 36, 18, 3); g.fillStyle = 'rgba(139,92,246,' + (0.12 + 0.05 * (k % 3)) + ')'; g.fill(); }
      var X0 = function (s) { return x0 + (s / D) * (x1 - x0); };
      if (when === 'markers') { times.forEach(function (s) { g.save(); g.fillStyle = '#fbbf24'; g.beginPath(); g.moveTo(X0(s) - 5, ty - 12); g.lineTo(X0(s) + 5, ty - 12); g.lineTo(X0(s), ty - 4); g.closePath(); g.fill(); g.restore(); }); }
      if (when === 'step') { times.forEach(function (s) { g.fillStyle = 'rgba(196,181,253,.7)'; g.fillRect(X0(s) - 0.5, ty - 8, 1, 6); }); }
      // the playhead visits each frame; a still flies out
      var n = times.length, per = 3.6 / Math.max(1, n), i = Math.min(n - 1, Math.floor(t / per)), head = n === 1 ? times[0] : times[i] + (t - i * per > per * 0.7 && i < n - 1 ? (times[i + 1] - times[i]) * seg(t - i * per, per * 0.7, per) : 0);
      if (t > 3.6 && n > 1) { head = times[n - 1]; }
      g.save(); g.strokeStyle = '#f0abfc'; g.lineWidth = 2; g.beginPath(); g.moveTo(X0(head), ty - 18); g.lineTo(X0(head), ty + 30); g.stroke();
      g.fillStyle = '#f0abfc'; g.beginPath(); g.arc(X0(head), ty - 18, 4, 0, TAU); g.fill(); g.restore();
      // the frame under the playhead, big
      drawShot(g, env, L, 40, 50, 300, 169, 8);
      var flash = 0;
      times.forEach(function (s, j) { var tj = n === 1 ? 0.8 : j * per + per * 0.35; flash = Math.max(flash, 1 - clamp(Math.abs(t - tj) / 0.18, 0, 1)); });
      if (flash > 0) { g.save(); V.rr(g, 40, 50, 300, 169, 8); g.fillStyle = 'rgba(255,255,255,' + 0.5 * flash + ')'; g.fill(); g.restore(); }
      tg(g, ar ? 'اللقطة عند المؤشر' : 'Frame at the playhead', 48, 58);
      // the saved stills
      var cols = n > 6 ? 4 : 2, cw = n > 6 ? 56 : 112, ch = cw * 0.5625, made = 0;
      for (var j = 0; j < n && j < (n > 6 ? 16 : 6); j++) {
        var tj = n === 1 ? 0.8 : j * per + per * 0.35, a = seg(t, tj, tj + 0.35);
        if (a <= 0) { continue; }
        var gx = 362 + (j % cols) * (cw + 8), gy = 48 + Math.floor(j / cols) * (ch + 22);
        var sx = 190 + (gx - 190) * a, sy = 134 + (gy - 134) * a;
        g.save(); g.globalAlpha = a; drawShot(g, env, L, sx, sy, cw, ch, 4);
        txt(g, 'Promo_' + pad5(Math.round(times[j] * 30)) + '.png', sx, sy + ch + 8, cw > 60 ? 8.5 : 6.5, 'rgba(237,233,254,.7)', 'left', 600);
        g.restore();
        made++;
      }
      tg(g, made + ' PNG', 362, 270);
    }
  };

  // ---------------------------------------------------------------- Social Versions
  var SIZES = [['v916', 9, 16, '9:16'], ['v45', 4, 5, '4:5'], ['v11', 1, 1, '1:1'], ['v169', 16, 9, '16:9']];
  P.socialSizes = {
    dur: function () { return 5; },
    draw: function (g, env) {
      var t = env.t, p = env.p, ar = env.lang === 'ar', L = sceneShot(env);
      env.backdrop(g, false);
      var on = SIZES.filter(function (s) { return p[s[0]] === undefined ? (s[0] === 'v916' || s[0] === 'v11') : !!p[s[0]]; });
      if (!on.length) { txt(g, ar ? 'اختر مقاسًا' : 'Pick a size', W / 2, H / 2, 14, 'rgba(237,233,254,.6)', 'center', 700); return; }
      var boxH = 230, gap = 16, ws = on.map(function (s) { return boxH * s[1] / s[2]; }), total = ws.reduce(function (a, b) { return a + b; }, 0) + gap * (on.length - 1);
      var k = Math.min(1, (W - 40) / total), x = (W - total * k) / 2;
      var bh = boxH * k, by = (H - bh) / 2 - 8, fill = p.fit === 'fill', bg = p.bg || 'blur';
      on.forEach(function (s, i) {
        var bw = ws[i] * k, a = seg(t, 0.2 + i * 0.3, 0.8 + i * 0.3);
        g.save();
        g.globalAlpha = a;
        g.translate(x + bw / 2, by + bh / 2); g.scale(0.85 + 0.15 * a, 0.85 + 0.15 * a); g.translate(-(x + bw / 2), -(by + bh / 2));
        V.rr(g, x, by, bw, bh, 8); g.save(); g.clip();
        var sw = 16, sh = 9, kf = fill ? Math.max(bw / sw, bh / sh) : Math.min(bw / sw, bh / sh), kb = Math.max(bw / sw, bh / sh) * 1.06;
        if (bg === 'color') { g.fillStyle = p.color || '#120d1f'; g.fillRect(x, by, bw, bh); }
        else if (bg === 'none') {
          for (var cy = 0; cy * 10 < bh; cy++) { for (var cx = 0; cx * 10 < bw; cx++) { g.fillStyle = (cx + cy) % 2 ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.02)'; g.fillRect(x + cx * 10, by + cy * 10, 10, 10); } }
        } else {
          g.save(); g.filter = 'blur(' + (clamp(num(p.blur, 80), 0, 300) / 300 * 14 * k).toFixed(1) + 'px)';
          g.drawImage(L.canvas, x + bw / 2 - sw * kb / 2, by + bh / 2 - sh * kb / 2, sw * kb, sh * kb); g.restore();
          g.fillStyle = 'rgba(0,0,0,' + (clamp(num(p.dim, 25), 0, 100) / 100 * 0.7) + ')'; g.fillRect(x, by, bw, bh);
        }
        g.drawImage(L.canvas, x + bw / 2 - sw * kf / 2, by + bh / 2 - sh * kf / 2, sw * kf, sh * kf);
        g.restore();
        g.lineWidth = 1.5; g.strokeStyle = 'rgba(196,181,253,.6)'; V.rr(g, x, by, bw, bh, 8); g.stroke();
        var res = num(p.res, 1080), d = s[1] === s[2] ? [res, res] : (s[1] < s[2] ? [res, Math.round(res * s[2] / s[1] / 2) * 2] : [Math.round(res * s[1] / s[2] / 2) * 2, res]);
        txt(g, s[3], x + bw / 2, by + bh + 14, 11, '#fff', 'center', 700);
        txt(g, d[0] + '×' + d[1], x + bw / 2, by + bh + 28, 8.5, 'rgba(237,233,254,.55)', 'center', 600);
        g.restore();
        x += bw + gap * k;
      });
    }
  };

  // ---------------------------------------------------------------- My Looks
  P.lookLibrary = {
    dur: function () { return 4; },
    draw: function (g, env) {
      var t = env.t, ar = env.lang === 'ar', LK = SF.looks || {}, list = (LK.list && LK.list.length) ? LK.list : [{ name: ar ? 'عنوان نيون' : 'Neon Title', rigs: ['glow', 'shadow'] }];
      var cur = list.filter(function (l) { return l.file === LK.sel; })[0] || list[0], i;
      env.backdrop(g, false);
      // the saved looks
      for (i = 0; i < Math.min(list.length, 5); i++) {
        var l = list[i], on = l === cur, yy = 56 + i * 50;
        g.save();
        V.rr(g, 24, yy, 200, 44, 10); g.fillStyle = on ? 'rgba(124,58,237,.32)' : 'rgba(20,12,40,.85)'; g.fill();
        g.lineWidth = 1; g.strokeStyle = on ? '#a78bfa' : 'rgba(167,139,250,.22)'; g.stroke();
        txt(g, l.name, ar ? 212 : 36, yy + 16, fit(g, l.name, 170, 11.5, 700), '#fff', ar ? 'right' : 'left', 700);
        (l.rigs || []).slice(0, 6).forEach(function (id, k) {
          var m = SF.tools.meta[id], nm = m ? (ar ? m.name[1] : m.name[0]) : id;
          var cx = ar ? 212 - k * 20 - 8 : 36 + k * 20 + 8;
          g.beginPath(); g.arc(cx, yy + 32, 7, 0, TAU); g.fillStyle = ACC[k % ACC.length]; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
          g.font = '700 7px ' + V.FONT_EN; g.fillStyle = '#140d27'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
          g.fillText(nm.charAt(0).toUpperCase(), cx, yy + 32.5);
        });
        g.restore();
      }
      // the look lands on a layer
      var u = seg(t, 0.6, 2.2), rigs = cur.rigs || [];
      var has = function (id) { return rigs.indexOf(id) >= 0; };
      var cx0 = 440, cy0 = 180;
      g.save();
      var glow = has('glow') || has('neon') ? u : 0, shadow = has('shadow') || has('longShadow') ? u : 0;
      V.rr(g, cx0 - 150, cy0 - 70, 300, 140, 16);
      g.fillStyle = 'rgba(20,12,40,.6)'; g.fill();
      if (shadow) { g.shadowColor = 'rgba(0,0,0,' + 0.65 * shadow + ')'; g.shadowBlur = 18 * shadow; g.shadowOffsetY = 10 * shadow; }
      var s = env.text, z = fit(g, s, 260, 30, 800);
      txt(g, s, cx0, cy0, z, '#fff', 'center', 800);
      g.shadowColor = 'transparent';
      if (glow) {
        g.save(); g.shadowColor = '#c084fc'; g.shadowBlur = 24 * glow; g.globalAlpha = glow;
        txt(g, s, cx0, cy0, z, '#f5d0fe', 'center', 800); g.restore();
      }
      g.restore();
      rigs.slice(0, 6).forEach(function (id, k) {
        var a = seg(t, 0.3 + k * 0.15, 1.2 + k * 0.15), sx = 220, sy = 88, ex = cx0 - 100 + k * 40, ey = cy0 + 92;
        if (a <= 0 || a >= 1) { return; }
        g.save(); g.globalAlpha = Math.sin(a * Math.PI);
        g.beginPath(); g.arc(sx + (ex - sx) * a, sy + (ey - sy) * a - Math.sin(a * Math.PI) * 60, 6, 0, TAU); g.fillStyle = ACC[k % ACC.length]; g.fill();
        g.restore();
      });
      tg(g, cur.name, cx0 - 150, cy0 + 100);
    }
  };
})();
