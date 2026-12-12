    // ==================================================================
    // APPEARANCE
    // ==================================================================

    // ---------------- Glass ----------------
    // rounded rectangle around the target's content, in the target's layer space
    function glassRectCode(tl) {
        return [
            'var r = ' + tl + '.sourceRectAtTime(time, false);',
            'var pad = ' + tl + '.effect("Glass - Padding")(1).value;',
            'var x0 = r.left - pad, y0 = r.top - pad, x1 = r.left + r.width + pad, y1 = r.top + r.height + pad;',
            'if (x1 < x0) { var sw = x0; x0 = x1; x1 = sw; }',
            'if (y1 < y0) { var sh = y0; y0 = y1; y1 = sh; }',
            'var rr = Math.max(0, Math.min(' + tl + '.effect("Glass - Roundness")(1).value, (x1 - x0) / 2, (y1 - y0) / 2));',
            'var k = rr * 0.5523;',
            'var P = [[x0 + rr, y0], [x1 - rr, y0], [x1, y0 + rr], [x1, y1 - rr], [x1 - rr, y1], [x0 + rr, y1], [x0, y1 - rr], [x0, y0 + rr]];',
            'var I = [[-k, 0], [0, 0], [0, -k], [0, 0], [k, 0], [0, 0], [0, k], [0, 0]];',
            'var O = [[0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0], [0, 0], [0, -k]];'].join('\n');
    }
    function glassShapePath() {
        return [glassRectCode('parent'), 'createPath(P, I, O, true);'].join('\n');
    }
    function glassMaskPath() {
        return ['var sfT = null;',
            'try { sfT = effect("SaaSFlow Link")(1); } catch (sfErr) { sfT = null; }',
            'var sfRes = null;',
            'if (sfT == null) { sfRes = createPath([[-20, -20], [-19, -20], [-19, -19]], [], [], true); }',
            'else {',
            glassRectCode('sfT'),
            '  var V = [], VI = [], VO = [];',
            '  for (var i = 0; i < 8; i++) {',
            '    var a = fromComp(sfT.toComp(P[i]));',
            '    var bi = fromComp(sfT.toComp([P[i][0] + I[i][0], P[i][1] + I[i][1]]));',
            '    var bo = fromComp(sfT.toComp([P[i][0] + O[i][0], P[i][1] + O[i][1]]));',
            '    V.push([a[0], a[1]]); VI.push([bi[0] - a[0], bi[1] - a[1]]); VO.push([bo[0] - a[0], bo[1] - a[1]]);',
            '  }',
            '  sfRes = createPath(V, VI, VO, true);',
            '}',
            'sfRes;'].join('\n');
    }
    function glassOn(tl) { return '(' + tl + '.effect(' + q(HDR + 'Glass') + ')(1).value != 0)'; }
    function buildGlass(c, L) {
        // frosted background: adjustment layer under the target, masked to the card
        var B = newCompSolid(c, 'SaaSFlow Glass Blur', [0, 0, 0], true);
        B.moveAfter(L);
        coverSpan(c, B, [L]);
        mark(B, 'glassBlur');
        addLink(B, L);
        var m = addMask(B, 'Glass Shape');
        try { m.maskMode = MaskMode.ADD; } catch (e0) {}
        setExpr(m.property('ADBE Mask Shape'), glassMaskPath());
        var gb = addFx(B, 'ADBE Gaussian Blur 2', 'Glass Blur FX');
        setParam(gb, ['ADBE Gaussian Blur 2-0003', 3], 1);
        setExpr(fxParam(gb, ['ADBE Gaussian Blur 2-0001', 1]),
            'var sfT = effect("SaaSFlow Link")(1);\n' + glassOn('sfT') + ' ? Math.max(sfT.effect("Glass - Blur")(1).value, 0) : 0;');
        setExpr(tr(B).property('ADBE Opacity'), 'var sfT = effect("SaaSFlow Link")(1);\n(' + liveCode('sfT.') + ' && ' + glassOn('sfT') + ') ? sfT.transform.opacity : 0;');
        try { B.shy = true; } catch (e1) {}
        // tint + border: shape layer just under the target, sharing its layer space
        var S = newChildShape(c, L, 'SaaSFlow Glass', true);
        mark(S, 'glassShape');
        addShapeGroup(S, [], 'Glass');
        var path = addShapeItem(S, ['Glass'], 'ADBE Vector Shape - Group', 'Glass Path');
        setExpr(path.property('ADBE Vector Shape'), glassShapePath());
        var st = addShapeItem(S, ['Glass'], 'ADBE Vector Graphic - Stroke', 'Glass Border');
        setExpr(st.property('ADBE Vector Stroke Color'), 'parent.effect("Glass - Border Color")(1).value;');
        setExpr(st.property('ADBE Vector Stroke Opacity'), 'clamp(parent.effect("Glass - Border")(1).value, 0, 100);');
        setExpr(st.property('ADBE Vector Stroke Width'), 'Math.max(parent.effect("Glass - Border Width")(1).value, 0);');
        var fl = addShapeItem(S, ['Glass'], 'ADBE Vector Graphic - Fill', 'Glass Tint');
        setExpr(fl.property('ADBE Vector Fill Color'), 'parent.effect("Glass - Tint")(1).value;');
        setExpr(fl.property('ADBE Vector Fill Opacity'), 'clamp(parent.effect("Glass - Tint Opacity")(1).value, 0, 100);');
        setExpr(tr(S).property('ADBE Opacity'), '(' + liveCode('parent.') + ' && ' + glassOn('parent') + ') ? parent.transform.opacity : 0;');
    }

    T({
        id: 'glass', title: 'Glass', prefix: 'Glass - ',
        controls: [
            ['blur', 'sl', 'Blur', null, 30],
            ['tint', 'co', 'Tint', null, '#ffffff'],
            ['tintOpacity', 'sl', 'Tint Opacity', null, 14],
            ['border', 'sl', 'Border', null, 35],
            ['borderWidth', 'sl', 'Border Width', null, 1.5],
            ['borderColor', 'co', 'Border Color', null, '#ffffff'],
            ['roundness', 'sl', 'Roundness', null, 24],
            ['padding', 'sl', 'Padding', null, 20]
        ],
        apply: function (ctx, p) {
            var Ls = [];
            for (var i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (!isAV(S) || isMarked(S, 'glassBlur') || isMarked(S, 'glassShape')) { continue; }
                Ls.push(S);
            }
            if (!Ls.length) { return fail('noSel'); }
            for (var k = 0; k < Ls.length; k++) {
                var L = Ls[k];
                this.remove(L, ctx);
                makeControls(L, this, p, null);
                buildGlass(ctx.comp, L);
            }
            return ok(Ls.length);
        },
        remove: function (L) {
            var c = L.containingComp;
            removeHelpers(c, L, 'glassBlur');
            removeHelpers(c, L, 'glassShape');
            removeControls(L, this);
        }
    });

    // ---------------- Gradient ----------------
    function gradPoints(which, L) {
        return [fxSpace(L) + 'var r = sourceRectAtTime(time, false);',
            'var cx = r.left + r.width / 2, cy = r.top + r.height / 2;',
            'var a = (' + fx('Gradient - Angle') + ' + ' + fx('Gradient - Speed') + ' * (time - inPoint)) * Math.PI / 180;',
            'var ux = Math.sin(a), uy = -Math.cos(a);',
            'var sp = Math.max(' + fx('Gradient - Spread') + ', 1) / 100;',
            'var h = (Math.abs(r.width * ux) + Math.abs(r.height * uy)) / 2 * sp;',
            'var res = [cx, cy];',
            'if (Math.round(' + fx('Gradient - Shape') + ') == 2) {',
            '  var rad = Math.max(r.width, r.height) / 2 * sp;',
            '  res = ' + (which === 'start' ? '[cx, cy]' : '[cx + ux * rad, cy + uy * rad]') + ';',
            '} else {',
            '  res = ' + (which === 'start' ? '[cx - ux * h, cy - uy * h]' : '[cx + ux * h, cy + uy * h]') + ';',
            '}',
            'sfFx(res);'].join('\n');
    }

    T({
        id: 'gradient', title: 'Gradient', prefix: 'Gradient - ',
        controls: [
            ['color1', 'co', 'Color 1', null, '#7c3aed'],
            ['color2', 'co', 'Color 2', null, '#f0abfc'],
            ['angle', 'an', 'Angle', null, 90],
            ['speed', 'sl', 'Speed', null, 0],
            ['shape', 'dd', 'Shape', { items: ['Linear', 'Radial'], values: ['linear', 'radial'] }, 'linear'],
            ['spread', 'sl', 'Spread', null, 100],
            ['blend', 'sl', 'Blend', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, null);
                var g = addFx(L, 'ADBE Ramp', 'Gradient - Ramp FX');
                setExpr(fxParam(g, ['ADBE Ramp-0001', 1]), gradPoints('start', L));
                setExpr(fxParam(g, ['ADBE Ramp-0002', 2]), fx('Gradient - Color 1') + ';');
                setExpr(fxParam(g, ['ADBE Ramp-0003', 3]), gradPoints('end', L));
                setExpr(fxParam(g, ['ADBE Ramp-0004', 4]), fx('Gradient - Color 2') + ';');
                setExpr(fxParam(g, ['ADBE Ramp-0005', 5]), 'clamp(Math.round(' + fx('Gradient - Shape') + '), 1, 2);');
                var bl = fxParam(g, ['ADBE Ramp-0007', 7]), sc = pctFactor(bl);
                setExpr(bl, '((' + fx(HDR + 'Gradient') + ' != 0) ? clamp(' + fx('Gradient - Blend') + ', 0, 100) : 100) * ' + sc + ';');
                // keep the layer's own shape: on footage matte the ramp with the layer's original alpha (text and
                // shape layers keep their alpha under the ramp; a matte from themselves made them vanish)
                if (!isVectorLayer(L)) {
                    var mt = addFx(L, 'ADBE Set Matte3', 'Gradient - Matte FX');
                    try { mt.property(1).setValue(L.index); } catch (e1) {}
                    try { mt.property(2).setValue(4); } catch (e2) {}
                }
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeControls(L, this); }
    });

    // ---------------- Shadow ----------------
    function shadowFx(L, name, opMul, distMul, softMul, softAdd) {
        var e = addFx(L, 'ADBE Drop Shadow', name);
        var op = fxParam(e, ['ADBE Drop Shadow-0002', 2]), sc = pctFactor(op);
        setExpr(fxParam(e, ['ADBE Drop Shadow-0001', 1]), fx('Shadow - Color') + ';');
        setExpr(op, '((' + fx(HDR + 'Shadow') + ' != 0) ? clamp(' + fx('Shadow - Opacity') + ', 0, 100) * ' + opMul + ' : 0) * ' + sc + ';');
        setExpr(fxParam(e, ['ADBE Drop Shadow-0003', 3]), fx('Shadow - Angle') + ';');
        setExpr(fxParam(e, ['ADBE Drop Shadow-0004', 4]), 'Math.max(' + fx('Shadow - Distance') + ', 0) * ' + distMul + ';');
        setExpr(fxParam(e, ['ADBE Drop Shadow-0005', 5]), 'Math.max(' + fx('Shadow - Softness') + ', 0) * ' + softMul + ' + ' + softAdd + ';');
    }

    T({
        id: 'shadow', title: 'Shadow', prefix: 'Shadow - ',
        controls: [
            ['color', 'co', 'Color', null, '#0b0614'],
            ['opacity', 'sl', 'Opacity', null, 35],
            ['angle', 'an', 'Angle', null, 180],
            ['distance', 'sl', 'Distance', null, 18],
            ['softness', 'sl', 'Softness', null, 40],
            ['ambient', 'sl', 'Ambient', null, 50]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, null);
                shadowFx(L, 'Shadow - Key FX', '1', '1', '1', '0');
                shadowFx(L, 'Shadow - Ambient FX', '0.6 * clamp(' + fx('Shadow - Ambient') + ' / 100, 0, 2)', '0.25', '2.5', '10');
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeControls(L, this); }
    });
