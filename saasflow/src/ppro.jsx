/*
 * SaaSFlow - Premiere Pro host script (ExtendScript, ES3)
 * The panel runs in Premiere Pro too, with only the tools that can work there. Premiere Pro has no expressions,
 * no layers and none of the After Effects effects, so: Elastic End writes its settle as keyframes on the keyed
 * Motion settings of the selected clips (one key a frame), and the Sound Library and the Sound Designer put
 * their sound on a free audio track. js/cep.js loads this file in Premiere Pro; jsx/host.jsx is After Effects'.
 *
 * build/build.mjs writes extension/jsx/ppro.jsx from src/ppro.jsx with the version filled in: edit src/ppro.jsx.
 */
// its own name: Premiere Pro also loads jsx/host.jsx (the manifest's ScriptPath), whose SaaSFlow would replace a
// SaaSFlow defined here whenever it loads after this file
var SaaSFlowPP = (function () {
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
    // the self check's sequence and clip while it runs a tool there: the tool works on them and on nothing else,
    // whatever sequence Premiere Pro has open
    var FORCE = null;
    function seqOf() { if (FORCE) { return FORCE.seq; } try { return app.project.activeSequence || null; } catch (e) { return null; } }
    function frameTicks(seq) { var f = Number(seq.timebase); return f > 0 ? f : TPS / 30; }
    function playhead(seq) { try { return tk(seq.getPlayerPosition()) / TPS; } catch (e) { return 0; } }
    function selClips(seq) {
        var all = null, out = [], i;
        if (FORCE) { return FORCE.clips.slice(0); }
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
        var pr = it.p, id = rid(clip, 'elasticEnd', it.i), rec = BAKED[id], back = 0;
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

    // ------------------------------------------------------------------ motion tools, rewritten for Premiere Pro
    // Premiere Pro has no expressions: each tool here works its motion out frame by frame and writes it as keys on
    // the clip's Motion and Opacity settings. What a tool wrote is remembered (BAKED), so that applying it again
    // starts from the clip as it was, and Remove puts the clip back.
    var MAXF = 2700;
    var PI2 = Math.PI * 2;
    var PIV = { top: [0, -0.5], bottom: [0, 0.5], left: [-0.5, 0], right: [0.5, 0], center: [0, 0] };
    var KIND = ['pos', 'scale', 'sw', 'uni', 'rot', 'anc'];
    function rid(clip, tool, slot) { return clipId(clip) + ':' + tool + ':' + slot; }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function r1(x) { return String(Math.round(x * 10) / 10); }
    function onOff(v, d) { return (v === undefined || v === null) ? d : !(v === false || v === 'false' || v === 0 || v === '0'); }
    function hashStr(s) { var h = 7, i; s = String(s); for (i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }
    function hash1(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    function vnoise(seed, x) {
        var i = Math.floor(x), f = x - i, a = hash1(i + seed * 101.3), b = hash1(i + 1 + seed * 101.3);
        f = f * f * (3 - 2 * f);
        return (a + (b - a) * f) * 2 - 1;
    }
    function fbm(seed, x, rough) {
        var v = 0, a = 1, s = 0, i;
        for (i = 0; i < 3; i++) { v += a * vnoise(seed + i * 17.3, x * Math.pow(2, i)); s += a; a *= rough; }
        return v / s;
    }
    function bump(x, c, w) { var d = Math.abs(x - c) / w; return d >= 1 ? 0 : Math.pow(Math.cos(d * Math.PI / 2), 2); }
    function ease(name, u) {
        u = clamp(u, 0, 1);
        if (name === 'linear') { return u; }
        if (name === 'expo') { return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); }
        if (name === 'back') { u -= 1; return u * u * (2.70158 * u + 1.70158) + 1; }
        if (name === 'elastic') { return (u === 0 || u === 1) ? u : Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * PI2 / 3) + 1; }
        if (name === 'inout') { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
        return 1 - Math.pow(1 - u, 3);
    }
    function env(shape, u) {
        u = clamp(u, 0, 1);
        if (shape === 'swell') { return Math.sin(Math.PI * u); }
        if (shape === 'rampUp') { return u; }
        if (shape === 'rampDown') { return 1 - u; }
        if (shape === 'impact') { return Math.exp(-5 * u); }
        return 1;
    }
    // shakes keep the frame's edges out of sight by scaling up a little the whole time (Premiere Pro has no
    // mirrored edges: Mirror works as Zoom there)
    function edges(c, p, shift, rot, o) {
        if (p.edges !== 'none') { o.s = (o.s === undefined ? 1 : o.s) * (1 + 2 * shift / Math.min(c.W, c.H) + Math.abs(rot) * Math.PI / 180); }
        return o;
    }
    // an entrance at e (0 hidden, 1 in place); leaving goes out the other way
    function enter(style, e, d, out) {
        var q = 1 - e, g = out ? -1 : 1;
        if (style === 'none') { return {}; }
        if (style === 'up' || style === 'fadeUp') { return { y: g * d * q, o: e }; }
        if (style === 'down' || style === 'fadeDown') { return { y: -g * d * q, o: e }; }
        if (style === 'left' || style === 'slideLeft') { return { x: g * d * q, o: e }; }
        if (style === 'right' || style === 'slideRight') { return { x: -g * d * q, o: e }; }
        if (style === 'scale') { return { s: 0.6 + 0.4 * e, o: e }; }
        if (style === 'pop') { return { s: Math.max(0, e), o: 3 * e }; }
        if (style === 'rotate') { return { r: -g * 30 * q, s: 0.85 + 0.15 * e, o: e }; }
        if (style === 'blur') { return { s: 1.08 - 0.08 * e, o: e }; }
        return { o: e };
    }
    function mix(a, b) {
        var o = {}, k, m;
        for (k in a) { if (a.hasOwnProperty(k)) { o[k] = a[k]; } }
        for (k in b) {
            if (!b.hasOwnProperty(k)) { continue; }
            m = k === 's' || k === 'sx' || k === 'sy' || k === 'o';
            o[k] = o.hasOwnProperty(k) ? (m ? o[k] * b[k] : o[k] + b[k]) : b[k];
        }
        return o;
    }
    // a drop from 1 to the floor at 0 that bounces, each bounce el times as long and el^2 as high
    function dropOff(T, f, el) {
        var T1 = 0.5 / f, c = T1, du = 2 * T1 * el, h = el * el, x;
        if (T < T1) { x = T / T1; return 1 - x * x; }
        while (du > 0.004 && T > c + du) { c += du; du *= el; h *= el * el; }
        if (du <= 0.004 || h < 1e-4) { return 0; }
        x = (T - c) / du;
        return h * 4 * x * (1 - x);
    }
    // what a tool does to the clip at c.t seconds from its start: x, y (pixels), s, sx, sy (times the scale),
    // r (degrees), o (times the opacity), pvx, pvy (a pivot, in frame widths and heights from the clip's center,
    // that stays in place while the clip turns and scales)
    var CLIP = {
        pulse: function (c, p) {
            var T = c.t - num(p.start, 0), per = Math.max(num(p.period, 1.2), 0.05), a = num(p.amount, 8) / 100, u, v;
            if (T < 0) { return {}; }
            u = (T % per) / per;
            if (p.style === 'heartbeat') { v = bump(u, 0.08, 0.08) + 0.75 * bump(u, 0.3, 0.08); }
            else if (p.style === 'pop') { v = u < 0.25 ? Math.sin(Math.PI * u / 0.25) : 0; }
            else { v = (1 - Math.cos(PI2 * u)) / 2; }
            return { s: 1 + a * v };
        },
        swing: function (c, p) {
            var T = c.t - num(p.start, 0), per = Math.max(num(p.period, 1.6), 0.05), k = 1 - clamp(num(p.decay, 0), 0, 100) / 100, pv = PIV[p.pivot] || PIV.top;
            if (T < 0) { return {}; }
            return { r: num(p.angle, 14) * Math.pow(k, T / per) * Math.sin(PI2 * T / per), pvx: pv[0], pvy: pv[1] };
        },
        spin: function (c, p) {
            var T = c.t - num(p.start, 0), D = Math.max(num(p.duration, 2), 0.05), n = num(p.turns, 1), rep = Math.max(0, Math.round(num(p.repeat, 0))),
                dir = onOff(p.reverse, false) ? -1 : 1, st = p.style || 'loop', k, e;
            if (T < 0) { return {}; }
            if (st === 'loop') { return { r: dir * 360 * n * (rep > 0 ? Math.min(T / D, rep) : T / D) }; }
            k = Math.floor(T / D);
            e = k > rep ? 1 : ease(p.easing || 'inout', (T - k * D) / D);
            if (st === 'flipX') { return { sx: Math.max(0.002, Math.abs(Math.cos(PI2 * n * e))) }; }
            if (st === 'flipY') { return { sy: Math.max(0.002, Math.abs(Math.cos(PI2 * n * e))) }; }
            return { r: dir * 360 * n * e };
        },
        blink: function (c, p) {
            var T = c.t - num(p.start, 0), sp = Math.max(num(p.speed, 2), 0.05), lo = clamp(num(p.minOpacity, 0), 0, 100) / 100, D = num(p.duration, 0), on;
            if (T < 0 || (D > 0 && T > D)) { return {}; }
            if (p.style === 'strobe') { on = Math.floor(T * sp * 4) % 2 === 0; }
            else if (p.style === 'flicker') { on = hash1(Math.floor(T * c.fps) + c.seed) > 0.35; }
            else { on = (T * sp) % 1 < 0.5; }
            return { o: on ? 1 : lo };
        },
        jelly: function (c, p) {
            var T = c.t - num(p.start, 0), rep = num(p.repeat, 0), a = num(p.amount, 18) / 100, f = Math.max(num(p.frequency, 2.5), 0.05),
                d = Math.max(num(p.decay, 2.5), 0), pv = p.pivot === 'center' ? PIV.center : PIV.bottom, w;
            if (T < 0) { return {}; }
            if (rep > 0) { T = T % rep; }
            w = a * Math.sin(PI2 * f * T) * Math.exp(-d * T);
            return { sx: 1 + w, sy: 1 - w, pvx: pv[0], pvy: pv[1] };
        },
        shake: function (c, p) {
            var T = c.t - num(p.start, 0), D = Math.max(num(p.duration, 0.55), 0.02), A = num(p.strength, 22), f = Math.max(num(p.frequency, 9), 0.1), R = num(p.rotation, 0), u, e, s;
            if (T < 0 || T > D) { return {}; }
            u = T / D;
            if (p.style === 'impact') {
                e = Math.exp(-5 * u) * (1 - u);
                return { x: A * e * vnoise(c.seed, f * T), y: A * e * vnoise(c.seed + 7, f * T), r: R * e * vnoise(c.seed + 13, f * T) };
            }
            if (p.style === 'wiggle') {
                e = Math.sin(Math.PI * u);
                return { x: A * e * fbm(c.seed, f * T, 0.5), y: A * e * fbm(c.seed + 7, f * T, 0.5), r: R * e * fbm(c.seed + 13, f * T, 0.5) };
            }
            s = Math.sin(PI2 * f * T) * (1 - u);
            return { x: A * s, r: R * s };
        },
        bounce: function (c, p) {
            var T = Math.max(0, c.t - num(p.start, 0)), el = clamp(num(p.elasticity, 55), 0, 95) / 100, f = Math.max(num(p.frequency, 2.6), 0.1),
                k = Math.max(num(p.decay, 5), 0) * (1.4 - el), D = num(p.distance, 320), dr = p.direction || 'top', v;
            if ((p.mode || 'pop') === 'pop') { return { s: Math.max(0, 1 - Math.exp(-k * T) * Math.cos(PI2 * f * T)) }; }
            v = p.mode === 'drop' ? D * dropOff(T, f, el) : D * Math.exp(-k * T) * Math.cos(PI2 * f * T);
            return { x: dr === 'left' ? -v : (dr === 'right' ? v : 0), y: dr === 'top' ? -v : (dr === 'bottom' ? v : 0) };
        },
        autoInOut: function (c, p) {
            var a = Math.max(num(p.inDur, 0.6), 0.01), b = Math.max(num(p.outDur, 0.5), 0.01), d = num(p.distance, 80), E = p.easing || 'smooth',
                si = p.inStyle || 'up', so = p.outStyle || 'fade', o = {};
            if (si !== 'none' && c.t < a) { o = enter(si, ease(E, c.t / a), d, false); }
            if (so !== 'none' && c.dur - c.t < b) { o = mix(o, enter(so, ease(E, (c.dur - c.t) / b), d, true)); }
            return o;
        },
        'float': function (c, p) {
            var per = Math.max(num(p.period, 3), 0.1), A = num(p.amplitude, 14), R = num(p.rotation, 2), S = num(p.scale, 0) / 100,
                w = PI2 * (c.t + (onOff(p.randomize, true) ? hash1(c.seed) * per : 0)) / per, o = { r: R * Math.sin(w + 1.3), s: 1 + S * Math.sin(w / 2) };
            if (p.style === 'horizontal') { o.x = A * Math.sin(w); }
            else if (p.style === 'drift') { o.x = A * Math.sin(w); o.y = 0.6 * A * Math.sin(2 * w + 0.7); }
            else { o.y = A * Math.sin(w); }
            return o;
        },
        uiSequence: function (c, p) {
            var g = num(p.stagger, 0.08), st = num(p.start, 0) + c.idx * g, D = Math.max(num(p.duration, 0.6), 0.01), d = num(p.distance, 60),
                E = p.easing || 'smooth', m = p.mode || 'in', sty = p.style || 'fadeUp', o = {}, oa;
            if (m !== 'out') { o = enter(sty, ease(E, (c.t - st) / D), d, false); }
            if (m !== 'in') { oa = c.dur - D - (c.n - 1 - c.idx) * g; if (c.t > oa) { o = mix(o, enter(sty, ease(E, 1 - (c.t - oa) / D), d, true)); } }
            return o;
        },
        camShake: function (c, p) {
            var A = num(p.amount, 32), f = Math.max(num(p.frequency, 9), 0.1), ro = clamp(num(p.roughness, 55), 0, 100) / 100, sd = num(p.seed, 7),
                e = env(p.shape || 'swell', c.t / Math.max(c.dur, 0.01)), ax = p.axis || 'both', R = num(p.rotation, 2.5), Z = num(p.zoom, 2) / 100;
            return edges(c, p, A, R, { x: ax === 'y' ? 0 : A * e * fbm(sd, f * c.t, ro), y: ax === 'x' ? 0 : A * e * fbm(sd + 5, f * c.t, ro),
                r: R * e * fbm(sd + 9, 0.7 * f * c.t, ro), s: 1 + Z * e * (fbm(sd + 13, 0.5 * f * c.t, ro) + 1) / 2 });
        },
        handheld: function (c, p) {
            var A = num(p.amount, 14), R = num(p.rotation, 0.8), sp = Math.max(num(p.speed, 0.6), 0.01), br = num(p.breathing, 1.2) / 100, wk = num(p.walk, 0),
                sr = num(p.stepRate, 1.8), sd = num(p.seed, 7), e = env(p.shape || 'constant', c.t / Math.max(c.dur, 0.01)), T = c.t;
            return edges(c, p, A + wk, R, { x: A * e * fbm(sd, sp * T, 0.5), y: A * e * fbm(sd + 5, sp * T, 0.5) + wk * e * Math.abs(Math.sin(Math.PI * sr * T)),
                r: R * e * fbm(sd + 9, 0.8 * sp * T, 0.5), s: 1 + br * e * Math.sin(PI2 * 0.25 * T) });
        },
        earthquake: function (c, p) {
            var M = num(p.magnitude, 45), rb = num(p.rumble, 8), f = Math.max(num(p.frequency, 3.5), 0.1), tl = num(p.tilt, 1.5), af = num(p.aftershocks, 50) / 100,
                sd = num(p.seed, 7), u = c.t / Math.max(c.dur, 0.01), e = Math.max(env(p.shape || 'swell', u), af * Math.max(bump(u, 0.72, 0.08), 0.7 * bump(u, 0.88, 0.06)));
            return edges(c, p, M + rb, tl, { x: e * (M * fbm(sd, f * c.t, 0.6) + rb * vnoise(sd + 3, 28 * c.t)),
                y: e * (0.7 * M * fbm(sd + 5, f * c.t, 0.6) + rb * vnoise(sd + 8, 31 * c.t)), r: tl * e * fbm(sd + 9, 0.5 * f * c.t, 0.5) });
        },
        impactShake: function (c, p) {
            var S = num(p.strength, 60), an = num(p.direction, 90) * Math.PI / 180, f = Math.max(num(p.frequency, 11), 0.1), dk = Math.max(num(p.decay, 6), 0),
                pu = num(p.punch, 8) / 100, kk = num(p.kick, 3), j = num(p.jitter, 25) / 100, sd = num(p.seed, 7), T = c.t - num(p.hit, 0), d, w;
            if (T < 0) { return edges(c, p, S, kk, {}); }
            d = Math.exp(-dk * T); w = Math.cos(PI2 * f * T);
            return edges(c, p, S, kk, { x: S * d * (Math.cos(an) * w + j * vnoise(sd, 20 * T)), y: S * d * (Math.sin(an) * w + j * vnoise(sd + 4, 20 * T)),
                r: kk * d * Math.sin(PI2 * f * T), s: 1 + pu * Math.exp(-1.5 * dk * T) });
        },
        smartZoom: function (c, p) {
            var T = c.t - num(p.start, 0), Z = Math.max(num(p.zoom, 180), 1) / 100, a = Math.max(num(p.inDur, 0.8), 0.01), h = Math.max(num(p.hold, 1.5), 0),
                b = Math.max(num(p.outDur, 0.8), 0.01), E = p.easing || 'inout', F = p.focus, fx = 0, fy = 0, e, z, k;
            if (isArr(F) && F.length >= 2 && isFinite(Number(F[0])) && isFinite(Number(F[1]))) { fx = Number(F[0]) - c.W / 2; fy = Number(F[1]) - c.H / 2; }
            if (T <= 0) { return {}; }
            e = T < a ? ease(E, T / a) : ((p.mode === 'in' || T < a + h) ? 1 : 1 - ease(E, (T - a - h) / b));
            z = 1 + (Z - 1) * e;
            // the focus stays where it is (or comes to the middle) while the clip scales about its center
            k = 1 - z - (onOff(p.centerFocus, true) ? e : 0);
            return { s: z, x: fx * k, y: fy * k };
        },
        squashStretch: function (c, p) {
            var fd = 1 / c.fps, am = num(p.stretch, 30) / 100, im = num(p.impact, 40) / 100, ref = Math.max(num(p.speed, 1500), 1), vn, X, Y, bx = 0, by = 0, best = 0, j, vp, wg, dx, dy, q;
            function vel(t) { var a = c.posAt(t + fd / 2), b = c.posAt(t - fd / 2); return [(a[0] - b[0]) / fd, (a[1] - b[1]) / fd]; }
            vn = vel(c.t);
            X = 1 + am * Math.min(Math.abs(vn[0]) / ref, 1.5); Y = 1 + am * Math.min(Math.abs(vn[1]) / ref, 1.5);
            if (im > 0) {
                for (j = 1; j <= 8; j++) {
                    vp = vel(c.t - j * fd); wg = Math.exp(-j / 3);
                    dx = Math.max(Math.abs(vp[0]) - Math.abs(vn[0]), 0) / ref * wg; dy = Math.max(Math.abs(vp[1]) - Math.abs(vn[1]), 0) / ref * wg;
                    if (dx + dy > best) { best = dx + dy; bx = dx; by = dy; }
                }
                bx = Math.min(bx, 1.5); by = Math.min(by, 1.5);
                X = X / (1 + im * bx) * (1 + im * by); Y = Y / (1 + im * by) * (1 + im * bx);
            }
            q = Math.sqrt(X * Y);
            return Math.abs(X - Y) < 1e-6 ? {} : { sx: X / q, sy: Y / q };
        },
        kenBurns: function (c, p) {
            var e = ease(p.easing || 'inout', c.t / Math.max(c.dur, 0.01)), a = num(p.from, 100) / 100, b = num(p.to, 118) / 100;
            return { s: a + (b - a) * e, x: num(p.panX, -60) * e, y: num(p.panY, -24) * e, r: num(p.rotate, 0) * e };
        }
    };
    // what a tool does to keys already there: for one keyed setting K (times kt, values kv, the curve V, the clip c,
    // its kind) it gives the stretch to write, from a to b in the clip's media time, and the value v at a time
    function velo(K, i, arrival) {
        return arrival ? vmul(vsub(K.kv[i], K.V(K.kt[i] - 0.01)), 100) : vmul(vsub(K.kv[i], K.kv[i - 1]), 1 / (K.kt[i] - K.kt[i - 1]));
    }
    function keyAt(K, lo, t) { var k = -1, j; for (j = lo; j < K.kt.length; j++) { if (K.kt[j] <= t + 1e-9) { k = j; } } return k; }
    var KEYED = {
        overshoot: function (K, p) {
            var amp = num(p.amount, 50) / 1000, f = num(p.freq, 2.5), dk = Math.max(num(p.decay, 6), 0.1), n = K.kt.length, lo = p.keys === 'last' ? n - 1 : 1,
                cut = Math.min(7 / dk, 4), vel = [], i;
            for (i = lo; i < n; i++) { vel[i] = velo(K, i, p.drive === 'arrival'); }
            return { a: K.kt[lo], b: K.kt[n - 1] + cut, v: function (t) {
                var k = keyAt(K, lo, t), tau;
                if (k < 0) { return K.V(t); }
                tau = t - K.kt[k];
                return tau > cut ? K.V(t) : vadd(K.V(t), vmul(vel[k], amp * Math.sin(PI2 * f * tau) / Math.exp(dk * tau)));
            } };
        },
        bounceKeys: function (K, p) {
            var e = clamp(num(p.elasticity, 55), 0, 95) / 100, T1 = Math.max(num(p.time, 0.3), 0.02), nb = Math.max(Math.round(num(p.bounces, 3)), 1),
                n = K.kt.length, lo = p.keys === 'last' ? n - 1 : 1, vel = [], i;
            for (i = lo; i < n; i++) { vel[i] = velo(K, i, p.drive === 'arrival'); }
            return { a: K.kt[lo], b: K.kt[n - 1] + T1 / (1 - e + 1e-6) + 0.05, v: function (t) {
                var k = keyAt(K, lo, t), w = K.V(t), sp, Hh, G, T, cc = 0, du = T1, m = 1, x;
                if (k < 0) { return w; }
                sp = vlen(vel[k]);
                if (!(sp > 0)) { return w; }
                Hh = sp * e; G = 2 * Hh / T1; T = t - K.kt[k];
                while (T > cc + du && m < nb) { cc += du; Hh *= e; du *= e; m++; }
                if (T > cc + du || Hh <= 0) { return w; }
                x = T - cc;
                return vsub(w, vmul(vel[k], x * (Hh - G * x / 2) / sp));
            } };
        },
        springKeys: function (K, p) {
            var w = PI2 * Math.max(num(p.freq, 2.2), 0.05), z = clamp(1 - num(p.bounce, 45) / 100, 0.04, 1), n = K.kt.length, a = K.kt[0],
                dt = 1 / (K.c.fps * 4), x = K.V(a), v = vmul(K.V(a), 0), t = a, g, ac;
            return { a: a, b: K.kt[n - 1] + Math.min(6, 6 / (z * w) + 0.2), v: function (tt) {
                // a spring that follows the keys, a quarter frame a step
                while (t < tt - 1e-9) { g = K.V(t + dt); ac = vsub(vmul(vsub(g, x), w * w), vmul(v, 2 * z * w)); v = vadd(v, vmul(ac, dt)); x = vadd(x, vmul(v, dt)); t += dt; }
                return x;
            } };
        },
        stopMotion: function (K, p) {
            var fs = Math.max(num(p.fps, 8), 0.5), wb = num(p.wobble, 0), n = K.kt.length, a = K.kt[0], b = K.kt[n - 1];
            return { a: a, b: b + 1 / fs, v: function (t) {
                var k = Math.floor((t - a) * fs + 1e-6), ts = Math.min(a + k / fs, b), w = K.V(ts);
                if (wb && ts < b && K.kind === 'pos') { return [w[0] + wb * (2 * hash1(k * 7.31 + K.c.seed) - 1) / K.c.W, w[1] + wb * (2 * hash1(k * 3.7 + K.c.seed) - 1) / K.c.H]; }
                if (wb && ts < b && K.kind === 'rot') { return [w[0] + 0.2 * wb * (2 * hash1(k * 7.31 + K.c.seed) - 1)]; }
                return w;
            } };
        },
        loop: function (K, p) {
            var n = K.kt.length, N = Math.round(num(p.keys, 0)), part = N >= 1 && N < n - 1, ty = p.type || 'cycle', sd = p.side || 'out',
                i0 = part ? n - 1 - N : 0, i1 = part ? N : n - 1, a = K.kt[i0], b = K.kt[n - 1], P = b - a, a2 = K.kt[0], b2 = K.kt[i1], P2 = b2 - a2;
            if (!(P > 0) || !(P2 > 0)) { return null; }
            return { a: sd === 'out' ? b : K.cin, b: sd === 'in' ? a2 : K.cout, skip: function (t) { return t > a2 + 1e-9 && t < b - 1e-9; }, v: function (t) {
                var k, u, w;
                if (t > b && sd !== 'in') {
                    if (ty === 'continue') { return vadd(K.kv[n - 1], vmul(velo(K, n - 1, true), t - b)); }
                    k = Math.floor((t - a) / P); u = (t - a) - k * P;
                    if (ty === 'pingpong' && k % 2 === 1) { u = P - u; }
                    w = K.V(a + u);
                    return ty === 'offset' ? vadd(w, vmul(vsub(K.kv[n - 1], K.kv[i0]), k)) : w;
                }
                if (t < a2 && sd !== 'out') {
                    if (ty === 'continue') { return vadd(K.kv[0], vmul(vmul(vsub(K.V(a2 + 0.01), K.kv[0]), 100), t - a2)); }
                    k = Math.floor((a2 - t) / P2); u = (a2 - t) - k * P2;
                    w = (ty === 'pingpong' && k % 2 === 0) ? K.V(a2 + u) : K.V(b2 - u);
                    return ty === 'offset' ? vsub(w, vmul(vsub(K.kv[i1], K.kv[0]), k + 1)) : w;
                }
                return K.V(t);
            } };
        }
    };
    function compOf(clip, mn, dn) {
        var cs = null, i;
        try { cs = clip.components; } catch (e) { cs = null; }
        if (!cs) { return null; }
        for (i = 0; i < cs.numItems; i++) { if (cs[i] && (cs[i].matchName === mn || cs[i].displayName === dn)) { return cs[i]; } }
        return null;
    }
    // Motion keeps Position, Scale, Scale Width, Uniform Scale, Rotation and Anchor Point in this order
    function chans(clip) {
        var m = motionOf(clip), o = compOf(clip, 'AE.ADBE Opacity', 'Opacity'), P, by = {}, i, nm;
        if (!m) { return null; }
        P = m.properties;
        for (i = 0; i < P.numItems; i++) { try { nm = String(P[i].displayName); } catch (e) { nm = ''; } if (nm && !by.hasOwnProperty(nm)) { by[nm] = P[i]; } }
        return { pos: by['Position'] || P[0], scale: by['Scale'] || P[1], sw: by['Scale Width'] || P[2], uni: by['Uniform Scale'] || P[3],
            rot: by['Rotation'] || P[4], op: o ? o.properties[0] : null };
    }
    function keyedAll(clip) {
        var ps = keyedParams(clip), C = chans(clip), i, ks = null;
        for (i = 0; i < ps.length; i++) { ps[i].kind = KIND[ps[i].i] || 'other'; }
        try { if (C && C.op && C.op.isTimeVarying()) { ks = C.op.getKeys(); } } catch (e) { ks = null; }
        if (ks && ks.length) { ps.push({ p: C.op, i: 'o', n: ks.length, kind: 'op' }); }
        return ps;
    }
    // makes the keys of a setting exactly these ([ticks, value]...): new ones first, so that it never has none
    function setKeys(pr, list) {
        var want = {}, have = {}, now = keySet(pr), i;
        for (i = 0; i < now.length; i++) { have[now[i]] = 1; }
        for (i = 0; i < list.length; i++) { want[list[i][0]] = 1; if (!have[list[i][0]]) { pr.addKey(at(list[i][0])); } }
        for (i = 0; i < now.length; i++) { if (!want[now[i]]) { pr.removeKey(at(now[i])); } }
        for (i = 0; i < list.length; i++) { pr.setValueAtKey(at(list[i][0]), list[i][1], i === list.length - 1); }
    }
    // takes off what a tool wrote on a setting, if nothing changed it since
    function undoSlot(pr, id) {
        var rec = BAKED[id], now, i, m = {};
        if (!rec || !pr) { return 0; }
        delete BAKED[id];
        if (rec.kind === 'set') {
            now = keySet(pr);
            if (now.length !== rec.now.length) { return 0; }
            for (i = 0; i < rec.now.length; i++) { m[rec.now[i]] = 1; }
            for (i = 0; i < now.length; i++) { if (!m[now[i]]) { return 0; } }
            setKeys(pr, rec.orig);
            return 1;
        }
        if (!restore(pr, rec)) { return 0; }
        if (rec.was === false) { try { pr.setTimeVarying(false); pr.setValue(rec.sv, true); } catch (e) { } }
        return 1;
    }
    // writes [ticks, value] pairs as keys on a setting, keeping what was there so that it can be put back
    function writePairs(clip, tool, slot, pr, pairs, scalar) {
        var id = rid(clip, tool, slot), was = true, sv = null, orig = [], mine = {}, have = {}, ks, i, now, added = [];
        try { was = pr.isTimeVarying(); } catch (e) { was = true; }
        if (!was) { sv = pr.getValue(); pr.setTimeVarying(true); }
        ks = pr.getKeys() || [];
        for (i = 0; i < ks.length; i++) { orig.push([tk(ks[i]), pr.getValueAtKey(ks[i])]); mine[orig[i][0]] = 1; have[orig[i][0]] = 1; }
        for (i = 0; i < pairs.length; i++) {
            if (!have[pairs[i][0]]) { pr.addKey(at(pairs[i][0])); have[pairs[i][0]] = 1; }
            pr.setValueAtKey(at(pairs[i][0]), scalar ? pairs[i][1][0] : pairs[i][1], i === pairs.length - 1);
        }
        now = keySet(pr);
        for (i = 0; i < now.length; i++) { if (!mine[now[i]]) { added.push(now[i]); } }
        BAKED[id] = { orig: orig, added: added, was: was, sv: sv };
        return pairs.length;
    }
    function valAt(pr, T) { try { if (!pr.isTimeVarying()) { return pr.getValue(); } } catch (e) { } return pr.getValueAtTime(at(T)); }
    function undoTool(clip, tool, C) {
        var n = 0, u = rid(clip, tool, 'uni');
        n += undoSlot(C.pos, rid(clip, tool, 'pos')) + undoSlot(C.scale, rid(clip, tool, 'sc')) + undoSlot(C.sw, rid(clip, tool, 'sw'));
        n += undoSlot(C.rot, rid(clip, tool, 'rot')) + undoSlot(C.op, rid(clip, tool, 'op'));
        if (BAKED[u]) { try { C.uni.setValue(BAKED[u].v, true); } catch (e) { } delete BAKED[u]; n++; }
        return n;
    }
    function clipCtx(seq, clip, idx, n) {
        var FT = frameTicks(seq), S0 = tk(clip.start), E0 = tk(clip.end), f0 = Math.ceil(S0 / FT - 1e-6);
        return { FT: FT, S0: S0, E0: E0, f0: f0, f1: Math.min(Math.ceil(E0 / FT - 1e-6) - 1, f0 + MAXF), dur: (E0 - S0) / TPS, fps: TPS / FT,
            W: num(seq.frameSizeHorizontal, 1920), H: num(seq.frameSizeVertical, 1080), idx: idx, n: n, seed: hashStr(clipId(clip)) % 997, t: 0,
            cin: tk(clip.inPoint) / TPS, cout: tk(clip.outPoint) / TPS, sh: tk(clip.inPoint) - S0 };
    }
    // a tool that moves the whole clip: every frame of the clip, on top of what its settings already do
    function bakeClip(seq, clip, tool, p, fn, idx, n) {
        var C = chans(clip), c, sh, F, out = [], i, o, use = {}, pv = false, w = 0, uni = true, T, s, sx, sy, bS, bW, b, dx, dy, px, py, th, cs, sn;
        var Pp = [], Sc = [], SW = [], Ro = [], Op = [], pc = {};
        if (!C) { return 0; }
        undoTool(clip, tool, C);
        c = clipCtx(seq, clip, idx, n); sh = tk(clip.inPoint) - c.S0; F = c.f1 - c.f0 + 1;
        // where the clip is (in pixels) at t seconds from its start, for the tools that follow its motion
        c.posAt = function (t) { var T = Math.round(t * TPS) + tk(clip.inPoint), v; if (!pc.hasOwnProperty(T)) { v = vec(valAt(C.pos, T)); pc[T] = [v[0] * c.W, v[1] * c.H]; } return pc[T]; };
        for (i = 0; i < F; i++) {
            c.t = ((c.f0 + i) * c.FT - c.S0) / TPS;
            o = fn(c, p) || {};
            out.push(o);
            if ((o.sx !== undefined && o.sx !== 1) || (o.sy !== undefined && o.sy !== 1)) { use.nu = 1; use.sc = 1; }
            if (o.s !== undefined && o.s !== 1) { use.sc = 1; }
            if (o.r) { use.rot = 1; }
            if (o.o !== undefined && o.o !== 1) { use.op = 1; }
            if (o.x || o.y) { use.pos = 1; }
            if (o.pvx || o.pvy) { pv = true; }
        }
        if (pv && (use.rot || use.sc)) { use.pos = 1; }
        if (!C.op) { use.op = 0; }
        if (!use.pos && !use.sc && !use.rot && !use.op) { return 0; }
        try { uni = C.uni ? onOff(C.uni.getValue(), true) : true; } catch (e0) { uni = true; }
        for (i = 0; i < F; i++) {
            o = out[i]; T = (c.f0 + i) * c.FT + sh;
            s = o.s === undefined ? 1 : o.s; sx = (o.sx === undefined ? 1 : o.sx) * s; sy = (o.sy === undefined ? 1 : o.sy) * s;
            bS = vec(valAt(C.scale, T))[0];
            bW = (uni || !C.sw) ? bS : vec(valAt(C.sw, T))[0];
            if (use.sc) { Sc.push([T, [bS * sy]]); if ((use.nu || !uni) && C.sw) { SW.push([T, [bW * sx]]); } }
            if (use.rot) { Ro.push([T, [vec(valAt(C.rot, T))[0] + (o.r || 0)]]); }
            if (use.op) { Op.push([T, [clamp(vec(valAt(C.op, T))[0] * clamp(o.o === undefined ? 1 : o.o, 0, 1), 0, 100)]]); }
            if (use.pos) {
                b = vec(valAt(C.pos, T)); dx = o.x || 0; dy = o.y || 0;
                px = (o.pvx || 0) * c.W * bW / 100; py = (o.pvy || 0) * c.H * bS / 100;
                th = (o.r || 0) * Math.PI / 180; cs = Math.cos(th); sn = Math.sin(th);
                // the pivot stays where it is: move by d - R S d
                dx += px - (cs * sx * px - sn * sy * py); dy += py - (sn * sx * px + cs * sy * py);
                Pp.push([T, [b[0] + dx / c.W, b[1] + dy / c.H]]);
            }
        }
        if (use.nu && uni && C.uni) { BAKED[rid(clip, tool, 'uni')] = { v: true }; try { C.uni.setValue(false, true); } catch (e1) { } }
        if (Pp.length) { w += writePairs(clip, tool, 'pos', C.pos, Pp, false); }
        if (Sc.length) { w += writePairs(clip, tool, 'sc', C.scale, Sc, true); }
        if (SW.length) { w += writePairs(clip, tool, 'sw', C.sw, SW, true); }
        if (Ro.length) { w += writePairs(clip, tool, 'rot', C.rot, Ro, true); }
        if (Op.length) { w += writePairs(clip, tool, 'op', C.op, Op, true); }
        return w;
    }
    function keyedOne(clip, tool, p, fn, it, c) {
        var pr = it.p, ks = pr.getKeys() || [], n = ks.length, kt = [], kv = [], cache = {}, i, R, f0, f1, ts = [], pairs = [], T, grid = {}, sh = tk(clip.inPoint) - c.S0, lo, hi;
        if (n < 2) { return 0; }
        for (i = 0; i < n; i++) { kt.push(tk(ks[i]) / TPS); kv.push(vec(pr.getValueAtKey(ks[i]))); }
        function V(x) { var q = Math.round(x * TPS); if (!cache.hasOwnProperty(q)) { cache[q] = vec(pr.getValueAtTime(at(q))); } return cache[q]; }
        R = fn({ kt: kt, kv: kv, V: V, c: c, kind: it.kind, cin: c.cin, cout: c.cout }, p);
        if (!R) { return 0; }
        lo = Math.max(R.a * TPS, tk(clip.inPoint)); hi = Math.min(R.b * TPS, tk(clip.outPoint));
        f0 = Math.ceil((lo - sh) / c.FT - 1e-6); f1 = Math.min(Math.floor((hi - sh) / c.FT + 1e-6), f0 + MAXF);
        for (i = f0; i <= f1; i++) { T = i * c.FT + sh; if (!(R.skip && R.skip(T / TPS))) { ts.push(T); grid[T] = 1; } }
        // keys of the clip inside that stretch but off the frames follow the new curve too
        for (i = 0; i < n; i++) { T = tk(ks[i]); if (T > f0 * c.FT + sh && T < f1 * c.FT + sh && !grid[T] && !(R.skip && R.skip(T / TPS))) { ts.push(T); } }
        ts.sort(function (a, b) { return a - b; });
        for (i = 0; i < ts.length; i++) { pairs.push([ts[i], R.v(ts[i] / TPS)]); }
        return pairs.length ? writePairs(clip, tool, it.i, pr, pairs, !isArr(pr.getValueAtKey(ks[0]))) : 0;
    }
    var SKIP = { n: 0 };
    function bakeKeyed(seq, clip, tool, p, fn) {
        var ps = keyedAll(clip), c = clipCtx(seq, clip, 0, 1), w = 0, j;
        for (j = 0; j < ps.length; j++) { undoSlot(ps[j].p, rid(clip, tool, ps[j].i)); }
        ps = keyedAll(clip);
        for (j = 0; j < ps.length; j++) { w += keyedOne(clip, tool, p, fn, ps[j], c); }
        SKIP.n += c.skipped || 0;
        return w;
    }
    // the keys in the other order: the last key's value at the first key's time, and so on
    function reverseOne(clip, it) {
        var pr = it.p, ks = pr.getKeys() || [], n = ks.length, i, orig = [], tgt = [], a, b;
        if (n < 2) { return 0; }
        for (i = 0; i < n; i++) { orig.push([tk(ks[i]), pr.getValueAtKey(ks[i])]); }
        a = orig[0][0]; b = orig[n - 1][0];
        for (i = n - 1; i >= 0; i--) { tgt.push([a + b - orig[i][0], orig[i][1]]); }
        setKeys(pr, tgt);
        BAKED[rid(clip, 'reverseKeys', it.i)] = { kind: 'set', orig: orig, now: keySet(pr) };
        return n;
    }
    function reverseClip(clip) {
        var ps = keyedAll(clip), j, w = 0;
        for (j = 0; j < ps.length; j++) { undoSlot(ps[j].p, rid(clip, 'reverseKeys', ps[j].i)); }
        ps = keyedAll(clip);
        for (j = 0; j < ps.length; j++) { w += reverseOne(clip, ps[j]); }
        return w;
    }
    // ------------------------------------------------------------------ more keyframe tools
    // the curves Math Curves draws between keys: u from 0 to 1 by type (1 to 12), strength and count
    var MATH = ['elasticOut', 'elasticIn', 'elasticInOut', 'bounceOut', 'bounceIn', 'bounceInOut', 'backOut', 'backIn', 'backInOut', 'spring', 'steps', 'smoother'];
    function mEl(x, n, am) { var w = (2 * n + 0.5) * Math.PI, A = 0.02 + 0.5 * am, d = -Math.log(A) * w / Math.PI; return 1 - Math.exp(-d * x) * Math.cos(w * x); }
    function mBo(x, n, am) {
        var r = 0.25 + 0.6 * am, s = 0, k, T0, g, tc, dk, tau, vk;
        for (k = 1; k <= n; k++) { s += Math.pow(r, k); }
        T0 = 1 / (1 + 2 * s); g = 2 / (T0 * T0);
        if (x < T0) { return (x / T0) * (x / T0); }
        tc = T0;
        for (k = 1; k <= n; k++) {
            dk = 2 * T0 * Math.pow(r, k);
            if (x < tc + dk) { tau = x - tc; vk = Math.pow(r, k) * 2 / T0; return 1 - (vk * tau - g * tau * tau / 2); }
            tc += dk;
        }
        return 1;
    }
    function mSp(x, n, am) {
        var w = Math.PI * (n + 0.5), z = 0.06 + 0.5 * (1 - am), d = z * w;
        function h(u) { return 1 - Math.exp(-d * u) * (Math.cos(w * u) + (d / w) * Math.sin(w * u)); }
        return h(x) / h(1);
    }
    function mathF(u, ty, am, n) {
        var s = 3.4 * am, s2 = s * 1.525, q;
        if (ty === 1) { return mEl(u, n, am); }
        if (ty === 2) { return 1 - mEl(1 - u, n, am); }
        if (ty === 3) { return u < 0.5 ? (1 - mEl(1 - 2 * u, n, am)) / 2 : (1 + mEl(2 * u - 1, n, am)) / 2; }
        if (ty === 4) { return mBo(u, n, am); }
        if (ty === 5) { return 1 - mBo(1 - u, n, am); }
        if (ty === 6) { return u < 0.5 ? (1 - mBo(1 - 2 * u, n, am)) / 2 : (1 + mBo(2 * u - 1, n, am)) / 2; }
        if (ty === 7) { q = u - 1; return 1 + (s + 1) * q * q * q + s * q * q; }
        if (ty === 8) { return (s + 1) * u * u * u - s * u * u; }
        if (ty === 9) { q = 2 * u; if (q < 1) { return q * q * ((s2 + 1) * q - s2) / 2; } q -= 2; return (q * q * ((s2 + 1) * q + s2) + 2) / 2; }
        if (ty === 10) { return mSp(u, n, am); }
        if (ty === 11) { return Math.min(Math.floor(u * n + 1e-6) / n, 1); }
        return u * u * u * (u * (6 * u - 15) + 10);
    }
    // a cubic-bezier ease [x1, y1, x2, y2] as a function of u
    function bezF(c) {
        function b(s, p1, p2) { return 3 * (1 - s) * (1 - s) * s * p1 + 3 * (1 - s) * s * s * p2 + s * s * s; }
        return function (u) {
            var lo = 0, hi = 1, s, i;
            if (u <= 0) { return 0; }
            if (u >= 1) { return 1; }
            for (i = 0; i < 40; i++) { s = (lo + hi) / 2; if (b(s, c[0], c[2]) < u) { lo = s; } else { hi = s; } }
            return b((lo + hi) / 2, c[1], c[3]);
        };
    }
    function curveOf(p) { return [clamp(num(p.x1, 0.33), 0.001, 1), clamp(num(p.y1, 0), -3, 4), clamp(num(p.x2, 0.67), 0, 0.999), clamp(num(p.y2, 1), -3, 4)]; }
    // a curve F (0 to 1) from key to key: in every segment, the first one or the last one
    function segCurve(K, F, which) {
        var n = K.kt.length, s0 = which === 'last' ? n - 2 : 0, s1 = which === 'first' ? 0 : n - 2;
        return { a: K.kt[s0], b: K.kt[s1 + 1], v: function (t) {
            var k = s0, d;
            while (k < s1 && t >= K.kt[k + 1] - 1e-9) { k++; }
            d = K.kt[k + 1] - K.kt[k];
            return d > 0 ? vadd(K.kv[k], vmul(vsub(K.kv[k + 1], K.kv[k]), F(clamp((t - K.kt[k]) / d, 0, 1)))) : K.V(t);
        } };
    }
    // smooth through the keys: the slope at a key from its neighbours (flat at a peak when 'flat'), no overshoot when 'flat'
    function hermite(K, flat) {
        var n = K.kt.length, D = K.kv[0].length, m = [], i, d, s0, s1;
        function sl(i, d) { return (K.kv[i + 1][d] - K.kv[i][d]) / (K.kt[i + 1] - K.kt[i]); }
        for (i = 0; i < n; i++) {
            m.push([]);
            for (d = 0; d < D; d++) {
                if (i === 0) { m[i].push(sl(0, d)); continue; }
                if (i === n - 1) { m[i].push(sl(n - 2, d)); continue; }
                s0 = sl(i - 1, d); s1 = sl(i, d);
                m[i].push((flat && s0 * s1 <= 0) ? 0 : (K.kv[i + 1][d] - K.kv[i - 1][d]) / (K.kt[i + 1] - K.kt[i - 1]));
            }
        }
        return { a: K.kt[0], b: K.kt[n - 1], v: function (t) {
            var k = 0, h, u, o = [], d, a, b, g, p0, p1, sc;
            while (k < n - 2 && t >= K.kt[k + 1] - 1e-9) { k++; }
            h = K.kt[k + 1] - K.kt[k]; u = clamp((t - K.kt[k]) / h, 0, 1);
            for (d = 0; d < D; d++) {
                p0 = K.kv[k][d]; p1 = K.kv[k + 1][d]; a = m[k][d] * h; b = m[k + 1][d] * h; g = p1 - p0;
                if (flat) {
                    // the slopes may not run past the next key (monotone)
                    if (Math.abs(g) < 1e-12) { a = 0; b = 0; } else {
                        if (a / g < 0) { a = 0; }
                        if (b / g < 0) { b = 0; }
                        sc = (a / g) * (a / g) + (b / g) * (b / g);
                        if (sc > 9) { sc = 3 / Math.sqrt(sc); a *= sc; b *= sc; }
                    }
                }
                o.push((2 * u * u * u - 3 * u * u + 1) * p0 + (u * u * u - 2 * u * u + u) * a + (-2 * u * u * u + 3 * u * u) * p1 + (u * u * u - u * u) * b);
            }
            return o;
        } };
    }
    // Position along its path, in pixels: the share of the way from key k to the next one at t, as the motion has it now
    function pathPlan(K) {
        var n = K.kt.length, W = K.c.W, H = K.c.H, segs = [], k, j, m = 16, t, p, q, L;
        function px(v) { return [v[0] * W, v[1] * H]; }
        for (k = 0; k < n - 1; k++) {
            L = [0]; q = px(K.kv[k]);
            for (j = 1; j <= m; j++) { t = K.kt[k] + (K.kt[k + 1] - K.kt[k]) * j / m; p = px(K.V(t)); L.push(L[j - 1] + Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]))); q = p; }
            segs.push(L);
        }
        return { px: px, share: function (k, t) {
            var L = segs[k], x = clamp((t - K.kt[k]) / (K.kt[k + 1] - K.kt[k]), 0, 1) * m, j = Math.min(Math.floor(x), m - 1), s;
            if (!(L[m] > 1e-9)) { return x / m; }
            s = L[j] + (L[j + 1] - L[j]) * (x - j);
            return s / L[m];
        } };
    }
    function catmull(a, b, c, d, u) {
        var o = [], i;
        for (i = 0; i < b.length; i++) { o.push(0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u)); }
        return o;
    }
    KEYED.mathEase = function (K, p) {
        var ty = 1, i, am = clamp(num(p.amount, 45), 0, 100) / 100, cnt = Math.max(Math.round(num(p.count, 3)), 1);
        for (i = 0; i < MATH.length; i++) { if (MATH[i] === p.curve) { ty = i + 1; } }
        return segCurve(K, function (u) { return mathF(u, ty, am, cnt); }, p.segments === 'first' || p.segments === 'last' ? p.segments : 'all');
    };
    // Curve Studio: the curve on every segment; one side only leaves the other side straight
    KEYED.smartEase = function (K, p) {
        var c = curveOf(p);
        if (p.side === 'out') { c[2] = 2 / 3; c[3] = 2 / 3; }
        if (p.side === 'in') { c[0] = 1 / 3; c[1] = 1 / 3; }
        return segCurve(K, bezF(c), 'all');
    };
    // Key Type: the motion between the keys as that type would draw it
    KEYED.keyType = function (K, p) {
        var n = K.kt.length, kind = String(p.kind || 'auto'), P, pts = [], i, tot = 0, cum = [0], F, a, b;
        if (kind === 'hold') { return { a: K.kt[0], b: K.kt[n - 1], v: function (t) { var k = keyAt(K, 0, t); return K.kv[k < 0 ? 0 : k]; } }; }
        if (kind === 'linear') { return segCurve(K, function (u) { return u; }, 'all'); }
        if (kind === 'bezier') { return segCurve(K, bezF([1 / 3, 0, 2 / 3, 1]), 'all'); }
        if (kind === 'auto' || kind === 'cont') { return hermite(K, kind === 'auto'); }
        if ((kind !== 'rove' && kind !== 'straight' && kind !== 'curved') || K.kind !== 'pos' || (kind === 'rove' && n < 3)) { K.c.skipped = (K.c.skipped || 0) + 1; return null; }
        P = pathPlan(K);
        for (i = 0; i < n; i++) { pts.push(P.px(K.kv[i])); }
        function back(v) { return [v[0] / K.c.W, v[1] / K.c.H]; }
        if (kind === 'straight' || kind === 'curved') {
            return { a: K.kt[0], b: K.kt[n - 1], v: function (t) {
                var k = 0, u;
                while (k < n - 2 && t >= K.kt[k + 1] - 1e-9) { k++; }
                u = P.share(k, t);
                if (kind === 'straight') { return back(vadd(pts[k], vmul(vsub(pts[k + 1], pts[k]), u))); }
                return back(catmull(pts[Math.max(k - 1, 0)], pts[k], pts[k + 1], pts[Math.min(k + 2, n - 1)], u));
            } };
        }
        // roving: the same path at one speed from the first key to the last
        a = K.kt[0]; b = K.kt[n - 1];
        F = Math.max(Math.round((b - a) * K.c.fps * 2), 8);
        for (i = 1; i <= F; i++) { cum.push(cum[i - 1] + vlen(vsub(P.px(K.V(a + (b - a) * i / F)), P.px(K.V(a + (b - a) * (i - 1) / F))))); }
        tot = cum[F];
        return { a: a, b: b, v: function (t) {
            var s = clamp((t - a) / (b - a), 0, 1) * tot, lo = 0, hi = F, md, f;
            if (!(tot > 1e-9)) { return K.V(t); }
            while (hi - lo > 1) { md = (lo + hi) >> 1; if (cum[md] < s) { lo = md; } else { hi = md; } }
            f = cum[hi] > cum[lo] ? (s - cum[lo]) / (cum[hi] - cum[lo]) : 0;
            return K.V(a + (b - a) * (lo + f) / F);
        } };
    };

    // ------------------------------------------------------------------ tools that move keys: Time Stretch, Go And Back,
    // Stagger, Align, Randomize and Simplify. Every key of the selected clips' keyed settings counts as selected
    // (Premiere Pro does not tell a script which keys are selected); Remove puts the keys back as they were.
    function pairsOf(pr) { var ks = pr.getKeys() || [], o = [], i; for (i = 0; i < ks.length; i++) { o.push([tk(ks[i]), pr.getValueAtKey(ks[i])]); } return o; }
    function putKeys(clip, tool, it, list) {
        var orig = pairsOf(it.p), last = {}, out = [], i;
        for (i = 0; i < list.length; i++) { list[i][0] = Math.max(Math.round(list[i][0]), 0); last[list[i][0]] = i; }
        for (i = 0; i < list.length; i++) { if (last[list[i][0]] === i) { out.push(list[i]); } }
        out.sort(function (a, b) { return a[0] - b[0]; });
        setKeys(it.p, out);
        BAKED[rid(clip, tool, it.i)] = { kind: 'set', orig: orig, now: keySet(it.p) };
        return out.length;
    }
    // a seeded generator (the After Effects tool's, so that a seed gives the same order)
    function rng(seed) {
        var s = (Math.floor(Math.abs(num(seed, 1))) % 2147483646) + 1, i;
        function next() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
        for (i = 0; i < 12; i++) { next(); }
        return next;
    }
    function trackIx(seq, clip) {
        var id = clipId(clip), i, j, cl;
        try { for (i = 0; i < seq.videoTracks.numTracks; i++) { cl = seq.videoTracks[i].clips; for (j = 0; j < cl.numItems; j++) { if (clipId(cl[j]) === id) { return i; } } } } catch (e) { }
        return 0;
    }
    // on the sequence frames, in the clip's media time
    function snapT(c, T, on) { return on ? Math.round((T - c.sh) / c.FT) * c.FT + c.sh : Math.round(T); }
    function spanOf(u, own) {
        var lo = Infinity, hi = -Infinity, j, ks, L = own ? [own] : u.ps;
        for (j = 0; j < L.length; j++) { ks = keySet(L[j].p); if (ks.length) { lo = Math.min(lo, ks[0] - u.c.sh); hi = Math.max(hi, ks[ks.length - 1] - u.c.sh); } }
        return [lo, hi];
    }
    function shiftAll(u, tool, it, d, sn) {
        var L = pairsOf(it.p), i;
        for (i = 0; i < L.length; i++) { L[i][0] = snapT(u.c, L[i][0] + d, sn); }
        return putKeys(u.clip, tool, it, L);
    }
    var MOVE = {
        retime: function (seq, U, p) {
            var f = clamp(num(p.amount, 50), 1, 2000) / 100, sn = onOff(p.snap, true), lo = Infinity, hi = -Infinity, i, j, s, tp, L, k, n = 0, props = 0;
            for (i = 0; i < U.length; i++) { s = spanOf(U[i]); lo = Math.min(lo, s[0]); hi = Math.max(hi, s[1]); }
            tp = p.pivot === 'last' ? hi : (p.pivot === 'center' ? (lo + hi) / 2 : (p.pivot === 'playhead' ? tk(seq.getPlayerPosition()) : lo));
            for (i = 0; i < U.length; i++) {
                for (j = 0; j < U[i].ps.length; j++) {
                    L = pairsOf(U[i].ps[j].p);
                    for (k = 0; k < L.length; k++) { L[k][0] = snapT(U[i].c, tp + (L[k][0] - U[i].c.sh - tp) * f + U[i].c.sh, sn); }
                    n += putKeys(U[i].clip, 'retime', U[i].ps[j], L); props++;
                }
            }
            return ok(n, { props: props });
        },
        mirrorKeys: function (seq, U, p) {
            var i, j, k, L, out, c, hold, tm, n = 0, props = 0;
            for (i = 0; i < U.length; i++) {
                c = U[i].c; hold = Math.max(Math.round(num(p.hold, 15)), 0) * c.FT;
                for (j = 0; j < U[i].ps.length; j++) {
                    L = pairsOf(U[i].ps[j].p); out = L.slice(0); tm = L[L.length - 1][0];
                    if (hold > 0) { out.push([tm + hold, L[L.length - 1][1]]); }
                    for (k = L.length - 2; k >= 0; k--) { out.push([tm + hold + (tm - L[k][0]), L[k][1]]); }
                    n += putKeys(U[i].clip, 'mirrorKeys', U[i].ps[j], out); props++;
                }
            }
            return ok(n, { props: props });
        },
        staggerKeys: function (seq, U, p) {
            var units = [], i, j, n, ord = [], R = rng(p.seed), up, mid, rank, u, delta, moved = 0, sn = onOff(p.snap, true), step;
            for (i = 0; i < U.length; i++) { units.push({ u: U[i], ps: U[i].ps, tr: trackIx(seq, U[i].clip), st: tk(U[i].clip.start) }); }
            // one clip: its settings take turns instead
            if (units.length === 1 && U[0].ps.length > 1) { units = []; for (i = 0; i < U[0].ps.length; i++) { units.push({ u: U[0], ps: [U[0].ps[i]], tr: 0, st: i }); } }
            n = units.length;
            if (n < 2) { return fail('needTwo'); }
            step = num(p.offset, 4) * U[0].c.FT;
            for (i = 0; i < n; i++) { ord.push({ x: units[i], k: i, r: R() }); }
            if (p.order === 'top' || p.order === 'bottom') {
                up = p.order === 'top' ? -1 : 1;
                ord.sort(function (a, b) { var d = (a.x.tr - b.x.tr) * up; if (d === 0) { d = a.x.st - b.x.st; } return d !== 0 ? d : a.k - b.k; });
            } else if (p.order === 'random') { ord.sort(function (a, b) { return a.r - b.r; }); }
            mid = (n - 1) / 2;
            for (i = 0; i < n; i++) {
                rank = p.order === 'center' ? Math.abs(ord[i].k - mid) * 2 : i;
                u = n > 1 ? rank / (n - 1) : 0;
                if (p.spacing === 'in') { u = u * u; } else if (p.spacing === 'out') { u = 1 - (1 - u) * (1 - u); }
                delta = step * (n - 1) * u;
                if (Math.abs(delta) < 1) { continue; }
                for (j = 0; j < ord[i].x.ps.length; j++) { moved += shiftAll(ord[i].x.u, 'staggerKeys', ord[i].x.ps[j], delta, sn); }
            }
            return ok(n, { keys: moved });
        },
        alignKeys: function (seq, U, p) {
            var i, j, u, c, target, sp, own, from, last = p.edge === 'last', together = onOff(p.together, true), sn = onOff(p.snap, true), n = 0, props = 0, d, ph = tk(seq.getPlayerPosition());
            for (i = 0; i < U.length; i++) {
                u = U[i]; c = u.c;
                target = p.to === 'in' ? c.S0 : (p.to === 'out' ? c.E0 : (p.to === 'zero' ? 0 : ph));
                sp = spanOf(u);
                for (j = 0; j < u.ps.length; j++) {
                    own = spanOf(u, u.ps[j]);
                    from = together ? (last ? sp[1] : sp[0]) : (last ? own[1] : own[0]);
                    // keys cannot go before the start of the clip's media
                    d = Math.max(target - from, -(own[0] + c.sh));
                    if (Math.abs(d) < 1) { continue; }
                    n += shiftAll(u, 'alignKeys', u.ps[j], d, sn); props++;
                }
            }
            return n ? ok(n, { props: props }) : ok(0, { props: 0, msgKey: 'pp.aligned' });
        },
        randomKeys: function (seq, U, p) {
            var R = rng(p.seed), i, j, k, d, u, L, off, tj, vj = Math.max(num(p.value, 0), 0) / 100, perKey = p.mode === 'key', sn = onOff(p.snap, true), n = 0, props = 0;
            var lo, hi, rg, v, sc, gap, kind, mn;
            for (i = 0; i < U.length; i++) {
                u = U[i]; tj = Math.max(num(p.time, 4), 0) * u.c.FT; off = (R() * 2 - 1) * tj;
                for (j = 0; j < u.ps.length; j++) {
                    L = pairsOf(u.ps[j].p); kind = u.ps[j].kind; rg = null;
                    if (vj > 0) {
                        lo = null; hi = null;
                        for (k = 0; k < L.length; k++) {
                            v = vec(L[k][1]);
                            if (!lo) { lo = v.slice(0); hi = v.slice(0); }
                            for (d = 0; d < v.length; d++) { lo[d] = Math.min(lo[d], v[d]); hi[d] = Math.max(hi[d], v[d]); }
                        }
                        // at least a pixel (Position is a share of the frame), a percent or a degree
                        rg = [];
                        for (d = 0; d < lo.length; d++) { mn = kind === 'pos' || kind === 'anc' ? 1 / (d ? u.c.H : u.c.W) : 1; rg.push(Math.max(hi[d] - lo[d], Math.abs(hi[d]) * 0.2, mn)); }
                    }
                    for (k = 0; k < L.length; k++) {
                        sc = off;
                        if (perKey) {
                            gap = Infinity;
                            if (k > 0) { gap = Math.min(gap, L[k][0] - L[k - 1][0]); }
                            if (k < L.length - 1) { gap = Math.min(gap, L[k + 1][0] - L[k][0]); }
                            sc = (R() * 2 - 1) * Math.min(tj, gap * 0.45);
                        }
                        L[k][0] = snapT(u.c, L[k][0] + sc, sn);
                        if (rg) {
                            v = vec(L[k][1]);
                            for (d = 0; d < v.length; d++) { v[d] += (R() * 2 - 1) * vj * rg[d]; }
                            if (kind === 'op') { v[0] = clamp(v[0], 0, 100); }
                            if (kind === 'scale' || kind === 'sw') { v[0] = Math.max(v[0], 0); }
                            L[k][1] = isArr(L[k][1]) ? v : v[0];
                        }
                    }
                    n += putKeys(u.clip, 'randomKeys', u.ps[j], L); props++;
                }
            }
            return ok(n, { props: props });
        },
        // the keys a straight line between the kept ones already passes (within the tolerance) go
        reduceKeys: function (seq, U, p) {
            var tol = clamp(num(p.tolerance, 2), 0.01, 100) / 100, i, j, k, L, V, D, lo, hi, span, keep, stack, sg, s0, s1, worst, wi, x, err, d, out, gone = 0, props = 0;
            for (i = 0; i < U.length; i++) {
                for (j = 0; j < U[i].ps.length; j++) {
                    L = pairsOf(U[i].ps[j].p);
                    if (L.length < 3) { continue; }
                    V = []; for (k = 0; k < L.length; k++) { V.push(vec(L[k][1])); }
                    D = V[0].length; lo = V[0].slice(0); hi = V[0].slice(0);
                    for (k = 1; k < V.length; k++) { for (d = 0; d < D; d++) { lo[d] = Math.min(lo[d], V[k][d]); hi[d] = Math.max(hi[d], V[k][d]); } }
                    span = []; for (d = 0; d < D; d++) { span.push(Math.max(hi[d] - lo[d], 1e-6)); }
                    keep = []; for (k = 0; k < L.length; k++) { keep.push(false); }
                    keep[0] = true; keep[L.length - 1] = true; stack = [[0, L.length - 1]];
                    while (stack.length) {
                        sg = stack.pop(); s0 = sg[0]; s1 = sg[1]; worst = -1; wi = -1;
                        for (k = s0 + 1; k < s1; k++) {
                            x = (L[k][0] - L[s0][0]) / Math.max(L[s1][0] - L[s0][0], 1); err = 0;
                            for (d = 0; d < D; d++) { err = Math.max(err, Math.abs(V[k][d] - (V[s0][d] + (V[s1][d] - V[s0][d]) * x)) / span[d]); }
                            if (err > worst) { worst = err; wi = k; }
                        }
                        if (wi > 0 && worst > tol) { keep[wi] = true; stack.push([s0, wi]); stack.push([wi, s1]); }
                    }
                    out = []; for (k = 0; k < L.length; k++) { if (keep[k]) { out.push(L[k]); } }
                    props++;
                    if (out.length === L.length) { continue; }
                    gone += L.length - out.length;
                    putKeys(U[i].clip, 'reduceKeys', U[i].ps[j], out);
                }
            }
            if (!props) { return fail('needThreeKeys'); }
            return ok(gone, { props: props, msgKey: 'keys.removed' });
        }
    };
    function moveApply(id, p) {
        var seq = seqOf(), cs, U = [], i, j, ps, need = (id === 'retime' || id === 'mirrorKeys') ? 2 : 1, any = false, use;
        if (!seq) { return fail('noComp'); }
        cs = selClips(seq);
        for (i = 0; i < cs.length; i++) {
            if (!isVideo(cs[i])) { continue; }
            ps = keyedAll(cs[i]); use = [];
            for (j = 0; j < ps.length; j++) { any = true; if (ps[j].n >= need) { use.push(ps[j]); } }
            if (use.length) { U.push({ clip: cs[i], ps: use, c: clipCtx(seq, cs[i], U.length, cs.length) }); }
        }
        if (!cs.length) { return fail('noSel'); }
        if (!U.length) { return fail(any && need > 1 ? 'needTwoKeys' : 'noKeys'); }
        return MOVE[id](seq, U, p);
    }
    // Curve Studio's questions: how many keys, the curve of the first segment, and its curve files
    function isWin() { try { return String($.os).indexOf('Windows') >= 0; } catch (e) { return false; } }
    function curveFit(K) {
        // the dimension that moves the most, as a share of the way at 24 points of the first segment
        var a = K.kt[0], b = K.kt[1], d = 0, i, D = K.kv[0].length, g, X = [], Y = [], best = null, bx, x1, x2, r;
        for (i = 1; i < D; i++) { if (Math.abs(K.kv[1][i] - K.kv[0][i]) > Math.abs(K.kv[1][d] - K.kv[0][d])) { d = i; } }
        g = K.kv[1][d] - K.kv[0][d];
        if (!(Math.abs(g) > 1e-9) || !(b > a)) { return null; }
        for (i = 1; i < 24; i++) { X.push(i / 24); Y.push((vec(K.V(a + (b - a) * i / 24))[d] - K.kv[0][d]) / g); }
        if (Math.abs(Y[Y.length - 1]) < 1e-6 && Math.abs(Y[0]) < 1e-6) { return { hold: true }; }
        // for each pair of handle times, the handle heights by least squares
        function tryX(x1, x2) {
            var A = 0, B = 0, C = 0, E = 0, F = 0, j, lo, hi, s, k, p, q, y1, y2, det, e = 0, yy;
            for (j = 0; j < X.length; j++) {
                lo = 0; hi = 1;
                for (k = 0; k < 30; k++) { s = (lo + hi) / 2; if (3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s < X[j]) { lo = s; } else { hi = s; } }
                s = (lo + hi) / 2; p = 3 * (1 - s) * (1 - s) * s; q = 3 * (1 - s) * s * s; yy = Y[j] - s * s * s;
                A += p * p; B += p * q; C += q * q; E += p * yy; F += q * yy;
            }
            det = A * C - B * B;
            if (!(Math.abs(det) > 1e-12)) { return null; }
            y1 = clamp((E * C - B * F) / det, -3, 4); y2 = clamp((A * F - B * E) / det, -3, 4);
            for (j = 0; j < X.length; j++) { e += Math.pow(bezF([x1, y1, x2, y2])(X[j]) - Y[j], 2); }
            // equal fits: the handles nearest a third of the way win
            return { c: [x1, y1, x2, y2], e: e + 1e-7 * (Math.abs(x1 - 1 / 3) + Math.abs(x2 - 2 / 3)) };
        }
        for (x1 = 0.05; x1 < 1; x1 += 0.1) { for (x2 = 0.05; x2 < 1; x2 += 0.1) { r = tryX(x1, x2); if (r && (!best || r.e < best.e)) { best = r; } } }
        if (!best) { return null; }
        bx = best.c;
        for (x1 = bx[0] - 0.05; x1 <= bx[0] + 0.05; x1 += 0.02) { for (x2 = bx[2] - 0.05; x2 <= bx[2] + 0.05; x2 += 0.02) { if (x1 > 0 && x1 <= 1 && x2 >= 0 && x2 < 1) { r = tryX(x1, x2); if (r && r.e < best.e) { best = r; } } } }
        for (i = 0; i < 4; i++) { best.c[i] = Math.round(best.c[i] * 1000) / 1000; }
        return { c: best.c };
    }
    function curveQuery(p) {
        var op = String(p.op || 'info'), seq = seqOf(), cs, i, j, ps, nk = 0, np = 0, f = null, s, K, ks, pr, cache, r;
        if (op === 'save') {
            try { f = File.saveDialog(String(p.title || 'Save'), isWin() ? 'JSON:*.json' : undefined); } catch (e0) { f = null; }
            if (!f) { return fail('cancelled'); }
            if (!/\.json$/i.test(String(f.fsName))) { f = new File(f.fsName + '.json'); }
            f.encoding = 'UTF-8';
            if (!f.open('w')) { return fail('fileError'); }
            f.write(String(p.data || '')); f.close();
            return { ok: true, path: String(f.fsName), name: String(f.name) };
        }
        if (op === 'open') {
            try { f = File.openDialog('Open curves', isWin() ? 'Curves:*.json;*.txt,All files:*.*' : function (x) { return (x instanceof Folder) || /\.(json|txt)$/i.test(x.name); }, false); } catch (e1) { f = null; }
            if (!f) { return fail('cancelled'); }
            f.encoding = 'UTF-8';
            if (!f.open('r')) { return fail('fileError'); }
            s = f.read(); f.close();
            if (s.length > 2000000) { return fail('fileError'); }
            return { ok: true, data: s, name: String(f.name) };
        }
        if (!seq) { return { ok: true, keys: 0, props: 0, found: false, noComp: true }; }
        cs = selClips(seq);
        for (i = 0; i < cs.length; i++) {
            if (!isVideo(cs[i])) { continue; }
            ps = keyedAll(cs[i]);
            for (j = 0; j < ps.length; j++) {
                nk += ps[j].n; np++;
                if (op !== 'read' || ps[j].n < 2) { continue; }
                pr = ps[j].p; ks = pr.getKeys(); cache = {};
                K = { kt: [tk(ks[0]) / TPS, tk(ks[1]) / TPS], kv: [vec(pr.getValueAtKey(ks[0])), vec(pr.getValueAtKey(ks[1]))],
                    V: function (x) { return pr.getValueAtTime(at(Math.round(x * TPS))); } };
                r = curveFit(K);
                if (r) { return r.hold ? { ok: true, keys: nk, props: np, found: true, hold: true, curve: [0.33, 0, 0.67, 1] } : { ok: true, keys: nk, props: np, found: true, curve: r.c, flat: false, hold: false, prop: String(pr.displayName), layer: String(cs[i].name) }; }
            }
        }
        return { ok: true, keys: nk, props: np, found: false };
    }
    function animApply(id, p) {
        var seq = seqOf(), cs, vids = [], i, r, w = 0, nC = 0, fn = KEYED[id], keyed = !!KEYED[id] || id === 'reverseKeys', q = p;
        if (!seq) { return fail('noComp'); }
        cs = selClips(seq);
        for (i = 0; i < cs.length; i++) { if (isVideo(cs[i])) { vids.push(cs[i]); } }
        if (!vids.length) { return fail('noSel'); }
        if (id === 'uiSequence') { vids.sort(function (a, b) { return tk(a.start) - tk(b.start); }); }
        SKIP.n = 0;
        // Bounce on keys: the key bounce, each bounce as long as the bounce's frequency says
        if (id === 'bounce' && p.mode === 'keys') {
            keyed = true; fn = KEYED.bounceKeys;
            q = { elasticity: p.elasticity, time: 0.5 / Math.max(num(p.frequency, 2.6), 0.1), bounces: 4, drive: 'arrival', keys: 'every' };
        }
        for (i = 0; i < vids.length; i++) {
            if (id === 'reverseKeys') { r = reverseClip(vids[i]); }
            else if (keyed) { r = bakeKeyed(seq, vids[i], id, q, fn); }
            else { r = bakeClip(seq, vids[i], id, p, CLIP[id], i, vids.length); }
            if (r > 0) { nC++; w += r; }
        }
        if (!nC) { return fail(id === 'squashStretch' ? 'noMotion' : (id === 'keyType' && SKIP.n ? 'keyTypeSkipped' : (keyed ? 'noKeys' : 'noChange'))); }
        return ok(nC, { msgKey: 'pp.baked', keys: w });
    }
    // Remove: what the tool wrote on the selected clips comes off
    function removeTool(id) {
        var seq = seqOf(), cs, i, j, n = 0, got, C, m;
        if (!seq) { return fail('noComp'); }
        cs = selClips(seq);
        for (i = 0; i < cs.length; i++) {
            if (!isVideo(cs[i])) { continue; }
            got = 0; C = chans(cs[i]); m = motionOf(cs[i]);
            if (C) { got += undoTool(cs[i], id, C); if (C.op) { got += undoSlot(C.op, rid(cs[i], id, 'o')); } }
            if (m) { for (j = 0; j < m.properties.numItems; j++) { got += undoSlot(m.properties[j], rid(cs[i], id, j)); } }
            if (got) { n++; }
        }
        return n ? { ok: true, code: 'removed', n: n } : fail('noRig');
    }
    function applyTool(id, p) {
        if (id === 'elasticEnd') { return eeApply(p); }
        if (isText(id)) { return textApply(id, p); }
        if (isSound(id)) { return sndApply(p); }
        if (MOVE[id]) { return moveApply(id, p); }
        if (CLIP[id] || KEYED[id] || id === 'reverseKeys') { return animApply(id, p); }
        return fail('unknownTool');
    }

    // ------------------------------------------------------------------ the text tools
    // Premiere Pro gives a script no text it can animate letter by letter, so the panel draws a text tool's animation
    // itself (its preview: the After Effects rig's own math) on a clear frame the size of the sequence and saves it as
    // numbered PNG pictures; here they become one clip at the playhead, a picture a frame, on the lowest video track that
    // is free there with nothing above it (the text goes on top)
    var TEXT_BIN = 'SaaSFlow Text';
    var TEXT_IDS = { textAnim: 1, textPro: 1, textWave: 1, cinematicTitle: 1, typing: 1, scrambleText: 1, wordRotator: 1, counter: 1, timer: 1,
        textMaskSlide: 1, textSoftWipe: 1, textHighlight: 1, textUnderline: 1, textBox: 1, wordColor: 1, kashida: 1, harakat: 1, arabicDigits: 1, exploder: 1 };
    function isText(id) { return TEXT_IDS.hasOwnProperty(id); }
    // a new folder for one clip's pictures: <project folder or Documents>/SaaSFlow Text/<tool> <date time>
    // (p.under: inside that folder instead, the self check's)
    function textDir(p) {
        var base = null, d, s, nm, k = 2, now = new Date();
        if (p.under) {
            d = new Folder(String(p.under));
            if (!d.exists && d.parent && d.parent.exists) { d.create(); }
            if (!d.exists) { return fail('textWriteFailed'); }
        }
        else {
            try { if (app.project.path) { base = new File(app.project.path).parent; } } catch (e) { base = null; }
            if (!base || !base.exists) { base = Folder.myDocuments; }
            d = new Folder(base.fsName + '/' + TEXT_BIN);
            if (!d.exists) { d.create(); }
            if (!d.exists) { return fail('textWriteFailed'); }
        }
        nm = sndClean(p.name || 'Text') + ' ' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
        s = new Folder(d.fsName + '/' + nm);
        while (s.exists && k < 999) { s = new Folder(d.fsName + '/' + nm + ' ' + k); k++; }
        s.create();
        return s.exists ? { ok: true, dir: s.fsName } : fail('textWriteFailed');
    }
    // one picture the panel could not write itself (no CEP file access): base64 into a folder textDir made
    function pngWrite(p) {
        var d = new Folder(String(p.dir || '')), nm = String(p.name || ''), f;
        if (!p.dir || !d.exists) { return fail('textWriteFailed'); }
        if (!/^[A-Za-z0-9_ .\-]+\.png$/.test(nm)) { return fail('textWriteFailed'); }
        f = new File(d.fsName + '/' + nm);
        f.encoding = 'BINARY';
        if (!f.open('w')) { return fail('textWriteFailed'); }
        f.write(b64bin(String(p.b64 || '')));
        f.close();
        return { ok: true, file: f.fsName };
    }
    // the track for a clip over [t, t + D]: above the highest clip there, the first that is not locked
    function textTrack(seq, t, D) {
        var tr = null, n = 0, i, j, cl, top = -1;
        try { tr = seq.videoTracks; n = tr.numTracks; } catch (e) { return null; }
        for (i = 0; i < n; i++) {
            cl = tr[i].clips;
            for (j = 0; j < cl.numItems; j++) {
                if (tk(cl[j].start) / TPS < t + D - 1e-4 && tk(cl[j].end) / TPS > t + 1e-4) { top = i; break; }
            }
        }
        for (i = top + 1; i < n; i++) {
            try { if (tr[i].isLocked()) { continue; } } catch (e2) { }
            return { tr: tr[i], i: i };
        }
        return null;
    }
    function textApply(id, p) {
        var seq = seqOf(), f, n, fps, D, t, slot, bin, before = {}, ks, i, it = null, nm, B = binType();
        if (!seq) { return fail('noComp'); }
        f = new File(String(p.first || ''));
        if (!p.first || !f.exists) { return fail('textMissing'); }
        fps = num(p.fps, 0) > 0 ? num(p.fps, 0) : TPS / frameTicks(seq);
        n = Math.max(Math.round(num(p.count, 1)), 1); D = n / fps;
        t = num(p.at, -1) >= 0 ? num(p.at, 0) : playhead(seq);
        slot = textTrack(seq, t, D);
        if (!slot) { return fail('noFreeVideo'); }
        bin = findBin(TEXT_BIN, true);
        ks = kids(bin);
        for (i = 0; i < ks.length; i++) { before[String(ks[i].nodeId)] = true; }
        try { app.project.importFiles([f.fsName], true, bin, n > 1); } catch (e) { return fail('importFailed', msgOf(e)); }
        ks = kids(bin);
        for (i = 0; i < ks.length; i++) { if (ks[i].type !== B && !before[String(ks[i].nodeId)]) { it = ks[i]; } }
        if (!it) { it = findIn(bin, f.fsName) || findIn(app.project.rootItem, f.fsName); }
        if (!it) { return fail('importFailed'); }
        // a picture a frame, whatever Premiere Pro's default for stills is
        try { it.setOverrideFrameRate(fps); } catch (e2) { }
        nm = sndClean(p.name || id);
        try { it.name = nm; } catch (e3) { }
        try { slot.tr.overwriteClip(it, at(t * TPS)); } catch (e4) { return fail('error', msgOf(e4)); }
        return ok(1, { msgKey: 'pp.textAdded', name: nm, track: slot.i + 1, frames: n });
    }
    // what the check sees: the clips above the card
    function textReadout(seq) {
        var out = [], i, j, cl;
        for (i = 1; i < seq.videoTracks.numTracks; i++) {
            cl = seq.videoTracks[i].clips;
            for (j = 0; j < cl.numItems; j++) { out.push('V' + (i + 1) + ' ' + Math.round(tk(cl[j].start) / TPS * 100) / 100 + '..' + Math.round(tk(cl[j].end) / TPS * 100) / 100 + 's'); }
        }
        return out.length ? 'text clip ' + out.join(', ') : 'no text clip';
    }

    // ------------------------------------------------------------------ the Premiere Pro self check
    // Every tool of the panel on the test card (img/check-card.png), each in its own sequence: what it wrote, read
    // back, three pictures and a line of the report, in the steps the panel's check already takes (start, case,
    // finish). The pictures come from Premiere Pro's QE export of the sequence's frame.
    var CK_BIN = 'SaaSFlow Check';
    function appVer() { try { return String(app.version); } catch (e) { return '?'; } }
    function cardPath() { return EXT_ROOT + '/img/check-card.png'; }
    function findBin(name, make) {
        var root = app.project.rootItem, B = binType(), ks = kids(root), i, b = null;
        for (i = 0; i < ks.length; i++) { if (ks[i].type === B && ks[i].name === name) { return ks[i]; } }
        if (!make) { return null; }
        try { b = root.createBin(name); } catch (e) { b = null; }
        if (b) { return b; }
        ks = kids(root);
        for (i = 0; i < ks.length; i++) { if (ks[i].type === B && ks[i].name === name) { return ks[i]; } }
        return root;
    }
    function addK(pr, clip, sec, v) { var T = at(tk(clip.inPoint) + sec * TPS); pr.addKey(T); pr.setValueAtKey(T, v, false); }
    // the keys of Position (in pixels), Scale, Rotation and Opacity, and the range of their values
    function readout(seq, clip) {
        var C = chans(clip), W = num(seq.frameSizeHorizontal, 1920), H = num(seq.frameSizeVertical, 1080), L, out = [], i, j, d, ks, v, lo, hi, pr, x, s;
        if (!C) { return 'no Motion'; }
        L = [['pos', C.pos, [W, H]], ['scale', C.scale, [1]], ['rot', C.rot, [1]], ['opacity', C.op, [1]]];
        for (i = 0; i < L.length; i++) {
            pr = L[i][1]; ks = null;
            try { ks = (pr && pr.isTimeVarying()) ? pr.getKeys() : null; } catch (e) { ks = null; }
            if (!ks || !ks.length) { continue; }
            lo = []; hi = [];
            for (j = 0; j < ks.length; j++) {
                v = vec(pr.getValueAtKey(ks[j]));
                for (d = 0; d < v.length; d++) { x = v[d] * (L[i][2][d] || 1); if (lo[d] === undefined || x < lo[d]) { lo[d] = x; } if (hi[d] === undefined || x > hi[d]) { hi[d] = x; } }
            }
            s = L[i][0] + ' ' + ks.length + ' keys';
            for (d = 0; d < lo.length; d++) { s += (lo.length > 1 ? (d ? ' y ' : ' x ') : ' ') + r1(lo[d]) + '..' + r1(hi[d]); }
            // when the keys are, from the clip's in point
            s += ' at ' + r1((tk(ks[0]) - tk(clip.inPoint)) / TPS) + '..' + r1((tk(ks[ks.length - 1]) - tk(clip.inPoint)) / TPS) + 's';
            out.push(s);
        }
        return out.length ? out.join(', ') : 'no keys';
    }
    function ckLog(run, lines, mode) {
        var f = new File(String((run && run.dir) || Folder.myDocuments.fsName) + '/report.txt'), i;
        f.encoding = 'UTF-8';
        if (!f.open(mode || 'a')) { return null; }
        for (i = 0; i < lines.length; i++) { f.writeln(String(lines[i])); }
        f.close();
        return f;
    }
    function ckStart(p) {
        var now = new Date(), base, dir, stamp, bin, card, L;
        if (p.ext) { EXT_ROOT = String(p.ext).replace(/[\\\/]+$/, ''); }
        card = new File(cardPath());
        if (!card.exists) { return fail('fileMissing'); }
        base = new Folder(Folder.myDocuments.fsName + '/SaaSFlow Premiere Check');
        if (!base.exists) { base.create(); }
        stamp = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + '.' + pad(now.getMinutes()) + '.' + pad(now.getSeconds());
        dir = new Folder(base.fsName + '/' + stamp);
        if (!dir.exists) { dir.create(); }
        bin = findBin(CK_BIN, true);
        if (!findIn(bin, card.fsName)) { try { app.project.importFiles([card.fsName], true, bin, false); } catch (e) { } }
        if (!findIn(bin, card.fsName)) { return fail('importFailed'); }
        SHOT = null;
        L = ['SaaSFlow ' + VERSION + ' | Premiere Pro self check 1 | Premiere Pro ' + appVer() + ' | ' + stamp,
            'every tool on the test card, each in its own sequence (bin ' + CK_BIN + '); the key tools get a move from the left (0.5s to 1.5s) and a 45 degree turn'];
        ckLog({ dir: dir.fsName }, L, 'w');
        return { ok: true, run: { dir: dir.fsName }, lines: L };
    }
    function ckCase(p) { var pre = shotLine(), r = ckCase0(p); r.lines = (pre ? [pre] : []).concat(r.lines || []); ckLog(p.run, r.lines); return r; }
    function ckCase0(p) {
        var t0 = new Date().getTime(), id = String(p.id || ''), run = p.run || {}, n = num(p.n, 0), nn = ('00' + n).slice(-3), tag = '[' + nn + ' ' + id + '] ' + (p.name || id);
        var bin, card, seq = null, clip = null, C, r, st, line, times = [0.3, 1.0, 1.8], auds = 0, i, ro, q;
        if (id === 'selfCheck') { return { status: 'ok', lines: [tag + ' | SKIPPED (the check itself)'], ms: 0 }; }
        bin = findBin(CK_BIN, true); card = findIn(bin, cardPath());
        if (!card) { return { status: 'error', lines: [tag + ' | CHECK ERROR no test card (start the check again)'], ms: 0 }; }
        try { seq = app.project.createNewSequenceFromClips('SaaSFlow Check ' + nn + ' ' + id, [card], bin); } catch (e) { seq = null; }
        if (!seq) { return { status: 'error', lines: [tag + ' | CHECK ERROR could not make a sequence'], ms: 0 }; }
        try { app.project.openSequence(seq.sequenceID); } catch (e1) { }
        try { app.project.activeSequence = seq; } catch (e2) { }
        try { clip = seq.videoTracks[0].clips[0]; } catch (e3) { clip = null; }
        if (!clip) { return { status: 'error', lines: [tag + ' | CHECK ERROR no clip in the sequence'], ms: 0 }; }
        C = chans(clip);
        // the tools that work on keys (and Squash & Stretch, which follows Position) get the move and the turn;
        // Simplify gets a key half way that it can do without
        if ((p.need === 'keys' || p.need === 'animated' || id === 'squashStretch') && C) {
            C.pos.setTimeVarying(true); addK(C.pos, clip, 0.5, [0.25, 0.5]); addK(C.pos, clip, 1.5, [0.5, 0.5]);
            if (id === 'reduceKeys') { addK(C.pos, clip, 1.0, [0.375, 0.5]); }
            C.rot.setTimeVarying(true); addK(C.rot, clip, 0.5, 0); addK(C.rot, clip, 1.5, 45);
            times = [1.2, 1.7, 2.1];
        }
        try { clip.setSelected(true, true); } catch (e4) { }
        try { seq.setPlayerPosition(String(tk(clip.start) + TPS)); } catch (e5) { }
        // the tool's settings as the panel has them (or its defaults); a sound goes at the playhead
        q = (p.p && typeof p.p === 'object' && !isArr(p.p)) ? p.p : {};
        if (isSound(id)) { q.at = 'playhead'; q.offset = 0; if (!q.file && !q.rel) { q.rel = 'sounds/pop.wav'; } }
        // a text tool's pictures (the panel drew them into the check's folder) go at the start of the card
        if (isText(id)) { q.at = tk(clip.start) / TPS; }
        if (id === 'plain') { r = { ok: true }; } else {
            FORCE = { seq: seq, clips: [clip] };
            try { r = applyTool(id, q); } catch (eA) { r = fail('error', msgOf(eA)); }
            FORCE = null;
        }
        line = tag + ' | ' + (r.ok ? (id === 'plain' ? 'OK (the card, no tool)' : 'OK') : 'FAIL ' + r.code + (r.msg && r.msg !== r.code ? ' ' + r.msg : ''));
        if (isSound(id)) {
            for (i = 0; i < seq.audioTracks.numTracks; i++) { auds += seq.audioTracks[i].clips.numItems; }
            line += ' | audio clips ' + auds;
            st = (r.ok && auds > 0) ? 'ok' : 'fail';
        } else if (isText(id)) {
            ro = textReadout(seq);
            line += ' | ' + ro + (q.count ? ', ' + q.count + ' pictures at ' + q.fps + ' fps' + (q.ms ? ' drawn in ' + Math.round(q.ms / 100) / 10 + 's' : '') :
                ', the panel drew no pictures' + (q.renderErr ? ' (' + q.renderErr + ')' : ''));
            st = (r.ok && ro !== 'no text clip') ? 'ok' : 'fail';
        } else {
            ro = readout(seq, clip);
            line += ' | ' + ro;
            st = !r.ok ? 'fail' : ((ro === 'no keys' && id !== 'plain') ? 'warn' : 'ok');
        }
        // the pictures are taken at the next step: Premiere Pro shows the sequence only once the script has handed back
        if (!isSound(id)) { SHOT = { sid: String(seq.sequenceID), name: String(seq.name), dir: String(run.dir), nn: nn, id: id, times: times, start: tk(clip.start), tag: tag }; }
        return { status: st, lines: [line], strip: '', ms: new Date().getTime() - t0 };
    }
    // three frames of a case's sequence through Premiere Pro's QE export, and why not when it fails
    var SHOT = null;
    function msgOf(e) { return String((e && e.message) || e); }
    function shoot(S) {
        var made = 0, seen = 0, err = '', k, i, qs = null, seq = null, list, f, tc, done;
        try { list = app.project.sequences; for (i = 0; i < list.numSequences; i++) { if (String(list[i].sequenceID) === S.sid) { seq = list[i]; } } } catch (e) { seq = null; }
        if (!seq) { return S.tag + ' | pictures 0 (its sequence is gone)'; }
        try { app.enableQE(); } catch (e1) { err = 'QE: ' + msgOf(e1); }
        for (i = 0; i < 2 && !(qs && String(qs.name) === S.name); i++) {
            if (i) { try { app.project.openSequence(seq.sequenceID); } catch (e2) { } try { app.project.activeSequence = seq; } catch (e3) { } }
            try { qs = qe.project.getActiveSequence(); } catch (e4) { qs = null; err = 'QE: ' + msgOf(e4); }
        }
        if (!qs) { return S.tag + ' | pictures 0 (' + (err || 'QE shows no sequence') + ')'; }
        if (String(qs.name) !== S.name) { return S.tag + ' | pictures 0 (another sequence is open in Premiere Pro: ' + qs.name + ')'; }
        for (k = 0; k < S.times.length; k++) {
            f = S.dir + '/' + S.nn + '-' + S.id + '-' + (k + 1);
            try {
                seq.setPlayerPosition(String(S.start + Math.round(S.times[k] * TPS)));
                tc = String(qs.CTI.timecode); done = false;
                try { qs.exportFramePNG(tc, f); done = true; } catch (e5) { err = 'export ' + tc + ': ' + msgOf(e5); }
                if (!done) { try { qs.exportFramePNG(tc.replace(/[:;]/g, '_'), f); done = true; err = ''; } catch (e6) { } }
                if (done) { made++; if (new File(f + '.png').exists || new File(f).exists) { seen++; } }
            } catch (e7) { err = msgOf(e7); }
        }
        return S.tag + ' | pictures ' + made + ' at ' + S.times.join('s, ') + 's, ' + seen + ' on disk' + (err ? ' (' + err + ')' : '');
    }
    function shotLine() { var s = ''; if (SHOT) { try { s = shoot(SHOT); } catch (e) { s = SHOT.tag + ' | pictures 0 (' + msgOf(e) + ')'; } } SHOT = null; return s; }
    function ckFinish(p) {
        var run = p.run || {}, pre = [], s = shotLine(), n = '?', f;
        if (s) { pre.push(s); }
        try { n = String(new Folder(String(run.dir)).getFiles('*.png').length); } catch (e) { }
        pre.push('pictures on disk: ' + n);
        f = ckLog(run, pre.concat(p.lines || []));
        if (!f) { return fail('writeFailed'); }
        return { ok: true, dir: run.dir, file: f.fsName, guard: pre.join('\n') };
    }
    // Clean: the check's sequences and its bin go
    function ckClean() {
        var n = 0, i, s, list = [], bin;
        SHOT = null;
        try { for (i = 0; i < app.project.sequences.numSequences; i++) { s = app.project.sequences[i]; if (s && String(s.name).indexOf('SaaSFlow Check ') === 0) { list.push(s); } } } catch (e) { }
        for (i = 0; i < list.length; i++) { try { app.project.deleteSequence(list[i]); n++; } catch (e2) { } }
        bin = findBin(CK_BIN, false);
        if (bin) { try { bin.deleteBin(); } catch (e3) { } }
        return { ok: true, n: n };
    }
    function checkOp(p) {
        if (p.op === 'start') { return ckStart(p); }
        if (p.op === 'case') { return ckCase(p); }
        if (p.op === 'finish') { return ckFinish(p); }
        if (p.op === 'sheet') { return { ok: true }; }
        if (p.op === 'reveal') { try { new Folder(String(p.dir)).execute(); } catch (e) { } return { ok: true }; }
        if (p.op === 'clean') { return ckClean(); }
        return fail('unknownTool');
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
        FORCE = null;
        try { return enc(fn()); } catch (e) { return enc(fail('error', String((e && e.message) || e))); }
    }
    function isSound(id) { return id === 'soundLibrary' || id === 'soundDesigner'; }
    function notHere() { return enc(fail('unknownTool')); }
    return {
        version: function () { return enc({ ok: true, v: VERSION, app: 'PPRO' }); },
        ext: function (path) { EXT_ROOT = String(path || '').replace(/[\\\/]+$/, ''); return enc({ ok: true }); },
        state: function () { return run(state); },
        apply: function (id, s) { return run(function () { return applyTool(String(id), dec(s)); }); },
        query: function (id, s) {
            return run(function () {
                var p = dec(s) || {};
                if (p.op === 'textDir') { return textDir(p); }
                if (p.op === 'writePng') { return pngWrite(p); }
                return isSound(id) ? sndQuery(p) : (id === 'smartEase' ? curveQuery(p) : fail('unknownTool'));
            });
        },
        // every Premiere Pro tool works in one go: nothing to read or change live; Remove takes a tool off
        read: function () { return enc({ ok: true, found: false }); },
        update: notHere,
        remove: function (id) { return run(function () { return removeTool(String(id)); }); },
        key: notHere,
        check: function (s) { return run(function () { return checkOp(dec(s)); }); }
    };
})();
// on the global object as well: loaded through eval or $.evalFile, the var above could stay inside that call
try { $.global.SaaSFlowPP = SaaSFlowPP; } catch (eG) { }
