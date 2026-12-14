/*
 * SaaSFlow - Premiere Pro host script (ExtendScript, ES3)
 * The panel runs in Premiere Pro too, with only the tools that can work there. Premiere Pro has no expressions,
 * no layers and none of the After Effects effects, so: Elastic End writes its settle as keyframes on the keyed
 * Motion settings of the selected clips (one key a frame), and the Sound Library and the Sound Designer put
 * their sound on a free audio track. js/cep.js loads this file in Premiere Pro; jsx/host.jsx is After Effects'.
 *
 * build/build.mjs writes extension/jsx/ppro.jsx from src/ppro.jsx with the version filled in: edit src/ppro.jsx.
 */
var SaaSFlow = (function () {
    var VERSION = '@VERSION@';
    var TPS = 254016000000;          // Premiere Pro ticks in a second
    var BIN_NAME = 'SaaSFlow Sounds';
    var AUDIO_EXT = /\.(wav|aif|aiff|mp3|m4a|aac|ogg|flac|wma)$/i;
    var EXT_ROOT = '';
    // what Elastic End wrote in this session, by clip and setting: the keys there before and the keys it added,
    // so that applying again starts from the original keys instead of piling one settle on another
    var BAKED = {};

    // ------------------------------------------------------------------ small ES3 helpers
    function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function isArr(v) { return Object.prototype.toString.call(v) === '[object Array]'; }
    function quote(s) {
        s = String(s);
        var r = '"', i, c, h;
        for (i = 0; i < s.length; i++) {
            c = s.charCodeAt(i);
            if (c === 34) { r += '\\"'; } else if (c === 92) { r += '\\\\'; }
            else if (c < 32 || c > 126) { h = c.toString(16); r += '\\u' + ('0000' + h).substr(h.length); }
            else { r += s.charAt(i); }
        }
        return r + '"';
    }
    // JSON with every character past ASCII escaped, so that clip and file names survive the trip to the panel
    function enc(v) {
        var i, out, k;
        if (v === null || v === undefined) { return 'null'; }
        if (typeof v === 'number') { return isFinite(v) ? String(v) : 'null'; }
        if (typeof v === 'boolean') { return v ? 'true' : 'false'; }
        if (typeof v === 'string') { return quote(v); }
        if (isArr(v)) { out = []; for (i = 0; i < v.length; i++) { out.push(enc(v[i])); } return '[' + out.join(',') + ']'; }
        out = [];
        for (k in v) { if (v.hasOwnProperty(k) && typeof v[k] !== 'function') { out.push(quote(k) + ':' + enc(v[k])); } }
        return '{' + out.join(',') + '}';
    }
    // the panel's settings (JSON from js/cep.js), checked as json2.js does before eval: ES3 has no JSON
    function dec(s) {
        if (s === undefined || s === null || s === '') { return {}; }
        if (typeof s !== 'string') { return s; }
        var x = s.replace(/\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g, '@')
            .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, ']')
            .replace(/(?:^|:|,)(?:\s*\[)+/g, '');
        if (!/^[\],:{}\s]*$/.test(x)) { return {}; }
        try { return eval('(' + s + ')') || {}; } catch (e) { return {}; }
    }
    function ok(n, extra) {
        var r = { ok: true, code: 'applied', n: n }, k;
        if (extra) { for (k in extra) { if (extra.hasOwnProperty(k)) { r[k] = extra[k]; } } }
        return r;
    }
    function fail(code, msg) { return { ok: false, code: code, msg: msg || code }; }

    // ------------------------------------------------------------------ time: Premiere Pro counts in ticks
    function tk(t) { return Math.round(Number(t.ticks)); }
    function at(ticks) { var x = new Time(); x.ticks = String(Math.round(ticks)); return x; }
    function seqOf() { try { return app.project.activeSequence || null; } catch (e) { return null; } }
    function frameTicks(seq) { var f = Number(seq.timebase); return f > 0 ? f : TPS / 30; }
    function playhead(seq) { try { return tk(seq.getPlayerPosition()) / TPS; } catch (e) { return 0; } }
    function selClips(seq) {
        var all = null, out = [], i;
        try { all = seq.getSelection(); } catch (e) { all = null; }
        if (all) { for (i = 0; i < all.length; i++) { if (all[i]) { out.push(all[i]); } } }
        return out;
    }
    function isVideo(c) { try { return String(c.mediaType) === 'Video'; } catch (e) { return false; } }
    function clipId(c) {
        try { if (c.nodeId) { return String(c.nodeId); } } catch (e) { }
        return String(c.name) + '@' + tk(c.start);
    }

    // ------------------------------------------------------------------ the keyed Motion settings of a clip
    function motionOf(clip) {
        var cs = null, i, c, v;
        try { cs = clip.components; } catch (e) { cs = null; }
        if (!cs) { return null; }
        for (i = 0; i < cs.numItems; i++) { c = cs[i]; if (c && (c.matchName === 'AE.ADBE Motion' || c.displayName === 'Motion')) { return c; } }
        // Premiere Pro in another language: the component whose first setting is a point (Position)
        for (i = 0; i < cs.numItems; i++) {
            c = cs[i];
            try { v = c.properties.numItems >= 5 ? c.properties[0].getValue() : null; } catch (e2) { v = null; }
            if (isArr(v) && v.length === 2) { return c; }
        }
        return null;
    }
    // Position, Scale, Scale Width, Rotation, Anchor Point (and Crop where it has keys): numbers and points
    function keyedParams(clip) {
        var m = motionOf(clip), out = [], i, pr, v, ks;
        if (!m) { return out; }
        for (i = 0; i < m.properties.numItems; i++) {
            pr = m.properties[i];
            try {
                if (!pr || !pr.isTimeVarying() || /flicker/i.test(String(pr.displayName))) { continue; }
                ks = pr.getKeys();
                if (!ks || !ks.length) { continue; }
                v = pr.getValueAtKey(ks[0]);
            } catch (e) { continue; }
            if (typeof v === 'number' || (isArr(v) && typeof v[0] === 'number')) { out.push({ p: pr, i: i, n: ks.length }); }
        }
        return out;
    }
    function keySet(pr) {
        var ks = null, out = [], i;
        try { ks = pr.getKeys(); } catch (e) { ks = null; }
        if (ks) { for (i = 0; i < ks.length; i++) { out.push(tk(ks[i])); } }
        return out;
    }
    // puts back the keys that were there before an earlier apply, if the keys are still the ones it left
    function restore(pr, rec) {
        var now = keySet(pr), want = {}, i;
        if (now.length !== rec.orig.length + rec.added.length) { return false; }
        for (i = 0; i < rec.orig.length; i++) { want[rec.orig[i][0]] = 1; }
        for (i = 0; i < rec.added.length; i++) { want[rec.added[i]] = 1; }
        for (i = 0; i < now.length; i++) { if (!want[now[i]]) { return false; } }
        for (i = 0; i < rec.added.length; i++) { pr.removeKey(at(rec.added[i])); }
        for (i = 0; i < rec.orig.length; i++) { pr.setValueAtKey(at(rec.orig[i][0]), rec.orig[i][1], i === rec.orig.length - 1); }
        return true;
    }

    // ------------------------------------------------------------------ vectors (a number is a vector of one)
    function vec(v) { var o = [], i; if (isArr(v)) { for (i = 0; i < v.length; i++) { o.push(Number(v[i])); } return o; } return [Number(v)]; }
    function vsub(a, b) { var o = [], i; for (i = 0; i < a.length; i++) { o.push(a[i] - (b[i] || 0)); } return o; }
    function vadd(a, b) { var o = [], i; for (i = 0; i < a.length; i++) { o.push(a[i] + (b[i] || 0)); } return o; }
    function vmul(a, s) { var o = [], i; for (i = 0; i < a.length; i++) { o.push(a[i] * s); } return o; }
    function vdot(a, b) { var s = 0, i; for (i = 0; i < a.length; i++) { s += a[i] * (b[i] || 0); } return s; }
    function vlen(a) { return Math.sqrt(vdot(a, a)); }

    // ------------------------------------------------------------------ Elastic End
    // Key k (counted from 1) of one keyed setting: the same steps as the After Effects expression
    // (src/host/62-tools-keys.jsx) and the panel preview (js/preview/pv-keys.js), along the way the move arrives.
    // Everything that does not depend on the time is worked out once here; eeAt gives the change at a time.
    function eePlan(V, kt, kv, k, p, s0, FD) {
        var ty = p.style === 'bounce' ? 2 : 1, ns = clamp(Math.round(num(p.swings, 2)), 1, 20), du = Math.max(num(p.duration, 0.8), 0.02);
        var dd = 1 - clamp(num(p.decay, 50), 0, 100) / 100, on = p.timing === 'on';
        var t0 = kt[k - 2], t1 = kt[k - 1], dT = t1 - t0, Dd = du, A = kv[k - 2], B = kv[k - 1], L = vlen(vsub(B, A));
        if (!(dT > 0) || !(L > 1e-6)) { return null; }
        if (on) { Dd = Math.min(du, 0.6 * dT); }
        var e = Math.min(FD / 4, dT / 40);
        if (vlen(vsub(B, V(t1 - e))) > 0.5 * L) { return null; }
        var dv = vsub(B, V(t1 - 0.1 * dT)), dl = vlen(dv), u = dl > L * 1e-4 ? vmul(dv, 1 / dl) : vmul(vsub(B, A), 1 / L), b = vdot(B, u);
        function pr(x) { return vdot(V(x), u); }
        var a0 = t0 + 0.2 * dT, st = 0.55 * dT / 12, p0 = pr(a0), sv = [], sp = -1, j = 0, i, p1, dn, dj = 0;
        for (i = 0; i < 12; i++) { p1 = pr(a0 + (i + 1) * st); sv.push(p1 - p0); if (p1 - p0 >= 0.995 * sp) { sp = Math.max(sp, p1 - p0); j = i; } p0 = p1; }
        if (j > 0 && j < 11) { dn = sv[j - 1] - 2 * sv[j] + sv[j + 1]; if (dn < -1e-9 * L) { dj = clamp(0.5 * (sv[j - 1] - sv[j + 1]) / dn, -0.5, 0.5); } }
        var ts = a0 + (j + 0.5 + dj) * st, mu = (ts - t0) / dT;
        var us = pr(ts) - b, ws = (pr(ts + e) - pr(ts - e)) / (2 * e);
        if (!(us < -1e-4 * L)) { return null; }
        ws = Math.max(ws, 0.05 * L / dT);
        var P = s0 * L, q = Math.sqrt(dd), tpN = Dd / (2 * ns + 1), lam = dT, g, lo, hi, it;
        var Sx = on ? 0.6 * dT : Dd + 1.5 * dT, Tx = on ? 0.6 * Sx : 0.6 * (Dd + dT);
        // nothing in the settle moves faster than three times the keys' own speed: it takes longer instead, up to
        // Sx, and the last swings that still do not fit are left out
        function geo(lm) {
            var w = ws * dT / lm, Vx = 3 * ws, m, tp = 0, T1 = 0, hh = 0, S, nn, Tq = 1, hm;
            if (ty === 2) {
                for (nn = ns; nn >= 1; nn--) {
                    Tq = (q < 0.999999) ? (1 - q) / (1 - Math.pow(q, nn)) : 1 / nn;
                    T1 = Math.max(4 * P / Vx, Dd * Tq); if (nn === 1 || T1 / Tq <= Sx) { break; }
                }
                T1 = Math.min(T1, Sx * Tq); m = clamp(4 * P / T1, w, Math.min(1.6 * w, Math.max(w, Vx))); S = T1 / Tq;
            } else {
                m = clamp(Math.PI * P / (2 * tpN), 0.6 * w, 1.6 * w); tp = Math.PI * P / (2 * m);
                if (tp > 0.6 * Dd) { tp = 0.6 * Dd; m = Math.PI * P / (2 * tp); }
                if (m > Vx) { tp = Math.min(Math.PI * P / (2 * Vx), Tx); m = Math.PI * P / (2 * tp); }
                hm = Math.PI * P / (2 * Math.max(Vx, m));
                for (nn = ns; nn >= 1; nn--) {
                    hh = Math.max((Math.max(Dd, tp / 0.6) - tp) / nn, hm * (nn > 1 ? 1 + dd : 1)); if (nn === 1 || tp + nn * hh <= Sx) { break; }
                }
                hh = Math.min(hh, (Sx - tp) / nn); S = tp + nn * hh;
            }
            var Ta = -2 * us / (w + m);
            return { w: w, m: m, tp: tp, T1: T1, hh: hh, n: nn, Ta: Ta, tc: t0 + mu * lm + Ta, S: S };
        }
        g = geo(dT);
        if (on && g.tc + g.S > t1) {
            lo = 0.02 * dT; hi = dT;
            for (it = 0; it < 30; it++) { lam = (lo + hi) / 2; g = geo(lam); if (g.tc + g.S > t1) { hi = lam; } else { lo = lam; } }
            lam = lo; g = geo(lam);
        }
        return { ty: ty, on: on, t0: t0, t1: t1, dT: dT, du: du, B: B, u: u, us: us, q: q, dd: dd, P: P, g: g, lam: lam, tsl: t0 + mu * lam };
    }
    // what the plan changes at time t (a vector), or null
    function eeAt(Q, t, V) {
        var g = Q.g, x = t - g.tc, y = 0, a, c, Ti, Hi, hh, z, n, Ei, Ej, i, bs;
        if ((Q.on ? t < Q.t0 : t < Q.t0 + 0.2 * Q.dT) || t > Q.t1 + Q.du + 2 * Q.dT) { return null; }
        if (t < Q.tsl) {
            if (!Q.on) { return null; }
            bs = (Q.lam >= Q.dT || t <= Q.t0) ? V(t) : (t >= Q.t0 + Q.lam ? Q.B : V(Q.t0 + (t - Q.t0) * Q.dT / Q.lam));
            return vsub(bs, V(t));
        }
        if (x < 0) {
            a = (t - Q.tsl) / g.Ta;
            y = Q.us + g.Ta * (g.w * a + (g.m - g.w) * (a * a * a - a * a * a * a / 2));
        } else if (x > g.S) {
            if (t >= Q.t1) { return null; }
        } else if (Q.ty === 2) {
            c = 0; Ti = g.T1; Hi = Q.P;
            for (i = 0; i < g.n && Ti > 1e-6; i++) { if (x < c + Ti) { y = -4 * Hi * (x - c) * (Ti - x + c) / (Ti * Ti); break; } c += Ti; Ti *= Q.q; Hi *= Q.dd; }
        } else if (x < g.tp) { y = Q.P * Math.sin(Math.PI * x / (2 * g.tp)); } else {
            hh = g.hh; z = x - g.tp; n = Math.floor(z / hh);
            if (n < g.n) { Ei = Q.P * Math.pow(-Q.dd, n); Ej = (n + 1 < g.n) ? Q.P * Math.pow(-Q.dd, n + 1) : 0; y = Ei + (Ej - Ei) * (1 - Math.cos(Math.PI * (z - n * hh) / hh)) / 2; }
        }
        var nw = vadd(Q.B, vmul(Q.u, y));
        return t >= Q.t1 ? vsub(nw, Q.B) : vsub(nw, V(t));
    }
    function keyN(kt, t) { var n = 0, i; for (i = 0; i < kt.length; i++) { if (kt[i] <= t + 1e-9) { n = i + 1; } } return n; }
    // the value at time t with the settles of the keys around it ({ v, a: whether any settle changes it })
    function eeVal(V, plans, kt, every, t) {
        var v = V(t), n = kt.length, nk = keyN(kt, t), lo, hi, k, c, act = false;
        if (every) { lo = Math.max(2, nk - 8); hi = Math.min(n, nk + 1); } else { lo = (nk >= n - 1) ? n : 0; hi = lo; }
        for (k = lo; k >= 2 && k <= hi; k++) { if (plans[k]) { c = eeAt(plans[k], t, V); if (c !== null) { v = vadd(v, c); act = true; } } }
        return { v: v, a: act };
    }
    // writes the settle of one keyed setting as keys, one each frame of the sequence, from the key before the
    // settle to where it rests (and on to the next original key, so that no original stretch is cut in two)
    function eeParam(seq, clip, it, p, s0, every) {
        var pr = it.p, id = clipId(clip) + ':' + it.i, rec = BAKED[id], back = 0;
        if (rec) { back = restore(pr, rec) ? 1 : 0; delete BAKED[id]; }
        if (!(s0 > 0)) { return { back: back, w: 0 }; }
        var ks = pr.getKeys() || [], n = ks.length, FT = frameTicks(seq), FD = FT / TPS, i, k, f;
        if (n < 2) { return { back: back, w: 0 }; }
        // keys count from the start of the clip's media: clip time = sequence time + sh
        var S0 = tk(clip.start), I0 = tk(clip.inPoint), O0 = tk(clip.outPoint), sh = I0 - S0;
        var kt = [], kv = [], orig = [], have = {}, scalar = !isArr(pr.getValueAtKey(ks[0])), cache = {};
        for (i = 0; i < n; i++) {
            orig.push([tk(ks[i]), pr.getValueAtKey(ks[i])]);
            have[orig[i][0]] = 1;
            kt.push(orig[i][0] / TPS);
            kv.push(vec(orig[i][1]));
        }
        function V(x) {
            var q = Math.round(x * TPS);
            if (!cache.hasOwnProperty(q)) { cache[q] = vec(pr.getValueAtTime(at(q))); }
            return cache[q];
        }
        var plans = {}, beg = Infinity, end = -Infinity, pl;
        for (k = every ? 2 : n; k <= n; k++) {
            pl = eePlan(V, kt, kv, k, p, s0, FD);
            if (pl) { plans[k] = pl; beg = Math.min(beg, kt[k - 2]); end = Math.max(end, kt[k - 1] + pl.du + 2 * pl.dT); }
        }
        if (beg === Infinity) { return { back: back, w: 0 }; }
        var fMin = Math.ceil((Math.max(beg * TPS, I0) - sh) / FT - 1e-6), fMax = Math.floor((O0 - sh) / FT + 1e-6);
        var f1 = Math.min(fMax, Math.floor((end * TPS - sh) / FT + 1e-6)), last = -1;
        for (f = fMin; f <= f1; f++) { if (eeVal(V, plans, kt, every, (f * FT + sh) / TPS).a) { last = f; } }
        if (last < 0) { return { back: back, w: 0 }; }
        var fE = Math.min(last + 1, fMax), tE = (fE * FT + sh) / TPS;
        for (i = 0; i < n; i++) { if (kt[i] > tE + 1e-9) { fE = Math.min(fMax, Math.ceil((orig[i][0] - sh) / FT - 1e-6)); break; } }
        var out = [], T, w = 0;
        for (f = fMin; f <= fE; f++) { T = f * FT + sh; out.push([T, eeVal(V, plans, kt, every, T / TPS).v]); }
        // original keys in that stretch that are off the frames follow the new curve too
        for (i = 0; i < n; i++) {
            T = orig[i][0];
            if (T > fMin * FT + sh && T < fE * FT + sh && (T - sh) % FT !== 0) { out.push([T, eeVal(V, plans, kt, every, T / TPS).v]); }
        }
        for (i = 0; i < out.length; i++) {
            T = at(out[i][0]);
            if (!have[out[i][0]]) { pr.addKey(T); }
            pr.setValueAtKey(T, scalar ? out[i][1][0] : out[i][1], i === out.length - 1);
            w++;
        }
        var now = keySet(pr), added = [];
        for (i = 0; i < now.length; i++) { if (!have[now[i]]) { added.push(now[i]); } }
        BAKED[id] = { orig: orig, added: added };
        return { back: back, w: w };
    }
    function eeApply(p) {
        var seq = seqOf();
        if (!seq) { return fail('noComp'); }
        var cs = selClips(seq), s0 = clamp(num(p.strength, 20), 0, 200) / 100, every = p.keys === 'every';
        var i, j, ps, r, nC = 0, nW = 0, seen = 0, got;
        for (i = 0; i < cs.length; i++) {
            if (!isVideo(cs[i])) { continue; }
            seen++;
            ps = keyedParams(cs[i]);
            got = 0;
            for (j = 0; j < ps.length; j++) {
                r = eeParam(seq, cs[i], ps[j], p, s0, every);
                nW += r.w;
                if (r.w > 0 || r.back > 0) { got = 1; }
            }
            nC += got;
        }
        if (!seen) { return fail('noSel'); }
        if (!(s0 > 0)) { return ok(nC, { msgKey: 'pp.cleared' }); }
        if (!nW) { return fail('noKeys'); }
        return ok(nC, { msgKey: 'pp.baked', keys: nW });
    }

    // ------------------------------------------------------------------ sounds
    function binType() { try { if (ProjectItemType.BIN !== undefined) { return ProjectItemType.BIN; } } catch (e) { } return 2; }
    function samePath(a, b) { return String(a).replace(/\\/g, '/').toLowerCase() === String(b).replace(/\\/g, '/').toLowerCase(); }
    function kids(bin) {
        var out = [], i, ch = null;
        try { ch = bin.children; } catch (e) { ch = null; }
        if (ch) { for (i = 0; i < ch.numItems; i++) { if (ch[i]) { out.push(ch[i]); } } }
        return out;
    }
    function soundBin() {
        var root = app.project.rootItem, B = binType(), ks = kids(root), i, b = null;
        for (i = 0; i < ks.length; i++) { if (ks[i].type === B && ks[i].name === BIN_NAME) { return ks[i]; } }
        try { b = root.createBin(BIN_NAME); } catch (e) { b = null; }
        if (b) { return b; }
        ks = kids(root);
        for (i = 0; i < ks.length; i++) { if (ks[i].type === B && ks[i].name === BIN_NAME) { return ks[i]; } }
        return root;
    }
    function findIn(bin, path) {
        var ks = kids(bin), B = binType(), i, mp;
        for (i = 0; i < ks.length; i++) {
            if (ks[i].type === B) { continue; }
            try { mp = ks[i].getMediaPath(); } catch (e) { mp = ''; }
            if (mp && samePath(mp, path)) { return ks[i]; }
        }
        return null;
    }
    // the sound's project item: the one imported before, or a new import into the SaaSFlow Sounds bin
    function sndItem(f) {
        var bin = soundBin(), it = findIn(bin, f.fsName);
        if (it) { return it; }
        try { app.project.importFiles([f.fsName], true, bin, false); } catch (e) { return null; }
        return findIn(bin, f.fsName) || findIn(app.project.rootItem, f.fsName);
    }
    function sndLen(it) {
        var d = 0;
        try { d = (tk(it.getOutPoint()) - tk(it.getInPoint())) / TPS; } catch (e) { d = 0; }
        return d > 0 ? d : 2;
    }
    // where the sound goes, in seconds on frames of the sequence: the playhead, the start of each selected
    // clip, or each sequence marker (moved by the nudge)
    function sndTimes(seq, p) {
        var where = p.at || 'playhead', off = num(p.offset, 0), FT = frameTicks(seq), raw = [], out = [], cs, i, j, m, mk, t, dup, guard = 0;
        if (where === 'layers') {
            cs = selClips(seq);
            for (i = 0; i < cs.length; i++) { raw.push(tk(cs[i].start) / TPS); }
        } else if (where === 'markers') {
            try { mk = seq.markers; m = mk.getFirstMarker(); while (m && guard++ < 2000) { raw.push(tk(m.start) / TPS); m = mk.getNextMarker(m); } } catch (e) { }
        } else { raw.push(playhead(seq)); }
        for (i = 0; i < raw.length; i++) {
            t = Math.max(0, Math.round((raw[i] + off) * TPS / FT)) * FT / TPS;
            dup = false;
            for (j = 0; j < out.length; j++) { if (Math.abs(out[j] - t) < 1e-6) { dup = true; } }
            if (!dup) { out.push(t); }
        }
        return out;
    }
    // the first unlocked audio track with nothing on it from t to t + D: a sound never covers another clip
    function freeTrack(seq, t, D) {
        var tr = null, n = 0, i, j, cl, busy;
        try { tr = seq.audioTracks; n = tr.numTracks; } catch (e) { return null; }
        for (i = 0; i < n; i++) {
            try { if (tr[i].isLocked()) { continue; } } catch (e2) { }
            busy = false; cl = tr[i].clips;
            for (j = 0; j < cl.numItems; j++) {
                if (tk(cl[j].start) / TPS < t + D - 1e-4 && tk(cl[j].end) / TPS > t + 1e-4) { busy = true; break; }
            }
            if (!busy) { return tr[i]; }
        }
        return null;
    }
    function levelParam(c) {
        var cs = c.components, i, j, pr;
        for (i = 0; i < cs.numItems; i++) {
            for (j = 0; j < cs[i].properties.numItems; j++) { pr = cs[i].properties[j]; if (pr && pr.displayName === 'Level') { return pr; } }
        }
        try { return cs[0].properties[1]; } catch (e) { return null; }
    }
    // the clip's volume: Premiere Pro scripts give the level as 0..1 for -inf..+15 dB, so 0 dB is 10^(-15/20)
    function placeLevel(tr, t, db) {
        var cl = tr.clips, j, c = null, pr;
        for (j = 0; j < cl.numItems; j++) { if (Math.abs(tk(cl[j].start) / TPS - t) < 0.001) { c = cl[j]; } }
        if (!c) { return; }
        pr = levelParam(c);
        if (pr) { try { pr.setValue(Math.pow(10, (db - 15) / 20), true); } catch (e) { } }
    }
    function sndApply(p) {
        var seq = seqOf();
        if (!seq) { return fail('noComp'); }
        var f = null;
        if (p.file) { f = new File(String(p.file)); }
        if ((!f || !f.exists) && p.rel && EXT_ROOT) { f = new File(EXT_ROOT + '/' + p.rel); }
        if (!f) { return fail('noSound'); }
        if (!f.exists) { return fail('fileMissing'); }
        var ts = sndTimes(seq, p);
        if (!ts.length) { return fail(p.at === 'markers' ? 'noMarkers' : 'noSel'); }
        var it = sndItem(f);
        if (!it) { return fail('importFailed'); }
        var D = sndLen(it), db = num(p.level, 0), n = 0, skip = 0, i, tr;
        for (i = 0; i < ts.length; i++) {
            tr = freeTrack(seq, ts[i], D);
            if (!tr) { skip++; continue; }
            tr.overwriteClip(it, at(ts[i] * TPS));
            if (Math.abs(db) > 0.01) { placeLevel(tr, ts[i], db); }
            n++;
        }
        if (!n) { return fail('noFreeTrack'); }
        return ok(n, { msgKey: skip ? 'pp.soundSkipped' : 'audio.added', name: String(it.name), skip: skip });
    }
    function saveDir() {
        var base = null, d;
        try { if (app.project.path) { base = new File(app.project.path).parent; } } catch (e) { base = null; }
        if (!base || !base.exists) { base = Folder.myDocuments; }
        d = new Folder(base.fsName + '/' + BIN_NAME);
        if (!d.exists) { d.create(); }
        return d.exists ? d : null;
    }
    function b64bin(s) {
        var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', out = [], i, c, n = 0, bits = 0;
        for (i = 0; i < s.length; i++) {
            c = A.indexOf(s.charAt(i));
            if (c < 0) { continue; }
            n = ((n << 6) | c) & 0xffffff; bits += 6;
            if (bits >= 8) { bits -= 8; out.push(String.fromCharCode((n >> bits) & 255)); }
        }
        return out.join('');
    }
    function sndClean(s) { return String(s || 'SaaSFlow Sound').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').substr(0, 80) || 'SaaSFlow Sound'; }
    function sndWrite(p) {
        var D = saveDir(), nm, f, k = 2;
        if (!D) { return fail('folderMissing'); }
        nm = sndClean(p.name); f = new File(D.fsName + '/' + nm + '.wav');
        while (f.exists && k < 999) { f = new File(D.fsName + '/' + nm + ' ' + k + '.wav'); k++; }
        f.encoding = 'BINARY';
        if (!f.open('w')) { return fail('writeFailed'); }
        f.write(b64bin(String(p.b64 || '')));
        f.close();
        return { ok: true, file: f.fsName };
    }
    function sndName(F) { try { return F.displayName || decodeURI(F.name); } catch (e) { return String(F.name); } }
    function sndScan(F, rel, out, depth) {
        if (depth > 6 || out.length >= 3000) { return; }
        var list = [], files = [], dirs = [], i;
        try { list = F.getFiles() || []; } catch (e) { list = []; }
        for (i = 0; i < list.length; i++) { if (list[i] instanceof Folder) { dirs.push(list[i]); } else if (AUDIO_EXT.test(list[i].name)) { files.push(list[i]); } }
        var byName = function (a, b) { var x = sndName(a).toLowerCase(), y = sndName(b).toLowerCase(); return x < y ? -1 : (x > y ? 1 : 0); };
        files.sort(byName); dirs.sort(byName);
        for (i = 0; i < files.length && out.length < 3000; i++) { out.push({ n: sndName(files[i]), p: files[i].fsName, d: rel }); }
        for (i = 0; i < dirs.length && out.length < 3000; i++) {
            if (sndName(dirs[i]).charAt(0) === '.') { continue; }
            sndScan(dirs[i], rel ? rel + '/' + sndName(dirs[i]) : sndName(dirs[i]), out, depth + 1);
        }
    }
    function sndQuery(p) {
        var d = null, root, out, D;
        if (p.op === 'pick') {
            try { d = Folder.selectDialog('SaaSFlow: choose your sound effects folder'); } catch (e) { d = null; }
            return d ? { ok: true, dir: d.fsName } : { ok: true, cancel: true };
        }
        if (p.op === 'list') {
            root = new Folder(String(p.dir || ''));
            if (!p.dir || !root.exists) { return fail('folderMissing'); }
            out = [];
            sndScan(root, '', out, 0);
            return { ok: true, dir: root.fsName, files: out, more: out.length >= 3000 };
        }
        if (p.op === 'saveDir') { D = saveDir(); return D ? { ok: true, dir: D.fsName } : fail('folderMissing'); }
        if (p.op === 'write') { return sndWrite(p); }
        return { ok: true, ext: EXT_ROOT };
    }

    // ------------------------------------------------------------------ what the panel asks
    // the open sequence and the selected clips, in the shape the After Effects host gives its comp and layers
    function state() {
        var seq = seqOf();
        if (!seq) { return { ok: true, v: VERSION, app: 'PPRO', comp: null, sel: [] }; }
        var FT = frameTicks(seq), cs = selClips(seq), sel = [], i, j, ps, ks, end = 0, vid;
        for (i = 0; i < cs.length && i < 40; i++) {
            ks = 0; vid = isVideo(cs[i]);
            if (vid) { ps = keyedParams(cs[i]); for (j = 0; j < ps.length; j++) { ks += ps[j].n; } }
            sel.push({ i: i + 1, n: String(cs[i].name), t: vid ? 'clip' : 'audio', rigs: [], text: '', keys: ks });
        }
        try { end = Number(seq.end) / TPS; } catch (e) { end = 0; }
        return { ok: true, v: VERSION, app: 'PPRO', sel: sel,
            comp: { id: String(seq.sequenceID), name: String(seq.name), w: num(seq.frameSizeHorizontal, 1920), h: num(seq.frameSizeVertical, 1080),
                fps: Math.round(TPS / FT * 1000) / 1000, t: playhead(seq), d: end > 0 ? end : 0, n: 0, sa: 180, mb: false } };
    }
    function run(fn) {
        try { return enc(fn()); } catch (e) { return enc(fail('error', String((e && e.message) || e))); }
    }
    function isSound(id) { return id === 'soundLibrary' || id === 'soundDesigner'; }
    function notHere() { return enc(fail('unknownTool')); }
    return {
        version: function () { return enc({ ok: true, v: VERSION, app: 'PPRO' }); },
        ext: function (path) { EXT_ROOT = String(path || '').replace(/[\\\/]+$/, ''); return enc({ ok: true }); },
        state: function () { return run(state); },
        apply: function (id, s) {
            return run(function () {
                var p = dec(s);
                if (id === 'elasticEnd') { return eeApply(p); }
                return isSound(id) ? sndApply(p) : fail('unknownTool');
            });
        },
        query: function (id, s) { return run(function () { return isSound(id) ? sndQuery(dec(s)) : fail('unknownTool'); }); },
        // every Premiere Pro tool works in one go: no rigs to read, change or take off
        read: function () { return enc({ ok: true, found: false }); },
        update: notHere,
        remove: notHere,
        key: notHere,
        check: notHere
    };
})();
