    // ==================================================================
    // SELF CHECK: the tools on test comps the size of yours, measured by After Effects itself
    // ==================================================================
    // Each case is its own comp (your comp's size and frame rate, transparent) with text layers (Arabic and
    // English) and one tool on them. A view comp holds that comp over a dark background: a probe null there
    // asks After Effects (in expressions) for the rendered pixels of the case (sampleImage on a precomp
    // renders it, effects and helper layers included) in a few places: the text's box, below it (where
    // reflections and shadows go), a thin ring round it (outlines, glows) and far away (spill over the
    // frame). Every expression of the case is evaluated at several times; each view comp is saved as a PNG
    // in Documents/SaaSFlow/Check. The comps stay in a 'SaaSFlow Check' bin to look at (undo removes them).
    var CHECK_TOOLS = ['plain', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'outline', 'liquidGlass', 'lightRays', 'proGradient', 'glow', 'gridBuilder'];
    var CHECK_TIMES = [0.25, 1, 2.5, 4.5];
    // settings a case runs with besides the defaults (the outline's glow is off by default)
    var CHECK_PARAMS = { outline: { glow: 150 } };
    function chkR(v) { return Math.round(v * 10) / 10; }
    function checkText(c, name, str, pos) {
        var L = c.layers.addText(str);
        try { L.name = name; } catch (e0) {}
        try {
            var P = L.property('ADBE Text Properties').property('ADBE Text Document'), td = P.value;
            td.fontSize = Math.round(Math.min(c.width, c.height) * 0.09);
            try { td.applyFill = true; } catch (eF) {}
            td.fillColor = [1, 1, 1];
            td.justification = ParagraphJustification.CENTER_JUSTIFY;
            P.setValue(td);
        } catch (e1) {}
        try { L.property('ADBE Transform Group').property('ADBE Position').setValue(pos); } catch (e2) {}
        return L;
    }
    // the probe: a null with a Point Control whose expression After Effects evaluates for us
    function checkProbe(c) {
        var N = c.layers.addNull();
        try { N.name = 'Check Probe'; N.enabled = false; } catch (e0) {}
        var e = N.property('ADBE Effect Parade').addProperty('ADBE Point Control');
        try { e.name = 'Probe'; } catch (e1) {}
        return e.property(1);
    }
    function probeVal(P, code, t) {
        var out = { v: null, err: '' };
        try {
            P.expression = code;
            out.v = P.valueAtTime(t, false);
            out.err = String(P.expressionError || '');
        } catch (e) { out.err = String(e); }
        return out;
    }
    function lq(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
    // centre of a layer's content in its comp
    function probeCentre(P, L, t) {
        return probeVal(P, 'var L = thisComp.layer(' + lq(L.name) + '); var r = L.sourceRectAtTime(time, false);\nvar q = L.toComp([r.left + r.width / 2, r.top + r.height / 2]); [q[0], q[1]];', t);
    }
    // rendered pixels of the case layer around a point: [alpha %, brightness %] (the probe's Point Control
    // carries two numbers; the hue is a second call)
    function probeInk(P, caseName, ctr, rad, t) {
        return probeVal(P, 'var s = thisComp.layer(' + lq(caseName) + ').sampleImage([' + chkR(ctr[0]) + ', ' + chkR(ctr[1]) + '], [' + chkR(Math.max(rad[0], 1)) + ', ' + chkR(Math.max(rad[1], 1)) + '], true, time);\n' +
            '[s[3] * 100, (s[0] + s[1] + s[2]) / 3 * 100];', t);
    }
    function vtxt(r) {
        if (r.err) { return 'ERR ' + r.err; }
        if (!r.v || r.v.length < 2) { return '?'; }
        return chkR(r.v[0]) + '/' + chkR(r.v[1]);
    }
    // every expression of a comp's layers, at a few times: the first error of each property
    function checkExprs(c, times) {
        var out = [];
        function walk(L, G, path) {
            var n = 0;
            try { n = G.numProperties; } catch (e0) { n = 0; }
            for (var i = 1; i <= n && out.length < 6; i++) {
                var P = null;
                try { P = G.property(i); } catch (e1) { P = null; }
                if (!P) { continue; }
                var isProp = false;
                try { isProp = (P.propertyType === PropertyType.PROPERTY); } catch (e2) { isProp = false; }
                if (!isProp) { walk(L, P, path + P.name + ' > '); continue; }
                var ex = '';
                try { ex = P.canSetExpression ? String(P.expression) : ''; } catch (e3) { ex = ''; }
                if (!ex) { continue; }
                for (var k = 0; k < times.length; k++) {
                    var er = '';
                    try { P.valueAtTime(times[k], false); er = String(P.expressionError || ''); } catch (e4) { er = String(e4); }
                    if (er) { out.push(L.name + ' > ' + path + P.name + ' @' + times[k] + 's: ' + er.replace(/\s+/g, ' ').substr(0, 220)); break; }
                }
            }
        }
        for (var j = 1; j <= c.numLayers; j++) { walk(c.layer(j), c.layer(j), ''); }
        return out;
    }
    // a striped gradient behind the text, so glass has something to bend (in the case comp, under everything),
    // on an opaque base: glass lit in Screen mode shows its black body where nothing is under it
    function checkBackdrop(c) {
        var B = c.layers.addSolid([0.16, 0.12, 0.3], 'Check Backdrop Base', c.width, c.height, 1);
        var S = c.layers.addSolid([0.2, 0.15, 0.35], 'Check Backdrop', c.width, c.height, 1);
        try {
            var fx = S.property('ADBE Effect Parade');
            var r = fx.addProperty('ADBE Ramp');
            r.property(1).setValue([0, 0]); r.property(2).setValue([0.95, 0.35, 0.55, 1]);
            r.property(3).setValue([c.width, c.height]); r.property(4).setValue([0.15, 0.3, 0.9, 1]);
            var v = fx.addProperty('ADBE Venetian Blinds');
            v.property(1).setValue(50); v.property(2).setValue(45); v.property(3).setValue(Math.round(Math.min(c.width, c.height) / 24));
        } catch (e0) {}
        try { S.moveToEnd(); } catch (e1) {}
        try { B.moveToEnd(); } catch (e2) {}
        return S;
    }
    function isBackdrop(X) { return /^Check Backdrop/.test(X.name); }
    function shortFx(nm) { return String(nm).replace(/^.* - /, ''); }
    // the effects of a layer that draw (not its controls), enabled ones only unless all is set
    function drawingFx(X, all) {
        var g = null, out = [], i;
        try { g = X.property('ADBE Effect Parade'); } catch (e0) { return out; }
        for (i = 1; g && i <= g.numProperties; i++) { var e = g.property(i); if (e && !isCtrlMN(e.matchName) && (all || e.enabled)) { out.push(e); } }
        return out;
    }
    // ink with each effect of fx switched off in turn, then all of them
    function inkEachOff(fx, ink, allLabel) {
        var out = [], i;
        for (i = 0; i < fx.length; i++) {
            try { fx[i].enabled = false; } catch (e1) {}
            out.push(shortFx(fx[i].name) + ' off ' + ink());
            try { fx[i].enabled = true; } catch (e2) {}
        }
        if (fx.length > 1) {
            for (i = 0; i < fx.length; i++) { try { fx[i].enabled = false; } catch (e3) {} }
            out.push(allLabel + ' ' + ink());
            for (i = 0; i < fx.length; i++) { try { fx[i].enabled = true; } catch (e4) {} }
        }
        return out;
    }
    // a flipped copy (reflection, water, cast shadow) measured with one part of it switched off at a time, to
    // show which part hides it
    function checkFlipDiag(c, L0, PV, ctr, rad, t) {
        var D = null, k, out = [], i, m, ms = [];
        for (k = 1; k <= c.numLayers; k++) { try { if (c.layer(k).parent === L0) { D = c.layer(k); break; } } catch (e0) {} }
        if (!D) { return 'no copy found'; }
        var ink = function () { return vtxt(probeInk(PV, 'Case', ctr, rad, t)); };
        out.push('as built ' + ink());
        try { m = D.property('ADBE Mask Parade'); for (i = 1; i <= m.numProperties; i++) { ms.push([m.property(i), m.property(i).maskMode]); } } catch (e1) {}
        for (i = 0; i < ms.length; i++) { try { ms[i][0].maskMode = MaskMode.NONE; } catch (e2) {} }
        out.push('masks off ' + ink());
        for (i = 0; i < ms.length; i++) { try { ms[i][0].maskMode = ms[i][1]; } catch (e3) {} }
        // the copy's effects in their order, then each one but the flip switched off in turn, then all of them
        var all = drawingFx(D, true), names = [], fx = [];
        for (i = 0; i < all.length; i++) {
            names.push(shortFx(all[i].name) + (all[i].enabled ? '' : ' (off)'));
            if (all[i].enabled && !/Flip FX$/.test(all[i].name)) { fx.push(all[i]); }
        }
        out.push('effects ' + names.join(' > '));
        out = out.concat(inkEachOff(fx, ink, 'all but the flip off'));
        // the copy's opacity as After Effects computes it
        try { out.push('copy opacity ' + chkR(D.property('ADBE Transform Group').property('ADBE Opacity').valueAtTime(t, false))); } catch (e9) {}
        try { var ff = D.property('ADBE Effect Parade'), fe = null; for (i = 1; i <= ff.numProperties; i++) { if (/Flip FX$/.test(ff.property(i).name)) { fe = ff.property(i); } }
            if (fe) { out.push('flip effect scale ' + chkR(fe.property('ADBE Geometry2-0004').valueAtTime(t, false)) + ',' + chkR(fe.property('ADBE Geometry2-0003').valueAtTime(t, false)) +
                ' skew ' + chkR(fe.property('ADBE Geometry2-0005').valueAtTime(t, false)) + ' axis ' + chkR(fe.property('ADBE Geometry2-0006').valueAtTime(t, false))); } } catch (eF) { out.push('flip effect ERR ' + eF); }
        try { out.push('flip scale ' + D.property('ADBE Transform Group').property('ADBE Scale').valueAtTime(t, false).join(',')); } catch (eA) {}
        return out.join(' | ');
    }
    // a case measured again with some of its settings changed, then put back: set = { label: value }
    function checkWith(L, def, set, measure) {
        var g = fxGroup(L), old = [], s = [], k, pr;
        for (k in set) {
            if (!set.hasOwnProperty(k)) { continue; }
            pr = null;
            try { pr = g.property(def.prefix + k).property(1); } catch (e0) { pr = null; }
            if (!pr) { s.push(k + ' not found'); continue; }
            try { old.push([pr, pr.value]); pr.setValue(set[k]); s.push(k + ' ' + set[k]); } catch (e1) { s.push(k + ' ERR ' + e1); }
        }
        var out = 'with ' + s.join(', ') + ': ' + measure();
        for (k = old.length - 1; k >= 0; k--) { try { old[k][0].setValue(old[k][1]); } catch (e2) {} }
        return out;
    }
    // the effects on a layer, and the rendered pixels with each one switched off in turn
    function checkFxDiag(L, PV, ctr, rad, t) {
        var fx = drawingFx(L, false), i, out = [];
        if (!fx.length) { return 'no effects'; }
        for (i = 0; i < fx.length; i++) {
            try { fx[i].enabled = false; } catch (e1) {}
            out.push(shortFx(fx[i].name) + ' (' + fx[i].matchName + ') off ' + vtxt(probeInk(PV, 'Case', ctr, rad, t)));
            try { fx[i].enabled = true; } catch (e2) {}
        }
        return out.join(' | ');
    }
    // the glass: each of its layers hidden in turn (and its blending mode), then the body's effects switched
    // off one at a time and all together (the body is the adjustment layer)
    function checkGlassDiag(c, L0, PV, ctr, rad, t) {
        var out = [], k, X, A = null;
        var ink = function () { return vtxt(probeInk(PV, 'Case', ctr, rad, t)); };
        for (k = 1; k <= c.numLayers; k++) {
            X = c.layer(k);
            if (X.name === 'Check Probe' || isBackdrop(X) || !X.enabled) { continue; }
            try { if (X.adjustmentLayer) { A = X; } } catch (eA) {}
            var bm = '';
            try { bm = ' mode ' + X.blendingMode + (X.blendingMode === BlendingMode.SCREEN ? '=screen' : ''); } catch (e0) {}
            try { X.enabled = false; } catch (e1) {}
            out.push('"' + X.name + '"' + bm + ' hidden ' + ink());
            try { X.enabled = true; } catch (e2) {}
        }
        var s = 'glass layers: ' + out.join(' | ');
        if (A) {
            var mt = '';
            try { mt = 'matte "' + (A.trackMatteLayer ? A.trackMatteLayer.name : '') + '" type ' + A.trackMatteType + ' | '; } catch (eM) {}
            s += '\n  glass body: ' + mt + inkEachOff(drawingFx(A, false), ink, 'all its effects off').join(' | ');
        }
        return s;
    }
    // the units After Effects gives a few percentage parameters: the value and range a script reads, and what
    // an expression sees per script unit (see exprUnit; 2.0.6: Fill's Opacity read 0-1 here, 0-100 there)
    function checkUnits(fps) {
        var c = null, L = null, out = [], P = [['ADBE Fill', 'ADBE Fill-0005', 7, 'Fill Opacity'], ['ADBE Tint', 'ADBE Tint-0003', 3, 'Amount to Tint'],
            ['ADBE Drop Shadow', 'ADBE Drop Shadow-0002', 2, 'Shadow Opacity'], ['ADBE Glo2', 'ADBE Glo2-0002', 2, 'Glow Threshold'],
            ['ADBE Geometry2', 'ADBE Geometry2-0008', 8, 'Transform Opacity']];
        var f4 = function (v) { return Math.round(v * 10000) / 10000; };
        try { c = app.project.items.addComp('Check units', 100, 100, 1, 1, fps); L = c.layers.addSolid([0, 0, 0], 'Check Units', 100, 100, 1, 1); } catch (e) {
            try { if (c) { c.remove(); } } catch (e0) {}
            return 'units: ' + e;
        }
        for (var i = 0; i < P.length; i++) {
            var s = P[i][3] + ' ';
            try {
                var pr = fxParam(fxGroup(L).addProperty(P[i][0]), [P[i][1], P[i][2]], 'n');
                s += pr ? f4(pr.valueAtTime(0, true)) + '/' + (pr.hasMax ? f4(pr.maxValue) : '-') + '/x' + f4(exprRatio(pr)) : 'not found';
            } catch (e1) { s += 'error ' + e1; }
            out.push(s);
        }
        try { c.remove(); } catch (e2) {}
        return 'units (script value/max/expression per script unit): ' + out.join(' | ');
    }
    function checkDir() {
        try { return ensureDir(new Folder(Folder.myDocuments.fsName + '/SaaSFlow/Check')); } catch (e) { return null; }
    }
    T({
        id: 'selfCheck', title: 'Self Check', prefix: 'Check - ', action: true,
        controls: [
            ['keep', 'cb', 'Keep Test Comps', null, true]
        ],
        apply: function (ctx, p) {
            var src = activeComp(), W = 1080, H = 1920, fps = 30, keep = !(p && p.keep === false);
            if (src) { W = src.width; H = src.height; fps = src.frameRate; }
            var lines = [], i, k, n = 0, bad = 0, made = [], bin = keep ? projBin('SaaSFlow Check') : null, dir = keep ? checkDir() : null, frames = 0;
            lines.push('SaaSFlow ' + VERSION + ' self check 8 | After Effects ' + app.version + ' | ' + ($.os || '') + ' | comp ' + W + 'x' + H + ' @' + chkR(fps));
            lines.push('ink = alpha%/brightness% of the rendered case; box = the text, below = under it, ring = just outside it, far = top of the frame');
            lines.push(checkUnits(fps));
            var at = [W * 0.5, H * 0.58], fs = Math.round(Math.min(W, H) * 0.09);
            for (i = 0; i < CHECK_TOOLS.length; i++) {
                var id = CHECK_TOOLS[i], def = id === 'plain' ? null : TOOLS[id];
                if (id !== 'plain' && !def) { continue; }
                n++;
                var c = app.project.items.addComp('Check ' + id, W, H, 1, 6, fps);
                made.push(c);
                try { c.comment = 'saasflow:check'; c.time = 1; if (bin) { c.parentFolder = bin; } } catch (e0) {}
                var sel = [], res = { ok: true }, errs = [];
                if (id === 'gridBuilder') {
                    sel = [checkText(c, 'Grid A', '\u0623\u0648\u0644', [W * 0.3, H * 0.4]), checkText(c, 'Grid B', 'Two', [W * 0.5, H * 0.4]), checkText(c, 'Grid C', '\u062B\u0627\u0644\u062B', [W * 0.7, H * 0.4])];
                } else {
                    sel = [checkText(c, 'Check text', '\u0627\u0646\u0637\u0644\u0642 Go', at)];
                }
                if (id === 'liquidGlass') { checkBackdrop(c); }
                var ts = id === 'gridBuilder' ? 4.5 : 1;
                exprLog = [];
                if (def) {
                    var w0 = lastWarn.length;
                    try { res = def.apply({ comp: c, sel: sel }, CHECK_PARAMS[id] || {}); } catch (eA) { res = { ok: false, code: 'error', msg: String(eA) + (eA && eA.line ? ' (line ' + eA.line + ')' : '') }; }
                }
                if (def && res && lastWarn.length > w0) { res.warn = lastWarn.slice(w0).join(','); }
                exprLog = [];
                errs = checkExprs(c, CHECK_TIMES);
                lines.push('[' + id + '] ' + (res && res.ok ? 'applied' + (res.warn ? ' (warn ' + res.warn + ')' : '') : 'FAILED ' + (res ? (res.code + ' ' + (res.msg || '')) : '')) + ' | layers ' + c.numLayers +
                    (errs.length ? ' | EXPRESSION ERRORS:\n    ' + errs.join('\n    ') : ''));
                if (!res || !res.ok || errs.length) { bad++; }
                // where the layers sit (in the case comp)
                var P0 = checkProbe(c), L0 = sel[0], c0 = probeCentre(P0, L0, 1), pos = [];
                for (k = 1; k <= c.numLayers; k++) {
                    var D = c.layer(k);
                    if (D === L0 || D.name === 'Check Probe' || isBackdrop(D) || D.nullLayer && id !== 'gridBuilder') { continue; }
                    var cd = probeCentre(P0, D, 1);
                    if (cd.v && c0.v && !cd.err && !c0.err) { pos.push('"' + D.name + '" ' + chkR(cd.v[0] - c0.v[0]) + ',' + chkR(cd.v[1] - c0.v[1])); }
                    else if (cd.err) { pos.push('"' + D.name + '" ERR ' + cd.err); }
                }
                lines.push('  text centre ' + vtxt(c0).replace('/', ',') + (pos.length ? ' | offsets: ' + pos.join('; ') : ''));
                // rendered pixels, through a view comp
                var V = app.project.items.addComp('Check ' + id + ' view', W, H, 1, 6, fps);
                made.push(V);
                try { V.comment = 'saasflow:check'; V.time = ts; if (bin) { V.parentFolder = bin; } } catch (e1) {}
                V.layers.addSolid([0.07, 0.05, 0.12], 'Check BG', W, H, 1);
                var CL = V.layers.add(c);
                try { CL.name = 'Case'; } catch (e2) {}
                var PV = checkProbe(V), r = null;
                try { r = L0.sourceRectAtTime(1, false); } catch (eR) { r = null; }
                if (r && id !== 'gridBuilder') {
                    var cx = at[0] + r.left + r.width / 2, cy = at[1] + r.top + r.height / 2, hw = r.width / 2, hh = r.height / 2, m = Math.max(fs * 0.12, 6);
                    var box = probeInk(PV, 'Case', [cx, cy], [hw, hh], ts);
                    var below = probeInk(PV, 'Case', [cx, cy + r.height * 1.05], [hw, hh], ts);
                    var ringL = probeInk(PV, 'Case', [cx - hw - m, cy], [m / 2, hh], ts), ringR = probeInk(PV, 'Case', [cx + hw + m, cy], [m / 2, hh], ts);
                    var ringT = probeInk(PV, 'Case', [cx, cy - hh - m], [hw, m / 2], ts);
                    var far = probeInk(PV, 'Case', [W / 2, H * 0.12], [W * 0.4, H * 0.08], ts);
                    lines.push('  ink box ' + vtxt(box) + ' | below ' + vtxt(below) + ' | ring L ' + vtxt(ringL) + ' R ' + vtxt(ringR) + ' T ' + vtxt(ringT) + ' | far ' + vtxt(far));
                    if (id === 'liquidGlass') { lines.push('  ' + checkGlassDiag(c, L0, PV, [cx, cy], [hw, hh], ts)); }
                    if (id === 'proGradient') {
                        lines.push('  box with one effect off: ' + checkFxDiag(L0, PV, [cx, cy], [hw, hh], ts));
                        // the radiance (0 by default) turned up: light round the text, not a dark ring
                        lines.push('  ' + checkWith(L0, def, { 'Radiance': 60 }, function () {
                            return 'box ' + vtxt(probeInk(PV, 'Case', [cx, cy], [hw, hh], ts)) + ' | ring L ' + vtxt(probeInk(PV, 'Case', [cx - hw - m, cy], [m / 2, hh], ts)) +
                                ' R ' + vtxt(probeInk(PV, 'Case', [cx + hw + m, cy], [m / 2, hh], ts)) + ' T ' + vtxt(probeInk(PV, 'Case', [cx, cy - hh - m], [hw, m / 2], ts));
                        }));
                    }
                    if (id === 'lightRays') { lines.push('  above the text with one effect off: ' + checkFxDiag(L0, PV, [cx, cy - hh - fs], [hw, fs], ts)); }
                    if (id === 'reflection' || id === 'waterReflect' || id === 'castShadow') {
                        // just under the edge it is flipped about, where the copy is strongest
                        lines.push('  copy under the text: ' + checkFlipDiag(c, L0, PV, [cx, cy + hh + r.height * 0.3], [hw, r.height * 0.3], ts));
                    }
                    if (id === 'castShadow') {
                        // which way it leans: past the text's left and right ends, in the shadow's band
                        var bw = r.height * 0.25, by = cy + hh + r.height * 0.3, bh = r.height * 0.3;
                        lines.push('  shadow past the ends: L ' + vtxt(probeInk(PV, 'Case', [cx - hw - bw, by], [bw, bh], ts)) + ' R ' + vtxt(probeInk(PV, 'Case', [cx + hw + bw, by], [bw, bh], ts)));
                    }
                } else {
                    lines.push('  @' + ts + 's ink whole ' + vtxt(probeInk(PV, 'Case', [W / 2, H / 2], [W / 2, H / 2], ts)) + ' | grid row ' + vtxt(probeInk(PV, 'Case', [W / 2, (c0.v && !c0.err) ? c0.v[1] : H * 0.4], [W * 0.45, fs], ts)));
                }
                if (dir && V.saveFrameToPng) {
                    try { V.saveFrameToPng(ts, new File(dir.fsName + '/' + (i < 10 ? '0' : '') + i + ' ' + id + '.png')); frames++; } catch (eS) {}
                }
            }
            lines.push('SUMMARY: ' + (n - bad) + '/' + n + ' cases without errors' + (frames ? ' | frames: ' + dir.fsName : ''));
            if (!keep) { for (k = made.length - 1; k >= 0; k--) { try { made[k].remove(); } catch (eX) {} } }
            return ok(n, { report: lines.join('\n'), msgKey: 'check.done', folder: frames ? dir.fsName : '' });
        },
        remove: function () {}
    });
