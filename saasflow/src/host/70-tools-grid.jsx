    // ==================================================================
    // GRID BUILDER, FOCUS KEYS AND LAYOUTS
    // ==================================================================

    // ------------------------------------------------------------------
    // Controller rigs that arrange several layers (grid, radial, scatter, deck): a null holds the controls
    // and every member links to it with a Layer Control. A member's blocks (id = def.id) are built with its
    // slot sfI and the member count sfN; def.memberFx names the effects the rig adds to its members.
    // ------------------------------------------------------------------
    function groupSlot(L, id) {
        var k = -1;
        try {
            var bl = parseManaged(tr(L).property('ADBE Opacity').expression).blocks;
            for (var b = 0; b < bl.length; b++) {
                if (bl[b].id !== id) { continue; }
                var m = bl[b].code.match(/var sfN = \d+, sfI = (\d+);/);
                if (m) { k = parseInt(m[1], 10); }
            }
        } catch (e) {}
        return k;
    }
    function groupOrderNow(c, def, N) {
        var ms = membersOf(c, def, N), items = [], i;
        for (i = 0; i < ms.length; i++) {
            var k = groupSlot(ms[i], def.id);
            items.push({ L: ms[i], k: k < 0 ? 100000 + i : k });
        }
        items.sort(function (a, b) { return a.k - b.k; });
        var out = [];
        for (i = 0; i < items.length; i++) { out.push(items[i].L); }
        return out;
    }
    // the head of every member expression: the controller (sfC), its switch, the slot and the count
    function groupHead(title, idx, n) {
        return [
            'var sfC = null;',
            'try { sfC = ' + eff(HDR + title) + '; } catch (sfErr) { sfC = null; }',
            'if (sfC == null) { return v; }',
            'if (' + cfx(HDR + title) + ' == 0) { return v; }',
            'var sfN = ' + n + ', sfI = ' + idx + ';'].join('\n');
    }
    // a member's position (comp space) brought into its parent's space
    var X_TO_PARENT = 'function sfToPar(p) { if (!hasParent) { return p; } if (p.length > 2) { return parent.fromWorld(p); } return parent.fromComp(p); }';
    function groupTool(def, buildMember) {
        def.controller = true;
        def.removeMember = function (L) {
            removeAllBlocks(L, def.id);
            removeFx(L, HDR + def.title);
            var fs = def.memberFx || [];
            for (var i = 0; i < fs.length; i++) { removeFx(L, def.prefix + fs[i]); }
            if (def.cleanMember) { def.cleanMember(L); }
        };
        def.apply = function (ctx, p) {
            var c = ctx.comp, Ls = collectNew(ctx, this);
            if (Ls.length < 2) { return fail('needTwo'); }
            detachMembers(c, this, Ls, def.removeMember);
            // def.ownOrder: the tool's Order menu is its own animation order (the expression ranks members), not how they are sorted
            var order = def.ownOrder ? 'layers' : (p.order || 'layers'), ordered = memberIndexOrder(Ls, order, c.time);
            var N = newController(c, 'SaaSFlow ' + def.title, 10, ordered);
            metaSet(N, 'order', order);
            var x = def.extra ? (def.extra(N, p, ordered) || {}) : {};
            if (def.hasStart) { x.start = startFor(c, N, p); }
            makeControls(N, this, p, x);
            if (def.setup) { def.setup(N, readControls(N, this), ordered, null); }
            for (var k = 0; k < ordered.length; k++) {
                linkMember(ordered[k], this, N);
                buildMember(ordered[k], k, ordered.length, N);
            }
            return ok(ordered.length);
        };
        def.update = function (N, p) {
            var c = N.containingComp, re = !def.ownOrder && p.hasOwnProperty('order');
            var ordered = re ? memberIndexOrder(membersOf(c, this, N), p.order, c.time) : groupOrderNow(c, this, N);
            if (re) { metaSet(N, 'order', p.order); }
            if (def.setup && def.setup(N, readControls(N, this), ordered, p)) { re = true; }
            if (!re) { return; }
            for (var j = 0; j < ordered.length; j++) { buildMember(ordered[j], j, ordered.length, N); }
        };
        def.read = function (N, out) { if (!def.ownOrder) { out.order = metaGet(N, 'order') || 'layers'; } out.count = membersOf(N.containingComp, this, N).length; };
        def.remove = function (L) { removeControllerRig(L, this, def.removeMember); };
        T(def);
    }
    // the largest member (its own scale included): the default cell of a grid
    function maxLayerSize(Ls) {
        var w = 1, h = 1;
        for (var i = 0; i < Ls.length; i++) {
            var sz = layerSize(Ls[i]), s = [100, 100];
            try { s = tr(Ls[i]).property('ADBE Scale').valueAtTime(sampleTime(Ls[i]), true); } catch (e) {}
            w = Math.max(w, sz[0] * Math.abs(s[0]) / 100);
            h = Math.max(h, sz[1] * Math.abs(s[1]) / 100);
        }
        return [Math.ceil(w), Math.ceil(h)];
    }
    // members turned 3D by a rig remember it, so removing the rig turns them back
    function make3D(L, key) {
        if (L.threeDLayer) { return false; }
        try { L.threeDLayer = true; metaSet(L, key, '1'); return true; } catch (e) { return false; }
    }
    function undo3D(L, key) {
        if (metaGet(L, key) !== '1') { return false; }
        try { L.threeDLayer = false; } catch (e) {}
        try { L.comment = String(L.comment).replace(new RegExp('(^|;)' + key + '=[^;]*'), '').replace(/^;/, ''); } catch (e2) {}
        return true;
    }
    function anyIs3D(Ls) { for (var i = 0; i < Ls.length; i++) { if (Ls[i].threeDLayer) { return true; } } return false; }
    // blocks on a member's transform: position (absolute, sfX/sfY/sfZ), scale (sfK multiplies), opacity
    // (sfO multiplies), rotations (sfRx/sfRy/sfRz add), plus a Gaussian Blur fed with sfBl
    function groupMember(L, id, pri, common, posCode, blurName) {
        applyPosBlock(L, id, pri, common + '\n' + posCode, true);
        setBlock(tr(L).property('ADBE Scale'), id, pri, wrapFn(common, 'return mul(v, sfK);'));
        setBlock(tr(L).property('ADBE Opacity'), id, pri, wrapFn(common, 'return v * clamp(sfO, 0, 1);'));
        setBlock(tr(L).property('ADBE Rotate Z'), id, pri, wrapFn(common, 'return v + sfRz;'));
        if (L.threeDLayer) {
            setBlock(tr(L).property('ADBE Rotate X'), id, pri, wrapFn(common, 'return v + sfRx;'));
            setBlock(tr(L).property('ADBE Rotate Y'), id, pri, wrapFn(common, 'return v + sfRy;'));
        }
        if (blurName) {
            removeFx(L, blurName);
            var b = null;
            try { b = addFx(L, 'ADBE Gaussian Blur 2', blurName); } catch (eB) { b = null; }
            if (b) {
                setExpr(fxParam(b, ['ADBE Gaussian Blur 2-0001', 1]), 'var sf = 0;\nsf = (function (v) {\n' + common + '\nreturn Math.max(sfBl, 0);\n})(0);\nsf;');
                try { fxParam(b, ['ADBE Gaussian Blur 2-0003', 3]).setValue(1); } catch (eR) {}
            }
        }
    }

    // ---------------- Grid Builder ----------------
    // Cells in rows, columns or a snake; a virtual camera that zooms in on a Focus Cell (keyframe it, or let
    // the grid step through its cells); focus scale, dim and blur; 3D tilt, curve and depth; staggered builds.
    var GRID_FLOW = dd('Rows|Rows Right to Left|Columns|Snake', 'rows|rtl|cols|snake');
    var GRID_BUILD = dd('None|Fade|Scale|Rise|Flip|Fly In', 'none|fade|scale|rise|flip|fly');
    var GRID_ORDER = dd('Forward|Backward|From Center|Diagonal|Random', 'forward|backward|center|diagonal|random');
    function gridCommon(idx, n, is3D) {
        var K = function (nm) { return cfx('Grid - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Grid - ' + nm) + ')'; };
        return [X_EASE, X_HASH, groupHead('Grid Builder', idx, n),
            'var sf3 = ' + (is3D ? 'true' : 'false') + ';',
            'var sfCo = clamp(Math.round(' + K('Columns') + '), 1, sfN), sfRo = Math.ceil(sfN / sfCo), sfFl = ' + R('Flow') + ';',
            'var sfCu = (sfFl == 3) ? Math.ceil(sfN / sfRo) : sfCo;',
            'var sfCw = Math.max(' + K('Cell Width') + ', 1), sfCh = Math.max(' + K('Cell Height') + ', 1);',
            'var sfGx = ' + K('Gap X') + ', sfGy = ' + K('Gap Y') + ', sfPx = sfCw + sfGx, sfPy = sfCh + sfGy, sfOf = ' + K('Brick Offset') + ' / 100;',
            'function sfCell(i) {',
            '  i = clamp(Math.round(i), 0, sfN - 1);',
            '  var r = 0, c = 0;',
            '  if (sfFl == 3) { r = i % sfRo; c = Math.floor(i / sfRo); }',
            '  else { r = Math.floor(i / sfCo); c = i % sfCo; if (sfFl == 2 || (sfFl == 4 && r % 2 == 1)) { c = sfCo - 1 - c; } }',
            '  var x = (c - (sfCu - 1) / 2) * sfPx, y = (r - (sfRo - 1) / 2) * sfPy;',
            '  if (sfRo > 1) { x += ((r % 2 == 1) ? 0.5 : -0.5) * sfOf * sfPx; }',
            '  return [x, y, r, c];',
            '}',
            // focus: Focus Cell (keyframe it), plus whole steps when the grid steps or loops through its cells
            'var sfMo = ' + R('Motion') + ', sfLp = (sfMo == 3), sfF = ' + K('Focus Cell') + ' - 1;',
            'var sfEl = time - (sfC.inPoint + ' + K('Start') + ');',
            'if (sfMo > 1 && sfEl > 0) {',
            '  var sfHo = Math.max(' + K('Hold') + ', 0), sfMv = Math.max(' + K('Move') + ', 0.01), sfSeg = sfHo + sfMv;',
            '  var sfKk = Math.floor(sfEl / sfSeg), sfFr = clamp((sfEl - sfKk * sfSeg - sfHo) / sfMv, 0, 1);',
            '  sfF += sfKk + sfE(sfFr, ' + R('Easing') + ');',
            '}',
            'if (sfLp) { sfF = sfF - sfN * Math.floor(sfF / sfN); } else { sfF = clamp(sfF, 0, sfN - 1); }',
            'var sfF0 = Math.floor(sfF), sfFt = sfF - sfF0, sfF1 = sfLp ? (sfF0 + 1) % sfN : Math.min(sfF0 + 1, sfN - 1);',
            'var sfQa = sfCell(sfF0), sfQb = sfCell(sfF1), sfQ = [0, 0, 0, 0];',
            'for (var sfJ = 0; sfJ < 4; sfJ++) { sfQ[sfJ] = sfQa[sfJ] + (sfQb[sfJ] - sfQa[sfJ]) * sfFt; }',
            // zoom: 0 = the grid as it is (or fitted to the frame), 100 = the focus cell fills the frame
            'var sfGw = sfCu * sfPx - sfGx + ((sfRo > 1) ? Math.abs(sfOf) * sfPx : 0), sfGh = sfRo * sfPy - sfGy;',
            'var sfB = (' + K('Fit To Frame') + ' != 0) ? Math.min(thisComp.width * 0.9 / Math.max(sfGw, 1), thisComp.height * 0.9 / Math.max(sfGh, 1)) : 1;',
            'var sfCl = Math.min(thisComp.width / sfCw, thisComp.height / sfCh);',
            'var sfZm = clamp(' + K('Zoom') + ', 0, 100) / 100;',
            'var sfZe = sfZm * (1 - clamp(' + K('Travel Zoom') + ', 0, 100) / 100 * Math.sin(Math.PI * sfFt));',
            'var sfZs = sfB * Math.pow(sfCl / sfB, sfZe);',
            // this cell, and how much it is in focus
            'var sfMe = sfCell(sfI), sfDr = sfMe[2] - sfQ[2], sfDc = sfMe[3] - sfQ[3];',
            'var sfW = clamp(1 - Math.sqrt(sfDr * sfDr + sfDc * sfDc), 0, 1);',
            // build in / out: staggered by the build order
            'var sfBs = ' + R('Build') + ', sfBo = ' + R('Build Order') + ', sfBa = 1;',
            // build order rank of this cell and the last rank, worked out in a function only when the grid
            // builds, and guarded: a failure here leaves the cell fully built rather than stopping the expression
            'function sfRank() {',
            '  var rk = sfI, mr = sfN - 1, hc = (sfCu - 1) / 2, hr = (sfRo - 1) / 2, gu = sfMe[3] - hc, gv = sfMe[2] - hr;',
            '  switch (sfBo) {',
            '    case 2: rk = sfN - 1 - sfI; break;',
            '    case 3: rk = Math.sqrt(gu * gu + gv * gv); mr = Math.sqrt(hc * hc + hr * hr); break;',
            '    case 4: rk = Number(sfMe[2]) + Number(sfMe[3]); mr = sfRo + sfCu - 2; break;',
            '    case 5: rk = sfHash(sfI + 7.31) * (sfN - 1); break;',
            '    default: break;',
            '  }',
            '  return [rk, mr];',
            '}',
            'if (sfBs > 1) {',
            '  try {',
            '    var sfRm = sfRank(), sfRk = sfRm[0], sfMr = sfRm[1];',
            '    var sfBd = Math.max(' + K('Build Duration') + ', 0.01), sfSg = Math.max(' + K('Stagger') + ', 0), sfBe = ' + R('Build Easing') + ';',
            '    sfBa = sfE(clamp((time - (sfC.inPoint + ' + K('Start') + ' + sfRk * sfSg)) / sfBd, 0, 1), sfBe);',
            '    if (' + K('Build Out') + ' != 0) {',
            '      var sfT1 = sfC.outPoint - sfBd - sfMr * sfSg + sfRk * sfSg;',
            '      sfBa = Math.min(sfBa, 1 - sfE(clamp((time - sfT1) / sfBd, 0, 1), sfBe));',
            '    }',
            '  } catch (sfErrB) { sfBa = 1; }',
            '}',
            'var sfBd2 = ' + K('Build Distance') + ', sfBc = clamp(sfBa, 0, 1);',
            // scale, opacity, rotation and blur of this member
            'var sfRcM = { left: 0, top: 0, width: 100, height: 100 };',
            'try { sfRcM = sourceRectAtTime(time, false); } catch (sfErrR) {}',
            'var sfMw = Math.max(sfRcM.width, 1), sfMh = Math.max(sfRcM.height, 1);',
            'var sfK = clamp(' + K('Cell Scale') + ', 0, 1000) / 100 * sfZs * Math.abs(sfC.transform.scale.value[0]) / 100;',
            'sfK *= 1 + (' + K('Focus Scale') + ' / 100 - 1) * sfW;',
            'if (sfBs == 3) { sfK *= Math.max(sfBa, 0); }',
            'if (sfBs == 6 && !sf3) { sfK *= 1 + 2 * (1 - sfBc); }',
            'var sfFit = (' + R('Fit') + ' == 2), sfFk = Math.min(sfCw / sfMw, sfCh / sfMh);',
            'var sfDm = clamp(' + K('Others Opacity') + ', 0, 100) / 100;',
            'var sfO = (sfDm + (1 - sfDm) * sfW) * ((sfBs == 1 || sfBs == 3) ? 1 : sfBc);',
            'var sfBl = ' + K('Others Blur') + ' * (1 - sfW);',
            'var sfRx = sfC.transform.xRotation.value + ' + K('Tilt X') + ', sfRy = sfC.transform.yRotation.value + ' + K('Tilt Y') + ', sfRz = sfC.transform.zRotation.value;',
            'if (sfBs == 5 && sf3) { sfRx += -90 * (1 - sfBc); }',
            // position in the controller null space, relative to its anchor (the view center). The view moves onto
            // the focus cell faster than it zooms (sfPa): moved in step with Zoom, at 80% the cell sat a fifth of its
            // way out, times the zoom (Grid Focus Keys, self check 10: the focus well off the middle)
            'var sfPa = 1 - Math.pow(1 - sfZm, 3);',
            'var sfX = (sfMe[0] - sfPa * sfQ[0]) * sfZs, sfY = (sfMe[1] - sfPa * sfQ[1]) * sfZs, sfZ = 0;',
            'var sfCv = ' + K('Curve') + ' * Math.PI / 180;',
            'if (Math.abs(sfCv) > 0.001) {',
            '  var sfRc = Math.max(sfGw * sfZs, 1) / Math.abs(sfCv), sfPh = sfX / sfRc, sfSn = (sfCv > 0) ? 1 : -1;',
            '  sfX = sfRc * Math.sin(sfPh); sfZ = -sfSn * sfRc * (1 - Math.cos(sfPh)); sfRy += sfSn * sfPh * 180 / Math.PI;',
            '}',
            'sfZ -= ' + K('Focus Depth') + ' * sfW;',
            'if (sfBs == 4) { sfY += (1 - sfBc) * sfBd2; }',
            'if (sfBs == 6 && sf3) { sfZ -= (1 - sfBc) * sfBd2 * 6; }',
            'var sfTy = ' + K('Tilt Y') + ' * Math.PI / 180, sfTx = ' + K('Tilt X') + ' * Math.PI / 180;',
            'var sfX1 = sfX * Math.cos(sfTy) + sfZ * Math.sin(sfTy), sfZ1 = -sfX * Math.sin(sfTy) + sfZ * Math.cos(sfTy);',
            'var sfY1 = sfY * Math.cos(sfTx) - sfZ1 * Math.sin(sfTx), sfZ2 = sfY * Math.sin(sfTx) + sfZ1 * Math.cos(sfTx);'].join('\n');
    }
    // position: through the controller null (move, rotate or scale it to move the whole grid); the content
    // center of the member sits on its cell
    var GRID_POS = [X_TO_PARENT,
        'var sfAn = sfC.transform.anchorPoint.value;',
        'var sfP = sfC.toWorld([sfAn[0] + sfX1, sfAn[1] + sfY1, ((sfAn.length > 2) ? sfAn[2] : 0) + sfZ2]);',
        'var sfAp = transform.anchorPoint.value, sfSs = transform.scale.value;',
        'var sfOx = (sfRcM.left + sfRcM.width / 2 - sfAp[0]) * sfSs[0] / 100, sfOy = (sfRcM.top + sfRcM.height / 2 - sfAp[1]) * sfSs[1] / 100;',
        'sfP = sfToPar(sf3 ? [sfP[0] - sfOx, sfP[1] - sfOy, sfP[2]] : [sfP[0] - sfOx, sfP[1] - sfOy]);',
        'sfX = sfP[0]; sfY = sfP[1]; sfZ = (sfP.length > 2) ? sfP[2] : 0;'].join('\n');
    function buildGridItem(L, idx, n) {
        var common = gridCommon(idx, n, L.threeDLayer);
        groupMember(L, 'gridBuilder', 30, common, GRID_POS, 'Grid - Blur FX');
        // a 2D flip folds the card on its vertical axis
        setBlock(tr(L).property('ADBE Scale'), 'gridBuilder', 30, wrapFn(common,
            'var sfBase = v;\nif (sfFit) { sfBase = (v.length > 2) ? [100 * sfFk, 100 * sfFk, 100 * sfFk] : [100 * sfFk, 100 * sfFk]; }\n' +
            'var sfOut = mul(sfBase, sfK);\nif (sfBs == 5 && !sf3) { sfOut[1] = sfOut[1] * sfBc; }\nreturn sfOut;'));
    }
    groupTool({
        id: 'gridBuilder', title: 'Grid Builder', prefix: 'Grid - ', motion: true, hasStart: true, memberFx: ['Blur FX'],
        controls: [
            ['columns', 'sl', 'Columns', rg(1, 24, '', 1), 3],
            ['cellW', 'sl', 'Cell Width', rg(0, 4000, 'px', 1), 0],
            ['cellH', 'sl', 'Cell Height', rg(0, 4000, 'px', 1), 0],
            ['gapX', 'sl', 'Gap X', rg(0, 1000, 'px', 1), 40],
            ['gapY', 'sl', 'Gap Y', rg(0, 1000, 'px', 1), 40],
            ['flow', 'dd', 'Flow', GRID_FLOW, 'rows'],
            ['brick', 'sl', 'Brick Offset', rg(-100, 100, '%', 1), 0],
            ['fit', 'dd', 'Fit', dd('Keep Size|Fit Cell', 'keep|fit'), 'keep'],
            ['cellScale', 'sl', 'Cell Scale', rg(0, 300, '%', 1), 100],
            ['fitFrame', 'cb', 'Fit To Frame', null, false],
            ['motion', 'dd', 'Motion', dd('Manual|Step Through|Loop', 'manual|step|loop'), 'manual'],
            ['focus', 'sl', 'Focus Cell', rg(1, 100, '', 1), 1],
            ['zoom', 'sl', 'Zoom', rg(0, 100, '%', 1), 0],
            ['travel', 'sl', 'Travel Zoom', rg(0, 100, '%', 1), 30],
            ['hold', 'sl', 'Hold', rg(0, 10, 's'), 1.2],
            ['move', 'sl', 'Move', rg(0.05, 5, 's'), 0.8],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['focusScale', 'sl', 'Focus Scale', rg(50, 250, '%', 1), 100],
            ['dim', 'sl', 'Others Opacity', rg(0, 100, '%', 1), 100],
            ['blur', 'sl', 'Others Blur', rg(0, 60, 'px'), 0],
            ['threeD', 'cb', '3D Layers', null, false],
            ['tiltX', 'sl', 'Tilt X', rg(-85, 85, 'deg', 1), 0],
            ['tiltY', 'sl', 'Tilt Y', rg(-85, 85, 'deg', 1), 0],
            ['curve', 'sl', 'Curve', rg(-270, 270, 'deg', 1), 0],
            ['depth', 'sl', 'Focus Depth', rg(0, 1500, 'px', 1), 0],
            ['build', 'dd', 'Build', GRID_BUILD, 'scale'],
            ['buildOrder', 'dd', 'Build Order', GRID_ORDER, 'forward'],
            ['stagger', 'sl', 'Stagger', rg(0, 1, 's'), 0.06],
            ['buildDur', 'sl', 'Build Duration', rg(0.05, 5, 's'), 0.6],
            ['buildDist', 'sl', 'Build Distance', rg(0, 2000, 'px', 1), 120],
            ['buildEase', 'dd', 'Build Easing', EASE, 'back'],
            ['buildOut', 'cb', 'Build Out', null, false],
            ['start', 'sl', 'Start', null, 0]
        ],
        extra: function (N, p, Ls) {
            var x = {}, cs = maxLayerSize(Ls);
            if (!(num(p.cellW, 0) > 0)) { x.cellW = cs[0]; }
            if (!(num(p.cellH, 0) > 0)) { x.cellH = cs[1]; }
            if (!p.hasOwnProperty('threeD')) { x.threeD = anyIs3D(Ls); }
            return x;
        },
        // the controller is a 3D null; members follow the 3D Layers switch; an empty cell size measures again
        setup: function (N, vals, Ls, p) {
            try { if (!N.threeDLayer) { N.threeDLayer = true; } } catch (e0) {}
            var re = false, i;
            if (p && ((p.hasOwnProperty('cellW') && !(num(p.cellW, 0) > 0)) || (p.hasOwnProperty('cellH') && !(num(p.cellH, 0) > 0)))) {
                var cs = maxLayerSize(Ls), q2 = {};
                if (!(num(vals.cellW, 0) > 0)) { q2.cellW = cs[0]; }
                if (!(num(vals.cellH, 0) > 0)) { q2.cellH = cs[1]; }
                setControls(N, this, q2);
            }
            for (i = 0; i < Ls.length; i++) {
                if (vals.threeD) { if (make3D(Ls[i], 'sfGrid2D')) { re = true; } }
                else if (undo3D(Ls[i], 'sfGrid2D')) { re = true; }
            }
            return re;
        },
        cleanMember: function (L) { undo3D(L, 'sfGrid2D'); }
    }, function (L, k, n) { buildGridItem(L, k, n); });

    // ---------------- manual focus keys (grid cells, carousel items) ----------------
    // A keyframe on the controller's focus slider at the playhead: the cell of the selected member, a cell
    // number, or the next / previous one; with a move time it keys the start and the end of the move, and it
    // can move the playhead on to the end of the hold, ready for the next key.
    var FOCUS_OPS = dd('Go To Cell|Next|Previous|Clear Keys', 'go|next|prev|clear');
    var FOCUS_EASE = dd('Smooth|Strong|Linear|Hold', 'smooth|strong|linear|hold');
    function focusKeys(ctx, p, def, ctrl, manual, code) {
        var c = ctx.comp, N = null, M = null, i;
        for (i = 0; i < ctx.sel.length && !N; i++) {
            var S = ctx.sel[i];
            if (hasHeader(S, def)) { N = S; }
            else { var m = memberController(S, def); if (m) { N = m; M = S; } }
        }
        // nothing in the selection points to a rig: the comp's own one (the topmost when there are several)
        if (!N) {
            for (i = 1; i <= c.numLayers && !N; i++) { if (hasHeader(c.layer(i), def)) { N = c.layer(i); } }
        }
        if (!N) { return fail(code); }
        var e = findFx(N, ctrl);
        // the control by its last word, if it was renamed
        if (!e) {
            var g = fxGroup(N), tail = ctrl.substr(ctrl.lastIndexOf(' - ') + 3);
            for (i = 1; g && i <= g.numProperties && !e; i++) {
                var nm = String(g.property(i).name);
                if (nm.length >= tail.length && nm.substr(nm.length - tail.length) === tail) { e = g.property(i); }
            }
        }
        if (!e) { return fail(code); }
        var P = e.property(1), n = membersOf(c, def, N).length, op = p.op || 'go';
        if (op === 'clear') {
            var v0 = P.valueAtTime(c.time, false);
            while (P.numKeys > 0) { P.removeKey(P.numKeys); }
            try { P.setValue(v0); } catch (eC) {}
            return ok(1, { cleared: true });
        }
        var t = c.time, cur = Math.round(P.valueAtTime(t, false)), val;
        if (op === 'next') { val = (cur >= n) ? 1 : cur + 1; }
        else if (op === 'prev') { val = (cur <= 1) ? n : cur - 1; }
        else {
            val = Math.round(num(p.cell, 0));
            if (!(val >= 1)) { val = M ? groupSlot(M, def.id) + 1 : cur; }
        }
        val = clampN(val, 1, Math.max(n, 1));
        var mv = Math.max(num(p.move, 0.8), 0), keys = [];
        if (mv > 0) {
            if (P.numKeys === 0 || Math.abs(P.valueAtTime(t, false) - val) > 1e-6) { keys.push(P.addKey(t)); P.setValueAtKey(keys[0], P.valueAtTime(t, false)); }
            var k1 = P.addKey(t + mv);
            P.setValueAtKey(k1, val);
            keys = [];
            for (i = 1; i <= P.numKeys; i++) { var kt = P.keyTime(i); if (Math.abs(kt - t) < 1e-6 || Math.abs(kt - (t + mv)) < 1e-6) { keys.push(i); } }
        } else {
            var k = P.addKey(t);
            P.setValueAtKey(k, val);
            keys.push(k);
        }
        var ez = p.ease || 'smooth';
        for (i = 0; i < keys.length; i++) {
            try {
                if (ez === 'linear') { P.setInterpolationTypeAtKey(keys[i], KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR); }
                else if (ez === 'hold') { P.setInterpolationTypeAtKey(keys[i], KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
                else {
                    var inf = (ez === 'strong') ? 85 : 33.333;
                    P.setInterpolationTypeAtKey(keys[i], KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                    P.setTemporalEaseAtKey(keys[i], [new KeyframeEase(0, inf)], [new KeyframeEase(0, inf)]);
                }
            } catch (eE) {}
        }
        if (manual) {
            // a focus with nothing to show it (no zoom, focus scale, dim or blur) would move nothing: zoom in
            if (def.id === 'gridBuilder') {
                var gv = readControls(N, def);
                if (num(gv.zoom, 0) < 1 && Math.abs(num(gv.focusScale, 100) - 100) < 1 && num(gv.dim, 100) > 99 && num(gv.blur, 0) < 0.5) { manual.zoom = 80; }
            }
            setControls(N, def, manual);
        }
        if (p.advance !== false && p.advance !== 0) {
            try { c.time = Math.min(t + mv + Math.max(num(p.hold, 1), 0), c.duration - c.frameDuration); } catch (eT) {}
        }
        return ok(1, { value: val, keys: P.numKeys });
    }
    var FOCUS_CONTROLS = [
        ['op', 'dd', 'Action', FOCUS_OPS, 'go'],
        ['cell', 'sl', 'Cell', rg(0, 100, '', 1), 0],
        ['move', 'sl', 'Move Time', rg(0, 5, 's'), 0.8],
        ['hold', 'sl', 'Hold Time', rg(0, 10, 's'), 1],
        ['ease', 'dd', 'Ease', FOCUS_EASE, 'smooth'],
        ['advance', 'cb', 'Advance Playhead', null, true]
    ];
    T({
        id: 'gridKey', title: 'Grid Focus Keys', prefix: 'Grid Keys - ', action: true, controls: FOCUS_CONTROLS,
        apply: function (ctx, p) { return focusKeys(ctx, p, TOOLS.gridBuilder, 'Grid - Focus Cell', { motion: 'manual' }, 'needGrid'); },
        remove: function () {}
    });
    T({
        id: 'carouselKey', title: 'Carousel Keys', prefix: 'Carousel Keys - ', action: true, controls: FOCUS_CONTROLS,
        apply: function (ctx, p) { return focusKeys(ctx, p, TOOLS.carousel, 'Carousel - Active Item', { motion: 'static' }, 'needCarousel'); },
        remove: function () {}
    });

    // ---------------- Radial Layout ----------------
    // members on a circle, an arc, a spiral or a sunflower; turn, spin, tilt (3D), expand and reveal
    function radialCommon(idx, n, is3D) {
        var K = function (nm) { return cfx('Radial - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Radial - ' + nm) + ')'; };
        return [X_EASE, groupHead('Radial Layout', idx, n),
            'var sf3 = ' + (is3D ? 'true' : 'false') + ';',
            'var sfSh = ' + R('Shape') + ', sfRd = ' + K('Radius') + ', sfA0 = ' + K('Start Angle') + ', sfAr = ' + K('Arc') + ';',
            'var sfDir = (' + K('Counter-Clockwise') + ' != 0) ? -1 : 1, sfTh = 0, sfR = sfRd;',
            'if (sfSh == 1) { sfTh = sfA0 + sfDir * sfI * 360 / sfN; }',
            'else if (sfSh == 2) { var sfAc = Math.min(sfAr, 360); sfTh = sfA0 + sfDir * ((sfN > 1) ? (sfI / (sfN - 1) - 0.5) * sfAc : 0); }',
            'else if (sfSh == 3) { sfTh = sfA0 + sfDir * sfI * sfAr / Math.max(sfN, 1); sfR = sfRd + sfI * ' + K('Spiral Growth') + '; }',
            'else { sfTh = sfA0 + sfDir * sfI * 137.508; sfR = ' + K('Sunflower Spacing') + ' * Math.sqrt(sfI + 0.5); }',
            'var sfEl = time - (sfC.inPoint + ' + K('Start') + ');',
            'sfTh += ' + K('Turn') + ' + ' + K('Spin Speed') + ' * Math.max(sfEl, 0);',
            'var sfBu = ' + R('Build') + ', sfDu = Math.max(' + K('Build Duration') + ', 0.01), sfBz = ' + R('Easing') + ';',
            'var sfEx = clamp(' + K('Expand') + ', 0, 500) / 100, sfRv = clamp(' + K('Reveal') + ', 0, 100) / 100 * sfN - sfI;',
            'var sfPop = clamp(sfRv, 0, 1);',
            'if (sfBu == 2) { sfEx *= sfE(clamp(sfEl / sfDu, 0, 1), sfBz); sfPop = Math.min(sfPop, clamp(sfEl / sfDu * 3, 0, 1)); }',
            'else if (sfBu == 3) { var sfSt = sfDu / Math.max(sfN, 1); sfPop = Math.min(sfPop, sfE(clamp((sfEl - sfI * sfSt) / Math.max(sfSt * 2.5, 0.01), 0, 1), sfBz)); }',
            'var sfRa = sfTh * Math.PI / 180, sfLx = sfR * sfEx * Math.cos(sfRa), sfLy = sfR * sfEx * Math.sin(sfRa);',
            'var sfTl = ' + K('Tilt') + ' * Math.PI / 180, sfLz = sfLy * Math.sin(sfTl);',
            'sfLy = sfLy * Math.cos(sfTl);',
            'var sfD01 = (sfR * sfEx > 0.001) ? clamp((sfLz / (sfR * sfEx) + 1) / 2, 0, 1) : 0;',
            'var sfDs = clamp(' + K('Depth Scale') + ', 0, 100) / 100;',
            'var sfK = Math.max(sfPop, 0) * (1 - sfDs * sfD01), sfO = clamp(sfPop * 4, 0, 1) * (1 - sfDs * 0.6 * sfD01), sfBl = 0;',
            'var sfAl = ' + R('Rotation') + ', sfRz = (sfAl == 2) ? sfTh + 90 : ((sfAl == 3) ? sfTh - 90 : 0), sfRx = 0, sfRy = 0;'].join('\n');
    }
    var RADIAL_POS = [X_TO_PARENT,
        'var sfCc = sfC.toWorld(sfC.transform.anchorPoint.value);',
        'var sfP = sfToPar(sf3 ? [sfCc[0] + sfLx, sfCc[1] + sfLy, ((sfCc.length > 2) ? sfCc[2] : 0) + sfLz] : [sfCc[0] + sfLx, sfCc[1] + sfLy]);',
        'sfX = sfP[0]; sfY = sfP[1]; sfZ = (sfP.length > 2) ? sfP[2] : 0;'].join('\n');
    groupTool({
        id: 'radialLayout', title: 'Radial Layout', prefix: 'Radial - ', motion: true, hasStart: true,
        controls: [
            ['shape', 'dd', 'Shape', dd('Circle|Arc|Spiral|Sunflower', 'circle|arc|spiral|sunflower'), 'circle'],
            ['radius', 'sl', 'Radius', rg(0, 3000, 'px', 1), 360],
            ['arc', 'sl', 'Arc', rg(10, 1440, 'deg', 1), 180],
            ['startAngle', 'sl', 'Start Angle', rg(-360, 360, 'deg', 1), -90],
            ['growth', 'sl', 'Spiral Growth', rg(0, 600, 'px', 1), 40],
            ['spacing', 'sl', 'Sunflower Spacing', rg(5, 400, 'px', 1), 70],
            ['reverse', 'cb', 'Counter-Clockwise', null, false],
            ['align', 'dd', 'Rotation', dd('Upright|Face Out|Face In', 'upright|out|in'), 'upright'],
            ['turn', 'sl', 'Turn', rg(-720, 720, 'deg', 1), 0],
            ['spin', 'sl', 'Spin Speed', rg(-360, 360, 'deg/s', 1), 0],
            ['tilt', 'sl', 'Tilt', rg(-85, 85, 'deg', 1), 0],
            ['depthScale', 'sl', 'Depth Scale', rg(0, 100, '%', 1), 0],
            ['expand', 'sl', 'Expand', rg(0, 200, '%', 1), 100],
            ['reveal', 'sl', 'Reveal', rg(0, 100, '%', 1), 100],
            ['build', 'dd', 'Build', dd('None|Burst Out|One By One', 'none|burst|reveal'), 'burst'],
            ['buildDur', 'sl', 'Build Duration', rg(0.05, 5, 's'), 1],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['start', 'sl', 'Start', null, 0]
        ],
        setup: function (N) { try { if (!N.threeDLayer) { N.threeDLayer = true; } } catch (e0) {} return false; }
    }, function (L, k, n) { groupMember(L, 'radialLayout', 30, radialCommon(k, n, L.threeDLayer), RADIAL_POS, null); });

    // ---------------- Scatter ----------------
    // members thrown around an area and gathered back into place (or the other way round): random position,
    // depth, rotation, scale, opacity and blur, with a drift while they are out
    function scatterCommon(idx, n, is3D) {
        var K = function (nm) { return cfx('Scatter - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Scatter - ' + nm) + ')'; };
        return [X_EASE, X_HASH, groupHead('Scatter', idx, n),
            'var sf3 = ' + (is3D ? 'true' : 'false') + ';',
            'var sfSd = Math.round(' + K('Seed') + ') * 17.17 + sfI * 3.731;',
            'var sfMo = ' + R('Motion') + ', sfA = clamp(' + K('Scatter') + ', 0, 100) / 100;',
            'var sfEl = time - (sfC.inPoint + ' + K('Start') + ');',
            'if (sfMo > 1) {',
            '  var sfOr = ' + R('Order') + ', sfRk = (sfOr == 2) ? sfN - 1 - sfI : ((sfOr == 3) ? sfHash(sfSd + 9.1) * (sfN - 1) : sfI);',
            '  var sfP2 = sfE(clamp((sfEl - sfRk * Math.max(' + K('Stagger') + ', 0)) / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + ');',
            '  sfA = (sfMo == 2) ? 1 - sfP2 : sfP2;',
            '}',
            'var sfH1 = sfHash(sfSd + 1.1) - 0.5, sfH2 = sfHash(sfSd + 2.2) - 0.5, sfH3 = sfHash(sfSd + 3.3) - 0.5, sfH4 = sfHash(sfSd + 4.4) - 0.5, sfH5 = sfHash(sfSd + 5.5);',
            'var sfDr = ' + K('Drift') + ' * Math.min(Math.abs(sfA), 1);',
            'var sfTd = time - sfC.inPoint;',
            'var sfDx = sfDr * (Math.sin(sfTd * 0.9 + sfH1 * 40) + 0.5 * Math.sin(sfTd * 1.7 + sfH2 * 40)) / 1.5;',
            'var sfDy = sfDr * (Math.sin(sfTd * 0.8 + sfH3 * 40) + 0.5 * Math.sin(sfTd * 1.5 + sfH4 * 40)) / 1.5;',
            'var sfSx = sfH1 * ' + K('Area Width') + ' + sfDx, sfSy = sfH2 * ' + K('Area Height') + ' + sfDy, sfSz = sfH3 * ' + K('Area Depth') + ';',
            'var sfSc = 1 + (sfH4 * 2) * clamp(' + K('Scale Range') + ', 0, 100) / 100;',
            'var sfK = 1 + sfA * (sfSc - 1);',
            'var sfO = 1 - clamp(sfA, 0, 1) * (1 - clamp(' + K('Scattered Opacity') + ', 0, 100) / 100);',
            'var sfBl = clamp(sfA, 0, 1) * ' + K('Scattered Blur') + ';',
            'var sfRz = sfA * sfH3 * 2 * ' + K('Rotation') + ', sfRx = sf3 ? sfA * sfH4 * ' + K('Rotation') + ' : 0, sfRy = sf3 ? sfA * (sfH5 - 0.5) * ' + K('Rotation') + ' : 0;'].join('\n');
    }
    var SCATTER_POS = [X_TO_PARENT,
        'var sfCc = sfC.toWorld(sfC.transform.anchorPoint.value);',
        'var sfQ = sfToPar(sf3 ? [sfCc[0] + sfSx, sfCc[1] + sfSy, ((sfCc.length > 2) ? sfCc[2] : 0) + sfSz] : [sfCc[0] + sfSx, sfCc[1] + sfSy]);',
        // separated dimensions: v is the one value of this dimension
        'var sfIsN = (typeof v == "number"), sfX = 0, sfY = 0, sfZ = 0;',
        'if (sfIsN) { sfX = v + (sfQ[0] - v) * sfA; sfY = v + (sfQ[1] - v) * sfA; sfZ = v + (((sfQ.length > 2) ? sfQ[2] : v) - v) * sfA; }',
        'else { sfX = v[0] + (sfQ[0] - v[0]) * sfA; sfY = v[1] + (sfQ[1] - v[1]) * sfA; sfZ = (v.length > 2) ? v[2] + (((sfQ.length > 2) ? sfQ[2] : v[2]) - v[2]) * sfA : 0; }'].join('\n');
    groupTool({
        id: 'scatterLayout', title: 'Scatter', prefix: 'Scatter - ', motion: true, hasStart: true, memberFx: ['Blur FX'], ownOrder: true,
        controls: [
            ['motion', 'dd', 'Motion', dd('Manual|Assemble|Disperse', 'manual|assemble|disperse'), 'assemble'],
            ['amount', 'sl', 'Scatter', rg(0, 100, '%', 1), 100],
            ['width', 'sl', 'Area Width', rg(0, 6000, 'px', 1), 1600],
            ['height', 'sl', 'Area Height', rg(0, 6000, 'px', 1), 900],
            ['depth', 'sl', 'Area Depth', rg(0, 6000, 'px', 1), 0],
            ['rotate', 'sl', 'Rotation', rg(0, 720, 'deg', 1), 90],
            ['scaleRange', 'sl', 'Scale Range', rg(0, 100, '%', 1), 40],
            ['fade', 'sl', 'Scattered Opacity', rg(0, 100, '%', 1), 0],
            ['blur', 'sl', 'Scattered Blur', rg(0, 60, 'px'), 8],
            ['drift', 'sl', 'Drift', rg(0, 300, 'px', 1), 0],
            ['seed', 'sl', 'Seed', rg(1, 999, '', 1), 1],
            ['duration', 'sl', 'Duration', rg(0.05, 6, 's'), 1.2],
            ['stagger', 'sl', 'Stagger', rg(0, 1, 's'), 0.05],
            ['order', 'dd', 'Order', dd('Forward|Backward|Random', 'forward|backward|random'), 'random'],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            ['start', 'sl', 'Start', null, 0]
        ],
        setup: function (N) { try { if (!N.threeDLayer) { N.threeDLayer = true; } } catch (e0) {} return false; }
    }, function (L, k, n) {
        var common = scatterCommon(k, n, L.threeDLayer);
        groupMember(L, 'scatterLayout', 30, common, SCATTER_POS, 'Scatter - Blur FX');
    });

    // ---------------- Deck ----------------
    // cards from one neat stack into a fan, a cascade, a messy pile or a row, and back; lift one card out
    function deckCommon(idx, n, is3D) {
        var K = function (nm) { return cfx('Deck - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Deck - ' + nm) + ')'; };
        return [X_EASE, X_HASH, groupHead('Deck', idx, n),
            'var sf3 = ' + (is3D ? 'true' : 'false') + ';',
            'var sfSt = ' + R('Style') + ', sfU = sfI - (sfN - 1) / 2, sfSd = Math.round(' + K('Seed') + ') * 11.3 + sfI * 2.917;',
            'var sfMo = ' + R('Motion') + ', sfA = clamp(' + K('Spread') + ', 0, 100) / 100;',
            'var sfEl = time - (sfC.inPoint + ' + K('Start') + ');',
            'if (sfMo > 1) {',
            '  var sfP2 = sfE(clamp((sfEl - sfI * Math.max(' + K('Stagger') + ', 0)) / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + ');',
            '  sfA = (sfMo == 2) ? sfP2 : 1 - sfP2;',
            '}',
            'var sfFx = 0, sfFy = 0, sfFr = 0;',
            'if (sfSt == 1) {',
            '  var sfPh = sfU * ' + K('Fan Angle') + ' * Math.PI / 180, sfFR = ' + K('Fan Radius') + ';',
            '  sfFx = sfFR * Math.sin(sfPh); sfFy = sfFR * (1 - Math.cos(sfPh)); sfFr = sfPh * 180 / Math.PI;',
            '} else if (sfSt == 2) { sfFx = sfU * ' + K('Offset X') + '; sfFy = sfU * ' + K('Offset Y') + '; }',
            'else if (sfSt == 3) {',
            '  sfFx = (sfHash(sfSd + 1.7) - 0.5) * 2 * ' + K('Offset X') + '; sfFy = (sfHash(sfSd + 2.9) - 0.5) * 2 * ' + K('Offset Y') + ';',
            '  sfFr = (sfHash(sfSd + 4.1) - 0.5) * 2 * ' + K('Messiness') + ';',
            '} else { sfFx = sfU * ' + K('Spacing') + '; }',
            'if (sfSt != 3) { sfFr += (sfHash(sfSd + 4.1) - 0.5) * 2 * ' + K('Messiness') + ' * 0.25; }',
            // stacked: a hair of offset per card so the stack reads as a deck
            'var sfLx = sfFx * sfA, sfLy = sfFy * sfA - (1 - sfA) * sfI * 1.5, sfLz = sfI * ' + K('Depth Step') + ';',
            'var sfRz = sfFr * sfA, sfRx = 0, sfRy = 0, sfK = 1, sfO = 1, sfBl = 0;',
            'var sfLf = Math.round(' + K('Lift Card') + ');',
            'if (sfLf == sfI + 1) {',
            '  var sfLa = ' + K('Lift Amount') + ', sfRr = sfRz * Math.PI / 180;',
            '  sfLx += sfLa * Math.sin(sfRr); sfLy -= sfLa * Math.cos(sfRr); sfLz -= sfLa * 0.5; sfK = 1.06;',
            '}'].join('\n');
    }
    var DECK_POS = [X_TO_PARENT,
        'var sfCc = sfC.toWorld(sfC.transform.anchorPoint.value);',
        'var sfP = sfToPar(sf3 ? [sfCc[0] + sfLx, sfCc[1] + sfLy, ((sfCc.length > 2) ? sfCc[2] : 0) + sfLz] : [sfCc[0] + sfLx, sfCc[1] + sfLy]);',
        'sfX = sfP[0]; sfY = sfP[1]; sfZ = (sfP.length > 2) ? sfP[2] : 0;'].join('\n');
    groupTool({
        id: 'deckLayout', title: 'Deck', prefix: 'Deck - ', motion: true, hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Fan|Cascade|Pile|Row', 'fan|cascade|pile|row'), 'fan'],
            ['motion', 'dd', 'Motion', dd('Manual|Spread Out|Gather In', 'manual|out|in'), 'out'],
            ['spread', 'sl', 'Spread', rg(0, 100, '%', 1), 100],
            ['angle', 'sl', 'Fan Angle', rg(0, 60, 'deg', 0.5), 10],
            ['radius', 'sl', 'Fan Radius', rg(0, 5000, 'px', 1), 900],
            ['offsetX', 'sl', 'Offset X', rg(-600, 600, 'px', 1), 60],
            ['offsetY', 'sl', 'Offset Y', rg(-600, 600, 'px', 1), 40],
            ['spacing', 'sl', 'Spacing', rg(0, 3000, 'px', 1), 0],
            ['messy', 'sl', 'Messiness', rg(0, 45, 'deg', 0.5), 6],
            ['seed', 'sl', 'Seed', rg(1, 999, '', 1), 1],
            ['depthStep', 'sl', 'Depth Step', rg(0, 200, 'px', 1), 2],
            ['lift', 'sl', 'Lift Card', rg(0, 100, '', 1), 0],
            ['liftAmount', 'sl', 'Lift Amount', rg(0, 1000, 'px', 1), 120],
            ['duration', 'sl', 'Duration', rg(0.05, 6, 's'), 0.9],
            ['stagger', 'sl', 'Stagger', rg(0, 1, 's'), 0.06],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['start', 'sl', 'Start', null, 0]
        ],
        extra: function (N, p, Ls) { return (num(p.spacing, 0) > 0) ? {} : { spacing: maxLayerSize(Ls)[0] + 40 }; },
        setup: function (N) { try { if (!N.threeDLayer) { N.threeDLayer = true; } } catch (e0) {} return false; }
    }, function (L, k, n) { groupMember(L, 'deckLayout', 30, deckCommon(k, n, L.threeDLayer), DECK_POS, null); });
