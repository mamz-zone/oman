    // ==================================================================
    // EXPORT: templates for Premiere Pro (MOGRT), master controls, quick renders,
    // frames, social versions and saved looks
    // ==================================================================

    function fileSafe(s, d) {
        return String(s || d).replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '').substr(0, 90) || d;
    }
    function fileName(f) { try { return decodeURI(f.name); } catch (e) { return String(f.name); } }
    function ensureDir(D) {
        try { if (!D.exists) { D.create(); } } catch (e) {}
        try { return D.exists ? D : null; } catch (e2) { return null; }
    }
    // where an export goes: 'proj' next to the saved project, 'docs' Documents/SaaSFlow/<sub>,
    // 'pr' Premiere Pro's local templates folder (its Essential Graphics panel lists what is there),
    // 'ask' a folder the user picks. null = cancelled or no folder could be made.
    function exportDir(where, sub) {
        var D = null;
        if (where === 'ask') {
            try { D = Folder.selectDialog('SaaSFlow: where should the files go?'); } catch (e0) { D = null; }
            return D ? ensureDir(D) : null;
        }
        if (where === 'pr') {
            try { D = ensureDir(new Folder(Folder.userData.fsName + '/Adobe/Common/Motion Graphics Templates')); } catch (e1) { D = null; }
            if (D) { return D; }
            lastWarn.push('prFolderFailed');
        }
        if (where === 'proj') {
            try { if (app.project.file) { D = ensureDir(new Folder(app.project.file.parent.fsName + '/' + sub)); } } catch (e2) { D = null; }
            if (D) { return D; }
        }
        try { D = ensureDir(new Folder(Folder.myDocuments.fsName + '/SaaSFlow/' + sub)); } catch (e3) { D = null; }
        return D;
    }
    function reveal(F) { try { F.execute(); } catch (e) {} }
    // an action tool's settings with its defaults filled in (the panel sends them all; scripts may not)
    function withDefaults(def, p) {
        var o = {}, k, i;
        for (k in p) { if (p.hasOwnProperty(k)) { o[k] = p[k]; } }
        for (i = 0; i < def.controls.length; i++) { if (!o.hasOwnProperty(def.controls[i][0])) { o[def.controls[i][0]] = def.controls[i][4]; } }
        return o;
    }
    function projBin(name) {
        var P = app.project, i, it;
        try { for (i = 1; i <= P.numItems; i++) { it = P.item(i); if (it instanceof FolderItem && it.name === name) { return it; } } } catch (e0) {}
        try { return P.items.addFolder(name); } catch (e1) { return null; }
    }
    function compNamed(name, mark) {
        var P = app.project, i, it;
        try {
            for (i = 1; i <= P.numItems; i++) {
                it = P.item(i);
                if (it instanceof CompItem && it.name === name && (!mark || String(it.comment) === mark)) { return it; }
            }
        } catch (e) {}
        return null;
    }
    function freeCompName(base) {
        var nm = base, k = 2;
        while (compNamed(nm) && k < 999) { nm = base + ' ' + k; k++; }
        return nm;
    }
    // moves a layer by (dx, dy) whatever its position is made of (keys, separated dimensions)
    function nudgeLayer(L, dx, dy, t) {
        var tg = posTargets(L);
        for (var k = 0; k < tg.length; k++) {
            try {
                if (tg[k].dim === 'all') { shiftProp(tg[k].prop, [dx, dy], t); }
                else if (tg[k].dim === 'x' && dx) { shiftProp(tg[k].prop, [dx], t); }
                else if (tg[k].dim === 'y' && dy) { shiftProp(tg[k].prop, [dy], t); }
            } catch (e) {}
        }
    }

    // ------------------------------------------------------------------
    // Essential Graphics: the editable parts of a comp, with clear names.
    // A controller already there under the same name is kept, so exporting twice adds nothing twice.
    // ------------------------------------------------------------------
    function egpState(c) {
        var st = { names: {}, run: {}, added: 0, kept: 0, skipped: 0 }, n = 0;
        try { n = c.motionGraphicsTemplateControllerCount; } catch (e) { n = 0; }
        for (var i = 1; i <= n; i++) { try { st.names[c.getMotionGraphicsTemplateControllerName(i)] = 1; } catch (e2) {} }
        st.before = n;
        return st;
    }
    function egpName(st, base) {
        var b = String(base).replace(/\s+/g, ' ').substr(0, 120), nm = b, k = 2;
        while (st.run[nm]) { nm = b + ' ' + k; k++; }
        st.run[nm] = 1;
        return nm;
    }
    function egpAdd(c, P, name, st) {
        if (!P) { return; }
        if (st.names[name]) { st.kept++; return; }
        var can = false;
        try { can = P.canAddToMotionGraphicsTemplate(c); } catch (e0) { can = false; }
        if (!can) { st.skipped++; return; }
        try { if (P.addToMotionGraphicsTemplateAs(c, name)) { st.names[name] = 1; st.added++; return; } } catch (e1) {}
        st.skipped++;
    }
    // every rig on a layer whose controls make sense in a template (creator layers included)
    function egpRigs(L) {
        var out = [];
        for (var id in TOOLS) {
            if (!TOOLS.hasOwnProperty(id)) { continue; }
            var d = TOOLS[id];
            if (d.action || !d.prefix) { continue; }
            try { if (hasHeader(L, d)) { out.push(d); } } catch (e) {}
        }
        return out;
    }
    // p.lbl = { toolId: { t: tool name, c: { control id: label } } } in the panel's language;
    // p.skip = { toolId: [control ids that stay out] }; p.words = { fill, stroke }
    function egpGather(c, Ls, p, st) {
        var lbl = p.lbl || {}, skip = p.skip || {}, words = p.words || {}, plans = [], withRigs = 0, i, k;
        for (i = 0; i < Ls.length; i++) { plans.push(p.rigs === false ? [] : egpRigs(Ls[i])); if (plans[i].length) { withRigs++; } }
        for (i = 0; i < Ls.length; i++) {
            var L = Ls[i];
            if (p.texts !== false && isText(L)) {
                try { egpAdd(c, L.property('ADBE Text Properties').property('ADBE Text Document'), egpName(st, L.name), st); } catch (eT) {}
            }
            for (var r = 0; r < plans[i].length; r++) {
                var d = plans[i][r], lb = lbl[d.id] || {}, pre = (withRigs > 1 ? L.name + ' \u00b7 ' : '') + (lb.t || d.title);
                var sk = skip[d.id] || [], h = findFx(L, HDR + d.title);
                if (h) { egpAdd(c, h.property(1), egpName(st, pre), st); }
                for (k = 0; k < d.controls.length; k++) {
                    var spec = d.controls[k];
                    if (spec[1] === 'ly' || idxOf(sk, spec[0]) >= 0) { continue; }
                    var e = findFx(L, ctrlName(d, spec));
                    if (!e) { continue; }
                    egpAdd(c, e.property(1), egpName(st, pre + ' \u00b7 ' + ((lb.c && lb.c[spec[0]]) || spec[2])), st);
                }
            }
            if (p.colors && isShape(L)) {
                forEachProp(L.property('ADBE Root Vectors Group'), function (P) {
                    var mn = P.matchName;
                    if (mn !== 'ADBE Vector Fill Color' && mn !== 'ADBE Vector Stroke Color') { return; }
                    var what = mn === 'ADBE Vector Fill Color' ? (words.fill || 'Fill') : (words.stroke || 'Stroke'), grp = '';
                    try { grp = P.parentProperty.parentProperty.parentProperty.name; } catch (eG) { grp = ''; }
                    egpAdd(c, P, egpName(st, L.name + ' \u00b7 ' + (grp && grp !== 'Contents' ? grp + ' ' : '') + what), st);
                });
            }
        }
    }
    function egpScope(ctx, scope) {
        var c = ctx.comp, out = [], i;
        if (scope === 'sel') { for (i = 0; i < ctx.sel.length; i++) { if (isAV(ctx.sel[i])) { out.push(ctx.sel[i]); } } return out; }
        for (i = 1; i <= c.numLayers; i++) { if (isAV(c.layer(i))) { out.push(c.layer(i)); } }
        return out;
    }
    // Responsive Design - Time: comp markers that are protected regions keep the intro and outro
    // at their length when the clip is stretched in Premiere Pro
    function protectEdges(c, s) {
        var M = null, k;
        try { M = c.markerProperty; } catch (e0) { M = null; }
        if (!M) { lastWarn.push('protectFailed'); return false; }
        for (k = M.numKeys; k >= 1; k--) {
            try { var mv = M.keyValue(k); if (/^SaaSFlow (intro|outro)$/.test(String(mv.comment))) { M.removeKey(k); } } catch (e1) {}
        }
        if (!(s > 0)) { return true; }
        s = Math.min(s, c.duration / 2);
        try {
            var a = new MarkerValue('SaaSFlow intro'), b = new MarkerValue('SaaSFlow outro');
            a.duration = s; b.duration = s;
            a.protectedRegion = true; b.protectedRegion = true;
            M.setValueAtTime(0, a);
            M.setValueAtTime(Math.max(0, c.duration - s), b);
        } catch (e2) { lastWarn.push('protectFailed'); return false; }
        return true;
    }
    var EGP_CTRL = [
        ['texts', 'cb', 'Texts', null, true],
        ['rigs', 'cb', 'SaaSFlow Controls', null, true],
        ['colors', 'cb', 'Shape Colors', null, false]
    ];

    // ---------------- Export to Premiere: a .mogrt with every text and SaaSFlow control editable ----------------
    T({
        id: 'mogrtExport', title: 'Export to Premiere', prefix: 'MOGRT - ', action: true,
        controls: [
            ['scope', 'dd', 'Layers', dd('Whole Comp|Selected Layers', 'comp|sel'), 'comp'],
            EGP_CTRL[0], EGP_CTRL[1], EGP_CTRL[2],
            ['protect', 'sl', 'Protected Intro & Outro', rg(0, 10, 's', 0.1), 0],
            ['where', 'dd', 'Save To', dd('Premiere Templates Folder|Documents|Ask Every Time', 'pr|docs|ask'), 'pr'],
            ['reveal', 'cb', 'Show the File', null, false]
        ],
        apply: function (ctx, p) {
            p = withDefaults(this, p);
            var c = ctx.comp, Ls = egpScope(ctx, p.scope), st = egpState(c), where = p.where || 'pr';
            if (!Ls.length) { return fail(p.scope === 'sel' ? 'noSel' : 'emptyComp'); }
            egpGather(c, Ls, p, st);
            if (!st.added && !st.kept && !st.before) { return fail('egpEmpty'); }
            var nm = trim(String(p.name || '')) || c.name;
            try { c.motionGraphicsTemplateName = nm; } catch (e0) {}
            protectEdges(c, num(p.protect, 0));
            var f = null;
            if (where === 'ask') {
                try { f = File.saveDialog('Save the template for Premiere Pro', isWin() ? 'Motion Graphics Template:*.mogrt' : undefined); } catch (e1) { f = null; }
                if (!f) { return fail('cancelled'); }
                if (!/\.mogrt$/i.test(String(f.fsName))) { f = new File(f.fsName + '.mogrt'); }
            } else {
                var D = exportDir(where, 'MOGRT');
                if (!D) { return fail('exportDirFailed'); }
                f = new File(D.fsName + '/' + fileSafe(nm, 'SaaSFlow Template') + '.mogrt');
            }
            var done = false;
            try { done = c.exportAsMotionGraphicsTemplate(true, f.fsName); } catch (e2) { return fail('exportFailed', String(e2)); }
            if (done === false) { return fail('exportFailed'); }
            if (p.reveal) { reveal(f.parent); }
            return ok(st.before + st.added, { msgKey: where === 'pr' ? 'export.mogrtPr' : 'export.mogrt', name: fileName(f), path: f.fsName, added: st.added });
        },
        remove: function () {}
    });

    // ---------------- Master Controls: a template comp whose texts and controls are edited from outside it ----------------
    T({
        id: 'masterControls', title: 'Master Controls', prefix: 'Master - ', action: true,
        controls: [
            EGP_CTRL[0], EGP_CTRL[1], EGP_CTRL[2],
            ['copies', 'sl', 'Copies', rg(1, 20, '', 1), 1],
            ['gap', 'sl', 'Gap Between Copies', rg(0, 600, 'px', 1), 140],
            ['open', 'cb', 'Open Essential Graphics', null, true]
        ],
        apply: function (ctx, p) {
            p = withDefaults(this, p);
            var c = ctx.comp, Ls = selAV(ctx), P = null, N = null, i;
            if (!Ls.length) { return fail('noSel'); }
            // one precomp selected: its own comp becomes the template, nothing moves
            if (Ls.length === 1 && Ls[0].source && Ls[0].source instanceof CompItem) { P = Ls[0].source; N = Ls[0]; }
            else {
                var idx = [];
                for (i = 0; i < Ls.length; i++) { idx.push(Ls[i].index); }
                var nm = freeCompName(trim(String(p.name || '')) || (Ls.length === 1 ? Ls[0].name : 'SaaSFlow Template'));
                P = c.layers.precompose(idx, nm, true);
                for (i = 1; i <= c.numLayers && !N; i++) { try { if (c.layer(i).source === P) { N = c.layer(i); } } catch (e0) {} }
                if (!N) { return fail('precompFailed'); }
            }
            var st = egpState(P), all = [];
            for (i = 1; i <= P.numLayers; i++) { if (isAV(P.layer(i))) { all.push(P.layer(i)); } }
            egpGather(P, all, p, st);
            if (!st.added && !st.kept && !st.before) { lastWarn.push('egpEmpty'); }
            try { if (!P.motionGraphicsTemplateName) { P.motionGraphicsTemplateName = P.name; } } catch (e1) {}
            var made = [N], copies = Math.max(1, Math.min(20, Math.round(num(p.copies, 1)))), gap = num(p.gap, 140);
            for (i = 1; i < copies; i++) {
                var D = null;
                try { D = N.duplicate(); } catch (e2) { D = null; }
                if (!D) { break; }
                try { D.name = N.name + ' ' + (i + 1); } catch (e3) {}
                if (gap) { nudgeLayer(D, 0, gap * i, c.time); }
                made.push(D);
            }
            if (p.open !== false) { try { P.openInEssentialGraphics(); } catch (e4) {} }
            selectOnly(c, made);
            return ok(made.length, { msgKey: 'export.master', name: P.name, count: st.added + st.kept });
        },
        remove: function () {}
    });

    // ------------------------------------------------------------------
    // Render queue. Template names differ between versions, so each format has candidates and a
    // fallback; other queued items wait while ours renders.
    // ------------------------------------------------------------------
    var RQ_FMT = {
        mp4: { tpl: ['H.264 - Match Render Settings - 15 Mbps', 'H.264 - Match Render Settings - 40 Mbps', 'H.264 - Match Render Settings - 5 Mbps', 'H.264'], fmt: 'H.264', alt: ['High Quality'] },
        alpha: { tpl: ['High Quality with Alpha', 'Lossless with Alpha'], alt: ['Lossless'] },
        png: { tpl: ['PNG Sequence'], fmt: 'PNG Sequence', alt: ['TIFF Sequence with Alpha'] },
        lossless: { tpl: ['Lossless', 'High Quality'] },
        audio: { tpl: [], fmt: 'WAV', alt: ['AIFF 48kHz'] }
    };
    function omApply(om, f) {
        var i;
        for (i = 0; i < f.tpl.length; i++) { try { om.applyTemplate(f.tpl[i]); return 'tpl'; } catch (e0) {} }
        if (f.fmt) { try { om.setSettings({ 'Format': f.fmt }); return 'fmt'; } catch (e1) {} }
        var alt = f.alt || [];
        for (i = 0; i < alt.length; i++) { try { om.applyTemplate(alt[i]); lastWarn.push('formatAlt'); return 'alt'; } catch (e2) {} }
        return '';
    }
    // the output file: the extension After Effects picked for the format; a sequence gets its own folder
    function omFile(om, D, base) {
        var cur = '', ext = '.mov', seq = false;
        try { cur = om.file ? fileName(om.file) : ''; } catch (e0) { cur = ''; }
        var m = cur.match(/(\[#+\])?(\.[A-Za-z0-9]+)$/);
        if (m) { ext = m[2]; seq = !!m[1]; }
        if (seq) {
            var S = new Folder(D.fsName + '/' + base), k = 2;
            while (S.exists && k < 999) { S = new Folder(D.fsName + '/' + base + ' ' + k); k++; }
            ensureDir(S);
            om.file = new File(S.fsName + '/' + base + '_[#####]' + ext);
            return { file: om.file, dir: S, seq: true };
        }
        var f = new File(D.fsName + '/' + base + ext), j = 2;
        while (f.exists && j < 999) { f = new File(D.fsName + '/' + base + ' ' + j + ext); j++; }
        om.file = f;
        return { file: f, dir: D, seq: false };
    }
    // runs fn with only render queue item `me` (an index) queued, then puts the others back
    function rqSolo(me, fn) {
        var rq = app.project.renderQueue, off = [], i, it;
        for (i = 1; i <= rq.numItems; i++) {
            if (i === me) { continue; }
            it = rq.item(i);
            try { if (it.status === RQItemStatus.QUEUED) { it.render = false; off.push(it); } } catch (e0) {}
        }
        var err = null;
        try { fn(); } catch (e1) { err = e1; }
        for (i = 0; i < off.length; i++) { try { off[i].render = true; } catch (e2) {} }
        if (err) { throw err; }
    }

    // ---------------- Quick Render: one click to a file, or to Media Encoder ----------------
    T({
        id: 'quickRender', title: 'Quick Render', prefix: 'Render - ', action: true,
        controls: [
            ['format', 'dd', 'Format', dd('MP4 (H.264)|Video with Alpha|PNG Sequence|Lossless|Audio Only', 'mp4|alpha|png|lossless|audio'), 'mp4'],
            ['range', 'dd', 'Range', dd('Work Area|Whole Comp', 'work|comp'), 'work'],
            ['quality', 'dd', 'Quality', dd('Best|Draft (fast)', 'best|draft'), 'best'],
            ['go', 'dd', 'Then', dd('Render Now|Send to Media Encoder|Add to Queue Only', 'now|ame|queue'), 'now'],
            ['where', 'dd', 'Save To', dd('Next to the Project|Documents|Ask Every Time', 'proj|docs|ask'), 'proj'],
            ['reveal', 'cb', 'Show the File', null, true]
        ],
        apply: function (ctx, p) {
            p = withDefaults(this, p);
            var c = ctx.comp, fmt = RQ_FMT[p.format] || RQ_FMT.mp4, D = exportDir(p.where || 'proj', 'Renders');
            if (!D) { return fail(p.where === 'ask' ? 'cancelled' : 'exportDirFailed'); }
            var rq = app.project.renderQueue, it = rq.items.add(c), me = rq.numItems;
            try {
                if (p.range === 'comp') { it.timeSpanStart = 0; it.timeSpanDuration = c.duration; }
                else { it.timeSpanStart = c.workAreaStart; it.timeSpanDuration = c.workAreaDuration; }
            } catch (e0) {}
            try { it.applyTemplate(p.quality === 'draft' ? 'Draft Settings' : 'Best Settings'); } catch (e1) {}
            var om = it.outputModule(1);
            if (!omApply(om, fmt)) { try { it.remove(); } catch (e2) {} return fail('formatMissing'); }
            var out = omFile(om, D, fileSafe(c.name, 'SaaSFlow Render'));
            var shown = out.seq ? out.dir : out.file;
            if (p.go === 'queue') {
                try { rq.showWindow(true); } catch (e3) {}
                return ok(1, { msgKey: 'export.queued', name: fileName(shown), path: shown.fsName });
            }
            if (p.go === 'ame') {
                try { rqSolo(me, function () { rq.queueInAME(true); }); } catch (e4) { return fail('ameFailed', String(e4)); }
                return ok(1, { msgKey: 'export.ame', name: fileName(shown), path: shown.fsName });
            }
            // render from a task After Effects runs once this call returns: the panel is free, and the Render Queue
            // panel (shown) has its own Stop and Pause buttons for the whole render
            var tag = 'saasflow:render ' + (new Date().getTime());
            try { it.comment = tag; } catch (eC) {}
            try { rq.showWindow(true); } catch (eW) {}
            var later = false;
            try {
                if (app.scheduleTask) {
                    app.scheduleTask('SaaSFlow.rqRun(' + q(tag) + ', ' + q(p.reveal !== false ? out.dir.fsName : '') + ');', 30, false);
                    later = true;
                }
            } catch (eS) { later = false; }
            if (later) { return ok(1, { msgKey: 'export.rendering', name: fileName(shown), path: shown.fsName }); }
            try { it.comment = ''; } catch (eC2) {}
            try { rqSolo(me, function () { rq.render(); }); } catch (e5) { return fail('renderFailed', String(e5)); }
            if (p.reveal !== false) { reveal(out.dir); }
            return ok(1, { msgKey: 'export.rendered', name: fileName(shown), path: shown.fsName });
        },
        remove: function () {}
    });
    // the scheduled half of Quick Render: renders the item tagged `tag` alone, then shows the folder if it finished
    function rqRun(tag, dir) {
        var rq = app.project.renderQueue, me = 0, i;
        for (i = 1; i <= rq.numItems; i++) { try { if (rq.item(i).comment === tag) { me = i; break; } } catch (e0) {} }
        if (!me) { return js({ ok: false, code: 'renderFailed' }); }
        var it = rq.item(me), err = '';
        try { rqSolo(me, function () { rq.render(); }); } catch (e1) { err = String(e1); }
        try { it.comment = ''; } catch (e2) {}
        var done = false;
        try { done = (it.status === RQItemStatus.DONE); } catch (e3) { done = false; }
        if (done && dir) { reveal(new Folder(dir)); }
        return js({ ok: done, code: done ? 'rendered' : (err ? 'renderFailed' : 'stopped'), msg: err });
    }

    // ---------------- Save Frame: PNG snapshots of the playhead, every marker, or every few seconds ----------------
    function pad5(n) { var s = String(Math.max(0, Math.round(n))); while (s.length < 5) { s = '0' + s; } return s; }
    function frameTimes(c, p) {
        var out = [], i, fd = c.frameDuration;
        if (p.when === 'markers') {
            var M = null;
            try { M = c.markerProperty; } catch (e0) { M = null; }
            try { if (M) { for (i = 1; i <= M.numKeys; i++) { out.push(M.keyTime(i)); } } } catch (e1) {}
        } else if (p.when === 'step') {
            var step = Math.max(fd, num(p.step, 1)), a = c.workAreaStart, b = c.workAreaStart + c.workAreaDuration;
            for (var t = a; t < b - fd / 2 && out.length < 500; t += step) { out.push(t); }
        } else { out.push(c.time); }
        // whole frames, once each
        var seen = {}, res = [];
        for (i = 0; i < out.length; i++) {
            var f = Math.round(out[i] / fd);
            if (!seen[f] && out[i] >= 0 && out[i] < c.duration) { seen[f] = 1; res.push(f); }
        }
        return res;
    }
    // After Effects' own snapshot (some versions write the file a moment later), else a one-frame render
    function pngFrame(c, t, f) {
        if (c.saveFrameToPng) {
            try { c.saveFrameToPng(t, f); } catch (e0) {}
            for (var w = 0; w < 30 && !f.exists; w++) { try { $.sleep(100); } catch (e1) { break; } }
            if (f.exists) { return true; }
        }
        var rq = app.project.renderQueue, it = null, me = 0, okk = false;
        try { it = rq.items.add(c); me = rq.numItems; } catch (e2) { return false; }
        try {
            it.timeSpanStart = t; it.timeSpanDuration = c.frameDuration;
            try { it.applyTemplate('Best Settings'); } catch (e3) {}
            var om = it.outputModule(1);
            if (omApply(om, RQ_FMT.png)) {
                var tmp = ensureDir(new Folder(Folder.temp.fsName + '/SaaSFlow Frame ' + (new Date().getTime())));
                if (tmp) {
                    om.file = new File(tmp.fsName + '/frame_[#####].png');
                    rqSolo(me, function () { rq.render(); });
                    var got = tmp.getFiles('*.png');
                    if (got.length) { try { if (f.exists) { f.remove(); } } catch (e4) {} okk = got[0].copy(f.fsName); }
                    for (var g = 0; g < got.length; g++) { try { got[g].remove(); } catch (e5) {} }
                    try { tmp.remove(); } catch (e6) {}
                }
            }
        } catch (e7) { okk = false; }
        try { it.remove(); } catch (e8) {}
        return okk;
    }
    T({
        id: 'saveFrame', title: 'Save Frame', prefix: 'Frame - ', action: true,
        controls: [
            ['when', 'dd', 'Frames', dd('Playhead|Every Comp Marker|Every Few Seconds', 'now|markers|step'), 'now'],
            ['step', 'sl', 'Every', rg(0.1, 30, 's', 0.1), 1],
            ['where', 'dd', 'Save To', dd('Next to the Project|Documents|Ask Every Time', 'proj|docs|ask'), 'proj'],
            ['reveal', 'cb', 'Show the File', null, true]
        ],
        apply: function (ctx, p) {
            p = withDefaults(this, p);
            var c = ctx.comp, frames = frameTimes(c, p);
            if (!frames.length) { return fail(p.when === 'markers' ? 'noMarkers' : 'noFrames'); }
            var D = exportDir(p.where || 'proj', 'Frames');
            if (!D) { return fail(p.where === 'ask' ? 'cancelled' : 'exportDirFailed'); }
            var base = fileSafe(c.name, 'Frame'), n = 0, last = null;
            for (var i = 0; i < frames.length; i++) {
                var f = new File(D.fsName + '/' + base + '_' + pad5(frames[i]) + '.png');
                try { if (f.exists) { f.remove(); } } catch (e0) {}
                if (pngFrame(c, frames[i] * c.frameDuration, f)) { n++; last = f; }
            }
            if (!n) { return fail('frameFailed'); }
            if (p.reveal !== false) { reveal(D); }
            return ok(n, { msgKey: 'export.frames', name: n === 1 ? fileName(last) : fileName(D), path: n === 1 ? last.fsName : D.fsName });
        },
        remove: function () {}
    });

    // ---------------- Social Versions: the comp nested in 9:16, 4:5, 1:1 and 16:9 frames ----------------
    var SOCIAL = [['v916', 9, 16], ['v45', 4, 5], ['v11', 1, 1], ['v169', 16, 9]];
    function socialSize(a, b, s) {
        var even = function (x) { return Math.max(2, Math.round(x / 2) * 2); };
        if (a === b) { return [s, s]; }
        return a < b ? [s, even(s * b / a)] : [even(s * a / b), s];
    }
    function fitInto(L, src, W, H, fill, over) {
        var k = (fill ? Math.max(W / src.width, H / src.height) : Math.min(W / src.width, H / src.height)) * 100 * (over || 1);
        try { tr(L).property('ADBE Scale').setValue([k, k]); } catch (e0) {}
        try { tr(L).property('ADBE Position').setValue([W / 2, H / 2]); } catch (e1) {}
    }
    T({
        id: 'socialSizes', title: 'Social Versions', prefix: 'Social - ', action: true,
        controls: [
            ['v916', 'cb', 'Vertical 9:16', null, true],
            ['v45', 'cb', 'Portrait 4:5', null, false],
            ['v11', 'cb', 'Square 1:1', null, true],
            ['v169', 'cb', 'Landscape 16:9', null, false],
            ['res', 'dd', 'Size', dd('1080|720|2160 (4K)', '1080|720|2160'), '1080'],
            ['fit', 'dd', 'Framing', dd('Fit Inside|Fill and Crop', 'fit|fill'), 'fit'],
            ['bg', 'dd', 'Background', dd('Blurred Copy|Color|Transparent', 'blur|color|none'), 'blur'],
            ['color', 'co', 'Background Color', null, '#120D1F'],
            ['blur', 'sl', 'Background Blur', rg(0, 300, '', 1), 80],
            ['dim', 'sl', 'Darken Background', rg(0, 100, '%', 1), 25],
            ['queue', 'cb', 'Add to Render Queue', null, false]
        ],
        apply: function (ctx, p) {
            p = withDefaults(this, p);
            var c = ctx.comp, s = Math.round(num(p.res, 1080)), bin = projBin('SaaSFlow Social'), made = [], i;
            for (i = 0; i < SOCIAL.length; i++) {
                var o = SOCIAL[i];
                if (!p[o[0]]) { continue; }
                var wh = socialSize(o[1], o[2], s), W = wh[0], H = wh[1];
                if (Math.abs(W / H - c.width / c.height) < 0.01 && W === c.width) { continue; }
                // a version made before (same name, our mark) is rebuilt in place
                var nm = c.name + ' ' + o[1] + 'x' + o[2], V = compNamed(nm, 'saasflow:social'), k;
                if (V === c) { continue; }
                if (V) {
                    for (k = V.numLayers; k >= 1; k--) { try { V.layer(k).remove(); } catch (e0) {} }
                    try { V.width = W; V.height = H; V.duration = c.duration; V.frameRate = c.frameRate; } catch (e1) {}
                } else {
                    V = app.project.items.addComp(freeCompName(nm), W, H, c.pixelAspect, c.duration, c.frameRate);
                    try { V.comment = 'saasflow:social'; } catch (e2) {}
                    try { if (bin) { V.parentFolder = bin; } } catch (e3) {}
                }
                try { V.bgColor = c.bgColor; } catch (e4) {}
                if (p.bg === 'color') {
                    var S = V.layers.addSolid(hexToRgb(p.color || '#120D1F'), 'Background', W, H, 1, c.duration);
                    try { S.locked = true; } catch (e5) {}
                } else if (p.bg !== 'none') {
                    var B = V.layers.add(c);
                    B.name = 'Background (blurred)';
                    fitInto(B, c, W, H, true, 1.06);
                    try { B.audioEnabled = false; } catch (e6) {}
                    var gb = addFxAny(B, ['ADBE Gaussian Blur 2', 'Gaussian Blur'], 'Social - Blur');
                    if (gb) { setParam(gb, ['ADBE Gaussian Blur 2-0001', 'Blurriness'], num(p.blur, 80)); setParam(gb, ['ADBE Gaussian Blur 2-0003', 'Repeat Edge Pixels'], 1); }
                    var dm = num(p.dim, 25);
                    if (dm > 0) {
                        var bc = addFxAny(B, ['ADBE Brightness & Contrast 2', 'Brightness & Contrast'], 'Social - Darken');
                        if (bc) { setParam(bc, ['ADBE Brightness & Contrast 2-0001', 'Brightness'], -dm * 1.5); }
                    }
                    try { B.locked = true; } catch (e7) {}
                }
                var L = V.layers.add(c);
                fitInto(L, c, W, H, p.fit === 'fill', 1);
                if (p.queue) { try { app.project.renderQueue.items.add(V); } catch (e8) {} }
                made.push(V);
            }
            if (!made.length) { return fail('noSizes'); }
            return ok(made.length, { msgKey: 'export.social' });
        },
        remove: function () {}
    });

    // ---------------- My Looks: the SaaSFlow rigs of a layer, saved under a name, for any project ----------------
    function looksDir() { try { return ensureDir(new Folder(Folder.myDocuments.fsName + '/SaaSFlow/Looks')); } catch (e) { return null; } }
    function readJSON(f) {
        try {
            f.encoding = 'UTF-8';
            if (!f.open('r')) { return null; }
            var s = f.read();
            f.close();
            if (s.length > 1000000) { return null; }
            var o = parse(s);
            return (o && o.rigs instanceof Array) ? o : null;
        } catch (e) { try { f.close(); } catch (e2) {} return null; }
    }
    function inLooks(path) {
        var D = looksDir();
        if (!D) { return null; }
        var f = new File(path), a = String(f.parent.fsName).replace(/\\/g, '/').toLowerCase(), b = String(D.fsName).replace(/\\/g, '/').toLowerCase();
        return (a === b && /\.sflook$/i.test(String(f.fsName))) ? f : null;
    }
    function lookQuery(ctx, p) {
        var op = String(p.op || 'list'), D = looksDir(), i;
        if (!D) { return fail('exportDirFailed'); }
        if (op === 'save') {
            if (!ctx) { return fail('noComp'); }
            var L = selAV(ctx)[0];
            if (!L) { return fail('noSel'); }
            var rigs = layerRigs(L), out = [];
            if (!rigs.length) { return fail('noRig'); }
            for (i = 0; i < rigs.length; i++) { out.push({ id: rigs[i].id, vals: readControls(L, rigs[i]) }); }
            var nm = fileSafe(p.name, 'My Look'), f = new File(D.fsName + '/' + nm + '.sflook');
            if (f.exists && !p.force) { return { ok: false, code: 'lookExists', name: nm }; }
            f.encoding = 'UTF-8';
            if (!f.open('w')) { return fail('writeFailed'); }
            f.write(js({ v: 1, app: 'SaaSFlow', name: nm, rigs: out }));
            f.close();
            return { ok: true, name: nm, file: f.fsName, n: out.length };
        }
        if (op === 'delete') {
            var g = inLooks(String(p.file || ''));
            if (!g || !g.exists) { return fail('fileMissing'); }
            return g.remove() ? { ok: true } : fail('writeFailed');
        }
        // list: every saved look, and the rigs on the selected layer (what Save would keep)
        var files = D.getFiles('*.sflook'), list = [];
        for (i = 0; i < files.length && list.length < 500; i++) {
            if (!(files[i] instanceof File)) { continue; }
            var o = readJSON(files[i]);
            if (!o) { continue; }
            var ids = [];
            for (var r = 0; r < o.rigs.length; r++) { if (o.rigs[r] && o.rigs[r].id) { ids.push(String(o.rigs[r].id)); } }
            list.push({ name: String(o.name || fileName(files[i]).replace(/\.sflook$/i, '')), file: files[i].fsName, rigs: ids });
        }
        list.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : (a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0); });
        var sel = [];
        if (ctx) { var S = selAV(ctx)[0]; if (S) { var rs = layerRigs(S); for (i = 0; i < rs.length; i++) { sel.push(rs[i].id); } } }
        return { ok: true, looks: list, dir: D.fsName, sel: sel };
    }
    T({
        id: 'lookLibrary', title: 'My Looks', prefix: 'Looks - ', action: true, controls: [],
        query: lookQuery,
        apply: function (ctx, p) {
            var Ls = selAV(ctx), f = inLooks(String(p.file || '')), i, r;
            if (!f || !f.exists) { return fail('noLook'); }
            if (!Ls.length) { return fail('noSel'); }
            var o = readJSON(f);
            if (!o) { return fail('lookBroken'); }
            var n = 0;
            for (i = 0; i < Ls.length; i++) {
                var did = false;
                for (r = 0; r < o.rigs.length; r++) {
                    var it = o.rigs[r], d = it && toolOfId(it.id);
                    if (!d || d.action) { lastWarn.push('lookPart'); continue; }
                    var vals = it.vals || {};
                    try { d.apply({ comp: ctx.comp, sel: [Ls[i]] }, vals); did = true; } catch (e0) { lastWarn.push('lookPart'); continue; }
                    if (vals.enabled === false) { try { setControls(Ls[i], d, { enabled: false }); } catch (e1) {} }
                }
                try { refreshMirrors(ctx.comp, Ls[i]); } catch (e2) {}
                if (did) { n++; }
            }
            selectOnly(ctx.comp, Ls);
            return n ? ok(n, { msgKey: 'export.look', name: String(o.name || '') }) : fail('lookBroken');
        },
        remove: function () {}
    });
    function toolOfId(id) { return TOOLS.hasOwnProperty(id) ? TOOLS[id] : null; }
