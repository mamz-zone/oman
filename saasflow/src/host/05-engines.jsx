    // ==================================================================
    // ENGINES: building blocks the 2.0 tools share
    // ==================================================================

    // slider range for the panel (min, max, unit, step) and dropdowns from 'Item A|Item B', 'a|b'
    function rg(a, b, unit, step) {
        var d = b - a;
        return { min: a, max: b, unit: unit || '', step: step || (d <= 2 ? 0.01 : (d <= 20 ? 0.1 : 1)) };
    }
    function dd(items, values) { return { items: items.split('|'), values: values.split('|') }; }
    // K = kx(def): K('Radius') is the expression for the rig's Radius control on this layer (px: on another layer)
    function kx(def, px) { return function (n) { return (px || '') + 'effect(' + q(def.prefix + n) + ')(1).value'; }; }
    // dropdown control as an integer
    function kr(def, px) { return function (n) { return 'Math.round(' + (px || '') + 'effect(' + q(def.prefix + n) + ')(1).value)'; }; }
    // expression: the rig's header checkbox (px = '' on the rig layer, 'parent.' or 'sfL.' elsewhere)
    function onX(def, px) { return '(' + (px || '') + 'effect(' + q(HDR + def.title) + ')(1).value != 0)'; }
    // value of control `name` of the rig, read from layer px ('' = this layer)
    function cx(px, name) { return (px || '') + 'effect(' + q(name) + ')(1).value'; }

    // an effect owned by a rig: its name starts with the rig's prefix, so removeControls clears it with
    // the controls. An effect that is not installed is reported, not fatal.
    function rigFx(L, def, mn, name) {
        try { return addFx(L, mn, def.prefix + name); } catch (e) { lastWarn.push('fxMissing'); return null; }
    }
    // [[keys, value], ...] on effect e: a string is written as an expression, anything else as a value
    function wire(e, pairs) {
        if (!e) { return; }
        for (var i = 0; i < pairs.length; i++) {
            var pr = fxParam(e, pairs[i][0]), v = pairs[i][1];
            if (!pr) { continue; }
            if (typeof v === 'string') { setExpr(pr, v); } else { try { pr.setValue(v); } catch (err) {} }
        }
    }
    // a 0..100 expression written into a percentage parameter, whatever range it keeps (0-100, 0-1 or 0-255)
    // (pre: statements that run first)
    function wirePct(e, keys, code, pre) {
        var pr = e ? fxParam(e, keys) : null;
        if (pr) { setExpr(pr, (pre ? pre + '\n' : '') + '(' + code + ') * ' + pctScale(pr) + ';'); }
    }
    // expression body that is `code` while the rig is on and `off` otherwise
    function onOr(def, px, code, off) { return onX(def, px) + ' ? (' + code + ') : (' + off + ');'; }

    function isCtrlMN(mn) {
        for (var k in CTRL_MN) { if (CTRL_MN.hasOwnProperty(k) && CTRL_MN[k] === mn) { return true; } }
        return false;
    }
    function selectOnly(c, Ls) {
        try {
            var s = c.selectedLayers;
            for (var i = 0; i < s.length; i++) { try { s[i].selected = false; } catch (e0) {} }
        } catch (e1) {}
        for (var k = 0; k < Ls.length; k++) { try { Ls[k].selected = true; } catch (e2) {} }
    }
    function topMost(Ls) {
        var best = null;
        for (var i = 0; i < Ls.length; i++) { if (!best || Ls[i].index < best.index) { best = Ls[i]; } }
        return best;
    }

    // ------------------------------------------------------------------
    // Per-layer rigs: header + controls + the rig's own effects on the layer, plus optional transform
    // blocks (id = def.id) and helper layers (def.helpers = mark tags). build(L, p, ctx) makes the rig.
    // ------------------------------------------------------------------
    function isHelperOf(L, def) {
        var hs = def.helpers || [];
        for (var i = 0; i < hs.length; i++) { if (isMarked(L, hs[i])) { return true; } }
        return false;
    }
    function rigExtra(def, L, p, ctx) {
        var x = def.extra ? (def.extra(L, p, ctx) || {}) : {};
        if (def.hasStart) { x.start = startFor(ctx.comp, L, p); }
        return x;
    }
    function layerTool(def, build) {
        def.apply = function (ctx, p) {
            var Ls = [];
            for (var i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (!isAV(S) || isHelperOf(S, def) || isMirror(S)) { continue; }
                if (def.only && !def.only(S)) { continue; }
                Ls.push(S);
            }
            if (!Ls.length) { return fail(def.needCode || 'noSel'); }
            for (var k = 0; k < Ls.length; k++) {
                this.remove(Ls[k], ctx);
                makeControls(Ls[k], this, p, rigExtra(def, Ls[k], p, ctx));
                build(Ls[k], p, ctx);
            }
            return ok(Ls.length);
        };
        def.remove = function (L) {
            removeAllBlocks(L, def.id);
            var hs = def.helpers || [];
            for (var i = 0; i < hs.length; i++) { removeHelpers(L.containingComp, L, hs[i]); }
            if (def.cleanup) { def.cleanup(L); }
            removeControls(L, this);
        };
        T(def);
    }

    // ------------------------------------------------------------------
    // Rigs that make their own layer (adjustment layer, solid, shape layer, null): the controls live on
    // that layer, so selecting it links the panel; applying with it selected rebuilds it in place.
    // make(c, p, ctx, targets) returns the new layer; build(D, p, ctx, targets) wires it.
    // def.top: always at the top of the comp (comp-wide looks); otherwise above the selection.
    // def.len(p): length when nothing is selected (from the playhead); default: to the end of the comp.
    // def.atPlayhead: start at the playhead for def.len(p) even when layers are selected (it goes above them).
    // ------------------------------------------------------------------
    function creatorTool(def, make, build) {
        def.creates = true;
        def.apply = function (ctx, p) {
            var c = ctx.comp, old = null, targets = [], i;
            for (i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (hasHeader(S, this)) { if (!old) { old = S; } continue; }
                // one of the rig's own helper layers (a label, scanlines) stands for the rig
                if (isHelperOf(S, def)) { var O = rigLayerFor(def, S); if (O && !old) { old = O; } continue; }
                if (isAV(S) && !isMirror(S)) { targets.push(S); }
            }
            if (def.needTargets && !targets.length && !old) { return fail(def.needCode || 'noSel'); }
            if (old && def.needTargets && !targets.length && def.targetsOf) { targets = def.targetsOf(old); }
            var span = null;
            if (old) { span = [old.inPoint, old.outPoint]; }
            else if (targets.length && !def.wholeComp && !def.atPlayhead) { span = spanOf(targets); }
            else if (def.wholeComp) { span = [0, c.duration]; }
            else {
                var t0 = (c.time > 0 && c.time < c.duration - c.frameDuration) ? c.time : 0;
                var len = def.len ? num(def.len(p), c.duration) : c.duration;
                span = [t0, Math.min(c.duration, t0 + Math.max(len, c.frameDuration * 2))];
            }
            var below = old;
            var D = make(c, p, ctx, targets);
            if (!D) { return fail(def.needCode || 'noSel'); }
            try {
                if (below) { D.moveBefore(below); }
                else if (def.top || !targets.length) { D.moveToBeginning(); }
                else { D.moveBefore(topMost(targets)); }
            } catch (e0) {}
            if (old) { this.remove(old, ctx); }
            setSpan(D, span[0], span[1]);
            var x = def.extra ? (def.extra(D, p, ctx, targets) || {}) : {};
            makeControls(D, this, p, x);
            build(D, p, ctx, targets);
            selectOnly(c, [D]);
            return ok(1, { created: D.name });
        };
        def.remove = function (L) {
            if (!hasHeader(L, this)) { return; }
            var hs = def.helpers || [];
            for (var i = 0; i < hs.length; i++) { removeHelpers(L.containingComp, L, hs[i]); }
            if (def.cleanup) { def.cleanup(L); }
            try { L.remove(); } catch (e) {}
        };
        T(def);
    }
    // layer factories for creatorTool
    function makeAdjust(name) { return function (c) { var A = newCompSolid(c, name, [0, 0, 0], true); return A; }; }
    function makeSolid(name, color) { return function (c) { return newCompSolid(c, name, color || [0, 0, 0], false); }; }
    function makeShapeLayer(name) {
        return function (c) {
            var S = newShapeLayer(c, name);
            try { S.label = 10; } catch (e) {}
            return S;
        };
    }

    // ------------------------------------------------------------------
    // Text rigs: animators named 'SaaSFlow <id> <part>' + controls; build(L, p, ctx)
    // ------------------------------------------------------------------
    function animName(def, part) { return 'SaaSFlow ' + def.id + ' ' + part; }
    function textTool(def, build) {
        def.apply = function (ctx, p) {
            var Ls = selText(ctx);
            if (!Ls.length) { return fail('needText'); }
            for (var i = 0; i < Ls.length; i++) {
                this.remove(Ls[i], ctx);
                makeControls(Ls[i], this, p, rigExtra(def, Ls[i], p, ctx));
                build(Ls[i], p, ctx);
            }
            return ok(Ls.length);
        };
        def.remove = function (L) {
            removeAnimators(L, 'SaaSFlow ' + def.id + ' ');
            removeAllBlocks(L, def.id);
            var hs = def.helpers || [];
            for (var i = 0; i < hs.length; i++) { removeHelpers(L.containingComp, L, hs[i]); }
            if (def.cleanup) { def.cleanup(L); }
            removeControls(L, this);
        };
        T(def);
    }

    // ------------------------------------------------------------------
    // Mirror layers: a linked copy of L right under it (reflections, cast shadows). The copy is parented
    // to L with a clean transform, keeps L's content, masks, effects and text animators, and every
    // SaaSFlow control on it reads L's, so L's rigs drive both.
    // ------------------------------------------------------------------
    var MIRROR_TAGS = { reflect: 'reflection', waterReflect: 'waterReflect', castShadow: 'castShadow', longShadow: 'longShadow', outline: 'outline' };
    function isMirror(L) {
        for (var k in MIRROR_TAGS) { if (MIRROR_TAGS.hasOwnProperty(k) && isMarked(L, k)) { return true; } }
        return false;
    }
    function clearProp(P, v) {
        if (!P) { return; }
        try { while (P.numKeys > 0) { P.removeKey(1); } } catch (e0) {}
        try { if (P.expression !== '') { P.expression = ''; } } catch (e1) {}
        if (v !== undefined) { try { P.setValue(v); } catch (e2) {} }
    }
    function identityTransform(D) {
        var t = tr(D), z = D.threeDLayer;
        var P = t.property('ADBE Position');
        try { if (P.dimensionsSeparated) { P.dimensionsSeparated = false; } } catch (e0) {}
        clearProp(t.property('ADBE Anchor Point'), z ? [0, 0, 0] : [0, 0]);
        clearProp(P, z ? [0, 0, 0] : [0, 0]);
        clearProp(t.property('ADBE Scale'), z ? [100, 100, 100] : [100, 100]);
        clearProp(t.property('ADBE Rotate Z'), 0);
        clearProp(t.property('ADBE Opacity'), 100);
        if (z) {
            clearProp(t.property('ADBE Orientation'), [0, 0, 0]);
            clearProp(t.property('ADBE Rotate X'), 0);
            clearProp(t.property('ADBE Rotate Y'), 0);
        }
    }
    function mirrorLayer(c, L, tag, suffix, def) {
        var D = L.duplicate();
        try { D.moveAfter(L); } catch (e0) {}
        try { D.name = L.name + ' ' + suffix; } catch (e1) {}
        mark(D, tag);
        removeControls(D, def);
        // the copy's own SaaSFlow controls follow L's
        var g = fxGroup(D), names = [];
        for (var i = 1; i <= g.numProperties; i++) {
            var e = g.property(i);
            if (e && isCtrlMN(e.matchName) && e.matchName !== 'ADBE Layer Control') { names.push(e.name); }
        }
        for (var k = 0; k < names.length; k++) {
            var ek = findFx(D, names[k]);
            if (ek) { setExpr(ek.property(1), 'parent.effect(' + q(names[k]) + ')(1);'); }
        }
        // a static source text follows L's
        if (isText(D)) {
            var st = sourceTextProp(D);
            try { if (!st.expression || trim(st.expression) === '') { setExpr(st, 'parent.text.sourceText;'); } } catch (e2) {}
        }
        // an effect of the copy that took its matte or map from L itself now takes it from the copy
        var me = L.index;
        forEachProp(fxGroup(D), function (pr) {
            try { if (pr.propertyValueType === PropertyValueType.LAYER_INDEX && pr.value === me) { pr.setValue(D.index); } } catch (eL) {}
        });
        try { D.parent = null; } catch (e3) {}
        identityTransform(D);
        try { D.parent = L; } catch (e4) {}
        try { D.shy = false; } catch (e5) {}
        // the copy keeps L's clock (same start time, so video shows the same frame); it is only stretched
        // over the comp where its source allows, and its expressions hide it outside L's in and out points
        try { D.outPoint = Math.max(c.duration, L.outPoint); } catch (e6) {}
        try { D.inPoint = Math.min(0, L.inPoint); } catch (e7) {}
        return D;
    }
    // after another rig changes L, its mirrors are rebuilt so they carry L's new look
    function refreshMirrors(c, L) {
        for (var tag in MIRROR_TAGS) {
            if (!MIRROR_TAGS.hasOwnProperty(tag)) { continue; }
            var def = TOOLS[MIRROR_TAGS[tag]];
            if (!def || !hasHeader(L, def) || !helperLayers(c, L, tag).length) { continue; }
            try {
                var vals = readControls(L, def);
                def.apply({ comp: c, sel: [L] }, vals);
                if (vals.enabled === false) { setControls(L, def, { enabled: false }); }
            } catch (e) {}
        }
    }

    // ------------------------------------------------------------------
    // Shared expression snippets
    // ------------------------------------------------------------------
    // fractal noise in -1..1 (octaves of AE's noise())
    var X_FNOISE = [
        'function sfN(x, s, r) {',
        '  var a = noise(x + s * 13.37), b = noise(x * 2.31 + s * 7.11 + 31.7) * 0.5, c = noise(x * 5.17 + s * 3.3 + 71.3) * 0.25;',
        '  return (a + r * (b + c)) / (1 + r * 0.75);',
        '}'].join('\n');
    // envelope over u in 0..1: 1 constant, 2 build up and fade (peak in the middle), 3 ramp up, 4 ramp down, 5 impact
    var X_ENV = [
        'function sfEnv(u, m, k) {',
        '  if (u < 0 || u > 1) { return 0; }',
        '  if (m == 2) { return Math.pow(Math.sin(Math.PI * u), 1.35); }',
        '  if (m == 3) { return u * u * (3 - 2 * u); }',
        '  if (m == 4) { var w = 1 - u; return w * w * (3 - 2 * w); }',
        '  if (m == 5) { return Math.exp(-k * u * 6); }',
        '  return 1;',
        '}'].join('\n');
