    // ==================================================================
    // QUICK EFFECTS: one-click loops and looks
    // ==================================================================

    // Anchor point that keeps a spot of the content (sfFx, sfFy: 0..1 of its box) still while a rig adds
    // sfTh degrees and scales by sfMx, sfMy (both already part of the layer's rotation and scale), so a
    // pulse, swing or spin turns around the content, wherever the layer's own anchor point is.
    var X_PIVOT_ANCHOR = [
        'var sfRc = sourceRectAtTime(time, false);',
        'var sfQx = sfRc.left + sfRc.width * sfFx, sfQy = sfRc.top + sfRc.height * sfFy;',
        'var sfS1 = transform.scale.value;',
        'var sx1 = sfS1[0] / 100, sy1 = sfS1[1] / 100;',
        'if (Math.abs(sx1) < 0.0001) { sx1 = 0.0001; }',
        'if (Math.abs(sy1) < 0.0001) { sy1 = 0.0001; }',
        'var sx0 = sx1 / (Math.abs(sfMx) < 0.0001 ? 0.0001 : sfMx), sy0 = sy1 / (Math.abs(sfMy) < 0.0001 ? 0.0001 : sfMy);',
        'var th1 = transform.rotation.value * Math.PI / 180, th0 = th1 - sfTh * Math.PI / 180;',
        'var lx = (sfQx - v[0]) * sx0, ly = (sfQy - v[1]) * sy0;',
        'var wx = lx * Math.cos(th0) - ly * Math.sin(th0), wy = lx * Math.sin(th0) + ly * Math.cos(th0);',
        'var bx = wx * Math.cos(th1) + wy * Math.sin(th1), by = -wx * Math.sin(th1) + wy * Math.cos(th1);',
        'var ax = sfQx - bx / sx1, ay = sfQy - by / sy1;',
        'if (v.length > 2) { return [ax, ay, v[2]]; }',
        'return [ax, ay];'].join('\n');
    // scale and/or rotation blocks plus the pivot anchor; common defines sfTh, sfMx, sfMy, sfFx, sfFy
    function buildPivotRig(L, id, common, scale, rot) {
        if (scale) {
            setBlock(tr(L).property('ADBE Scale'), id, 65, wrapFn(common,
                'if (v.length > 2) { return [v[0] * sfMx, v[1] * sfMy, v[2]]; }\nreturn [v[0] * sfMx, v[1] * sfMy];'));
        }
        if (rot) { setBlock(tr(L).property('ADBE Rotate Z'), id, 65, wrapFn(common, 'return v + sfTh;')); }
        setBlock(tr(L).property('ADBE Anchor Point'), id, 65, wrapFn(common, X_PIVOT_ANCHOR));
    }
    // effect parameter driven by the rig's common code (which may 'return v' when the rig is off)
    function fxCode(common, dflt, body) { return 'var sf = 0;\nsf = (function (v) {\n' + common + '\n' + body + '\n})(' + dflt + ');\nsf;'; }
    // a layer-only quick rig: apply to the selection, remove = blocks + controls
    function quickTool(def, build) {
        def.apply = function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, def.hasStart ? { start: startFor(ctx.comp, Ls[i], p) } : null);
                build(Ls[i], p);
            }
            return ok(Ls.length);
        };
        def.remove = function (L) { removeAllBlocks(L, def.id); removeControls(L, this); };
        T(def);
    }

    // ---------------- Pulse ----------------
    function pulseCommon() {
        return [
            'if (' + fx(HDR + 'Pulse') + ' == 0) { return v; }',
            'var sfSt = Math.round(' + fx('Pulse - Style') + '), sfAm = ' + fx('Pulse - Amount') + ' / 100;',
            'var sfPe = Math.max(' + fx('Pulse - Period') + ', 0.05);',
            'var sfT = time - (inPoint + ' + fx('Pulse - Start') + ');',
            'var sfPh = (sfT > 0) ? sfT / sfPe - Math.floor(sfT / sfPe) : 0, sfW = 0;',
            'if (sfT > 0) {',
            '  if (sfSt == 1) { sfW = 0.5 - 0.5 * Math.cos(2 * Math.PI * sfPh); }',
            '  else if (sfSt == 2) { sfW = Math.exp(-Math.pow((sfPh - 0.14) / 0.06, 2)) + 0.7 * Math.exp(-Math.pow((sfPh - 0.36) / 0.07, 2)); }',
            '  else { sfW = (sfPh < 0.1) ? sfPh / 0.1 : Math.exp(-(sfPh - 0.1) * 9); }',
            '}',
            'var sfTh = 0, sfMx = 1 + sfAm * sfW, sfMy = sfMx, sfFx = 0.5, sfFy = 0.5;'].join('\n');
    }
    quickTool({
        id: 'pulse', title: 'Pulse', prefix: 'Pulse - ', motion: true, hasStart: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Smooth', 'Heartbeat', 'Pop'], values: ['smooth', 'heartbeat', 'pop'] }, 'smooth'],
            ['amount', 'sl', 'Amount', null, 8],
            ['period', 'sl', 'Period', null, 1.2],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) { buildPivotRig(L, 'pulse', pulseCommon(), true, false); });

    // ---------------- Swing ----------------
    var PIVOT5 = { items: ['Top', 'Center', 'Bottom', 'Left', 'Right'], values: ['top', 'center', 'bottom', 'left', 'right'] };
    function swingCommon() {
        return [
            'if (' + fx(HDR + 'Swing') + ' == 0) { return v; }',
            'var sfT = time - (inPoint + ' + fx('Swing - Start') + ');',
            'var sfPe = Math.max(' + fx('Swing - Period') + ', 0.05), sfDc = Math.max(' + fx('Swing - Decay') + ', 0);',
            'var sfTh = (sfT > 0) ? ' + fx('Swing - Angle') + ' * Math.sin(2 * Math.PI * sfT / sfPe) * Math.exp(-sfDc * sfT) : 0;',
            'var sfPv = Math.round(' + fx('Swing - Pivot') + ');',
            'var sfFx = (sfPv == 4) ? 0 : ((sfPv == 5) ? 1 : 0.5), sfFy = (sfPv == 1) ? 0 : ((sfPv == 3) ? 1 : 0.5);',
            'var sfMx = 1, sfMy = 1;'].join('\n');
    }
    quickTool({
        id: 'swing', title: 'Swing', prefix: 'Swing - ', motion: true, hasStart: true,
        controls: [
            ['angle', 'sl', 'Angle', null, 14],
            ['period', 'sl', 'Period', null, 1.6],
            ['decay', 'sl', 'Decay', null, 0],
            ['pivot', 'dd', 'Pivot', PIVOT5, 'top'],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) { buildPivotRig(L, 'swing', swingCommon(), false, true); });

    // ---------------- Spin ----------------
    function spinCommon() {
        return [X_EASE,
            'if (' + fx(HDR + 'Spin') + ' == 0) { return v; }',
            'var sfSt = Math.round(' + fx('Spin - Style') + '), sfEz = Math.round(' + fx('Spin - Easing') + ');',
            'var sfT = time - (inPoint + ' + fx('Spin - Start') + '), sfDu = Math.max(' + fx('Spin - Duration') + ', 0.01);',
            'var sfN = Math.max(Math.round(' + fx('Spin - Turns') + '), 1), sfSg = (' + fx('Spin - Reverse') + ' != 0) ? -1 : 1;',
            'var sfRe = ' + fx('Spin - Repeat Every') + ';',
            'if (sfSt != 1 && sfRe > 0 && sfT > 0) { sfRe = Math.max(sfRe, sfDu); sfT = sfT - sfRe * Math.floor(sfT / sfRe); }',
            'var sfTh = 0, sfMx = 1, sfMy = 1, sfFx = 0.5, sfFy = 0.5;',
            'if (sfT > 0) {',
            '  if (sfSt == 1) { sfTh = sfSg * 360 * sfN * sfT / sfDu; }',
            '  else if (sfSt == 2) { sfTh = sfSg * 360 * sfN * sfE(clamp(sfT / sfDu, 0, 1), sfEz); }',
            '  else { var sfC = Math.cos(2 * Math.PI * sfN * sfE(clamp(sfT / sfDu, 0, 1), sfEz)); if (sfSt == 3) { sfMx = sfC; } else { sfMy = sfC; } }',
            '}'].join('\n');
    }
    quickTool({
        id: 'spin', title: 'Spin', prefix: 'Spin - ', motion: true, hasStart: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Continuous', 'Once', 'Flip Horizontal', 'Flip Vertical'], values: ['loop', 'once', 'flipX', 'flipY'] }, 'loop'],
            ['duration', 'sl', 'Duration', null, 2],
            ['turns', 'sl', 'Turns', null, 1],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['repeat', 'sl', 'Repeat Every', null, 0],
            ['reverse', 'cb', 'Reverse', null, false],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) { buildPivotRig(L, 'spin', spinCommon(), true, true); });

    // ---------------- Blink ----------------
    function blinkCommon() {
        return [X_HASH,
            'if (' + fx(HDR + 'Blink') + ' == 0) { return v; }',
            'var sfSt = Math.round(' + fx('Blink - Style') + '), sfF = Math.max(' + fx('Blink - Speed') + ', 0.05);',
            'var sfT = time - (inPoint + ' + fx('Blink - Start') + '), sfDu = ' + fx('Blink - Duration') + ';',
            'var sfMin = clamp(' + fx('Blink - Min Opacity') + ', 0, 100) / 100, sfK = 1;',
            'if (sfT >= 0 && (sfDu <= 0 || sfT < sfDu)) {',
            '  var sfPh = sfT * sfF - Math.floor(sfT * sfF);',
            '  if (sfSt == 1) { sfK = clamp(0.5 + 2.5 * Math.cos(2 * Math.PI * sfPh), 0, 1); }',
            '  else if (sfSt == 2) { sfK = (sfPh < 0.5) ? 1 : 0; }',
            '  else { var sfS = Math.floor(sfT * sfF * 6); sfK = (sfHash(sfS * 3.1 + 17) < 0.3) ? 0.4 * sfHash(sfS * 1.9 + 5) : 1; }',
            '}'].join('\n');
    }
    quickTool({
        id: 'blink', title: 'Blink', prefix: 'Blink - ', hasStart: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Blink', 'Strobe', 'Flicker'], values: ['blink', 'strobe', 'flicker'] }, 'blink'],
            ['speed', 'sl', 'Speed', null, 2],
            ['minOpacity', 'sl', 'Min Opacity', null, 0],
            ['duration', 'sl', 'Duration', null, 0],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) {
        setBlock(tr(L).property('ADBE Opacity'), 'blink', 65, wrapFn(blinkCommon(), 'return v * (sfMin + (1 - sfMin) * sfK);'));
    });

    // ---------------- Jelly ----------------
    function jellyCommon() {
        return [
            'if (' + fx(HDR + 'Jelly') + ' == 0) { return v; }',
            'var sfT = time - (inPoint + ' + fx('Jelly - Start') + ');',
            'var sfAm = ' + fx('Jelly - Amount') + ' / 100, sfF = Math.max(' + fx('Jelly - Frequency') + ', 0.1), sfDc = Math.max(' + fx('Jelly - Decay') + ', 0);',
            'var sfRe = ' + fx('Jelly - Repeat Every') + ';',
            'if (sfRe > 0 && sfT > 0) { sfT = sfT - sfRe * Math.floor(sfT / sfRe); }',
            'var sfW = (sfT > 0) ? sfAm * Math.sin(2 * Math.PI * sfF * sfT) * Math.exp(-sfDc * sfT) : 0;',
            'var sfTh = 0, sfMx = 1 + sfW, sfMy = 1 - sfW, sfFx = 0.5, sfFy = (Math.round(' + fx('Jelly - Pivot') + ') == 1) ? 1 : 0.5;'].join('\n');
    }
    quickTool({
        id: 'jelly', title: 'Jelly', prefix: 'Jelly - ', motion: true, hasStart: true,
        controls: [
            ['amount', 'sl', 'Amount', null, 18],
            ['frequency', 'sl', 'Frequency', null, 2.5],
            ['decay', 'sl', 'Decay', null, 2.5],
            ['repeat', 'sl', 'Repeat Every', null, 0],
            ['pivot', 'dd', 'Pivot', { items: ['Bottom', 'Center'], values: ['bottom', 'center'] }, 'bottom'],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) { buildPivotRig(L, 'jelly', jellyCommon(), true, false); });

    // ---------------- Glitch ----------------
    // bursts at hashed moments: jumps, a flicker and Wave Warp slices (square waves shift rows sideways)
    function glitchCommon() {
        return [X_HASH,
            'if (' + fx(HDR + 'Glitch') + ' == 0) { return v; }',
            'var sfT = time - (inPoint + ' + fx('Glitch - Start') + ');',
            'var sfF = Math.max(' + fx('Glitch - Frequency') + ', 0.05), sfLn = Math.max(' + fx('Glitch - Length') + ', 0.02);',
            'var sfSeed = Math.round(' + fx('Glitch - Seed') + '), sfAm = ' + fx('Glitch - Strength') + ', sfG = 0;',
            'if (sfT >= 0) {',
            '  var sfSlot = Math.floor(sfT * sfF);',
            '  var sfAt = sfHash(sfSlot * 13 + sfSeed * 977) * Math.max(1 / sfF - sfLn, 0);',
            '  var sfIn = sfT - sfSlot / sfF - sfAt;',
            '  if (sfHash(sfSlot * 29 + sfSeed * 311) < 0.85 && sfIn >= 0 && sfIn < sfLn) { sfG = 1; }',
            '}',
            'var sfFr = Math.floor(time * 24) + sfSeed * 131;',
            'var sfJx = sfG * sfAm * (sfHash(sfFr * 7.1) * 2 - 1), sfJy = sfG * sfAm * 0.12 * (sfHash(sfFr * 3.7 + 1) * 2 - 1);',
            'var sfJs = sfG * (sfHash(sfFr * 5.3 + 2) * 2 - 1);'].join('\n');
    }
    quickTool({
        id: 'glitch', title: 'Glitch', prefix: 'Glitch - ', motion: true, hasStart: true,
        controls: [
            ['strength', 'sl', 'Strength', null, 28],
            ['frequency', 'sl', 'Frequency', null, 1],
            ['length', 'sl', 'Length', null, 0.25],
            ['slices', 'cb', 'Slices', null, true],
            ['seed', 'sl', 'Seed', null, 1],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) {
        var common = glitchCommon();
        applyPosBlock(L, 'glitch', 75, common + '\nvar sfDx = sfJx, sfDy = sfJy;', false);
        setBlock(tr(L).property('ADBE Opacity'), 'glitch', 75, wrapFn(common, 'return v * ((sfG > 0) ? 0.75 + 0.25 * Math.abs(sfJs) : 1);'));
        var e = addFx(L, 'ADBE Wave Warp', 'Glitch - Slices FX');
        setParam(e, ['ADBE Wave Warp-0001', 'Wave Type', 1], 2);
        setParam(findFx(L, 'Glitch - Slices FX'), ['ADBE Wave Warp-0004', 'Direction', 4], 0);
        setParam(findFx(L, 'Glitch - Slices FX'), ['ADBE Wave Warp-0005', 'Wave Speed', 5], 0);
        e = findFx(L, 'Glitch - Slices FX');
        setExpr(fxParam(e, ['ADBE Wave Warp-0002', 'Wave Height', 2]), fxCode(common, 0,
            'if (' + fx('Glitch - Slices') + ' == 0) { return 0; }\nreturn sfG * Math.abs(sfAm) * (0.4 + 0.6 * sfHash(sfFr * 9.7 + 3));'));
        setExpr(fxParam(e, ['ADBE Wave Warp-0003', 'Wave Width', 3]), fxCode(common, 120, 'return (sfG > 0) ? 16 + 180 * sfHash(sfFr * 2.3 + 4) : 120;'));
        setExpr(fxParam(e, ['ADBE Wave Warp-0007', 'Phase', 7]), fxCode(common, 0, 'return 360 * sfHash(sfFr * 4.9 + 5);'));
    });

    // ---------------- Neon ----------------
    // three coloured glows (drop shadows at distance 0), an optional slow pulse and a broken-tube flicker
    function neonCommon() {
        return [X_HASH,
            'var sfOn = ' + fx(HDR + 'Neon') + ';',
            'var sfPu = clamp(' + fx('Neon - Pulse') + ', 0, 100) / 100, sfFk = 1;',
            'if (' + fx('Neon - Flicker') + ' != 0) { var sfFl = Math.floor((time - inPoint) * 14); if (sfHash(sfFl * 3.3 + 7) < 0.1) { sfFk = 0.15 + 0.4 * sfHash(sfFl * 1.7 + 2); } }',
            'var sfK = (1 - sfPu * (0.5 - 0.5 * Math.cos(2 * Math.PI * (time - inPoint) / 1.6))) * sfFk;'].join('\n');
    }
    function neonGlow(L, name, softMul, opMul) {
        var e = addFx(L, 'ADBE Drop Shadow', name);
        var op = fxParam(e, ['ADBE Drop Shadow-0002', 2]), sc = pctFactor(op);
        setParam(e, ['ADBE Drop Shadow-0004', 4], 0);
        e = findFx(L, name);
        setExpr(fxParam(e, ['ADBE Drop Shadow-0001', 1]), fx('Neon - Color') + ';');
        setExpr(fxParam(e, ['ADBE Drop Shadow-0002', 2]), neonCommon() + '\n((sfOn != 0) ? clamp(' + fx('Neon - Intensity') + ', 0, 100) * ' + opMul + ' * sfK : 0) * ' + sc + ';');
        setExpr(fxParam(e, ['ADBE Drop Shadow-0005', 5]), 'Math.max(' + fx('Neon - Radius') + ', 0) * ' + softMul + ';');
    }
    quickTool({
        id: 'neon', title: 'Neon', prefix: 'Neon - ',
        controls: [
            ['color', 'co', 'Color', null, '#c084fc'],
            ['intensity', 'sl', 'Intensity', null, 85],
            ['radius', 'sl', 'Radius', null, 24],
            ['pulse', 'sl', 'Pulse', null, 0],
            ['flicker', 'cb', 'Flicker', null, false]
        ]
    }, function (L) {
        neonGlow(L, 'Neon - Glow 1 FX', '0.35', '1');
        neonGlow(L, 'Neon - Glow 2 FX', '1', '0.85');
        neonGlow(L, 'Neon - Glow 3 FX', '2.4', '0.55');
        setBlock(tr(L).property('ADBE Opacity'), 'neon', 70, wrapFn(neonCommon(), 'return (sfOn != 0) ? v * sfFk : v;'));
    });

    // ---------------- Shine ----------------
    // CC Light Sweep crossing the content every few seconds
    function shineCommon() {
        return [X_EASE,
            'var sfOn = ' + fx(HDR + 'Shine') + ';',
            'var sfR = sourceRectAtTime(time, false);',
            'var sfT = time - (inPoint + ' + fx('Shine - Start') + '), sfDu = Math.max(' + fx('Shine - Duration') + ', 0.05);',
            'var sfRe = ' + fx('Shine - Repeat Every') + ';',
            'if (sfRe > 0) { sfRe = Math.max(sfRe, sfDu); if (sfT > 0) { sfT = sfT - sfRe * Math.floor(sfT / sfRe); } }',
            'var sfP = sfT / sfDu, sfAct = (sfOn != 0 && sfP >= 0 && sfP <= 1);',
            'var sfAng = clamp(' + fx('Shine - Angle') + ', -75, 75), sfW = Math.max(' + fx('Shine - Width') + ', 1);',
            'var sfMg = sfW + Math.abs(Math.tan(sfAng * Math.PI / 180)) * sfR.height / 2 + 20;',
            'var sfX0 = sfR.left - sfMg, sfX1 = sfR.left + sfR.width + sfMg;',
            'var sfCx = sfAct ? sfX0 + (sfX1 - sfX0) * sfE(clamp(sfP, 0, 1), Math.round(' + fx('Shine - Easing') + ')) : sfX0 - sfW;',
            'var sfCy = sfR.top + sfR.height / 2;'].join('\n');
    }
    quickTool({
        id: 'shine', title: 'Shine', prefix: 'Shine - ', hasStart: true,
        controls: [
            ['color', 'co', 'Color', null, '#ffffff'],
            ['angle', 'sl', 'Angle', null, -25],
            ['width', 'sl', 'Width', null, 70],
            ['intensity', 'sl', 'Intensity', null, 80],
            ['duration', 'sl', 'Duration', null, 0.9],
            ['repeat', 'sl', 'Repeat Every', null, 2.5],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['start', 'sl', 'Start', null, 0]
        ]
    }, function (L) {
        var common = shineCommon(), e = addFx(L, 'CC Light Sweep', 'Shine - Sweep FX');
        setParam(e, ['CC Light Sweep-0003', 'Shape', 3], 2);
        e = findFx(L, 'Shine - Sweep FX');
        setExpr(fxParam(e, ['CC Light Sweep-0001', 'Center', 1]), fxSpace(L) + common + '\nsfFx([sfCx, sfCy]);');
        setExpr(fxParam(e, ['CC Light Sweep-0002', 'Direction', 2]), common + '\nsfAng;');
        setExpr(fxParam(e, ['CC Light Sweep-0004', 'Width', 4]), fxSpace(L) + common + '\nsfW * sfFk;');
        setExpr(fxParam(e, ['CC Light Sweep-0005', 'Sweep Intensity', 5]), common + '\nsfAct ? Math.max(' + fx('Shine - Intensity') + ', 0) : 0;');
        setExpr(fxParam(e, ['CC Light Sweep-0006', 'Edge Intensity', 6]), common + '\nsfAct ? 0.6 * Math.max(' + fx('Shine - Intensity') + ', 0) : 0;');
        setExpr(fxParam(e, ['CC Light Sweep-0008', 'Light Color', 8]), fx('Shine - Color') + ';');
    });
