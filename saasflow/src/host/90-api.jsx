    // ==================================================================
    // PANEL API  (every function returns a JSON string)
    // ==================================================================
    function ctxNow() {
        var c = activeComp();
        if (!c) { return null; }
        var sel = [], raw = [];
        try { raw = c.selectedLayers || []; } catch (e) { raw = []; }
        for (var i = 0; i < raw.length; i++) { sel.push(raw[i]); }
        return { comp: c, sel: sel };
    }
    function uniq(a) {
        var out = [];
        for (var i = 0; i < a.length; i++) { if (idxOf(out, a[i]) < 0) { out.push(a[i]); } }
        return out;
    }
    function pushLayer(list, L) {
        for (var i = 0; i < list.length; i++) { if (list[i].index === L.index) { return; } }
        list.push(L);
    }
    // the layer holding the rig's controls for a selected layer (itself, its controller, its owner)
    function rigLayerFor(def, L) {
        if (hasHeader(L, def)) { return L; }
        // a mirror copy (reflection, cast shadow, outline) carries its owner's controls: the owner holds the rig
        if (isMirror(L)) { try { return (L.parent && hasHeader(L.parent, def)) ? L.parent : null; } catch (eM) { return null; } }
        if (def.controller) { var N = memberController(L, def); if (N) { return N; } }
        // a layer cut out by a look's rig (Film Grain, VHS ...) stands for that rig
        if (def.matte) { var M = null; try { M = matteRigFor(def, L.containingComp, L); } catch (eT) {} if (M) { return M; } }
        try {
            if (String(L.comment).indexOf('saasflow:') === 0) {
                if (L.parent && hasHeader(L.parent, def)) { return L.parent; }
                var T2 = linkTarget(L);
                if (T2 && hasHeader(T2, def)) { return T2; }
            }
        } catch (e) {}
        if (def.resolve) { var R = def.resolve(L); if (R) { return R; } }
        return null;
    }
    function rigTargets(def, ctx) {
        var out = [];
        for (var i = 0; i < ctx.sel.length; i++) {
            var R = rigLayerFor(def, ctx.sel[i]);
            if (R) { pushLayer(out, R); }
        }
        return out;
    }
    // removal acts on members themselves (detach one item) and on owners of helper layers
    function removeTargets(def, ctx) {
        var out = [];
        for (var i = 0; i < ctx.sel.length; i++) {
            var L = ctx.sel[i];
            if (hasHeader(L, def) || (def.controller && memberController(L, def))) { pushLayer(out, L); continue; }
            var R = rigLayerFor(def, L);
            if (R) { pushLayer(out, R); }
        }
        return out;
    }
    function run(label, fn) {
        lastWarn = [];
        KEY_STASH = {};
        CARRY_KEYS = {};
        exprLog = [];
        var res, undo = false;
        try {
            if (label) { app.beginUndoGroup(label); undo = true; }
            res = fn();
        } catch (e) {
            res = { ok: false, code: 'error', msg: String(e) + (e && e.line ? ' (line ' + e.line + ')' : '') };
        }
        if (undo) { try { app.endUndoGroup(); } catch (e2) {} }
        if (!res) { res = { ok: true }; }
        // After Effects' own verdict on every expression this call wrote
        if (label && res.ok && exprLog.length) {
            var ee = [];
            try { ee = exprErrors(); } catch (e3) { ee = []; }
            if (ee.length) { lastWarn.push('exprError'); res.exprError = ee; }
        }
        exprLog = [];
        if (lastWarn.length) { res.warn = uniq(lastWarn); }
        return js(res);
    }
    function toolOf(id) { return TOOLS.hasOwnProperty(id) ? TOOLS[id] : null; }
    // 'auto' direction follows each layer's own text, exactly as apply resolves it
    function resolveAuto(L, p) {
        if (p.direction !== 'auto') { return p; }
        var q = {};
        for (var k in p) { if (p.hasOwnProperty(k)) { q[k] = p[k]; } }
        q.direction = autoDir(L, p);
        return q;
    }

    // quick rig scan: one pass over the effect stack
    function rigsQuick(L, deep) {
        var out = [], g = null;
        try { g = fxGroup(L); } catch (e0) { g = null; }
        if (!g) { return out; }
        for (var i = 1; i <= g.numProperties; i++) {
            var nm = g.property(i).name;
            if (nm.indexOf(HDR) !== 0) { continue; }
            var id = TITLE2ID[nm.substr(HDR.length)];
            if (id && idxOf(out, id) < 0) { out.push(id); }
        }
        // looks cut to this layer sit right above it (Film Grain, VHS ...)
        if (deep !== false) {
            var c = null;
            try { c = L.containingComp; } catch (e1) { c = null; }
            for (var k = L.index - 1; c && k >= 1 && k >= L.index - 6; k--) {
                var X = c.layer(k);
                var M = matteOf(X);
                if (!M || M.index !== L.index) { continue; }
                var ids = rigsQuick(X, false);
                for (var j = 0; j < ids.length; j++) { if (TOOLS[ids[j]] && TOOLS[ids[j]].matte && idxOf(out, ids[j]) < 0) { out.push(ids[j]); } }
            }
        }
        return out;
    }
    // ------------------------------------------------------------------
    // Motion blur. After Effects has one strength per comp (the shutter angle), so the
    // tool sets its layers' switches and the comp's shutter.
    // ------------------------------------------------------------------
    function pushIdx(list, L) {
        for (var i = 0; i < list.length; i++) { if (list[i].index === L.index) { return; } }
        list.push(L);
    }
    // the layers that move with a rig: the rig layer, a controller's members, and helper layers
    // parented or linked to it
    function mbLayers(c, def, R) {
        var out = [R];
        if (def.controller) {
            var ms = membersOf(c, def, R);
            for (var m = 0; m < ms.length; m++) { pushIdx(out, ms[m]); }
        }
        for (var i = 1; i <= c.numLayers; i++) {
            var H = c.layer(i);
            if (H.index === R.index) { continue; }
            var cm = '';
            try { cm = String(H.comment); } catch (e0) {}
            if (cm.indexOf('saasflow:') !== 0) { continue; }
            var P = null, T2 = null;
            try { P = H.parent; } catch (e1) {}
            try { T2 = linkTarget(H); } catch (e2) {}
            if ((P && P.index === R.index) || (T2 && T2.index === R.index)) { pushIdx(out, H); }
        }
        return out;
    }
    // the layer whose switch shows the rig's state (a controller is a null: ask a member)
    function mbProbe(c, def, R) {
        if (def.controller) { var ms = membersOf(c, def, R); if (ms.length) { return ms[0]; } }
        return R;
    }
    function mbAngle(v) {
        var a = Math.round(Number(v) * 1.8);
        return isNaN(a) ? 180 : Math.max(0, Math.min(720, a));
    }
    function setShutter(c, ang) {
        var ph = Math.max(-360, Math.min(360, Math.round(-ang / 2)));
        try { if (c.shutterAngle !== ang) { c.shutterAngle = ang; } } catch (e0) {}
        try { if (c.shutterPhase !== ph) { c.shutterPhase = ph; } } catch (e1) {}
        // longer shutters need more samples; never lower what the comp already uses
        try { var spf = Math.min(64, Math.max(16, Math.round(16 * ang / 180))); if (c.motionBlurSamplesPerFrame < spf) { c.motionBlurSamplesPerFrame = spf; } } catch (e2) {}
        try { var asl = Math.min(256, Math.max(128, Math.round(128 * ang / 180))); if (c.motionBlurAdaptiveSampleLimit < asl) { c.motionBlurAdaptiveSampleLimit = asl; } } catch (e3) {}
    }
    // p.mb switches the layers (when given); p.mbAmount sets the comp's shutter while blur is on
    function setMotionBlur(c, Ls, p, probe) {
        var on = false;
        if (p.hasOwnProperty('mb')) {
            on = !!p.mb;
            for (var i = 0; i < Ls.length; i++) {
                try { if (isAV(Ls[i]) && Ls[i].motionBlur !== on) { Ls[i].motionBlur = on; } } catch (e0) {}
            }
        } else {
            try { on = !!(probe || Ls[0]).motionBlur; } catch (e1) { on = false; }
        }
        if (!on) { return; }
        try { if (!c.motionBlur) { c.motionBlur = true; } } catch (e2) {}
        if (p.hasOwnProperty('mbAmount')) { setShutter(c, mbAngle(p.mbAmount)); }
    }
    // after apply: switch blur on for everything the tool made move (off leaves the layers alone)
    function mbAfterApply(def, ctx, p) {
        if (!def.motion || !p.mb) { return; }
        var c = ctx.comp, Ls = [], i, k;
        if (def.action) {
            for (i = 0; i < ctx.sel.length; i++) { try { pushIdx(Ls, ctx.sel[i]); } catch (e0) {} }
        } else {
            for (i = 0; i < ctx.sel.length; i++) {
                var R = null;
                try { R = rigLayerFor(def, ctx.sel[i]); } catch (e1) { R = null; } // a replaced layer is gone
                if (!R) { continue; }
                var ms = mbLayers(c, def, R);
                for (k = 0; k < ms.length; k++) { pushIdx(Ls, ms[k]); }
            }
        }
        if (Ls.length) { setMotionBlur(c, Ls, { mb: true, mbAmount: p.mbAmount }); }
    }
    function mbAfterUpdate(def, c, R, p) {
        if (!def.motion || !(p.hasOwnProperty('mb') || p.hasOwnProperty('mbAmount'))) { return; }
        setMotionBlur(c, mbLayers(c, def, R), p, mbProbe(c, def, R));
    }
    function mbRead(def, c, R, vals) {
        if (!def.motion) { return; }
        try { vals.mb = !!mbProbe(c, def, R).motionBlur; } catch (e0) {}
        try { vals.mbAmount = Math.round(c.shutterAngle / 1.8); } catch (e1) {}
    }
    // a layer with a reflection, cast shadow or outline copy: the copy is rebuilt so it carries the layer's new look
    function afterRigChange(def, ctx) {
        if (def.mirror || def.action || def.creates) { return; }
        for (var i = 0; i < ctx.sel.length; i++) {
            var L = ctx.sel[i];
            try { if (!isAV(L) || isMirror(L)) { continue; } } catch (e0) { continue; }
            try { refreshMirrors(ctx.comp, L); } catch (e1) {}
        }
    }
    function apiState() {
        var out = { ok: true, v: VERSION, comp: null, sel: [] };
        try {
            var c = activeComp();
            if (!c) { return js(out); }
            out.comp = { id: c.id, name: c.name, w: c.width, h: c.height, fps: c.frameRate, t: c.time, d: c.duration, n: c.numLayers };
            try { out.comp.sa = c.shutterAngle; out.comp.mb = !!c.motionBlur; } catch (eM) {}
            // layer names for the panel's layer pickers
            try { out.comp.ls = []; for (var li = 1; li <= Math.min(c.numLayers, 300); li++) { out.comp.ls.push([li, c.layer(li).name]); } } catch (eL) {}
            var sel = c.selectedLayers;
            for (var i = 0; i < sel.length && i < 40; i++) {
                var L = sel[i];
                var item = { i: L.index, n: L.name, t: ltype(L), rigs: rigsQuick(L) };
                if (i < 4 && isText(L)) {
                    var tx = textOf(L);
                    item.text = tx.length > 240 ? tx.substr(0, 240) : tx;
                }
                try { item.keys = (L.selectedProperties && L.selectedProperties.length) ? L.selectedProperties.length : 0; } catch (e1) { item.keys = 0; }
                try { if (L.hasAudio && L.audioEnabled) { item.a = 1; } } catch (eA) {}
                try { if (L.threeDLayer) { item.z = 1; } } catch (eZ) {}
                try { if (L.property('ADBE MTrackers') && L.property('ADBE MTrackers').numProperties) { item.tr = L.property('ADBE MTrackers').numProperties; } } catch (eT) {}
                out.sel.push(item);
            }
        } catch (e) {
            out = { ok: false, code: 'error', msg: String(e) };
        }
        return js(out);
    }
    function apiApply(id, s) {
        var def = toolOf(id);
        return run('SaaSFlow: ' + (def ? def.title : id), function () {
            if (!def) { return fail('unknownTool'); }
            var ctx = ctxNow();
            if (!ctx) { return fail('noComp'); }
            var p = parse(s), res = def.apply(ctx, p);
            if (res && res.ok) { mbAfterApply(def, ctx, p); afterRigChange(def, ctx); }
            return res;
        });
    }
    function apiUpdate(id, s) {
        var def = toolOf(id);
        return run('SaaSFlow: ' + (def ? def.title : id), function () {
            if (!def) { return fail('unknownTool'); }
            var ctx = ctxNow();
            if (!ctx) { return fail('noComp'); }
            var p = parse(s);
            if (def.action) { return def.apply(ctx, p); }
            var targets = rigTargets(def, ctx);
            if (!targets.length) { return fail('noRig'); }
            var n = 0;
            for (var i = 0; i < targets.length; i++) {
                var q = resolveAuto(targets[i], p);
                n += setControls(targets[i], def, q);
                if (def.update) { def.update(targets[i], q, ctx); }
                mbAfterUpdate(def, ctx.comp, targets[i], p);
            }
            return { ok: true, code: 'updated', n: targets.length, changed: n };
        });
    }
    function apiRead(id) {
        var def = toolOf(id);
        return run(null, function () {
            if (!def) { return fail('unknownTool'); }
            var ctx = ctxNow();
            if (!ctx) { return fail('noComp'); }
            if (def.action) { return { ok: true, found: false }; }
            var targets = rigTargets(def, ctx);
            if (!targets.length) { return { ok: true, found: false }; }
            var R = targets[0], vals = readControls(R, def);
            if (def.read) { def.read(R, vals); }
            mbRead(def, ctx.comp, R, vals);
            return { ok: true, found: true, values: vals, layer: R.name, count: targets.length, keys: keyStates(R, def, ctx.comp) };
        });
    }
    // ---------------- keyframes on a tool's controls ----------------
    var KEYABLE = { sl: 1, an: 1, co: 1, cb: 1, pt: 1 };
    function ctrlProp(R, def, spec) {
        var e = findFx(R, ctrlName(def, spec));
        return e ? e.property(1) : null;
    }
    // a key on this frame (half a frame either way)
    function ctrlKeyAt(P, t, fd) {
        for (var k = 1; k <= P.numKeys; k++) { if (Math.abs(P.keyTime(k) - t) < fd / 2) { return k; } }
        return 0;
    }
    // per control with keys: how many, and whether one sits at the playhead
    function keyStates(R, def, c) {
        var out = {}, fd = 1 / 30, t = 0;
        try { fd = c.frameDuration; t = c.time; } catch (e) {}
        for (var i = 0; i < def.controls.length; i++) {
            var spec = def.controls[i];
            if (!KEYABLE[spec[1]]) { continue; }
            var P = null;
            try { P = ctrlProp(R, def, spec); } catch (e2) { P = null; }
            if (P && P.numKeys > 0) { out[spec[0]] = { n: P.numKeys, on: ctrlKeyAt(P, t, fd) > 0 }; }
        }
        return out;
    }
    // s: { id: control id, op: 'toggle' | 'add' | 'remove' | 'clear' | 'prev' | 'next', value: panel value }
    function apiKey(id, s) {
        var def = toolOf(id);
        return run('SaaSFlow: Keyframe', function () {
            if (!def) { return fail('unknownTool'); }
            var ctx = ctxNow();
            if (!ctx) { return fail('noComp'); }
            var p = parse(s), spec = ctrlSpec(def, p.id);
            if (!spec || !KEYABLE[spec[1]] || def.audio || def.noKeys) { return fail('notKeyable'); }
            var targets = rigTargets(def, ctx);
            if (!targets.length) { return fail('noRig'); }
            var c = ctx.comp, t = c.time, fd = c.frameDuration, op = p.op || 'toggle', moved = null, i, k;
            for (i = 0; i < targets.length; i++) {
                var R = targets[i], P = ctrlProp(R, def, spec);
                if (!P) { continue; }
                var v = p.hasOwnProperty('value') ? toAEValue(R, spec, p.value) : P.valueAtTime(t, false);
                k = ctrlKeyAt(P, t, fd);
                if (op === 'clear') {
                    var v0 = P.valueAtTime(t, false);
                    while (P.numKeys > 0) { P.removeKey(P.numKeys); }
                    try { P.setValue(v0); } catch (eC) {}
                } else if (op === 'prev' || op === 'next') {
                    // the playhead jumps to the control's previous or next key
                    var best = null;
                    for (var j = 1; j <= P.numKeys; j++) {
                        var kt = P.keyTime(j);
                        if (op === 'prev' && kt < t - fd / 2 && (best === null || kt > best)) { best = kt; }
                        if (op === 'next' && kt > t + fd / 2 && (best === null || kt < best)) { best = kt; }
                    }
                    if (best !== null && (moved === null || (op === 'prev' ? best > moved : best < moved))) { moved = best; }
                } else if (k && (op === 'toggle' || op === 'remove')) {
                    var vk = P.keyValue(k);
                    P.removeKey(k);
                    // the last key gone: the control keeps the value it had there
                    if (P.numKeys === 0) { try { P.setValue(vk); } catch (eR) {} }
                } else if (op !== 'remove') {
                    P.setValueAtTime(k ? P.keyTime(k) : t, v);
                }
            }
            if (moved !== null) { try { c.time = moved; } catch (eT) {} }
            var st = keyStates(targets[0], def, c);
            return { ok: true, code: 'keyed', keys: st, values: readControls(targets[0], def), time: moved };
        });
    }
    function apiRemove(id) {
        var def = toolOf(id);
        return run('SaaSFlow: Remove ' + (def ? def.title : id), function () {
            if (!def) { return fail('unknownTool'); }
            var ctx = ctxNow();
            if (!ctx) { return fail('noComp'); }
            var targets = removeTargets(def, ctx);
            if (!targets.length) { return fail('noRig'); }
            for (var i = 0; i < targets.length; i++) { def.remove(targets[i], ctx); }
            afterRigChange(def, { comp: ctx.comp, sel: targets });
            return { ok: true, code: 'removed', n: targets.length };
        });
    }
    // read-only questions a tool answers for its panel widget (effect stack, files, trackers): no undo step
    function apiQuery(id, s) {
        var def = toolOf(id);
        return run(null, function () {
            if (!def || !def.query) { return fail('unknownTool'); }
            var ctx = ctxNow();
            return def.query(ctx, parse(s));
        });
    }
    // the self check, tool by tool (see 69-tools-check.jsx): each case is one undo step
    function apiCheck(s) {
        var p = parse(s), op = String(p.op || ''), label = null;
        if (op === 'start' || op === 'case' || op === 'sheet') { label = 'SaaSFlow: Self Check'; }
        else if (op === 'clean') { label = 'SaaSFlow: Remove Test Comps'; }
        return run(label, function () { return checkOp(p); });
    }
    function apiDefs() {
        var out = {};
        for (var id in TOOLS) {
            if (!TOOLS.hasOwnProperty(id)) { continue; }
            var d = TOOLS[id];
            out[id] = { title: d.title, prefix: d.prefix, controller: !!d.controller, action: !!d.action, audio: !!d.audio, noKeys: !!(d.audio || d.noKeys), motion: !!d.motion, creates: !!d.creates, controls: d.controls };
        }
        return js(out);
    }

    return {
        version: function () { return js({ ok: true, v: VERSION }); },
        // the panel tells the host where the extension is (for the built-in sounds and the self check)
        ext: function (s) { return js({ ok: true, ext: extSet(s) }); },
        state: apiState,
        apply: apiApply,
        update: apiUpdate,
        read: apiRead,
        remove: apiRemove,
        key: apiKey,
        query: apiQuery,
        check: apiCheck,
        rqRun: rqRun,
        defs: apiDefs
    };
})();
