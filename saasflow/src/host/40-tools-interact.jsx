    // ==================================================================
    // INTERACTION
    // ==================================================================

    // ---------------- Cursor ----------------
    // pointer artwork, hotspot at [0, 0]
    var ARROW_SHAPE = {
        v: [[0, 0], [0, 23], [5.3, 18.2], [8.7, 26], [12.2, 24.5], [8.9, 16.8], [16, 16.8]],
        i: [], o: []
    };
    var HAND_SHAPE = {
        v: [[-3, 3], [3, 3], [3, 10.5], [6.2, 10.2], [9, 11.4], [11.6, 12.4], [14, 14.4], [14.6, 20], [11.5, 27], [2, 27], [-5.8, 18.8], [-5.2, 15.6], [-3, 16.6]],
        i: [[0, 0], [0, -4.2], [0, 0], [0, -2], [0, -2], [0, -2], [0, -2], [0, -3], [2.2, 0], [0, 0], [1.8, 2.2], [-1.4, 0.6], [0, 0]],
        o: [[0, -4.2], [0, 0], [0, -2], [0, -2], [0, -2], [0, -2], [0, 0], [0, 3], [0, 0], [-3.2, 0], [-1.2, -1.4], [1.2, -0.4], [0, 0]]
    };
    function cursorSched(n) {
        return [X_EASE,
            'var sfN = ' + n + ';',
            'var sfMv = Math.max(' + fx('Cursor - Move Time') + ', 0.05), sfHo = Math.max(' + fx('Cursor - Hold Time') + ', 0);',
            'var sfSeg = sfMv + sfHo;',
            'var sfEl = time - (inPoint + ' + fx('Cursor - Start') + ');',
            'var sfK = (sfEl <= 0) ? -1 : Math.floor(sfEl / sfSeg);',
            'var sfIn = (sfK >= 0 && sfK < sfN) ? sfEl - sfK * sfSeg : 0;',
            'var sfOnT = (sfK >= sfN) || (sfK >= 0 && sfIn >= sfMv);',
            'var sfKc = Math.floor((sfEl - sfMv) / sfSeg), sfTc = -1;',
            'if (sfEl >= sfMv && sfKc >= 0 && sfKc < sfN) { sfTc = sfEl - sfMv - sfKc * sfSeg; }',
            'var sfOn = ' + fx(HDR + 'Cursor') + ';'].join('\n');
    }
    function cursorPosExpr(n) {
        return [cursorSched(n),
            'function sfTgt(k) {',
            '  if (k <= 0) { return ' + fx('Cursor - Start Point') + '; }',
            '  var L = null;',
            '  try { L = effect("Cursor - Target " + k)(1); } catch (sfErr) { L = null; }',
            '  if (L == null) { return sfTgt(k - 1); }',
            '  var o = effect("Cursor - Offset " + k)(1).value;',
            '  var p = L.transform.position.value;',
            '  var c = [p[0] + o[0], p[1] + o[1]];',
            '  if (L.hasParent) { c = L.parent.toComp(c); }',
            '  return [c[0], c[1]];',
            '}',
            'var sfOut = [value[0], value[1]];',
            'if (sfOn != 0) {',
            '  var sfArc = ' + fx('Cursor - Arc') + ' / 100, sfEz = Math.round(' + fx('Cursor - Easing') + ');',
            '  if (sfK < 0) { sfOut = sfTgt(0); }',
            '  else if (sfK >= sfN) { sfOut = sfTgt(sfN); }',
            '  else if (sfIn >= sfMv) { sfOut = sfTgt(sfK + 1); }',
            '  else {',
            '    var sfA = sfTgt(sfK), sfB = sfTgt(sfK + 1), sfU = sfE(sfIn / sfMv, sfEz);',
            '    var sfDx = sfB[0] - sfA[0], sfDy = sfB[1] - sfA[1], sfBw = Math.sin(Math.PI * sfU) * sfArc;',
            '    sfOut = [sfA[0] + sfDx * sfU - sfDy * sfBw, sfA[1] + sfDy * sfU + sfDx * sfBw];',
            '  }',
            '}',
            'if (value.length > 2) { sfOut = [sfOut[0], sfOut[1], value[2]]; }',
            'sfOut;'].join('\n');
    }
    function cursorPressExpr(n) {
        return [cursorSched(n),
            'var sfS = 100;',
            'if (sfOn != 0 && ' + fx('Cursor - Click') + ' != 0 && sfTc >= 0) {',
            '  var sfX = (sfTc - 0.04) / 0.24;',
            '  if (sfX > 0 && sfX < 1) { sfS = 100 * (1 - 0.18 * Math.sin(Math.PI * sfX)); }',
            '}',
            '[sfS, sfS];'].join('\n');
    }
    function cursorStyleExpr(n, hand) {
        return [cursorSched(n),
            'var sfSty = Math.round(' + fx('Cursor - Style') + ');',
            'var sfHand = (sfSty == 2) || (sfSty == 3 && sfOnT && sfOn != 0);',
            (hand ? 'sfHand ? 100 : 0;' : 'sfHand ? 0 : 100;')].join('\n');
    }
    function cursorRippleSize(n) {
        return [cursorSched(n),
            'var sfR = (sfTc >= 0) ? clamp((sfTc - 0.04) / 0.6, 0, 1) : 1;',
            'var sfD = 8 + 64 * sfE(sfR, 1);',
            '[sfD, sfD];'].join('\n');
    }
    function cursorRippleOpacity(n) {
        return [cursorSched(n),
            'var sfO = 0;',
            'if (sfOn != 0 && ' + fx('Cursor - Ripple') + ' != 0 && sfTc >= 0.04 && sfTc <= 0.64) { sfO = 100 * (1 - clamp((sfTc - 0.04) / 0.6, 0, 1)); }',
            'sfO;'].join('\n');
    }
    var CURSOR_K = 1.6;
    function drawPointer(S, name, shp, n, hand) {
        addShapeGroup(S, [], name);
        var path = addShapeItem(S, [name], 'ADBE Vector Shape - Group', name + ' Path');
        var ins = shp.i.length ? shp.i : null, outs = shp.o.length ? shp.o : null;
        if (!ins) { ins = []; outs = []; for (var k = 0; k < shp.v.length; k++) { ins.push([0, 0]); outs.push([0, 0]); } }
        path.property('ADBE Vector Shape').setValue(makeShape(shp.v, ins, outs, true));
        var st = addShapeItem(S, [name], 'ADBE Vector Graphic - Stroke', name + ' Stroke');
        st.property('ADBE Vector Stroke Color').setValue([0.08, 0.06, 0.12, 1]);
        // a dark outline that shows the white pointer over white text too
        st.property('ADBE Vector Stroke Width').setValue(2.2);
        try { st.property('ADBE Vector Stroke Line Join').setValue(2); } catch (e0) {}
        var fl = addShapeItem(S, [name], 'ADBE Vector Graphic - Fill', name + ' Fill');
        setExpr(fl.property('ADBE Vector Fill Color'), fx('Cursor - Color') + ';');
        var g = groupAt(S, [name]);
        var gt = g.property('ADBE Vector Transform Group');
        setExpr(gt.property('ADBE Vector Scale'), cursorPressExpr(n));
        setExpr(gt.property('ADBE Vector Group Opacity'), cursorStyleExpr(n, hand));
    }
    function buildCursorLayer(c, targets, p, def) {
        var S = newShapeLayer(c, 'SaaSFlow Cursor');
        try { S.label = 10; } catch (e0) {}
        try { S.moveToBeginning(); } catch (e1) {}
        var sp = spanOf(targets);
        setSpan(S, sp[0], sp[1]);
        var n = targets.length;
        makeControls(S, def, p, {
            start: startFor(c, S, p),
            startPoint: p.startPoint || [c.width * 0.82, c.height * 0.86]
        });
        for (var k = 0; k < n; k++) {
            var lc = addFx(S, 'ADBE Layer Control', 'Cursor - Target ' + (k + 1));
            try { lc.property(1).setValue(targets[k].index); } catch (e2) {}
            var oc = addFx(S, 'ADBE Point Control', 'Cursor - Offset ' + (k + 1));
            try { oc.property(1).setValue(contentOffset(targets[k], sampleTime(targets[k]))); } catch (e3) {}
        }
        var sh = addFx(S, 'ADBE Drop Shadow', 'Cursor - Shadow FX');
        setParam(sh, ['ADBE Drop Shadow-0004', 4], 3);
        setParam(sh, ['ADBE Drop Shadow-0005', 5], 8);
        drawPointer(S, 'Arrow', ARROW_SHAPE, n, false);
        drawPointer(S, 'Hand', HAND_SHAPE, n, true);
        addShapeGroup(S, [], 'Ripple');
        var el = addShapeItem(S, ['Ripple'], 'ADBE Vector Shape - Ellipse', 'Ripple Shape');
        setExpr(el.property('ADBE Vector Ellipse Size'), cursorRippleSize(n));
        var rs = addShapeItem(S, ['Ripple'], 'ADBE Vector Graphic - Stroke', 'Ripple Stroke');
        setExpr(rs.property('ADBE Vector Stroke Color'), fx('Cursor - Ripple Color') + ';');
        rs.property('ADBE Vector Stroke Width').setValue(3);
        var rf = addShapeItem(S, ['Ripple'], 'ADBE Vector Graphic - Fill', 'Ripple Fill');
        setExpr(rf.property('ADBE Vector Fill Color'), fx('Cursor - Ripple Color') + ';');
        rf.property('ADBE Vector Fill Opacity').setValue(22);
        setExpr(groupAt(S, ['Ripple']).property('ADBE Vector Transform Group').property('ADBE Vector Group Opacity'), cursorRippleOpacity(n));
        setExpr(tr(S).property('ADBE Position'), cursorPosExpr(n));
        // the pointer is drawn for a comp 1080 pixels on its short side: Size 100% is that size on any comp
        // (2.1.0's check on a 2160x3840 comp: a cursor half as big). CURSOR_K: 26 pixels tall at 1080 (a desktop
        // pointer) was lost in a video frame (self check 10); 1.6 times that reads as a pointer on a phone screen
        setExpr(tr(S).property('ADBE Scale'), 'var sfS = ' + fx('Cursor - Size') + ' * ' + CURSOR_K + ' * Math.min(thisComp.width, thisComp.height) / 1080;\n[sfS, sfS];');
        return S;
    }
    function findCursor(c) {
        for (var i = 1; i <= c.numLayers; i++) { if (hasHeader(c.layer(i), TOOLS.cursor)) { return c.layer(i); } }
        return null;
    }
    function repointHover(c, oldCur, newCur) {
        for (var i = 1; i <= c.numLayers; i++) {
            var e = findFx(c.layer(i), 'Hover - Cursor Layer');
            if (!e) { continue; }
            try { if (e.property(1).value === oldCur.index) { e.property(1).setValue(newCur.index); } } catch (err) {}
        }
    }
    function cursorTargetsOf(S) {
        var out = [], k = 1;
        while (k < 500) {
            var e = findFx(S, 'Cursor - Target ' + k);
            if (!e) { break; }
            try { var i = e.property(1).value; if (i > 0) { out.push(S.containingComp.layer(i)); } } catch (err) {}
            k++;
        }
        return out;
    }

    T({
        id: 'cursor', title: 'Cursor', prefix: 'Cursor - ', motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Arrow', 'Hand', 'Auto'], values: ['arrow', 'hand', 'auto'] }, 'auto'],
            ['moveTime', 'sl', 'Move Time', null, 0.7],
            ['holdTime', 'sl', 'Hold Time', null, 0.8],
            ['arc', 'sl', 'Arc', null, 14],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['size', 'sl', 'Size', null, 100],
            ['click', 'cb', 'Click', null, true],
            ['ripple', 'cb', 'Ripple', null, true],
            ['color', 'co', 'Color', null, '#ffffff'],
            ['rippleColor', 'co', 'Ripple Color', null, '#a78bfa'],
            ['startPoint', 'pt', 'Start Point', { comp: true }, null],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, targets = [];
            for (var i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (!isAV(S) || hasHeader(S, this)) { continue; }
                targets.push(S);
            }
            if (!targets.length) { return fail('noSel'); }
            // keys on the rig these layers already have carry over to the new one (makeControls)
            var oldR = null, ck;
            for (var i0 = 0; i0 < ctx.sel.length && !oldR; i0++) { if (hasHeader(ctx.sel[i0], this)) { oldR = ctx.sel[i0]; } }
            if (!oldR && this.resolve) { try { oldR = this.resolve(targets[0]); } catch (eO) { oldR = null; } }
            if (oldR) { ck = controlKeys(oldR, this); if (ck) { CARRY_KEYS[this.id] = ck; } }
            var L = buildCursorLayer(c, targets, p, this);
            // replace cursors that were part of the selection; hover rigs follow the new cursor
            for (var j = 0; j < ctx.sel.length; j++) {
                var O = ctx.sel[j];
                if (O === L || !hasHeader(O, this)) { continue; }
                repointHover(c, O, L);
                try { O.remove(); } catch (eR) {}
            }
            return ok(targets.length, { created: L.name });
        },
        resolve: function (L) {
            var c = L.containingComp;
            for (var i = 1; i <= c.numLayers; i++) {
                var S = c.layer(i);
                if (!hasHeader(S, this)) { continue; }
                var ts = cursorTargetsOf(S);
                for (var k = 0; k < ts.length; k++) { if (ts[k].index === L.index) { return S; } }
            }
            return null;
        },
        read: function (S, out) { out.count = cursorTargetsOf(S).length; },
        remove: function (L) { if (hasHeader(L, this)) { try { L.remove(); } catch (e) {} } }
    });

    // ---------------- Hover ----------------
    function hoverCommon(off) {
        return [
            'if (' + fx(HDR + 'Hover') + ' == 0) { return v; }',
            'var sfMode = Math.round(' + fx('Hover - Mode') + '), sfRad = Math.max(' + fx('Hover - Radius') + ', 1), sfSm = Math.max(' + fx('Hover - Smooth') + ', 0);',
            'var sfAS = ' + fx('Hover - Animate Scale') + ', sfAR = ' + fx('Hover - Animate Rotation') + ', sfAP = ' + fx('Hover - Animate Position') + ';',
            'var sfMv = Math.round(' + fx('Hover - Move') + ');',
            'var sfSc = ' + fx('Hover - Scale') + ' / 100, sfAn = ' + fx('Hover - Angle') + ', sfDi = ' + fx('Hover - Distance') + ';',
            'var sfCur = null;',
            'if (sfMode == 1) { try { sfCur = effect("Hover - Cursor Layer")(1); } catch (sfErr) { sfCur = null; } }',
            'function sfCtr(t) {',
            '  var p = transform.position.valueAtTime(t);',
            '  var c = [p[0] + ' + off[0] + ', p[1] + ' + off[1] + '];',
            '  if (hasParent) { c = parent.toComp(c, t); }',
            '  return [c[0], c[1]];',
            '}',
            'function sfTip(t) { var q = sfCur.toComp(sfCur.transform.anchorPoint.valueAtTime(t), t); return [q[0], q[1]]; }',
            'var sfW = 0, sfDx = 0, sfDy = -1, sfSide = 1;',
            'var sfTa = time - (inPoint + ' + fx('Hover - Hover At') + '), sfEt = Math.max(' + fx('Hover - Ease Time') + ', 0.01), sfHo = Math.max(' + fx('Hover - Hold') + ', 0);',
            'var sfQ = clamp(sfTa / sfEt, 0, 1) - clamp((sfTa - sfEt - sfHo) / sfEt, 0, 1);',
            'if (sfCur != null) {',
            '  var sfAcc = 0, sfS = 6;',
            '  for (var i = 0; i < sfS; i++) {',
            '    var tt = time - sfSm * i / (sfS - 1);',
            '    var qd = clamp(1 - length(sfTip(tt), sfCtr(tt)) / sfRad, 0, 1);',
            '    sfAcc += qd * qd * (3 - 2 * qd);',
            '  }',
            '  sfW = sfAcc / sfS;',
            '  var a0 = sfTip(time), b0 = sfCtr(time), dl = Math.max(length(a0, b0), 0.001);',
            '  sfDx = (a0[0] - b0[0]) / dl; sfDy = (a0[1] - b0[1]) / dl;',
            '  sfSide = clamp((a0[0] - b0[0]) / (sfRad * 0.5), -1, 1);',
            '} else if (sfMode == 3) {',
            '  sfW = sfQ * sfQ * (3 - 2 * sfQ);',
            '} else {',
            '  sfW = clamp(' + fx('Hover - Amount') + ' / 100, 0, 1);',
            '}',
            'var sfK = 1 + ((sfAS != 0) ? sfSc * sfW : 0);',
            'var sfRot = (sfAR != 0) ? sfAn * sfW * sfSide * ((sfMv == 2) ? -1 : 1) : 0;',
            'var sfTx = 0, sfTy = 0;',
            'if (sfAP != 0) {',
            '  if (sfMv == 1 && sfCur != null) { sfTx = sfDx * sfDi * sfW; sfTy = sfDy * sfDi * sfW; }',
            '  else if (sfMv == 2 && sfCur != null) { sfTx = -sfDx * sfDi * sfW; sfTy = -sfDy * sfDi * sfW; }',
            '  else { sfTy = -sfDi * sfW; }',
            '}'].join('\n');
    }
    // anchor compensation: scale/rotate about the content centre and translate by (sfTx, sfTy)
    var X_HOVER_ANCHOR = [
        'var sfRc = sourceRectAtTime(time, false);',
        'var sfCx = sfRc.left + sfRc.width / 2, sfCy = sfRc.top + sfRc.height / 2;',
        'var sfS1 = transform.scale.value;',
        'var sx1 = sfS1[0] / 100, sy1 = sfS1[1] / 100;',
        'if (Math.abs(sx1) < 0.0001) { sx1 = 0.0001; }',
        'if (Math.abs(sy1) < 0.0001) { sy1 = 0.0001; }',
        'var sx0 = sx1 / sfK, sy0 = sy1 / sfK;',
        'var th1 = transform.rotation.value * Math.PI / 180, th0 = th1 - sfRot * Math.PI / 180;',
        'var lx = (sfCx - v[0]) * sx0, ly = (sfCy - v[1]) * sy0;',
        'var wx = lx * Math.cos(th0) - ly * Math.sin(th0) + sfTx, wy = lx * Math.sin(th0) + ly * Math.cos(th0) + sfTy;',
        'var bx = wx * Math.cos(th1) + wy * Math.sin(th1), by = -wx * Math.sin(th1) + wy * Math.cos(th1);',
        'var ax = sfCx - bx / sx1, ay = sfCy - by / sy1;',
        'if (v.length > 2) { return [ax, ay, v[2]]; }',
        'return [ax, ay];'].join('\n');
    function buildHover(L, off) {
        var common = hoverCommon(off);
        setBlock(tr(L).property('ADBE Scale'), 'hover', 80, wrapFn(common, 'return mul(v, sfK);'));
        setBlock(tr(L).property('ADBE Rotate Z'), 'hover', 80, wrapFn(common, 'return v + sfRot;'));
        setBlock(tr(L).property('ADBE Anchor Point'), 'hover', 80, wrapFn(common, X_HOVER_ANCHOR));
    }

    T({
        id: 'hover', title: 'Hover', prefix: 'Hover - ', motion: true,
        controls: [
            ['mode', 'dd', 'Mode', { items: ['Cursor', 'Manual', 'Timed'], values: ['cursor', 'manual', 'timed'] }, 'cursor'],
            ['animScale', 'cb', 'Animate Scale', null, true],
            ['animRotation', 'cb', 'Animate Rotation', null, false],
            ['animPosition', 'cb', 'Animate Position', null, false],
            ['move', 'dd', 'Move', { items: ['Toward Cursor', 'Away', 'Up'], values: ['toward', 'away', 'up'] }, 'toward'],
            ['radius', 'sl', 'Radius', null, 150],
            ['scale', 'sl', 'Scale', null, 40],
            ['angle', 'sl', 'Angle', null, 15],
            ['distance', 'sl', 'Distance', null, 30],
            ['smooth', 'sl', 'Smooth', null, 0.15],
            ['amount', 'sl', 'Amount', null, 0],
            // timed: hover in at 'Hover At' (seconds after the layer starts), stay for 'Hold', then out
            ['at', 'sl', 'Hover At', null, 0.5],
            ['hold', 'sl', 'Hold', null, 1],
            ['easeTime', 'sl', 'Ease Time', null, 0.35],
            ['cursorLayer', 'ly', 'Cursor Layer', null, 0]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, cur = null, Ls = [];
            for (var i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (!isAV(S)) { continue; }
                if (hasHeader(S, TOOLS.cursor)) { cur = S; continue; }
                Ls.push(S);
            }
            if (!Ls.length) { return fail('noSel'); }
            if (!cur) { cur = findCursor(c); }
            // no cursor in the comp: hover in and out on its own (timed), unless set by hand
            var mode = p.mode || 'cursor';
            if (!cur && mode === 'cursor') { mode = 'timed'; }
            for (var k = 0; k < Ls.length; k++) {
                var L = Ls[k];
                this.remove(L, ctx);
                makeControls(L, this, p, { mode: mode, cursorLayer: cur ? cur.index : 0 });
                var off = contentOffset(L, sampleTime(L));
                buildHover(L, [Math.round(off[0] * 1000) / 1000, Math.round(off[1] * 1000) / 1000]);
            }
            return ok(Ls.length, { cursor: cur ? cur.name : '' });
        },
        remove: function (L) { removeAllBlocks(L, 'hover'); removeControls(L, this); }
    });

    // ---------------- Smart Zoom ----------------
    function zoomCommon() {
        return [X_EASE,
            'if (' + fx(HDR + 'Smart Zoom') + ' == 0) { return v; }',
            'var sfZ = Math.max(' + fx('Zoom - Zoom') + ', 1) / 100;',
            'var sfI = Math.max(' + fx('Zoom - In Duration') + ', 0.001), sfH = Math.max(' + fx('Zoom - Hold') + ', 0), sfO = Math.max(' + fx('Zoom - Out Duration') + ', 0.001);',
            'var sfMd = Math.round(' + fx('Zoom - Mode') + '), sfEz = Math.round(' + fx('Zoom - Easing') + '), sfCtr = ' + fx('Zoom - Center Focus') + ';',
            'var sfT = time - (inPoint + ' + fx('Zoom - Start') + ');',
            'var sfK = 0;',
            'if (sfT > 0) {',
            '  if (sfT < sfI) { sfK = sfE(sfT / sfI, sfEz); }',
            '  else if (sfMd == 2 || sfT < sfI + sfH) { sfK = 1; }',
            '  else { sfK = 1 - sfE(clamp((sfT - sfI - sfH) / sfO, 0, 1), sfEz); }',
            '}',
            'var sfZf = 1 + (sfZ - 1) * sfK;'].join('\n');
    }
    var X_ZOOM_ANCHOR = [
        'var sfF = effect("Zoom - Focus")(1).value;',
        'var sfP = transform.position.value;',
        'var sfS1 = transform.scale.value;',
        'var s1x = sfS1[0] / 100, s1y = sfS1[1] / 100;',
        'if (Math.abs(s1x) < 0.0001) { s1x = 0.0001; }',
        'if (Math.abs(s1y) < 0.0001) { s1y = 0.0001; }',
        'var s0x = s1x / sfZf, s0y = s1y / sfZf;',
        'var th = transform.rotation.value * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);',
        'var lx = (sfF[0] - v[0]) * s0x, ly = (sfF[1] - v[1]) * s0y;',
        'var ox = lx * cs - ly * sn, oy = lx * sn + ly * cs;',
        'var cc = [thisComp.width / 2, thisComp.height / 2];',
        'if (hasParent) { cc = parent.fromComp(cc); }',
        'var tx = ox + (cc[0] - sfP[0] - ox) * sfK * sfCtr, ty = oy + (cc[1] - sfP[1] - oy) * sfK * sfCtr;',
        'var bx = tx * cs + ty * sn, by = -tx * sn + ty * cs;',
        'var ax = sfF[0] - bx / s1x, ay = sfF[1] - by / s1y;',
        'if (v.length > 2) { return [ax, ay, v[2]]; }',
        'return [ax, ay];'].join('\n');

    T({
        id: 'smartZoom', title: 'Smart Zoom', prefix: 'Zoom - ', motion: true,
        controls: [
            ['zoom', 'sl', 'Zoom', null, 180],
            ['focus', 'pt', 'Focus', null, null],
            ['mode', 'dd', 'Mode', { items: ['In and Out', 'In Only'], values: ['inout', 'in'] }, 'inout'],
            ['inDur', 'sl', 'In Duration', null, 0.8],
            ['hold', 'sl', 'Hold', null, 1.5],
            ['outDur', 'sl', 'Out Duration', null, 0.8],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['centerFocus', 'cb', 'Center Focus', null, true],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p), focus: p.focus || compCenter(L, sampleTime(L)) });
                var common = zoomCommon();
                setBlock(tr(L).property('ADBE Scale'), 'smartZoom', 90, wrapFn(common, 'return mul(v, sfZf);'));
                setBlock(tr(L).property('ADBE Anchor Point'), 'smartZoom', 90, wrapFn(common, X_ZOOM_ANCHOR));
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeAllBlocks(L, 'smartZoom'); removeControls(L, this); }
    });

    // ---------------- Spotlight ----------------
    // comp-space rounded rectangle converted into this layer's space
    var X_RRECT = [
        'function sfRR(x0, y0, x1, y1, rr) {',
        '  rr = Math.max(0, Math.min(rr, (x1 - x0) / 2, (y1 - y0) / 2));',
        '  var k = rr * 0.5523;',
        '  var P = [[x0 + rr, y0], [x1 - rr, y0], [x1, y0 + rr], [x1, y1 - rr], [x1 - rr, y1], [x0 + rr, y1], [x0, y1 - rr], [x0, y0 + rr]];',
        '  var I = [[-k, 0], [0, 0], [0, -k], [0, 0], [k, 0], [0, 0], [0, k], [0, 0]];',
        '  var O = [[0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0], [0, 0], [0, -k]];',
        '  for (var i = 0; i < 8; i++) { var f = fromComp(P[i]); P[i] = [f[0], f[1]]; }',
        '  return createPath(P, I, O, true);',
        '}'].join('\n');
    function spotTiming(px) {
        return [X_EASE,
            'var sfEn = ' + gfx(px, HDR + 'Spotlight') + ';',
            'var sfMd = Math.round(' + gfx(px, 'Spotlight - Mode') + '), sfEz = Math.round(' + gfx(px, 'Spotlight - Easing') + ');',
            'var sfDu = Math.max(' + gfx(px, 'Spotlight - Duration') + ', 0.001);',
            'var sfT0 = ' + px + 'inPoint + ' + gfx(px, 'Spotlight - Start') + ', sfT1 = ' + px + 'outPoint - sfDu;',
            'var sfIsOut = (sfMd == 2) || (sfMd == 3 && time >= sfT1);',
            'var sfZ = sfIsOut ? 1 - sfE(clamp((time - sfT1) / sfDu, 0, 1), sfEz) : sfE(clamp((time - sfT0) / sfDu, 0, 1), sfEz);',
            'if (sfMd == 2 && time < sfT1) { sfZ = 1; }',
            'if (sfEn == 0) { sfZ = 0; }'].join('\n');
    }
    function spotMaskExpr(px, k) {
        return [spotTiming(px), X_RRECT,
            'var sfT = null;',
            'try { sfT = ' + px + 'effect("Spotlight - Target ' + k + '")(1); } catch (sfErr) { sfT = null; }',
            'var sfRes = null;',
            'if (sfT == null || sfZ <= 0.0001) { sfRes = createPath([[-20, -20], [-19, -20], [-19, -19]], [], [], true); }',
            'else {',
            '  var r = sfT.sourceRectAtTime(time, false);',
            '  var cs = [sfT.toComp([r.left, r.top]), sfT.toComp([r.left + r.width, r.top]), sfT.toComp([r.left + r.width, r.top + r.height]), sfT.toComp([r.left, r.top + r.height])];',
            '  var x0 = cs[0][0], y0 = cs[0][1], x1 = x0, y1 = y0;',
            '  for (var i = 1; i < 4; i++) { x0 = Math.min(x0, cs[i][0]); y0 = Math.min(y0, cs[i][1]); x1 = Math.max(x1, cs[i][0]); y1 = Math.max(y1, cs[i][1]); }',
            '  var sfIris = (1 - sfZ) * Math.max(thisComp.width, thisComp.height);',
            '  var sfPad = ' + gfx(px, 'Spotlight - Padding') + ' + sfIris;',
            '  sfRes = sfRR(x0 - sfPad, y0 - sfPad, x1 + sfPad, y1 + sfPad, Math.max(' + gfx(px, 'Spotlight - Roundness') + ', 0) + sfIris * 0.5);',
            '}',
            'sfRes;'].join('\n');
    }
    function spotTargetsOf(S) {
        var out = [], k = 1;
        while (k < 100) {
            var e = findFx(S, 'Spotlight - Target ' + k);
            if (!e) { break; }
            try { var i = e.property(1).value; if (i > 0) { out.push(S.containingComp.layer(i)); } } catch (err) {}
            k++;
        }
        return out;
    }
    function addSpotMasks(H, px, n) {
        for (var k = 1; k <= n; k++) {
            var m = addMask(H, 'Spotlight Hole ' + k);
            try { m.maskMode = MaskMode.SUBTRACT; } catch (e0) {}
            setExpr(m.property('ADBE Mask Shape'), spotMaskExpr(px, k));
            setExpr(m.property('ADBE Mask Feather'), 'var sfF = Math.max(' + gfx(px, 'Spotlight - Feather') + ', 0);\n[sfF, sfF];');
        }
    }

    T({
        id: 'spotlight', title: 'Spotlight', prefix: 'Spotlight - ',
        controls: [
            ['dim', 'sl', 'Dim', null, 65],
            ['color', 'co', 'Color', null, '#07040d'],
            ['blur', 'sl', 'Blur', null, 6],
            ['padding', 'sl', 'Padding', null, 18],
            ['roundness', 'sl', 'Roundness', null, 18],
            ['feather', 'sl', 'Feather', null, 10],
            ['mode', 'dd', 'Mode', MODE, 'inout'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', null, 0.6],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, targets = [];
            for (var i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (!isAV(S) || hasHeader(S, this) || isMarked(S, 'spotBlur')) { continue; }
                targets.push(S);
            }
            if (!targets.length) { return fail('noSel'); }
            // keys on the rig these layers already have carry over to the new one (makeControls)
            var oldR = null, ck;
            for (var i0 = 0; i0 < ctx.sel.length && !oldR; i0++) { if (hasHeader(ctx.sel[i0], this)) { oldR = ctx.sel[i0]; } }
            if (!oldR && this.resolve) { try { oldR = this.resolve(targets[0]); } catch (eO) { oldR = null; } }
            if (oldR) { ck = controlKeys(oldR, this); if (ck) { CARRY_KEYS[this.id] = ck; } }
            var D = newCompSolid(c, 'SaaSFlow Spotlight', [0, 0, 0], false);
            try { D.moveToBeginning(); } catch (e0) {}
            var sp = spanOf(targets), t0 = (c.time > sp[0] && c.time < sp[1]) ? c.time : sp[0];
            setSpan(D, t0, sp[1]);
            makeControls(D, this, p, { start: 0 });
            for (var k = 0; k < targets.length; k++) {
                var lc = addFx(D, 'ADBE Layer Control', 'Spotlight - Target ' + (k + 1));
                try { lc.property(1).setValue(targets[k].index); } catch (e1) {}
            }
            var fl = addFx(D, 'ADBE Fill', 'Spotlight - Fill FX');
            setExpr(fxParam(fl, ['ADBE Fill-0002', 3]), fx('Spotlight - Color') + ';');
            addSpotMasks(D, '', targets.length);
            setExpr(tr(D).property('ADBE Opacity'), [spotTiming(''), 'clamp(' + fx('Spotlight - Dim') + ', 0, 100) * sfZ;'].join('\n'));
            // background blur: adjustment layer under the dim layer, same holes
            var B = newCompSolid(c, 'SaaSFlow Spotlight Blur', [0, 0, 0], true);
            B.moveAfter(D);
            coverSpan(c, B, [D]);
            B.setParentWithJump(D);
            mark(B, 'spotBlur');
            setExpr(tr(B).property('ADBE Opacity'), liveCode('parent.') + ' ? 100 : 0;');
            addSpotMasks(B, 'parent.', targets.length);
            var gb = addFx(B, 'ADBE Gaussian Blur 2', 'Spotlight Blur FX');
            setParam(gb, ['ADBE Gaussian Blur 2-0003', 3], 1);
            setExpr(fxParam(gb, ['ADBE Gaussian Blur 2-0001', 1]), [spotTiming('parent.'), 'Math.max(' + gfx('parent.', 'Spotlight - Blur') + ', 0) * sfZ;'].join('\n'));
            try { B.shy = true; } catch (e2) {}
            return ok(targets.length, { created: D.name });
        },
        resolve: function (L) {
            var c = L.containingComp;
            for (var i = 1; i <= c.numLayers; i++) {
                var S = c.layer(i);
                if (!hasHeader(S, this)) { continue; }
                var ts = spotTargetsOf(S);
                for (var k = 0; k < ts.length; k++) { if (ts[k].index === L.index) { return S; } }
            }
            return null;
        },
        read: function (S, out) { out.count = spotTargetsOf(S).length; },
        remove: function (L) {
            if (!hasHeader(L, this)) { return; }
            removeHelpers(L.containingComp, L, 'spotBlur');
            try { L.remove(); } catch (e) {}
        }
    });
