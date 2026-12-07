    // ==================================================================
    // UTILITIES
    // ==================================================================

    // ---------------- Loop ----------------
    var LOOP_MARK = '// SaaSFlow loop';
    function loopCore() {
        return [
            'var sfTypes = ["cycle", "pingpong", "offset", "continue"];',
            'var sfTy = sfTypes[clamp(Math.round(' + fx('Loop - Type') + '), 1, 4) - 1];',
            'var sfSd = Math.round(' + fx('Loop - Side') + '), sfNk = Math.max(Math.round(' + fx('Loop - Keys') + '), 0);',
            'var sfLp = null;',
            'if (' + fx(HDR + 'Loop') + ' != 0 && numKeys > 1) {',
            '  if ((sfSd == 2 || sfSd == 3) && time < key(1).time) { sfLp = loopIn(sfTy, sfNk); }',
            '  else if ((sfSd == 1 || sfSd == 3) && time > key(numKeys).time) { sfLp = loopOut(sfTy, sfNk); }',
            '}'].join('\n');
    }
    function loopBlock() {
        return ['sf = (function (v) {', loopCore(),
            'if (sfLp == null) { return v; }',
            'if (typeof v == "number") { return v + (sfLp - value); }',
            'return add(v, sub(sfLp, value));',
            '})(sf);'].join('\n');
    }
    function loopPathExpr() { return [LOOP_MARK, loopCore(), '(sfLp == null) ? value : sfLp;'].join('\n'); }
    function loopable(P) {
        try {
            if (P.propertyType !== PropertyType.PROPERTY || P.numKeys < 2 || !P.canSetExpression) { return false; }
            var t = P.propertyValueType;
            return t !== PropertyValueType.TEXT_DOCUMENT && t !== PropertyValueType.CUSTOM_VALUE && t !== PropertyValueType.NO_VALUE &&
                t !== PropertyValueType.LAYER_INDEX && t !== PropertyValueType.MASK_INDEX;
        } catch (e) { return false; }
    }
    function applyLoop(P) {
        if (P.propertyValueType === PropertyValueType.SHAPE) {
            if (P.expression && trim(P.expression) !== '' && P.expression.indexOf(LOOP_MARK) !== 0) { lastWarn.push('replacedExpression'); }
            setExpr(P, loopPathExpr());
        } else { setBlock(P, 'loop', 5, loopBlock()); }
    }

    T({
        id: 'loop', title: 'Loop', prefix: 'Loop - ', motion: true,
        controls: [
            ['type', 'dd', 'Type', { items: ['Cycle', 'Ping Pong', 'Offset', 'Continue'], values: ['cycle', 'pingpong', 'offset', 'continue'] }, 'cycle'],
            ['side', 'dd', 'Side', { items: ['After Keys', 'Before Keys', 'Both'], values: ['out', 'in', 'both'] }, 'out'],
            ['keys', 'sl', 'Keys', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx), total = 0;
            for (var l = 0; l < Ls.length; l++) {
                var L = Ls[l], props = [], sp = [];
                try { sp = L.selectedProperties; } catch (e0) { sp = []; }
                for (var i = 0; i < sp.length; i++) { if (loopable(sp[i])) { props.push(sp[i]); } }
                if (!props.length) { forEachProp(tr(L), function (P) { if (loopable(P)) { props.push(P); } }); }
                if (!props.length) { continue; }
                if (!hasHeader(L, this)) { makeControls(L, this, p, null); } else { setControls(L, this, p); }
                for (var k = 0; k < props.length; k++) { applyLoop(props[k]); }
                total += props.length;
            }
            if (!total) { return fail('noKeys'); }
            return ok(total);
        },
        remove: function (L) {
            forEachProp(L, function (P) {
                if (hasBlock(P, 'loop')) { removeBlock(P, 'loop'); }
                else { try { if (P.expression && P.expression.indexOf(LOOP_MARK) === 0) { P.expression = ''; } } catch (e) {} }
            });
            removeControls(L, this);
        }
    });

    // ---------------- Anchor Point ----------------
    var ANCHOR_POS = { tl: [0, 0], t: [0.5, 0], tr: [1, 0], l: [0, 0.5], c: [0.5, 0.5], r: [1, 0.5], bl: [0, 1], b: [0.5, 1], br: [1, 1] };
    function shiftProp(P, d, t) {
        if (!P) { return; }
        if (P.numKeys > 0) {
            for (var k = 1; k <= P.numKeys; k++) {
                var v = P.keyValue(k);
                if (v instanceof Array) {
                    var nv = v.slice(0);
                    for (var i = 0; i < d.length && i < nv.length; i++) { nv[i] += d[i]; }
                    P.setValueAtKey(k, nv);
                } else { P.setValueAtKey(k, v + d[0]); }
            }
        } else {
            var cv = P.valueAtTime(t, true);
            if (cv instanceof Array) {
                var nv2 = cv.slice(0);
                for (var j = 0; j < d.length && j < nv2.length; j++) { nv2[j] += d[j]; }
                P.setValue(nv2);
            } else { P.setValue(cv + d[0]); }
        }
    }

    // moves L's anchor point to a spot of its content (f = [0..1, 0..1]) without moving the layer;
    // false when the anchor point is animated or driven by an expression
    function moveAnchorTo(L, f) {
        var A = tr(L).property('ADBE Anchor Point'), t = sampleTime(L);
        var busy = false;
        try { busy = A.numKeys > 0 || (A.expressionEnabled && trim(A.expression) !== ''); } catch (e0) {}
        if (busy) { return false; }
        var r = L.sourceRectAtTime(t, false), old = A.value;
        var nx = r.left + f[0] * r.width, ny = r.top + f[1] * r.height;
        var dx = nx - old[0], dy = ny - old[1];
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) { return true; }
        var S = tr(L).property('ADBE Scale').valueAtTime(t, true);
        var rot = tr(L).property('ADBE Rotate Z').valueAtTime(t, true) * Math.PI / 180;
        var ox = dx * S[0] / 100, oy = dy * S[1] / 100;
        var px = ox * Math.cos(rot) - oy * Math.sin(rot), py = ox * Math.sin(rot) + oy * Math.cos(rot);
        var targets = posTargets(L);
        for (var k = 0; k < targets.length; k++) {
            var tg = targets[k];
            if (tg.dim === 'all') { shiftProp(tg.prop, [px, py], t); }
            else if (tg.dim === 'x') { shiftProp(tg.prop, [px], t); }
            else if (tg.dim === 'y') { shiftProp(tg.prop, [py], t); }
        }
        A.setValue(old.length > 2 ? [nx, ny, old[2]] : [nx, ny]);
        return true;
    }

    T({
        id: 'anchor', title: 'Anchor Point', prefix: 'Anchor - ', action: true, controls: [],
        apply: function (ctx, p) {
            var f = ANCHOR_POS[p.pos] || ANCHOR_POS.c, n = 0;
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var l = 0; l < Ls.length; l++) {
                if (moveAnchorTo(Ls[l], f)) { n++; } else { lastWarn.push('anchorSkipped'); }
            }
            return n ? ok(n) : fail('anchorSkipped');
        },
        remove: function () {}
    });
