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
        if (def.controller) { var N = memberController(L, def); if (N) { return N; } }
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
    function rigsQuick(L) {
        var out = [], g = null;
        try { g = fxGroup(L); } catch (e0) { g = null; }
        if (!g) { return out; }
        for (var i = 1; i <= g.numProperties; i++) {
            var nm = g.property(i).name;
            if (nm.indexOf(HDR) !== 0) { continue; }
            var id = TITLE2ID[nm.substr(HDR.length)];
            if (id && idxOf(out, id) < 0) { out.push(id); }
        }
        return out;
    }
    function apiState() {
        var out = { ok: true, v: VERSION, comp: null, sel: [] };
        try {
            var c = activeComp();
            if (!c) { return js(out); }
            out.comp = { id: c.id, name: c.name, w: c.width, h: c.height, fps: c.frameRate, t: c.time, d: c.duration, n: c.numLayers };
            var sel = c.selectedLayers;
            for (var i = 0; i < sel.length && i < 40; i++) {
                var L = sel[i];
                var item = { i: L.index, n: L.name, t: ltype(L), rigs: rigsQuick(L) };
                if (i < 4 && isText(L)) {
                    var tx = textOf(L);
                    item.text = tx.length > 240 ? tx.substr(0, 240) : tx;
                }
                try { item.keys = (L.selectedProperties && L.selectedProperties.length) ? L.selectedProperties.length : 0; } catch (e1) { item.keys = 0; }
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
            return def.apply(ctx, parse(s));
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
            return { ok: true, found: true, values: vals, layer: R.name, count: targets.length };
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
            return { ok: true, code: 'removed', n: targets.length };
        });
    }
    function apiDefs() {
        var out = {};
        for (var id in TOOLS) {
            if (!TOOLS.hasOwnProperty(id)) { continue; }
            var d = TOOLS[id];
            out[id] = { title: d.title, prefix: d.prefix, controller: !!d.controller, action: !!d.action, controls: d.controls };
        }
        return js(out);
    }

    return {
        version: function () { return js({ ok: true, v: VERSION }); },
        state: apiState,
        apply: apiApply,
        update: apiUpdate,
        read: apiRead,
        remove: apiRemove,
        defs: apiDefs
    };
})();
