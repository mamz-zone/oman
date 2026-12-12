    // ==================================================================
    // STYLIZE, BLUR & FOCUS, WARP, MIRRORS & OPTICS
    // ==================================================================

    // effects with no neutral setting (a kaleidoscope, a mirror) follow the rig's On switch through their
    // own fx switch; the others go neutral through their expressions
    function fxFollowOn(def, names) {
        var prev = def.update;
        def.update = function (L, p, ctx) {
            if (prev) { prev(L, p, ctx); }
            if (!p.hasOwnProperty('enabled')) { return; }
            for (var i = 0; i < names.length; i++) {
                var e = findFx(L, def.prefix + names[i]);
                if (e) { try { e.enabled = p.enabled !== false; } catch (er) {} }
            }
        };
    }
    // expression: a point of the layer given as an offset from its centre in % of its half size
    // (xCenterPt needs sfR = the layer's rectangle)
    function xCenterPt(K) { return '[sfR.left + sfR.width / 2 * (1 + ' + K('Center X') + ' / 100), sfR.top + sfR.height / 2 * (1 + ' + K('Center Y') + ' / 100)]'; }
    // that point in the space L's effects work in (see fxSpace)
    function xCenter(L, K) { return fxSpace(L) + 'var sfR = sourceRectAtTime(time, false);\nsfFx(' + xCenterPt(K) + ');'; }
    // comp point -> the space L's effects work in: text and shape layers use comp points as they are,
    // 3D layers their surface as the camera sees it, other layers their own space
    function surfFn(L) {
        var z = false;
        try { z = L.threeDLayer; } catch (e) {}
        if (z) { return 'fromCompToSurface'; }
        return isVectorLayer(L) ? '(function (p) { return p; })' : 'fromComp';
    }
    // a radius given in % of the layer's size, as the % of the effect's area that the effect wants
    function xPctOfLayer(L, pct) {
        return fxSpace(L) + 'var sfR = sourceRectAtTime(time, false);\n' +
            'clamp(' + pct + ' * Math.max(sfR.width, sfR.height) * sfFk / Math.max(sfBuf[0], sfBuf[1], 1), 0, 100);';
    }
    var CENTER_XY = [['centerX', 'sl', 'Center X', rg(-100, 100, '%'), 0], ['centerY', 'sl', 'Center Y', rg(-100, 100, '%'), 0]];
    var START_AT = ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0];

    // ---------------- Film Grain: a boiling grain layer over the frame ----------------
    var GRAIN_MODES = ['overlay', 'soft', 'screen', 'multiply'], GRAIN_BLEND = ['OVERLAY', 'SOFT_LIGHT', 'SCREEN', 'MULTIPLY'];
    function grainBlend(G, mode) {
        var i = idxOf(GRAIN_MODES, mode);
        try { G.blendingMode = BlendingMode[GRAIN_BLEND[i < 0 ? 0 : i]]; } catch (e) {}
    }
    creatorTool({
        id: 'filmGrain', title: 'Film Grain', prefix: 'Film Grain - ', top: true, wholeComp: true, matte: true,
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 35],
            ['size', 'sl', 'Grain Size', rg(100, 400, '%'), 120],
            ['softness', 'sl', 'Softness', rg(0, 5, 'px', 0.1), 0.5],
            ['color', 'cb', 'Color Grain', null, false],
            ['rate', 'sl', 'Grain Rate', rg(1, 60, 'fps', 1), 24],
            ['mode', 'dd', 'Blend', dd('Overlay|Soft Light|Screen|Multiply', 'overlay|soft|screen|multiply'), 'overlay']
        ],
        update: function (G, p) { if (p.hasOwnProperty('mode')) { grainBlend(G, p.mode); } }
    }, makeSolid('SaaSFlow Film Grain', [0.5, 0.5, 0.5]), function (G, p) {
        var d = TOOLS.filmGrain, K = kx(d);
        grainBlend(G, p.mode);
        var nz = rigFx(G, d, 'ADBE Noise', 'Noise FX');
        wire(nz, [[['ADBE Noise-0002', 2], K('Color Grain') + ' != 0 ? 1 : 0;'], [['ADBE Noise-0003', 3], 1]]);
        wirePct(nz, ['ADBE Noise-0001', 1], '100');
        var sb = rigFx(G, d, 'ADBE Gaussian Blur 2', 'Soft FX');
        wire(sb, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + K('Softness') + ', 0);']]);
        var pt = rigFx(G, d, 'ADBE Posterize Time', 'Rate FX');
        wire(pt, [[['ADBE Posterize Time-0001', 1], 'clamp(' + K('Grain Rate') + ', 1, 1 / thisComp.frameDuration);']]);
        setExpr(tr(G).property('ADBE Scale'), 'var s = Math.max(' + K('Grain Size') + ', 100); [s, s];');
        setExpr(tr(G).property('ADBE Opacity'), onOr(d, '', 'clamp(' + K('Amount') + ', 0, 100)', '0'));
    });

    // ---------------- Posterize: fewer colours and an optional stop-motion stutter ----------------
    layerTool({
        id: 'posterize', title: 'Posterize', prefix: 'Posterize - ', stack: 26,
        controls: [
            ['levels', 'sl', 'Levels', rg(2, 32, '', 1), 6],
            ['saturation', 'sl', 'Saturation', rg(-100, 100, ''), 15],
            ['contrast', 'sl', 'Contrast', rg(-100, 100, ''), 10],
            ['rate', 'sl', 'Stutter', rg(0, 30, 'fps', 1), 0]
        ]
    }, function (L) {
        if (isVectorLayer(L)) { lastWarn.push('flatColor'); }
        var d = TOOLS.posterize, K = kx(d), on = onX(d);
        var bc = rigFx(L, d, 'ADBE Brightness & Contrast 2', 'Contrast FX');
        wire(bc, [[['ADBE Brightness & Contrast 2-0002', 2], on + ' ? ' + K('Contrast') + ' : 0;']]);
        var ps = rigFx(L, d, 'ADBE Posterize', 'Levels FX');
        wire(ps, [[['ADBE Posterize-0001', 1], on + ' ? clamp(Math.round(' + K('Levels') + '), 2, 255) : 255;']]);
        var hs = rigFx(L, d, 'ADBE Color Balance (HLS)', 'Color FX');
        wire(hs, [[['ADBE Color Balance (HLS)-0003', 3], on + ' ? clamp(' + K('Saturation') + ', -100, 100) : 0;']]);
        var pt = rigFx(L, d, 'ADBE Posterize Time', 'Stutter FX');
        wire(pt, [[['ADBE Posterize Time-0001', 1], on + ' && ' + K('Stutter') + ' >= 1 ? ' + K('Stutter') + ' : 1 / thisComp.frameDuration;']]);
    });

    // scanlines: a shape layer of thin black bars over the frame, right under the rig's adjustment layer A
    // (so the tape or tube distorts the lines too); it reads A's controls; opacity = `amount` (0-100, sfT. = A)
    function scanlineLayer(c, A, d, tag, amount) {
        var S = newShapeLayer(c, A.name + ' Lines');
        try { S.moveAfter(A); } catch (e0) {}
        try { S.outPoint = A.outPoint; S.inPoint = A.inPoint; } catch (e1) {}
        mark(S, tag);
        addLink(S, A);
        var T0 = 'var sfT = effect("SaaSFlow Link")(1);\n', K = kx(d, 'sfT.'), ln = 'Math.max(' + K('Line Size') + ', 0.5)';
        addShapeGroup(S, [], 'Lines');
        var rc = addShapeItem(S, ['Lines'], 'ADBE Vector Shape - Rect', 'Bar');
        setExpr(rc.property('ADBE Vector Rect Size'), T0 + '[thisComp.width + 40, ' + ln + '];');
        setExpr(rc.property('ADBE Vector Rect Position'), T0 + '[thisComp.width / 2, ' + ln + ' / 2];');
        var fl = addShapeItem(S, ['Lines'], 'ADBE Vector Graphic - Fill', 'Ink');
        try { fl.property('ADBE Vector Fill Color').setValue([0, 0, 0, 1]); } catch (e2) {}
        var rp = addShapeItem(S, ['Lines'], 'ADBE Vector Filter - Repeater', 'Repeat');
        setExpr(rp.property('ADBE Vector Repeater Copies'), T0 + 'Math.ceil(thisComp.height / (2 * ' + ln + ')) + 1;');
        setExpr(rp.property('ADBE Vector Repeater Transform').property('ADBE Vector Repeater Position'), T0 + '[0, 2 * ' + ln + '];');
        setExpr(tr(S).property('ADBE Opacity'), T0 + '(' + liveCode('sfT.') + ' && ' + onX(d, 'sfT.') + ') ? clamp(' + amount + ', 0, 100) : 0;');
        return S;
    }

    // ---------------- VHS: tape wobble, colour bleed, noise, tracking glitches, scanlines ----------------
    creatorTool({
        id: 'vhs', title: 'VHS', prefix: 'VHS - ', top: true, wholeComp: true, matte: true, helpers: ['vhsLines'],
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 100],
            ['wobble', 'sl', 'Wobble', rg(0, 30, 'px', 0.5), 4],
            ['bleed', 'sl', 'Color Bleed', rg(0, 40, 'px', 0.5), 8],
            ['noise', 'sl', 'Noise', rg(0, 100, '%'), 18],
            ['glitch', 'sl', 'Tracking Glitches', rg(0, 100, '%'), 30],
            ['scanlines', 'sl', 'Scanlines', rg(0, 100, '%'), 25],
            ['lineSize', 'sl', 'Line Size', rg(1, 12, 'px', 0.5), 2],
            ['saturation', 'sl', 'Saturation', rg(-100, 100, ''), -20],
            ['washed', 'sl', 'Washed Out', rg(0, 100, '%'), 25]
        ]
    }, makeAdjust('SaaSFlow VHS'), function (A, p, ctx) {
        var d = TOOLS.vhs, K = kx(d), on = onX(d), amt = '(' + on + ' ? clamp(' + K('Amount') + ', 0, 100) / 100 : 0)';
        var wb = rigFx(A, d, 'ADBE Wave Warp', 'Wobble FX');
        wire(wb, [[['ADBE Wave Warp-0001', 1], 9], [['ADBE Wave Warp-0002', 2], 'Math.max(' + K('Wobble') + ', 0) * ' + amt + ';'],
            [['ADBE Wave Warp-0003', 3], 300], [['ADBE Wave Warp-0004', 4], 180], [['ADBE Wave Warp-0005', 5], 0.6]]);
        var gl = rigFx(A, d, 'ADBE Wave Warp', 'Glitch FX');
        var burst = [X_HASH, 'var sfS = Math.floor((time - inPoint) * 4), sfG = clamp(' + K('Tracking Glitches') + ', 0, 100) / 100;',
            'var sfOn = sfHash(sfS * 1.7 + 0.3) < sfG * 0.35 ? 1 : 0;'].join('\n');
        wire(gl, [[['ADBE Wave Warp-0001', 1], 2], [['ADBE Wave Warp-0002', 2], burst + '\nsfOn * (10 + 30 * sfHash(sfS + 9.1)) * ' + amt + ';'],
            [['ADBE Wave Warp-0003', 3], burst + '\n60 + 90 * sfHash(sfS + 2.7);'], [['ADBE Wave Warp-0004', 4], 180], [['ADBE Wave Warp-0005', 5], 4]]);
        var bl = rigFx(A, d, 'ADBE Channel Blur', 'Bleed FX');
        wire(bl, [[['ADBE Channel Blur-0001', 1], 'Math.max(' + K('Color Bleed') + ', 0) * ' + amt + ';'],
            [['ADBE Channel Blur-0003', 3], 'Math.max(' + K('Color Bleed') + ', 0) * 0.6 * ' + amt + ';'], [['ADBE Channel Blur-0005', 5], 1], [['ADBE Channel Blur-0006', 6], 2]]);
        var nz = rigFx(A, d, 'ADBE Noise', 'Noise FX');
        wirePct(nz, ['ADBE Noise-0001', 1], 'clamp(' + K('Noise') + ', 0, 100) * ' + amt);
        var hs = rigFx(A, d, 'ADBE Color Balance (HLS)', 'Color FX');
        wire(hs, [[['ADBE Color Balance (HLS)-0003', 3], 'clamp(' + K('Saturation') + ', -100, 100) * ' + amt + ';']]);
        var tn = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Tone FX');
        wire(tn, [[['ADBE Brightness & Contrast 2-0001', 1], 'clamp(' + K('Washed Out') + ', 0, 100) * 0.12 * ' + amt + ';'],
            [['ADBE Brightness & Contrast 2-0002', 2], '-clamp(' + K('Washed Out') + ', 0, 100) * 0.35 * ' + amt + ';']]);
        scanlineLayer(ctx.comp, A, d, 'vhsLines', kx(d, 'sfT.')('Scanlines') + ' * ' + kx(d, 'sfT.')('Amount') + ' / 100');
    });

    // ---------------- CRT Screen: curved glass, phosphor glow, flicker and scanlines ----------------
    creatorTool({
        id: 'crt', title: 'CRT Screen', prefix: 'CRT - ', top: true, wholeComp: true, matte: true, helpers: ['crtLines'],
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 100],
            ['curvature', 'sl', 'Curvature', rg(0, 100, '%'), 35],
            ['scanlines', 'sl', 'Scanlines', rg(0, 100, '%'), 35],
            ['lineSize', 'sl', 'Line Size', rg(1, 12, 'px', 0.5), 2],
            ['glow', 'sl', 'Phosphor Glow', rg(0, 200, '%'), 60],
            ['bleed', 'sl', 'Color Bleed', rg(0, 40, 'px', 0.5), 4],
            ['flicker', 'sl', 'Flicker', rg(0, 100, '%'), 20],
            ['noise', 'sl', 'Noise', rg(0, 100, '%'), 8]
        ]
    }, makeAdjust('SaaSFlow CRT'), function (A, p, ctx) {
        var d = TOOLS.crt, K = kx(d), on = onX(d), amt = '(' + on + ' ? clamp(' + K('Amount') + ', 0, 100) / 100 : 0)';
        var oc = rigFx(A, d, 'ADBE Optics Compensation', 'Curve FX');
        wire(oc, [[['ADBE Optics Compensation-0001', 1], 'clamp(' + K('Curvature') + ', 0, 100) * 0.6 * ' + amt + ';'], [['ADBE Optics Compensation-0002', 2], 1]]);
        var bl = rigFx(A, d, 'ADBE Channel Blur', 'Bleed FX');
        wire(bl, [[['ADBE Channel Blur-0001', 1], 'Math.max(' + K('Color Bleed') + ', 0) * ' + amt + ';'],
            [['ADBE Channel Blur-0003', 3], 'Math.max(' + K('Color Bleed') + ', 0) * 0.7 * ' + amt + ';'], [['ADBE Channel Blur-0005', 5], 1], [['ADBE Channel Blur-0006', 6], 2]]);
        var gw = rigFx(A, d, 'ADBE Glo2', 'Glow FX');
        // over the picture while it glows (glowOver): On Top it stayed behind the opaque frame
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad('', '24', 'Math.max(' + K('Phosphor Glow') + ', 0) / 100 * ' + amt)], [['ADBE Glo2-0004', 4], 'Math.max(' + K('Phosphor Glow') + ', 0) / 100 * ' + amt + ';'],
            [['ADBE Glo2-0005', 5], glowOver('Math.max(' + K('Phosphor Glow') + ', 0) / 100 * ' + amt)]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '55');
        var fk = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Flicker FX');
        wire(fk, [[['ADBE Brightness & Contrast 2-0001', 1], [X_HASH, 'var sfF = clamp(' + K('Flicker') + ', 0, 100) / 100, sfS = Math.floor((time - inPoint) * 24);',
            '(noise((time - inPoint) * 18) * 6 - (sfHash(sfS * 3.1) < 0.05 ? 14 : 0)) * sfF * ' + amt + ';'].join('\n')]]);
        var nz = rigFx(A, d, 'ADBE Noise', 'Noise FX');
        wirePct(nz, ['ADBE Noise-0001', 1], 'clamp(' + K('Noise') + ', 0, 100) * ' + amt);
        scanlineLayer(ctx.comp, A, d, 'crtLines', kx(d, 'sfT.')('Scanlines') + ' * ' + kx(d, 'sfT.')('Amount') + ' / 100');
    });

    // ---------------- Tilt-Shift: a sharp band, the rest of the frame thrown out of focus ----------------
    creatorTool({
        id: 'tiltShift', title: 'Tilt-Shift', prefix: 'Tilt-Shift - ', top: true, wholeComp: true,
        controls: [
            ['focus', 'sl', 'Focus Position', rg(0, 100, '%'), 55],
            ['band', 'sl', 'Focus Band', rg(0, 100, '%'), 22],
            ['softness', 'sl', 'Softness', rg(0, 1000, 'px'), 240],
            ['blur', 'sl', 'Blur', rg(0, 200, 'px', 0.5), 26],
            ['angle', 'sl', 'Angle', rg(-90, 90, 'deg'), 0],
            ['drift', 'sl', 'Focus Drift', rg(0, 50, '%'), 0],
            ['driftTime', 'sl', 'Drift Time', rg(0.5, 30, 's', 0.1), 6]
        ]
    }, makeAdjust('SaaSFlow Tilt-Shift'), function (A) {
        var d = TOOLS.tiltShift, K = kx(d);
        var m = addMask(A, 'Focus Band');
        try { m.maskMode = MaskMode.ADD; } catch (e0) {}
        try { m.inverted = true; } catch (e1) {}
        setExpr(m.property('ADBE Mask Shape'), ['var w = thisComp.width, h = thisComp.height, a = ' + K('Angle') + ' * Math.PI / 180;',
            'var f = ' + K('Focus Position') + ' / 100 + ' + K('Focus Drift') + ' / 100 * Math.sin((time - inPoint) / Math.max(' + K('Drift Time') + ', 0.1) * 2 * Math.PI);',
            'var c = [w / 2, h * f], hb = Math.max(h * ' + K('Focus Band') + ' / 200, 0.5), L = Math.sqrt(w * w + h * h);',
            'var u = [Math.cos(a) * L, Math.sin(a) * L], n = [-Math.sin(a) * hb, Math.cos(a) * hb];',
            'createPath([[c[0] - u[0] - n[0], c[1] - u[1] - n[1]], [c[0] + u[0] - n[0], c[1] + u[1] - n[1]], [c[0] + u[0] + n[0], c[1] + u[1] + n[1]], [c[0] - u[0] + n[0], c[1] - u[1] + n[1]]], [], [], true);'].join('\n'));
        setExpr(m.property('ADBE Mask Feather'), '[Math.max(' + K('Softness') + ', 0), Math.max(' + K('Softness') + ', 0)];');
        var gb = rigFx(A, d, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(gb, [[['ADBE Gaussian Blur 2-0001', 1], onOr(d, '', 'Math.max(' + K('Blur') + ', 0)', '0')], [['ADBE Gaussian Blur 2-0003', 3], 1]]);
    });

    // ---------------- Motion Streak: a directional blur along the layer's own motion ----------------
    layerTool({
        id: 'motionStreak', title: 'Motion Streak', prefix: 'Motion Streak - ', stack: 70,
        controls: [
            ['mode', 'dd', 'Direction From', dd('Layer Motion|Fixed Angle', 'motion|fixed'), 'motion'],
            ['shutter', 'sl', 'Shutter', rg(0, 400, '%'), 100],
            ['maxLength', 'sl', 'Max Length', rg(1, 1000, 'px'), 250],
            ['angle', 'an', 'Angle', null, 90],
            ['length', 'sl', 'Length', rg(0, 500, 'px'), 30]
        ]
    }, function (L) {
        var d = TOOLS.motionStreak, K = kx(d), R = kr(d), on = onX(d), sf = surfFn(L);
        // the move over one frame in the layer's own space (3D layers: on their surface, as the camera sees it)
        var mv = ['var sfDt = thisComp.frameDuration, sfA = toComp(transform.anchorPoint, time), sfB = toComp(transform.anchorPoint, time - sfDt);',
            'var sfP = ' + sf + '([sfA[0], sfA[1]]), sfQ = ' + sf + '([sfB[0], sfB[1]]);',
            'var sfV = [sfP[0] - sfQ[0], sfP[1] - sfQ[1]], sfM = ' + R('Direction From') + ';'].join('\n') + '\n';
        var db = rigFx(L, d, 'ADBE Motion Blur', 'Streak FX');
        wire(db, [
            [['ADBE Motion Blur-0001', 1], mv + 'sfM == 2 ? ' + K('Angle') + ' : Math.atan2(sfV[1], sfV[0]) * 180 / Math.PI + 90;'],
            [['ADBE Motion Blur-0002', 2], mv + 'var sfLen = sfM == 2 ? ' + K('Length') + ' : Math.sqrt(sfV[0] * sfV[0] + sfV[1] * sfV[1]) * ' + K('Shutter') + ' / 200;\n' +
                on + ' ? clamp(sfLen, 0, Math.max(' + K('Max Length') + ', 0)) : 0;']
        ]);
    });

    // ---------------- Zoom Burst: a zoom or spin blur that bursts over the frame ----------------
    creatorTool({
        id: 'zoomBurst', title: 'Zoom Burst', prefix: 'Zoom Burst - ', top: true, atPlayhead: true,
        len: function (p) { return num(p.duration, 1); },
        controls: [
            ['type', 'dd', 'Type', dd('Zoom|Spin', 'zoom|spin'), 'zoom'],
            ['amount', 'sl', 'Amount', rg(0, 100, ''), 45],
            CENTER_XY[0], CENTER_XY[1],
            ['animate', 'dd', 'Animate', dd('Burst|Build Up|Settle|Hold', 'burst|in|out|hold'), 'burst'],
            ['flash', 'sl', 'Flash', rg(0, 100, '%'), 0],
            ['duration', 'sl', 'Duration', rg(0.1, 10, 's', 0.05), 1]
        ],
        update: function (A, p) { if (p.hasOwnProperty('duration')) { try { A.outPoint = A.inPoint + Math.max(num(p.duration, 1), 0.05); } catch (e) {} } }
    }, makeAdjust('SaaSFlow Zoom Burst'), function (A) {
        var d = TOOLS.zoomBurst, K = kx(d), R = kr(d), on = onX(d);
        var env = ['var sfU = clamp((time - inPoint) / Math.max(outPoint - inPoint, 0.01), 0, 1), sfM = ' + R('Animate') + ';',
            'var sfK = sfM == 1 ? Math.pow(Math.sin(Math.PI * sfU), 1.5) : (sfM == 2 ? sfU * sfU : (sfM == 3 ? (1 - sfU) * (1 - sfU) : 1));',
            'if (!' + on + ') { sfK = 0; }'].join('\n') + '\n';
        var rb = rigFx(A, d, 'ADBE Radial Blur', 'Blur FX');
        wire(rb, [
            [['ADBE Radial Blur-0001', 1], env + 'Math.max(' + K('Amount') + ', 0) * sfK;'],
            [['ADBE Radial Blur-0002', 2], '[thisComp.width / 2 * (1 + ' + K('Center X') + ' / 100), thisComp.height / 2 * (1 + ' + K('Center Y') + ' / 100)];'],
            [['ADBE Radial Blur-0003', 3], R('Type') + ' == 2 ? 1 : 2;']
        ]);
        var fl = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Flash FX');
        wire(fl, [[['ADBE Brightness & Contrast 2-0001', 1], env + 'clamp(' + K('Flash') + ', 0, 100) * 1.2 * sfK;']]);
    });

    // ---------------- Focus Pull: the layer drifts into or out of focus ----------------
    layerTool({
        id: 'focusPull', title: 'Focus Pull', prefix: 'Focus Pull - ', stack: 72, hasStart: true,
        controls: [
            ['mode', 'dd', 'Focus', dd('Into Focus|Out of Focus|In then Out|Breathing', 'in|out|inout|pulse'), 'in'],
            ['blur', 'sl', 'Max Blur', rg(0, 200, 'px', 0.5), 40],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['bloom', 'sl', 'Lens Bloom', rg(0, 200, '%'), 40],
            START_AT
        ]
    }, function (L) {
        var d = TOOLS.focusPull, K = kx(d), R = kr(d), on = onX(d);
        var k = [X_EASE, 'var sfD = Math.max(' + K('Duration') + ', 0.01), sfZ = Math.round(' + K('Easing') + '), sfM = ' + R('Focus') + ';',
            'var sfU = (time - inPoint - ' + K('Start') + ') / sfD, sfO = (time - (outPoint - sfD)) / sfD, sfK = 0;',
            'if (sfM == 1) { sfK = 1 - sfE(clamp(sfU, 0, 1), sfZ); }',
            'else if (sfM == 2) { sfK = sfE(clamp(sfU, 0, 1), sfZ); }',
            'else if (sfM == 3) { sfK = Math.max(1 - sfE(clamp(sfU, 0, 1), sfZ), sfE(clamp(sfO, 0, 1), sfZ)); }',
            'else { sfK = sfU < 0 ? 0 : (1 - Math.cos(Math.PI * sfU)) / 2; }',
            'if (!' + on + ') { sfK = 0; }'].join('\n') + '\n';
        var gb = rigFx(L, d, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(gb, [[['ADBE Gaussian Blur 2-0001', 1], k + 'Math.max(' + K('Max Blur') + ', 0) * sfK;']]);
        var gw = rigFx(L, d, 'ADBE Glo2', 'Bloom FX');
        // no radius while there is no bloom (in focus, or Lens Bloom 0): with one it drew a dark outline; while it
        // blooms, over the picture (glowOver), else an opaque layer hides it
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad(k, 'Math.max(' + K('Max Blur') + ', 0) * 1.5 * sfK', 'Math.max(' + K('Lens Bloom') + ', 0) * sfK')],
            [['ADBE Glo2-0004', 4], k + 'Math.max(' + K('Lens Bloom') + ', 0) / 100 * sfK;'],
            [['ADBE Glo2-0005', 5], k + glowOver('Math.max(' + K('Lens Bloom') + ', 0) * sfK')]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '60');
    });

    // ---------------- Ripple: rings of water spreading over the layer ----------------
    layerTool({
        id: 'ripple', title: 'Ripple', prefix: 'Ripple - ', stack: 80, hasStart: true,
        controls: CENTER_XY.concat([
            ['radius', 'sl', 'Radius', rg(0, 100, '%'), 60],
            ['waveWidth', 'sl', 'Wave Width', rg(2, 300, 'px'), 40],
            ['waveHeight', 'sl', 'Wave Height', rg(0, 300, ''), 40],
            ['speed', 'sl', 'Wave Speed', rg(-10, 10, '', 0.1), 1.5],
            ['grow', 'sl', 'Grow Time', rg(0, 10, 's', 0.05), 0],
            START_AT
        ])
    }, function (L) {
        var d = TOOLS.ripple, K = kx(d), on = onX(d);
        var rp = rigFx(L, d, 'ADBE Ripple', 'Ripple FX');
        wire(rp, [
            [['ADBE Ripple-0001', 1], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfG = ' + K('Grow Time') + ', sfU = sfG > 0 ? clamp((time - inPoint - ' + K('Start') + ') / sfG, 0, 1) : 1;\n' +
                'var sfPc = clamp(' + K('Radius') + ', 0, 100) * Math.max(sfR.width, sfR.height) * sfFk / Math.max(sfBuf[0], sfBuf[1], 1);\n' +
                on + ' ? clamp(sfPc, 0, 100) * (1 - Math.pow(1 - sfU, 3)) : 0;'],
            [['ADBE Ripple-0002', 2], xCenter(L, K)],
            [['ADBE Ripple-0004', 4], K('Wave Speed') + ';'],
            [['ADBE Ripple-0005', 5], 'Math.max(' + K('Wave Width') + ', 2);'],
            [['ADBE Ripple-0006', 6], on + ' ? Math.max(' + K('Wave Height') + ', 0) : 0;']
        ]);
    });

    // ---------------- Waves: a rolling wave through the layer (flags, banners, water) ----------------
    layerTool({
        id: 'waveWarp', title: 'Waves', prefix: 'Waves - ', stack: 81,
        controls: [
            ['type', 'dd', 'Wave', dd('Sine|Smooth Noise|Square|Triangle|Sawtooth', 'sine|smooth|square|triangle|saw'), 'sine'],
            ['height', 'sl', 'Height', rg(0, 200, 'px', 0.5), 16],
            ['width', 'sl', 'Width', rg(2, 1500, 'px'), 220],
            ['direction', 'an', 'Direction', null, 90],
            ['speed', 'sl', 'Speed', rg(-10, 10, '', 0.1), 1],
            ['flutter', 'sl', 'Flutter', rg(0, 100, '%'), 15],
            ['flutterSize', 'sl', 'Flutter Size', rg(10, 600, 'px'), 140]
        ]
    }, function (L) {
        var d = TOOLS.waveWarp, K = kx(d), R = kr(d), on = onX(d);
        var ww = rigFx(L, d, 'ADBE Wave Warp', 'Wave FX');
        wire(ww, [
            [['ADBE Wave Warp-0001', 1], '[1, 9, 2, 3, 4][clamp(' + R('Wave') + ', 1, 5) - 1];'],
            [['ADBE Wave Warp-0002', 2], on + ' ? Math.max(' + K('Height') + ', 0) : 0;'],
            [['ADBE Wave Warp-0003', 3], 'Math.max(' + K('Width') + ', 1);'],
            [['ADBE Wave Warp-0004', 4], K('Direction') + ';'],
            [['ADBE Wave Warp-0005', 5], K('Speed') + ';']
        ]);
        var td = rigFx(L, d, 'ADBE Turbulent Displace', 'Flutter FX');
        wire(td, [[['ADBE Turbulent Displace-0002', 2], on + ' ? clamp(' + K('Flutter') + ', 0, 100) * 0.4 : 0;'],
            [['ADBE Turbulent Displace-0003', 3], 'Math.max(' + K('Flutter Size') + ', 2);'],
            [['ADBE Turbulent Displace-0006', 6], '(time - inPoint) * Math.abs(' + K('Speed') + ') * 90;']]);
    });

    // ---------------- Bulge: a lens that swells (or pinches) part of the layer; it can follow a layer ----------------
    layerTool({
        id: 'bulge', title: 'Bulge', prefix: 'Bulge - ', stack: 82,
        controls: CENTER_XY.concat([
            ['radius', 'sl', 'Radius', rg(1, 200, '%'), 45],
            ['strength', 'sl', 'Strength', rg(-4, 4, '', 0.05), 1],
            ['pulse', 'sl', 'Pulse', rg(0, 100, '%'), 0],
            ['pulseSpeed', 'sl', 'Pulse Speed', rg(0, 10, '', 0.1), 1],
            ['follow', 'ly', 'Follow Layer', { pick: true }, 0]
        ])
    }, function (L) {
        var d = TOOLS.bulge, K = kx(d), on = onX(d), sf = surfFn(L);
        var rad = fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfRr = Math.max(Math.max(sfR.width, sfR.height) / 2 * ' + K('Radius') + ' / 100 * sfFk, 1);\n';
        var bu = rigFx(L, d, 'ADBE Bulge', 'Bulge FX');
        wire(bu, [
            [['ADBE Bulge-0001', 1], rad + 'sfRr;'], [['ADBE Bulge-0002', 2], rad + 'sfRr;'],
            [['ADBE Bulge-0003', 3], ['var sfF = null; try { sfF = effect(' + q(d.prefix + 'Follow Layer') + ')(1); } catch (er) { sfF = null; }',
                'if (sfF != null && sfF.index != index) { var sfQ = sfF.sourceRectAtTime(time, false), sfP = sfF.toComp([sfQ.left + sfQ.width / 2, sfQ.top + sfQ.height / 2]), sfS = ' + sf + '([sfP[0], sfP[1]]); [sfS[0], sfS[1]]; }',
                'else { ' + xCenter(L, K) + ' }'].join('\n')],
            [['ADBE Bulge-0004', 4], on + ' ? clamp(' + K('Strength') + ' * (1 + ' + K('Pulse') + ' / 100 * Math.sin((time - inPoint) * ' + K('Pulse Speed') + ' * 2 * Math.PI)), -4, 4) : 0;'],
            [['ADBE Bulge-0006', 6], 2]
        ]);
    });

    // ---------------- Twirl: a whirlpool; spins, or twists the layer in or out ----------------
    layerTool({
        id: 'twirl', title: 'Twirl', prefix: 'Twirl - ', stack: 83, hasStart: true,
        controls: [
            ['mode', 'dd', 'Mode', dd('Static|Spin|Twist In|Twist Out', 'static|spin|in|out'), 'static'],
            ['angle', 'sl', 'Angle', rg(-1440, 1440, 'deg'), 180],
            ['radius', 'sl', 'Radius', rg(0, 100, '%'), 50]
        ].concat(CENTER_XY).concat([
            ['speed', 'sl', 'Spin Speed', rg(-720, 720, 'deg/s'), 90],
            ['duration', 'sl', 'Duration', rg(0.05, 10, 's', 0.05), 1],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            START_AT
        ])
    }, function (L) {
        var d = TOOLS.twirl, K = kx(d), R = kr(d), on = onX(d);
        var tw = rigFx(L, d, 'ADBE Twirl', 'Twirl FX');
        wire(tw, [
            [['ADBE Twirl-0001', 1], [X_EASE, 'var sfM = ' + R('Mode') + ', sfA = ' + K('Angle') + ', sfD = Math.max(' + K('Duration') + ', 0.01), sfZ = Math.round(' + K('Easing') + ');',
                'var sfV = sfA;',
                'if (sfM == 2) { sfV = sfA + (time - inPoint - ' + K('Start') + ') * ' + K('Spin Speed') + '; }',
                'else if (sfM == 3) { sfV = sfA * (1 - sfE(clamp((time - inPoint - ' + K('Start') + ') / sfD, 0, 1), sfZ)); }',
                'else if (sfM == 4) { sfV = sfA * sfE(clamp((time - (outPoint - sfD)) / sfD, 0, 1), sfZ); }',
                on + ' ? sfV : 0;'].join('\n')],
            [['ADBE Twirl-0002', 2], xPctOfLayer(L, K('Radius'))],
            [['ADBE Twirl-0003', 3], xCenter(L, K)]
        ]);
    });

    // ---------------- Heat Haze: rising, shimmering air ----------------
    layerTool({
        id: 'heatHaze', title: 'Heat Haze', prefix: 'Heat Haze - ', stack: 84,
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 100, ''), 12],
            ['size', 'sl', 'Size', rg(2, 400, 'px'), 60],
            ['speed', 'sl', 'Speed', rg(0, 10, '', 0.1), 1.5],
            ['rise', 'sl', 'Rise', rg(-600, 600, 'px/s'), 90],
            ['detail', 'sl', 'Detail', rg(1, 10, '', 0.1), 2],
            ['blur', 'sl', 'Shimmer Blur', rg(0, 10, 'px', 0.1), 0.6]
        ]
    }, function (L) {
        var d = TOOLS.heatHaze, K = kx(d), on = onX(d);
        var td = rigFx(L, d, 'ADBE Turbulent Displace', 'Haze FX');
        wire(td, [
            [['ADBE Turbulent Displace-0002', 2], on + ' ? Math.max(' + K('Amount') + ', 0) : 0;'],
            [['ADBE Turbulent Displace-0003', 3], 'Math.max(' + K('Size') + ', 2);'],
            [['ADBE Turbulent Displace-0004', 4], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfC = sfFx([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);\n[sfC[0], sfC[1] + (time - inPoint) * ' + K('Rise') + '];'],
            [['ADBE Turbulent Displace-0005', 5], 'clamp(' + K('Detail') + ', 1, 10);'],
            [['ADBE Turbulent Displace-0006', 6], '(time - inPoint) * ' + K('Speed') + ' * 120;']
        ]);
        var gb = rigFx(L, d, 'ADBE Gaussian Blur 2', 'Shimmer FX');
        wire(gb, [[['ADBE Gaussian Blur 2-0001', 1], on + ' ? Math.max(' + K('Shimmer Blur') + ', 0) : 0;']]);
    });

    // ---------------- Kaleidoscope: mirrored wedges that turn and drift ----------------
    var kaleido = {
        id: 'kaleido', title: 'Kaleidoscope', prefix: 'Kaleidoscope - ', stack: 90,
        controls: [
            ['size', 'sl', 'Size', rg(1, 200, ''), 40],
            ['rotation', 'an', 'Rotation', null, 0],
            ['spin', 'sl', 'Spin', rg(-360, 360, 'deg/s'), 20]
        ].concat(CENTER_XY).concat([
            ['drift', 'sl', 'Center Drift', rg(0, 100, '%'), 0],
            ['floating', 'cb', 'Floating Center', null, false]
        ])
    };
    layerTool(kaleido, function (L) {
        var d = TOOLS.kaleido, K = kx(d);
        var kd = rigFx(L, d, 'CC Kaleida', 'Kaleida FX');
        wire(kd, [
            [['CC Kaleida-0001', 1], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfT = time - inPoint, sfDr = ' + K('Center Drift') + ' / 100, sfC = ' + xCenterPt(K) + ';\n' +
                'sfFx([sfC[0] + noise(sfT * 0.3 + 1.7) * sfR.width * 0.25 * sfDr, sfC[1] + noise(sfT * 0.3 + 8.9) * sfR.height * 0.25 * sfDr]);'],
            [['CC Kaleida-0002', 2], 'Math.max(' + K('Size') + ', 0.1);'],
            [['CC Kaleida-0004', 4], K('Rotation') + ' + (time - inPoint) * ' + K('Spin') + ';'],
            [['CC Kaleida-0005', 5], K('Floating Center') + ' != 0 ? 1 : 0;']
        ]);
    });
    fxFollowOn(kaleido, ['Kaleida FX']);

    // ---------------- Mirror: one half reflected onto the other, or four quarters ----------------
    // the mirrors follow the On switch through their fx switches; the second one only works in Four Quarters
    function mirrorSwitch(L, d) {
        var v = readControls(L, d), on = v.enabled !== false;
        var a = findFx(L, d.prefix + 'Mirror FX'), b = findFx(L, d.prefix + 'Quarter FX');
        try { if (a) { a.enabled = on; } } catch (e0) {}
        try { if (b) { b.enabled = on && v.mode === 'quad'; } } catch (e1) {}
    }
    var mirrorDef = {
        id: 'mirror', title: 'Mirror', prefix: 'Mirror - ', stack: 91,
        controls: [
            ['mode', 'dd', 'Mirror', dd('Side to Side|Top to Bottom|Four Quarters|Custom Angle', 'h|v|quad|angle'), 'h'],
            ['flip', 'cb', 'Flip Side', null, false],
            ['angle', 'an', 'Angle', null, 30]
        ].concat(CENTER_XY),
        update: function (L, p) { if (p.hasOwnProperty('enabled') || p.hasOwnProperty('mode')) { mirrorSwitch(L, TOOLS.mirror); } }
    };
    layerTool(mirrorDef, function (L) {
        var d = TOOLS.mirror, K = kx(d), R = kr(d);
        var ang = 'var sfM = ' + R('Mirror') + ', sfF = ' + K('Flip Side') + ' != 0 ? 180 : 0;\n';
        var m1 = rigFx(L, d, 'ADBE Mirror', 'Mirror FX');
        wire(m1, [[['ADBE Mirror-0001', 1], xCenter(L, K)],
            [['ADBE Mirror-0002', 2], ang + '(sfM == 4 ? ' + K('Angle') + ' : (sfM == 2 ? 90 : 0)) + sfF;']]);
        var m2 = rigFx(L, d, 'ADBE Mirror', 'Quarter FX');
        wire(m2, [[['ADBE Mirror-0001', 1], xCenter(L, K)], [['ADBE Mirror-0002', 2], 'var sfF = ' + K('Flip Side') + ' != 0 ? 180 : 0;\n90 + sfF;']]);
        mirrorSwitch(L, d);
    });

    // ---------------- Fisheye: lens bulge or pinch over the whole layer ----------------
    layerTool({
        id: 'fisheye', title: 'Fisheye', prefix: 'Fisheye - ', stack: 92,
        controls: [
            ['mode', 'dd', 'Lens', dd('Fisheye|Pinch', 'fisheye|pinch'), 'fisheye'],
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 45],
            ['pulse', 'sl', 'Pulse', rg(0, 100, '%'), 0],
            ['pulseSpeed', 'sl', 'Pulse Speed', rg(0, 10, '', 0.1), 1]
        ]
    }, function (L) {
        var d = TOOLS.fisheye, K = kx(d), R = kr(d), on = onX(d);
        var amt = on + ' ? ' + K('Amount') + ' * (1 + ' + K('Pulse') + ' / 100 * Math.sin((time - inPoint) * ' + K('Pulse Speed') + ' * 2 * Math.PI)) : 0';
        if (isVectorLayer(L)) {
            // a text or shape layer's effects work on a frame-sized area, and Optics Compensation bends that whole
            // area: the text in its middle barely moved (self check 10: as plain). A bulge over the layer's own box
            // bends the layer itself, outwards (fisheye) or inwards (pinch)
            var bu = rigFx(L, d, 'ADBE Bulge', 'Lens FX');
            var rad = fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfRr = Math.max(Math.sqrt(sfR.width * sfR.width + sfR.height * sfR.height) / 2 * 1.05 * sfFk, 1);\n';
            wire(bu, [
                [['ADBE Bulge-0001', 1], rad + 'sfRr;'], [['ADBE Bulge-0002', 2], rad + 'sfRr;'],
                [['ADBE Bulge-0003', 3], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false);\nsfFx([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);'],
                [['ADBE Bulge-0004', 4], 'clamp((' + R('Lens') + ' == 1 ? 1 : -1) * (' + amt + ') / 45, -4, 4);'],
                [['ADBE Bulge-0006', 6], 2]
            ]);
            return;
        }
        var oc = rigFx(L, d, 'ADBE Optics Compensation', 'Lens FX');
        wire(oc, [
            [['ADBE Optics Compensation-0001', 1], on + ' ? clamp(' + K('Amount') + ' * 1.2 * (1 + ' + K('Pulse') + ' / 100 * Math.sin((time - inPoint) * ' + K('Pulse Speed') + ' * 2 * Math.PI)), 0, 179) : 0;'],
            [['ADBE Optics Compensation-0002', 2], R('Lens') + ' == 1 ? 1 : 0;'],
            [['ADBE Optics Compensation-0004', 4], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false);\nsfFx([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);']
        ]);
    });

    // ---------------- Polar Warp: the layer wrapped into a circle (or unwrapped) ----------------
    layerTool({
        id: 'polarWarp', title: 'Polar Warp', prefix: 'Polar Warp - ', stack: 93, hasStart: true,
        controls: [
            ['type', 'dd', 'Type', dd('Wrap into a Circle|Unwrap a Circle', 'rp|pr'), 'rp'],
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 100],
            ['animate', 'dd', 'Animate', dd('None|Wrap In|Unwrap Out', 'none|in|out'), 'none'],
            ['duration', 'sl', 'Duration', rg(0.05, 10, 's', 0.05), 1],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            START_AT
        ]
    }, function (L) {
        var d = TOOLS.polarWarp, K = kx(d), R = kr(d), on = onX(d);
        var pc = rigFx(L, d, 'ADBE Polar Coordinates', 'Polar FX');
        var amt = [X_EASE, 'var sfM = ' + R('Animate') + ', sfD = Math.max(' + K('Duration') + ', 0.01), sfZ = Math.round(' + K('Easing') + ');',
            'var sfK = 1;',
            'if (sfM == 2) { sfK = sfE(clamp((time - inPoint - ' + K('Start') + ') / sfD, 0, 1), sfZ); }',
            'else if (sfM == 3) { sfK = 1 - sfE(clamp((time - (outPoint - sfD)) / sfD, 0, 1), sfZ); }'].join('\n');
        wirePct(pc, ['ADBE Polar Coordinates-0001', 1], on + ' ? clamp(' + K('Amount') + ', 0, 100) * sfK : 0', amt);
        wire(pc, [[['ADBE Polar Coordinates-0002', 2], 'clamp(' + R('Type') + ', 1, 2);']]);
        if (!isVectorLayer(L)) { return; }
        // a text or shape layer is warped on a comp-sized area: it is first moved to the middle of that area
        // and fitted to it (wrap: across its width, low down, so it makes a ring), then the result is put
        // back where the layer is, at its size. Both follow Amount, so at 0 nothing moves.
        var geo = [fxSpace(L), amt, 'var sfA = ' + on + ' ? clamp(' + K('Amount') + ', 0, 100) / 100 * sfK : 0, sfTy = clamp(' + R('Type') + ', 1, 2);',
            'var sfR = sourceRectAtTime(time, false), sfC = sfFx([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);',
            'var sfW = Math.max(sfR.width * sfFk, 1), sfH = Math.max(sfR.height * sfFk, 1), sfM = Math.min(sfBuf[0], sfBuf[1]);',
            'var sfTo = [sfBuf[0] / 2, sfBuf[1] * (sfTy == 1 ? 0.72 : 0.5)];',
            'var sfIn = sfTy == 1 ? sfBuf[0] * 0.96 / sfW : sfM / Math.max(sfW, sfH);',
            'var sfOut = sfTy == 1 ? Math.max(sfW, sfH) / sfM : sfW / sfBuf[0];',
            'function sfMix(a, b) { return a + (b - a) * sfA; }'].join('\n') + '\n';
        wire(rigFx(L, d, 'ADBE Geometry2', 'Fit FX'), [[['ADBE Geometry2-0011', 3], 1], [['ADBE Geometry2-0001', 1], geo + 'sfC;'],
            [['ADBE Geometry2-0002', 2], geo + '[sfMix(sfC[0], sfTo[0]), sfMix(sfC[1], sfTo[1])];'],
            [['ADBE Geometry2-0003', 4], geo + 'sfMix(100, 100 * sfIn);']]);
        wire(rigFx(L, d, 'ADBE Geometry2', 'Place FX'), [[['ADBE Geometry2-0011', 3], 1], [['ADBE Geometry2-0001', 1], geo + '[sfMix(sfC[0], sfBuf[0] / 2), sfMix(sfC[1], sfBuf[1] / 2)];'],
            [['ADBE Geometry2-0002', 2], geo + 'sfC;'],
            [['ADBE Geometry2-0003', 4], geo + 'sfMix(100, 100 * sfOut);']]);
        // the fit goes before the warp (effect objects are found again: adding effects invalidates them)
        try { var fFit = findFx(L, d.prefix + 'Fit FX'), fPol = findFx(L, d.prefix + 'Polar FX'); fFit.moveTo(fPol.propertyIndex); } catch (eM) {}
    });
