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
            lines.push('SaaSFlow ' + VERSION + ' self check 2 | After Effects ' + app.version + ' | ' + ($.os || '') + ' | comp ' + W + 'x' + H + ' @' + chkR(fps));
            lines.push('ink = alpha%/brightness% of the rendered case; box = the text, below = under it, ring = just outside it, far = top of the frame');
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
                exprLog = [];
                if (def) {
                    try { res = def.apply({ comp: c, sel: sel }, {}); } catch (eA) { res = { ok: false, code: 'error', msg: String(eA) + (eA && eA.line ? ' (line ' + eA.line + ')' : '') }; }
                }
                exprLog = [];
                errs = checkExprs(c, CHECK_TIMES);
                lines.push('[' + id + '] ' + (res && res.ok ? 'applied' : 'FAILED ' + (res ? (res.code + ' ' + (res.msg || '')) : '')) + ' | layers ' + c.numLayers +
                    (errs.length ? ' | EXPRESSION ERRORS:\n    ' + errs.join('\n    ') : ''));
                if (!res || !res.ok || errs.length) { bad++; }
                // where the layers sit (in the case comp)
                var P0 = checkProbe(c), L0 = sel[0], c0 = probeCentre(P0, L0, 1), pos = [];
                for (k = 1; k <= c.numLayers; k++) {
                    var D = c.layer(k);
                    if (D === L0 || D.name === 'Check Probe' || D.nullLayer && id !== 'gridBuilder') { continue; }
                    var cd = probeCentre(P0, D, 1);
                    if (cd.v && c0.v && !cd.err && !c0.err) { pos.push('"' + D.name + '" ' + chkR(cd.v[0] - c0.v[0]) + ',' + chkR(cd.v[1] - c0.v[1])); }
                    else if (cd.err) { pos.push('"' + D.name + '" ERR ' + cd.err); }
                }
                lines.push('  text centre ' + vtxt(c0).replace('/', ',') + (pos.length ? ' | offsets: ' + pos.join('; ') : ''));
                // rendered pixels, through a view comp
                var V = app.project.items.addComp('Check ' + id + ' view', W, H, 1, 6, fps);
                made.push(V);
                try { V.comment = 'saasflow:check'; V.time = 1; if (bin) { V.parentFolder = bin; } } catch (e1) {}
                V.layers.addSolid([0.07, 0.05, 0.12], 'Check BG', W, H, 1);
                var CL = V.layers.add(c);
                try { CL.name = 'Case'; } catch (e2) {}
                var PV = checkProbe(V), r = null;
                try { r = L0.sourceRectAtTime(1, false); } catch (eR) { r = null; }
                if (r && id !== 'gridBuilder') {
                    var cx = at[0] + r.left + r.width / 2, cy = at[1] + r.top + r.height / 2, hw = r.width / 2, hh = r.height / 2, m = Math.max(fs * 0.12, 6);
                    var box = probeInk(PV, 'Case', [cx, cy], [hw, hh], 1);
                    var below = probeInk(PV, 'Case', [cx, cy + r.height * 1.05], [hw, hh], 1);
                    var ringL = probeInk(PV, 'Case', [cx - hw - m, cy], [m / 2, hh], 1), ringR = probeInk(PV, 'Case', [cx + hw + m, cy], [m / 2, hh], 1);
                    var ringT = probeInk(PV, 'Case', [cx, cy - hh - m], [hw, m / 2], 1);
                    var far = probeInk(PV, 'Case', [W / 2, H * 0.12], [W * 0.4, H * 0.08], 1);
                    lines.push('  ink box ' + vtxt(box) + ' | below ' + vtxt(below) + ' | ring L ' + vtxt(ringL) + ' R ' + vtxt(ringR) + ' T ' + vtxt(ringT) + ' | far ' + vtxt(far));
                } else {
                    lines.push('  ink whole ' + vtxt(probeInk(PV, 'Case', [W / 2, H / 2], [W / 2, H / 2], 1)) + ' | grid row ' + vtxt(probeInk(PV, 'Case', [W / 2, H * 0.4], [W * 0.45, fs], 1)));
                }
                if (dir && V.saveFrameToPng) {
                    try { V.saveFrameToPng(1, new File(dir.fsName + '/' + (i < 10 ? '0' : '') + i + ' ' + id + '.png')); frames++; } catch (eS) {}
                }
            }
            lines.push('SUMMARY: ' + (n - bad) + '/' + n + ' cases without errors' + (frames ? ' | frames: ' + dir.fsName : ''));
            if (!keep) { for (k = made.length - 1; k >= 0; k--) { try { made[k].remove(); } catch (eX) {} } }
            return ok(n, { report: lines.join('\n'), msgKey: 'check.done', folder: frames ? dir.fsName : '' });
        },
        remove: function () {}
    });
