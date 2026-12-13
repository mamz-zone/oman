    // ==================================================================
    // GLOW & LIGHT
    // ==================================================================

    // ---------------- Glow: up to four stacked glow passes, each wider and softer than the last ----------------
    var GLOW_PASSES = 4;
    layerTool({
        id: 'glow', title: 'Glow', prefix: 'Glow - ', stack: 40,
        controls: [
            ['threshold', 'sl', 'Threshold', rg(0, 100, '%'), 55],
            ['radius', 'sl', 'Radius', rg(0, 400, 'px'), 40],
            ['intensity', 'sl', 'Intensity', rg(0, 400, '%'), 120],
            ['passes', 'sl', 'Layers', rg(1, 4, '', 1), 3],
            ['spread', 'sl', 'Spread', rg(1.2, 4, 'x', 0.05), 2.2],
            ['falloff', 'sl', 'Falloff', rg(0, 100, '%'), 45],
            ['colors', 'dd', 'Color', dd('Original|Tint|Two Colors', 'original|tint|ab'), 'tint'],
            ['colorA', 'co', 'Color A', null, '#a855f7'],
            ['colorB', 'co', 'Color B', null, '#22d3ee'],
            ['midpoint', 'sl', 'Color Balance', rg(0, 100, '%'), 50],
            ['basedOn', 'dd', 'Based On', dd('Auto|Color|Alpha', 'auto|color|alpha'), 'auto'],
            ['dims', 'dd', 'Direction', dd('All|Horizontal|Vertical', 'hv|h|v'), 'hv'],
            ['composite', 'dd', 'Composite', dd('Glow behind|Glow on top|Glow only', 'behind|top|only'), 'behind'],
            ['pulse', 'sl', 'Pulse', rg(0, 100, '%'), 0],
            ['pulseSpeed', 'sl', 'Pulse Speed', rg(0, 10, 'Hz', 0.1), 1],
            ['flicker', 'sl', 'Flicker', rg(0, 100, '%'), 0]
        ]
    }, function (L) {
        var d = TOOLS.glow, K = kx(d), R = kr(d);
        var live = [X_HASH,
            'var sfT = time - inPoint;',
            'var sfPu = 1 + ' + K('Pulse') + ' / 100 * Math.sin(2 * Math.PI * ' + K('Pulse Speed') + ' * sfT);',
            'var sfFl = 1 - ' + K('Flicker') + ' / 100 * Math.max(0, noise(sfT * 9.3) * 1.6 + (sfHash(Math.floor(sfT * 24)) < 0.06 ? 0.8 : 0));',
            'var sfK = Math.max(sfPu * Math.max(sfFl, 0), 0);'].join('\n');
        for (var i = 0; i < GLOW_PASSES; i++) {
            var e = rigFx(L, d, 'ADBE Glo2', 'Pass ' + (i + 1));
            if (!e) { return; }
            var use = '(' + onX(d) + ' && ' + i + ' < Math.round(' + K('Layers') + '))';
            var amt = use + ' ? Math.max(' + K('Intensity') + ', 0) / 100 * Math.pow(1 - clamp(' + K('Falloff') + ', 0, 100) / 100, ' + i + ') * sfK : 0';
            wire(e, [
                // Auto: a glow in your colours (Tint, Two Colors) comes from the layer's shape, one in its own colours
                // from its bright parts. Based on colour, a tinted glow took its strength from how bright the layer is,
                // so a purple or blue card hardly glowed at all (self check 11)
                [['ADBE Glo2-0001', 1], 'var b = ' + R('Based On') + ';\n(b == 3 || (b == 1 && ' + R('Color') + ' != 1)) ? 1 : 2;'],
                // a pass that adds nothing (not in use, intensity 0, the tool off) has no radius: with one it drew a dark ring
                [['ADBE Glo2-0003', 3], glowRad(live, use + ' ? ' + K('Radius') + ' * Math.pow(Math.max(' + K('Spread') + ', 1), ' + i + ') : 0', amt)],
                [['ADBE Glo2-0004', 4], live + '\n' + amt + ';'],
                // Glow behind: the layer on top of its glow (1); Glow on top: the glow over the layer too (2); Glow only:
                // the first pass alone (3), the next ones over it (2). Up to 2.1.1 behind and on top were the wrong way
                // round, so a coloured card washed out to white (self check 10)
                [['ADBE Glo2-0005', 5], 'var m = ' + R('Composite') + ';\n!' + use + ' ? ' + GLOW_BEHIND + ' : (m == 3 ? (' + i + ' == 0 ? 3 : ' + GLOW_OVER + ') : (m == 2 ? ' + GLOW_OVER + ' : ' + GLOW_BEHIND + '));'],
                [['ADBE Glo2-0007', 7], '(' + R('Color') + ' == 1) ? 1 : 2;'],
                [['ADBE Glo2-0008', 8], 1],
                [['ADBE Glo2-0012', 12], K('Color A') + ';'],
                [['ADBE Glo2-0013', 13], '(' + R('Color') + ' == 3) ? ' + K('Color B') + ' : ' + K('Color A') + ';'],
                [['ADBE Glo2-0014', 14], 'clamp(' + R('Direction') + ', 1, 3);']
            ]);
            wirePct(e, ['ADBE Glo2-0002', 2], 'clamp(' + K('Threshold') + ', 0, 100)');
            wirePct(e, ['ADBE Glo2-0011', 11], 'clamp(' + K('Color Balance') + ', 0, 100)');
        }
    });

    // ---------------- Bloom: the bright parts of the whole frame bleed light (adjustment layer) ----------------
    creatorTool({
        id: 'bloom', title: 'Bloom', prefix: 'Bloom - ', top: true, wholeComp: true,
        controls: [
            ['threshold', 'sl', 'Threshold', rg(0, 100, '%'), 72],
            ['radius', 'sl', 'Radius', rg(0, 600, 'px'), 140],
            ['intensity', 'sl', 'Intensity', rg(0, 300, '%'), 70],
            ['core', 'sl', 'Core', rg(0, 200, '%'), 60],
            ['streak', 'sl', 'Anamorphic Streak', rg(0, 200, '%'), 0],
            ['tintOn', 'cb', 'Tint', null, false],
            ['tint', 'co', 'Tint Color', null, '#ffd7a8'],
            ['mix', 'sl', 'Mix', rg(0, 100, '%'), 100]
        ]
    }, makeAdjust('SaaSFlow Bloom'), function (A, p, ctx) {
        var d = TOOLS.bloom, K = kx(d), c = ctx.comp;
        var parts = [['Core', '0.35', K('Core'), 1], ['Wide', '1', K('Intensity'), 1], ['Streak', '2.6', K('Anamorphic Streak'), 2]];
        for (var i = 0; i < parts.length; i++) {
            var e = rigFx(A, d, 'ADBE Glo2', parts[i][0] + ' FX');
            if (!e) { return; }
            wire(e, [
                [['ADBE Glo2-0001', 1], 2],
                // a part at 0 (the streak by default) has no radius: with one it darkened the frame round the bright parts
                [['ADBE Glo2-0003', 3], glowRad('', K('Radius') + ' * ' + parts[i][1], onX(d) + ' ? Math.max(' + parts[i][2] + ', 0) : 0')],
                [['ADBE Glo2-0004', 4], onOr(d, '', 'Math.max(' + parts[i][2] + ', 0) / 100 * ' + (i === 0 ? '0.8' : (i === 1 ? '0.5' : '0.6')), '0')],
                // its light over the frame (with 1 it stayed behind the opaque picture: 2.1.0's check showed nothing)
                [['ADBE Glo2-0005', 5], glowOver(onX(d) + ' ? Math.max(' + parts[i][2] + ', 0) : 0')],
                [['ADBE Glo2-0007', 7], '(' + K('Tint') + ' != 0) ? 2 : 1;'],
                [['ADBE Glo2-0012', 12], K('Tint Color') + ';'],
                [['ADBE Glo2-0013', 13], K('Tint Color') + ';'],
                [['ADBE Glo2-0014', 14], parts[i][3]]
            ]);
            wirePct(e, ['ADBE Glo2-0002', 2], 'clamp(' + K('Threshold') + ' + ' + (i === 0 ? '10' : '0') + ', 0, 100)');
        }
        setExpr(tr(A).property('ADBE Opacity'), 'clamp(' + K('Mix') + ', 0, 100);');
    });

    // ---------------- Light Rays: volumetric rays out of the layer ----------------
    layerTool({
        id: 'lightRays', title: 'Light Rays', prefix: 'Light Rays - ', stack: 42,
        controls: [
            ['intensity', 'sl', 'Intensity', rg(0, 600, '%'), 100],
            ['radius', 'sl', 'Source Size', rg(0, 300, '%'), 100],
            ['softness', 'sl', 'Softness', rg(0, 100, '%'), 55],
            ['shape', 'dd', 'Shape', dd('Round|Square', 'round|square'), 'round'],
            ['direction', 'an', 'Direction', null, 0],
            ['fromSource', 'cb', 'Color from Layer', null, true],
            ['color', 'co', 'Color', null, '#fde68a'],
            ['originX', 'sl', 'Origin X', rg(-100, 200, '%'), 50],
            ['originY', 'sl', 'Origin Y', rg(-100, 200, '%'), -50],
            ['sweep', 'sl', 'Sweep', rg(0, 100, '%'), 0],
            ['sweepSpeed', 'sl', 'Sweep Speed', rg(0, 4, 'Hz', 0.05), 0.3],
            ['flicker', 'sl', 'Flicker', rg(0, 100, '%'), 0]
        ]
    }, function (L) {
        var d = TOOLS.lightRays, K = kx(d), R = kr(d);
        // text and shape layers draw effects only inside the layer's own box: Grow Bounds gives the rays room
        if (isVectorLayer(L)) {
            // 'Red Giant GrowBounds' in After Effects 2027 (self check 2.0.5)
            var gb = addFxAny(L, ['Red Giant GrowBounds', 'ADBE Grow Bounds', 'Grow Bounds'], d.prefix + 'Room FX');
            if (!gb) { lastWarn.push('fxMissing'); }
            wire(gb, [[['ADBE Grow Bounds-0001', 1], 'Math.max(thisComp.width, thisComp.height);']]);
        }
        var e = rigFx(L, d, 'CC Light Rays', 'Rays FX');
        // the source, in the effect's space (Origin X and Y are shares of the layer's box, Sweep swings it)
        var org = fxSpace(L) + ['var sfR = sourceRectAtTime(time, false);',
            'var sfU = ' + K('Origin X') + ' / 100 + ' + K('Sweep') + ' / 100 * Math.sin(2 * Math.PI * ' + K('Sweep Speed') + ' * (time - inPoint));',
            'var sfO = sfFx([sfR.left + sfR.width * sfU, sfR.top + sfR.height * ' + K('Origin Y') + ' / 100]);', ''].join('\n');
        wire(e, [
            [['CC Light Rays-0001', 1], onOr(d, '', 'Math.max(' + K('Intensity') + ', 0) * (1 - ' + K('Flicker') + ' / 100 * Math.max(0, noise((time - inPoint) * 7.1)))', '0')],
            [['CC Light Rays-0002', 2], org + 'sfO;'],
            // CC Light Rays streams out only what lies within Source Size of its centre: a size in pixels (50 up to
            // 2.1.1) caught two letters of a text, and the rays were two wedges (self check 10). 100% reaches the
            // farthest corner of the layer's box from the source, so every letter shines. Each one streams away
            // from the source: from the middle of a line of text that was sideways only, two smears (self check
            // 11); from a little above it (Origin Y -50%) the rays fan out down from every letter
            [['CC Light Rays-0003', 3], org + ['var sfM = 0, sfI, sfJ, sfQ;',
                'for (sfI = 0; sfI < 2; sfI++) { for (sfJ = 0; sfJ < 2; sfJ++) {',
                '  sfQ = sfFx([sfR.left + sfR.width * sfI, sfR.top + sfR.height * sfJ]);',
                '  sfM = Math.max(sfM, Math.sqrt((sfQ[0] - sfO[0]) * (sfQ[0] - sfO[0]) + (sfQ[1] - sfO[1]) * (sfQ[1] - sfO[1])));',
                '} }',
                'Math.max(sfM * ' + K('Source Size') + ' / 100, 0);'].join('\n')],
            [['CC Light Rays-0004', 4], 'clamp(' + K('Softness') + ', 0, 100);'],
            [['CC Light Rays-0005', 5], 'clamp(' + R('Shape') + ', 1, 2);'],
            [['CC Light Rays-0006', 6], K('Direction') + ';'],
            [['CC Light Rays-0007', 7], '(' + K('Color from Layer') + ' != 0) ? 1 : 0;'],
            [['CC Light Rays-0009', 9], K('Color') + ';']
        ]);
    });

    // ---------------- Lens Flare: a flare on its own layer, added to the frame; it can follow a layer ----------------
    var FLARE_PATH = dd('Still|Drift|Sweep Across|Follow Layer', 'still|drift|sweep|follow');
    creatorTool({
        id: 'lensFlare', title: 'Lens Flare', prefix: 'Lens Flare - ', top: true,
        len: function (p) { return num(p.length, 4); },
        controls: [
            ['lens', 'dd', 'Lens', dd('Zoom 50-300mm|Prime 35mm|Prime 105mm', 'zoom|p35|p105'), 'zoom'],
            ['brightness', 'sl', 'Brightness', rg(0, 300, '%'), 110],
            ['center', 'pt', 'Center', { comp: true }, [576, 270]],
            ['path', 'dd', 'Motion', FLARE_PATH, 'drift'],
            ['follow', 'ly', 'Follow Layer', { pick: true }, 0],
            ['speed', 'sl', 'Speed', rg(0, 4, '', 0.05), 0.5],
            ['flicker', 'sl', 'Flicker', rg(0, 100, '%'), 10],
            ['fadeIn', 'sl', 'Fade In', rg(0, 5, 's', 0.05), 0.4],
            ['mix', 'sl', 'Mix', rg(0, 100, '%'), 100]
        ],
        extra: function (D, p, ctx, targets) {
            var c = ctx.comp, x = {};
            if (!p.center) { x.center = [c.width * 0.3, c.height * 0.25]; }
            if (targets.length) { x.follow = targets[0].index; x.path = 'follow'; }
            return x;
        }
    }, makeSolid('SaaSFlow Lens Flare', [0, 0, 0]), function (D) {
        var d = TOOLS.lensFlare, K = kx(d), R = kr(d);
        try { D.blendingMode = BlendingMode.ADD; } catch (e0) {}
        var e = rigFx(D, d, 'ADBE Lens Flare', 'Flare FX');
        wire(e, [
            [['ADBE Lens Flare-0001', 1], ['var c = ' + K('Center') + ', m = ' + R('Motion') + ', t = time - inPoint, sp = ' + K('Speed') + ';',
                'var w = thisComp.width, h = thisComp.height, u = clamp(t / Math.max(outPoint - inPoint, 0.01), 0, 1);',
                'if (m == 2) { c = [c[0] + Math.sin(t * sp * 1.7) * w * 0.06, c[1] + Math.cos(t * sp * 1.1) * h * 0.04]; }',
                'if (m == 3) { c = [-0.1 * w + u * 1.2 * w, c[1] + Math.sin(u * Math.PI) * -h * 0.08]; }',
                'if (m == 4) { var F = null; try { F = ' + 'effect(' + q(d.prefix + 'Follow Layer') + ')(1); } catch (er) { F = null; }',
                '  if (F != null) { var r = F.sourceRectAtTime(time, false); c = F.toComp([r.left + r.width / 2, r.top + r.height / 2]); } }',
                'fromComp([c[0], c[1]]);'].join('\n')],
            [['ADBE Lens Flare-0002', 2], onOr(d, '', 'Math.max(' + K('Brightness') + ', 0) * (1 - ' + K('Flicker') + ' / 100 * Math.max(0, noise((time - inPoint) * 11)))', '0')],
            [['ADBE Lens Flare-0003', 3], 'clamp(' + R('Lens') + ', 1, 3);']
        ]);
        setExpr(tr(D).property('ADBE Opacity'), 'clamp(' + K('Mix') + ', 0, 100) * clamp((time - inPoint) / Math.max(' + K('Fade In') + ', 0.001), 0, 1);');
    });
