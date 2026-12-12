    // ==================================================================
    // BACKGROUNDS (gradient, grid, blobs), ANNOTATIONS (arrow, mark around, callout) AND SHAPES (animated
    // shape, wave lines, liquid blob)
    // ==================================================================

    // a background: the whole comp long, at the bottom of the stack (build moves it there: creatorTool puts
    // new layers above the selection first)
    function bgBottom(D) { try { D.moveToEnd(); } catch (e) {} }
    function bgShape(name) {
        return function (c) {
            var S = newShapeLayer(c, name);
            try { S.label = 10; } catch (e0) {}
            try { tr(S).property('ADBE Position').setValue([c.width / 2, c.height / 2]); } catch (e1) {}
            return S;
        };
    }
    var BG_MOTION = dd('Drift|Rotate|Pulse|Still', 'drift|rotate|pulse|still');

    // ---------------- Gradient Background: four colours (or a linear or radial ramp) that drift, turn or breathe ----------------
    creatorTool({
        id: 'gradientBg', title: 'Gradient Background', prefix: 'Gradient BG - ', wholeComp: true,
        controls: [
            ['style', 'dd', 'Style', dd('Four Corners|Linear|Radial', 'four|linear|radial'), 'four'],
            ['color1', 'co', 'Color 1', null, '#7c3aed'],
            ['color2', 'co', 'Color 2', null, '#ec4899'],
            ['color3', 'co', 'Color 3', null, '#0ea5e9'],
            ['color4', 'co', 'Color 4', null, '#1e1b4b'],
            ['motion', 'dd', 'Motion', BG_MOTION, 'drift'],
            ['speed', 'sl', 'Speed', rg(0, 3, 'x', 0.01), 0.25],
            ['amount', 'sl', 'Movement', rg(0, 100, '%', 1), 40],
            ['angle', 'sl', 'Angle', rg(-180, 180, 'deg', 1), 35],
            ['blend', 'sl', 'Softness', rg(1, 400, '', 1), 100],
            ['grain', 'sl', 'Grain', rg(0, 30, '%', 0.5), 4]
        ]
    }, makeSolid('SaaSFlow Gradient BG', [0.05, 0.03, 0.1]), function (D) {
        var d = TOOLS.gradientBg, K = kx(d), R = kr(d);
        // sfC: cycles so far; sfPt(i): point i of the four (fractions of the comp, moved by the motion)
        var g = ['var sfW = thisComp.width, sfH = thisComp.height, sfMo = ' + R('Motion') + ', sfC = (time - inPoint) * ' + K('Speed') + ', sfAm = clamp(' + K('Movement') + ', 0, 100) / 100;',
            'function sfPt(i) {',
            '  var b = [[0.12, 0.15], [0.88, 0.12], [0.15, 0.88], [0.86, 0.85]][i], ph = [0, 0.27, 0.53, 0.79][i], x = b[0], y = b[1];',
            '  if (sfMo == 1) { x = x + sfAm * 0.22 * Math.sin(2 * Math.PI * (sfC + ph)); y = y + sfAm * 0.22 * Math.cos(2 * Math.PI * (sfC * 0.8 + ph * 1.7)); }',
            '  if (sfMo == 2) { var a = 2 * Math.PI * sfC * sfAm, dx = x - 0.5, dy = (y - 0.5) * sfH / sfW; x = 0.5 + dx * Math.cos(a) - dy * Math.sin(a); y = 0.5 + (dx * Math.sin(a) + dy * Math.cos(a)) * sfW / sfH; }',
            '  if (sfMo == 3) { var k = 1 + sfAm * 0.6 * Math.sin(2 * Math.PI * (sfC + ph * 0.5)); x = 0.5 + (x - 0.5) * k; y = 0.5 + (y - 0.5) * k; }',
            '  return [x * sfW, y * sfH];',
            '}'].join('\n') + '\n';
        var fc = rigFx(D, d, 'ADBE 4ColorGradient', 'Gradient FX');
        wire(fc, [[['ADBE 4ColorGradient-0001', 1], g + 'sfPt(0);'], [['ADBE 4ColorGradient-0003', 3], g + 'sfPt(1);'],
            [['ADBE 4ColorGradient-0005', 5], g + 'sfPt(2);'], [['ADBE 4ColorGradient-0007', 7], g + 'sfPt(3);'],
            [['ADBE 4ColorGradient-0002', 2], K('Color 1') + ';'], [['ADBE 4ColorGradient-0004', 4], K('Color 2') + ';'],
            [['ADBE 4ColorGradient-0006', 6], K('Color 3') + ';'], [['ADBE 4ColorGradient-0008', 8], K('Color 4') + ';'],
            [['ADBE 4ColorGradient-0009', 9], 'clamp(' + K('Softness') + ', 1, 400);']]);
        // linear and radial: a ramp over it (blended away in the four-corner style)
        var rm = ['var sfW = thisComp.width, sfH = thisComp.height, sfSt = ' + R('Style') + ', sfMo = ' + R('Motion') + ', sfC = (time - inPoint) * ' + K('Speed') + ', sfAm = clamp(' + K('Movement') + ', 0, 100) / 100;',
            'var sfA = ' + K('Angle') + ' * Math.PI / 180, sfCx = sfW / 2, sfCy = sfH / 2, sfL = Math.sqrt(sfW * sfW + sfH * sfH) / 2;',
            'if (sfMo == 1) { sfCx = sfCx + sfAm * sfW * 0.2 * Math.sin(2 * Math.PI * sfC); sfCy = sfCy + sfAm * sfH * 0.2 * Math.cos(2 * Math.PI * sfC * 0.8); }',
            'if (sfMo == 2) { sfA = sfA + 2 * Math.PI * sfC * sfAm; }',
            'if (sfMo == 3) { sfL = sfL * (1 + sfAm * 0.5 * Math.sin(2 * Math.PI * sfC)); }'].join('\n') + '\n';
        var rp = rigFx(D, d, 'ADBE Ramp', 'Ramp FX');
        wire(rp, [[['ADBE Ramp-0001', 1], rm + '(sfSt == 3) ? [sfCx, sfCy] : [sfCx - Math.cos(sfA) * sfL, sfCy - Math.sin(sfA) * sfL];'],
            [['ADBE Ramp-0003', 3], rm + '(sfSt == 3) ? [sfCx + sfL, sfCy] : [sfCx + Math.cos(sfA) * sfL, sfCy + Math.sin(sfA) * sfL];'],
            [['ADBE Ramp-0002', 2], K('Color 1') + ';'], [['ADBE Ramp-0004', 4], K('Color 2') + ';'], [['ADBE Ramp-0005', 5], rm + '(sfSt == 3) ? 2 : 1;']]);
        wirePct(rp, ['ADBE Ramp-0007', 7], '(' + R('Style') + ' == 1) ? 100 : 0');
        var nz = rigFx(D, d, 'ADBE Noise', 'Grain FX');
        wirePct(nz, ['ADBE Noise-0001', 1], 'clamp(' + K('Grain') + ', 0, 100)');
        wire(nz, [[['ADBE Noise-0002', 2], 0]]);
        bgBottom(D);
    });

    // ---------------- Grid Background: lines, dots or crosses that scroll, on an optional backdrop ----------------
    creatorTool({
        id: 'gridBg', title: 'Grid Background', prefix: 'Grid BG - ', wholeComp: true,
        controls: [
            ['style', 'dd', 'Style', dd('Lines|Dots|Crosses', 'lines|dots|cross'), 'lines'],
            ['spacing', 'sl', 'Spacing', rg(8, 600, 'px', 1), 80],
            ['size', 'sl', 'Line Size', rg(0.5, 40, 'px', 0.5), 1.5],
            ['color', 'co', 'Color', null, '#a78bfa'],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%', 1), 22],
            ['scroll', 'dd', 'Scroll', dd('None|Up|Down|Left|Right|Diagonal', 'none|up|down|left|right|diag'), 'up'],
            ['speed', 'sl', 'Speed', rg(0, 600, 'px/s', 1), 30],
            ['backdrop', 'cb', 'Backdrop', null, true],
            ['bgColor', 'co', 'Backdrop Color', null, '#0b0716']
        ]
    }, bgShape('SaaSFlow Grid BG'), function (S) {
        var d = TOOLS.gridBg, K = kx(d), R = kr(d);
        var g = ['var sfW = thisComp.width, sfH = thisComp.height, sfSp = Math.max(' + K('Spacing') + ', 1), sfSz = Math.max(' + K('Line Size') + ', 0.1), sfSt = ' + R('Style') + ';',
            'var sfNx = Math.ceil(sfW / sfSp) + 3, sfNy = Math.ceil(sfH / sfSp) + 3, sfX0 = -(sfNx - 1) / 2 * sfSp, sfY0 = -(sfNy - 1) / 2 * sfSp;',
            'var sfSc = ' + R('Scroll') + ', sfO = ((' + onX(d) + ') ? (time - inPoint) * ' + K('Speed') + ' : 0) % sfSp;',
            'var sfOx = (sfSc == 4) ? -sfO : ((sfSc == 5 || sfSc == 6) ? sfO : 0), sfOy = (sfSc == 2 || sfSc == 6) ? -sfO : ((sfSc == 3) ? sfO : 0);'].join('\n') + '\n';
        var col = K('Color') + ';', op = 'clamp(' + K('Opacity') + ', 0, 100)';
        addShapeGroup(S, [], 'Lines');
        addShapeGroup(S, ['Lines'], 'Verticals');
        gRect(S, ['Lines', 'Verticals'], 'Vertical', g + '[sfSz, sfNy * sfSp];', g + '[sfX0, 0];');
        gFill(S, ['Lines', 'Verticals'], 'Ink', col);
        gRepeat(S, ['Lines', 'Verticals'], 'Across', g + 'sfNx;', g + '[sfSp, 0];');
        addShapeGroup(S, ['Lines'], 'Horizontals');
        gRect(S, ['Lines', 'Horizontals'], 'Horizontal', g + '[sfNx * sfSp, sfSz];', g + '[0, sfY0];');
        gFill(S, ['Lines', 'Horizontals'], 'Ink', col);
        gRepeat(S, ['Lines', 'Horizontals'], 'Down', g + 'sfNy;', g + '[0, sfSp];');
        // dots and crosses: a row repeated across, the row repeated down
        var kinds = [['Dots', 2], ['Crosses', 3]], i;
        for (i = 0; i < kinds.length; i++) {
            var nm = kinds[i][0];
            addShapeGroup(S, [], nm);
            addShapeGroup(S, [nm], 'Row');
            if (kinds[i][1] === 2) { gEllipse(S, [nm, 'Row'], 'Dot', g + '[sfSz * 2, sfSz * 2];', g + '[sfX0, sfY0];'); }
            else {
                gRect(S, [nm, 'Row'], 'Arm H', g + '[sfSz * 7, sfSz];', g + '[sfX0, sfY0];');
                gRect(S, [nm, 'Row'], 'Arm V', g + '[sfSz, sfSz * 7];', g + '[sfX0, sfY0];');
            }
            gFill(S, [nm, 'Row'], 'Ink', col);
            gRepeat(S, [nm, 'Row'], 'Across', g + 'sfNx;', g + '[sfSp, 0];');
            gRepeat(S, [nm], 'Down', g + 'sfNy;', g + '[0, sfSp];');
        }
        addShapeGroup(S, [], 'Backdrop');
        gRect(S, ['Backdrop'], 'Backdrop Rect', '[thisComp.width + 8, thisComp.height + 8];');
        gFill(S, ['Backdrop'], 'Backdrop Fill', K('Backdrop Color') + ';');
        gExpr(S, ['Lines'], 'ADBE Vector Position', g + '[sfOx, sfOy];');
        gExpr(S, ['Dots'], 'ADBE Vector Position', g + '[sfOx, sfOy];');
        gExpr(S, ['Crosses'], 'ADBE Vector Position', g + '[sfOx, sfOy];');
        gExpr(S, ['Lines'], 'ADBE Vector Group Opacity', g + '(sfSt == 1) ? ' + op + ' : 0;');
        gExpr(S, ['Dots'], 'ADBE Vector Group Opacity', g + '(sfSt == 2) ? ' + op + ' : 0;');
        gExpr(S, ['Crosses'], 'ADBE Vector Group Opacity', g + '(sfSt == 3) ? ' + op + ' : 0;');
        gExpr(S, ['Backdrop'], 'ADBE Vector Group Opacity', '(' + K('Backdrop') + ' != 0) ? 100 : 0;');
        bgBottom(S);
    });

    // ---------------- Blob Background: big soft colour blobs drifting over a dark backdrop ----------------
    var BLOB_MAX = 8;
    creatorTool({
        id: 'blobsBg', title: 'Blob Background', prefix: 'Blobs BG - ', wholeComp: true,
        controls: [
            ['count', 'sl', 'Blobs', rg(1, BLOB_MAX, '', 1), 5],
            ['size', 'sl', 'Size', rg(5, 150, '%', 1), 55],
            ['color1', 'co', 'Color 1', null, '#7c3aed'],
            ['color2', 'co', 'Color 2', null, '#ec4899'],
            ['color3', 'co', 'Color 3', null, '#06b6d4'],
            ['softness', 'sl', 'Softness', rg(0, 600, 'px', 1), 220],
            ['speed', 'sl', 'Speed', rg(0, 3, 'x', 0.01), 0.2],
            ['travel', 'sl', 'Travel', rg(0, 100, '%', 1), 35],
            ['opacity', 'sl', 'Blob Opacity', rg(0, 100, '%', 1), 85],
            ['backdrop', 'cb', 'Backdrop', null, true],
            ['bgColor', 'co', 'Backdrop Color', null, '#0b0716'],
            ['seed', 'sl', 'Seed', rg(1, 100, '', 1), 1]
        ]
    }, bgShape('SaaSFlow Blobs BG'), function (S) {
        var d = TOOLS.blobsBg, K = kx(d), i;
        for (i = 0; i < BLOB_MAX; i++) {
            var nm = 'Blob ' + (i + 1);
            var g = [X_HASH,
                'var sfI = ' + i + ', sfSd = ' + K('Seed') + ' * 7.31 + sfI * 4.17;',
                'function sfH(k) { return sfHash(sfSd + k * 1.37); }',
                'var sfW = thisComp.width, sfHh = thisComp.height, sfC = (time - inPoint) * ' + K('Speed') + ' * (0.6 + 0.8 * sfH(3)), sfTv = clamp(' + K('Travel') + ', 0, 100) / 100;',
                // sized from the frame's long side (from its width, a tall frame got small blobs) and spread over it:
                // one band each down the frame, across it by the golden ratio (at random, five blobs left the top of
                // a tall frame empty: self check 10)
                'var sfD = Math.max(sfW, sfHh) * ' + K('Size') + ' / 100 * (0.7 + 0.6 * sfH(4));',
                'var sfNb = Math.max(Math.round(' + K('Blobs') + '), 1);',
                'var sfU = (sfHash(' + K('Seed') + ' * 3.17) + sfI * 0.618034 + (sfH(1) - 0.5) * 0.15) % 1, sfV = (sfI + 0.5 + (sfH(2) - 0.5) * 0.5) / sfNb;'].join('\n') + '\n';
            addShapeGroup(S, [], nm);
            gEllipse(S, [nm], 'Blob Shape', g + '[sfD * (1 + 0.15 * Math.sin(2 * Math.PI * sfC + sfI)), sfD * (1 + 0.15 * Math.cos(2 * Math.PI * sfC * 0.7 + sfI))];');
            gFill(S, [nm], 'Blob Fill', '[' + K('Color 1') + ', ' + K('Color 2') + ', ' + K('Color 3') + '][' + (i % 3) + '];');
            gExpr(S, [nm], 'ADBE Vector Position', g + '[(sfU - 0.5) * sfW * 0.8 + sfTv * sfW * 0.3 * Math.sin(2 * Math.PI * (sfC + sfH(5))), (sfV - 0.5) * sfHh * 0.85 + sfTv * sfHh * 0.3 * Math.cos(2 * Math.PI * (sfC * 0.8 + sfH(6)))];');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', '(' + i + ' < Math.round(' + K('Blobs') + ')) ? clamp(' + K('Blob Opacity') + ', 0, 100) : 0;');
        }
        addShapeGroup(S, [], 'Backdrop');
        gRect(S, ['Backdrop'], 'Backdrop Rect', 'var sfB = Math.max(' + K('Softness') + ', 0) * 3 + 8;\n[thisComp.width + sfB, thisComp.height + sfB];');
        gFill(S, ['Backdrop'], 'Backdrop Fill', K('Backdrop Color') + ';');
        gExpr(S, ['Backdrop'], 'ADBE Vector Group Opacity', '(' + K('Backdrop') + ' != 0) ? 100 : 0;');
        // Fast Box Blur, three passes: as soft as a Gaussian, and it cannot dip below the colours it blurs. A large
        // Gaussian Blur left a rim darker than the backdrop round each blob (self check 10: 0,0,17 against 11,7,22)
        var bl = addFxAny(S, ['ADBE Box Blur2'], d.prefix + 'Soften FX');
        if (bl) {
            wire(bl, [[['ADBE Box Blur2-0001', 1], 'Math.max(' + K('Softness') + ', 0) * 0.55;'], [['ADBE Box Blur2-0002', 2], 3], [['ADBE Box Blur2-0004', 4], 1]]);
        } else {
            bl = rigFx(S, d, 'ADBE Gaussian Blur 2', 'Soften FX');
            wire(bl, [[['ADBE Gaussian Blur 2-0001', 1], 'Math.max(' + K('Softness') + ', 0);'], [['ADBE Gaussian Blur 2-0003', 3], 1]]);
        }
        bgBottom(S);
    });

    // ---------------- Arrow: a curved, straight or hand-drawn arrow that draws itself towards a point ----------------
    // the arrow runs from the layer's [0, 0] (tail) to Length along Angle; with a layer selected its head points
    // at that layer's centre
    function arrowMaker(c, p, ctx, targets) {
        var pos = null, i, L = num(p.length, 360), a = num(p.angle, -25) * Math.PI / 180, v = [Math.cos(a), Math.sin(a)];
        for (i = 0; i < ctx.sel.length; i++) { var O = rigLayerFor(TOOLS.arrowDraw, ctx.sel[i]); if (O) { pos = positionAt(O, c.time); break; } }
        if (!pos && targets.length) { var cc = compCenter(targets[0], c.time); pos = [cc[0] - v[0] * (L + 40), cc[1] - v[1] * (L + 40)]; }
        if (!pos) { pos = [c.width / 2 - v[0] * L / 2, c.height / 2 - v[1] * L / 2]; }
        var S = newShapeLayer(c, 'SaaSFlow Arrow');
        try { S.label = 10; } catch (e0) {}
        try { tr(S).property('ADBE Position').setValue([pos[0], pos[1]]); } catch (e1) {}
        return S;
    }
    // sfPts: the arrow's polyline (24 segments, wobbled), sfF: how much of it is drawn, sfHp / sfHa: head point and angle
    function arrowCode(d) {
        var K = kx(d), R = kr(d);
        return [X_EASE, X_HASH,
            'var sfL = Math.max(' + K('Length') + ', 1), sfA = ' + K('Angle') + ' * Math.PI / 180, sfB = ' + K('Bend') + ' / 100, sfWb = Math.max(' + K('Wobble') + ', 0);',
            'var sfEx = Math.cos(sfA) * sfL, sfEy = Math.sin(sfA) * sfL, sfCx = sfEx / 2 - Math.sin(sfA) * sfB * sfL / 2, sfCy = sfEy / 2 + Math.cos(sfA) * sfB * sfL / 2;',
            'var sfFr = Math.floor(time * 8), sfPts = [], sfN = 24;',
            'for (var i = 0; i <= sfN; i++) {',
            '  var u = i / sfN, x = 2 * (1 - u) * u * sfCx + u * u * sfEx, y = 2 * (1 - u) * u * sfCy + u * u * sfEy;',
            '  var w = (i > 0 && i < sfN) ? sfWb * (sfHash(i * 3.3 + sfFr * 0.71) - 0.5) * 2 * Math.sin(Math.PI * u) : 0;',
            '  sfPts.push([x - Math.sin(sfA) * w, y + Math.cos(sfA) * w]);',
            '}',
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfZ = ' + R('Easing') + ', sfMd = ' + R('Mode') + ', sfT = time - inPoint - ' + K('Start') + ';',
            'var sfFi = sfE(clamp(sfT / sfD, 0, 1), sfZ), sfFo = sfE(clamp((time - (outPoint - sfD)) / sfD, 0, 1), sfZ);',
            'var sfF = (sfMd == 1) ? sfFi : ((sfMd == 2) ? 1 - sfFo : ((time < (inPoint + outPoint) / 2) ? sfFi : 1 - sfFo));',
            'if (!' + onX(d) + ') { sfF = 1; }',
            'sfF = clamp(sfF, 0, 1);',
            'var sfTot = 0, sfSeg = [];',
            'for (var j = 1; j <= sfN; j++) { var l = Math.sqrt(Math.pow(sfPts[j][0] - sfPts[j - 1][0], 2) + Math.pow(sfPts[j][1] - sfPts[j - 1][1], 2)); sfSeg.push(l); sfTot += l; }',
            'var sfLeft = sfTot * sfF, sfHp = sfPts[0], sfHa = Math.atan2(sfPts[1][1] - sfPts[0][1], sfPts[1][0] - sfPts[0][0]);',
            'for (var k = 1; k <= sfN; k++) {',
            '  var s = sfSeg[k - 1], q = (s > 0) ? Math.min(sfLeft / s, 1) : 1;',
            '  sfHa = Math.atan2(sfPts[k][1] - sfPts[k - 1][1], sfPts[k][0] - sfPts[k - 1][0]);',
            '  sfHp = [sfPts[k - 1][0] + (sfPts[k][0] - sfPts[k - 1][0]) * q, sfPts[k - 1][1] + (sfPts[k][1] - sfPts[k - 1][1]) * q];',
            '  sfLeft -= s;',
            '  if (sfLeft <= 0) { break; }',
            '}'].join('\n') + '\n';
    }
    function arrowCaps(S, p) {
        if (!p.hasOwnProperty('round')) { return; }
        gCap(S, ['Shaft'], 'Shaft Stroke', isOn(p.round) ? 2 : 1);
    }
    creatorTool({
        id: 'arrowDraw', title: 'Arrow', prefix: 'Arrow - ',
        controls: [
            ['length', 'sl', 'Length', rg(10, 3000, 'px', 1), 360],
            ['angle', 'sl', 'Angle', rg(-180, 180, 'deg', 1), -25],
            ['bend', 'sl', 'Bend', rg(-150, 150, '%', 1), 35],
            ['wobble', 'sl', 'Wobble', rg(0, 40, 'px', 0.5), 0],
            ['thickness', 'sl', 'Thickness', rg(0.5, 60, 'px', 0.5), 7],
            ['color', 'co', 'Color', null, '#f0abfc'],
            ['head', 'dd', 'Head', dd('Open|Filled|None', 'open|filled|none'), 'open'],
            ['headSize', 'sl', 'Head Size', rg(2, 200, 'px', 0.5), 30],
            ['dashed', 'cb', 'Dashed', null, false],
            ['round', 'cb', 'Round Ends', null, true],
            ['tailDot', 'cb', 'Tail Dot', null, false],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0.2]
        ],
        update: arrowCaps
    }, arrowMaker, function (S, p) {
        var d = TOOLS.arrowDraw, K = kx(d), R = kr(d), g = arrowCode(d), cap = isOn(p.round === undefined ? true : p.round) ? 2 : 1;
        var hs = 'var sfHs = Math.max(' + K('Head Size') + ', 0.1);\n';
        addShapeGroup(S, [], 'Head');
        gPath(S, ['Head'], 'Head Path', hs + R('Head') + ' == 2 ? createPath([[-sfHs, -sfHs * 0.6], [0, 0], [-sfHs, sfHs * 0.6]], [], [], true) : createPath([[-sfHs, -sfHs * 0.6], [0, 0], [-sfHs, sfHs * 0.6]], [], [], false);');
        gStroke(S, ['Head'], 'Head Stroke', K('Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', null, 2);
        gFill(S, ['Head'], 'Head Fill', K('Color') + ';', '(' + R('Head') + ' == 2) ? 100 : 0;');
        addShapeGroup(S, [], 'Tail');
        gEllipse(S, ['Tail'], 'Tail Dot', 'var sfT = Math.max(' + K('Thickness') + ', 0.1) * 2.4;\n[sfT, sfT];');
        gFill(S, ['Tail'], 'Tail Fill', K('Color') + ';');
        addShapeGroup(S, [], 'Shaft');
        gPath(S, ['Shaft'], 'Shaft Path', g + 'createPath(sfPts, [], [], false);');
        gTrim(S, ['Shaft'], 'Draw', null, g + 'sfF * 100;', null);
        gStroke(S, ['Shaft'], 'Shaft Stroke', K('Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', null, cap);
        gDash(S, ['Shaft'], 'Shaft Stroke', '(' + K('Dashed') + ' != 0) ? Math.max(' + K('Thickness') + ', 0.1) * 2.2 : 0;', '(' + K('Dashed') + ' != 0) ? Math.max(' + K('Thickness') + ', 0.1) * 2 : 0;');
        gExpr(S, ['Head'], 'ADBE Vector Position', g + 'sfHp;');
        gExpr(S, ['Head'], 'ADBE Vector Rotation', g + 'sfHa * 180 / Math.PI;');
        gExpr(S, ['Head'], 'ADBE Vector Scale', g + 'var sfK = 100 * clamp(sfF / 0.15, 0, 1);\n[sfK, sfK];');
        gExpr(S, ['Head'], 'ADBE Vector Group Opacity', g + '(' + R('Head') + ' != 3 && sfF > 0.01) ? 100 : 0;');
        gExpr(S, ['Tail'], 'ADBE Vector Group Opacity', g + '(' + K('Tail Dot') + ' != 0 && sfF > 0.001) ? 100 : 0;');
    });

    // ---------------- Mark Around: a hand-drawn circle, box, underline, strike or cross drawn round a layer ----------------
    // a shape layer parented to the layer, so it follows it (and its 3D); the path is rebuilt from the layer's
    // bounds every frame
    var MARK_AROUND = {
        id: 'markAround', title: 'Mark Around', prefix: 'Mark - ', helpers: ['markAround'], hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Circle|Box|Underline|Strike|Cross', 'circle|box|underline|strike|cross'), 'circle'],
            ['color', 'co', 'Color', null, '#f43f5e'],
            ['thickness', 'sl', 'Thickness', rg(0.5, 40, 'px', 0.5), 6],
            ['padding', 'sl', 'Padding', rg(-100, 300, 'px', 1), 24],
            ['overshoot', 'sl', 'Overshoot', rg(0, 60, '%', 1), 14],
            ['wobble', 'sl', 'Wobble', rg(0, 30, 'px', 0.5), 4],
            ['boil', 'cb', 'Boil', null, false],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    };
    function markPath(d, second) {
        var K = kx(d, 'parent.'), R = kr(d, 'parent.');
        return [X_HASH,
            'var sfR = parent.sourceRectAtTime(time, false), sfPd = ' + K('Padding') + ', sfSt = ' + R('Style') + ', sfWb = Math.max(' + K('Wobble') + ', 0);',
            'var sfX0 = sfR.left - sfPd, sfX1 = sfR.left + sfR.width + sfPd, sfY0 = sfR.top - sfPd, sfY1 = sfR.top + sfR.height + sfPd;',
            'var sfCx = (sfX0 + sfX1) / 2, sfCy = (sfY0 + sfY1) / 2, sfOv = clamp(' + K('Overshoot') + ', 0, 60) / 100;',
            'var sfFr = (' + K('Boil') + ' != 0) ? Math.floor(time * 8) : 0;',
            'function sfJ(i, k) { return (sfWb > 0) ? sfWb * (sfHash(i * 7.13 + k * 3.1 + sfFr * 0.37) - 0.5) * 2 : 0; }',
            'var sfP = [];',
            (second ?
                'if (sfSt == 5) { sfP = [[sfX1 + sfJ(1, 3), sfY0 + sfJ(2, 3)], [(sfX0 + sfX1) / 2 + sfJ(3, 3), sfCy + sfJ(4, 3)], [sfX0 + sfJ(5, 3), sfY1 + sfJ(6, 3)]]; }\n' +
                'else { sfP = [[sfX0, sfY1], [sfX0, sfY1]]; }' :
                ['if (sfSt == 1) {',
                    '  var n = 48, a0 = -100 * Math.PI / 180, turn = 2 * Math.PI * (1 + sfOv), rx = (sfX1 - sfX0) / 2, ry = (sfY1 - sfY0) / 2;',
                    '  for (var i = 0; i <= n; i++) { var u = i / n, a = a0 + turn * u, k = 1 + 0.07 * u; sfP.push([sfCx + Math.cos(a) * rx * k + sfJ(i, 1), sfCy + Math.sin(a) * ry * k + sfJ(i, 2)]); }',
                    '} else if (sfSt == 2) {',
                    '  var ox = (sfX1 - sfX0) * sfOv * 0.5;',
                    '  sfP = [[sfX0 + sfJ(1, 1), sfY0 + sfJ(1, 2)], [sfX1 + sfJ(2, 1), sfY0 + sfJ(2, 2)], [sfX1 + sfJ(3, 1), sfY1 + sfJ(3, 2)], [sfX0 + sfJ(4, 1), sfY1 + sfJ(4, 2)], [sfX0 + sfJ(5, 1), sfY0 + sfJ(5, 2)], [sfX0 + ox + sfJ(6, 1), sfY0 + sfJ(6, 2)]];',
                    '} else if (sfSt == 3) {',
                    '  var y = sfR.top + sfR.height + sfPd * 0.5;',
                    '  for (var j = 0; j <= 12; j++) { var v = j / 12; sfP.push([sfX0 + (sfX1 - sfX0) * v + sfJ(j, 1) * 0.3, y - Math.sin(Math.PI * v) * (sfY1 - sfY0) * 0.04 + sfJ(j, 2) * 0.5]); }',
                    '} else if (sfSt == 4) {',
                    '  sfP = [[sfR.left - sfPd * 0.3 + sfJ(1, 1), sfCy + (sfY1 - sfY0) * 0.04 + sfJ(1, 2)], [sfCx + sfJ(2, 1), sfCy + sfJ(2, 2)], [sfR.left + sfR.width + sfPd * 0.3 + sfJ(3, 1), sfCy - (sfY1 - sfY0) * 0.04 + sfJ(3, 2)]];',
                    '} else {',
                    '  sfP = [[sfX0 + sfJ(1, 1), sfY0 + sfJ(1, 2)], [sfCx + sfJ(2, 1), sfCy + sfJ(2, 2)], [sfX1 + sfJ(3, 1), sfY1 + sfJ(3, 2)]];',
                    '}'].join('\n')),
            'createPath(sfP, [], [], false);'].join('\n');
    }
    layerTool(MARK_AROUND, function (L, p, ctx) {
        var d = TOOLS.markAround, K = kx(d, 'parent.');
        var S = newChildShape(ctx.comp, L, L.name + ' Mark', false);
        mark(S, 'markAround');
        addShapeGroup(S, [], 'Mark');
        gPath(S, ['Mark'], 'Stroke 1', markPath(d, false));
        gPath(S, ['Mark'], 'Stroke 2', markPath(d, true));
        var tm = addShapeItem(S, ['Mark'], 'ADBE Vector Filter - Trim', 'Draw');
        // one stroke after the other (the cross's second stroke follows the first)
        try { tm.property('ADBE Vector Trim Type').setValue(2); } catch (e0) {}
        setExpr(tm.property('ADBE Vector Trim End'), decoProgress(d) + '\nclamp(sfP, 0, 1) * 100;');
        gStroke(S, ['Mark'], 'Ink', K('Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', null, 2);
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? 100 : 0;');
    });

    // ---------------- Callout: a dot on a point, a leader line out to a label shelf, and the label ----------------
    function calloutCode(d, px) {
        var K = kx(d, px), R = kr(d, px), tx = px ? 'thisLayer' : 'effect("SaaSFlow Callout Text")(1)';
        return [X_EASE,
            'var sfDr = ' + R('Direction') + ', sfSx = (sfDr == 2 || sfDr == 4) ? -1 : 1, sfSy = (sfDr <= 2) ? -1 : 1;',
            'var sfTw = 0;',
            'try { var sfTx = ' + tx + ', sfTr = sfTx.sourceRectAtTime(time, false); sfTw = sfTr.width * ' + K('Label Size') + ' / 100; } catch (eTx) { sfTw = 0; }',
            'var sfEx = sfSx * ' + K('Run') + ', sfEy = sfSy * ' + K('Rise') + ', sfShelf = Math.max(' + K('Shelf') + ', sfTw + 24), sfFx = sfEx + sfSx * sfShelf;',
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfT = ' + uiTime(d, px) + ', sfZ = ' + R('Easing') + ';',
            'var sfDot = sfE(clamp(sfT / (sfD * 0.3), 0, 1), 3), sfLn = sfE(clamp((sfT - sfD * 0.15) / (sfD * 0.6), 0, 1), sfZ), sfLb = sfE(clamp((sfT - sfD * 0.6) / (sfD * 0.4), 0, 1), sfZ);',
            'if (!' + onX(d, px) + ') { sfDot = 1; sfLn = 1; sfLb = 1; }'].join('\n') + '\n';
    }
    creatorTool({
        id: 'callout', title: 'Callout', prefix: 'Callout - ', helpers: ['calloutText'],
        controls: [
            ['direction', 'dd', 'Direction', dd('Up Right|Up Left|Down Right|Down Left', 'ur|ul|dr|dl'), 'ur'],
            ['rise', 'sl', 'Rise', rg(0, 1500, 'px', 1), 140],
            ['run', 'sl', 'Run', rg(0, 1500, 'px', 1), 90],
            ['shelf', 'sl', 'Shelf', rg(0, 2000, 'px', 1), 220],
            ['dot', 'sl', 'Dot Size', rg(0, 120, 'px', 0.5), 16],
            ['pulse', 'cb', 'Pulse', null, true],
            ['color', 'co', 'Color', null, '#f0abfc'],
            ['thickness', 'sl', 'Thickness', rg(0.5, 30, 'px', 0.5), 3],
            ['labelSize', 'sl', 'Label Size', rg(6, 300, 'px', 1), 36],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            ['duration', 'sl', 'Duration', rg(0.1, 5, 's', 0.05), 1],
            UI_START
        ]
    }, genShape('SaaSFlow Callout', 'callout'), function (S, p, ctx) {
        var d = TOOLS.callout, K = kx(d), g = calloutCode(d, '');
        var L = genText(ctx.comp, S, 'calloutText', 'New feature', 'c');
        var ref = addFx(S, 'ADBE Layer Control', 'SaaSFlow Callout Text');
        try { ref.property(1).setValue(L.index); } catch (e0) {}
        addShapeGroup(S, [], 'Dot');
        gEllipse(S, ['Dot'], 'Dot Shape', g + 'var sfS = Math.max(' + K('Dot Size') + ', 0) * sfDot;\n[sfS, sfS];');
        gFill(S, ['Dot'], 'Dot Fill', K('Color') + ';');
        addShapeGroup(S, [], 'Pulse');
        gEllipse(S, ['Pulse'], 'Pulse Shape', g + 'var sfPh = ((time - inPoint) * 0.8) % 1, sfS = Math.max(' + K('Dot Size') + ', 0) * (1 + 2.2 * sfPh);\n[sfS, sfS];');
        gStroke(S, ['Pulse'], 'Pulse Stroke', K('Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', g + 'var sfPh = ((time - inPoint) * 0.8) % 1;\n(' + K('Pulse') + ' != 0) ? 100 * (1 - sfPh) * sfDot : 0;', 1);
        addShapeGroup(S, [], 'Leader');
        gPath(S, ['Leader'], 'Leader Path', g + 'createPath([[0, 0], [sfEx, sfEy], [sfFx, sfEy]], [], [], false);');
        gTrim(S, ['Leader'], 'Draw', null, g + 'sfLn * 100;', null);
        gStroke(S, ['Leader'], 'Leader Stroke', K('Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', null, 2);
        // the label: centred over the shelf, rising into place as the line arrives
        var gl = calloutCode(d, 'parent.');
        setExpr(tr(L).property('ADBE Scale'), 'var sfS = ' + kx(d, 'parent.')('Label Size') + ';\n[sfS, sfS];');
        setExpr(tr(L).property('ADBE Position'), gl + 'var sfR = sourceRectAtTime(time, false), sfK = ' + kx(d, 'parent.')('Label Size') + ' / 100;\n' +
            '[(sfEx + sfFx) / 2, sfEy - 14 - (sfR.top + sfR.height) * sfK + 16 * (1 - sfLb)];');
        setExpr(tr(L).property('ADBE Opacity'), gl + '100 * sfLb;');
    });

    // ---------------- Animated Shape: polygon, star, circle or rounded square that pops, draws, spins or morphs ----------------
    function shapeCode(d) {
        var K = kx(d), R = kr(d);
        return [X_EASE,
            'var sfSh = ' + R('Shape') + ', sfSz = Math.max(' + K('Size') + ', 0.1), sfAn = ' + R('Animation') + ', sfZ = ' + R('Easing') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfT = time - inPoint - ' + K('Start') + ', sfU = clamp(sfT / sfD, 0, 1), sfK = sfE(sfU, sfZ), sfLp = Math.max(sfT, 0) * ' + K('Loop Speed') + ';',
            'if (!' + onX(d) + ') { sfU = 1; sfK = 1; sfLp = 0; }',
            'var sfPts = clamp(' + K('Points') + ', 3, 40);',
            'if (sfAn == 4) { sfPts = 3 + (sfPts - 3) * clamp(sfK, 0, 1.2); }'].join('\n') + '\n';
    }
    creatorTool({
        id: 'shapeAnim', title: 'Animated Shape', prefix: 'Shape - ',
        controls: [
            ['shape', 'dd', 'Shape', dd('Polygon|Star|Circle|Rounded Square', 'polygon|star|circle|square'), 'star'],
            ['points', 'sl', 'Points', rg(3, 40, '', 1), 5],
            ['size', 'sl', 'Size', rg(2, 2000, 'px', 1), 240],
            ['inner', 'sl', 'Inner Radius', rg(5, 100, '%', 1), 48],
            ['roundness', 'sl', 'Roundness', rg(0, 100, '%', 1), 8],
            ['fill', 'cb', 'Fill', null, true],
            ['fillColor', 'co', 'Fill Color', null, '#a855f7'],
            ['strokeWidth', 'sl', 'Stroke Width', rg(0, 60, 'px', 0.5), 0],
            ['strokeColor', 'co', 'Stroke Color', null, '#f0abfc'],
            ['anim', 'dd', 'Animation', dd('Pop In|Draw On|Spin In|Morph Points|Pulse Loop|Spin Loop', 'pop|draw|spin|morph|pulse|loop'), 'pop'],
            ['speed', 'sl', 'Loop Speed', rg(0, 5, 'x', 0.05), 1],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            UI_START
        ]
    }, genShape('SaaSFlow Shape', 'shapeAnim'), function (S) {
        var d = TOOLS.shapeAnim, K = kx(d), g = shapeCode(d);
        // a star and a polygon (a polystar's type takes no expression), an ellipse and a rectangle: the ones not
        // chosen have no size
        addShapeGroup(S, [], 'Shape');
        var kinds = [['Star Path', 1, 2], ['Polygon Path', 2, 1]], i;
        for (i = 0; i < kinds.length; i++) {
            var st = addShapeItem(S, ['Shape'], 'ADBE Vector Shape - Star', kinds[i][0]);
            try { st.property('ADBE Vector Star Type').setValue(kinds[i][1]); } catch (e0) {}
            setExpr(st.property('ADBE Vector Star Points'), g + 'sfPts;');
            setExpr(st.property('ADBE Vector Star Outer Radius'), g + '(sfSh == ' + kinds[i][2] + ') ? sfSz / 2 : 0;');
            if (kinds[i][1] === 1) { setExpr(st.property('ADBE Vector Star Inner Radius'), g + '(sfSh == 2) ? sfSz / 2 * clamp(' + K('Inner Radius') + ', 5, 100) / 100 : 0;'); }
            setExpr(st.property('ADBE Vector Star Outer Roundess'), 'clamp(' + K('Roundness') + ', 0, 100);');
        }
        gEllipse(S, ['Shape'], 'Circle Path', g + '(sfSh == 3) ? [sfSz, sfSz] : [0, 0];');
        gRect(S, ['Shape'], 'Square Path', g + '(sfSh == 4) ? [sfSz, sfSz] : [0, 0];', null, 'clamp(' + K('Roundness') + ', 0, 100) / 100 * ' + K('Size') + ' / 2;');
        gTrim(S, ['Shape'], 'Draw', null, g + '(sfAn == 2) ? 100 * clamp(sfK, 0, 1) : 100;', null);
        // drawing on needs a line even with Stroke Width 0
        gStroke(S, ['Shape'], 'Outline', K('Stroke Color') + ';', g + 'var sfSw = Math.max(' + K('Stroke Width') + ', 0);\n(sfAn == 2 && sfSw == 0 && sfU < 1) ? Math.max(sfSz * 0.02, 2) : sfSw;',
            g + 'var sfSw = Math.max(' + K('Stroke Width') + ', 0);\n(sfSw > 0 || (sfAn == 2 && sfU < 1)) ? 100 : 0;', 2);
        gFill(S, ['Shape'], 'Fill', K('Fill Color') + ';', g + 'var sfFo = (' + K('Fill') + ' != 0) ? 100 : 0;\n(sfAn == 2) ? sfFo * clamp((sfU - 0.6) / 0.4, 0, 1) : sfFo;');
        gExpr(S, ['Shape'], 'ADBE Vector Scale', g + 'var sfS = 100;\nif (sfAn == 1 || sfAn == 3) { sfS = 100 * sfK; }\nif (sfAn == 5) { sfS = 100 * (1 + 0.08 * Math.sin(2 * Math.PI * sfLp)) * clamp(sfU * 3, 0, 1); }\n[sfS, sfS];');
        gExpr(S, ['Shape'], 'ADBE Vector Rotation', g + '(sfAn == 3) ? -180 * (1 - sfK) : ((sfAn == 6) ? 360 * sfLp * 0.25 : 0);');
        gExpr(S, ['Shape'], 'ADBE Vector Group Opacity', g + '(sfT >= 0 || !' + onX(d) + ') ? 100 : 0;');
    });

    // ---------------- Wave Lines: flowing sine, noise or pulse lines with a colour ramp across them ----------------
    var WAVE_MAX = 6;
    creatorTool({
        id: 'waveLines', title: 'Wave Lines', prefix: 'Wave - ',
        controls: [
            ['style', 'dd', 'Style', dd('Sine|Noise|Pulse', 'sine|noise|pulse'), 'sine'],
            ['lines', 'sl', 'Lines', rg(1, WAVE_MAX, '', 1), 3],
            ['width', 'sl', 'Width', rg(20, 4000, 'px', 1), 1200],
            ['amplitude', 'sl', 'Amplitude', rg(0, 600, 'px', 1), 60],
            ['wavelength', 'sl', 'Wavelength', rg(10, 3000, 'px', 1), 420],
            ['speed', 'sl', 'Speed', rg(-5, 5, 'x', 0.05), 0.5],
            ['spacing', 'sl', 'Line Spacing', rg(0, 300, 'px', 0.5), 26],
            ['phase', 'sl', 'Phase Step', rg(0, 100, '%', 1), 20],
            ['taper', 'cb', 'Taper Ends', null, true],
            ['thickness', 'sl', 'Thickness', rg(0.5, 40, 'px', 0.5), 4],
            ['color1', 'co', 'Color 1', null, '#a855f7'],
            ['color2', 'co', 'Color 2', null, '#22d3ee'],
            ['drawOn', 'sl', 'Draw On', rg(0, 5, 's', 0.05), 0.8]
        ]
    }, genShape('SaaSFlow Waves', 'waveLines'), function (S) {
        var d = TOOLS.waveLines, K = kx(d), R = kr(d), i;
        for (i = 0; i < WAVE_MAX; i++) {
            var nm = 'Wave ' + (i + 1);
            var g = [X_MIX,
                'var sfI = ' + i + ', sfN = clamp(Math.round(' + K('Lines') + '), 1, ' + WAVE_MAX + '), sfW = Math.max(' + K('Width') + ', 1), sfA = ' + K('Amplitude') + ', sfWl = Math.max(' + K('Wavelength') + ', 1);',
                'var sfT = (' + onX(d) + ') ? (time - inPoint) * ' + K('Speed') + ' : 0, sfPh = sfI * clamp(' + K('Phase Step') + ', 0, 100) / 100, sfSt = ' + R('Style') + ', sfY0 = (sfI - (sfN - 1) / 2) * ' + K('Line Spacing') + ';'].join('\n') + '\n';
            var path = g + ['var sfP = [], sfM = 80;',
                'for (var j = 0; j <= sfM; j++) {',
                '  var u = j / sfM, x = -sfW / 2 + sfW * u, q = x / sfWl - sfT - sfPh, y = 0;',
                '  if (sfSt == 1) { y = Math.sin(2 * Math.PI * q); }',
                '  else if (sfSt == 2) { y = noise(q * 1.7 + sfI * 9.3) * 1.4; }',
                '  else { var r = q - Math.floor(q) - 0.5; y = Math.exp(-r * r * 40) * 1.6 - 0.2; }',
                '  var tp = (' + K('Taper Ends') + ' != 0) ? Math.sin(Math.PI * u) : 1;',
                '  sfP.push([x, sfY0 + sfA * tp * y]);',
                '}',
                'createPath(sfP, [], [], false);'].join('\n');
            addShapeGroup(S, [], nm);
            gPath(S, [nm], 'Wave Path', path);
            gTrim(S, [nm], 'Draw', null, 'var sfDo = ' + K('Draw On') + ';\n(sfDo > 0) ? 100 * clamp((time - inPoint - ' + i + ' * 0.08) / sfDo, 0, 1) : 100;', null);
            gStroke(S, [nm], 'Wave Stroke', g + 'sfMix(' + K('Color 1') + ', ' + K('Color 2') + ', (sfN > 1) ? sfI / (sfN - 1) : 0);', 'Math.max(' + K('Thickness') + ', 0.1);', null, 2);
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + '(sfI < sfN) ? 100 : 0;');
        }
    });

    // ---------------- Liquid Blob: an organic shape that wobbles and morphs, smooth all round ----------------
    creatorTool({
        id: 'liquidBlob', title: 'Liquid Blob', prefix: 'Blob - ',
        controls: [
            ['size', 'sl', 'Size', rg(4, 3000, 'px', 1), 320],
            ['points', 'sl', 'Points', rg(4, 16, '', 1), 8],
            ['wobble', 'sl', 'Wobble', rg(0, 80, '%', 1), 22],
            ['speed', 'sl', 'Speed', rg(0, 5, 'x', 0.05), 0.4],
            ['smooth', 'sl', 'Smoothness', rg(0, 150, '%', 1), 100],
            ['spin', 'sl', 'Spin', rg(-180, 180, 'deg/s', 1), 8],
            ['fill', 'cb', 'Fill', null, true],
            ['fillColor', 'co', 'Fill Color', null, '#a855f7'],
            ['strokeWidth', 'sl', 'Stroke Width', rg(0, 60, 'px', 0.5), 0],
            ['strokeColor', 'co', 'Stroke Color', null, '#f0abfc'],
            ['glow', 'sl', 'Glow', rg(0, 100, '%', 1), 30],
            ['seed', 'sl', 'Seed', rg(1, 100, '', 1), 1]
        ]
    }, genShape('SaaSFlow Blob', 'liquidBlob'), function (S) {
        var d = TOOLS.liquidBlob, K = kx(d);
        var path = ['var sfN = clamp(Math.round(' + K('Points') + '), 4, 16), sfR = Math.max(' + K('Size') + ', 1) / 2, sfWb = clamp(' + K('Wobble') + ', 0, 80) / 100;',
            'var sfT = (' + onX(d) + ') ? (time - inPoint) * ' + K('Speed') + ' : 0, sfSd = ' + K('Seed') + ' * 13.7, sfSm = clamp(' + K('Smoothness') + ', 0, 150) / 100;',
            'var sfP = [], sfI = [], sfO = [], i;',
            'for (i = 0; i < sfN; i++) { var a = 2 * Math.PI * i / sfN, r = sfR * (1 + sfWb * noise(sfSd + i * 3.17 + sfT)); sfP.push([Math.cos(a) * r, Math.sin(a) * r]); }',
            'for (i = 0; i < sfN; i++) {',
            '  var pv = sfP[(i + sfN - 1) % sfN], nx = sfP[(i + 1) % sfN], tx = (nx[0] - pv[0]) / 6 * sfSm, ty = (nx[1] - pv[1]) / 6 * sfSm;',
            '  sfI.push([-tx, -ty]); sfO.push([tx, ty]);',
            '}',
            'createPath(sfP, sfI, sfO, true);'].join('\n');
        addShapeGroup(S, [], 'Blob');
        gPath(S, ['Blob'], 'Blob Path', path);
        gStroke(S, ['Blob'], 'Outline', K('Stroke Color') + ';', 'Math.max(' + K('Stroke Width') + ', 0);', '(' + K('Stroke Width') + ' > 0) ? 100 : 0;', 2);
        gFill(S, ['Blob'], 'Fill', K('Fill Color') + ';', '(' + K('Fill') + ' != 0) ? 100 : 0;');
        gExpr(S, ['Blob'], 'ADBE Vector Rotation', '(' + onX(d) + ') ? (time - inPoint) * ' + K('Spin') + ' : 0;');
        var gw = rigFx(S, d, 'ADBE Glo2', 'Glow FX');
        // round the blob (the blob stays on top); no radius at Glow 0: with one it was a dark halo round the blob
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad('', 'Math.max(' + K('Size') + ', 1) * 0.25', 'clamp(' + K('Glow') + ', 0, 100)')], [['ADBE Glo2-0004', 4], 'clamp(' + K('Glow') + ', 0, 100) / 100 * 1.5;'], [['ADBE Glo2-0005', 5], GLOW_BEHIND]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '40');
    });
