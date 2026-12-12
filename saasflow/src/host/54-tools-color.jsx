    // ==================================================================
    // GRADIENTS & COLOR
    // ==================================================================

    // expression: sfAll (the five stop colours), sfNs (how many are used: the Stops menu, 2-5) and
    // sfAt(u, cyc), the colour at u (0..1) along the stops; cyclic wraps from the last stop back to the first
    function xStops(K, R) {
        return ['var sfNs = clamp(' + R('Stops') + ' + 1, 2, 5);',
            'var sfAll = [' + K('Color 1') + ', ' + K('Color 2') + ', ' + K('Color 3') + ', ' + K('Color 4') + ', ' + K('Color 5') + '];',
            'function sfMx(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]; }',
            'function sfAt(u, cyc) {',
            '  var x, i, f;',
            '  if (cyc) { u = u - Math.floor(u); x = u * sfNs; i = Math.floor(x); f = x - i; i = i % sfNs; return sfMx(sfAll[i], sfAll[(i + 1) % sfNs], f); }',
            '  u = clamp(u, 0, 1); x = u * (sfNs - 1); i = Math.min(Math.floor(x), sfNs - 2); f = x - i;',
            '  return sfMx(sfAll[i], sfAll[i + 1], f);',
            '}'].join('\n');
    }
    function stopControls(defs) {
        var out = [['stops', 'dd', 'Stops', dd('2|3|4|5', '2|3|4|5'), defs[0]]];
        for (var i = 1; i <= 5; i++) { out.push(['color' + i, 'co', 'Color ' + i, null, defs[i]]); }
        return out;
    }
    // CC Toner in Pentone mode maps dark to light onto shadows, darktones, midtones, brights, highlights
    var TONER5 = [TN.sh, TN.dk, TN.mid, TN.br, TN.hi];
    function wireToner(e, pre, slot) {
        var pairs = [[TN.tones, TN_PENTONE]];
        for (var k = 0; k < 5; k++) { pairs.push([TONER5[k], pre + slot(k) + ';']); }
        wire(e, pairs);
    }
    // the layer's own colours laid back over the result at (100 - mix) %: CC Composite (its default: original in front)
    function mixFx(L, d, code) {
        var mx = rigFx(L, d, 'CC Composite', 'Mix FX');
        wirePct(mx, ['CC Composite-0001', 1], code);
        return mx;
    }

    // ---------------- Pro Gradient: up to five stops, four shapes, moving colour ----------------
    // A grey ramp (or a four-corner gradient) is mapped through the stops by CC Toner, then hue, grain,
    // radiance and a mix with the layer's own colours. Everything sits in the layer's own space, so the
    // gradient rides 3D layers, parents and cameras with the layer.
    layerTool({
        id: 'proGradient', title: 'Pro Gradient', prefix: 'Pro Gradient - ', stack: 20,
        controls: [['shape', 'dd', 'Shape', dd('Linear|Radial|Reflected|Four Corners', 'linear|radial|reflected|corners'), 'linear']]
            .concat(stopControls(['3', '#7c3aed', '#ec4899', '#fbbf24', '#22d3ee', '#f8fafc']))
            .concat([
                ['angle', 'an', 'Angle', null, 135],
                ['scale', 'sl', 'Scale', rg(10, 400, '%'), 100],
                ['centerX', 'sl', 'Center X', rg(-100, 100, '%'), 0],
                ['centerY', 'sl', 'Center Y', rg(-100, 100, '%'), 0],
                ['animate', 'dd', 'Animation', dd('None|Rotate|Color Flow|Breathe|Wander', 'none|rotate|flow|breathe|wander'), 'none'],
                ['speed', 'sl', 'Speed', rg(0, 5, '', 0.05), 0.5],
                ['hue', 'an', 'Hue Shift', null, 0],
                ['hueSpeed', 'sl', 'Hue Cycle', rg(-360, 360, '/s'), 0],
                ['saturation', 'sl', 'Saturation', rg(-100, 100, ''), 0],
                ['grain', 'sl', 'Grain', rg(0, 50, '%', 0.5), 0],
                ['radiance', 'sl', 'Radiance', rg(0, 300, '%'), 0],
                ['radianceSize', 'sl', 'Radiance Size', rg(1, 300, 'px'), 40],
                ['mix', 'sl', 'Mix', rg(0, 100, '%'), 100]
            ])
        ,
        update: function (L, q, ctx) {
            if (!q || q.shape === undefined) { return; }
            if ((q.shape === 'corners') !== !!findFx(L, this.prefix + 'Corners FX')) { this.apply({ comp: ctx.comp, sel: [L] }, readControls(L, this)); }
        }
    }, function (L, p) {
        var d = TOOLS.proGradient, K = kx(d), R = kr(d), on = onX(d);
        // the gradient's frame: centre, direction, half length (linear) and radius (radial), animated
        var G = [fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfW = Math.max(sfR.width, 1), sfH = Math.max(sfR.height, 1);',
            'var sfSh = ' + R('Shape') + ', sfAn = ' + R('Animation') + ', sfT = (time - inPoint) * ' + K('Speed') + ';',
            'var sfA = (' + K('Angle') + ' + (sfAn == 2 ? sfT * 45 : 0) + (sfAn == 5 ? noise(sfT * 0.35 + 7.1) * 40 : 0)) * Math.PI / 180;',
            'var sfD = [Math.sin(sfA), -Math.cos(sfA)];',
            'var sfSc = Math.max(' + K('Scale') + ', 1) / 100 * (sfAn == 4 ? 1 + 0.3 * Math.sin(sfT * Math.PI) : 1);',
            'var sfCx = sfR.left + sfW / 2 + ' + K('Center X') + ' / 100 * sfW / 2 + (sfAn == 5 ? noise(sfT * 0.4 + 3.3) * sfW * 0.25 : 0);',
            'var sfCy = sfR.top + sfH / 2 + ' + K('Center Y') + ' / 100 * sfH / 2 + (sfAn == 5 ? noise(sfT * 0.4 + 9.9) * sfH * 0.25 : 0);',
            'if (sfSh == 2 && sfAn == 2) { sfCx += Math.cos(sfT * 1.6) * sfW * 0.18; sfCy += Math.sin(sfT * 1.6) * sfH * 0.18; }',
            'var sfHl = Math.max((Math.abs(sfD[0]) * sfW + Math.abs(sfD[1]) * sfH) / 2 * sfSc, 0.5), sfRr = Math.max(Math.sqrt(sfW * sfW + sfH * sfH) / 2 * sfSc, 1);'].join('\n') + '\n';
        // four corners first: colours go round clockwise from the top left; Color Flow turns them round. It comes
        // before the ramp, so in the other shapes (corners off, Opacity 0) the ramp paints over whatever it leaves
        var GC = G + 'var sfRo = sfA - Math.PI * 0.75, sfCo = Math.cos(sfRo), sfSi = Math.sin(sfRo);\n' +
            'function sfP(ux, uy, s) { var x = ux * sfW / 2 * sfSc, y = uy * sfH / 2 * sfSc;\n' +
            '  if (sfAn == 5) { x += noise(sfT * 0.5 + s * 5.3) * sfW * 0.2; y += noise(sfT * 0.5 + s * 9.1 + 4) * sfH * 0.2; }\n' +
            '  return sfFx([sfCx + x * sfCo - y * sfSi, sfCy + x * sfSi + y * sfCo]); }\n';
        var CC = xStops(K, R) + '\nvar sfPh = ' + R('Animation') + ' == 3 ? (time - inPoint) * ' + K('Speed') + ' * 0.5 : 0;\n';
        // 4-Color Gradient only for Four Corners: left on at Opacity 0 it emptied the layer (After Effects 2027
        // self check 2.0.4: text gone with Set Matte removed); a change of Shape in or out of it rebuilds the rig
        var fc = (readControls(L, d).shape === 'corners') ? rigFx(L, d, 'ADBE 4ColorGradient', 'Corners FX') : null;
        wire(fc, [
            [['ADBE 4ColorGradient-0001', 1], GC + 'sfP(-1, -1, 1);'], [['ADBE 4ColorGradient-0002', 2], CC + 'sfAt(sfPh, true);'],
            [['ADBE 4ColorGradient-0003', 3], GC + 'sfP(1, -1, 2);'], [['ADBE 4ColorGradient-0004', 4], CC + 'sfAt(0.25 + sfPh, true);'],
            [['ADBE 4ColorGradient-0005', 5], GC + 'sfP(-1, 1, 3);'], [['ADBE 4ColorGradient-0006', 6], CC + 'sfAt(0.75 + sfPh, true);'],
            [['ADBE 4ColorGradient-0007', 7], GC + 'sfP(1, 1, 4);'], [['ADBE 4ColorGradient-0008', 8], CC + 'sfAt(0.5 + sfPh, true);']
        ]);
        if (fc) wirePct(fc, ['ADBE 4ColorGradient-0011', 11], on + ' && ' + R('Shape') + ' == 4 ? 100 : 0');
        var ramp = rigFx(L, d, 'ADBE Ramp', 'Ramp FX');
        wire(ramp, [
            [['ADBE Ramp-0001', 1], G + 'sfFx(sfSh == 2 ? [sfCx, sfCy] : [sfCx - sfD[0] * sfHl, sfCy - sfD[1] * sfHl]);'],
            [['ADBE Ramp-0002', 2], [0, 0, 0, 1]],
            [['ADBE Ramp-0003', 3], G + 'sfFx(sfSh == 2 ? [sfCx + sfRr, sfCy] : [sfCx + sfD[0] * sfHl, sfCy + sfD[1] * sfHl]);'],
            [['ADBE Ramp-0004', 4], [1, 1, 1, 1]],
            [['ADBE Ramp-0005', 5], R('Shape') + ' == 2 ? 2 : 1;']
        ]);
        wirePct(ramp, ['ADBE Ramp-0007', 7], on + ' && ' + R('Shape') + ' != 4 ? 0 : 100');
        // grey to colour: reflected runs from the first stop in the middle out to the last at both ends
        var st = xStops(K, R) + '\nvar sfSh = ' + R('Shape') + ', sfAn = ' + R('Animation') + ', sfPh = sfAn == 3 ? (time - inPoint) * ' + K('Speed') + ' * 0.5 : 0;\n' +
            'function sfSlot(k) { var u = sfSh == 3 ? Math.abs(k / 2 - 1) : k / 4; return sfAn == 3 ? sfAt(u + sfPh, true) : sfAt(u, false); }\n';
        var tn = rigFx(L, d, 'CC Toner', 'Map FX');
        wireToner(tn, st, function (k) { return 'sfSlot(' + k + ')'; });
        wirePct(tn, TN.blend, on + ' && ' + R('Shape') + ' != 4 ? 0 : 100');
        // ramp and corners fill the whole layer buffer (the whole comp for text and shapes): back to the layer's shape
        selfMatte(L, d, 'Shape FX');
        var hl = rigFx(L, d, 'ADBE Color Balance (HLS)', 'Hue FX');
        wire(hl, [[['ADBE Color Balance (HLS)-0001', 1], on + ' ? ' + K('Hue Shift') + ' + (time - inPoint) * ' + K('Hue Cycle') + ' : 0;'],
            [['ADBE Color Balance (HLS)-0003', 3], on + ' ? clamp(' + K('Saturation') + ', -100, 100) : 0;']]);
        var gr = rigFx(L, d, 'ADBE Noise', 'Grain FX');
        wire(gr, [[['ADBE Noise-0002', 2], 0]]);
        wirePct(gr, ['ADBE Noise-0001', 1], on + ' ? clamp(' + K('Grain') + ', 0, 100) : 0');
        // the radiance adds light On Top (GLOW_ON_TOP): Behind, at its default 0 it laid a black halo round the
        // text in After Effects 2027 (self check 7: Radiance FX off 31.8/59.3, on 44.3/42.9, the ring dark).
        // No radius while it is off, so nothing is blurred for nothing.
        var ra = rigFx(L, d, 'ADBE Glo2', 'Radiance FX');
        wire(ra, [[['ADBE Glo2-0003', 3], '(' + on + ' && ' + K('Radiance') + ' > 0) ? Math.max(' + K('Radiance Size') + ', 0) : 0;'],
            [['ADBE Glo2-0004', 4], on + ' ? Math.max(' + K('Radiance') + ', 0) / 100 : 0;'], [['ADBE Glo2-0005', 5], GLOW_ON_TOP]]);
        wirePct(ra, ['ADBE Glo2-0002', 2], '45');
        mixFx(L, d, on + ' ? 100 - clamp(' + K('Mix') + ', 0, 100) : 100');
    });

    // ---------------- Gradient Map: the layer's tones remapped onto 2-5 colours ----------------
    layerTool({
        id: 'gradientMap', title: 'Gradient Map', prefix: 'Gradient Map - ', stack: 22,
        controls: stopControls(['3', '#1e1b4b', '#7c3aed', '#f472b6', '#fde68a', '#ffffff']).concat([
            ['reverse', 'cb', 'Reverse', null, false],
            ['shift', 'sl', 'Shift', rg(-100, 100, '%'), 0],
            ['cycle', 'sl', 'Cycle Speed', rg(0, 3, '/s', 0.05), 0],
            ['contrast', 'sl', 'Contrast', rg(-100, 100, ''), 0],
            ['brightness', 'sl', 'Brightness', rg(-100, 100, ''), 0],
            ['mix', 'sl', 'Mix', rg(0, 100, '%'), 100],
            // a one-colour layer (text, shapes) has one tone: Across lays the colours over its width instead
            ['mapBy', 'dd', 'Map By', dd('Auto|Brightness|Across the Layer', 'auto|tone|across'), 'auto'],
            ['angle', 'an', 'Angle', null, 90]
        ])
    }, function (L) {
        var d = TOOLS.gradientMap, K = kx(d), R = kr(d), on = onX(d);
        // Across: a grey ramp over the layer (cut back to its shape) gives the map its tones
        var ac = '(' + on + ' && (' + R('Map By') + ' == 3 || (' + R('Map By') + ' == 1 && ' + (isVectorLayer(L) ? 'true' : 'false') + ')))';
        var G = [fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfA = ' + K('Angle') + ' * Math.PI / 180;',
            'var sfUx = Math.sin(sfA), sfUy = -Math.cos(sfA), sfCx = sfR.left + sfR.width / 2, sfCy = sfR.top + sfR.height / 2;',
            'var sfHl = Math.max((Math.abs(sfR.width * sfUx) + Math.abs(sfR.height * sfUy)) / 2, 0.5);'].join('\n') + '\n';
        var rp = rigFx(L, d, 'ADBE Ramp', 'Across FX');
        wire(rp, [[['ADBE Ramp-0001', 1], G + 'sfFx([sfCx - sfUx * sfHl, sfCy - sfUy * sfHl]);'], [['ADBE Ramp-0002', 2], [0, 0, 0, 1]],
            [['ADBE Ramp-0003', 3], G + 'sfFx([sfCx + sfUx * sfHl, sfCy + sfUy * sfHl]);'], [['ADBE Ramp-0004', 4], [1, 1, 1, 1]], [['ADBE Ramp-0005', 5], 1]]);
        wirePct(rp, ['ADBE Ramp-0007', 7], ac + ' ? 0 : 100');
        selfMatte(L, d, 'Shape FX');
        var pre = rigFx(L, d, 'ADBE Brightness & Contrast 2', 'Tone FX');
        wire(pre, [[['ADBE Brightness & Contrast 2-0001', 1], on + ' ? ' + K('Brightness') + ' : 0;'],
            [['ADBE Brightness & Contrast 2-0002', 2], on + ' ? ' + K('Contrast') + ' : 0;']]);
        var st = xStops(K, R) + '\nvar sfRv = ' + K('Reverse') + ' != 0, sfCs = ' + K('Cycle Speed') + ', sfOf = ' + K('Shift') + ' / 100 + (time - inPoint) * sfCs;\n' +
            'function sfSlot(k) { var u = sfRv ? 1 - k / 4 : k / 4; return sfAt(u + sfOf, sfCs > 0); }\n';
        var tn = rigFx(L, d, 'CC Toner', 'Map FX');
        wireToner(tn, st, function (k) { return 'sfSlot(' + k + ')'; });
        wirePct(tn, TN.blend, on + ' ? 0 : 100');
        mixFx(L, d, on + ' ? 100 - clamp(' + K('Mix') + ', 0, 100) : 100');
    });

    // ---------------- Color Grade: cinematic looks on an adjustment layer ----------------
    // shadows, midtones, highlights (split toning), toning %, saturation, contrast, temperature, fade, exposure
    var GRADES = [
        ['#000000', '#808080', '#ffffff', 0, 0, 0, 0, 0, 0],
        ['#0b4f5c', '#8f8170', '#ffbe85', 38, 12, 12, 6, 0, 0],
        ['#3b2416', '#a88468', '#ffe0b5', 30, -12, -6, 22, 14, 4],
        ['#08142e', '#3f5d85', '#cfe2ff', 42, -22, 12, -32, 4, -8],
        ['#2e2a1c', '#9a8c66', '#f2deae', 36, -30, -14, 16, 26, 2],
        ['#151515', '#7f7f7f', '#f2f2f2', 40, -45, 32, 0, 0, 0],
        ['#000000', '#808080', '#ffffff', 100, -100, 38, 0, 6, 0],
        ['#5e5c86', '#d6c3df', '#fff4ee', 32, -28, -28, 0, 30, 8],
        ['#16002e', '#ff2f9f', '#36f4ff', 42, 26, 22, -12, 0, 0]
    ];
    // expression: sfG = the look's row (Custom: the Shadow / Highlight tones), sfS = strength 0..1, sfOn
    function gradeCode(d) {
        var K = kx(d), R = kr(d), rows = [];
        for (var i = 0; i < GRADES.length; i++) {
            var g = GRADES[i];
            rows.push('[' + rgbLit(g[0]) + ', ' + rgbLit(g[1]) + ', ' + rgbLit(g[2]) + ', ' + g.slice(3).join(', ') + ']');
        }
        return ['var sfOn = ' + onX(d) + ', sfLk = ' + R('Look') + ', sfS = clamp(' + K('Strength') + ', 0, 100) / 100;',
            'var sfTab = [' + rows.join(',\n') + '];',
            'var sfG = sfLk >= 1 && sfLk <= ' + GRADES.length + ' ? sfTab[sfLk - 1] : null;',
            'if (!sfG) { var sfSc = ' + K('Shadow Tone') + ', sfHc = ' + K('Highlight Tone') + ';',
            '  sfG = [sfSc, [(sfSc[0] + sfHc[0]) / 2, (sfSc[1] + sfHc[1]) / 2, (sfSc[2] + sfHc[2]) / 2, 1], sfHc, ' + K('Toning') + ', 0, 0, 0, 0, 0]; }'].join('\n') + '\n';
    }
    creatorTool({
        id: 'colorGrade', title: 'Color Grade', prefix: 'Color Grade - ', top: true, wholeComp: true,
        controls: [
            ['look', 'dd', 'Look', dd('Natural|Teal & Orange|Warm Film|Cool Night|Vintage|Bleach Bypass|Noir|Pastel|Cyberpunk|Custom',
                'natural|tealOrange|warm|cool|vintage|bleach|noir|pastel|cyber|custom'), 'tealOrange'],
            ['strength', 'sl', 'Strength', rg(0, 100, '%'), 80],
            ['exposure', 'sl', 'Exposure', rg(-100, 100, ''), 0],
            ['contrast', 'sl', 'Contrast', rg(-100, 100, ''), 0],
            ['saturation', 'sl', 'Saturation', rg(-100, 100, ''), 0],
            ['temperature', 'sl', 'Temperature', rg(-100, 100, ''), 0],
            ['tint', 'sl', 'Tint', rg(-100, 100, ''), 0],
            ['fade', 'sl', 'Fade', rg(0, 100, '%'), 0],
            ['shadowTone', 'co', 'Shadow Tone', null, '#1d3557'],
            ['highlightTone', 'co', 'Highlight Tone', null, '#ffd6a5'],
            ['toning', 'sl', 'Toning', rg(0, 100, '%'), 35]
        ]
    }, makeAdjust('SaaSFlow Color Grade'), function (A) {
        var d = TOOLS.colorGrade, K = kx(d), G = gradeCode(d);
        // temperature, tint and fade (lifted blacks) on the channel mixer
        var bal = G + 'var sfTp = (' + K('Temperature') + ' + sfG[6] * sfS) / 100, sfTn = ' + K('Tint') + ' / 100, sfFd = clamp(' + K('Fade') + ' + sfG[7] * sfS, 0, 100) / 100;\n' +
            'if (!sfOn) { sfTp = 0; sfTn = 0; sfFd = 0; }\nvar sfK = 1 - sfFd * 0.22;\n';
        var cm = rigFx(A, d, 'ADBE CHANNEL MIXER', 'Balance FX');
        wire(cm, [
            [['ADBE CHANNEL MIXER-0001', 1], bal + '(100 + sfTp * 14) * sfK;'],
            [['ADBE CHANNEL MIXER-0004', 4], bal + 'sfFd * 22;'],
            [['ADBE CHANNEL MIXER-0006', 6], bal + '(100 - sfTn * 12) * sfK;'],
            [['ADBE CHANNEL MIXER-0008', 8], bal + 'sfFd * 22;'],
            [['ADBE CHANNEL MIXER-0011', 11], bal + '(100 - sfTp * 14) * sfK;'],
            [['ADBE CHANNEL MIXER-0012', 12], bal + 'sfFd * 22;']
        ]);
        // split toning: the look's three tones laid over at its toning strength
        var tn = rigFx(A, d, 'CC Toner', 'Tone FX');
        wire(tn, [[TN.tones, 2], [TN.hi, G + 'sfG[2];'], [TN.mid, G + 'sfG[1];'], [TN.sh, G + 'sfG[0];']]);
        wirePct(tn, TN.blend, 'sfOn ? 100 - clamp(sfG[3] * sfS, 0, 100) : 100', G);
        var bc = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Light FX');
        wire(bc, [[['ADBE Brightness & Contrast 2-0001', 1], G + 'sfOn ? (' + K('Exposure') + ' + sfG[8] * sfS) * 0.75 : 0;'],
            [['ADBE Brightness & Contrast 2-0002', 2], G + 'sfOn ? clamp(' + K('Contrast') + ' + sfG[5] * sfS, -100, 100) : 0;']]);
        var hs = rigFx(A, d, 'ADBE Color Balance (HLS)', 'Saturation FX');
        wire(hs, [[['ADBE Color Balance (HLS)-0003', 3], G + 'sfOn ? clamp(' + K('Saturation') + ' + sfG[4] * sfS, -100, 100) : 0;']]);
    });

    // ---------------- Hue Cycle: colours that travel round the colour wheel ----------------
    layerTool({
        id: 'hueCycle', title: 'Hue Cycle', prefix: 'Hue Cycle - ', stack: 24, hasStart: true,
        controls: [
            ['mode', 'dd', 'Mode', dd('Continuous|Swing|Steps', 'loop|swing|steps'), 'loop'],
            ['speed', 'sl', 'Speed', rg(-720, 720, 'deg/s'), 90],
            ['range', 'sl', 'Swing Range', rg(0, 180, 'deg'), 60],
            ['steps', 'sl', 'Steps', rg(2, 24, '', 1), 6],
            ['offset', 'an', 'Hue Offset', null, 0],
            ['saturation', 'sl', 'Saturation', rg(-100, 100, ''), 0],
            ['lightness', 'sl', 'Lightness', rg(-100, 100, ''), 0],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0],
            // white or one-colour layers (text, shapes) have no hue to turn: tint them with the base colour first
            ['colorize', 'dd', 'Colorize', dd('Auto|On|Off', 'auto|on|off'), 'auto'],
            ['base', 'co', 'Base Color', null, '#ef4444']
        ]
    }, function (L) {
        var d = TOOLS.hueCycle, K = kx(d), R = kr(d), on = onX(d);
        var cz = '(' + on + ' && (' + R('Colorize') + ' == 2 || (' + R('Colorize') + ' == 1 && ' + (isVectorLayer(L) ? 'true' : 'false') + ')))';
        var ti = rigFx(L, d, 'ADBE Tint', 'Colorize FX');
        wire(ti, [[['ADBE Tint-0001', 1], [0, 0, 0, 1]], [['ADBE Tint-0002', 2], K('Base Color') + ';']]);
        // Amount to Tint relative to its own 100% default, in whatever unit the expression reads it (see tintFx)
        setExpr(fxParam(ti, ['ADBE Tint-0003', 3], 'n'), cz + ' ? value : 0;');
        var h = ['var sfT = Math.max(time - inPoint - ' + K('Start') + ', 0), sfV = ' + K('Speed') + ', sfM = ' + R('Mode') + ', sfH = 0;',
            'if (sfM == 2) { sfH = ' + K('Swing Range') + ' * Math.sin(sfT * sfV / 360 * 2 * Math.PI); }',
            'else if (sfM == 3) { var sfSt = 360 / Math.max(Math.round(' + K('Steps') + '), 1); sfH = Math.floor(sfT * Math.abs(sfV) / sfSt) * sfSt * (sfV < 0 ? -1 : 1); }',
            'else { sfH = sfT * sfV; }'].join('\n');
        var hl = rigFx(L, d, 'ADBE Color Balance (HLS)', 'Hue FX');
        wire(hl, [[['ADBE Color Balance (HLS)-0001', 1], h + '\n' + on + ' ? ' + K('Hue Offset') + ' + sfH : 0;'],
            [['ADBE Color Balance (HLS)-0002', 2], on + ' ? clamp(' + K('Lightness') + ', -100, 100) : 0;'],
            [['ADBE Color Balance (HLS)-0003', 3], on + ' ? clamp(' + K('Saturation') + ', -100, 100) : 0;']]);
    });

    // ---------------- Color Pop: one colour stays, the rest turns grey ----------------
    layerTool({
        id: 'colorPop', title: 'Color Pop', prefix: 'Color Pop - ', stack: 23, hasStart: true,
        controls: [
            ['keep', 'co', 'Color To Keep', null, '#ef4444'],
            ['tolerance', 'sl', 'Tolerance', rg(0, 100, '%'), 22],
            ['softness', 'sl', 'Edge Softness', rg(0, 100, '%'), 12],
            ['amount', 'sl', 'Decolor', rg(0, 100, '%'), 100],
            ['match', 'dd', 'Match', dd('Hue|RGB', 'hue|rgb'), 'hue'],
            ['animate', 'dd', 'Animate', dd('None|Drain In|Bloom Back', 'none|in|out'), 'none'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 1],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    }, function (L) {
        if (isVectorLayer(L)) { lastWarn.push('flatColor'); }
        var d = TOOLS.colorPop, K = kx(d), R = kr(d), on = onX(d);
        var lc = rigFx(L, d, 'ADBE Leave Color', 'Keep FX');
        var amt = [X_EASE, 'var sfU = clamp((time - inPoint - ' + K('Start') + ') / Math.max(' + K('Duration') + ', 0.01), 0, 1), sfAm = ' + R('Animate') + ';',
            'var sfK = sfAm == 2 ? sfE(sfU, 6) : (sfAm == 3 ? 1 - sfE(sfU, 6) : 1);'].join('\n');
        wire(lc, [[['ADBE Leave Color-0002', 2], K('Color To Keep') + ';'], [['ADBE Leave Color-0005', 5], R('Match') + ' == 1 ? 2 : 1;']]);
        wirePct(lc, ['ADBE Leave Color-0001', 1], on + ' ? clamp(' + K('Decolor') + ', 0, 100) * sfK : 0', amt);
        wirePct(lc, ['ADBE Leave Color-0003', 3], 'clamp(' + K('Tolerance') + ', 0, 100)');
        wirePct(lc, ['ADBE Leave Color-0004', 4], 'clamp(' + K('Edge Softness') + ', 0, 100)');
    });
