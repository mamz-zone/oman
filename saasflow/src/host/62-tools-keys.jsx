    // ==================================================================
    // KEYFRAMES
    // Curve Studio (a cubic-bezier written as After Effects temporal ease, read back from keys, saved
    // to and opened from files), maths curves AE handles cannot draw, keyframe physics (overshoot,
    // bounce, spring, squash and stretch), timing tools that move keys (stretch, reverse, go-and-back,
    // stagger, align, randomize, stop motion) and keyframe utilities (bake, key type, simplify).
    // Loop lives with the other utilities in 60-tools-util.jsx.
    // ==================================================================

    // ---------------- which keys ----------------
    function keyable(P) {
        try {
            if (!P || P.propertyType !== PropertyType.PROPERTY) { return false; }
            var t = P.propertyValueType;
            if (t === PropertyValueType.NO_VALUE || t === PropertyValueType.CUSTOM_VALUE) { return false; }
            return P.matchName !== 'ADBE Marker';
        } catch (e) { return false; }
    }
    // numbers and vectors: values that can be blended (not paths, text or layer pickers)
    function numericProp(P) {
        try {
            var t = P.propertyValueType, V = PropertyValueType;
            return t === V.OneD || t === V.TwoD || t === V.ThreeD || t === V.TwoD_SPATIAL || t === V.ThreeD_SPATIAL || t === V.COLOR;
        } catch (e) { return false; }
    }
    function spatialProp(P) {
        try { var t = P.propertyValueType; return t === PropertyValueType.TwoD_SPATIAL || t === PropertyValueType.ThreeD_SPATIAL; } catch (e) { return false; }
    }
    // one temporal ease for a whole vector (motion paths, colours): its speeds are lengths and never negative
    // what a temporal ease can shape: numbers, vectors and paths (text keys only hold)
    function easeable(P) {
        try { return numericProp(P) || P.propertyValueType === PropertyValueType.SHAPE; } catch (e) { return false; }
    }
    function magProp(P) {
        try { return P.numKeys > 0 && P.keyOutTemporalEase(1).length === 1 && (P.keyValue(1) instanceof Array); } catch (e) { return false; }
    }
    // speeds that change sign when time runs backwards
    function signedEase(P) { return numericProp(P) && !magProp(P); }
    function sortNum(a) { a.sort(function (x, y) { return x - y; }); return a; }
    function allKeys(P) { var a = []; for (var k = 1; k <= P.numKeys; k++) { a.push(k); } return a; }
    function selKeysOf(P) {
        var a = [], o = [];
        try { a = P.selectedKeys || []; } catch (e) { a = []; }
        for (var i = 0; i < a.length; i++) { o.push(a[i]); }
        return sortNum(o);
    }
    // layers to look at for selected keys: the selected layers, or every layer when keys are selected elsewhere
    function keyLayers(ctx) {
        if (ctx.sel.length) { return ctx.sel; }
        var out = [];
        for (var i = 1; i <= ctx.comp.numLayers && i <= 400; i++) { out.push(ctx.comp.layer(i)); }
        return out;
    }
    function animatedProps(L, minKeys, test) {
        var out = [];
        forEachProp(L, function (P) { if (keyable(P) && P.numKeys >= minKeys && (!test || test(P))) { out.push(P); } });
        return out;
    }
    // [{ L, P, keys }]. scope 'sel': the selected keys of the selected properties; 'all': every key of the
    // selected properties, or of every animated property of the selected layers when none is selected;
    // 'layers': every key of every animated property of the selected layers
    function keySets(ctx, scope, minKeys, test) {
        var out = [], Ls = keyLayers(ctx), i, j;
        minKeys = minKeys || 1;
        if (scope !== 'layers') {
            for (i = 0; i < Ls.length; i++) {
                var props = [];
                try { props = Ls[i].selectedProperties || []; } catch (e0) { props = []; }
                for (j = 0; j < props.length; j++) {
                    var P = props[j];
                    if (!keyable(P) || P.numKeys < 1 || (test && !test(P))) { continue; }
                    var ks = scope === 'all' ? allKeys(P) : selKeysOf(P);
                    if (ks.length >= minKeys) { out.push({ L: Ls[i], P: P, keys: ks }); }
                }
            }
        }
        if (scope === 'layers' || (scope === 'all' && !out.length)) {
            for (i = 0; i < ctx.sel.length; i++) {
                var ps = animatedProps(ctx.sel[i], Math.max(minKeys, 1), test);
                for (j = 0; j < ps.length; j++) { out.push({ L: ctx.sel[i], P: ps[j], keys: allKeys(ps[j]) }); }
            }
        }
        return out;
    }
    function keysPicked(ctx) {
        var n = 0, Ls = keyLayers(ctx);
        for (var i = 0; i < Ls.length; i++) {
            var props = [];
            try { props = Ls[i].selectedProperties || []; } catch (e) { props = []; }
            for (var j = 0; j < props.length; j++) { if (keyable(props[j])) { n += selKeysOf(props[j]).length; } }
        }
        return n;
    }

    // ---------------- snapshot and rewrite: keys keep everything they carry when they move ----------------
    function easeNums(a) {
        if (!a) { return null; }
        var o = [];
        for (var i = 0; i < a.length; i++) { o.push([a[i].speed, a[i].influence]); }
        return o;
    }
    function easeObjs(a) {
        var o = [];
        for (var i = 0; i < a.length; i++) { o.push(new KeyframeEase(a[i][0], clampN(a[i][1], 0.1, 100))); }
        return o;
    }
    function kSnap(P, k, sp) {
        var d = { t: P.keyTime(k), v: P.keyValue(k), it: null, ot: null, ie: null, oe: null, tc: false, ta: false, sel: false, lab: 0, idx: k };
        try { d.it = P.keyInInterpolationType(k); d.ot = P.keyOutInterpolationType(k); } catch (e0) {}
        try { d.ie = easeNums(P.keyInTemporalEase(k)); d.oe = easeNums(P.keyOutTemporalEase(k)); } catch (e1) {}
        try { d.tc = !!P.keyTemporalContinuous(k); d.ta = !!P.keyTemporalAutoBezier(k); } catch (e2) {}
        if (sp) {
            try { d.is = P.keyInSpatialTangent(k); d.os = P.keyOutSpatialTangent(k); } catch (e3) {}
            try { d.sc = !!P.keySpatialContinuous(k); d.sa = !!P.keySpatialAutoBezier(k); } catch (e4) {}
            try { d.rv = !!P.keyRoving(k); } catch (e5) {}
        }
        try { d.sel = !!P.keySelected(k); } catch (e6) {}
        try { d.lab = P.keyLabel(k); } catch (e7) {}
        d.t0 = d.t;
        return d;
    }
    function copyEase(a) {
        if (!a) { return null; }
        var o = [];
        for (var i = 0; i < a.length; i++) { o.push([a[i][0], a[i][1]]); }
        return o;
    }
    function kClone(d) {
        var c = {};
        for (var k in d) { if (d.hasOwnProperty(k)) { c[k] = d[k]; } }
        c.ie = copyEase(d.ie); c.oe = copyEase(d.oe);
        if (d.v instanceof Array) { c.v = d.v.slice(0); }
        return c;
    }
    function negEase(a) { if (a) { for (var i = 0; i < a.length; i++) { a[i][0] = -a[i][0]; } } return a; }
    // the key as time running backwards sees it: in and out trade places, signed speeds flip
    function kFlip(d, signed) {
        var t = d.it; d.it = d.ot; d.ot = t;
        var e = d.ie; d.ie = d.oe; d.oe = e;
        if (signed) { negEase(d.ie); negEase(d.oe); }
        var s = d.is; d.is = d.os; d.os = s;
        return d;
    }
    function kRestore(P, k, d, sp) {
        var B = KeyframeInterpolationType.BEZIER;
        try { if (d.it !== null && d.ot !== null) { P.setInterpolationTypeAtKey(k, d.it, d.ot); } } catch (e0) {}
        if (d.ie && d.oe && (d.it === B || d.ot === B)) {
            try { P.setTemporalEaseAtKey(k, easeObjs(d.ie), easeObjs(d.oe)); } catch (e1) {}
            try { P.setInterpolationTypeAtKey(k, d.it, d.ot); } catch (e1b) {}
        }
        try { P.setTemporalContinuousAtKey(k, !!d.tc); } catch (e2) {}
        try { P.setTemporalAutoBezierAtKey(k, !!d.ta); } catch (e3) {}
        if (sp) {
            if (d.is && d.os) { try { P.setSpatialTangentsAtKey(k, d.is, d.os); } catch (e4) {} }
            try { P.setSpatialContinuousAtKey(k, !!d.sc); } catch (e5) {}
            try { P.setSpatialAutoBezierAtKey(k, !!d.sa); } catch (e6) {}
        }
        if (d.lab) { try { P.setLabelAtKey(k, d.lab); } catch (e7) {} }
        try { P.setSelectedAtKey(k, !!d.sel); } catch (e8) {}
    }
    // sorted by time, one key per time: a moved key wins over one that stayed
    function kSettle(all, fd) {
        var i, j;
        if (fd) { for (i = 0; i < all.length; i++) { if (all[i].moved) { all[i].t = Math.round(all[i].t / fd) * fd; } } }
        for (i = 1; i < all.length; i++) {
            var cur = all[i];
            j = i - 1;
            while (j >= 0 && all[j].t > cur.t) { all[j + 1] = all[j]; j--; }
            all[j + 1] = cur;
        }
        var out = [];
        for (i = 0; i < all.length; i++) {
            var d = all[i], last = out.length ? out[out.length - 1] : null;
            if (last && Math.abs(last.t - d.t) < 1e-4) { if (d.moved || !last.moved) { out[out.length - 1] = d; } continue; }
            out.push(d);
        }
        return out;
    }
    // a segment that keeps its two keys but changes length keeps its curve: speeds scale with 1 / length
    function kKeepShape(list) {
        for (var i = 0; i < list.length - 1; i++) {
            var a = list[i], b = list[i + 1];
            if (a.idx === null || b.idx === null || Math.abs(a.idx - b.idx) !== 1) { continue; }
            var oldD = Math.abs(a.t0 - b.t0), newD = b.t - a.t;
            if (oldD < 1e-6 || newD < 1e-6 || Math.abs(oldD - newD) < 1e-7) { continue; }
            var r = oldD / newD, k;
            if (a.oe) { for (k = 0; k < a.oe.length; k++) { a.oe[k][0] *= r; } }
            if (b.ie) { for (k = 0; k < b.ie.length; k++) { b.ie[k][0] *= r; } }
        }
    }
    // writes every key of P again from the list (sorted, one per time)
    function kRewrite(P, list, sp) {
        var i, times = [], vals = [];
        for (i = P.numKeys; i >= 1; i--) { P.removeKey(i); }
        if (!list.length) { return; }
        for (i = 0; i < list.length; i++) { times.push(list[i].t); vals.push(list[i].v); }
        P.setValuesAtTimes(times, vals);
        for (i = 0; i < list.length; i++) { kRestore(P, i + 1, list[i], sp); }
        // roving needs both neighbours in place first
        if (sp) { for (i = 1; i < list.length - 1; i++) { if (list[i].rv) { try { P.setRovingAtKey(i + 1, true); } catch (e) {} } } }
    }
    // moves keys of P: timeOf(d, picked) gives a key its new time (null leaves it where it is).
    // opt.fd snaps moved keys to frames, opt.each(d) changes a moved key, opt.extra adds new keys
    function kMove(P, keys, timeOf, opt) {
        opt = opt || {};
        var sp = spatialProp(P), picked = {}, all = [], i;
        for (i = 0; i < keys.length; i++) { picked[keys[i]] = true; }
        for (i = 1; i <= P.numKeys; i++) {
            var d = kSnap(P, i, sp), nt = timeOf(d, picked[i] === true);
            d.picked = picked[i] === true;
            if (nt !== null && nt !== undefined && isFinite(nt)) { d.t = nt; d.moved = true; }
            all.push(d);
        }
        if (opt.each) { for (i = 0; i < all.length; i++) { if (all[i].picked) { opt.each(all[i]); } } }
        if (opt.extra) { var ex = opt.extra(all); for (i = 0; i < ex.length; i++) { ex[i].moved = true; all.push(ex[i]); } }
        var list = kSettle(all, opt.fd || 0);
        kKeepShape(list);
        kRewrite(P, list, sp);
        return list.length;
    }
    function frameDur(ctx, p) { return (p.snap === false || p.snap === 0 || p.snap === 'false') ? 0 : ctx.comp.frameDuration; }

    // ---------------- Curve Studio ----------------
    // length of the motion path between two keys (their tangents bend it)
    function pathLength(P, a, b) {
        var v0 = P.keyValue(a), v1 = P.keyValue(b), o = null, ti = null, d;
        try { o = P.keyOutSpatialTangent(a); ti = P.keyInSpatialTangent(b); } catch (e) {}
        var n = Math.min(v0.length, v1.length), p1 = [], p2 = [];
        for (d = 0; d < n; d++) { p1.push(v0[d] + (o ? (o[d] || 0) : 0)); p2.push(v1[d] + (ti ? (ti[d] || 0) : 0)); }
        var len = 0, prev = v0, S = 40;
        for (var s = 1; s <= S; s++) {
            var u = s / S, w0 = (1 - u) * (1 - u) * (1 - u), w1 = 3 * u * (1 - u) * (1 - u), w2 = 3 * u * u * (1 - u), w3 = u * u * u, cur = [], dd = 0;
            for (d = 0; d < n; d++) { cur.push(w0 * v0[d] + w1 * p1[d] + w2 * p2[d] + w3 * v1[d]); dd += (cur[d] - prev[d]) * (cur[d] - prev[d]); }
            len += Math.sqrt(dd);
            prev = cur;
        }
        return len;
    }
    // a segment's average speed per ease dimension: the speed a straight (linear) ease would use
    function segSpeeds(P, a, b) {
        var dt = P.keyTime(b) - P.keyTime(a);
        if (dt <= 0) { return null; }
        var n = P.keyOutTemporalEase(a).length, out = [], i;
        if (!numericProp(P)) {
            // paths and text: After Effects measures their speed its own way; flat handles still land exactly
            for (i = 0; i < n; i++) { out.push(0); }
            return { s: out, mag: true, dt: dt, approx: true };
        }
        var v0 = P.keyValue(a), v1 = P.keyValue(b);
        if (n === 1) {
            if (v0 instanceof Array) {
                if (spatialProp(P)) { out.push(pathLength(P, a, b) / dt); }
                else { var d2 = 0; for (i = 0; i < v0.length; i++) { d2 += (v1[i] - v0[i]) * (v1[i] - v0[i]); } out.push(Math.sqrt(d2) / dt); }
                return { s: out, mag: true, dt: dt };
            }
            out.push((v1 - v0) / dt);
            return { s: out, mag: false, dt: dt };
        }
        for (i = 0; i < n; i++) { out.push(((v1[i] || 0) - (v0[i] || 0)) / dt); }
        return { s: out, mag: false, dt: dt };
    }
    // writes cb = [x1, y1, x2, y2] as temporal ease on segment a -> b; which: 'both', 'out' (the handle
    // leaving a) or 'in' (the handle arriving at b)
    function easeSegment(P, a, b, cb, which) {
        var sg = segSpeeds(P, a, b);
        if (!sg) { return false; }
        try { if (P.keyOutInterpolationType(a) === KeyframeInterpolationType.HOLD) { return false; } } catch (e0) {}
        var x1 = clampN(cb[0], 0.001, 1), y1 = cb[1], x2 = clampN(cb[2], 0, 0.999), y2 = cb[3];
        if (sg.approx) { lastWarn.push('pathEase'); }
        var outE = [], inE = [];
        for (var i = 0; i < sg.s.length; i++) {
            var so = (y1 / x1) * sg.s[i], si = ((1 - y2) / (1 - x2)) * sg.s[i];
            if (sg.mag) { so = Math.max(so, 0); si = Math.max(si, 0); }
            outE.push(new KeyframeEase(so, clampN(x1 * 100, 0.1, 100)));
            inE.push(new KeyframeEase(si, clampN((1 - x2) * 100, 0.1, 100)));
        }
        var B = KeyframeInterpolationType.BEZIER;
        if (which !== 'in') {
            try { P.setTemporalContinuousAtKey(a, false); P.setTemporalAutoBezierAtKey(a, false); } catch (e1) {}
            P.setInterpolationTypeAtKey(a, P.keyInInterpolationType(a), B);
            P.setTemporalEaseAtKey(a, P.keyInTemporalEase(a), outE);
        }
        if (which !== 'out') {
            try { P.setTemporalContinuousAtKey(b, false); P.setTemporalAutoBezierAtKey(b, false); } catch (e2) {}
            P.setInterpolationTypeAtKey(b, B, P.keyOutInterpolationType(b));
            P.setTemporalEaseAtKey(b, inE, P.keyOutTemporalEase(b));
        }
        return true;
    }
    // the segments a set of keys covers: neighbouring picked keys make whole segments; a lone key eases both its sides
    function easeJobs(P, keys, side) {
        var jobs = [], n = P.numKeys, on = {}, i;
        for (i = 0; i < keys.length; i++) { on[keys[i]] = true; }
        for (i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (on[k + 1] === true) { jobs.push([k, k + 1, side]); }
            else if (on[k - 1] !== true) {
                if (k > 1 && side !== 'out') { jobs.push([k - 1, k, 'in']); }
                if (k < n && side !== 'in') { jobs.push([k, k + 1, 'out']); }
            }
        }
        return jobs;
    }
    function keyAt(P, t) {
        var k = 0;
        try { k = P.nearestKeyIndex(t); } catch (e) { return 0; }
        return (k > 0 && Math.abs(P.keyTime(k) - t) < 1e-3) ? k : 0;
    }
    // a motion path cannot run past its keys, so curves that overshoot go to X, Y (and Z) Position
    function splitAndEase(L, P, jobs, cb) {
        var times = [], j, n = 0;
        for (j = 0; j < jobs.length; j++) { times.push([P.keyTime(jobs[j][0]), P.keyTime(jobs[j][1]), jobs[j][2]]); }
        try { P.dimensionsSeparated = true; } catch (e0) { return -1; }
        var T2 = tr(L), dims = ['ADBE Position_0', 'ADBE Position_1'];
        if (L.threeDLayer) { dims.push('ADBE Position_2'); }
        for (var d = 0; d < dims.length; d++) {
            var D = T2.property(dims[d]);
            if (!D || D.numKeys < 2) { continue; }
            for (j = 0; j < times.length; j++) {
                var a = keyAt(D, times[j][0]), b = keyAt(D, times[j][1]);
                if (a > 0 && b === a + 1) {
                    try { if (easeSegment(D, a, b, cb, times[j][2])) { n++; } } catch (e1) { lastWarn.push('easeFailed'); }
                    try { D.setSelectedAtKey(a, true); D.setSelectedAtKey(b, true); } catch (e2) {}
                }
            }
        }
        return n;
    }
    function curveOf(p) {
        return [clampN(num(p.x1, 0.33), 0.001, 1), clampN(num(p.y1, 0), -3, 4), clampN(num(p.x2, 0.67), 0, 0.999), clampN(num(p.y2, 1), -3, 4)];
    }
    function curveApply(ctx, p) {
        var cb = curveOf(p);
        var side = (p.side === 'in' || p.side === 'out') ? p.side : 'both';
        var scope = (p.scope === 'all' || p.scope === 'layers') ? p.scope : 'sel';
        var over = cb[1] < 0 || cb[1] > 1 || cb[3] < 0 || cb[3] > 1;
        var sets = keySets(ctx, scope, scope === 'sel' ? 1 : 2, easeable), nProps = 0, nSeg = 0, nSplit = 0;
        for (var s = 0; s < sets.length; s++) {
            var S = sets[s], P = S.P, jobs = easeJobs(P, S.keys, side), c = cb, j;
            if (!jobs.length) { continue; }
            nProps++;
            if (over && magProp(P)) {
                var sep = false;
                try { sep = P.dimensionsSeparated; } catch (eS) { sep = false; }
                if (p.split !== 'off' && P.matchName === 'ADBE Position' && !sep) {
                    var r = splitAndEase(S.L, P, jobs, cb);
                    if (r >= 0) { nSeg += r; nSplit++; continue; }
                }
                c = [cb[0], clampN(cb[1], 0, 1), cb[2], clampN(cb[3], 0, 1)];
                lastWarn.push('spatialOvershoot');
            }
            for (j = 0; j < jobs.length; j++) {
                try { if (easeSegment(P, jobs[j][0], jobs[j][1], c, jobs[j][2])) { nSeg++; } } catch (e) { lastWarn.push('easeFailed'); }
            }
        }
        if (!nProps) { return fail('noKeys'); }
        var res = ok(nSeg, { props: nProps, split: nSplit });
        if (nSplit) { res.msgKey = 'curve.split'; }
        return res;
    }
    function r3(v) { return Math.round(v * 1000) / 1000; }
    // the curve a segment's temporal ease draws, as cubic-bezier [x1, y1, x2, y2]
    function readCurve(P, keys) {
        var a = 0, b = 0, i;
        for (i = 0; i < keys.length - 1; i++) { if (keys[i + 1] === keys[i] + 1) { a = keys[i]; b = a + 1; break; } }
        if (!a) {
            var k = keys[0];
            if (k < P.numKeys) { a = k; b = k + 1; } else if (k > 1) { a = k - 1; b = k; }
        }
        if (!a) { return null; }
        var KI = KeyframeInterpolationType;
        if (P.keyOutInterpolationType(a) === KI.HOLD) { return { c: [0.33, 0, 0.67, 1], hold: true, flat: true }; }
        var sg = segSpeeds(P, a, b), oe = P.keyOutTemporalEase(a), ie = P.keyInTemporalEase(b), d = 0;
        // the dimension that moves the most speaks for the curve
        if (sg) { for (i = 1; i < sg.s.length; i++) { if (Math.abs(sg.s[i]) > Math.abs(sg.s[d])) { d = i; } } }
        var x1 = oe[d].influence / 100, x2 = 1 - ie[d].influence / 100;
        var avg = sg ? sg.s[d] : 0, flat = !sg || sg.approx || Math.abs(avg) < 1e-9;
        var y1 = flat ? 0 : oe[d].speed * x1 / avg, y2 = flat ? 1 : 1 - ie[d].speed * (1 - x2) / avg;
        // a linear side is a straight handle
        if (P.keyOutInterpolationType(a) === KI.LINEAR) { x1 = 1 / 3; y1 = 1 / 3; }
        if (P.keyInInterpolationType(b) === KI.LINEAR) { x2 = 2 / 3; y2 = 2 / 3; }
        return { c: [r3(x1), r3(y1), r3(x2), r3(y2)], flat: flat };
    }
    function isWin() { try { return String($.os).indexOf('Windows') >= 0; } catch (e) { return false; } }
    function saveText(p) {
        var f = null;
        try { f = File.saveDialog(String(p.title || 'Save'), isWin() ? 'JSON:*.json' : undefined); } catch (e0) { f = null; }
        if (!f) { return fail('cancelled'); }
        if (!/\.json$/i.test(String(f.fsName))) { f = new File(f.fsName + '.json'); }
        try {
            f.encoding = 'UTF-8';
            if (!f.open('w')) { return fail('fileError'); }
            f.write(String(p.data || ''));
            f.close();
        } catch (e1) { return fail('fileError', String(e1)); }
        return { ok: true, path: String(f.fsName), name: String(f.name) };
    }
    function openText() {
        var f = null, filter = isWin() ? 'Curves:*.json;*.txt,All files:*.*' : function (x) { return (x instanceof Folder) || /\.(json|txt)$/i.test(x.name); };
        try { f = File.openDialog('Open curves', filter, false); } catch (e0) { f = null; }
        if (!f) { return fail('cancelled'); }
        try {
            f.encoding = 'UTF-8';
            if (!f.open('r')) { return fail('fileError'); }
            var s = f.read();
            f.close();
            if (s.length > 2000000) { return fail('fileError'); }
            return { ok: true, data: s, name: String(f.name) };
        } catch (e1) { return fail('fileError', String(e1)); }
    }
    function curveQuery(ctx, p) {
        var op = String(p.op || 'info');
        if (op === 'save') { return saveText(p); }
        if (op === 'open') { return openText(); }
        if (!ctx) { return { ok: true, keys: 0, props: 0, found: false, noComp: true }; }
        var sets = keySets(ctx, 'sel', 1, easeable), nk = 0, i;
        for (i = 0; i < sets.length; i++) { nk += sets[i].keys.length; }
        var res = { ok: true, keys: nk, props: sets.length, found: false };
        if (op !== 'read') { return res; }
        for (i = 0; i < sets.length; i++) {
            var cv = null;
            try { cv = readCurve(sets[i].P, sets[i].keys); } catch (e) { cv = null; }
            if (cv) {
                res.found = true; res.curve = cv.c; res.flat = !!cv.flat; res.hold = !!cv.hold;
                res.prop = sets[i].P.name; res.layer = sets[i].L.name;
                return res;
            }
        }
        return res;
    }
    T({
        id: 'smartEase', title: 'Curve Studio', prefix: 'Curve - ', action: true, controls: [], motion: true,
        apply: function (ctx, p) { return curveApply(ctx, p); },
        query: function (ctx, p) { return curveQuery(ctx, p); },
        remove: function () {}
    });

    // ---------------- expression rigs on animated properties ----------------
    // vector-safe arithmetic for blocks that work on numbers and arrays alike
    var X_VEC = [
        'function sfA(a, b) { return (typeof a == "number") ? a + b : add(a, b); }',
        'function sfS(a, b) { return (typeof a == "number") ? a - b : sub(a, b); }',
        'function sfMu(a, k) { return (typeof a == "number") ? a * k : mul(a, k); }',
        'function sfLen(a) { return (typeof a == "number") ? Math.abs(a) : length(a); }'].join('\n');
    // the key at or before the current time (0 before the first)
    var X_KEYN = 'var sfN = 0; if (numKeys > 0) { sfN = nearestKey(time).index; if (key(sfN).time > time) { sfN--; } }';
    function propPath(P) {
        var path = [], g = P, d = 0;
        try { d = P.propertyDepth; } catch (e) { return null; }
        for (var i = 0; i < d; i++) { path.unshift(g.propertyIndex); g = g.propertyGroup(1); }
        return path;
    }
    function fromPath(L, path) {
        var g = L;
        for (var i = 0; i < path.length; i++) { g = g.property(path[i]); if (!g) { return null; } }
        return g;
    }
    function canBlock(P) { try { return P.canSetExpression; } catch (e) { return false; } }
    // the properties a property rig drives on L: the selected ones it accepts, or else the animated transform ones
    function rigPropsOf(L, def) {
        var out = [], props = [], i;
        try { props = L.selectedProperties || []; } catch (e) { props = []; }
        for (i = 0; i < props.length; i++) { if (keyable(props[i]) && canBlock(props[i]) && def.accepts(props[i])) { out.push(props[i]); } }
        if (!out.length) { forEachProp(tr(L), function (P) { if (keyable(P) && canBlock(P) && def.accepts(P)) { out.push(P); } }); }
        return out;
    }
    function propRig(def) {
        def.apply = function (ctx, p) {
            var Ls = selAV(ctx), total = 0;
            if (!Ls.length) { return fail('noSel'); }
            for (var l = 0; l < Ls.length; l++) {
                var L = Ls[l], props = def.props ? def.props(L) : rigPropsOf(L, def), paths = [], k;
                if (!props.length) { continue; }
                for (k = 0; k < props.length; k++) { paths.push(propPath(props[k])); }
                if (!hasHeader(L, def)) { makeControls(L, def, p, null); } else { setControls(L, def, p); }
                for (k = 0; k < paths.length; k++) {
                    var P = paths[k] ? fromPath(L, paths[k]) : null;
                    if (P && setBlock(P, def.id, def.pri, def.block(P))) { total++; }
                }
                if (def.after) { def.after(L, p); }
            }
            if (!total) { return fail(def.none || 'noKeys'); }
            return ok(total);
        };
        def.remove = function (L) {
            var id = def.id;
            forEachProp(L, function (P) { if (hasBlock(P, id)) { removeBlock(P, id); } });
            removeControls(L, def);
        };
        T(def);
    }
    function keyedNumeric(P) { return numericProp(P) && P.numKeys >= 2; }

    // ---------------- Maths Curves: elastic, bounce, back, spring and steps between keys ----------------
    var MATH_CURVES = ['elasticOut', 'elasticIn', 'elasticInOut', 'bounceOut', 'bounceIn', 'bounceInOut', 'backOut', 'backIn', 'backInOut', 'spring', 'steps', 'smoother'];
    var X_MATH = [
        'function sfEl(x, n, am) { var w = (2 * n + 0.5) * Math.PI, A = 0.02 + 0.5 * am, d = -Math.log(A) * w / Math.PI; return 1 - Math.exp(-d * x) * Math.cos(w * x); }',
        'function sfBo(x, n, am) {',
        '  var r = 0.25 + 0.6 * am, s = 0, k;',
        '  for (k = 1; k <= n; k++) { s += Math.pow(r, k); }',
        '  var T0 = 1 / (1 + 2 * s), g = 2 / (T0 * T0);',
        '  if (x < T0) { return (x / T0) * (x / T0); }',
        '  var tc = T0;',
        '  for (k = 1; k <= n; k++) {',
        '    var dk = 2 * T0 * Math.pow(r, k);',
        '    if (x < tc + dk) { var tau = x - tc, vk = Math.pow(r, k) * 2 / T0; return 1 - (vk * tau - g * tau * tau / 2); }',
        '    tc += dk;',
        '  }',
        '  return 1;',
        '}',
        'function sfSp(x, n, am) { var w = Math.PI * (n + 0.5), z = 0.06 + 0.5 * (1 - am), d = z * w;',
        '  function h(u) { return 1 - Math.exp(-d * u) * (Math.cos(w * u) + (d / w) * Math.sin(w * u)); }',
        '  return h(x) / h(1); }',
        'function sfMath(u, ty, am, n) {',
        '  var s = 3.4 * am, s2 = s * 1.525;',
        '  if (ty == 1) { return sfEl(u, n, am); }',
        '  if (ty == 2) { return 1 - sfEl(1 - u, n, am); }',
        '  if (ty == 3) { return u < 0.5 ? (1 - sfEl(1 - 2 * u, n, am)) / 2 : (1 + sfEl(2 * u - 1, n, am)) / 2; }',
        '  if (ty == 4) { return sfBo(u, n, am); }',
        '  if (ty == 5) { return 1 - sfBo(1 - u, n, am); }',
        '  if (ty == 6) { return u < 0.5 ? (1 - sfBo(1 - 2 * u, n, am)) / 2 : (1 + sfBo(2 * u - 1, n, am)) / 2; }',
        '  if (ty == 7) { var q = u - 1; return 1 + (s + 1) * q * q * q + s * q * q; }',
        '  if (ty == 8) { return (s + 1) * u * u * u - s * u * u; }',
        '  if (ty == 9) { var q2 = 2 * u; if (q2 < 1) { return q2 * q2 * ((s2 + 1) * q2 - s2) / 2; } q2 -= 2; return (q2 * q2 * ((s2 + 1) * q2 + s2) + 2) / 2; }',
        '  if (ty == 10) { return sfSp(u, n, am); }',
        '  if (ty == 11) { return Math.min(Math.floor(u * n + 1e-6) / n, 1); }',
        '  return u * u * u * (u * (6 * u - 15) + 10);',
        '}'].join('\n');
    propRig({
        id: 'mathEase', title: 'Math Curves', prefix: 'Math Curves - ', motion: true, pri: 2,
        controls: [
            ['curve', 'dd', 'Curve', { items: ['Elastic Out', 'Elastic In', 'Elastic In-Out', 'Bounce Out', 'Bounce In', 'Bounce In-Out', 'Back Out', 'Back In', 'Back In-Out', 'Spring', 'Steps', 'Smoother Step'], values: MATH_CURVES }, 'elasticOut'],
            ['amount', 'sl', 'Strength', { min: 0, max: 100 }, 45],
            ['count', 'sl', 'Count', { min: 1, max: 12 }, 3],
            ['segments', 'dd', 'Segments', { items: ['Every Segment', 'First Segment', 'Last Segment'], values: ['all', 'first', 'last'] }, 'all']
        ],
        accepts: keyedNumeric,
        block: function () {
            return ['sf = (function (v) {', X_VEC, X_MATH,
                'if (' + fx(HDR + 'Math Curves') + ' == 0 || numKeys < 2) { return v; }',
                X_KEYN,
                'if (sfN < 1 || sfN >= numKeys) { return v; }',
                'var sfG = Math.round(' + fx('Math Curves - Segments') + ');',
                'if ((sfG == 2 && sfN != 1) || (sfG == 3 && sfN != numKeys - 1)) { return v; }',
                'var sfK0 = key(sfN), sfK1 = key(sfN + 1), sfD = sfK1.time - sfK0.time;',
                'if (sfD <= 0) { return v; }',
                'var sfF = sfMath((time - sfK0.time) / sfD, Math.round(' + fx('Math Curves - Curve') + '), clamp(' + fx('Math Curves - Strength') + ', 0, 100) / 100, Math.max(Math.round(' + fx('Math Curves - Count') + '), 1));',
                'var sfT = sfA(sfK0.value, sfMu(sfS(sfK1.value, sfK0.value), sfF));',
                'return sfA(v, sfS(sfT, value));',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Overshoot: inertia that rings past every key ----------------
    // drive 'move' uses the move's average speed (works with eased keys), 'arrival' the speed at the key
    var X_DRIVE = 'function sfDrive(n, md) { if (md == 2) { return velocityAtTime(key(n).time - thisComp.frameDuration / 10); } var d = key(n).time - key(n - 1).time; return d > 0 ? sfMu(sfS(key(n).value, key(n - 1).value), 1 / d) : sfMu(key(n).value, 0); }';
    propRig({
        id: 'overshoot', title: 'Overshoot', prefix: 'Overshoot - ', motion: true, pri: 6,
        controls: [
            ['amount', 'sl', 'Amount', { min: 0, max: 200 }, 50],
            ['freq', 'sl', 'Frequency', { min: 0.2, max: 10 }, 2.5],
            ['decay', 'sl', 'Decay', { min: 0.2, max: 20 }, 6],
            ['drive', 'dd', 'Drive', { items: ['Move Speed', 'Arrival Speed'], values: ['move', 'arrival'] }, 'move'],
            ['keys', 'dd', 'Keys', { items: ['Every Key', 'Last Key'], values: ['every', 'last'] }, 'every']
        ],
        accepts: keyedNumeric,
        block: function () {
            return ['sf = (function (v) {', X_VEC, X_DRIVE,
                'if (' + fx(HDR + 'Overshoot') + ' == 0 || numKeys < 2) { return v; }',
                X_KEYN,
                'if (sfN < 2 || (Math.round(' + fx('Overshoot - Keys') + ') == 2 && sfN != numKeys)) { return v; }',
                'var sfT = time - key(sfN).time, sfW = Math.max(' + fx('Overshoot - Frequency') + ', 0.05) * Math.PI * 2;',
                'var sfV = sfDrive(sfN, Math.round(' + fx('Overshoot - Drive') + '));',
                'var sfK = (' + fx('Overshoot - Amount') + ' / 1000) * Math.sin(sfW * sfT) / Math.exp(Math.max(' + fx('Overshoot - Decay') + ', 0.05) * sfT);',
                'return sfA(v, sfMu(sfV, sfK));',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Key Bounce: the value rebounds off its key like a ball off the floor ----------------
    propRig({
        id: 'bounceKeys', title: 'Key Bounce', prefix: 'Key Bounce - ', motion: true, pri: 6.5,
        controls: [
            ['elasticity', 'sl', 'Elasticity', { min: 0, max: 95 }, 55],
            ['time', 'sl', 'First Bounce', { min: 0.05, max: 2 }, 0.3],
            ['bounces', 'sl', 'Bounces', { min: 1, max: 12 }, 3],
            ['drive', 'dd', 'Drive', { items: ['Move Speed', 'Arrival Speed'], values: ['move', 'arrival'] }, 'move'],
            ['keys', 'dd', 'Keys', { items: ['Every Key', 'Last Key'], values: ['every', 'last'] }, 'every']
        ],
        accepts: keyedNumeric,
        block: function () {
            return ['sf = (function (v) {', X_VEC, X_DRIVE,
                'if (' + fx(HDR + 'Key Bounce') + ' == 0 || numKeys < 2) { return v; }',
                X_KEYN,
                'if (sfN < 2 || (Math.round(' + fx('Key Bounce - Keys') + ') == 2 && sfN != numKeys)) { return v; }',
                'var sfV = sfDrive(sfN, Math.round(' + fx('Key Bounce - Drive') + ')), sfSp = sfLen(sfV);',
                'if (!(sfSp > 0)) { return v; }',
                'var sfE = clamp(' + fx('Key Bounce - Elasticity') + ', 0, 95) / 100, sfT1 = Math.max(' + fx('Key Bounce - First Bounce') + ', 0.02);',
                'var sfNb = Math.max(Math.round(' + fx('Key Bounce - Bounces') + '), 1), sfH = sfSp * sfE, sfG = 2 * sfH / sfT1;',
                'var sfT = time - key(sfN).time, sfC = 0, sfDu = sfT1, sfI = 1;',
                'while (sfT > sfC + sfDu && sfI < sfNb) { sfC += sfDu; sfH *= sfE; sfDu *= sfE; sfI++; }',
                'if (sfT > sfC + sfDu || sfH <= 0) { return v; }',
                'var sfX = sfT - sfC, sfOff = sfX * (sfH - sfG * sfX / 2);',
                'return sfS(v, sfMu(sfV, sfOff / sfSp));',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Elastic End: the move runs past its key by a share of its length and settles, or rebounds ----------------
    // Strength is a share of the move into the key: 20 means a fifth of the way past it, whatever the property
    // and however the keys are eased. Overshoot and Key Bounce above start at the key from the speed the value
    // arrives with, so keys that ease in (and arrive at no speed) gave them little, or a jolt. Here the move into
    // the key is taken over where it is fastest: from there the value keeps its momentum (it may speed up or
    // slow down smoothly, at most by 60%) and passes the key; Elastic then swings past it by Strength and settles
    // in half-swings that shrink by Decay, Bounce rebounds off it in arcs that get lower and quicker. It rests
    // Duration after it reaches the key. On the Key plays the move faster, so that it rests on the key itself.
    // A jump into a key (a hold) is left alone. The first swing is as quick as the momentum allows (a value that
    // arrives slowly cannot swing far fast), the swings after it share the rest of Duration. Nothing in the
    // settle moves faster than three times the move itself, or it would jump from frame to frame: a Duration too
    // short for the Strength takes longer instead, at most a move and a half longer, and the last (smallest)
    // swings that still do not fit are left out.
    propRig({
        id: 'elasticEnd', title: 'Elastic End', prefix: 'Elastic End - ', motion: true, pri: 6.7,
        controls: [
            ['style', 'dd', 'Style', { items: ['Elastic', 'Bounce'], values: ['elastic', 'bounce'] }, 'elastic'],
            ['strength', 'sl', 'Strength', { min: 0, max: 100 }, 20],
            ['swings', 'sl', 'Swings', { min: 1, max: 10 }, 2],
            ['duration', 'sl', 'Duration', { min: 0.1, max: 4 }, 0.8],
            ['decay', 'sl', 'Decay', { min: 0, max: 100 }, 50],
            ['timing', 'dd', 'Timing', { items: ['After the Key', 'On the Key'], values: ['after', 'on'] }, 'after'],
            ['keys', 'dd', 'Keys', { items: ['Every Key', 'Last Key'], values: ['every', 'last'] }, 'last']
        ],
        accepts: keyedNumeric,
        block: function () {
            return ['sf = (function (v) {', X_VEC,
                'if (' + fx(HDR + 'Elastic End') + ' == 0 || numKeys < 2) { return v; }',
                'function sfDot(a, b) { return (typeof a == "number") ? a * b : dot(a, b); }',
                'var sfTy = Math.round(' + fx('Elastic End - Style') + '), sfP0 = clamp(' + fx('Elastic End - Strength') + ', 0, 200) / 100;',
                'var sfNs = clamp(Math.round(' + fx('Elastic End - Swings') + '), 1, 20), sfDu = Math.max(' + fx('Elastic End - Duration') + ', 0.02);',
                'var sfDd = 1 - clamp(' + fx('Elastic End - Decay') + ', 0, 100) / 100, sfOn = Math.round(' + fx('Elastic End - Timing') + ') == 2;',
                'if (!(sfP0 > 0)) { return v; }',
                // what key k changes at time t: null for nothing
                'function sfEnd(k, t) {',
                '  var t0 = key(k - 1).time, t1 = key(k).time, dT = t1 - t0, Dd = sfDu;',
                '  if (!(dT > 0)) { return null; }',
                '  var B = key(k).value, L = sfLen(sfS(B, key(k - 1).value));',
                '  if (!(L > 1e-6)) { return null; }',
                '  if (sfOn ? t < t0 : t < t0 + 0.2 * dT) { return null; }',
                '  if (t > t1 + sfDu + 2 * dT) { return null; }',
                '  if (sfOn) { Dd = Math.min(sfDu, 0.6 * dT); }',
                '  var e = Math.min(thisComp.frameDuration / 4, dT / 40);',
                '  if (sfLen(sfS(B, valueAtTime(t1 - e))) > 0.5 * L) { return null; }',
                // the direction it arrives in, and where along it the keys move fastest (the later of near ties)
                '  var dir = sfS(B, valueAtTime(t1 - 0.1 * dT)), dl = sfLen(dir), i, j = 0, sp = -1, a0 = t0 + 0.2 * dT, st = 0.55 * dT / 12, p0, p1, sv = [], dn, dj = 0;',
                '  if (!(dl > L * 1e-4)) { dir = sfS(B, key(k - 1).value); dl = L; }',
                '  dir = sfMu(dir, 1 / dl);',
                '  p0 = sfDot(valueAtTime(a0), dir);',
                '  for (i = 0; i < 12; i++) { p1 = sfDot(valueAtTime(a0 + (i + 1) * st), dir); sv.push(p1 - p0); if (p1 - p0 >= 0.995 * sp) { sp = Math.max(sp, p1 - p0); j = i; } p0 = p1; }',
                // the top of the speed between the samples (a parabola through three), for a seamless start
                '  if (j > 0 && j < 11) { dn = sv[j - 1] - 2 * sv[j] + sv[j + 1]; if (dn < -1e-9 * L) { dj = clamp(0.5 * (sv[j - 1] - sv[j + 1]) / dn, -0.5, 0.5); } }',
                '  var ts = a0 + (j + 0.5 + dj) * st, mu = (ts - t0) / dT;',
                '  var us = sfDot(sfS(valueAtTime(ts), B), dir), ws = sfDot(sfS(valueAtTime(ts + e), valueAtTime(ts - e)), dir) / (2 * e);',
                '  if (!(us < -1e-4 * L)) { return null; }',
                '  ws = Math.max(ws, 0.05 * L / dT);',
                '  var P = sfP0 * L, q = Math.sqrt(sfDd), tpN = Dd / (2 * sfNs + 1), lam = dT, g, lo, hi, it;',
                // the longest the settle may take (Sx) and its first swing (Tx): after the key, a move and a half more
                // than Duration; on the key, 60% of the move, so that the move into the key runs at most about 2.5
                // times faster to make room for it
                '  var Sx = sfOn ? 0.6 * dT : Dd + 1.5 * dT, Tx = sfOn ? 0.6 * Sx : 0.6 * (Dd + dT);',
                // the approach when the move into the key takes lm seconds: its speed w where it is fastest, the speed m
                // it reaches the key with, the first swing's time tp (the first bounce's T1), the other swings' time hh,
                // the ramp's time Ta, when it reaches the key, and how long it settles. Nothing in the settle moves faster
                // than three times the keys' own speed (V): a settle too short for that takes longer instead, up to Sx,
                // and the swings that still do not fit are left out (the last ones, the smallest)
                '  function geo(lm) {',
                '    var w = ws * dT / lm, V = 3 * ws, m, tp = 0, T1 = 0, hh = 0, S, nn, Tq, hm;',
                '    if (sfTy == 2) {',
                '      for (nn = sfNs; nn >= 1; nn--) {',
                '        Tq = (q < 0.999999) ? (1 - q) / (1 - Math.pow(q, nn)) : 1 / nn;',
                '        T1 = Math.max(4 * P / V, Dd * Tq); if (nn == 1 || T1 / Tq <= Sx) { break; }',
                '      }',
                '      T1 = Math.min(T1, Sx * Tq); m = clamp(4 * P / T1, w, Math.min(1.6 * w, Math.max(w, V))); S = T1 / Tq;',
                '    } else {',
                '      m = clamp(Math.PI * P / (2 * tpN), 0.6 * w, 1.6 * w); tp = Math.PI * P / (2 * m);',
                '      if (tp > 0.6 * Dd) { tp = 0.6 * Dd; m = Math.PI * P / (2 * tp); }',
                '      if (m > V) { tp = Math.min(Math.PI * P / (2 * V), Tx); m = Math.PI * P / (2 * tp); }',
                '      hm = Math.PI * P / (2 * Math.max(V, m));',
                '      for (nn = sfNs; nn >= 1; nn--) {',
                '        hh = Math.max((Math.max(Dd, tp / 0.6) - tp) / nn, hm * (nn > 1 ? 1 + sfDd : 1)); if (nn == 1 || tp + nn * hh <= Sx) { break; }',
                '      }',
                '      hh = Math.min(hh, (Sx - tp) / nn); S = tp + nn * hh;',
                '    }',
                '    var Ta = -2 * us / (w + m);',
                '    return { w: w, m: m, tp: tp, T1: T1, hh: hh, n: nn, Ta: Ta, tc: t0 + mu * lm + Ta, S: S };',
                '  }',
                // on the key: the move into it runs faster, so that the settle ends on the key
                '  g = geo(dT);',
                '  if (sfOn && g.tc + g.S > t1) {',
                '    lo = 0.02 * dT; hi = dT;',
                '    for (it = 0; it < 30; it++) { lam = (lo + hi) / 2; g = geo(lam); if (g.tc + g.S > t1) { hi = lam; } else { lo = lam; } }',
                '    lam = lo; g = geo(lam);',
                '  }',
                '  function base(x) { return (lam >= dT || x <= t0) ? valueAtTime(x) : (x >= t0 + lam ? B : valueAtTime(t0 + (x - t0) * dT / lam)); }',
                '  var tsl = t0 + mu * lam, x = t - g.tc, y = 0, nw, bt, pr, a, s3, c, Ti, Hi, hh, z, n, Ei, Ej;',
                '  if (t < tsl) { return sfOn ? sfS(base(t), value) : null; }',
                '  if (x < 0) {',
                '    a = (t - tsl) / g.Ta; s3 = a * a * (3 - 2 * a);',
                '    y = us + g.Ta * (g.w * a + (g.m - g.w) * (a * a * a - a * a * a * a / 2));',
                '    bt = (!sfOn && t >= t1) ? B : base(t);',
                '    pr = sfS(bt, B); pr = sfS(pr, sfMu(dir, sfDot(pr, dir)));',
                '    nw = sfA(sfA(B, sfMu(dir, y)), sfMu(pr, 1 - s3));',
                '  } else {',
                '    if (x > g.S) { if (t >= t1) { return null; } y = 0; }',
                '    else if (sfTy == 2) {',
                '      c = 0; Ti = g.T1; Hi = P;',
                '      for (i = 0; i < g.n && Ti > 1e-6; i++) { if (x < c + Ti) { y = -4 * Hi * (x - c) * (Ti - x + c) / (Ti * Ti); break; } c += Ti; Ti *= q; Hi *= sfDd; }',
                '    } else if (x < g.tp) { y = P * Math.sin(Math.PI * x / (2 * g.tp)); }',
                '    else {',
                '      hh = g.hh; z = x - g.tp; n = Math.floor(z / hh);',
                '      if (n < g.n) { Ei = P * Math.pow(-sfDd, n); Ej = (n + 1 < g.n) ? P * Math.pow(-sfDd, n + 1) : 0; y = Ei + (Ej - Ei) * (1 - Math.cos(Math.PI * (z - n * hh) / hh)) / 2; }',
                '    }',
                '    nw = sfA(B, sfMu(dir, y));',
                '  }',
                '  return (t >= t1) ? sfS(nw, B) : sfS(nw, value);',
                '}',
                X_KEYN,
                'var sfR = v, sfK, sfC, sfLo = Math.max(2, sfN - 8), sfHi = Math.min(numKeys, sfN + 1);',
                'if (Math.round(' + fx('Elastic End - Keys') + ') == 2) { sfLo = (sfN >= numKeys - 1) ? numKeys : 0; sfHi = sfLo; }',
                'for (sfK = sfLo; sfK >= 2 && sfK <= sfHi; sfK++) { sfC = sfEnd(sfK, time); if (sfC !== null) { sfR = sfA(sfR, sfC); } }',
                'return sfR;',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Spring: the value chases its keys through a damped spring ----------------
    propRig({
        id: 'springKeys', title: 'Spring', prefix: 'Spring - ', motion: true, pri: 7,
        controls: [
            ['freq', 'sl', 'Speed', { min: 0.3, max: 8 }, 2.2],
            ['bounce', 'sl', 'Bounciness', { min: 0, max: 100 }, 45]
        ],
        accepts: keyedNumeric,
        block: function () {
            return ['sf = (function (v) {', X_VEC,
                'if (' + fx(HDR + 'Spring') + ' == 0 || numKeys < 2 || time <= key(1).time) { return v; }',
                'var sfW = Math.max(' + fx('Spring - Speed') + ', 0.05) * Math.PI * 2, sfZ = 1 - 0.97 * clamp(' + fx('Spring - Bounciness') + ', 0, 100) / 100;',
                'var sfK = sfW * sfW, sfDm = 2 * sfZ * sfW, sfM = clamp(5 / (sfZ * sfW), 0.5, 8);',
                'var sfT0 = Math.max(key(1).time, time - sfM), sfSt = Math.min(Math.max(Math.ceil((time - sfT0) / (thisComp.frameDuration / 4)), 1), 1500);',
                'var sfH = (time - sfT0) / sfSt, sfX = valueAtTime(sfT0), sfV = sfMu(sfX, 0);',
                'for (var sfI = 1; sfI <= sfSt; sfI++) {',
                '  var sfAc = sfS(sfMu(sfS(valueAtTime(sfT0 + sfI * sfH), sfX), sfK), sfMu(sfV, sfDm));',
                '  sfV = sfA(sfV, sfMu(sfAc, sfH));',
                '  sfX = sfA(sfX, sfMu(sfV, sfH));',
                '}',
                'return sfA(v, sfS(sfX, value));',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Squash & Stretch: Scale follows the layer's own speed ----------------
    propRig({
        id: 'squashStretch', title: 'Squash Stretch', prefix: 'Squash - ', motion: true, pri: 8,
        controls: [
            ['stretch', 'sl', 'Stretch', { min: 0, max: 100 }, 30],
            ['impact', 'sl', 'Impact Squash', { min: 0, max: 100 }, 40],
            ['speed', 'sl', 'Full Stretch Speed', { min: 50, max: 6000 }, 1500]
        ],
        accepts: function (P) { return P.matchName === 'ADBE Scale'; },
        props: function (L) { var S = tr(L).property('ADBE Scale'); return (S && canBlock(S)) ? [S] : []; },
        none: 'noSel',
        after: function (L) {
            var busy = false;
            try {
                var ts = posTargets(L);
                for (var i = 0; i < ts.length; i++) { if (ts[i].prop.numKeys > 1 || (ts[i].prop.expressionEnabled && trim(ts[i].prop.expression) !== '')) { busy = true; } }
            } catch (e) { busy = true; }
            if (!busy) { lastWarn.push('noMotion'); }
        },
        block: function () {
            return ['sf = (function (v) {',
                'if (' + fx(HDR + 'Squash Stretch') + ' == 0) { return v; }',
                'var sfP = transform.position, sfFd = thisComp.frameDuration;',
                'function sfVel(t) { var a = sfP.valueAtTime(t + sfFd / 2), b = sfP.valueAtTime(t - sfFd / 2); return [(a[0] - b[0]) / sfFd, (a[1] - b[1]) / sfFd]; }',
                'var sfAm = ' + fx('Squash - Stretch') + ' / 100, sfIm = ' + fx('Squash - Impact Squash') + ' / 100, sfRef = Math.max(' + fx('Squash - Full Stretch Speed') + ', 1);',
                'var sfVn = sfVel(time);',
                'var sfX = 1 + sfAm * Math.min(Math.abs(sfVn[0]) / sfRef, 1.5), sfY = 1 + sfAm * Math.min(Math.abs(sfVn[1]) / sfRef, 1.5);',
                'if (sfIm > 0) {',
                '  var sfBx = 0, sfBy = 0, sfBest = 0;',
                '  for (var sfJ = 1; sfJ <= 8; sfJ++) {',
                '    var sfVp = sfVel(time - sfJ * sfFd), sfWg = Math.exp(-sfJ / 3);',
                '    var sfDx = Math.max(Math.abs(sfVp[0]) - Math.abs(sfVn[0]), 0) / sfRef * sfWg, sfDy = Math.max(Math.abs(sfVp[1]) - Math.abs(sfVn[1]), 0) / sfRef * sfWg;',
                '    if (sfDx + sfDy > sfBest) { sfBest = sfDx + sfDy; sfBx = sfDx; sfBy = sfDy; }',
                '  }',
                '  sfBx = Math.min(sfBx, 1.5); sfBy = Math.min(sfBy, 1.5);',
                '  sfX = sfX / (1 + sfIm * sfBx) * (1 + sfIm * sfBy); sfY = sfY / (1 + sfIm * sfBy) * (1 + sfIm * sfBx);',
                '}',
                'var sfQ = Math.sqrt(sfX * sfY); sfX /= sfQ; sfY /= sfQ;',
                'return (v.length > 2) ? [v[0] * sfX, v[1] * sfY, v[2]] : [v[0] * sfX, v[1] * sfY];',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Stop Motion: keyed animation on a lower frame rate, with a hand-made wobble ----------------
    propRig({
        id: 'stopMotion', title: 'Stop Motion', prefix: 'Stop Motion - ', pri: 9,
        controls: [
            ['fps', 'sl', 'Frame Rate', { min: 1, max: 30 }, 8],
            ['wobble', 'sl', 'Wobble', { min: 0, max: 100 }, 0]
        ],
        accepts: function (P) { return numericProp(P) && P.numKeys >= 2; },
        block: function () {
            return ['sf = (function (v) {', X_VEC,
                'if (' + fx(HDR + 'Stop Motion') + ' == 0) { return v; }',
                'var sfF = Math.max(' + fx('Stop Motion - Frame Rate') + ', 0.5), sfSt = Math.floor(time * sfF + 1e-4);',
                'var sfHd = valueAtTime(sfSt / sfF), sfR = sfA(v, sfS(sfHd, value)), sfWb = ' + fx('Stop Motion - Wobble') + ' / 100;',
                'if (sfWb > 0) {',
                '  var sfJ = sfWb * 0.5 * sfLen(sfS(sfHd, valueAtTime((sfSt - 1) / sfF)));',
                '  seedRandom(sfSt, true);',
                '  if (typeof sfR == "number") { sfR += random(-sfJ, sfJ); }',
                '  else { var sfO = []; for (var sfI = 0; sfI < sfR.length; sfI++) { sfO.push(sfI < 3 ? random(-sfJ, sfJ) : 0); } sfR = add(sfR, sfO); }',
                '}',
                'return sfR;',
                '})(sf);'].join('\n');
        }
    });

    // ---------------- Time Stretch: keys closer together or further apart ----------------
    function keySpan(sets) {
        var lo = Infinity, hi = -Infinity;
        for (var i = 0; i < sets.length; i++) {
            var P = sets[i].P, ks = sets[i].keys;
            lo = Math.min(lo, P.keyTime(ks[0])); hi = Math.max(hi, P.keyTime(ks[ks.length - 1]));
        }
        return [lo, hi];
    }
    T({
        id: 'retime', title: 'Time Stretch', prefix: 'Time Stretch - ', action: true,
        controls: [
            ['amount', 'sl', 'Duration', { min: 10, max: 400 }, 50],
            ['pivot', 'dd', 'Pivot', { items: ['First Key', 'Last Key', 'Playhead', 'Center'], values: ['first', 'last', 'playhead', 'center'] }, 'first'],
            ['ripple', 'cb', 'Move Later Keys', null, true],
            ['snap', 'cb', 'Snap To Frames', null, true]
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 2);
            if (!sets.length) { return fail(keysPicked(ctx) ? 'needTwoKeys' : 'noKeys'); }
            var f = clampN(num(p.amount, 50), 1, 2000) / 100, fd = frameDur(ctx, p), sp = keySpan(sets);
            var tp = p.pivot === 'last' ? sp[1] : (p.pivot === 'playhead' ? ctx.comp.time : (p.pivot === 'center' ? (sp[0] + sp[1]) / 2 : sp[0]));
            var ripple = !(p.ripple === false || p.ripple === 0), n = 0;
            for (var s = 0; s < sets.length; s++) {
                var P = sets[s].P, ks = sets[s].keys, a = P.keyTime(ks[0]), b = P.keyTime(ks[ks.length - 1]);
                var na = tp + (a - tp) * f, nb = tp + (b - tp) * f;
                kMove(P, ks, function (d, picked) {
                    if (picked) { return tp + (d.t - tp) * f; }
                    if (!ripple) { return null; }
                    if (d.t > b + 1e-6) { return d.t + (nb - b); }
                    if (d.t < a - 1e-6) { return d.t + (na - a); }
                    return null;
                }, { fd: fd });
                n += ks.length;
            }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });

    // ---------------- Reverse Keys: the selected keys play backwards ----------------
    T({
        id: 'reverseKeys', title: 'Reverse Keys', prefix: 'Reverse - ', action: true, controls: [],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 2);
            if (!sets.length) { return fail(keysPicked(ctx) ? 'needTwoKeys' : 'noKeys'); }
            var n = 0;
            for (var s = 0; s < sets.length; s++) {
                var P = sets[s].P, ks = sets[s].keys, a = P.keyTime(ks[0]), b = P.keyTime(ks[ks.length - 1]), sg = signedEase(P);
                kMove(P, ks, function (d, picked) { return picked ? a + b - d.t : null; }, { each: function (d) { kFlip(d, sg); } });
                n += ks.length;
            }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });

    // ---------------- Go & Back: the selected keys play forward, hold, then return ----------------
    T({
        id: 'mirrorKeys', title: 'Go And Back', prefix: 'Go Back - ', action: true,
        controls: [
            ['hold', 'sl', 'Hold', { min: 0, max: 240 }, 15],
            ['push', 'cb', 'Move Later Keys', null, true]
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 2);
            if (!sets.length) { return fail(keysPicked(ctx) ? 'needTwoKeys' : 'noKeys'); }
            var fd = ctx.comp.frameDuration, hold = Math.max(Math.round(num(p.hold, 15)), 0) * fd, push = !(p.push === false || p.push === 0), n = 0;
            for (var s = 0; s < sets.length; s++) {
                var P = sets[s].P, ks = sets[s].keys, t1 = P.keyTime(ks[0]), tm = P.keyTime(ks[ks.length - 1]), span = tm - t1, sg = signedEase(P);
                var lastIdx = ks[ks.length - 1];
                kMove(P, ks, function (d, picked) { return (!picked && push && d.t > tm + 1e-6) ? d.t + span + hold : null; }, {
                    fd: fd,
                    extra: function (all) {
                        var out = [], i, km = null, picks = [];
                        for (i = 0; i < all.length; i++) { if (all[i].picked) { picks.push(all[i]); } if (all[i].idx === lastIdx) { km = all[i]; } }
                        if (!km) { return out; }
                        if (hold > 0) {
                            var c0 = kFlip(kClone(km), sg);
                            c0.t = tm + hold; c0.idx = null; c0.sel = false;
                            km.ot = KeyframeInterpolationType.HOLD;
                            out.push(c0);
                        } else {
                            // the turn: leave the last key the way it arrived, mirrored
                            km.ot = km.it; km.oe = copyEase(km.ie); if (sg) { negEase(km.oe); }
                            km.os = km.is;
                        }
                        for (i = picks.length - 2; i >= 0; i--) {
                            var c = kFlip(kClone(picks[i]), sg);
                            c.t = tm + hold + (tm - picks[i].t0); c.idx = null; c.sel = false;
                            out.push(c);
                        }
                        km.moved = true;
                        return out;
                    }
                });
                n += ks.length;
            }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });

    // ---------------- Stagger Keys: each layer's keys start a little later ----------------
    // a small seed starts this generator on small numbers (seed 7: 0.00006, 0.052, 0.045...), so Randomize Keys
    // moved every layer by the same -4 frames (self check 10): the first numbers are thrown away
    function rng(seed) {
        var s = (Math.floor(Math.abs(num(seed, 1))) % 2147483646) + 1, i;
        var next = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
        for (i = 0; i < 12; i++) { next(); }
        return next;
    }
    function groupByLayer(sets) {
        var out = [], i, j;
        for (i = 0; i < sets.length; i++) {
            var g = null;
            for (j = 0; j < out.length; j++) { if (out[j].L.index === sets[i].L.index) { g = out[j]; } }
            if (!g) { g = { L: sets[i].L, sets: [] }; out.push(g); }
            g.sets.push(sets[i]);
        }
        return out;
    }
    T({
        id: 'staggerKeys', title: 'Stagger Keys', prefix: 'Stagger - ', action: true,
        controls: [
            ['offset', 'sl', 'Offset', { min: -60, max: 60 }, 4],
            ['order', 'dd', 'Order', { items: ['Selection', 'Top To Bottom', 'Bottom To Top', 'Center Out', 'Random'], values: ['sel', 'top', 'bottom', 'center', 'random'] }, 'sel'],
            ['what', 'dd', 'Keys', { items: ['All Keys', 'Selected Keys'], values: ['all', 'sel'] }, 'all'],
            ['spacing', 'dd', 'Spacing', { items: ['Even', 'Ease In', 'Ease Out'], values: ['even', 'in', 'out'] }, 'even'],
            ['seed', 'sl', 'Seed', { min: 0, max: 999 }, 7],
            ['snap', 'cb', 'Snap To Frames', null, true]
        ],
        apply: function (ctx, p) {
            var onlySel = p.what === 'sel', sets = keySets(ctx, onlySel ? 'sel' : 'all', 1), units = groupByLayer(sets), i;
            // one layer: its properties take turns instead
            if (units.length === 1 && units[0].sets.length > 1) { units = []; for (i = 0; i < sets.length; i++) { units.push({ L: sets[i].L, sets: [sets[i]], pi: i }); } }
            if (units.length < 2) { return fail(sets.length ? 'needTwo' : 'noKeys'); }
            var n = units.length, ord = [], fd = ctx.comp.frameDuration, step = num(p.offset, 4) * fd, R = rng(p.seed);
            for (i = 0; i < n; i++) { ord.push({ u: units[i], k: i, r: R() }); }
            if (p.order === 'top' || p.order === 'bottom') {
                var up = p.order === 'top' ? 1 : -1;
                ord.sort(function (a, b) { var d = (a.u.L.index - b.u.L.index) * up; return d !== 0 ? d : a.k - b.k; });
            } else if (p.order === 'random') { ord.sort(function (a, b) { return a.r - b.r; }); }
            var mid = (n - 1) / 2, moved = 0;
            for (i = 0; i < n; i++) {
                var rank = p.order === 'center' ? Math.abs(ord[i].k - mid) * 2 : i, u = n > 1 ? rank / (n - 1) : 0;
                if (p.spacing === 'in') { u = u * u; } else if (p.spacing === 'out') { u = 1 - (1 - u) * (1 - u); }
                var delta = step * (n - 1) * u;
                if (Math.abs(delta) < 1e-9) { continue; }
                for (var s = 0; s < ord[i].u.sets.length; s++) {
                    var S = ord[i].u.sets[s];
                    kMove(S.P, S.keys, function (d, picked) { return picked ? d.t + delta : null; }, { fd: frameDur(ctx, p) });
                    moved += S.keys.length;
                }
            }
            return ok(n, { keys: moved });
        },
        remove: function () {}
    });

    // ---------------- Align Keys: the selected keys line up with the playhead or the layer's ends ----------------
    T({
        id: 'alignKeys', title: 'Align Keys', prefix: 'Align - ', action: true,
        controls: [
            ['to', 'dd', 'Align To', { items: ['Playhead', 'Layer In Point', 'Layer Out Point', 'Comp Start'], values: ['playhead', 'in', 'out', 'zero'] }, 'playhead'],
            ['edge', 'dd', 'Key', { items: ['First Selected Key', 'Last Selected Key'], values: ['first', 'last'] }, 'first'],
            ['together', 'cb', 'Keep Relative Timing', null, true],
            ['snap', 'cb', 'Snap To Frames', null, true]
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 1);
            if (!sets.length) { return fail('noKeys'); }
            var groups = groupByLayer(sets), last = p.edge === 'last', together = !(p.together === false || p.together === 0), n = 0;
            for (var g = 0; g < groups.length; g++) {
                var L = groups[g].L, target = ctx.comp.time;
                if (p.to === 'in') { target = L.inPoint; } else if (p.to === 'out') { target = L.outPoint; } else if (p.to === 'zero') { target = 0; }
                var sp = keySpan(groups[g].sets);
                for (var s = 0; s < groups[g].sets.length; s++) {
                    var S = groups[g].sets[s], own = keySpan([S]);
                    var from = together ? (last ? sp[1] : sp[0]) : (last ? own[1] : own[0]), delta = target - from;
                    if (Math.abs(delta) < 1e-9) { continue; }
                    kMove(S.P, S.keys, function (d, picked) { return picked ? d.t + delta : null; }, { fd: frameDur(ctx, p) });
                    n += S.keys.length;
                }
            }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });

    // ---------------- Randomize Keys: organic timing and values ----------------
    T({
        id: 'randomKeys', title: 'Randomize Keys', prefix: 'Randomize - ', action: true,
        controls: [
            ['time', 'sl', 'Time Jitter', { min: 0, max: 30 }, 4],
            ['value', 'sl', 'Value Jitter', { min: 0, max: 50 }, 0],
            ['mode', 'dd', 'Timing', { items: ['Per Layer', 'Per Key'], values: ['layer', 'key'] }, 'layer'],
            ['seed', 'sl', 'Seed', { min: 0, max: 999 }, 7],
            ['snap', 'cb', 'Snap To Frames', null, true]
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 1);
            if (!sets.length) { sets = keySets(ctx, 'all', 1); }
            if (!sets.length) { return fail('noKeys'); }
            var R = rng(p.seed), fd = ctx.comp.frameDuration, tj = Math.max(num(p.time, 4), 0) * fd, vj = Math.max(num(p.value, 0), 0) / 100;
            var groups = groupByLayer(sets), perKey = p.mode === 'key', n = 0;
            for (var g = 0; g < groups.length; g++) {
                var off = (R() * 2 - 1) * tj;
                for (var s = 0; s < groups[g].sets.length; s++) {
                    var S = groups[g].sets[s], P = S.P, ks = S.keys, times = [], k;
                    for (k = 1; k <= P.numKeys; k++) { times.push(P.keyTime(k)); }
                    // spread of the picked values: the size of a value jitter
                    var range = null;
                    if (vj > 0 && numericProp(P)) {
                        var lo = null, hi = null;
                        for (k = 0; k < ks.length; k++) {
                            var v = P.keyValue(ks[k]), vv = (v instanceof Array) ? v : [v];
                            if (!lo) { lo = vv.slice(0); hi = vv.slice(0); }
                            for (var c = 0; c < vv.length; c++) { lo[c] = Math.min(lo[c], vv[c]); hi[c] = Math.max(hi[c], vv[c]); }
                        }
                        range = [];
                        for (k = 0; k < lo.length; k++) { range.push(Math.max(hi[k] - lo[k], Math.abs(hi[k]) * 0.2, 1)); }
                    }
                    kMove(P, ks, function (d, picked) {
                        if (!picked) { return null; }
                        var o = off;
                        if (perKey) {
                            var i0 = d.idx - 1, gap = Infinity;
                            if (i0 > 0) { gap = Math.min(gap, times[i0] - times[i0 - 1]); }
                            if (i0 < times.length - 1) { gap = Math.min(gap, times[i0 + 1] - times[i0]); }
                            o = (R() * 2 - 1) * Math.min(tj, gap * 0.45);
                        }
                        return d.t + o;
                    }, {
                        fd: frameDur(ctx, p),
                        each: function (d) {
                            if (!range) { return; }
                            if (d.v instanceof Array) {
                                var nv = d.v.slice(0);
                                for (var c2 = 0; c2 < nv.length && c2 < range.length; c2++) { if (P.propertyValueType !== PropertyValueType.COLOR || c2 < 3) { nv[c2] += (R() * 2 - 1) * vj * range[c2]; } }
                                if (P.propertyValueType === PropertyValueType.COLOR) { for (c2 = 0; c2 < 3; c2++) { nv[c2] = clampN(nv[c2], 0, 1); } }
                                d.v = nv;
                            } else { d.v = d.v + (R() * 2 - 1) * vj * range[0]; }
                        }
                    });
                    n += ks.length;
                }
            }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });

    // ---------------- Bake Keys: expressions become keyframes ----------------
    function exprOn(P) {
        try { return P.canSetExpression && P.expressionEnabled && trim(P.expression) !== ''; } catch (e) { return false; }
    }
    function bakeable(P) {
        if (!keyable(P) || !exprOn(P)) { return false; }
        try { var t = P.propertyValueType; return t !== PropertyValueType.LAYER_INDEX && t !== PropertyValueType.MASK_INDEX; } catch (e) { return false; }
    }
    T({
        id: 'bakeKeys', title: 'Bake Keys', prefix: 'Bake - ', action: true,
        controls: [
            ['range', 'dd', 'Range', { items: ['Work Area', 'Layer Duration', 'Whole Comp'], values: ['work', 'layer', 'comp'] }, 'work'],
            ['step', 'sl', 'Every N Frames', { min: 1, max: 10 }, 1],
            ['simplify', 'cb', 'Simplify', null, false],
            ['tolerance', 'sl', 'Tolerance', { min: 0.05, max: 10 }, 0.5]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, fd = c.frameDuration, step = Math.max(Math.round(num(p.step, 1)), 1), n = 0, props = [], i, l;
            for (l = 0; l < ctx.sel.length; l++) {
                var sp = [], mine = [];
                try { sp = ctx.sel[l].selectedProperties || []; } catch (e0) { sp = []; }
                for (i = 0; i < sp.length; i++) { if (bakeable(sp[i])) { mine.push(sp[i]); } }
                if (!mine.length) { forEachProp(ctx.sel[l], function (P) { if (bakeable(P)) { mine.push(P); } }); }
                for (i = 0; i < mine.length; i++) { props.push({ L: ctx.sel[l], P: mine[i] }); }
            }
            if (!props.length) { return fail(ctx.sel.length ? 'noExpr' : 'noSel'); }
            for (i = 0; i < props.length; i++) {
                var L = props[i].L, P = props[i].P, t0 = 0, t1 = c.duration;
                if (p.range === 'layer') { t0 = L.inPoint; t1 = L.outPoint; }
                else if (p.range !== 'comp') { try { t0 = c.workAreaStart; t1 = c.workAreaStart + c.workAreaDuration; } catch (e1) {} }
                t0 = Math.max(t0, 0); t1 = Math.min(t1, c.duration);
                var f0 = Math.round(t0 / fd), f1 = Math.max(Math.round(t1 / fd) - 1, f0), times = [], vals = [], f;
                for (f = f0; f <= f1; f += step) { times.push(f * fd); }
                if (Math.abs(times[times.length - 1] - f1 * fd) > 1e-6) { times.push(f1 * fd); }
                // sample everything first: the expression may read the keys it is about to replace
                for (f = 0; f < times.length; f++) { vals.push(P.valueAtTime(times[f], false)); }
                for (var k = P.numKeys; k >= 1; k--) { var kt = P.keyTime(k); if (kt >= times[0] - 1e-6 && kt <= times[times.length - 1] + 1e-6) { P.removeKey(k); } }
                P.expressionEnabled = false;
                P.setValuesAtTimes(times, vals);
                if (step > 1 && numericProp(P)) { smoothKeys(P, keyAt(P, times[0]), keyAt(P, times[times.length - 1])); }
                if (p.simplify === true || p.simplify === 1) { simplifyKeys(P, keyAt(P, times[0]), keyAt(P, times[times.length - 1]), num(p.tolerance, 0.5) / 100, step > 1); }
                n++;
            }
            return ok(n, { props: n });
        },
        remove: function () {}
    });

    // ---------------- Simplify Keys: fewer keys, same motion ----------------
    function smoothKeys(P, a, b) {
        if (!(a > 0 && b > a)) { return; }
        var sp = spatialProp(P);
        for (var k = a; k <= b; k++) {
            try { P.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER); P.setTemporalAutoBezierAtKey(k, true); } catch (e0) {}
            if (sp) { try { P.setSpatialAutoBezierAtKey(k, true); } catch (e1) {} }
        }
    }
    function vecOf(v) { return (v instanceof Array) ? v : [v]; }
    // Ramer-Douglas-Peucker over time: a key goes when the line between the keys kept around it passes
    // within tol (a share of each dimension's range) of it
    function simplifyKeys(P, a, b, tol, smooth) {
        if (!(a > 0 && b > a + 1) || !numericProp(P)) { return 0; }
        var T0 = [], V0 = [], i, d;
        for (i = a; i <= b; i++) { T0.push(P.keyTime(i)); V0.push(vecOf(P.keyValue(i))); }
        var dims = V0[0].length, lo = V0[0].slice(0), hi = V0[0].slice(0);
        for (i = 1; i < V0.length; i++) { for (d = 0; d < dims; d++) { lo[d] = Math.min(lo[d], V0[i][d]); hi[d] = Math.max(hi[d], V0[i][d]); } }
        var span = [];
        for (d = 0; d < dims; d++) { span.push(Math.max(hi[d] - lo[d], 1e-6)); }
        var keep = [], stack = [[0, V0.length - 1]];
        for (i = 0; i < V0.length; i++) { keep.push(false); }
        keep[0] = true; keep[V0.length - 1] = true;
        while (stack.length) {
            var seg = stack.pop(), s0 = seg[0], s1 = seg[1], worst = -1, wi = -1;
            for (i = s0 + 1; i < s1; i++) {
                var u = (T0[i] - T0[s0]) / Math.max(T0[s1] - T0[s0], 1e-9), err = 0;
                for (d = 0; d < dims; d++) { err = Math.max(err, Math.abs(V0[i][d] - (V0[s0][d] + (V0[s1][d] - V0[s0][d]) * u)) / span[d]); }
                if (err > worst) { worst = err; wi = i; }
            }
            if (wi > 0 && worst > tol) { keep[wi] = true; stack.push([s0, wi]); stack.push([wi, s1]); }
        }
        var gone = 0;
        for (i = V0.length - 1; i >= 0; i--) { if (!keep[i]) { P.removeKey(a + i); gone++; } }
        if (smooth !== false) { smoothKeys(P, a, b - gone); }
        return gone;
    }
    T({
        id: 'reduceKeys', title: 'Simplify Keys', prefix: 'Simplify - ', action: true,
        controls: [
            ['tolerance', 'sl', 'Tolerance', { min: 0.1, max: 20 }, 2],
            ['smooth', 'cb', 'Smooth Result', null, true]
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 3, numericProp);
            if (!sets.length) { sets = keySets(ctx, 'all', 3, numericProp); }
            if (!sets.length) { return fail('needThreeKeys'); }
            var gone = 0, tol = clampN(num(p.tolerance, 2), 0.01, 100) / 100, smooth = !(p.smooth === false || p.smooth === 0);
            for (var s = 0; s < sets.length; s++) {
                var ks = sets[s].keys;
                gone += simplifyKeys(sets[s].P, ks[0], ks[ks.length - 1], tol, smooth);
            }
            return ok(gone, { props: sets.length, msgKey: 'keys.removed' });
        },
        remove: function () {}
    });

    // ---------------- Key Type: interpolation of the selected keys ----------------
    T({
        id: 'keyType', title: 'Key Type', prefix: 'Key Type - ', action: true,
        controls: [
            ['kind', 'dd', 'Type', { items: ['Linear', 'Bezier', 'Auto Bezier', 'Continuous Bezier', 'Hold', 'Rove Across Time', 'Straight Path', 'Curved Path'],
                values: ['linear', 'bezier', 'auto', 'cont', 'hold', 'rove', 'straight', 'curved'] }, 'auto'],
            ['side', 'dd', 'Side', { items: ['In And Out', 'In Only', 'Out Only'], values: ['both', 'in', 'out'] }, 'both']
        ],
        apply: function (ctx, p) {
            var sets = keySets(ctx, 'sel', 1);
            if (!sets.length) { return fail('noKeys'); }
            var KI = KeyframeInterpolationType, kind = String(p.kind || 'auto'), side = p.side === 'in' || p.side === 'out' ? p.side : 'both', n = 0, skipped = 0;
            for (var s = 0; s < sets.length; s++) {
                var P = sets[s].P, ks = sets[s].keys, sp = spatialProp(P);
                for (var i = 0; i < ks.length; i++) {
                    var k = ks[i];
                    try {
                        if (kind === 'rove' || kind === 'straight' || kind === 'curved') {
                            if (!sp) { skipped++; continue; }
                            if (kind === 'rove') { if (k > 1 && k < P.numKeys) { P.setRovingAtKey(k, true); n++; } else { skipped++; } continue; }
                            if (kind === 'curved') { P.setSpatialAutoBezierAtKey(k, true); n++; continue; }
                            var z = P.keyInSpatialTangent(k), zero = [];
                            for (var c = 0; c < z.length; c++) { zero.push(0); }
                            P.setSpatialAutoBezierAtKey(k, false); P.setSpatialContinuousAtKey(k, false);
                            P.setSpatialTangentsAtKey(k, zero, zero);
                            n++;
                            continue;
                        }
                        var it = P.keyInInterpolationType(k), ot = P.keyOutInterpolationType(k), want = KI.BEZIER;
                        if (kind === 'linear') { want = KI.LINEAR; }
                        if (kind === 'hold') { want = KI.HOLD; }
                        if (kind === 'hold' && side === 'both') { ot = want; }
                        else {
                            if (side !== 'out') { it = want; }
                            if (side !== 'in') { ot = want; }
                        }
                        P.setInterpolationTypeAtKey(k, it, ot);
                        if (kind === 'bezier') { P.setTemporalAutoBezierAtKey(k, false); P.setTemporalContinuousAtKey(k, false); }
                        if (kind === 'cont') { P.setTemporalAutoBezierAtKey(k, false); P.setTemporalContinuousAtKey(k, true); }
                        if (kind === 'auto') { P.setTemporalContinuousAtKey(k, true); P.setTemporalAutoBezierAtKey(k, true); }
                        n++;
                    } catch (e) { skipped++; }
                }
            }
            if (!n) { return fail(skipped ? 'keyTypeSkipped' : 'noKeys'); }
            if (skipped) { lastWarn.push('keyTypeSkipped'); }
            return ok(n, { props: sets.length });
        },
        remove: function () {}
    });
