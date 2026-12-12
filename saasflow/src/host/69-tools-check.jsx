    // ==================================================================
    // SELF CHECK: the tools on a test comp the size of yours, measured by After Effects itself
    // ==================================================================
    // A comp with your comp's size and frame rate gets text layers (Arabic and English); each tool on the
    // list goes on fresh layers, then a probe null asks After Effects (in expressions) where every layer the
    // tool made sits against its layer, how much of it is drawn (sampleImage, effects included) and whether
    // any expression fails. The report is plain text to copy and send.
    var CHECK_TOOLS = ['reflection', 'waterReflect', 'castShadow', 'longShadow', 'outline', 'liquidGlass', 'lightRays', 'proGradient', 'glow', 'gridBuilder'];
    var CHK_N = 0;
    // a layer's id (After Effects 2022 and later), else one given to it here
    function chkId(L) {
        try { if (L.id !== undefined && L.id !== null) { return 'i' + L.id; } } catch (e) {}
        try { if (!L.__sfChk) { L.__sfChk = 'k' + (++CHK_N); } return L.__sfChk; } catch (e2) { return 'x' + L.index; }
    }
    function chkR(v) { return Math.round(v * 10) / 10; }
    function checkComp(W, H, fps) {
        var c = app.project.items.addComp('SaaSFlow Check ' + W + 'x' + H, W, H, 1, 6, fps);
        try { c.comment = 'saasflow:check'; } catch (e0) {}
        c.layers.addSolid([0.07, 0.05, 0.12], 'Check BG', W, H, 1);
        try { c.time = 1; } catch (e1) {}
        return c;
    }
    function checkText(c, name, str, pos) {
        var L = c.layers.addText(str);
        try { L.name = name; } catch (e0) {}
        try {
            var P = L.property('ADBE Text Properties').property('ADBE Text Document'), td = P.value;
            td.fontSize = Math.round(Math.min(c.width, c.height) * 0.09);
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
    // centre of a layer's content in comp space
    function probeCentre(P, L, t) {
        return probeVal(P, 'var L = thisComp.layer(' + lq(L.name) + '); var r = L.sourceRectAtTime(time, false);\nvar q = L.toComp([r.left + r.width / 2, r.top + r.height / 2]); [q[0], q[1]];', t);
    }
    // how much of the layer is drawn over its own box: [alpha %, brightness %], with or without its effects
    function probeInk(P, L, t, post) {
        return probeVal(P, 'var L = thisComp.layer(' + lq(L.name) + '); var r = L.sourceRectAtTime(time, false);\n' +
            'var s = L.sampleImage([r.left + r.width / 2, r.top + r.height / 2], [Math.max(r.width / 2, 1), Math.max(r.height / 2, 1)], ' + (post ? 'true' : 'false') + ', time);\n' +
            '[s[3] * 100, (s[0] + s[1] + s[2]) / 3 * 100];', t);
    }
    function vtxt(r) {
        if (r.err) { return 'ERR ' + r.err; }
        if (!r.v || r.v.length < 2) { return '?'; }
        return chkR(r.v[0]) + ', ' + chkR(r.v[1]);
    }
    T({
        id: 'selfCheck', title: 'Self Check', prefix: 'Check - ', action: true,
        controls: [
            ['keep', 'cb', 'Keep Test Comp', null, false]
        ],
        apply: function (ctx, p) {
            var src = activeComp(), W = 1080, H = 1920, fps = 30;
            if (src) { W = src.width; H = src.height; fps = src.frameRate; }
            var c = checkComp(W, H, fps), t = 1, lines = [], i, k, n = 0, bad = 0;
            lines.push('SaaSFlow ' + VERSION + ' self check | After Effects ' + app.version + ' | ' + ($.os || '') + ' | comp ' + W + 'x' + H + ' @' + chkR(fps));
            var P = checkProbe(c), seen = {};
            for (k = 1; k <= c.numLayers; k++) { seen[chkId(c.layer(k))] = true; }
            var at = [W * 0.5, H * 0.58];
            for (i = 0; i < CHECK_TOOLS.length; i++) {
                var id = CHECK_TOOLS[i], def = TOOLS[id];
                if (!def) { continue; }
                n++;
                var sel = [], before = c.numLayers, res = null, errs = [];
                if (id === 'gridBuilder') {
                    sel = [checkText(c, 'Grid A', '\u0623\u0648\u0644', [W * 0.3, H * 0.4]), checkText(c, 'Grid B', 'Two', [W * 0.5, H * 0.4]), checkText(c, 'Grid C', '\u062B\u0627\u0644\u062B', [W * 0.7, H * 0.4])];
                } else {
                    sel = [checkText(c, id + ' text', '\u0627\u0646\u0637\u0644\u0642 Go', at)];
                }
                exprLog = [];
                try { res = def.apply({ comp: c, sel: sel }, {}); } catch (eA) { res = { ok: false, code: 'error', msg: String(eA) + (eA && eA.line ? ' (line ' + eA.line + ')' : '') }; }
                try { errs = exprErrors(); } catch (eE) { errs = []; }
                exprLog = [];
                var head = '[' + id + '] ' + (res && res.ok ? 'applied' : 'FAILED ' + (res ? (res.code + ' ' + (res.msg || '')) : '')) + (errs.length ? ' | EXPRESSION ERRORS: ' + errs.join(' || ') : '');
                if (!res || !res.ok || errs.length) { bad++; }
                lines.push(head);
                // every layer the tool made, against the first selected layer
                var L0 = sel[0], c0 = probeCentre(P, L0, t), made = [], s;
                for (k = 1; k <= c.numLayers; k++) {
                    var D = c.layer(k), isSel = false;
                    for (s = 0; s < sel.length; s++) { if (chkId(sel[s]) === chkId(D)) { isSel = true; } }
                    if (!isSel && !seen.hasOwnProperty(chkId(D))) { made.push(D); }
                }
                lines.push('  layer "' + L0.name + '" centre ' + vtxt(c0) + ' | ink before fx ' + vtxt(probeInk(P, L0, t, false)) + ' | after fx ' + vtxt(probeInk(P, L0, t, true)));
                for (k = 0; k < made.length; k++) {
                    var M = made[k], cd = probeCentre(P, M, t), dx = '?', dy = '?';
                    if (cd.v && c0.v && !cd.err && !c0.err) { dx = chkR(cd.v[0] - c0.v[0]); dy = chkR(cd.v[1] - c0.v[1]); }
                    var pn = '';
                    try { pn = M.parent ? M.parent.name : ''; } catch (eP) {}
                    lines.push('  made "' + M.name + '" (' + String(M.comment || '').replace('saasflow:', '') + (M.adjustmentLayer ? ', adjustment' : '') + (M.enabled ? '' : ', hidden') +
                        ') offset ' + dx + ', ' + dy + ' | ink ' + vtxt(probeInk(P, M, t, true)) + (pn ? ' | parent "' + pn + '"' : ''));
                }
                // this case out of the way of the next one
                var gone = sel.concat(made);
                for (k = 0; k < gone.length; k++) { try { gone[k].enabled = false; gone[k].shy = true; } catch (eH) {} }
                for (k = 1; k <= c.numLayers; k++) { seen[chkId(c.layer(k))] = true; }
            }
            lines.push('SUMMARY: ' + (n - bad) + '/' + n + ' tools applied without errors');
            if (p && p.keep) { try { c.openInViewer(); } catch (eO) {} }
            else { try { c.remove(); } catch (eR) {} }
            return ok(n, { report: lines.join('\n'), msgKey: 'check.done' });
        },
        remove: function () {}
    });
