    // ==================================================================
    // GLASS & MATERIALS
    // ==================================================================

    // a colour literal for expressions
    function rgbLit(hex) { var c = hexToRgb(hex); return '[' + r4(c[0]) + ', ' + r4(c[1]) + ', ' + r4(c[2]) + ', 1]'; }
    function r4(v) { return Math.round(v * 10000) / 10000; }
    // drop every effect of D that is not a control (a linked copy that should carry only the layer's shape)
    function stripLooks(D) {
        var g = fxGroup(D);
        for (var i = g.numProperties; i >= 1; i--) {
            var e = g.property(i);
            try { if (e && !isCtrlMN(e.matchName)) { e.remove(); } } catch (err) {}
        }
    }
    // the layer as seen in the comp (3D layers through the camera): centre, width and height, in comp px
    var X_SEEN = ['var sfR = sfT.sourceRectAtTime(time, false);',
        'var sfC = sfT.toComp([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);',
        'var sfW = length(sfT.toComp([sfR.left, sfR.top + sfR.height / 2]), sfT.toComp([sfR.left + sfR.width, sfR.top + sfR.height / 2]));',
        'var sfH = length(sfT.toComp([sfR.left + sfR.width / 2, sfR.top]), sfT.toComp([sfR.left + sfR.width / 2, sfR.top + sfR.height]));'].join('\n');

    // ---------------- Liquid Glass: the layer becomes refracting glass with lit edges ----------------
    // A linked copy of the layer (the surface) draws the lit rims and the gloss in Screen mode over an
    // adjustment layer right under it (the body), which refracts, frosts, tints and splits what is behind,
    // inside a hidden plain copy of the layer (its matte). All follow the layer in 3D (the matte is the layer
    // as the camera sees it). The layer itself fades while the rig is on and comes back when it is switched
    // off or removed.
    MIRROR_TAGS.liquidGlass = 'liquidGlass';
    layerTool({
        id: 'liquidGlass', title: 'Liquid Glass', prefix: 'Liquid Glass - ', helpers: ['liquidGlass', 'liquidGlassFx', 'liquidGlassMatte'], stack: 30, mirror: true,
        controls: [
            ['refraction', 'sl', 'Refraction', rg(0, 100, '%'), 45],
            ['lens', 'dd', 'Lens', dd('Convex|Concave', 'convex|concave'), 'convex'],
            ['lensSize', 'sl', 'Lens Size', rg(20, 300, '%'), 110],
            ['frost', 'sl', 'Frost', rg(0, 200, 'px', 0.5), 10],
            ['dispersion', 'sl', 'Dispersion', rg(0, 60, 'px', 0.5), 6],
            ['tint', 'co', 'Tint', null, '#ffffff'],
            ['tintAmount', 'sl', 'Tint Amount', rg(0, 100, '%'), 18],
            ['show', 'sl', 'Layer Through Glass', rg(0, 100, '%'), 30],
            ['brightness', 'sl', 'Brightness', rg(-100, 100, ''), 8],
            ['edgeLight', 'sl', 'Edge Light', rg(0, 300, '%'), 120],
            ['edgeWidth', 'sl', 'Edge Width', rg(0, 60, 'px', 0.5), 5],
            ['backRim', 'sl', 'Back Rim', rg(0, 100, '%'), 35],
            ['lightAngle', 'an', 'Light Angle', null, -45],
            ['edgeColor', 'co', 'Light Color', null, '#ffffff'],
            ['edgeSoft', 'sl', 'Edge Softness', rg(0, 20, 'px', 0.1), 1],
            ['gloss', 'sl', 'Gloss', rg(0, 100, '%'), 30],
            ['glossWidth', 'sl', 'Gloss Width', rg(2, 400, 'px'), 70],
            ['glossPos', 'sl', 'Gloss Position', rg(-100, 100, '%'), -30],
            ['glossSweep', 'sl', 'Gloss Sweep', rg(0, 3, '/s', 0.05), 0],
            ['liquid', 'sl', 'Liquid', rg(0, 100, '%'), 0],
            ['liquidSize', 'sl', 'Liquid Size', rg(10, 600, 'px'), 140],
            ['liquidSpeed', 'sl', 'Liquid Speed', rg(0, 5, '', 0.05), 0.6]
        ]
    }, function (L, p, ctx) {
        var d = TOOLS.liquidGlass, c = ctx.comp, KP = kx(d, 'parent.'), K = kx(d, 'sfT.');
        // the surface: L's shape only, lit rims in Screen mode
        var E = mirrorLayer(c, L, 'liquidGlass', 'Glass Surface', d);
        stripLooks(E);
        try { E.moveBefore(L); } catch (e0) {}
        try { E.enabled = true; } catch (e1) {}
        try { E.blendingMode = BlendingMode.SCREEN; } catch (e2) {}
        var on = '(' + liveCode('parent.') + ' && ' + onX(d, 'parent.') + ')';
        setExpr(tr(E).property('ADBE Opacity'), on + ' ? parent.transform.opacity : 0;');
        var base = rigFx(E, d, 'ADBE Fill', 'Surface FX');
        wire(base, [[['ADBE Fill-0002', 3], [0, 0, 0, 1]]]);
        var b1 = rigFx(E, d, 'ADBE Bevel Alpha', 'Edge Light FX');
        wire(b1, [[['ADBE Bevel Alpha-0001', 1], 'Math.max(' + KP('Edge Width') + ', 0);'], [['ADBE Bevel Alpha-0002', 2], KP('Light Angle') + ';'],
            [['ADBE Bevel Alpha-0003', 3], KP('Light Color') + ';']]);
        wirePct(b1, ['ADBE Bevel Alpha-0004', 4], 'clamp(' + KP('Edge Light') + ', 0, 100)');
        var b2 = rigFx(E, d, 'ADBE Bevel Alpha', 'Back Rim FX');
        wire(b2, [[['ADBE Bevel Alpha-0001', 1], 'Math.max(' + KP('Edge Width') + ' * 0.6, 0);'], [['ADBE Bevel Alpha-0002', 2], KP('Light Angle') + ' + 180;'],
            [['ADBE Bevel Alpha-0003', 3], KP('Light Color') + ';']]);
        wirePct(b2, ['ADBE Bevel Alpha-0004', 4], 'clamp(' + KP('Edge Light') + ' * ' + KP('Back Rim') + ' / 100, 0, 100)');
        // the gloss: a light band across the surface (lit in Screen mode like the rims). It was on the body
        // until 2.0.5, where After Effects 2027 left the glass empty (self check: the body erased what was under
        // the letters); its Light Reception stays After Effects' own default
        var gs = rigFx(E, d, 'CC Light Sweep', 'Gloss FX');
        var gp = fxSpace(E) + 'var sfR = parent.sourceRectAtTime(time, false), sfA = ' + KP('Light Angle') + ' * Math.PI / 180, sfS = ' + KP('Gloss Sweep') + ';\n' +
            'var sfU = sfS > 0 ? ((time - parent.inPoint) * sfS % 1) * 2.4 - 1.2 : ' + KP('Gloss Position') + ' / 100;\n';
        wire(gs, [
            [['CC Light Sweep-0001', 1], gp + 'sfFx([sfR.left + sfR.width / 2 + Math.cos(sfA) * sfU * sfR.width / 2, sfR.top + sfR.height / 2 + Math.sin(sfA) * sfU * sfR.height / 2]);'],
            [['CC Light Sweep-0002', 2], KP('Light Angle') + ' + 90;'],
            [['CC Light Sweep-0003', 3], 2],
            [['CC Light Sweep-0004', 4], 'Math.max(' + KP('Gloss Width') + ', 1);'],
            [['CC Light Sweep-0005', 5], 'clamp(' + KP('Gloss') + ', 0, 100);'],
            [['CC Light Sweep-0006', 6], 0],
            [['CC Light Sweep-0008', 8], KP('Light Color') + ';']
        ]);
        var sb = rigFx(E, d, 'ADBE Gaussian Blur 2', 'Edge Soft FX');
        wire(sb, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + KP('Edge Softness') + ', 0);']]);
        var gl = rigFx(E, d, 'ADBE Glo2', 'Edge Bloom FX');
        wire(gl, [[['ADBE Glo2-0003', 3], glowRad('', 'Math.max(' + KP('Edge Width') + ' * 3, 4)', 'Math.max(' + KP('Edge Light') + ' - 100, 0)')], [['ADBE Glo2-0004', 4], 'Math.max(' + KP('Edge Light') + ' - 100, 0) / 100 * 1.5;'],
            [['ADBE Glo2-0007', 7], 2], [['ADBE Glo2-0012', 12], KP('Light Color') + ';'], [['ADBE Glo2-0013', 13], KP('Light Color') + ';']]);
        wirePct(gl, ['ADBE Glo2-0002', 2], '30');

        // the body: an adjustment layer under the surface, matted by it
        var A = newCompSolid(c, L.name + ' Glass', [0, 0, 0], true);
        try { A.moveBefore(L); } catch (e3) {}
        coverSpan(c, A, [L]);
        mark(A, 'liquidGlassFx');
        addLink(A, L);
        // the body's matte is a hidden plain copy of the layer, not the surface: a layer used as a track matte
        // lost its Screen mode in After Effects 2027 (self check 2.0.4: black letters over a backdrop)
        var matted = false;
        if (A.setTrackMatte) {
            var M = mirrorLayer(c, L, 'liquidGlassMatte', 'Glass Matte', d);
            stripLooks(M);
            try { M.moveBefore(A); } catch (eM0) {}
            setExpr(tr(M).property('ADBE Opacity'), on + ' ? 100 : 0;');
            try { A.setTrackMatte(M, TrackMatteType.ALPHA); matted = true; } catch (e4) {}
            try { M.enabled = false; } catch (eM1) {}
            if (!matted) { try { M.remove(); } catch (eM2) {} }
        }
        if (!matted) { try { A.setTrackMatte(E, TrackMatteType.ALPHA); matted = true; } catch (e4b) {} }
        if (!matted) { try { A.trackMatteType = TrackMatteType.ALPHA; matted = true; } catch (e5) {} }
        try { E.enabled = true; } catch (e6) {}
        try { E.blendingMode = BlendingMode.SCREEN; } catch (e7) {}
        if (!matted) { lastWarn.push('noMatte'); }
        var T0 = 'var sfT = effect("SaaSFlow Link")(1);\n';
        var onA = '(' + liveCode('sfT.') + ' && ' + onX(d, 'sfT.') + ')';
        setExpr(tr(A).property('ADBE Opacity'), T0 + onA + ' ? sfT.transform.opacity : 0;');
        var G = T0 + X_SEEN + '\n';
        var bu = rigFx(A, d, 'ADBE Bulge', 'Refract FX');
        wire(bu, [
            [['ADBE Bulge-0001', 1], G + 'Math.max(sfW / 2 * ' + K('Lens Size') + ' / 100, 1);'],
            [['ADBE Bulge-0002', 2], G + 'Math.max(sfH / 2 * ' + K('Lens Size') + ' / 100, 1);'],
            [['ADBE Bulge-0003', 3], G + '[sfC[0], sfC[1]];'],
            [['ADBE Bulge-0004', 4], T0 + onA + ' ? (Math.round(' + K('Lens') + ') == 2 ? -1 : 1) * clamp(' + K('Refraction') + ', 0, 100) / 100 * 2.2 : 0;'],
            [['ADBE Bulge-0005', 5], G + 'Math.min(sfW, sfH) * 0.18;'],
            [['ADBE Bulge-0006', 6], 2]
        ]);
        var lq = rigFx(A, d, 'ADBE Turbulent Displace', 'Liquid FX');
        wire(lq, [
            [['ADBE Turbulent Displace-0002', 2], T0 + onA + ' ? clamp(' + K('Liquid') + ', 0, 100) * 0.5 : 0;'],
            [['ADBE Turbulent Displace-0003', 3], T0 + 'Math.max(' + K('Liquid Size') + ', 2);'],
            [['ADBE Turbulent Displace-0005', 5], 2],
            [['ADBE Turbulent Displace-0006', 6], T0 + '(time - sfT.inPoint) * ' + K('Liquid Speed') + ' * 120;']
        ]);
        var fr = rigFx(A, d, 'ADBE Gaussian Blur 2', 'Frost FX');
        wire(fr, [[['ADBE Gaussian Blur 2-0001', 1], T0 + onA + ' ? Math.max(' + K('Frost') + ', 0) : 0;'], [['ADBE Gaussian Blur 2-0003', 3], 1]]);
        var ds = rigFx(A, d, 'ADBE Channel Blur', 'Dispersion FX');
        wire(ds, [[['ADBE Channel Blur-0001', 1], T0 + onA + ' ? Math.max(' + K('Dispersion') + ', 0) : 0;'],
            [['ADBE Channel Blur-0002', 2], T0 + onA + ' ? Math.max(' + K('Dispersion') + ', 0) * 0.45 : 0;'], [['ADBE Channel Blur-0005', 5], 1]]);
        // the glass colour: Tint, not a Fill at the tint amount, whose Opacity cut the letters out of the comp
        // on this adjustment layer (self check 2.0.6: black letters over the backdrop)
        tintFx(A, d, 'Tint FX', K('Tint'), onA + ' ? ' + K('Tint Amount') + ' : 0', T0);
        var br = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Light FX');
        wire(br, [[['ADBE Brightness & Contrast 2-0001', 1], T0 + onA + ' ? ' + K('Brightness') + ' : 0;']]);
        // the layer itself fades to Layer Through Glass while the glass is on (an effect, so its own opacity still
        // drives the glass): seen through the body, refracted and frosted, so the glass reads even over a flat
        // background, and on thin text
        var hide = rigFx(L, d, 'ADBE Geometry2', 'Hide FX');
        wirePct(hide, ['ADBE Geometry2-0008', 8], onX(d) + ' ? clamp(' + kx(d)('Layer Through Glass') + ', 0, 100) : 100');
    });

    // ---------------- Chrome: polished metal (chrome, gold, rose gold, silver, copper) ----------------
    var METALS = {
        chrome: ['#f8fafc', '#cbd5e1', '#1e293b', '#94a3b8', '#e2e8f0'],
        gold: ['#fff7d6', '#f5c542', '#7a4a06', '#d99a1e', '#ffe9a3'],
        rose: ['#fff1ee', '#f4b6a6', '#7c3a2d', '#d98e7a', '#ffd9cf'],
        silver: ['#ffffff', '#d4d4d8', '#52525b', '#a1a1aa', '#f4f4f5'],
        copper: ['#ffe4d1', '#e9925b', '#5a2410', '#c56a37', '#ffc9a3']
    };
    var METAL_ORDER = ['chrome', 'gold', 'rose', 'silver', 'copper'];
    // expression: the palette (5 colours, top to bottom) of the chosen metal; custom mixes Light and Dark
    function metalPalette(K, R) {
        var rows = [];
        for (var i = 0; i < METAL_ORDER.length; i++) {
            var m = METALS[METAL_ORDER[i]], cols = [];
            for (var k = 0; k < 5; k++) { cols.push(rgbLit(m[k])); }
            rows.push('[' + cols.join(', ') + ']');
        }
        return ['var sfM = Math.round(' + R('Metal') + '), sfPal = [' + rows.join(',\n') + '];',
            'var sfLa = ' + K('Light Color') + ', sfDk = ' + K('Dark Color') + ';',
            'function sfMix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]; }',
            'var sfP = sfM >= 1 && sfM <= ' + METAL_ORDER.length + ' ? sfPal[sfM - 1] : [sfLa, sfMix(sfLa, sfDk, 0.35), sfDk, sfMix(sfLa, sfDk, 0.55), sfMix(sfLa, sfDk, 0.15)];'].join('\n');
    }
    layerTool({
        id: 'chrome', title: 'Chrome', prefix: 'Chrome - ', stack: 25,
        controls: [
            ['metal', 'dd', 'Metal', dd('Chrome|Gold|Rose Gold|Silver|Copper|Custom', 'chrome|gold|rose|silver|copper|custom'), 'chrome'],
            ['colorA', 'co', 'Light Color', null, '#f8fafc'],
            ['colorB', 'co', 'Dark Color', null, '#1e293b'],
            ['horizon', 'sl', 'Horizon', rg(10, 90, '%'), 52],
            ['bands', 'sl', 'Band Size', rg(20, 300, '%'), 100],
            ['bevel', 'sl', 'Bevel', rg(0, 60, 'px', 0.5), 5],
            ['lightAngle', 'an', 'Light Angle', null, -50],
            ['bevelLight', 'sl', 'Bevel Light', rg(0, 100, '%'), 60],
            ['shine', 'sl', 'Shine', rg(0, 100, '%'), 55],
            ['shineWidth', 'sl', 'Shine Width', rg(2, 400, 'px'), 40],
            ['shineSpeed', 'sl', 'Shine Speed', rg(0, 3, '/s', 0.05), 0.35],
            ['contrast', 'sl', 'Contrast', rg(-50, 100, ''), 15]
        ]
    }, function (L) {
        var d = TOOLS.chrome, K = kx(d), R = kr(d);
        var rect = fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfMid = sfR.top + sfR.height * ' + K('Horizon') + ' / 100, sfSp = sfR.height * Math.max(' + K('Band Size') + ', 5) / 200;\n';
        var ramp = rigFx(L, d, 'ADBE Ramp', 'Ramp FX');
        wire(ramp, [[['ADBE Ramp-0001', 1], rect + 'sfFx([sfR.left + sfR.width / 2, sfMid - sfSp]);'], [['ADBE Ramp-0002', 2], [0, 0, 0, 1]],
            [['ADBE Ramp-0003', 3], rect + 'sfFx([sfR.left + sfR.width / 2, sfMid + sfSp]);'], [['ADBE Ramp-0004', 4], [1, 1, 1, 1]], [['ADBE Ramp-0005', 5], 1]]);
        wirePct(ramp, ['ADBE Ramp-0007', 7], onX(d) + ' ? 0 : 100');
        var tn = rigFx(L, d, 'CC Toner', 'Metal FX');
        var pal = metalPalette(K, R) + '\n';
        // CC Toner (Pentone) maps dark to light: shadows, darktones, midtones, brights, highlights
        wire(tn, [[TN.tones, TN_PENTONE], [TN.sh, pal + 'sfP[0];'], [TN.dk, pal + 'sfP[1];'], [TN.mid, pal + 'sfP[2];'],
            [TN.br, pal + 'sfP[3];'], [TN.hi, pal + 'sfP[4];']]);
        wirePct(tn, TN.blend, onX(d) + ' ? 0 : 100');
        // the ramp fills the whole layer buffer (the whole comp for text and shapes): back to the layer's shape
        selfMatte(L, d, 'Shape FX');
        var bv = rigFx(L, d, 'ADBE Bevel Alpha', 'Bevel FX');
        wire(bv, [[['ADBE Bevel Alpha-0001', 1], onX(d) + ' ? Math.max(' + K('Bevel') + ', 0) : 0;'], [['ADBE Bevel Alpha-0002', 2], K('Light Angle') + ';']]);
        wirePct(bv, ['ADBE Bevel Alpha-0004', 4], onX(d) + ' ? clamp(' + K('Bevel Light') + ', 0, 100) : 0');
        var sw = rigFx(L, d, 'CC Light Sweep', 'Shine FX');
        wire(sw, [
            [['CC Light Sweep-0001', 1], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false), sfS = ' + K('Shine Speed') + ';\nvar sfU = sfS > 0 ? ((time - inPoint) * sfS % 1) * 1.6 - 0.3 : 0.3;\nsfFx([sfR.left + sfR.width * sfU, sfR.top + sfR.height / 2]);'],
            [['CC Light Sweep-0002', 2], K('Light Angle') + ' + 90;'], [['CC Light Sweep-0003', 3], 2],
            [['CC Light Sweep-0004', 4], 'Math.max(' + K('Shine Width') + ', 1);'],
            [['CC Light Sweep-0005', 5], onX(d) + ' ? clamp(' + K('Shine') + ', 0, 100) : 0;'],
            [['CC Light Sweep-0006', 6], 0]
        ]);
        var bc = rigFx(L, d, 'ADBE Brightness & Contrast 2', 'Contrast FX');
        wire(bc, [[['ADBE Brightness & Contrast 2-0002', 2], onX(d) + ' ? ' + K('Contrast') + ' : 0;']]);
    });
