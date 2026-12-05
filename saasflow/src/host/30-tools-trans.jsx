    // ==================================================================
    // TRANSITIONS
    // ==================================================================
    function gfx(px, n) { return px + 'effect(' + q(n) + ')(1).value'; }

    // u runs along the wipe direction (0..A), v across it (0..B); R = sourceRectAtTime result
    var X_DIRMAP = [
        'function sfMap(R, d, u, v) {',
        '  if (d == 2) { return [R.left + R.width - u, R.top + v]; }',
        '  if (d == 3) { return [R.left + v, R.top + u]; }',
        '  if (d == 4) { return [R.left + v, R.top + R.height - u]; }',
        '  return [R.left + u, R.top + v];',
        '}'].join('\n');
    var X_EMPTY = 'createPath([[0, 0], [0, 0], [0, 0]], [], [], true)';

    // shared timing: sfEn, sfDir, sfMd, sfEz, sfDu, sfIsOut, sfP (raw 0..1)
    function transTiming(px, title, pre, hasDir) {
        return [
            'var sfEn = ' + gfx(px, HDR + title) + ';',
            'var sfDir = ' + (hasDir ? 'Math.round(' + gfx(px, pre + 'Direction') + ')' : '1') + ';',
            'var sfMd = Math.round(' + gfx(px, pre + 'Mode') + '), sfEz = Math.round(' + gfx(px, pre + 'Easing') + ');',
            'var sfDu = Math.max(' + gfx(px, pre + 'Duration') + ', 0.001);',
            'var sfT0 = ' + px + 'inPoint + ' + gfx(px, pre + 'Start') + ', sfT1 = ' + px + 'outPoint - sfDu;',
            'var sfIsOut = (sfMd == 2) || (sfMd == 3 && time >= sfT1);',
            'var sfP = sfIsOut ? clamp((time - sfT1) / sfDu, 0, 1) : clamp((time - sfT0) / sfDu, 0, 1);'].join('\n');
    }
    function autoDir(L, p) {
        var d = p.direction;
        if (!d || d === 'auto') { d = (isText(L) && hasArabic(textOf(L))) ? 'rtl' : 'ltr'; }
        return d;
    }

    // ---------------- Wipe Reveal ----------------
    function wipeMaskExpr() {
        return [X_EASE, X_DIRMAP,
            'var sfR = sourceRectAtTime(time, false);',
            transTiming('', 'Wipe Reveal', 'Wipe - ', true),
            'var sfSty = Math.round(' + fx('Wipe - Style') + ');',
            'var sfF = (sfSty == 2) ? 0 : Math.max(' + fx('Wipe - Softness') + ', 0);',
            'var sfH = (sfDir <= 2) ? sfR.width : sfR.height, sfB = (sfDir <= 2) ? sfR.height : sfR.width;',
            'var sfPad = sfF + 4, sfU0 = -sfPad, sfU1 = sfH + sfPad;',
            'if (sfEn != 0) {',
            '  if (sfSty == 2) {',
            '    var sfHalf = sfP < 0.5;',
            '    var sfQ = sfE(clamp(sfHalf ? sfP * 2 : sfP * 2 - 1, 0, 1), sfEz);',
            '    if (!sfIsOut) { sfU1 = sfHalf ? sfU0 : sfH * sfQ; }',
            '    else if (!sfHalf) { sfU1 = sfU0; }',
            '  } else {',
            '    var sfEdge = -sfF + sfE(sfP, sfEz) * (sfH + 2 * sfF);',
            '    if (!sfIsOut) { sfU1 = sfEdge; } else { sfU0 = sfEdge; }',
            '  }',
            '}',
            'createPath([sfMap(sfR, sfDir, sfU0, -sfPad), sfMap(sfR, sfDir, sfU1, -sfPad), sfMap(sfR, sfDir, sfU1, sfB + sfPad), sfMap(sfR, sfDir, sfU0, sfB + sfPad)], [], [], true);'].join('\n');
    }
    function wipeBlockExpr() {
        return [X_EASE, X_DIRMAP,
            'var sfL = parent;',
            'var sfR = sfL.sourceRectAtTime(time, false);',
            transTiming('sfL.', 'Wipe Reveal', 'Wipe - ', true),
            'var sfSty = Math.round(' + lfx('Wipe - Style') + ');',
            'var sfH = (sfDir <= 2) ? sfR.width : sfR.height, sfB = (sfDir <= 2) ? sfR.height : sfR.width;',
            'var sfU0 = 0, sfU1 = 0;',
            'if (sfEn != 0 && sfSty == 2 && sfP > 0 && sfP < 1) {',
            '  var sfHalf = sfP < 0.5;',
            '  var sfQ = sfE(clamp(sfHalf ? sfP * 2 : sfP * 2 - 1, 0, 1), sfEz);',
            '  if (sfHalf) { sfU1 = sfH * sfQ; } else { sfU0 = sfH * sfQ; sfU1 = sfH; }',
            '}',
            'createPath([sfMap(sfR, sfDir, sfU0, 0), sfMap(sfR, sfDir, sfU1, 0), sfMap(sfR, sfDir, sfU1, sfB), sfMap(sfR, sfDir, sfU0, sfB)], [], [], true);'].join('\n');
    }
    function buildWipe(c, L) {
        var m = addMask(L, 'SaaSFlow Wipe');
        setExpr(m.property('ADBE Mask Shape'), wipeMaskExpr());
        setExpr(m.property('ADBE Mask Feather'), 'var sfF = (Math.round(' + fx('Wipe - Style') + ') == 2) ? 0 : Math.max(' + fx('Wipe - Softness') + ', 0);\n[sfF, sfF];');
        var S = newChildShape(c, L, 'SaaSFlow Wipe Block');
        mark(S, 'wipeBlock');
        addShapeGroup(S, [], 'Block');
        var path = addShapeItem(S, ['Block'], 'ADBE Vector Shape - Group', 'Block Path');
        setExpr(path.property('ADBE Vector Shape'), wipeBlockExpr());
        var fill = addShapeItem(S, ['Block'], 'ADBE Vector Graphic - Fill', 'Block Fill');
        setExpr(fill.property('ADBE Vector Fill Color'), 'parent.effect(' + q('Wipe - Color') + ')(1).value;');
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? parent.transform.opacity : 0;');
        try { S.shy = true; } catch (e1) {}
    }

    T({
        id: 'wipeReveal', title: 'Wipe Reveal', prefix: 'Wipe - ', motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Wipe', 'Block'], values: ['wipe', 'block'] }, 'wipe'],
            ['direction', 'dd', 'Direction', DIR4, 'ltr'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', null, 0.8],
            ['softness', 'sl', 'Softness', null, 8],
            ['color', 'co', 'Color', null, '#8b5cf6'],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p), direction: autoDir(L, p) });
                buildWipe(ctx.comp, L);
            }
            return ok(Ls.length);
        },
        remove: function (L) {
            removeMask(L, 'SaaSFlow Wipe');
            removeHelpers(L.containingComp, L, 'wipeBlock');
            removeControls(L, this);
        }
    });

    // ---------------- Gradient Reveal ----------------
    // text layers: per-character soft sweep with a two-colour tint; other layers: soft angled mask
    function gradTextCommon() {
        return [X_EASE,
            'var sfEn = ' + fx(HDR + 'Gradient Reveal') + ';',
            'var sfMd = Math.round(' + fx('GReveal - Mode') + '), sfEz = Math.round(' + fx('GReveal - Easing') + ');',
            'var sfDu = Math.max(' + fx('GReveal - Duration') + ', 0.001);',
            'var sfSoft = clamp(' + fx('GReveal - Softness') + ' / 100, 0.02, 1);',
            'var sfT0 = inPoint + ' + fx('GReveal - Start') + ', sfT1 = outPoint - sfDu;',
            'var sfIsOut = (sfMd == 2) || (sfMd == 3 && time >= sfT1);',
            'var sfP = sfE(sfIsOut ? clamp((time - sfT1) / sfDu, 0, 1) : clamp((time - sfT0) / sfDu, 0, 1), sfEz);',
            'var sfN = textTotal, sfPos = (sfN > 1) ? (textIndex - 1) / (sfN - 1) : 0;',
            'var sfRtl = Math.sin(' + fx('GReveal - Angle') + ' * Math.PI / 180) < -0.0001;',
            'if (/[\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF]/.test("" + text.sourceText)) { sfRtl = !sfRtl; }',
            'if (sfRtl) { sfPos = 1 - sfPos; }',
            'var sfEdge = (sfIsOut ? -2.1 * sfSoft : -0.5 * sfSoft) + sfP * (1 + 2.6 * sfSoft);',
            'var sfG = (sfEdge - sfPos) / sfSoft;',
            'function sfSm(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }',
            'var sfVis = sfSm(sfG + 0.5);',
            'if (sfIsOut) { sfVis = 1 - sfVis; sfG = -sfG; }',
            'var sfTint = ' + fx('GReveal - Tint') + ';',
            'var sfA1 = (1 - sfSm((sfG - 0.4) / 0.6)) * sfTint, sfA2 = (1 - sfSm((sfG - 1.2) / 0.8)) * sfTint;',
            'if (sfEn == 0) { sfVis = 1; sfA1 = 0; sfA2 = 0; }'].join('\n');
    }
    var GREVEAL_ANIMS = ['SaaSFlow GReveal Fade', 'SaaSFlow GReveal Tint 2', 'SaaSFlow GReveal Tint 1'];
    function buildGradText(L) {
        var common = gradTextCommon();
        addAnimator(L, GREVEAL_ANIMS[0], ['ADBE Text Opacity', 'ADBE Text Blur'], 2, common + '\nvar sfV = (1 - sfVis) * 100;\n[sfV, sfV, sfV];');
        var op = animProp(L, GREVEAL_ANIMS[0], 'ADBE Text Opacity');
        if (op) { try { op.setValue(0); } catch (e1) {} }
        setExpr(animProp(L, GREVEAL_ANIMS[0], 'ADBE Text Blur'), 'var sfB = Math.max(' + fx('GReveal - Blur') + ', 0);\n[sfB, sfB];');
        addAnimator(L, GREVEAL_ANIMS[1], ['ADBE Text Fill Color'], 2, common + '\nvar sfV = sfA2 * 100;\n[sfV, sfV, sfV];');
        setExpr(animProp(L, GREVEAL_ANIMS[1], 'ADBE Text Fill Color'), fx('GReveal - Color 2') + ';');
        addAnimator(L, GREVEAL_ANIMS[2], ['ADBE Text Fill Color'], 2, common + '\nvar sfV = sfA1 * 100;\n[sfV, sfV, sfV];');
        setExpr(animProp(L, GREVEAL_ANIMS[2], 'ADBE Text Fill Color'), fx('GReveal - Color 1') + ';');
    }
    function gradMaskExpr() {
        return [X_EASE,
            'var sfR = sourceRectAtTime(time, false);',
            transTiming('', 'Gradient Reveal', 'GReveal - ', false),
            'var sfQ = sfE(sfP, sfEz);',
            'var sfA = ' + fx('GReveal - Angle') + ' * Math.PI / 180, sfUx = Math.sin(sfA), sfUy = -Math.cos(sfA);',
            'var sfCx = sfR.left + sfR.width / 2, sfCy = sfR.top + sfR.height / 2;',
            'var sfHalf = (Math.abs(sfR.width * sfUx) + Math.abs(sfR.height * sfUy)) / 2;',
            'var sfF = clamp(' + fx('GReveal - Softness') + ' / 100, 0, 1) * 2 * sfHalf;',
            'var sfBig = sfR.width + sfR.height + 2 * sfF + 200;',
            'var sfS = -sfHalf - sfF + sfQ * (2 * sfHalf + 2 * sfF);',
            'var sfNx = -sfUy, sfNy = sfUx, sfSg = sfIsOut ? 1 : -1;',
            'if (sfEn == 0) { sfS = sfHalf + sfBig; sfSg = -1; }',
            'var sfEx = sfCx + sfUx * sfS, sfEy = sfCy + sfUy * sfS;',
            'createPath([[sfEx + sfNx * sfBig, sfEy + sfNy * sfBig], [sfEx - sfNx * sfBig, sfEy - sfNy * sfBig],',
            '  [sfEx - sfNx * sfBig + sfSg * sfUx * sfBig, sfEy - sfNy * sfBig + sfSg * sfUy * sfBig],',
            '  [sfEx + sfNx * sfBig + sfSg * sfUx * sfBig, sfEy + sfNy * sfBig + sfSg * sfUy * sfBig]], [], [], true);'].join('\n');
    }
    function gradMaskFeather() {
        return ['var sfR = sourceRectAtTime(time, false);',
            'var sfA = ' + fx('GReveal - Angle') + ' * Math.PI / 180;',
            'var sfHalf = (Math.abs(sfR.width * Math.sin(sfA)) + Math.abs(sfR.height * Math.cos(sfA))) / 2;',
            'var sfF = (' + fx(HDR + 'Gradient Reveal') + ' == 0) ? 0 : clamp(' + fx('GReveal - Softness') + ' / 100, 0, 1) * 2 * sfHalf;',
            '[sfF, sfF];'].join('\n');
    }

    T({
        id: 'gradientReveal', title: 'Gradient Reveal', prefix: 'GReveal - ',
        controls: [
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'smooth'],
            ['angle', 'an', 'Angle', null, 90],
            ['softness', 'sl', 'Softness', null, 45],
            ['duration', 'sl', 'Duration', null, 1.2],
            ['blur', 'sl', 'Blur', null, 6],
            ['tint', 'cb', 'Tint', null, true],
            ['color1', 'co', 'Color 1', null, '#f0abfc'],
            ['color2', 'co', 'Color 2', null, '#8b5cf6'],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p) });
                if (isText(L)) { buildGradText(L); }
                else {
                    var m = addMask(L, 'SaaSFlow Gradient Reveal');
                    setExpr(m.property('ADBE Mask Shape'), gradMaskExpr());
                    setExpr(m.property('ADBE Mask Feather'), gradMaskFeather());
                }
            }
            return ok(Ls.length);
        },
        remove: function (L) {
            if (isText(L)) { removeAnimators(L, 'SaaSFlow GReveal'); }
            removeMask(L, 'SaaSFlow Gradient Reveal');
            removeControls(L, this);
        }
    });

    // ---------------- Pixel Wipe ----------------
    function pixelCommon(px) {
        return [X_EASE, X_DIRMAP,
            'var sfR = ' + px + 'sourceRectAtTime(time, false);',
            transTiming(px, 'Pixel Wipe', 'Pixel - ', true),
            'var sfRows = Math.max(Math.round(' + gfx(px, 'Pixel - Pixels') + '), 1);',
            'var sfRag = clamp(' + gfx(px, 'Pixel - Ragged Edge') + ' / 100, 0, 1) * 0.5;',
            'var sfBl = clamp(' + gfx(px, 'Pixel - Softness') + ' / 100, 0, 1) * 0.5;',
            'var sfSeed = Math.round(' + gfx(px, 'Pixel - Seed') + ');',
            'var sfH = (sfDir <= 2) ? sfR.width : sfR.height, sfB = (sfDir <= 2) ? sfR.height : sfR.width;',
            'var sfPx = Math.max(sfB / sfRows, 0.5);',
            'var sfQ = sfE(sfP, sfEz), sfTrav = sfH * (1 + sfBl + sfRag);',
            'var sfC = [], sfLd = [], j = 0;',
            'for (j = 0; j < sfRows; j++) {',
            '  seedRandom(j * 7 + sfSeed * 131, true);',
            '  var sfRj = random();',
            '  var sfEC = sfQ * sfTrav - sfBl * sfH - sfRag * sfH * sfRj, sfEL = sfEC + sfBl * sfH;',
            '  sfC.push(sfEC >= sfH ? sfH : clamp(Math.floor(sfEC / sfPx) * sfPx, 0, sfH));',
            '  sfLd.push(sfEL >= sfH ? sfH : clamp(Math.floor(sfEL / sfPx) * sfPx, 0, sfH));',
            '}',
            'var sfPts = [], sfPad = 4;'].join('\n');
    }
    function pixelMaskExpr() {
        return [pixelCommon(''),
            'if (sfEn == 0) {',
            '  sfPts = [sfMap(sfR, sfDir, -sfPad, -sfPad), sfMap(sfR, sfDir, sfH + sfPad, -sfPad), sfMap(sfR, sfDir, sfH + sfPad, sfB + sfPad), sfMap(sfR, sfDir, -sfPad, sfB + sfPad)];',
            '} else {',
            '  var sfBase = sfIsOut ? sfH + sfPad : -sfPad, sfEd = sfIsOut ? sfLd : sfC;',
            '  sfPts.push(sfMap(sfR, sfDir, sfBase, -sfPad));',
            '  for (j = 0; j < sfRows; j++) {',
            '    var sfY0 = (j == 0) ? -sfPad : j * sfPx, sfY1 = (j == sfRows - 1) ? sfB + sfPad : (j + 1) * sfPx;',
            // a row that is fully open (or not started) reaches past the box, so glyph overhangs are never cut
            '    var sfE1 = sfEd[j] >= sfH ? sfH + sfPad : (sfEd[j] <= 0 ? -sfPad : sfEd[j]);',
            '    sfPts.push(sfMap(sfR, sfDir, sfE1, sfY0));',
            '    sfPts.push(sfMap(sfR, sfDir, sfE1, sfY1));',
            '  }',
            '  sfPts.push(sfMap(sfR, sfDir, sfBase, sfB + sfPad));',
            '}',
            'createPath(sfPts, [], [], true);'].join('\n');
    }
    function pixelBandExpr() {
        return ['var sfL = parent;', pixelCommon('sfL.'),
            'var sfRes = null;',
            'if (sfEn == 0 || sfP <= 0 || sfP >= 1) { sfRes = ' + X_EMPTY + '; }',
            'else {',
            '  for (j = 0; j < sfRows; j++) { sfPts.push(sfMap(sfR, sfDir, sfC[j], j * sfPx)); sfPts.push(sfMap(sfR, sfDir, sfC[j], (j + 1) * sfPx)); }',
            '  for (j = sfRows - 1; j >= 0; j--) { sfPts.push(sfMap(sfR, sfDir, sfLd[j], (j + 1) * sfPx)); sfPts.push(sfMap(sfR, sfDir, sfLd[j], j * sfPx)); }',
            '  sfRes = createPath(sfPts, [], [], true);',
            '}',
            'sfRes;'].join('\n');
    }
    function buildPixel(c, L) {
        var m = addMask(L, 'SaaSFlow Pixel Wipe');
        setExpr(m.property('ADBE Mask Shape'), pixelMaskExpr());
        var S = newChildShape(c, L, 'SaaSFlow Pixel Band');
        mark(S, 'pixelBand');
        addShapeGroup(S, [], 'Band');
        var path = addShapeItem(S, ['Band'], 'ADBE Vector Shape - Group', 'Band Path');
        setExpr(path.property('ADBE Vector Shape'), pixelBandExpr());
        var fill = addShapeItem(S, ['Band'], 'ADBE Vector Graphic - Fill', 'Band Fill');
        setExpr(fill.property('ADBE Vector Fill Color'), 'parent.effect(' + q('Pixel - Color') + ')(1).value;');
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? parent.transform.opacity : 0;');
        try { S.shy = true; } catch (e1) {}
    }

    T({
        id: 'pixelWipe', title: 'Pixel Wipe', prefix: 'Pixel - ',
        controls: [
            ['direction', 'dd', 'Direction', DIR4, 'ltr'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', null, 1.3],
            ['pixels', 'sl', 'Pixels', null, 10],
            ['ragged', 'sl', 'Ragged Edge', null, 60],
            ['softness', 'sl', 'Softness', null, 35],
            ['color', 'co', 'Color', null, '#c4b5fd'],
            ['seed', 'sl', 'Seed', null, 1],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p), direction: autoDir(L, p) });
                buildPixel(ctx.comp, L);
            }
            return ok(Ls.length);
        },
        remove: function (L) {
            removeMask(L, 'SaaSFlow Pixel Wipe');
            removeHelpers(L.containingComp, L, 'pixelBand');
            removeControls(L, this);
        }
    });
