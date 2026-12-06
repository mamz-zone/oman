    // ==================================================================
    // PATHS
    // ==================================================================

    // ---------------- Path Draw ----------------
    // Trim Paths at the bottom of a shape layer's contents trims every path above it
    var DRAW_TRIM = 'SaaSFlow Trim';
    function drawTrim(L) { try { return findByName(rootContents(L), DRAW_TRIM); } catch (e) { return null; } }
    function drawCommon() {
        return [X_EASE,
            'var sfOn = ' + fx(HDR + 'Path Draw') + ';',
            'var sfMd = Math.round(' + fx('Draw - Mode') + '), sfDir = Math.round(' + fx('Draw - Direction') + '), sfEz = Math.round(' + fx('Draw - Easing') + ');',
            'var sfDu = Math.max(' + fx('Draw - Duration') + ', 0.001), sfLen = clamp(' + fx('Draw - Length') + ', 0, 100);',
            'var sfT0 = inPoint + ' + fx('Draw - Start') + ', sfT1 = outPoint - sfDu;',
            'var sfA = 0, sfB = 100, sfO = 0;',
            'if (sfOn != 0 && sfMd == 4) {',
            '  sfB = sfLen;',
            '  sfO = (sfDir == 2 ? -360 : 360) * Math.max(time - sfT0, 0) / sfDu;',
            '} else if (sfOn != 0) {',
            '  var sfOut = (sfMd == 2) || (sfMd == 3 && time >= sfT1);',
            '  var sfP = sfE(clamp((time - (sfOut ? sfT1 : sfT0)) / sfDu, 0, 1), sfEz);',
            '  if (!sfOut) {',
            '    if (sfDir == 2) { sfA = 100 - 100 * sfP; } else if (sfDir == 3) { sfA = 50 - 50 * sfP; sfB = 50 + 50 * sfP; } else { sfB = 100 * sfP; }',
            '  } else {',
            '    if (sfDir == 2) { sfB = 100 - 100 * sfP; } else if (sfDir == 3) { sfA = 50 * sfP; sfB = 100 - 50 * sfP; } else { sfA = 100 * sfP; }',
            '  }',
            '}'].join('\n');
    }
    function setDrawType(L, seq) {
        var t = drawTrim(L);
        var on = (seq === true || seq === 1 || seq === '1' || seq === 'true');
        if (t) { try { t.property('ADBE Vector Trim Type').setValue(on ? 2 : 1); } catch (e) {} }
    }
    function buildDraw(L, p) {
        var it = rootContents(L).addProperty('ADBE Vector Filter - Trim');
        it.name = DRAW_TRIM;
        var common = drawCommon();
        setExpr(drawTrim(L).property('ADBE Vector Trim Start'), common + '\nclamp(sfA, 0, 100);');
        setExpr(drawTrim(L).property('ADBE Vector Trim End'), common + '\nclamp(sfB, 0, 100);');
        setExpr(drawTrim(L).property('ADBE Vector Trim Offset'), common + '\nsfO;');
        setDrawType(L, p.sequential);
    }

    T({
        id: 'pathDraw', title: 'Path Draw', prefix: 'Draw - ',
        controls: [
            ['mode', 'dd', 'Mode', { items: ['Draw On', 'Erase', 'Draw and Erase', 'Loop'], values: ['in', 'out', 'inout', 'loop'] }, 'in'],
            ['direction', 'dd', 'Direction', { items: ['Forward', 'Reverse', 'From Center'], values: ['forward', 'reverse', 'center'] }, 'forward'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', null, 1.5],
            ['length', 'sl', 'Length', null, 30],
            ['sequential', 'cb', 'One by One', null, false],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = [];
            for (var i = 0; i < ctx.sel.length; i++) { if (isShape(ctx.sel[i])) { Ls.push(ctx.sel[i]); } }
            if (!Ls.length) { return fail('needShape'); }
            for (var k = 0; k < Ls.length; k++) {
                this.remove(Ls[k], ctx);
                makeControls(Ls[k], this, p, { start: startFor(ctx.comp, Ls[k], p) });
                buildDraw(Ls[k], p);
            }
            return ok(Ls.length);
        },
        update: function (L, p) { if (p.hasOwnProperty('sequential')) { setDrawType(L, p.sequential); } },
        remove: function (L) {
            var t = drawTrim(L), guard = 0;
            while (t && guard < 20) { try { t.remove(); } catch (e) {} t = drawTrim(L); guard++; }
            removeControls(L, this);
        }
    });

    // ---------------- Follow Path ----------------
    // Layers travel along a path: the first Path of a shape layer (inside its groups) or a layer's mask.
    // With no path in the selection, SaaSFlow draws a guide path the user can reshape with the Pen tool.
    var GUIDE_TAG = 'path';
    function firstShapePath(group, names) {
        var n = 0;
        try { n = group.numProperties; } catch (e0) { n = 0; }
        for (var i = 1; i <= n; i++) {
            var it = group.property(i);
            if (!it) { continue; }
            if (it.matchName === 'ADBE Vector Shape - Group') { return names.concat([it.name]); }
            if (it.matchName === 'ADBE Vector Group') {
                var r = firstShapePath(it.property('ADBE Vectors Group'), names.concat([it.name]));
                if (r) { return r; }
            }
        }
        return null;
    }
    // { shape: true, names: [group..., path item] } | { shape: false, names: [mask name] } | null
    function trackOf(L) {
        if (!L || !isAV(L)) { return null; }
        if (isShape(L)) {
            var names = null;
            try { names = firstShapePath(rootContents(L), []); } catch (e0) { names = null; }
            if (names) { return { shape: true, names: names }; }
        }
        try {
            var ms = L.property('ADBE Mask Parade');
            for (var i = 1; i <= ms.numProperties; i++) {
                var nm = ms.property(i).name;
                if (!startsWith(nm, 'SaaSFlow')) { return { shape: false, names: [nm] }; }
            }
        } catch (e1) {}
        return null;
    }
    function followTrack(L) {
        var e = findFx(L, 'Path - Layer');
        if (!e || e.matchName !== 'ADBE Layer Control') { return null; }
        try { var i = e.property(1).value; return i > 0 ? L.containingComp.layer(i) : null; } catch (err) { return null; }
    }
    function followersOf(c, P) {
        var out = [];
        for (var i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i), T2 = followTrack(L);
            if (T2 && T2.index === P.index) { out.push(L); }
        }
        return out;
    }
    // sfPt(u): comp-space point at u (a share of the path's length), through every group's transform
    function followPathCode(tk) {
        var lines = [], acc = 'sfPL', groups = [], i;
        if (tk.shape) {
            for (i = 0; i < tk.names.length - 1; i++) { acc += '.content(' + q(tk.names[i]) + ')'; groups.push(acc); }
            acc += '.content(' + q(tk.names[tk.names.length - 1]) + ').path';
        } else {
            acc += '.mask(' + q(tk.names[0]) + ').maskPath';
        }
        lines.push('function sfGX(g, p) {');
        lines.push('  var a = g.transform.anchorPoint.value, s = g.transform.scale.value, r = g.transform.rotation.value * Math.PI / 180, o = g.transform.position.value;');
        lines.push('  var dx = (p[0] - a[0]) * s[0] / 100, dy = (p[1] - a[1]) * s[1] / 100;');
        lines.push('  return [o[0] + dx * Math.cos(r) - dy * Math.sin(r), o[1] + dx * Math.sin(r) + dy * Math.cos(r)];');
        lines.push('}');
        lines.push('var sfPath = ' + acc + ';');
        lines.push('function sfPt(u) {');
        lines.push('  var p = sfPath.pointOnPath(u, time);');
        for (i = groups.length - 1; i >= 0; i--) { lines.push('  p = sfGX(' + groups[i] + ', p);'); }
        lines.push('  var c = sfPL.toComp([p[0], p[1]]);');
        lines.push('  return [c[0], c[1]];');
        lines.push('}');
        return lines.join('\n');
    }
    function followCommon(tk, idx) {
        return [X_EASE,
            'if (' + fx(HDR + 'Follow Path') + ' == 0) { return v; }',
            'var sfPL = null;',
            'try { sfPL = ' + eff('Path - Layer') + '; } catch (sfErr) { sfPL = null; }',
            'if (sfPL == null) { return v; }',
            followPathCode(tk),
            'var sfMd = Math.round(' + fx('Path - Mode') + '), sfEz = Math.round(' + fx('Path - Easing') + '), sfI = ' + idx + ';',
            'var sfDu = Math.max(' + fx('Path - Duration') + ', 0.001);',
            'var sfTx = (time - (inPoint + ' + fx('Path - Start') + ' + sfI * Math.max(' + fx('Path - Delay') + ', 0))) / sfDu;',
            'var sfU = 0, sfBack = false;',
            'if (sfMd == 1) { sfU = sfE(clamp(sfTx, 0, 1), sfEz); }',
            'else if (sfMd == 2) { sfU = Math.max(sfTx, 0); sfU = sfU - Math.floor(sfU); }',
            'else if (sfMd == 3) { var sfK = Math.floor(Math.max(sfTx, 0)); sfU = sfE(Math.max(sfTx, 0) - sfK, sfEz); if (sfK % 2 == 1) { sfU = 1 - sfU; sfBack = true; } }',
            'else { sfU = clamp(' + fx('Path - Progress') + ' / 100, 0, 1); }',
            'if (' + fx('Path - Reverse') + ' != 0) { sfU = 1 - sfU; sfBack = !sfBack; }',
            'sfU += (' + fx('Path - Offset') + ' + sfI * ' + fx('Path - Spacing') + ') / 100;',
            'var sfCl = false;',
            'try { sfCl = sfPath.isClosed(); } catch (sfErr2) { sfCl = false; }',
            'function sfW(u) { return sfCl ? u - Math.floor(u) : clamp(u, 0, 1); }',
            'sfU = sfW(sfU);',
            'var sfC = sfPt(sfU);'].join('\n');
    }
    function buildFollow(L, tk, idx) {
        var common = followCommon(tk, idx);
        applyPosBlock(L, 'followPath', 30, common + '\n' + [
            'var sfQ = hasParent ? parent.fromComp([sfC[0], sfC[1]]) : sfC;',
            'var sfX = sfQ[0], sfY = sfQ[1], sfZ = (typeof v == "number") ? v : ((v.length > 2) ? v[2] : 0);'].join('\n'), true);
        setBlock(tr(L).property('ADBE Rotate Z'), 'followPath', 30, wrapFn(common, [
            'if (' + fx('Path - Orient') + ' == 0) { return v; }',
            'var sfA = sfPt(sfW(sfU - 0.002)), sfB = sfPt(sfW(sfU + 0.002));',
            'var sfDx = sfB[0] - sfA[0], sfDy = sfB[1] - sfA[1];',
            'var sfAng = (Math.abs(sfDx) + Math.abs(sfDy) < 1e-9) ? 0 : Math.atan2(sfDy, sfDx) * 180 / Math.PI;',
            'if (sfBack) { sfAng += 180; }',
            'var sfPa = hasParent ? parent : null, sfG = 0;',
            'while (sfPa != null && sfG < 20) { sfAng -= sfPa.transform.rotation.value; sfPa = sfPa.hasParent ? sfPa.parent : null; sfG++; }',
            'return v + sfAng + ' + fx('Path - Angle Offset') + ';'].join('\n')));
    }
    // an S-curve across the comp: a guide layer (shown in the viewer, never rendered)
    function newGuidePath(c, Ls) {
        var S = newShapeLayer(c, 'SaaSFlow Path');
        mark(S, GUIDE_TAG);
        addShapeGroup(S, [], 'Track');
        var w = c.width, h = c.height;
        var path = addShapeItem(S, ['Track'], 'ADBE Vector Shape - Group', 'Track Path');
        path.property('ADBE Vector Shape').setValue(makeShape(
            [[w * 0.1, h * 0.62], [w * 0.5, h * 0.5], [w * 0.9, h * 0.38]],
            [[0, 0], [-w * 0.16, 0], [-w * 0.14, h * 0.3]],
            [[w * 0.14, -h * 0.3], [w * 0.16, 0], [0, 0]], false));
        var st = addShapeItem(S, ['Track'], 'ADBE Vector Graphic - Stroke', 'Track Stroke');
        try { st.property('ADBE Vector Stroke Color').setValue([0.655, 0.545, 0.98, 1]); } catch (e0) {}
        try { findByName(contentsAt(S, ['Track']), 'Track Stroke').property('ADBE Vector Stroke Width').setValue(4); } catch (e1) {}
        try { S.guideLayer = true; } catch (e2) {}
        coverSpan(c, S, Ls);
        return S;
    }
    function removeFollow(L, def) {
        removeAllBlocks(L, 'followPath');
        removeControls(L, def);
    }

    T({
        id: 'followPath', title: 'Follow Path', prefix: 'Path - ', motion: true,
        controls: [
            ['layer', 'ly', 'Layer', null, 0],
            ['mode', 'dd', 'Mode', { items: ['Once', 'Loop', 'Ping-Pong', 'Manual'], values: ['once', 'loop', 'pingpong', 'manual'] }, 'once'],
            ['duration', 'sl', 'Duration', null, 2.5],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['progress', 'sl', 'Progress', null, 50],
            ['reverse', 'cb', 'Reverse', null, false],
            ['orient', 'cb', 'Orient', null, true],
            ['angle', 'an', 'Angle Offset', null, 0],
            ['offset', 'sl', 'Offset', null, 0],
            ['spacing', 'sl', 'Spacing', null, 0],
            ['delay', 'sl', 'Delay', null, 0.15],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, sel = ctx.sel, i, track = null;
            function same(a, b) { return a && b && a.index === b.index; }
            if (p.source !== 'new') {
                // the track: a SaaSFlow guide in the selection, else the last selected layer with a path
                for (i = 0; i < sel.length; i++) { if (isMarked(sel[i], GUIDE_TAG)) { track = sel[i]; } }
                if (!track) {
                    var nAV = 0, cands = [];
                    for (i = 0; i < sel.length; i++) {
                        if (!isAV(sel[i])) { continue; }
                        nAV++;
                        if (!hasHeader(sel[i], this) && trackOf(sel[i])) { cands.push(sel[i]); }
                    }
                    if (nAV > 1 && cands.length) { track = cands[cands.length - 1]; }
                }
            }
            var Ls = [];
            for (i = 0; i < sel.length; i++) {
                if (isAV(sel[i]) && !same(sel[i], track) && !isMarked(sel[i], GUIDE_TAG)) { Ls.push(sel[i]); }
            }
            if (!Ls.length) { return fail('noSel'); }
            // applying again keeps the path a layer already follows
            if (!track && p.source !== 'new') {
                for (i = 0; i < Ls.length && !track; i++) { var old = followTrack(Ls[i]); if (old && trackOf(old)) { track = old; } }
            }
            if (!track) { track = newGuidePath(c, Ls); }
            var tk = trackOf(track), olds = [];
            for (i = 0; i < Ls.length; i++) {
                var L = Ls[i], was = followTrack(L);
                if (was && isMarked(was, GUIDE_TAG) && !same(was, track)) { olds.push(was); }
                removeFollow(L, this);
                if (p.centerAnchor !== false) { moveAnchorTo(L, [0.5, 0.5]); }
                makeControls(L, this, p, { start: startFor(c, L, p), layer: track.index });
                buildFollow(L, tk, i);
            }
            // a guide nobody follows any more goes away
            for (i = 0; i < olds.length; i++) {
                try { if (!followersOf(c, olds[i]).length) { olds[i].remove(); } } catch (e0) {}
            }
            return ok(Ls.length);
        },
        // the guide path stands for the layers that follow it
        resolve: function (L) {
            if (!isMarked(L, GUIDE_TAG)) { return null; }
            var fs = followersOf(L.containingComp, L);
            return fs.length ? fs[0] : null;
        },
        remove: function (L, ctx) {
            var c = L.containingComp, P = followTrack(L), all = [L], i;
            // removing with the guide path selected detaches every layer that follows it
            if (P && isMarked(P, GUIDE_TAG) && ctx && ctx.sel) {
                for (i = 0; i < ctx.sel.length; i++) {
                    try { if (ctx.sel[i].index === P.index) { all = followersOf(c, P); } } catch (e0) {}
                }
            }
            for (i = 0; i < all.length; i++) { removeFollow(all[i], this); }
            if (P && isMarked(P, GUIDE_TAG) && !followersOf(c, P).length) { try { P.remove(); } catch (e1) {} }
        }
    });
