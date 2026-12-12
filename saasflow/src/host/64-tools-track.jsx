    // ==================================================================
    // TRACKING: After Effects' own trackers (point tracker, 3D camera tracker, warp stabilizer) and
    // rigs that put their data to work (attach, null, screen replace, lock-on, tracked blur)
    // ==================================================================

    // ---------------- menu commands and effects that may go by several names ----------------
    function cmdId(names) {
        for (var i = 0; i < names.length; i++) {
            var id = 0;
            try { id = app.findMenuCommandId(names[i]); } catch (e) { id = 0; }
            if (id) { return id; }
        }
        return 0;
    }
    // runs a menu command on exactly these layers (After Effects acts on the selection)
    function runCmdOn(c, Ls, names) {
        var id = cmdId(names);
        if (!id) { return false; }
        selectOnly(c, Ls);
        try { app.executeCommand(id); return true; } catch (e) { return false; }
    }
    // adds the first effect of mns (match names, then display names) the install knows
    function addFxAny(L, mns, name) {
        for (var i = 0; i < mns.length; i++) {
            var e = null;
            try { e = fxGroup(L).addProperty(mns[i]); } catch (err) { e = null; }
            if (!e) { continue; }
            var idx = e.propertyIndex;
            if (name) { try { fxGroup(L).property(idx).name = name; } catch (e2) {} }
            return fxGroup(L).property(idx);
        }
        return null;
    }
    // the last effect on L made by one of the match names
    function fxByMatch(L, mns) {
        var g = fxGroup(L);
        for (var i = g.numProperties; i >= 1; i--) {
            var e = g.property(i);
            if (e && idxOf(mns, e.matchName) >= 0) { return e; }
        }
        return null;
    }
    // a parameter anywhere inside an effect, topic groups included (string keys: match or display names)
    // a parameter, also inside topic groups: by its English name anywhere first, then by match name
    function findParam(g, keys) {
        var nm = [];
        for (var i = 0; i < keys.length; i++) { if (typeof keys[i] === 'string' && !isMN(keys[i])) { nm.push(keys[i]); } }
        return (nm.length ? findParamIn(g, nm) : null) || findParamIn(g, keys);
    }
    function findParamIn(g, keys) {
        var p = fxParam(g, keys);
        if (p && p.propertyType === PropertyType.PROPERTY) { return p; }
        var n = 0;
        try { n = g.numProperties; } catch (e0) { n = 0; }
        for (var i = 1; i <= n; i++) {
            var s = null;
            try { s = g.property(i); } catch (e1) { s = null; }
            if (s && s.propertyType !== PropertyType.PROPERTY) {
                var r = findParamIn(s, keys);
                if (r) { return r; }
            }
        }
        return null;
    }
    function setDeep(e, keys, v) {
        var p = e ? findParam(e, keys) : null;
        if (!p) { lastWarn.push('paramMissing'); return false; }
        try { p.setValue(v); return true; } catch (err) { lastWarn.push('paramMissing'); return false; }
    }
    function getDeep(e, keys) {
        var p = e ? findParam(e, keys) : null;
        if (!p) { return null; }
        try { return p.value; } catch (err) { return null; }
    }

    // ---------------- tracker data ----------------
    function trackersOf(L) { try { return L.property('ADBE MTrackers'); } catch (e) { return null; } }
    function trackCount(L) { var g = trackersOf(L); try { return g ? g.numProperties : 0; } catch (e) { return 0; } }
    function trackerAt(L, k) {
        var g = trackersOf(L);
        try { return (g && k >= 1 && k <= g.numProperties) ? g.property(k) : null; } catch (e) { return null; }
    }
    function pointAt(L, k, n) {
        var t = trackerAt(L, k);
        try { return (t && n >= 1 && n <= t.numProperties) ? t.property(n) : null; } catch (e) { return null; }
    }
    function pointCount(L, k) { var t = trackerAt(L, k); try { return t ? t.numProperties : 0; } catch (e) { return 0; } }
    function attachOf(pt) { try { return pt.property('ADBE MTracker Pt Attach Pt'); } catch (e) { return null; } }
    function hasTrackData(L) {
        var n = trackCount(L);
        for (var k = 1; k <= n; k++) {
            var a = attachOf(pointAt(L, k, 1));
            try { if (a && a.numKeys > 0) { return true; } } catch (e) {}
        }
        return false;
    }
    // the tracked layer rigs read: a selected tracked layer, else the top tracked layer of the comp
    function trackSource(ctx) {
        var i, L, best = null;
        for (i = 0; i < ctx.sel.length; i++) {
            L = ctx.sel[i];
            if (trackCount(L) > 0) { if (hasTrackData(L)) { return L; } if (!best) { best = L; } }
        }
        if (best) { return best; }
        for (i = 1; i <= ctx.comp.numLayers; i++) { L = ctx.comp.layer(i); if (trackCount(L) > 0 && hasTrackData(L)) { return L; } }
        for (i = 1; i <= ctx.comp.numLayers; i++) { L = ctx.comp.layer(i); if (trackCount(L) > 0) { return L; } }
        return null;
    }
    function isTrackable(L) { var t = ltype(L); return t === 'footage' || t === 'comp' || t === 'solid'; }
    function sourceExtra(ctx, p) {
        var S = trackSource(ctx), pick = Math.round(num(p.source, 0));
        return { source: pick > 0 ? pick : (S ? S.index : 0), ref: ctx.comp.time };
    }
    // apply fails cleanly when the comp has no tracking data at all
    function needTrack(def) {
        var inner = def.apply;
        def.apply = function (ctx, p) { return trackSource(ctx) ? inner.call(this, ctx, p) : fail('noTrack'); };
    }
    // panel question: every tracked layer, its trackers and points
    function trackInfo(ctx) {
        var out = [];
        if (!ctx) { return { ok: true, sources: out }; }
        for (var i = 1; i <= ctx.comp.numLayers && out.length < 12; i++) {
            var L = ctx.comp.layer(i), n = trackCount(L);
            if (!n) { continue; }
            var tks = [];
            for (var k = 1; k <= n && k <= 20; k++) {
                var pts = [], keys = 0;
                for (var j = 1; j <= pointCount(L, k); j++) {
                    var pt = pointAt(L, k, j);
                    pts.push(pt.name);
                    try { keys = Math.max(keys, attachOf(pt).numKeys); } catch (e0) {}
                }
                tks.push({ name: trackerAt(L, k).name, points: pts, keys: keys });
            }
            out.push({ i: L.index, n: L.name, trackers: tks });
        }
        return { ok: true, sources: out };
    }

    // expression: sfAt(n, t) = track point n of the rig's tracker at time t, averaged over the Smoothing
    // frames. space 'comp': in comp space, from the Source layer; 'layer': this layer's own trackers, raw.
    function xTrack(d, space, px) {
        var K = kx(d, px), src = space === 'layer' ? 'thisLayer' : (px || '') + 'effect(' + q(d.prefix + 'Source') + ')(1)';
        var get = space === 'layer' ? 'sfF.motionTracker(sfTk)(n).attachPoint.valueAtTime(t)' : 'sfF.toComp(sfF.motionTracker(sfTk)(n).attachPoint.valueAtTime(t), t)';
        return [
            'var sfF = ' + src + ';',
            'var sfTk = Math.max(1, Math.round(' + K('Tracker') + ')), sfSm = Math.max(0, Math.round(' + K('Smoothing') + '));',
            'function sfTP(n, t) { var p = ' + get + '; return [p[0], p[1]]; }',
            'function sfAt(n, t) {',
            '  if (sfSm < 1) { return sfTP(n, t); }',
            '  var sx = 0, sy = 0, c = 0, fd = thisComp.frameDuration;',
            '  for (var i = -sfSm; i <= sfSm; i++) { var p = sfTP(n, t + i * fd); sx += p[0]; sy += p[1]; c++; }',
            '  return [sx / c, sy / c];',
            '}',
            'function sfAng(t) { var a = sfAt(1, t), b = sfAt(2, t); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; }',
            'function sfLen(t) { var a = sfAt(1, t), b = sfAt(2, t); return Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); }',
            'function sfTurn(t0, t1) { var d = sfAng(t1) - sfAng(t0); while (d > 180) { d -= 360; } while (d < -180) { d += 360; } return d; }'
        ].join('\n');
    }
    var TRACK_PICK = [['source', 'ly', 'Source', { pick: true }, 0], ['tracker', 'sl', 'Tracker', rg(1, 20, '', 1), 1]];
    var TRACK_SMOOTH = ['smoothing', 'sl', 'Smoothing', rg(0, 15, 'f', 1), 0];
    var TRACK_REF = ['ref', 'sl', 'Reference Time', rg(0, 3600, 's', 0.01), 0];

    // ---------------- Camera Tracker: After Effects' 3D Camera Tracker, set up and analysing ----------------
    var CAM_TRACKER = ['ADBE 3D Tracker', 'ADBE Camera Tracker', '3D Camera Tracker'];
    var SHOT_TYPES = ['fixed', 'zoom', 'angle'];
    T({
        id: 'cameraTrack', title: 'Camera Tracker', prefix: 'Camera Tracker - ', action: true,
        controls: [
            ['shot', 'dd', 'Shot Type', dd('Fixed Angle of View|Variable Zoom|Specify Angle of View', 'fixed|zoom|angle'), 'fixed'],
            ['angle', 'sl', 'Angle of View', rg(10, 120, 'deg', 1), 40],
            ['method', 'dd', 'Scene', dd('Auto Detect|Typical|Mostly Flat|Tripod Pan', 'auto|typical|flat|tripod'), 'auto'],
            ['detailed', 'cb', 'Detailed Analysis', null, false],
            ['pointSize', 'sl', 'Track Point Size', rg(20, 400, '%', 1), 100]
        ],
        apply: function (ctx, p) {
            var L = null;
            for (var i = 0; i < ctx.sel.length; i++) { if (isTrackable(ctx.sel[i])) { L = ctx.sel[i]; break; } }
            if (!L) { return fail('needFootage'); }
            var e = fxByMatch(L, CAM_TRACKER);
            if (!e && !runCmdOn(ctx.comp, [L], ['Track Camera'])) { e = addFxAny(L, CAM_TRACKER, null); }
            if (!e) { e = fxByMatch(L, CAM_TRACKER) || findFx(L, '3D Camera Tracker'); }
            if (!e) { return fail('fxMissing'); }
            var s = idxOf(SHOT_TYPES, p.shot);
            setDeep(e, ['Shot Type', 'ADBE 3D Tracker-0001'], s < 0 ? 1 : s + 1);
            if (p.shot === 'angle') { setDeep(e, ['Horizontal Angle of View', 'ADBE 3D Tracker-0002'], clampN(num(p.angle, 40), 1, 179)); }
            var m = idxOf(['auto', 'typical', 'flat', 'tripod'], p.method);
            setDeep(e, ['Solve Method', 'ADBE 3D Tracker-0006'], m < 0 ? 1 : m + 1);
            setDeep(e, ['Detailed Analysis', 'ADBE 3D Tracker-0007'], p.detailed ? 1 : 0);
            setDeep(e, ['Track Point Size', 'ADBE 3D Tracker-0004'], clampN(num(p.pointSize, 100), 1, 1000));
            selectOnly(ctx.comp, [L]);
            return ok(1, { layer: L.name, msgKey: 'track.cameraStarted' });
        }
    });

    // ---------------- Point Tracker: a tracker with 1, 2 or 4 points ready to analyse ----------------
    var TRACK_KIND = { position: 1, rotscale: 2, corners: 4 };
    function trackPointSetup(pt, at, size) {
        try { pt.property('ADBE MTracker Pt Feature Center').setValue(at); } catch (e0) {}
        try { pt.property('ADBE MTracker Pt Feature Size').setValue([size, size]); } catch (e1) {}
        try { pt.property('ADBE MTracker Pt Search Size').setValue([size * 2.2, size * 2.2]); } catch (e2) {}
        try { pt.property('ADBE MTracker Pt Attach Pt').setValue(at); } catch (e3) {}
    }
    T({
        id: 'motionTrack', title: 'Point Tracker', prefix: 'Point Tracker - ', action: true,
        controls: [
            ['kind', 'dd', 'Track', dd('Position|Rotation & Scale|Corners (Screen)', 'position|rotscale|corners'), 'position'],
            ['size', 'sl', 'Feature Size', rg(16, 300, 'px', 1), 60],
            ['spread', 'sl', 'Spread', rg(5, 45, '%', 1), 20]
        ],
        apply: function (ctx, p) {
            var L = null;
            for (var i = 0; i < ctx.sel.length; i++) { if (isTrackable(ctx.sel[i]) && trackersOf(ctx.sel[i])) { L = ctx.sel[i]; break; } }
            if (!L) { return fail('needFootage'); }
            var n0 = trackCount(L), want = TRACK_KIND[p.kind] || 1;
            // the menu command also opens the Layer panel and the Tracker panel, ready to analyse
            runCmdOn(ctx.comp, [L], ['Track Motion']);
            if (trackCount(L) <= n0) {
                try { trackersOf(L).addProperty('ADBE MTracker'); } catch (e0) { return fail('trackerFailed'); }
            }
            var k = trackCount(L), tk = trackerAt(L, k), name = 'SaaSFlow Track ' + k;
            try { tk.name = name; } catch (e1) {}
            for (var j = pointCount(L, k) + 1; j <= want; j++) {
                try { trackerAt(L, k).addProperty('ADBE MTracker Pt'); } catch (e2) { return fail('trackerFailed'); }
            }
            var sz = layerSize(L), r = clampN(num(p.spread, 20), 1, 49) / 100, w = sz[0], h = sz[1];
            var cx = w / 2, cy = h / 2, size = clampN(num(p.size, 60), 8, 600);
            var spots = want === 4 ? [[cx - w * r, cy - h * r], [cx + w * r, cy - h * r], [cx - w * r, cy + h * r], [cx + w * r, cy + h * r]]
                : (want === 2 ? [[cx - w * r, cy], [cx + w * r, cy]] : [[cx, cy]]);
            for (var n = 1; n <= want; n++) {
                var pt = pointAt(L, k, n);
                try { pt.name = 'Track Point ' + n; } catch (e3) {}
                trackPointSetup(pointAt(L, k, n), spots[n - 1], size);
            }
            selectOnly(ctx.comp, [L]);
            return ok(1, { layer: L.name, tracker: name, points: want, msgKey: 'track.analyze' });
        }
    });

    // ---------------- Smooth Track: takes the jitter out of tracked points ----------------
    function smoothKeysOf(P, r) {
        var n = 0;
        try { n = P.numKeys; } catch (e0) { n = 0; }
        if (n < 3) { return 0; }
        var ts = [], vs = [], out = [], k, i;
        for (k = 1; k <= n; k++) { ts.push(P.keyTime(k)); vs.push(P.keyValue(k)); }
        for (k = 0; k < n; k++) {
            var a = Math.max(0, k - r), b = Math.min(n - 1, k + r), m = Math.min(k - a, b - k), acc = null, c = 0;
            // a symmetric window: the ends stay put
            for (i = k - m; i <= k + m; i++) {
                var v = vs[i];
                if (acc === null) { acc = (v instanceof Array) ? v.slice(0) : v; }
                else if (v instanceof Array) { for (var d = 0; d < v.length; d++) { acc[d] += v[d]; } }
                else { acc += v; }
                c++;
            }
            if (acc instanceof Array) { for (var d2 = 0; d2 < acc.length; d2++) { acc[d2] /= c; } } else { acc /= c; }
            out.push(acc);
        }
        try { P.setValuesAtTimes(ts, out); } catch (e1) { return 0; }
        return n;
    }
    T({
        id: 'trackSmooth', title: 'Smooth Track', prefix: 'Smooth Track - ', action: true,
        controls: [
            ['amount', 'sl', 'Amount', rg(1, 15, 'f', 1), 3],
            ['which', 'dd', 'Data', dd('Attach Points|Feature Centers|Both', 'attach|feature|both'), 'both']
        ],
        apply: function (ctx, p) {
            var L = trackSource(ctx);
            if (!L) { return fail('noTrack'); }
            var r = clampN(Math.round(num(p.amount, 3)), 1, 30), n = 0, mns = [];
            if (p.which !== 'feature') { mns.push('ADBE MTracker Pt Attach Pt'); }
            if (p.which !== 'attach') { mns.push('ADBE MTracker Pt Feature Center'); }
            for (var k = 1; k <= trackCount(L); k++) {
                for (var j = 1; j <= pointCount(L, k); j++) {
                    for (var m = 0; m < mns.length; m++) {
                        var P = null;
                        try { P = pointAt(L, k, j).property(mns[m]); } catch (e0) { P = null; }
                        if (P && smoothKeysOf(P, r)) { n++; }
                    }
                }
            }
            if (!n) { return fail('noTrack'); }
            return ok(n, { layer: L.name });
        }
    });

    // ---------------- Stabilizer: Warp Stabilizer, set from the panel ----------------
    var WARP = ['ADBE SubspaceStabilizer', 'Warp Stabilizer VFX', 'Warp Stabilizer'];
    var WARP_PARAMS = [
        ['result', ['Result', 'ADBE SubspaceStabilizer-0001'], ['smooth', 'still']],
        ['smoothness', ['Smoothness', 'ADBE SubspaceStabilizer-0002']],
        ['method', ['Method', 'ADBE SubspaceStabilizer-0003'], ['position', 'psr', 'perspective', 'warp']],
        ['framing', ['Framing', 'ADBE SubspaceStabilizer-0004'], ['only', 'crop', 'autoscale', 'edges']],
        ['maxScale', ['Maximum Scale', 'ADBE SubspaceStabilizer-0005']],
        ['detailed', ['Detailed Analysis', 'ADBE SubspaceStabilizer-0007'], 'cb']
    ];
    function warpOf(L, def) { return findFx(L, def.prefix + 'Warp'); }
    function warpSet(e, p) {
        for (var i = 0; i < WARP_PARAMS.length; i++) {
            var w = WARP_PARAMS[i];
            if (!p.hasOwnProperty(w[0])) { continue; }
            var v = p[w[0]];
            if (w[2] === 'cb') { v = v ? 1 : 0; }
            else if (w[2]) { var j = idxOf(w[2], v); v = j < 0 ? 1 : j + 1; }
            else { v = num(v, 0); }
            setDeep(e, w[1], v);
        }
    }
    T({
        id: 'stabilize', title: 'Stabilizer', prefix: 'Stabilize - ', noKeys: true,
        controls: [
            ['result', 'dd', 'Result', dd('Smooth Motion|No Motion', 'smooth|still'), 'smooth'],
            ['smoothness', 'sl', 'Smoothness', rg(0, 300, '%', 1), 50],
            ['method', 'dd', 'Method', dd('Position|Position, Scale, Rotation|Perspective|Subspace Warp', 'position|psr|perspective|warp'), 'warp'],
            ['framing', 'dd', 'Framing', dd('Stabilize Only|Stabilize, Crop|Crop, Auto-scale|Synthesize Edges', 'only|crop|autoscale|edges'), 'autoscale'],
            ['maxScale', 'sl', 'Maximum Scale', rg(100, 200, '%', 1), 150],
            ['detailed', 'cb', 'Detailed Analysis', null, false]
        ],
        apply: function (ctx, p) {
            var Ls = [];
            for (var i = 0; i < ctx.sel.length; i++) { if (isTrackable(ctx.sel[i])) { Ls.push(ctx.sel[i]); } }
            if (!Ls.length) { return fail('needFootage'); }
            for (var k = 0; k < Ls.length; k++) {
                var L = Ls[k];
                this.remove(L, ctx);
                makeHeader(L, this, true);
                var e = addFxAny(L, WARP, this.prefix + 'Warp');
                if (!e && runCmdOn(ctx.comp, [L], ['Warp Stabilizer VFX', 'Warp Stabilizer'])) {
                    e = fxByMatch(L, WARP);
                    if (e) { try { e.name = this.prefix + 'Warp'; } catch (e0) {} e = warpOf(L, this); }
                }
                if (!e) { this.remove(L, ctx); return fail('fxMissing'); }
                var q2 = {};
                for (var j = 0; j < this.controls.length; j++) { var c = this.controls[j]; q2[c[0]] = p.hasOwnProperty(c[0]) ? p[c[0]] : c[4]; }
                warpSet(e, q2);
            }
            selectOnly(ctx.comp, Ls);
            return ok(Ls.length, { msgKey: 'track.stabilizing' });
        },
        update: function (L, p) {
            var e = warpOf(L, this);
            if (!e) { return; }
            warpSet(e, p);
            if (p.hasOwnProperty('enabled')) { try { e.enabled = p.enabled !== false; } catch (er) {} }
        },
        read: function (L, vals) {
            var e = warpOf(L, this);
            if (!e) { return; }
            for (var i = 0; i < WARP_PARAMS.length; i++) {
                var w = WARP_PARAMS[i], v = getDeep(e, w[1]);
                if (v === null) { continue; }
                if (w[2] === 'cb') { vals[w[0]] = !!v; }
                else if (w[2]) { vals[w[0]] = w[2][clampN(Math.round(v) - 1, 0, w[2].length - 1)]; }
                else { vals[w[0]] = v; }
            }
        },
        remove: function (L) { removeControls(L, this); }
    });

    // ---------------- Attach to Track: layers ride along with a track point ----------------
    layerTool({
        id: 'attachToTrack', title: 'Attach to Track', prefix: 'Attach - ', needCode: 'needTarget',
        only: function (S) { return trackCount(S) === 0; },
        controls: TRACK_PICK.concat([
            ['point', 'sl', 'Point', rg(1, 4, '', 1), 1],
            ['strength', 'sl', 'Strength', rg(0, 200, '%', 1), 100],
            TRACK_SMOOTH,
            ['rotate', 'cb', 'Follow Rotation', null, false],
            ['scale', 'cb', 'Follow Scale', null, false],
            TRACK_REF
        ]),
        extra: function (L, p, ctx) { return sourceExtra(ctx, p); },
        query: function (ctx) { return trackInfo(ctx); }
    }, function (L) {
        var d = TOOLS.attachToTrack, K = kx(d), on = onX(d);
        var head = [xTrack(d, 'comp'), 'var sfS = clamp(' + K('Strength') + ', 0, 400) / 100, sfR = ' + K('Reference Time') + ';'].join('\n');
        var pos = [head, 'var sfDx = 0, sfDy = 0;',
            'try {',
            '  if (' + on + ') {',
            '    var sfQ = Math.max(1, Math.round(' + K('Point') + ')), sfA = sfAt(sfQ, time), sfB = sfAt(sfQ, sfR);',
            '    if (hasParent) { sfA = parent.fromComp(sfA); sfB = parent.fromComp(sfB); }',
            '    sfDx = (sfA[0] - sfB[0]) * sfS; sfDy = (sfA[1] - sfB[1]) * sfS;',
            '  }',
            '} catch (err) { sfDx = 0; sfDy = 0; }'].join('\n');
        applyPosBlock(L, d.id, 40, pos, false);
        setBlock(tr(L).property('ADBE Rotate Z'), d.id, 40, wrapFn([head, 'var sfT = 0;',
            'try { if (' + on + ' && ' + K('Follow Rotation') + ' != 0) { sfT = sfTurn(sfR, time) * sfS; } } catch (err) { sfT = 0; }'].join('\n'), 'return v + sfT;'));
        setBlock(tr(L).property('ADBE Scale'), d.id, 40, wrapFn([head, 'var sfK = 1;',
            'try { if (' + on + ' && ' + K('Follow Scale') + ' != 0) { var sfL0 = sfLen(sfR); if (sfL0 > 0.001) { sfK = 1 + (sfLen(time) / sfL0 - 1) * sfS; } } } catch (err) { sfK = 1; }'].join('\n'),
            'if (v.length > 2) { return [v[0] * sfK, v[1] * sfK, v[2]]; }\nreturn [v[0] * sfK, v[1] * sfK];'));
    });
    needTrack(TOOLS.attachToTrack);

    // ---------------- Track Null: a null that follows a track point; the selection is parented to it ----------------
    creatorTool({
        id: 'trackNull', title: 'Track Null', prefix: 'Track Null - ',
        controls: TRACK_PICK.concat([
            ['point', 'sl', 'Point', rg(1, 4, '', 1), 1],
            TRACK_SMOOTH,
            ['rotate', 'cb', 'Follow Rotation', null, false],
            ['scale', 'cb', 'Follow Scale', null, false],
            TRACK_REF
        ]),
        extra: function (D, p, ctx) { return sourceExtra(ctx, p); },
        cleanup: function (N) {
            var c = N.containingComp;
            for (var i = 1; i <= c.numLayers; i++) {
                var L = c.layer(i);
                // unparented where it shows now (setting parent keeps the layer in place)
                try { if (L.parent && L.parent.index === N.index) { L.parent = null; } } catch (e) {}
            }
        }
    }, function (c) {
        var N = c.layers.addNull(c.duration);
        N.name = 'SaaSFlow Track Null';
        try { N.label = 10; } catch (e) {}
        return N;
    }, function (N, p, ctx, targets) {
        var d = TOOLS.trackNull, K = kx(d), on = onX(d);
        var head = xTrack(d, 'comp') + '\nvar sfR = ' + K('Reference Time') + ';';
        setExpr(tr(N).property('ADBE Position'), [head, 'var sfP = value;',
            'try { if (' + on + ') { var sfA = sfAt(Math.max(1, Math.round(' + K('Point') + ')), time); sfP = value.length > 2 ? [sfA[0], sfA[1], value[2]] : sfA; } } catch (err) { sfP = value; }',
            'sfP;'].join('\n'));
        setExpr(tr(N).property('ADBE Rotate Z'), [head, 'var sfT = 0;',
            'try { if (' + on + ' && ' + K('Follow Rotation') + ' != 0) { sfT = sfTurn(sfR, time); } } catch (err) { sfT = 0; }', 'value + sfT;'].join('\n'));
        setExpr(tr(N).property('ADBE Scale'), [head, 'var sfK = 1;',
            'try { if (' + on + ' && ' + K('Follow Scale') + ' != 0) { var sfL0 = sfLen(sfR); if (sfL0 > 0.001) { sfK = sfLen(time) / sfL0; } } } catch (err) { sfK = 1; }',
            'value.length > 2 ? [value[0] * sfK, value[1] * sfK, value[2]] : [value[0] * sfK, value[1] * sfK];'].join('\n'));
        // the selected layers (not the tracked footage) ride on the null
        for (var i = 0; i < targets.length; i++) {
            if (trackCount(targets[i]) > 0) { continue; }
            try { targets[i].parent = N; } catch (e) {}
        }
    });
    needTrack(TOOLS.trackNull);

    // ---------------- Screen Replace: a 4-point track pins the layer's corners ----------------
    var PIN_ORDER = { z: [1, 2, 3, 4], cw: [1, 2, 4, 3] };
    layerTool({
        id: 'trackCornerPin', title: 'Screen Replace', prefix: 'Screen - ', needCode: 'needTarget',
        only: function (S) { return trackCount(S) === 0; },
        controls: TRACK_PICK.concat([
            ['order', 'dd', 'Point Order', dd('1 2 / 3 4|1 2 / 4 3', 'z|cw'), 'z'],
            ['grow', 'sl', 'Grow', rg(-50, 100, 'px', 0.5), 0],
            TRACK_SMOOTH
        ]),
        extra: function (L, p, ctx) { var x = sourceExtra(ctx, p); delete x.ref; return x; }
    }, function (L) {
        var d = TOOLS.trackCornerPin, K = kx(d), on = onX(d), pin = rigFx(L, d, 'ADBE Corner Pin', 'Pin FX');
        if (!pin) { return; }
        var head = [xTrack(d, 'comp'),
            'var sfO = Math.round(' + K('Point Order') + ') == 2 ? [1, 2, 4, 3] : [1, 2, 3, 4], sfG = ' + K('Grow') + ';',
            'function sfCorner(k) {',
            '  var c = [0, 0], p = null;',
            '  for (var i = 1; i <= 4; i++) { var q = sfAt(sfO[i - 1], time); c = [c[0] + q[0] / 4, c[1] + q[1] / 4]; if (i == k) { p = q; } }',
            '  var dx = p[0] - c[0], dy = p[1] - c[1], l = Math.sqrt(dx * dx + dy * dy);',
            '  if (l > 0.001) { p = [p[0] + dx / l * sfG, p[1] + dy / l * sfG]; }',
            '  return ' + surfFn(L) + '(p);',
            '}'].join('\n');
        var keys = [['ADBE Corner Pin-0001', 1], ['ADBE Corner Pin-0002', 2], ['ADBE Corner Pin-0003', 3], ['ADBE Corner Pin-0004', 4]];
        // a text or shape layer is pinned on a comp-sized area: the perspective that takes the layer's box to the
        // tracked corners is worked out, and the area's corners go where it sends them
        var vec = isVectorLayer(L) && !L.threeDLayer;
        var persp = !vec ? '' : ['',
            'function sfSQ(Q, u, v) {',
            '  var x0 = Q[0][0], y0 = Q[0][1], x1 = Q[1][0], y1 = Q[1][1], x2 = Q[3][0], y2 = Q[3][1], x3 = Q[2][0], y3 = Q[2][1];',
            '  var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;',
            '  var g = 0, h = 0, den = dx1 * dy2 - dx2 * dy1;',
            '  if (Math.abs(den) > 1e-9 && (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9)) { g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; }',
            '  var a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, w = g * u + h * v + 1;',
            '  if (Math.abs(w) < 1e-6) { w = w < 0 ? -1e-6 : 1e-6; }',
            '  return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w];',
            '}',
            'function sfPin(k) {',
            '  var Q = [sfCorner(1), sfCorner(2), sfCorner(3), sfCorner(4)], r = sourceRectAtTime(time, false);',
            '  var A = toComp([r.left, r.top]), B = toComp([r.left + r.width, r.top + r.height]);',
            '  var W = B[0] - A[0], H = B[1] - A[1];',
            '  if (Math.abs(W) < 0.001 || Math.abs(H) < 0.001) { return Q[k - 1]; }',
            '  var C = [[0, 0], [thisComp.width, 0], [0, thisComp.height], [thisComp.width, thisComp.height]][k - 1];',
            '  return sfSQ(Q, (C[0] - A[0]) / W, (C[1] - A[1]) / H);',
            '}'].join('\n');
        for (var i = 0; i < 4; i++) {
            wire(pin, [[keys[i], [head + persp, 'var sfP = value;', 'try { if (' + on + ') { var sfC = ' + (vec ? 'sfPin' : 'sfCorner') + '(' + (i + 1) + '); sfP = [sfC[0], sfC[1]]; } } catch (err) { sfP = value; }', 'sfP;'].join('\n')]]);
        }
    });
    needTrack(TOOLS.trackCornerPin);

    // ---------------- Lock On: the footage holds a tracked point still (point stabilization) ----------------
    // the anchor point rides on the point, so rotation and scale lock pivot right on it; the position shift puts
    // the point where it was at the reference time (or in the middle of the frame); Zoom hides the edges
    function lockShift(L, p) {
        var k = Math.max(1, Math.round(num(p.tracker, 1))), n = Math.max(1, Math.round(num(p.point, 1))), A = attachOf(pointAt(L, k, n));
        if (!A) { return [0, 0]; }
        var c = L.containingComp, at = null;
        try { at = A.valueAtTime(num(p.ref, 0), false); } catch (e) { return [0, 0]; }
        var w = layerToComp(L, at), P = positionAt(L, sampleTime(L));
        var goal = (p.center === true || p.center === 1 || p.center === 'true') ? [c.width / 2, c.height / 2] : w;
        return [goal[0] - P[0], goal[1] - P[1]];
    }
    layerTool({
        id: 'lockOn', title: 'Lock On', prefix: 'Lock On - ', needCode: 'noTrack',
        only: function (S) { return trackCount(S) > 0; },
        controls: [
            ['tracker', 'sl', 'Tracker', rg(1, 20, '', 1), 1],
            ['point', 'sl', 'Point', rg(1, 4, '', 1), 1],
            ['strength', 'sl', 'Strength', rg(0, 100, '%', 1), 100],
            TRACK_SMOOTH,
            ['rotate', 'cb', 'Lock Rotation', null, false],
            ['scale', 'cb', 'Lock Scale', null, false],
            ['zoom', 'sl', 'Zoom', rg(100, 200, '%', 1), 100],
            ['center', 'cb', 'Center on Point', null, false],
            ['shiftX', 'sl', 'Shift X', rg(-8000, 8000, 'px', 1), 0],
            ['shiftY', 'sl', 'Shift Y', rg(-8000, 8000, 'px', 1), 0],
            TRACK_REF
        ],
        extra: function (L, p, ctx) {
            var q2 = {}, k;
            for (k in p) { if (p.hasOwnProperty(k)) { q2[k] = p[k]; } }
            q2.ref = ctx.comp.time;
            var s = lockShift(L, q2);
            return { ref: q2.ref, shiftX: s[0], shiftY: s[1] };
        },
        update: function (L, p) {
            if (!(p.hasOwnProperty('center') || p.hasOwnProperty('tracker') || p.hasOwnProperty('point') || p.hasOwnProperty('ref'))) { return; }
            var v = readControls(L, this);
            for (var k in p) { if (p.hasOwnProperty(k)) { v[k] = p[k]; } }
            var s = lockShift(L, v);
            setControls(L, this, { shiftX: s[0], shiftY: s[1] });
        }
    }, function (L) {
        var d = TOOLS.lockOn, K = kx(d), on = onX(d);
        var head = [xTrack(d, 'layer'), 'var sfS = clamp(' + K('Strength') + ', 0, 100) / 100, sfR = ' + K('Reference Time') + ';'].join('\n');
        setBlock(tr(L).property('ADBE Anchor Point'), d.id, 40, wrapFn([head, 'var sfP = null;',
            'try { if (' + on + ') { var sfQ = Math.max(1, Math.round(' + K('Point') + ')), sfA = sfAt(sfQ, time), sfB = sfAt(sfQ, sfR); sfP = [sfB[0] + (sfA[0] - sfB[0]) * sfS, sfB[1] + (sfA[1] - sfB[1]) * sfS]; } } catch (err) { sfP = null; }'].join('\n'),
            'if (sfP == null) { return v; }\nif (v.length > 2) { return [sfP[0], sfP[1], v[2]]; }\nreturn sfP;'));
        applyPosBlock(L, d.id, 40, ['var sfDx = 0, sfDy = 0;', 'if (' + on + ') { sfDx = ' + K('Shift X') + '; sfDy = ' + K('Shift Y') + '; }'].join('\n'), false);
        setBlock(tr(L).property('ADBE Rotate Z'), d.id, 40, wrapFn([head, 'var sfT = 0;',
            'try { if (' + on + ' && ' + K('Lock Rotation') + ' != 0) { sfT = -sfTurn(sfR, time) * sfS; } } catch (err) { sfT = 0; }'].join('\n'), 'return v + sfT;'));
        setBlock(tr(L).property('ADBE Scale'), d.id, 40, wrapFn([head, 'var sfK = 1;',
            'if (' + on + ') {',
            '  try { if (' + K('Lock Scale') + ' != 0) { var sfL1 = sfLen(time); if (sfL1 > 0.001) { sfK = 1 + (sfLen(sfR) / sfL1 - 1) * sfS; } } } catch (err) { sfK = 1; }',
            '  sfK *= Math.max(' + K('Zoom') + ', 1) / 100;',
            '}'].join('\n'),
            'if (v.length > 2) { return [v[0] * sfK, v[1] * sfK, v[2]]; }\nreturn [v[0] * sfK, v[1] * sfK];'));
    });

    // ---------------- Tracked Blur: blur, pixelate or a bar that follows a track point (faces, plates) ----------------
    creatorTool({
        id: 'trackCensor', title: 'Tracked Blur', prefix: 'Tracked Blur - ',
        controls: TRACK_PICK.concat([
            ['point', 'sl', 'Point', rg(1, 4, '', 1), 1],
            ['style', 'dd', 'Style', dd('Blur|Pixelate|Bar', 'blur|pixelate|bar'), 'blur'],
            ['shape', 'dd', 'Shape', dd('Ellipse|Rectangle', 'ellipse|rect'), 'ellipse'],
            ['width', 'sl', 'Width', rg(10, 1200, 'px', 1), 220],
            ['height', 'sl', 'Height', rg(10, 1200, 'px', 1), 260],
            ['amount', 'sl', 'Amount', rg(1, 120, 'px', 1), 30],
            ['feather', 'sl', 'Feather', rg(0, 200, 'px', 1), 24],
            ['color', 'co', 'Bar Color', null, '#000000'],
            ['offsetX', 'sl', 'Offset X', rg(-600, 600, 'px', 1), 0],
            ['offsetY', 'sl', 'Offset Y', rg(-600, 600, 'px', 1), 0],
            TRACK_SMOOTH
        ]),
        extra: function (D, p, ctx) { var x = sourceExtra(ctx, p); delete x.ref; return x; }
    }, makeAdjust('SaaSFlow Tracked Blur'), function (A, p) {
        var d = TOOLS.trackCensor, K = kx(d), on = onX(d), st = 'Math.round(' + K('Style') + ')';
        var m = addMask(A, 'Tracked Area');
        try { m.maskMode = MaskMode.ADD; } catch (e0) {}
        setExpr(m.property('ADBE Mask Shape'), [xTrack(d, 'comp'),
            'var sfC = [thisComp.width / 2, thisComp.height / 2];',
            'try { sfC = sfAt(Math.max(1, Math.round(' + K('Point') + ')), time); } catch (err) {}',
            'sfC = [sfC[0] + ' + K('Offset X') + ', sfC[1] + ' + K('Offset Y') + '];',
            'var sfW = Math.max(' + K('Width') + ', 1) / 2, sfH = Math.max(' + K('Height') + ', 1) / 2, sfQ = 0.5523;',
            'if (Math.round(' + K('Shape') + ') == 2) {',
            '  createPath([[sfC[0] - sfW, sfC[1] - sfH], [sfC[0] + sfW, sfC[1] - sfH], [sfC[0] + sfW, sfC[1] + sfH], [sfC[0] - sfW, sfC[1] + sfH]], [], [], true);',
            '} else {',
            '  createPath([[sfC[0], sfC[1] - sfH], [sfC[0] + sfW, sfC[1]], [sfC[0], sfC[1] + sfH], [sfC[0] - sfW, sfC[1]]],',
            '    [[-sfW * sfQ, 0], [0, -sfH * sfQ], [sfW * sfQ, 0], [0, sfH * sfQ]], [[sfW * sfQ, 0], [0, sfH * sfQ], [-sfW * sfQ, 0], [0, -sfH * sfQ]], true);',
            '}'].join('\n'));
        setExpr(m.property('ADBE Mask Feather'), 'var sfF = Math.max(' + K('Feather') + ', 0); [sfF, sfF];');
        var bl = rigFx(A, d, 'ADBE Gaussian Blur 2', 'Blur FX');
        wire(bl, [[['ADBE Gaussian Blur 2-0001', 1], onOr(d, '', st + ' == 1 ? Math.max(' + K('Amount') + ', 0) : 0', '0')], [['ADBE Gaussian Blur 2-0003', 3], 1]]);
        var mo = rigFx(A, d, 'ADBE Mosaic', 'Pixel FX');
        var cells = '(' + on + ' && ' + st + ' == 2 ? Math.max(' + K('Amount') + ', 2) : 1)';
        wire(mo, [[['ADBE Mosaic-0001', 1], 'clamp(Math.round(thisComp.width / ' + cells + '), 1, 4000);'],
            [['ADBE Mosaic-0002', 2], 'clamp(Math.round(thisComp.height / ' + cells + '), 1, 4000);'], [['ADBE Mosaic-0003', 3], 1]]);
        // the bar: the bar colour over the masked area (see tintFx: a Fill switched off by its Opacity cut a hole)
        tintFx(A, d, 'Bar FX', K('Bar Color'), '(' + on + ' && ' + st + ' == 3) ? 100 : 0');
    });
    needTrack(TOOLS.trackCensor);
