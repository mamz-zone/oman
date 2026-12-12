    // ==================================================================
    // MOTION TOOLS
    // ==================================================================

    // ---------------- helpers for controller-based tools ----------------
    function newController(c, name, label, members) {
        var N = c.layers.addNull();
        N.name = name;
        try { N.label = label || 10; } catch (e0) {}
        tr(N).property('ADBE Position').setValue([c.width / 2, c.height / 2]);
        try { N.moveToBeginning(); } catch (e1) {}
        var sp = spanOf(members);
        if (sp) { setSpan(N, sp[0], sp[1]); }
        return N;
    }
    function linkMember(L, def, ctrl) {
        removeFx(L, HDR + def.title);
        var e = addFx(L, 'ADBE Layer Control', HDR + def.title);
        try { e.property(1).setValue(ctrl.index); } catch (err) {}
    }
    // every layer of the comp that points to this controller
    function membersOf(c, def, ctrl) {
        var out = [];
        for (var i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i);
            if (L === ctrl) { continue; }
            var m = memberController(L, def);
            if (m && m.index === ctrl.index) { out.push(L); }
        }
        return out;
    }
    // order of the members: layers | reverse | selection | position (reading order, LTR) | rtl (reading order, RTL) | random
    function memberIndexOrder(layers, mode, t) {
        var items = [];
        for (var i = 0; i < layers.length; i++) {
            var cc = compCenter(layers[i], sampleTime(layers[i]));
            items.push({ L: layers[i], sel: i, idx: layers[i].index, x: cc[0], y: cc[1], r: Math.random() });
        }
        var cmp;
        if (mode === 'reverse') { cmp = function (a, b) { return b.idx - a.idx; }; }
        else if (mode === 'selection') { cmp = function (a, b) { return a.sel - b.sel; }; }
        else if (mode === 'random') { cmp = function (a, b) { return a.r - b.r; }; }
        else if (mode === 'position' || mode === 'rtl') {
            var sg = (mode === 'rtl') ? -1 : 1;
            cmp = function (a, b) {
                if (Math.abs(a.y - b.y) > 24) { return a.y - b.y; }
                return sg * (a.x - b.x);
            };
        } else { cmp = function (a, b) { return a.idx - b.idx; }; }
        items.sort(cmp);
        var out = [];
        for (var k = 0; k < items.length; k++) { out.push(items[k].L); }
        return out;
    }
    function collectNew(ctx, def) {
        var Ls = [];
        for (var i = 0; i < ctx.sel.length; i++) {
            var S = ctx.sel[i];
            if (!isAV(S) || hasHeader(S, def)) { continue; }
            Ls.push(S);
        }
        return Ls;
    }
    function detachMembers(c, def, Ls, removeMember) {
        for (var r = 0; r < Ls.length; r++) {
            var old = memberController(Ls[r], def);
            // keys on the old controller's controls go to the one the tool makes next (makeControls)
            if (old && !CARRY_KEYS.hasOwnProperty(def.id)) { var ok0 = controlKeys(old, def); if (ok0) { CARRY_KEYS[def.id] = ok0; } }
            removeMember(Ls[r]);
            if (old && membersOf(c, def, old).length === 0) { try { old.remove(); } catch (eR) {} }
        }
    }
    function removeControllerRig(L, def, removeMember) {
        var c = L.containingComp;
        if (hasHeader(L, def)) {
            var ms = membersOf(c, def, L);
            for (var i = 0; i < ms.length; i++) { removeMember(ms[i]); }
            removeControls(L, def);
            try { if (L.nullLayer) { L.remove(); } } catch (e1) {}
            return;
        }
        var ctrl = memberController(L, def);
        removeMember(L);
        if (ctrl && membersOf(c, def, ctrl).length === 0) { try { ctrl.remove(); } catch (e2) {} }
    }

    // ---------------- UI Sequence ----------------
    function seqCommon(idx, n) {
        return [X_EASE,
            'var sfC = null;',
            'try { sfC = ' + eff(HDR + 'UI Sequence') + '; } catch (sfErr) { sfC = null; }',
            'if (sfC == null) { return v; }',
            'if (' + cfx(HDR + 'UI Sequence') + ' == 0) { return v; }',
            'var sfSt = Math.round(' + cfx('Seq - Style') + '), sfMd = Math.round(' + cfx('Seq - Mode') + '), sfEz = Math.round(' + cfx('Seq - Easing') + ');',
            'var sfStg = Math.max(' + cfx('Seq - Stagger') + ', 0), sfDu = Math.max(' + cfx('Seq - Duration') + ', 0.001), sfDi = ' + cfx('Seq - Distance') + ';',
            'var sfI = ' + idx + ', sfN = ' + n + ';',
            'var sfT0 = Math.max(sfC.inPoint + ' + cfx('Seq - Start') + ' + sfI * sfStg, inPoint);',
            'var sfT1 = Math.min(sfC.outPoint - ((sfN - 1) * sfStg + sfDu) + sfI * sfStg, outPoint - sfDu);',
            'var sfIn = 1 - sfE(clamp((time - sfT0) / sfDu, 0, 1), sfEz);',
            'var sfOut = sfEi(clamp((time - sfT1) / sfDu, 0, 1), sfEz);',
            'var sfIsOut = (sfMd == 2) || (sfMd == 3 && time >= sfT1);',
            'var sfA = sfIsOut ? sfOut : sfIn;',
            'var sfSg = sfIsOut ? -1 : 1;'].join('\n');
    }
    function buildSeqMember(L, idx, n) {
        var common = seqCommon(idx, n);
        applyPosBlock(L, 'uiSequence', 20, common + '\n' + [
            'var sfDx = 0, sfDy = 0;',
            'if (sfSt == 1) { sfDy = sfDi * sfA * sfSg; }',
            'else if (sfSt == 2) { sfDy = -sfDi * sfA * sfSg; }',
            'else if (sfSt == 3) { sfDx = sfDi * sfA * sfSg; }',
            'else if (sfSt == 4) { sfDx = -sfDi * sfA * sfSg; }',
            'else if (sfSt == 7) { sfDy = sfDi * 0.25 * sfA * sfSg; }'].join('\n'), false);
        setBlock(tr(L).property('ADBE Scale'), 'uiSequence', 20, wrapFn(common, [
            'if (sfSt == 5) { return mul(v, 1 - 0.25 * sfA); }',
            'if (sfSt == 6) { return mul(v, 1 - sfA); }',
            'return v;'].join('\n')));
        setBlock(tr(L).property('ADBE Opacity'), 'uiSequence', 20, wrapFn(common, 'return v * (1 - clamp(sfA, 0, 1));'));
        removeFx(L, 'Seq - Blur FX');
        var b = addFx(L, 'ADBE Gaussian Blur 2', 'Seq - Blur FX');
        setExpr(fxParam(b, ['ADBE Gaussian Blur 2-0001', 1]),
            'var sf = 0;\nsf = (function (v) {\n' + common + '\nif (sfSt != 7) { return 0; }\nreturn clamp(sfA, 0, 1) * 28;\n})(0);\nsf;');
    }
    function removeSeqMember(L) {
        removeAllBlocks(L, 'uiSequence');
        removeFx(L, 'Seq - Blur FX');
        removeFx(L, HDR + 'UI Sequence');
    }

    T({
        id: 'uiSequence', title: 'UI Sequence', prefix: 'Seq - ', controller: true, motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Fade Up', 'Fade Down', 'Slide Left', 'Slide Right', 'Scale', 'Pop', 'Blur', 'Fade'],
                values: ['fadeUp', 'fadeDown', 'slideLeft', 'slideRight', 'scale', 'pop', 'blur', 'fade'] }, 'fadeUp'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'smooth'],
            ['stagger', 'sl', 'Stagger', null, 0.08],
            ['duration', 'sl', 'Duration', null, 0.6],
            ['distance', 'sl', 'Distance', null, 60],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, Ls = collectNew(ctx, this);
            if (!Ls.length) { return fail('noSel'); }
            detachMembers(c, this, Ls, removeSeqMember);
            var order = p.order || 'layers';
            var ordered = memberIndexOrder(Ls, order, c.time);
            var N = newController(c, 'SaaSFlow Sequence', 10, ordered);
            metaSet(N, 'order', order);
            makeControls(N, this, p, { start: startFor(c, N, p) });
            for (var k = 0; k < ordered.length; k++) {
                linkMember(ordered[k], this, N);
                buildSeqMember(ordered[k], k, ordered.length);
            }
            return ok(ordered.length);
        },
        update: function (N, p) {
            if (!p.hasOwnProperty('order')) { return; }
            var c = N.containingComp;
            var ordered = memberIndexOrder(membersOf(c, this, N), p.order, c.time);
            for (var k = 0; k < ordered.length; k++) { buildSeqMember(ordered[k], k, ordered.length); }
            metaSet(N, 'order', p.order);
        },
        read: function (N, out) { out.order = metaGet(N, 'order') || 'layers'; out.count = membersOf(N.containingComp, this, N).length; },
        remove: function (L) { removeControllerRig(L, this, removeSeqMember); }
    });

    // ---------------- Bounce ----------------
    function bounceCommon() {
        return [
            'if (' + fx(HDR + 'Bounce') + ' == 0) { return v; }',
            'var sfMd = Math.round(' + fx('Bounce - Mode') + '), sfDir = Math.round(' + fx('Bounce - Direction') + ');',
            'var sfEl = clamp(' + fx('Bounce - Elasticity') + ' / 100, 0, 1);',
            'var sfF = Math.max(' + fx('Bounce - Frequency') + ', 0.1), sfK = Math.max(' + fx('Bounce - Decay') + ', 0.1);',
            'var sfDi = ' + fx('Bounce - Distance') + ';',
            'var sfT = time - (inPoint + ' + fx('Bounce - Start') + ');',
            'function sfSpring(t) { if (t <= 0) { return 0; } var w = 2 * Math.PI * sfF; var o = 1 - Math.exp(-sfK * t) * Math.cos(w * t); var c = w * 0.85; var cr = 1 - Math.exp(-c * t) * (1 + c * t); return cr + (o - cr) * sfEl; }',
            'function sfDrop(t) { if (t <= 0) { return 0; } var w = Math.PI * sfF; return 1 - Math.exp(-sfK * t * (1.6 - sfEl)) * Math.abs(Math.cos(w * t)); }',
            'function sfInertia(val) {',
            '  if (numKeys < 2) { return val; }',
            '  var n = nearestKey(time).index;',
            '  if (key(n).time > time) { n--; }',
            '  if (n < 1) { return val; }',
            '  var t = time - key(n).time;',
            '  var vel = velocityAtTime(key(n).time - thisComp.frameDuration / 10);',
            '  var o = Math.sin(sfF * t * 2 * Math.PI) / Math.exp(sfK * t) * (0.02 + sfEl * 0.08);',
            '  if (typeof vel == "number") { return val + vel * o; }',
            '  return add(val, mul(vel, o));',
            '}'].join('\n');
    }
    function buildBounce(L) {
        var common = bounceCommon();
        applyPosBlock(L, 'bounce', 40, common + '\n' + [
            'var sfDx = 0, sfDy = 0;',
            'if (sfMd == 4) { var sfQ = sfInertia(v); if (typeof sfQ == "number") { sfDx = sfQ - v; sfDy = sfDx; } else { sfDx = sfQ[0] - v[0]; sfDy = sfQ[1] - v[1]; } }',
            'else if (sfMd == 2 || sfMd == 3) {',
            '  var sfR = (1 - ((sfMd == 2) ? sfDrop(sfT) : sfSpring(sfT))) * sfDi;',
            '  if (sfDir == 1) { sfDy = sfR; } else if (sfDir == 2) { sfDy = -sfR; } else if (sfDir == 3) { sfDx = -sfR; } else { sfDx = sfR; }',
            '}'].join('\n'), false);
        setBlock(tr(L).property('ADBE Scale'), 'bounce', 40, wrapFn(common, [
            'if (sfMd == 1) { return mul(v, sfSpring(sfT)); }',
            'if (sfMd == 4) { return sfInertia(v); }',
            'return v;'].join('\n')));
        setBlock(tr(L).property('ADBE Rotate Z'), 'bounce', 40, wrapFn(common, 'if (sfMd == 4) { return sfInertia(v); }\nreturn v;'));
        setBlock(tr(L).property('ADBE Opacity'), 'bounce', 40, wrapFn(common, 'if ((sfMd == 2 || sfMd == 3) && sfT <= 0) { return 0; }\nreturn v;'));
    }

    T({
        id: 'bounce', title: 'Bounce', prefix: 'Bounce - ', motion: true,
        controls: [
            ['mode', 'dd', 'Mode', { items: ['Pop In', 'Drop In', 'Slide In', 'Keyframes'], values: ['pop', 'drop', 'slide', 'keys'] }, 'pop'],
            ['direction', 'dd', 'Direction', { items: ['From Bottom', 'From Top', 'From Left', 'From Right'], values: ['bottom', 'top', 'left', 'right'] }, 'top'],
            ['elasticity', 'sl', 'Elasticity', null, 55],
            ['frequency', 'sl', 'Frequency', null, 2.6],
            ['decay', 'sl', 'Decay', null, 5],
            ['distance', 'sl', 'Distance', null, 320],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, { start: startFor(ctx.comp, Ls[i], p) });
                buildBounce(Ls[i]);
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeAllBlocks(L, 'bounce'); removeControls(L, this); }
    });

    // ---------------- Carousel ----------------
    // styles: 1 radial ring, 2 curved line, 3 cover flow, 4 stack, 5 wheel (drum around a horizontal axis)
    function carouselCommon(idx, n) {
        return [X_EASE,
            'var sfC = null;',
            'try { sfC = ' + eff(HDR + 'Carousel') + '; } catch (sfErr) { sfC = null; }',
            'if (sfC == null) { return v; }',
            'if (' + cfx(HDR + 'Carousel') + ' == 0) { return v; }',
            'var sfSty = Math.round(' + cfx('Carousel - Style') + '), sfMo = Math.round(' + cfx('Carousel - Motion') + ');',
            'var sfRx = ' + cfx('Carousel - Rotation X') + ', sfRy = ' + cfx('Carousel - Rotation Y') + ';',
            'var sfRad = ' + cfx('Carousel - Radius') + ', sfSp = Math.max(' + cfx('Carousel - Spacing') + ', 1);',
            'var sfHo = Math.max(' + cfx('Carousel - Hold') + ', 0), sfTr = Math.max(' + cfx('Carousel - Transition') + ', 0.001);',
            'var sfSpd = ' + cfx('Carousel - Speed') + ';',
            'var sfDs = clamp(' + cfx('Carousel - Depth Scale') + ' / 100, 0, 1), sfDf = clamp(' + cfx('Carousel - Depth Fade') + ' / 100, 0, 1);',
            'var sfFace = ' + cfx('Carousel - Face Camera') + ';',
            'var sfEz = Math.round(' + cfx('Carousel - Easing') + ');',
            'var sfAct = ' + cfx('Carousel - Active Item') + ' - 1;',
            'var sfStp = Math.max(Math.round(' + cfx('Carousel - Step Size') + '), 1), sfMax = Math.max(Math.round(' + cfx('Carousel - Steps') + '), 0);',
            'var sfRev = (' + cfx('Carousel - Reverse') + ' == 0) ? 1 : -1;',
            'var sfFs = Math.max(' + cfx('Carousel - Focus Scale') + ', 0) / 100, sfDb = Math.max(' + cfx('Carousel - Depth Blur') + ', 0);',
            'var sfAng = ' + cfx('Carousel - Side Angle') + ', sfSo = ' + cfx('Carousel - Stack Offset') + ', sfEx = Math.round(' + cfx('Carousel - Exit') + ');',
            'var sfN = ' + n + ', sfI = ' + idx + ';',
            'var sfEl = Math.max(time - (sfC.inPoint + ' + cfx('Carousel - Start') + '), 0);',
            'var sfOff = 0;',
            'if (sfMo == 1) {',
            '  var sfSeg = sfHo + sfTr; var sfK = Math.floor(sfEl / sfSeg); var sfFr = clamp((sfEl - sfK * sfSeg - sfHo) / sfTr, 0, 1);',
            '  if (sfMax > 0 && sfK >= sfMax) { sfK = sfMax; sfFr = 0; }',
            '  sfOff = (sfK + sfE(sfFr, sfEz)) * sfStp * sfRev;',
            '} else if (sfMo == 2) { sfOff = sfEl * sfSpd * sfRev; }',
            'sfOff += sfAct;',
            // slot of this item: 0 = in front; sfL in [0, n) counts the items in front of it
            'var sfL = sfI - sfOff;',
            'sfL = ((sfL % sfN) + sfN) % sfN;',
            'var sfD = (sfL >= sfN / 2) ? sfL - sfN : sfL;',
            'var sfFoc = 1 - clamp(Math.abs(sfD), 0, 1);',
            'var sfCen = sfC.toComp(sfC.transform.anchorPoint);',
            'var sfX = 0, sfY = 0, sfZ = 0, sfDepth = 0, sfFade = 1, sfYr = 0, sfXr = 0, sfZr = 0, sfOri = [0, 0, 0], sfLook = false;',
            'if (sfSty == 1) {',
            '  var sfTh = ((sfI - sfOff) / sfN) * 2 * Math.PI + sfRy * Math.PI / 180;',
            '  var sfRxr = sfRx * Math.PI / 180;',
            '  sfX = sfCen[0] + sfRad * Math.sin(sfTh);',
            '  sfY = sfCen[1] + sfRad * (Math.cos(sfTh) - 1) * Math.sin(sfRxr);',
            '  sfZ = sfRad * Math.cos(sfRxr) * (1 - Math.cos(sfTh));',
            '  sfDepth = (1 - Math.cos(sfTh)) / 2;',
            '  if (sfFace == 0) { sfLook = true; sfOri = lookAt([sfX, sfY, sfZ], [sfCen[0], sfCen[1] - sfRad * Math.sin(sfRxr), sfRad * Math.cos(sfRxr)]); }',
            '} else if (sfSty == 3) {',
            // cover flow: the front item faces the camera, the others turn toward it and stack up on both sides
            '  var sfAD = Math.abs(sfD), sfSg = (sfD < 0) ? -1 : 1, sfA1 = Math.min(sfAD, 1);',
            '  sfX = sfCen[0] + ((sfAD <= 1) ? sfD * sfSp : sfSg * (sfSp + (sfAD - 1) * sfSp * 0.35));',
            '  sfY = sfCen[1];',
            '  sfZ = sfA1 * sfSp * 0.8 + Math.max(sfAD - 1, 0) * sfSp * 0.02;',
            '  sfYr = sfSg * sfAng * sfA1;',
            '  sfDepth = clamp(sfAD / 3, 0, 1);',
            '  sfFade = clamp((sfN / 2 - sfAD) * 2, 0, 1);',
            '} else if (sfSty == 4) {',
            // stack: sfL 0 = top card, cards behind peek out by the offset; leaving cards (sfL in (n-1, n)) fly out
            '  var sfQ = (sfL > sfN - 1) ? sfL - sfN : sfL;',
            '  if (sfQ < 0) {',
            '    var sfA = -sfQ, sfDx = [-1, 1, 0, 0][clamp(sfEx, 1, 4) - 1], sfDy = [0, 0, -1, 1][clamp(sfEx, 1, 4) - 1];',
            '    var sfDist = Math.max(thisComp.width, thisComp.height) * 0.55 * sfA;',
            '    sfX = sfCen[0] + sfDx * sfDist; sfY = sfCen[1] + sfDy * sfDist;',
            '    sfZ = -80 * Math.sin(Math.PI * sfA);',
            '    sfZr = ((sfDx != 0) ? sfDx : 1) * sfAng * 0.35 * sfA;',
            '    sfFade = clamp((1 - sfA) / 0.45, 0, 1);',
            '  } else {',
            '    sfX = sfCen[0]; sfY = sfCen[1] - sfQ * sfSo; sfZ = sfQ * 40;',
            '    sfDepth = clamp(sfQ / 3, 0, 1);',
            '    sfFade = clamp(3 - sfQ, 0, 1);',
            '    if (sfN > 2) { sfFade = Math.min(sfFade, clamp(sfN - 1 - sfQ, 0, 1)); }',
            '  }',
            '} else if (sfSty == 5) {',
            // wheel: a drum turning around a horizontal axis, the front item in the middle
            '  var sfPh = sfD * 2 * Math.PI / Math.max(sfN, 6);',
            '  sfX = sfCen[0]; sfY = sfCen[1] + sfRad * Math.sin(sfPh); sfZ = sfRad * (1 - Math.cos(sfPh));',
            '  sfDepth = (1 - Math.cos(sfPh)) / 2;',
            '  sfFade = clamp(Math.cos(sfPh) * 2.5 + 0.25, 0, 1);',
            '  if (sfFace == 0) { sfXr = sfPh * 180 / Math.PI; }',
            '} else {',
            '  var sfP1 = sfC.toComp(' + cfx('Carousel - Pin 1') + '), sfP2 = sfC.toComp(' + cfx('Carousel - Pin 2') + '), sfP3 = sfC.toComp(' + cfx('Carousel - Pin 3') + ');',
            '  var sfQc = [2 * sfP2[0] - (sfP1[0] + sfP3[0]) / 2, 2 * sfP2[1] - (sfP1[1] + sfP3[1]) / 2];',
            '  var sfM = 40, sfLen = [0], sfPrev = [sfP1[0], sfP1[1]], k = 0;',
            '  for (k = 1; k <= sfM; k++) {',
            '    var tq = k / sfM, a1 = (1 - tq) * (1 - tq), b1 = 2 * (1 - tq) * tq, c1 = tq * tq;',
            '    var pk = [a1 * sfP1[0] + b1 * sfQc[0] + c1 * sfP3[0], a1 * sfP1[1] + b1 * sfQc[1] + c1 * sfP3[1]];',
            '    sfLen.push(sfLen[k - 1] + Math.sqrt(Math.pow(pk[0] - sfPrev[0], 2) + Math.pow(pk[1] - sfPrev[1], 2)));',
            '    sfPrev = pk;',
            '  }',
            '  var sfTot = Math.max(sfLen[sfM], 0.001);',
            '  var sfS = sfTot / 2 + sfD * sfSp;',
            '  var sfSc = clamp(sfS, 0, sfTot), sfU = 1;',
            '  for (k = 1; k <= sfM; k++) { if (sfLen[k] >= sfSc) { sfU = ((k - 1) + (sfSc - sfLen[k - 1]) / Math.max(sfLen[k] - sfLen[k - 1], 0.0001)) / sfM; break; } }',
            '  var a2 = (1 - sfU) * (1 - sfU), b2 = 2 * (1 - sfU) * sfU, c2 = sfU * sfU;',
            '  sfX = a2 * sfP1[0] + b2 * sfQc[0] + c2 * sfP3[0];',
            '  sfY = a2 * sfP1[1] + b2 * sfQc[1] + c2 * sfP3[1];',
            '  if (sfS < 0 || sfS > sfTot) {',
            '    var sfT1 = (sfS < 0) ? 0 : 1, sfT2 = (sfS < 0) ? 0.02 : 0.98;',
            '    var e1 = [Math.pow(1 - sfT1, 2) * sfP1[0] + 2 * (1 - sfT1) * sfT1 * sfQc[0] + sfT1 * sfT1 * sfP3[0], Math.pow(1 - sfT1, 2) * sfP1[1] + 2 * (1 - sfT1) * sfT1 * sfQc[1] + sfT1 * sfT1 * sfP3[1]];',
            '    var e2 = [Math.pow(1 - sfT2, 2) * sfP1[0] + 2 * (1 - sfT2) * sfT2 * sfQc[0] + sfT2 * sfT2 * sfP3[0], Math.pow(1 - sfT2, 2) * sfP1[1] + 2 * (1 - sfT2) * sfT2 * sfQc[1] + sfT2 * sfT2 * sfP3[1]];',
            '    var gx = e1[0] - e2[0], gy = e1[1] - e2[1], gl = Math.max(Math.sqrt(gx * gx + gy * gy), 0.001);',
            '    var over = (sfS < 0) ? -sfS : sfS - sfTot;',
            '    sfX = e1[0] + gx / gl * over; sfY = e1[1] + gy / gl * over;',
            '  }',
            '  sfDepth = Math.min(Math.abs(sfD), 2) / 2;',
            '  sfFade = clamp(Math.min(sfS, sfTot - sfS) / (sfSp * 0.6) + 0.5, 0, 1);',
            '  sfYr = -sfRy * clamp(sfD / 1.5, -1, 1);',
            '}',
            'if (hasParent) { var sfPq = parent.fromComp([sfX, sfY, sfZ]); sfX = sfPq[0]; sfY = sfPq[1]; if (sfPq.length > 2) { sfZ = sfPq[2]; } }'].join('\n');
    }
    function buildCarouselItem(L, idx, n) {
        var common = carouselCommon(idx, n);
        if (!L.threeDLayer) { L.threeDLayer = true; }
        applyPosBlock(L, 'carousel', 30, common, true);
        setBlock(tr(L).property('ADBE Scale'), 'carousel', 30, wrapFn(common, 'return mul(v, (1 - sfDs * sfDepth) * (1 + (sfFs - 1) * sfFoc));'));
        setBlock(tr(L).property('ADBE Opacity'), 'carousel', 30, wrapFn(common, 'return v * (1 - sfDf * sfDepth) * sfFade;'));
        setBlock(tr(L).property('ADBE Rotate X'), 'carousel', 30, wrapFn(common, 'return v + sfXr;'));
        setBlock(tr(L).property('ADBE Rotate Y'), 'carousel', 30, wrapFn(common, 'return v + sfYr;'));
        setBlock(tr(L).property('ADBE Rotate Z'), 'carousel', 30, wrapFn(common, 'return v + sfZr;'));
        setBlock(tr(L).property('ADBE Orientation'), 'carousel', 30, wrapFn(common, 'if (sfLook) { return sfOri; }\nreturn v;'));
        // depth blur: items away from the front go soft
        removeFx(L, 'Carousel - Blur FX');
        var b = addFx(L, 'ADBE Gaussian Blur 2', 'Carousel - Blur FX');
        setExpr(fxParam(b, ['ADBE Gaussian Blur 2-0001', 1]),
            'var sf = 0;\nsf = (function (v) {\n' + common + '\nreturn sfDb * Math.max(sfDepth, 1 - sfFoc);\n})(0);\nsf;');
    }
    // members in their current carousel order (the slot each one's expressions were built with)
    function carouselOrderNow(c, def, N) {
        var ms = membersOf(c, def, N), items = [], i;
        for (i = 0; i < ms.length; i++) {
            var k = 100000 + i;
            try {
                var bl = parseManaged(tr(ms[i]).property('ADBE Opacity').expression).blocks;
                for (var b = 0; b < bl.length; b++) {
                    if (bl[b].id !== 'carousel') { continue; }
                    var m = bl[b].code.match(/var sfN = \d+, sfI = (\d+);/);
                    if (m) { k = parseInt(m[1], 10); }
                }
            } catch (e) {}
            items.push({ L: ms[i], k: k });
        }
        items.sort(function (a, b2) { return a.k - b2.k; });
        var out = [];
        for (i = 0; i < items.length; i++) { out.push(items[i].L); }
        return out;
    }
    function removeCarouselItem(L) {
        removeAllBlocks(L, 'carousel');
        removeFx(L, 'Carousel - Blur FX');
        removeFx(L, HDR + 'Carousel');
    }

    T({
        id: 'carousel', title: 'Carousel', prefix: 'Carousel - ', controller: true, motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Radial', 'Curved Line', 'Cover Flow', 'Stack', 'Wheel'], values: ['radial', 'line', 'coverflow', 'stack', 'wheel'] }, 'radial'],
            ['motion', 'dd', 'Motion', { items: ['Step', 'Continuous', 'Static'], values: ['step', 'continuous', 'static'] }, 'step'],
            ['active', 'sl', 'Active Item', null, 1],
            ['stepSize', 'sl', 'Step Size', null, 1],
            ['steps', 'sl', 'Steps', null, 0],
            ['reverse', 'cb', 'Reverse', null, false],
            ['rotX', 'sl', 'Rotation X', null, 22],
            ['rotY', 'sl', 'Rotation Y', null, 0],
            ['radius', 'sl', 'Radius', null, 520],
            ['spacing', 'sl', 'Spacing', null, 420],
            ['sideAngle', 'sl', 'Side Angle', null, 55],
            ['stackOffset', 'sl', 'Stack Offset', null, 44],
            ['exitDir', 'dd', 'Exit', { items: ['Left', 'Right', 'Up', 'Down'], values: ['left', 'right', 'up', 'down'] }, 'left'],
            ['hold', 'sl', 'Hold', null, 1.2],
            ['transition', 'sl', 'Transition', null, 0.8],
            ['speed', 'sl', 'Speed', null, 0.25],
            ['focusScale', 'sl', 'Focus Scale', null, 100],
            ['depthScale', 'sl', 'Depth Scale', null, 35],
            ['depthFade', 'sl', 'Depth Fade', null, 45],
            ['depthBlur', 'sl', 'Depth Blur', null, 0],
            ['faceCamera', 'cb', 'Face Camera', null, true],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['start', 'sl', 'Start', null, 0],
            ['pin1', 'pt', 'Pin 1', null, null],
            ['pin2', 'pt', 'Pin 2', null, null],
            ['pin3', 'pt', 'Pin 3', null, null]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, Ls = collectNew(ctx, this);
            if (Ls.length < 2) { return fail('needTwo'); }
            detachMembers(c, this, Ls, removeCarouselItem);
            var order = p.order || 'layers';
            var ordered = memberIndexOrder(Ls, order, c.time);
            var N = newController(c, 'SaaSFlow Carousel', 10, ordered);
            metaSet(N, 'order', order);
            var W = c.width, H = c.height;
            makeControls(N, this, p, {
                start: startFor(c, N, p),
                pin1: p.pin1 || [W * 0.12, H * 0.62],
                pin2: p.pin2 || [W * 0.5, H * 0.46],
                pin3: p.pin3 || [W * 0.88, H * 0.62]
            });
            for (var k = 0; k < ordered.length; k++) {
                linkMember(ordered[k], this, N);
                buildCarouselItem(ordered[k], k, ordered.length);
            }
            return ok(ordered.length);
        },
        update: function (N, p) {
            var c = N.containingComp;
            // a carousel made by an earlier version: rebuild its controls (keeping their values) and its members
            var older = !findFx(N, 'Carousel - Active Item');
            if (older) {
                var vals = readControls(N, this), k;
                for (k in p) { if (p.hasOwnProperty(k)) { vals[k] = p[k]; } }
                var on = vals.hasOwnProperty('enabled') ? vals.enabled : true;
                removeControls(N, this);
                makeControls(N, this, vals);
                if (!on) { setControls(N, this, { enabled: false }); }
            }
            if (!older && !p.hasOwnProperty('order')) { return; }
            var ordered = p.hasOwnProperty('order') ? memberIndexOrder(membersOf(c, this, N), p.order, c.time) : carouselOrderNow(c, this, N);
            for (var j = 0; j < ordered.length; j++) { buildCarouselItem(ordered[j], j, ordered.length); }
            if (p.hasOwnProperty('order')) { metaSet(N, 'order', p.order); }
        },
        read: function (N, out) { out.order = metaGet(N, 'order') || 'layers'; out.count = membersOf(N.containingComp, this, N).length; },
        remove: function (L) { removeControllerRig(L, this, removeCarouselItem); }
    });

    // ---------------- Auto In-Out ----------------
    var IO_STYLES = { items: ['None', 'Fade', 'Slide Up', 'Slide Down', 'Slide Left', 'Slide Right', 'Scale', 'Pop', 'Blur', 'Rotate'],
        values: ['none', 'fade', 'up', 'down', 'left', 'right', 'scale', 'pop', 'blur', 'rotate'] };
    function ioCommon() {
        return [X_EASE,
            'if (' + fx(HDR + 'Auto In-Out') + ' == 0) { return v; }',
            'var sfIs = Math.round(' + fx('AutoIO - In Style') + '), sfOs = Math.round(' + fx('AutoIO - Out Style') + ');',
            'var sfId = Math.max(' + fx('AutoIO - In Duration') + ', 0.001), sfOd = Math.max(' + fx('AutoIO - Out Duration') + ', 0.001);',
            'var sfDi = ' + fx('AutoIO - Distance') + ', sfEz = Math.round(' + fx('AutoIO - Easing') + ');',
            'var sfMid = (inPoint + outPoint) / 2, sfIsIn = time < sfMid;',
            'var sfSty = sfIsIn ? sfIs : sfOs;',
            'var sfA = sfIsIn ? 1 - sfE(clamp((time - inPoint) / sfId, 0, 1), sfEz) : sfEi(clamp((time - (outPoint - sfOd)) / sfOd, 0, 1), sfEz);',
            'if (sfSty == 1) { sfA = 0; }',
            'var sfSg = sfIsIn ? -1 : 1;'].join('\n');
    }
    function buildIO(L) {
        var common = ioCommon();
        applyPosBlock(L, 'autoInOut', 50, common + '\n' + [
            'var sfDx = 0, sfDy = 0;',
            'if (sfSty == 3) { sfDy = -sfDi * sfA * sfSg; }',
            'else if (sfSty == 4) { sfDy = sfDi * sfA * sfSg; }',
            'else if (sfSty == 5) { sfDx = -sfDi * sfA * sfSg; }',
            'else if (sfSty == 6) { sfDx = sfDi * sfA * sfSg; }'].join('\n'), false);
        setBlock(tr(L).property('ADBE Scale'), 'autoInOut', 50, wrapFn(common, 'if (sfSty == 7) { return mul(v, 1 - 0.3 * sfA); }\nif (sfSty == 8) { return mul(v, 1 - sfA); }\nreturn v;'));
        setBlock(tr(L).property('ADBE Opacity'), 'autoInOut', 50, wrapFn(common, 'return v * (1 - clamp(sfA, 0, 1));'));
        setBlock(tr(L).property('ADBE Rotate Z'), 'autoInOut', 50, wrapFn(common, 'if (sfSty == 10) { return v + 30 * sfA * sfSg; }\nreturn v;'));
        removeFx(L, 'AutoIO - Blur FX');
        var b = addFx(L, 'ADBE Gaussian Blur 2', 'AutoIO - Blur FX');
        setExpr(fxParam(b, ['ADBE Gaussian Blur 2-0001', 1]),
            'var sf = 0;\nsf = (function (v) {\n' + common + '\nif (sfSty != 9) { return 0; }\nreturn clamp(sfA, 0, 1) * 30;\n})(0);\nsf;');
    }

    T({
        id: 'autoInOut', title: 'Auto In-Out', prefix: 'AutoIO - ', motion: true,
        controls: [
            ['inStyle', 'dd', 'In Style', IO_STYLES, 'up'],
            ['outStyle', 'dd', 'Out Style', IO_STYLES, 'fade'],
            ['inDur', 'sl', 'In Duration', null, 0.6],
            ['outDur', 'sl', 'Out Duration', null, 0.5],
            ['distance', 'sl', 'Distance', null, 80],
            ['easing', 'dd', 'Easing', EASE, 'smooth']
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, null);
                buildIO(Ls[i]);
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeAllBlocks(L, 'autoInOut'); removeFx(L, 'AutoIO - Blur FX'); removeControls(L, this); }
    });

    // ---------------- Float ----------------
    function floatCommon(phase) {
        return [
            'if (' + fx(HDR + 'Float') + ' == 0) { return v; }',
            'var sfAm = ' + fx('Float - Amplitude') + ', sfPe = Math.max(' + fx('Float - Period') + ', 0.1);',
            'var sfRo = ' + fx('Float - Rotation') + ', sfSc = ' + fx('Float - Scale') + ', sfSt = Math.round(' + fx('Float - Style') + ');',
            'var sfPh = ' + phase + ' * ' + fx('Float - Randomize') + ';',
            'var sfW = 2 * Math.PI * (time / sfPe + sfPh);'].join('\n');
    }
    function buildFloat(L, phase) {
        var common = floatCommon(phase);
        applyPosBlock(L, 'float', 60, common + '\n' + [
            'var sfDx = 0, sfDy = 0;',
            'if (sfSt == 1) { sfDy = sfAm * Math.sin(sfW); }',
            'else if (sfSt == 2) { sfDx = sfAm * Math.sin(sfW); }',
            'else { sfDx = sfAm * Math.sin(sfW); sfDy = sfAm * 0.5 * Math.sin(2 * sfW); }'].join('\n'), false);
        setBlock(tr(L).property('ADBE Rotate Z'), 'float', 60, wrapFn(common, 'return v + sfRo * Math.sin(sfW + 1.3);'));
        setBlock(tr(L).property('ADBE Scale'), 'float', 60, wrapFn(common, 'return mul(v, 1 + (sfSc / 100) * Math.sin(2 * sfW + 0.5));'));
    }

    T({
        id: 'float', title: 'Float', prefix: 'Float - ', motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Vertical', 'Horizontal', 'Drift'], values: ['vertical', 'horizontal', 'drift'] }, 'vertical'],
            ['amplitude', 'sl', 'Amplitude', null, 14],
            ['period', 'sl', 'Period', null, 3],
            ['rotation', 'sl', 'Rotation', null, 2],
            ['scale', 'sl', 'Scale', null, 0],
            ['randomize', 'cb', 'Randomize', null, true]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, null);
                buildFloat(Ls[i], Math.round(Math.random() * 1000) / 1000);
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeAllBlocks(L, 'float'); removeControls(L, this); }
    });

    // ---------------- Shake ----------------
    function shakeCommon() {
        return [
            'if (' + fx(HDR + 'Shake') + ' == 0) { return v; }',
            'var sfSt = Math.round(' + fx('Shake - Style') + '), sfS = ' + fx('Shake - Strength') + ', sfF = Math.max(' + fx('Shake - Frequency') + ', 0.1);',
            'var sfDu = Math.max(' + fx('Shake - Duration') + ', 0.01), sfRo = ' + fx('Shake - Rotation') + ';',
            'var sfT = time - (inPoint + ' + fx('Shake - Start') + ');',
            'var sfEnv = 0;',
            'if (sfSt == 3) { sfEnv = (sfT >= 0) ? clamp(sfT / 0.25, 0, 1) : 0; }',
            'else if (sfT >= 0 && sfT <= sfDu) { sfEnv = Math.pow(1 - sfT / sfDu, 2); }',
            'var sfW = 2 * Math.PI * sfF * sfT;'].join('\n');
    }
    function buildShake(L) {
        var common = shakeCommon();
        applyPosBlock(L, 'shake', 70, common + '\n' + [
            'var sfDx = 0, sfDy = 0;',
            'if (sfSt == 1) { sfDx = sfS * sfEnv * Math.sin(sfW); }',
            'else if (sfSt == 2) { sfDx = sfS * sfEnv * Math.sin(sfW + 1.1); sfDy = sfS * 0.8 * sfEnv * Math.sin(sfW * 1.37 + 2.3); }',
            'else { sfDx = sfS * sfEnv * noise([sfT * sfF, 3.1]); sfDy = sfS * sfEnv * noise([sfT * sfF, 7.7]); }'].join('\n'), false);
        setBlock(tr(L).property('ADBE Rotate Z'), 'shake', 70, wrapFn(common, [
            'if (sfSt == 3) { return v + sfRo * sfEnv * noise([sfT * sfF, 11.3]); }',
            'return v + sfRo * sfEnv * Math.sin(sfW + 0.5);'].join('\n')));
    }

    T({
        id: 'shake', title: 'Shake', prefix: 'Shake - ', motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Error', 'Impact', 'Wiggle'], values: ['error', 'impact', 'wiggle'] }, 'error'],
            ['strength', 'sl', 'Strength', null, 22],
            ['frequency', 'sl', 'Frequency', null, 9],
            ['duration', 'sl', 'Duration', null, 0.55],
            ['rotation', 'sl', 'Rotation', null, 0],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, { start: startFor(ctx.comp, Ls[i], p) });
                buildShake(Ls[i]);
            }
            return ok(Ls.length);
        },
        remove: function (L) { removeAllBlocks(L, 'shake'); removeControls(L, this); }
    });
