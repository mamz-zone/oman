    // ==================================================================
    // DEPTH: reflections, cast / long / contact shadows, outlines and borders
    // Mirror rigs make a linked copy of the layer right under it (see mirrorLayer): the copy carries the
    // layer's content, masks and effects, so a glow or an animation on the layer shows in its reflection.
    // ==================================================================
    var SIDES = dd('Bottom|Top|Left|Right', 'bottom|top|left|right');

    // the copy D flipped about one edge of the parent's content. cfg holds expression code that reads the
    // parent's controls: side (1-4), gap (px), stretch (%), skew (deg), len (% of the size that shows),
    // soft (% of len that fades), blur (px), op (opacity %), fill / color (0-100 and colour for a flat tint)
    function flipRig(D, def, cfg) {
        var axis = ['var sfR = parent.sourceRectAtTime(time, false), sfSd = clamp(Math.round(' + cfg.side + '), 1, 4);',
            'var sfAx = sfSd == 1 ? sfR.top + sfR.height : (sfSd == 2 ? sfR.top : (sfSd == 3 ? sfR.left : sfR.left + sfR.width));',
            'var sfV = sfSd <= 2, sfFw = (sfSd == 1 || sfSd == 4) ? 1 : -1;'].join('\n');
        // On text and shape layers the copy keeps its plain transform and a Transform effect, the last of its
        // effects, flips it (see flipLast). After Effects 2027 drew nothing of a text copy flipped by a negative
        // layer scale with effects on it (self check 2.0.4), nor of one moved out of the text's own box by a
        // first Transform effect with Fill and Blur after it (2.0.5): those effects worked only inside that box.
        var vec = isVectorLayer(D), t = tr(D);
        if (!vec) {
            setExpr(t.property('ADBE Anchor Point'), axis + '\nvar a = sfV ? [0, sfAx] : [sfAx, 0];\nvalue.length > 2 ? [a[0], a[1], 0] : a;');
            setExpr(t.property('ADBE Position'), axis + '\nvar g = ' + cfg.gap + ';\nvar p = sfV ? [0, sfAx + sfFw * g] : [sfAx + sfFw * g, 0];\nvalue.length > 2 ? [p[0], p[1], 0] : p;');
            setExpr(t.property('ADBE Scale'), axis + '\nvar k = -Math.max(' + cfg.stretch + ', 0.1);\nvar s = sfV ? [100, k] : [k, 100];\nvalue.length > 2 ? [s[0], s[1], 100] : s;');
        }
        setExpr(t.property('ADBE Opacity'), '(' + liveCode('parent.') + ' && ' + onX(def, 'parent.') + ') ? parent.transform.opacity * clamp(' + cfg.op + ', 0, 100) / 100 : 0;');
        // fade: a mask in the copy's own space, opaque at the edge it is flipped about, gone at len
        var m = addMask(D, def.prefix + 'Fade');
        // alone on the copy the fade mask is in Add mode: an Intersect mask with no mask above it can leave
        // nothing at all; after masks the copy carries from the layer it intersects them as before
        var nMasks = 0;
        try { nMasks = D.property('ADBE Mask Parade').numProperties; } catch (eN) { nMasks = 1; }
        if (nMasks <= 1) { try { m.maskMode = MaskMode.ADD; } catch (eM) {} }
        setExpr(m.property('ADBE Mask Shape'), [axis,
            'var sz = sfV ? sfR.height : sfR.width, ln = Math.max(sz * clamp(' + cfg.len + ', 0, 100) / 100, 0.5), F = ln * clamp(' + cfg.soft + ', 0, 100) / 100, B = 2000;',
            'var a0, a1;',
            'if (sfFw > 0) { a0 = sfAx - ln + F / 2; a1 = sfAx + F + B; } else { a0 = sfAx - F - B; a1 = sfAx + ln - F / 2; }',
            'var x0 = sfR.left - B, x1 = sfR.left + sfR.width + B, y0 = sfR.top - B, y1 = sfR.top + sfR.height + B;',
            'if (sfV) { y0 = a0; y1 = a1; } else { x0 = a0; x1 = a1; }',
            'createPath([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [], [], true);'].join('\n'));
        setExpr(m.property('ADBE Mask Feather'), [axis,
            'var sz = sfV ? sfR.height : sfR.width, F = Math.max(sz * clamp(' + cfg.len + ', 0, 100) / 100, 0.5) * clamp(' + cfg.soft + ', 0, 100) / 100;',
            'sfV ? [0, F] : [F, 0];'].join('\n'));
        // lean: a skew about the flip edge. The Transform effect's Skew moves points across its Skew Axis: at
        // axis 0 it shifts them up and down (self check 2.0.7: the cast shadow stood on end as a diagonal), so a
        // copy flipped up or down leans with axis 90 and one flipped sideways with axis 0. A positive skew leans
        // the far end of a bottom copy to the left, as the panel preview draws it. Here the skew
        // comes before the layer's flip, which squashes it by the stretch and turns it over
        if (cfg.skew && !vec) {
            var e = rigFx(D, def, 'ADBE Geometry2', 'Skew FX');
            var piv = fxSpace(D) + axis + '\nsfFx(sfV ? [sfR.left + sfR.width / 2, sfAx] : [sfAx, sfR.top + sfR.height / 2]);';
            wire(e, [[['ADBE Geometry2-0001', 1], piv], [['ADBE Geometry2-0002', 2], piv],
                [['ADBE Geometry2-0005', 6], axis + '\nvar k = Math.max(' + cfg.stretch + ', 0.1) / 100, s = clamp(' + cfg.skew + ', -85, 85) * Math.PI / 180;\n' +
                    'Math.atan((sfV ? -sfFw : sfFw) * k * Math.tan(s)) * 180 / Math.PI;'],
                [['ADBE Geometry2-0006', 7], axis + '\nsfV ? 90 : 0;']]);
        }
        // the flat colour of a shadow or a tinted copy (see tintFx: a wired Fill faded the whole copy)
        if (cfg.fill) { tintFx(D, def, 'Tint FX', cfg.color, cfg.fill); }
        var b = rigFx(D, def, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(b, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + cfg.blur + ', 0);'], [['ADBE Gaussian Blur 2-0003', 3], 0]]);
        if (vec) {
            var fl = rigFx(D, def, 'ADBE Geometry2', 'Flip FX');
            var fp = fxSpace(D) + axis + '\nvar sfMid = sfV ? sfR.left + sfR.width / 2 : sfR.top + sfR.height / 2;\n';
            var kk = axis + '\nvar k = Math.max(' + cfg.stretch + ', 0.1);\n';
            wire(fl, [[['ADBE Geometry2-0001', 1], fp + 'sfFx(sfV ? [sfMid, sfAx] : [sfAx, sfMid]);'],
                [['ADBE Geometry2-0002', 2], fp + 'var g = ' + cfg.gap + ';\nsfFx(sfV ? [sfMid, sfAx + sfFw * g] : [sfAx + sfFw * g, sfMid]);'],
                [['ADBE Geometry2-0011', 3], 0],
                [['ADBE Geometry2-0003', 4], kk + 'sfV ? -k : 100;'], [['ADBE Geometry2-0004', 5], kk + 'sfV ? 100 : -k;'],
                // the lean (see Skew FX above); here the skew comes after the flip's own scale
                [['ADBE Geometry2-0005', 6], cfg.skew ? axis + '\nclamp(' + cfg.skew + ', -85, 85) * (sfV ? sfFw : -sfFw);' : 0],
                [['ADBE Geometry2-0006', 7], axis + '\nsfV ? 90 : 0;'],
                // a mirror across the layer's own edge on a turned layer: the flip, then a turn by twice its angle
                [['ADBE Geometry2-0007', 8], fxSpace(D) + 'var sfA0 = sfFx([0, 0]), sfA1 = sfFx([100, 0]);\nMath.atan2(sfA1[1] - sfA0[1], sfA1[0] - sfA0[0]) * 360 / Math.PI;']]);
        }
        return m;
    }
    // the flip after every other effect of the copy (the layer's own looks, the tint, the blur, water's waves):
    // they work on the copy where the layer is, and the flip moves what they made (self check 2.0.5: the
    // copy showed with only its flip on)
    function flipLast(D, def) {
        var fe = def ? findFx(D, def.prefix + 'Flip FX') : null;
        if (!fe) { return; }
        try { var n = fxGroup(D).numProperties; if (fe.propertyIndex < n) { fe.moveTo(n); } } catch (e) {}
    }
    function mirrorTool(def, tag, suffix, build) {
        def.mirror = true;
        def.helpers = [tag];
        if (!def.stack) { def.stack = 60; }
        layerTool(def, function (L, p, ctx) {
            var D = mirrorLayer(ctx.comp, L, tag, suffix, TOOLS[def.id]);
            build(L, D, p, ctx);
            flipLast(D, TOOLS[def.id] || def);
        });
    }

    // ---------------- Reflection: a full mirror image, a dark shadow-only copy, or a tinted one ----------------
    mirrorTool({
        id: 'reflection', title: 'Reflection', prefix: 'Reflection - ',
        controls: [
            ['mode', 'dd', 'Type', dd('Full Reflection|Shadow Only|Tinted', 'full|shadow|tint'), 'full'],
            ['side', 'dd', 'Side', SIDES, 'bottom'],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 40],
            ['length', 'sl', 'Visible Length', rg(0, 100, '%'), 60],
            ['softness', 'sl', 'Fade Softness', rg(0, 100, '%'), 100],
            ['gap', 'sl', 'Gap', rg(-200, 400, 'px'), 0],
            ['stretch', 'sl', 'Stretch', rg(10, 300, '%'), 100],
            ['skew', 'sl', 'Skew', rg(-70, 70, 'deg', 0.5), 0],
            ['blur', 'sl', 'Blur', rg(0, 100, 'px', 0.5), 2],
            ['color', 'co', 'Color', null, '#000000'],
            ['tint', 'sl', 'Tint Amount', rg(0, 100, '%'), 45]
        ]
    }, 'reflect', 'Reflection', function (L, D) {
        var d = TOOLS.reflection, K = kx(d, 'parent.'), R = kr(d, 'parent.');
        flipRig(D, d, { side: R('Side'), gap: K('Gap'), stretch: K('Stretch'), skew: K('Skew'), len: K('Visible Length'), soft: K('Fade Softness'),
            blur: K('Blur'), op: K('Opacity'), fill: '(' + R('Type') + ' == 2) ? 100 : ((' + R('Type') + ' == 3) ? ' + K('Tint Amount') + ' : 0)', color: K('Color') });
    });

    // ---------------- Water Reflection: a rippling reflection with waves, turbulence and a water tint ----------------
    mirrorTool({
        id: 'waterReflect', title: 'Water Reflection', prefix: 'Water - ',
        controls: [
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 55],
            ['length', 'sl', 'Visible Length', rg(0, 100, '%'), 80],
            ['gap', 'sl', 'Water Line', rg(-200, 400, 'px'), 4],
            ['stretch', 'sl', 'Stretch', rg(10, 300, '%'), 100],
            ['waveHeight', 'sl', 'Wave Height', rg(0, 60, 'px', 0.5), 5],
            ['waveWidth', 'sl', 'Wave Width', rg(4, 400, 'px'), 70],
            ['speed', 'sl', 'Wave Speed', rg(0, 6, '', 0.05), 1.2],
            ['turbulence', 'sl', 'Turbulence', rg(0, 100, '', 0.5), 12],
            ['color', 'co', 'Water Color', null, '#1e3a8a'],
            ['tint', 'sl', 'Water Tint', rg(0, 100, '%'), 30],
            ['blur', 'sl', 'Blur', rg(0, 60, 'px', 0.5), 1.5]
        ]
    }, 'waterReflect', 'Water', function (L, D) {
        var d = TOOLS.waterReflect, K = kx(d, 'parent.');
        flipRig(D, d, { side: '1', gap: K('Water Line'), stretch: K('Stretch'), len: K('Visible Length'), soft: '100', blur: K('Blur'), op: K('Opacity'),
            fill: K('Water Tint'), color: K('Water Color') });
        var w = rigFx(D, d, 'ADBE Wave Warp', 'Waves FX');
        wire(w, [[['ADBE Wave Warp-0001', 1], 1], [['ADBE Wave Warp-0002', 2], 'Math.max(' + K('Wave Height') + ', 0);'],
            [['ADBE Wave Warp-0003', 3], 'Math.max(' + K('Wave Width') + ', 1);'], [['ADBE Wave Warp-0004', 4], 180],
            [['ADBE Wave Warp-0005', 5], K('Wave Speed') + ';'], [['ADBE Wave Warp-0006', 6], 1]]);
        var u = rigFx(D, d, 'ADBE Turbulent Displace', 'Ripple FX');
        wire(u, [[['ADBE Turbulent Displace-0002', 2], 'Math.max(' + K('Turbulence') + ', 0);'], [['ADBE Turbulent Displace-0003', 3], 60],
            [['ADBE Turbulent Displace-0006', 6], '(time - inPoint) * 120 * ' + K('Wave Speed') + ';']]);
    });

    // ---------------- Cast Shadow: the layer's silhouette laid on the floor, leaning away from the light ----------------
    mirrorTool({
        id: 'castShadow', title: 'Cast Shadow', prefix: 'Cast Shadow - ',
        controls: [
            ['angle', 'sl', 'Light Angle', rg(-80, 80, 'deg', 0.5), 40],
            ['length', 'sl', 'Shadow Length', rg(2, 200, '%'), 45],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 55],
            ['fade', 'sl', 'Fade', rg(0, 100, '%'), 85],
            ['blur', 'sl', 'Softness', rg(0, 100, 'px', 0.5), 6],
            ['gap', 'sl', 'Floor Offset', rg(-200, 200, 'px'), 0],
            ['color', 'co', 'Color', null, '#05020c']
        ]
    }, 'castShadow', 'Cast Shadow', function (L, D) {
        var d = TOOLS.castShadow, K = kx(d, 'parent.');
        flipRig(D, d, { side: '1', gap: K('Floor Offset'), stretch: K('Shadow Length'), skew: K('Light Angle'), len: '100', soft: K('Fade'), blur: K('Softness'),
            op: K('Opacity'), fill: '100', color: K('Color') });
    });

    // ---------------- Long Shadow: a flat-design extrusion to the edge of the frame ----------------
    mirrorTool({
        id: 'longShadow', title: 'Long Shadow', prefix: 'Long Shadow - ',
        controls: [
            ['angle', 'an', 'Direction', null, 135],
            ['length', 'sl', 'Length', rg(0, 3000, 'px'), 400],
            ['color', 'co', 'Color', null, '#1b0b3a'],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 70],
            ['blur', 'sl', 'Softness', rg(0, 60, 'px', 0.5), 0]
        ]
    }, 'longShadow', 'Long Shadow', function (L, D) {
        var d = TOOLS.longShadow, K = kx(d, 'parent.');
        setExpr(tr(D).property('ADBE Opacity'), '(' + liveCode('parent.') + ' && ' + onX(d, 'parent.') + ') ? parent.transform.opacity * clamp(' + K('Opacity') + ', 0, 100) / 100 : 0;');
        var f = rigFx(D, d, 'ADBE Fill', 'Fill FX');
        wire(f, [[['ADBE Fill-0002', 3], K('Color') + ';']]);
        // eight drop shadows, each twice as far: 255 steps of a continuous extrusion
        for (var i = 0; i < 8; i++) {
            var s = rigFx(D, d, 'ADBE Drop Shadow', 'Step ' + (i + 1));
            wire(s, [[['ADBE Drop Shadow-0001', 1], K('Color') + ';'], [['ADBE Drop Shadow-0003', 3], K('Direction') + ';'],
                [['ADBE Drop Shadow-0004', 4], 'Math.max(' + K('Length') + ', 0) / 255 * ' + Math.pow(2, i) + ';'], [['ADBE Drop Shadow-0005', 5], 0], [['ADBE Drop Shadow-0006', 6], 0]]);
            wirePct(s, ['ADBE Drop Shadow-0002', 2], '100');
        }
        var b = rigFx(D, d, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(b, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + K('Softness') + ', 0);']]);
    });

    // ---------------- Contact Shadow: a soft pool on the floor that shrinks and fades as the layer lifts ----------------
    layerTool({
        id: 'contactShadow', title: 'Contact Shadow', prefix: 'Contact Shadow - ', helpers: ['contactShadow'], stack: 60,
        controls: [
            ['floor', 'sl', 'Floor Offset', rg(-1000, 1000, 'px'), 12],
            ['width', 'sl', 'Width', rg(5, 300, '%'), 90],
            ['height', 'sl', 'Height', rg(1, 300, 'px'), 26],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 45],
            ['blur', 'sl', 'Softness', rg(0, 200, 'px'), 22],
            ['falloff', 'sl', 'Lift Falloff', rg(0, 100, '%'), 50],
            ['color', 'co', 'Color', null, '#05020c']
        ]
    }, function (L, p, ctx) {
        var d = TOOLS.contactShadow, c = ctx.comp, K = kx(d, 'sfT.');
        // the floor: where the layer's bottom is at the playhead when the rig is applied, moved by Floor Offset
        var base = 0;
        try { var r0 = L.sourceRectAtTime(c.time, false); base = Math.round(layerToComp(L, [r0.left + r0.width / 2, r0.top + r0.height])[1] * 100) / 100; } catch (eB) {}
        var S = newShapeLayer(c, L.name + ' Contact Shadow');
        try { S.moveAfter(L); } catch (e0) {}
        mark(S, 'contactShadow');
        addLink(S, L);
        coverSpan(c, S, [L]);
        addShapeGroup(S, [], 'Pool');
        addShapeItem(S, ['Pool'], 'ADBE Vector Shape - Ellipse', 'Ellipse');
        addShapeItem(S, ['Pool'], 'ADBE Vector Graphic - Fill', 'Fill');
        // found again after both are added (adding a shape item invalidates the ones before it)
        var el = findByName(contentsAt(S, ['Pool']), 'Ellipse'), fl = findByName(contentsAt(S, ['Pool']), 'Fill');
        var T0 = 'var sfT = effect("SaaSFlow Link")(1);\nvar sfR = sfT.sourceRectAtTime(time, false);\n';
        var geo = T0 + [
            'var sfB = sfT.toComp([sfR.left + sfR.width / 2, sfR.top + sfR.height]), sfL = sfT.toComp([sfR.left, sfR.top + sfR.height]), sfRt = sfT.toComp([sfR.left + sfR.width, sfR.top + sfR.height]);',
            'var sfW = Math.max(Math.abs(sfRt[0] - sfL[0]), 1), sfFy = ' + base + ' + ' + K('Floor Offset') + ';',
            'var sfLift = Math.max(sfFy - sfB[1], 0), sfK = 1 / (1 + sfLift / Math.max(sfW, 1) * clamp(' + K('Lift Falloff') + ', 0, 100) / 25);'].join('\n');
        setExpr(el.property('ADBE Vector Ellipse Size'), geo + '\n[sfW * ' + K('Width') + ' / 100 * (0.45 + 0.55 * sfK), Math.max(' + K('Height') + ', 0.5) * (0.6 + 0.4 * sfK)];');
        setExpr(fl.property('ADBE Vector Fill Color'), T0 + K('Color') + ';');
        setExpr(tr(S).property('ADBE Position'), geo + '\n[sfB[0], sfFy];');
        setExpr(tr(S).property('ADBE Opacity'), geo + '\n(' + liveCode('sfT.') + ' && ' + onX(d, 'sfT.') + ') ? sfT.transform.opacity / 100 * clamp(' + K('Opacity') + ', 0, 100) * sfK : 0;');
        var b = rigFx(S, d, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(b, [[['ADBE Gaussian Blur 2-0001', 1], T0 + 'Math.max(' + K('Softness') + ', 0);']]);
    });

    // ---------------- Outline: a solid or glowing border around the layer's shape ----------------
    mirrorTool({
        id: 'outline', title: 'Outline', prefix: 'Outline - ', stack: 60,
        controls: [
            ['width', 'sl', 'Width', rg(0, 100, 'px', 0.5), 6],
            ['color', 'co', 'Color', null, '#c084fc'],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 100],
            ['softness', 'sl', 'Softness', rg(0, 50, 'px', 0.5), 0.5],
            ['glow', 'sl', 'Glow', rg(0, 500, '%'), 0],
            ['glowSize', 'sl', 'Glow Size', rg(0, 400, 'px', 1), 0],
            ['pulse', 'sl', 'Pulse', rg(0, 100, '%'), 0],
            ['pulseSpeed', 'sl', 'Pulse Speed', rg(0, 8, 'Hz', 0.1), 1]
        ]
    }, 'outline', 'Outline', function (L, D) {
        var d = TOOLS.outline, K = kx(d, 'parent.');
        setExpr(tr(D).property('ADBE Opacity'), '(' + liveCode('parent.') + ' && ' + onX(d, 'parent.') + ') ? parent.transform.opacity * clamp(' + K('Opacity') + ', 0, 100) / 100 : 0;');
        var pu = 'var sfP = 1 + ' + K('Pulse') + ' / 100 * Math.sin(2 * Math.PI * ' + K('Pulse Speed') + ' * (time - inPoint));';
        // Minimax: Operation 2 = Maximum; Channel 2 = Alpha and Color (1 = Color grows no alpha, so no border)
        var m = rigFx(D, d, 'ADBE Minimax', 'Grow FX');
        wire(m, [[['ADBE Minimax-0001', 1], 2], [['ADBE Minimax-0002', 2], pu + '\nMath.max(' + K('Width') + ' * sfP, 0);'], [['ADBE Minimax-0003', 3], 2],
            [['ADBE Minimax-0004', 4], 1], [['ADBE Minimax-0005', 5], 1]]);
        var f = rigFx(D, d, 'ADBE Fill', 'Fill FX');
        wire(f, [[['ADBE Fill-0002', 3], K('Color') + ';']]);
        var b = rigFx(D, d, 'ADBE Gaussian Blur 2', 'Soften FX');
        wire(b, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + K('Softness') + ', 0);'], [['ADBE Gaussian Blur 2-0003', 3], 0]]);
        var g = rigFx(D, d, 'ADBE Glo2', 'Glow FX');
        // glow from the border's alpha, so any colour glows; Glow Size 0 = sized from the width; twice as strong as
        // the plain Glow effect at the same percent
        wire(g, [[['ADBE Glo2-0001', 1], 1],
            [['ADBE Glo2-0003', 3], glowRad(pu, '(' + K('Glow Size') + ' > 0) ? ' + K('Glow Size') + ' : Math.max(' + K('Width') + ' * 4, 16)', 'Math.max(' + K('Glow') + ', 0) * sfP')],
            [['ADBE Glo2-0004', 4], pu + '\nMath.max(' + K('Glow') + ', 0) / 100 * 2 * sfP;'],
            [['ADBE Glo2-0005', 5], 1], [['ADBE Glo2-0007', 7], 2], [['ADBE Glo2-0012', 12], K('Color') + ';'], [['ADBE Glo2-0013', 13], K('Color') + ';']]);
        wirePct(g, ['ADBE Glo2-0002', 2], '8');
    });

    // ---------------- Dashed Border: marching-ants rounded border that draws itself on ----------------
    layerTool({
        id: 'dashedBorder', title: 'Dashed Border', prefix: 'Dashed Border - ', helpers: ['dashedBorder'], stack: 60, hasStart: true,
        controls: [
            ['padding', 'sl', 'Padding', rg(-50, 200, 'px'), 18],
            ['roundness', 'sl', 'Roundness', rg(0, 300, 'px'), 18],
            ['width', 'sl', 'Width', rg(0.5, 40, 'px', 0.5), 3],
            ['color', 'co', 'Color', null, '#c084fc'],
            ['dash', 'sl', 'Dash', rg(0, 200, 'px'), 14],
            ['gap', 'sl', 'Gap', rg(0, 200, 'px'), 10],
            ['speed', 'sl', 'March Speed', rg(-400, 400, 'px/s'), 40],
            ['drawOn', 'cb', 'Draw On', null, true],
            ['drawTime', 'sl', 'Draw Time', rg(0.05, 5, 's', 0.05), 0.9],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    }, function (L, p, ctx) {
        var d = TOOLS.dashedBorder, c = ctx.comp, K = kx(d, 'parent.');
        var S = newChildShape(c, L, L.name + ' Border', false);
        mark(S, 'dashedBorder');
        addShapeGroup(S, [], 'Border');
        var rc = addShapeItem(S, ['Border'], 'ADBE Vector Shape - Rect', 'Box');
        var rect = 'var sfR = parent.sourceRectAtTime(time, false), sfPd = ' + K('Padding') + ';\n';
        setExpr(rc.property('ADBE Vector Rect Size'), rect + '[Math.max(sfR.width + 2 * sfPd, 1), Math.max(sfR.height + 2 * sfPd, 1)];');
        setExpr(rc.property('ADBE Vector Rect Position'), rect + '[sfR.left + sfR.width / 2, sfR.top + sfR.height / 2];');
        setExpr(rc.property('ADBE Vector Rect Roundness'), 'Math.max(' + K('Roundness') + ', 0);');
        var st = addShapeItem(S, ['Border'], 'ADBE Vector Graphic - Stroke', 'Stroke');
        setExpr(st.property('ADBE Vector Stroke Color'), K('Color') + ';');
        setExpr(st.property('ADBE Vector Stroke Width'), 'Math.max(' + K('Width') + ', 0);');
        // dashes: every addProperty invalidates the stroke, so it is found again each time
        var strokeOf = function () { return findByName(contentsAt(S, ['Border']), 'Stroke'); };
        var dashes = function () { return strokeOf().property('ADBE Vector Stroke Dashes'); };
        try {
            dashes().addProperty('ADBE Vector Stroke Dash 1');
            dashes().addProperty('ADBE Vector Stroke Gap 1');
            dashes().addProperty('ADBE Vector Stroke Offset');
            setExpr(dashes().property('ADBE Vector Stroke Dash 1'), 'Math.max(' + K('Dash') + ', 0.1);');
            setExpr(dashes().property('ADBE Vector Stroke Gap 1'), 'Math.max(' + K('Gap') + ', 0);');
            setExpr(dashes().property('ADBE Vector Stroke Offset'), '-' + K('March Speed') + ' * (time - parent.inPoint);');
        } catch (eD) {}
        var tm = addShapeItem(S, ['Border'], 'ADBE Vector Filter - Trim', 'Trim');
        setExpr(tm.property('ADBE Vector Trim End'), [X_EASE, 'if (' + K('Draw On') + ' == 0) { 100; } else {',
            'var u = clamp((time - parent.inPoint - ' + K('Start') + ') / Math.max(' + K('Draw Time') + ', 0.01), 0, 1);',
            '100 * sfE(u, Math.round(' + K('Easing') + ')); }'].join('\n'));
        setExpr(tr(S).property('ADBE Opacity'), '(' + liveCode('parent.') + ' && ' + onX(d, 'parent.') + ') ? 100 : 0;');
    });
