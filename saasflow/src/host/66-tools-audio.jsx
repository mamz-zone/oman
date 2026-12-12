    // ==================================================================
    // AUDIO: a sound library and a sound generator, After Effects' own audio effects set from the
    // panel, fades, crossfades, pan, ducking, and visuals that react to sound.
    // An audio-only layer takes audio effects only (no expression controls), so the audio rigs keep
    // their settings in their own effects: the raw values, plus one settings line
    // (var sfP = {...};) in the expression of the rig's first parameter.
    // ==================================================================
    var AUDIO_EXT = /\.(wav|mp3|aif|aiff|aifc|m4a|aac)$/i;
    var SND_BIN = 'SaaSFlow Sounds';
    // the extension's folder (host.jsx lives in <extension>/jsx), for the built-in sounds. After Effects loading
    // host.jsx through the manifest's ScriptPath may leave its own file name unknown ($.fileName empty, 2.1.0's
    // check on Windows found no sounds), so a folder is only taken when it holds the sounds; the panel tells the
    // host the folder too (SaaSFlow.ext, see extSet)
    function extOk(D) { try { return !!D && D.exists && new Folder(D.fsName + '/sounds').exists; } catch (e) { return false; } }
    var EXT_ROOT = (function () {
        try { var D = $.fileName ? new File($.fileName).parent.parent : null; return extOk(D) ? D.fsName : ''; } catch (e) { return ''; }
    })();
    function extSet(path) {
        var D = null;
        try { D = path ? new Folder(String(path)) : null; } catch (e) { D = null; }
        if (extOk(D)) { EXT_ROOT = D.fsName; }
        return EXT_ROOT;
    }
    function hasAud(L) { try { return !!L.hasAudio; } catch (e) { return false; } }
    function audioOnly(L) { try { return !!L.hasAudio && !L.hasVideo; } catch (e) { return false; } }
    function audSel(ctx) {
        var out = [];
        for (var i = 0; i < ctx.sel.length; i++) { if (hasAud(ctx.sel[i])) { out.push(ctx.sel[i]); } }
        return out;
    }
    function audNoExpr(P) { try { if (P && P.expression !== '') { P.expression = ''; } } catch (e) {} }

    // ---------------- settings kept in an expression line ----------------
    function sfpLine(v) { return 'var sfP = ' + js(v) + ';\n'; }
    function sfpOf(P) {
        var ex = '';
        try { ex = String(P.expression || ''); } catch (e) { return null; }
        var i = ex.indexOf('var sfP = ');
        if (i < 0) { return null; }
        var j = ex.indexOf('\n', i);
        var s = ex.substring(i + 10, j < 0 ? ex.length : j).replace(/;\s*$/, '');
        try { return parse(s); } catch (e2) { return null; }
    }
    function audDefaults(def) {
        var o = {};
        for (var i = 0; i < def.controls.length; i++) { o[def.controls[i][0]] = def.controls[i][4]; }
        return o;
    }
    // base plus the tool's own settings from p (the panel sends more than the tool keeps)
    function audVals(def, base, p) {
        var o = {}, k, i;
        for (k in base) { if (base.hasOwnProperty(k)) { o[k] = base[k]; } }
        for (i = 0; p && i < def.controls.length; i++) {
            k = def.controls[i][0];
            if (p.hasOwnProperty(k) && p[k] !== undefined && p[k] !== null) { o[k] = p[k]; }
        }
        return o;
    }

    // ---------------- engine: rigs made of After Effects' own audio effects ----------------
    // def.fxs: [{ key, mns: [match name, display name], params: [[id, keys, conv]], fixed: [[keys, value]] }]
    //   the first effect is the rig's header ('SaaSFlow | <title>'), the others '<prefix><key> FX'
    //   conv: none = number, 'cb' = 0/1, [values] = popup, function (vals) = computed (id '*', written every time)
    // def.prep(L, vals, ctx): resolve layers before building (may return a failure)
    // def.wire(L, fx, vals, ctx): expressions; def.readFix(L, vals): values the panel shows differently
    function audFxName(def, k) { return k === 0 ? HDR + def.title : def.prefix + def.fxs[k].key + ' FX'; }
    function audFx(L, def, k) { return findFx(L, audFxName(def, k)); }
    function audSetP(e, keys, v) {
        var P = findParam(e, keys);
        if (!P) { lastWarn.push('paramMissing'); return; }
        try { if (P.numKeys > 0) { return; } } catch (e0) {}
        try { P.setValue(v); } catch (e1) {}
    }
    function audConv(cv, v, vals) {
        if (typeof cv === 'function') { return cv(vals); }
        if (cv === 'cb') { return v ? 1 : 0; }
        if (cv instanceof Array) { var j = idxOf(cv, v); return j < 0 ? 1 : j + 1; }
        return num(v, 0);
    }
    function audBack(cv, raw) {
        if (cv === 'cb') { return !!raw; }
        if (cv instanceof Array) { return cv[clampN(Math.round(raw) - 1, 0, cv.length - 1)]; }
        return Math.round(raw * 1000) / 1000;
    }
    function audWrite(L, def, vals, changed, ctx) {
        var fx = [], k, i;
        for (k = 0; k < def.fxs.length; k++) { fx.push(audFx(L, def, k)); }
        for (k = 0; k < def.fxs.length; k++) {
            var spec = def.fxs[k], e = fx[k];
            if (!e) { continue; }
            for (i = 0; !changed && spec.fixed && i < spec.fixed.length; i++) { audSetP(e, spec.fixed[i][0], spec.fixed[i][1]); }
            for (i = 0; spec.params && i < spec.params.length; i++) {
                var pr = spec.params[i];
                if (changed && typeof pr[2] !== 'function' && !changed.hasOwnProperty(pr[0])) { continue; }
                audSetP(e, pr[1], audConv(pr[2], vals[pr[0]], vals));
            }
        }
        // the settings line rides on the header's first parameter (an expression that keeps the value)
        var P1 = null;
        try { P1 = fx[0] ? fx[0].property(1) : null; } catch (e1) { P1 = null; }
        if (P1) { setExpr(P1, sfpLine(vals) + 'value;'); }
        if (def.wire) { def.wire(L, fx, vals, ctx); }
        return fx;
    }
    function audRead(L, def) {
        var vals = audDefaults(def), e0 = audFx(L, def, 0), k, i, t = 0;
        try { t = L.containingComp.time; } catch (e1) { t = 0; }
        var s = null;
        try { s = e0 ? sfpOf(e0.property(1)) : null; } catch (e2) { s = null; }
        if (s) { for (k in s) { if (s.hasOwnProperty(k)) { vals[k] = s[k]; } } }
        for (k = 0; k < def.fxs.length; k++) {
            var spec = def.fxs[k], e = audFx(L, def, k);
            if (!e) { continue; }
            for (i = 0; spec.params && i < spec.params.length; i++) {
                var pr = spec.params[i];
                if (typeof pr[2] === 'function') { continue; }
                var P = findParam(e, pr[1]);
                if (!P) { continue; }
                try { vals[pr[0]] = audBack(pr[2], P.valueAtTime(t, true)); } catch (e3) {}
            }
        }
        if (def.readFix) { def.readFix(L, vals); }
        return vals;
    }
    function audioTool(def) {
        def.audio = true;
        def.apply = function (ctx, p) {
            var Ls = audSel(ctx);
            if (!Ls.length) { return fail(this.needCode || 'needAudio'); }
            ampHold++;
            try {
                for (var i = 0; i < Ls.length; i++) {
                    var L = Ls[i], vals = audVals(this, audDefaults(this), p);
                    // check first, so a failed apply leaves the old rig alone
                    if (this.prep) { var er = this.prep(L, vals, ctx); if (er) { return er; } }
                    this.remove(L, ctx);
                    for (var k = 0; k < this.fxs.length; k++) {
                        if (!addFxAny(L, this.fxs[k].mns, audFxName(this, k))) { this.remove(L, ctx); return fail('fxMissing'); }
                    }
                    audWrite(L, this, vals, null, ctx);
                }
            } finally { ampHold--; }
            selectOnly(ctx.comp, Ls);
            return ok(Ls.length);
        };
        def.update = function (L, q, ctx) {
            var vals = audVals(this, audRead(L, this), q), any = false, k;
            for (k in q) { if (q.hasOwnProperty(k) && k !== 'enabled') { any = true; } }
            if (any) {
                if (this.prep) { this.prep(L, vals, ctx); }
                audWrite(L, this, vals, q, ctx);
            }
            if (q.hasOwnProperty('enabled')) {
                for (k = 0; k < this.fxs.length; k++) {
                    var e = audFx(L, this, k);
                    if (e) { try { e.enabled = q.enabled !== false; } catch (e1) {} }
                }
            }
        };
        def.read = function (L, vals) {
            var r = audRead(L, this), h = audFx(L, this, 0);
            for (var k in r) { if (r.hasOwnProperty(k)) { vals[k] = r[k]; } }
            try { vals.enabled = h ? !!h.enabled : true; } catch (e) {}
        };
        def.remove = function (L, ctx) {
            var info = this.before ? this.before(L) : null;
            removeControls(L, this);
            if (this.cleanup) { this.cleanup(L, info, ctx); }
        };
        T(def);
    }

    // parameters of the effects the rigs use (display name first, then the likely match name)
    var A_RV = 'ADBE Aud Reverb', A_DL = 'ADBE Aud Delay', A_HL = 'ADBE Aud HiLo', A_BT = 'ADBE Aud BT', A_FL = 'ADBE Aud Flange';
    var A_MD = 'ADBE Aud Modulator', A_SM = 'ADBE Aud Stereo Mixer', A_TN = 'ADBE Aud Tone', A_AS = 'ADBE AudSpect', A_AW = 'ADBE AudWave';
    var RV_P = { time: ['Reverb Time (milliseconds)', A_RV + '-0001'], diff: ['Diffusion', A_RV + '-0002'], decay: ['Decay', A_RV + '-0003'],
        bright: ['Brightness', A_RV + '-0004'], dry: ['Dry Out', A_RV + '-0005'], wet: ['Wet Out', A_RV + '-0006'] };
    var HL_P = { type: ['Filter Options', A_HL + '-0001'], cut: ['Cutoff Frequency', A_HL + '-0002'], dry: ['Dry Out', A_HL + '-0003'], wet: ['Wet Out', A_HL + '-0004'] };
    var BT_P = { bass: ['Bass', A_BT + '-0001'], treble: ['Treble', A_BT + '-0002'] };
    var SM_P = { ll: ['Left Level', A_SM + '-0001'], rl: ['Right Level', A_SM + '-0002'], lp: ['Left Pan', A_SM + '-0003'], rp: ['Right Pan', A_SM + '-0004'] };
    var MIXER = [A_SM, 'Stereo Mixer'];
    // note lengths against one beat, for tempo-synced echoes and wobbles
    var NOTE_LEN = { q: 1, e: 0.5, ed: 0.75, s: 0.25, t: 1 / 3, h: 2, w: 4 };
    var NOTE_DD = dd('1/4|1/8|Dotted 1/8|1/16|Triplet|1/2|1 Bar', 'q|e|ed|s|t|h|w');
    function beatMs(v) { return 60000 / Math.max(1, num(v.bpm, 120)) * (NOTE_LEN[v.note] || 1); }
    function wetDry(on) { return [['*', HL_P.dry, function (v) { return on(v) ? 0 : 100; }], ['*', HL_P.wet, function (v) { return on(v) ? 100 : 0; }]]; }

    // ---------------- Reverb ----------------
    audioTool({
        id: 'audioReverb', title: 'Reverb', prefix: 'Reverb - ',
        controls: [
            ['time', 'sl', 'Reverb Time', rg(20, 5000, 'ms', 10), 900],
            ['diffusion', 'sl', 'Diffusion', rg(0, 100, '%', 1), 70],
            ['decay', 'sl', 'Decay', rg(0, 100, '%', 1), 40],
            ['brightness', 'sl', 'Brightness', rg(0, 100, '%', 1), 30],
            ['dry', 'sl', 'Dry Out', rg(0, 100, '%', 1), 85],
            ['wet', 'sl', 'Wet Out', rg(0, 100, '%', 1), 25]
        ],
        fxs: [{ key: 'Reverb', mns: [A_RV, 'Reverb'], params: [['time', RV_P.time], ['diffusion', RV_P.diff], ['decay', RV_P.decay],
            ['brightness', RV_P.bright], ['dry', RV_P.dry], ['wet', RV_P.wet]] }]
    });

    // ---------------- Echo: Delay, in milliseconds or locked to a tempo ----------------
    var DL_TIME = ['Delay Time (milliseconds)', A_DL + '-0001'];
    audioTool({
        id: 'audioEcho', title: 'Echo', prefix: 'Echo - ',
        controls: [
            ['sync', 'dd', 'Timing', dd('Milliseconds|Tempo', 'ms|bpm'), 'ms'],
            ['time', 'sl', 'Delay Time', rg(1, 3000, 'ms', 1), 320],
            ['bpm', 'sl', 'Tempo', rg(40, 240, 'BPM', 1), 120],
            ['note', 'dd', 'Note', NOTE_DD, 'e'],
            ['amount', 'sl', 'Echo Level', rg(0, 100, '%', 1), 50],
            ['feedback', 'sl', 'Feedback', rg(0, 100, '%', 1), 35],
            ['dry', 'sl', 'Dry Out', rg(0, 100, '%', 1), 90],
            ['wet', 'sl', 'Wet Out', rg(0, 100, '%', 1), 45]
        ],
        fxs: [{ key: 'Delay', mns: [A_DL, 'Delay'], params: [
            ['*', DL_TIME, function (v) { return Math.round(clampN(v.sync === 'bpm' ? beatMs(v) : num(v.time, 320), 1, 10000) * 100) / 100; }],
            ['amount', ['Delay Amount', A_DL + '-0002']], ['feedback', ['Feedback', A_DL + '-0003']],
            ['dry', ['Dry Out', A_DL + '-0004']], ['wet', ['Wet Out', A_DL + '-0005']]] }],
        // a delay time typed in After Effects shows in the panel
        readFix: function (L, v) {
            if (v.sync === 'bpm') { return; }
            var e = audFx(L, this, 0), P = e ? findParam(e, DL_TIME) : null;
            if (P) { try { v.time = Math.round(P.valueAtTime(L.containingComp.time, true)); } catch (er) {} }
        }
    });

    // ---------------- Radio Voice: a band-limited voice (phone, radio, walkie-talkie, megaphone) ----------------
    function hiloMix(v) { return clampN(num(v.mix, 100), 0, 100); }
    var HILO_MIX = [['*', HL_P.dry, function (v) { return 100 - hiloMix(v); }], ['*', HL_P.wet, hiloMix]];
    audioTool({
        id: 'audioRadio', title: 'Radio Voice', prefix: 'Radio - ',
        controls: [
            ['low', 'sl', 'Low Cut', rg(20, 2000, 'Hz', 10), 450],
            ['high', 'sl', 'High Cut', rg(500, 12000, 'Hz', 50), 3400],
            ['body', 'sl', 'Body', rg(-100, 100, '', 1), -20],
            ['bite', 'sl', 'Bite', rg(-100, 100, '', 1), 25],
            ['mix', 'sl', 'Mix', rg(0, 100, '%', 1), 100]
        ],
        fxs: [
            { key: 'Highpass', mns: [A_HL, 'High-Low Pass'], fixed: [[HL_P.type, 1]], params: [['low', HL_P.cut]].concat(HILO_MIX) },
            { key: 'Lowpass', mns: [A_HL, 'High-Low Pass'], fixed: [[HL_P.type, 2]], params: [['high', HL_P.cut]].concat(HILO_MIX) },
            { key: 'Tone', mns: [A_BT, 'Bass & Treble'], params: [['body', BT_P.bass], ['bite', BT_P.treble]] }
        ]
    });

    // ---------------- Muffle: underwater / next room / behind a wall, held or opening up ----------------
    var MUFFLE = {
        id: 'audioMuffle', title: 'Muffle', prefix: 'Muffle - ',
        controls: [
            ['cutoff', 'sl', 'Cutoff', rg(60, 8000, 'Hz', 10), 500],
            ['bass', 'sl', 'Bass', rg(-100, 100, '', 1), 20],
            ['room', 'sl', 'Room', rg(0, 100, '%', 1), 15],
            ['move', 'dd', 'Change', dd('Hold|Open Up|Close Down', 'hold|open|close'), 'hold'],
            ['moveTime', 'sl', 'Change Time', rg(0.1, 10, 's', 0.05), 1.5]
        ],
        fxs: [
            { key: 'Filter', mns: [A_HL, 'High-Low Pass'], fixed: [[HL_P.type, 2], [HL_P.dry, 0], [HL_P.wet, 100]], params: [['cutoff', HL_P.cut]] },
            { key: 'Body', mns: [A_BT, 'Bass & Treble'], params: [['bass', BT_P.bass]] },
            { key: 'Room', mns: [A_RV, 'Reverb'], fixed: [[RV_P.time, 450], [RV_P.diff, 85], [RV_P.decay, 55], [RV_P.bright, 5]],
                params: [['*', RV_P.dry, function (v) { return Math.round(100 - num(v.room, 0) * 0.3); }], ['*', RV_P.wet, function (v) { return Math.round(num(v.room, 0) * 0.7); }]] }
        ],
        // Open Up: muffled at the layer's start, clear after Change Time; Close Down: clear, then muffled into the end
        wire: function (L, fx, v) {
            var P = fx[0] ? findParam(fx[0], HL_P.cut) : null;
            if (!P) { return; }
            if (v.move !== 'open' && v.move !== 'close') { audNoExpr(P); return; }
            setExpr(P, sfpLine(v) + [
                'var sfU = sfP.move == "open" ? (time - inPoint) / sfP.moveTime : (outPoint - time) / sfP.moveTime;',
                'sfU = Math.min(Math.max(sfU, 0), 1); sfU = sfU * sfU * (3 - 2 * sfU);',
                'var sfF = Math.log(Math.max(value, 1));',
                'Math.exp(sfF + (Math.log(20000) - sfF) * sfU);'].join('\n'));
        }
    };
    audioTool(MUFFLE);

    // ---------------- EQ: bass, treble, rumble and hiss filters ----------------
    audioTool({
        id: 'audioEQ', title: 'EQ', prefix: 'EQ - ',
        controls: [
            ['bass', 'sl', 'Bass', rg(-100, 100, '', 1), 0],
            ['treble', 'sl', 'Treble', rg(-100, 100, '', 1), 0],
            ['rumble', 'cb', 'Cut Rumble', null, true],
            ['rumbleHz', 'sl', 'Rumble Below', rg(20, 400, 'Hz', 1), 80],
            ['hiss', 'cb', 'Soften Highs', null, false],
            ['hissHz', 'sl', 'Highs Above', rg(2000, 20000, 'Hz', 100), 12000]
        ],
        fxs: [
            { key: 'Tone', mns: [A_BT, 'Bass & Treble'], params: [['bass', BT_P.bass], ['treble', BT_P.treble]] },
            { key: 'Rumble', mns: [A_HL, 'High-Low Pass'], fixed: [[HL_P.type, 1]], params: [['rumbleHz', HL_P.cut]].concat(wetDry(function (v) { return !!v.rumble; })) },
            { key: 'Hiss', mns: [A_HL, 'High-Low Pass'], fixed: [[HL_P.type, 2]], params: [['hissHz', HL_P.cut]].concat(wetDry(function (v) { return !!v.hiss; })) }
        ]
    });

    // ---------------- Reverse ----------------
    audioTool({
        id: 'audioReverse', title: 'Reverse Audio', prefix: 'Reverse - ',
        controls: [['swap', 'cb', 'Swap Channels', null, false]],
        fxs: [{ key: 'Backwards', mns: ['ADBE Aud Reverse', 'Backwards'], params: [['swap', ['Swap Channels', 'ADBE Aud Reverse-0001'], 'cb']] }]
    });

    // ---------------- Chorus & Flanger ----------------
    audioTool({
        id: 'audioChorus', title: 'Chorus & Flanger', prefix: 'Chorus - ',
        controls: [
            ['sep', 'sl', 'Voice Separation', rg(0.1, 60, 'ms', 0.1), 18],
            ['voices', 'sl', 'Voices', rg(1, 8, '', 1), 3],
            ['rate', 'sl', 'Modulation Rate', rg(0, 10, 'Hz', 0.05), 0.8],
            ['depth', 'sl', 'Modulation Depth', rg(0, 100, '%', 1), 45],
            ['phase', 'sl', 'Voice Phase Change', rg(0, 100, '%', 1), 30],
            ['invert', 'cb', 'Invert Phase', null, false],
            ['stereo', 'cb', 'Stereo Voices', null, true],
            ['dry', 'sl', 'Dry Out', rg(0, 100, '%', 1), 70],
            ['wet', 'sl', 'Wet Out', rg(0, 100, '%', 1), 50]
        ],
        fxs: [{ key: 'Flange', mns: [A_FL, 'Flange & Chorus'], params: [['sep', ['Voice Separation Time (ms)', A_FL + '-0001']], ['voices', ['Voices', A_FL + '-0002']],
            ['rate', ['Modulation Rate', A_FL + '-0003']], ['depth', ['Modulation Depth', A_FL + '-0004']], ['phase', ['Voice Phase Change', A_FL + '-0005']],
            ['invert', ['Invert Phase', A_FL + '-0006'], 'cb'], ['stereo', ['Stereo Voices', A_FL + '-0007'], 'cb'],
            ['dry', ['Dry Out', A_FL + '-0008']], ['wet', ['Wet Out', A_FL + '-0009']]] }]
    });

    // ---------------- Tremolo & Vibrato: Modulator, in hertz or locked to a tempo ----------------
    var MD_RATE = ['Modulation Rate', A_MD + '-0002'];
    audioTool({
        id: 'audioTremolo', title: 'Tremolo', prefix: 'Tremolo - ',
        controls: [
            ['shape', 'dd', 'Wave', dd('Sine|Triangle', 'sine|tri'), 'sine'],
            ['sync', 'dd', 'Timing', dd('Hertz|Tempo', 'hz|bpm'), 'hz'],
            ['rate', 'sl', 'Rate', rg(0.1, 30, 'Hz', 0.1), 6],
            ['bpm', 'sl', 'Tempo', rg(40, 240, 'BPM', 1), 120],
            ['note', 'dd', 'Note', NOTE_DD, 's'],
            ['amp', 'sl', 'Volume Wobble', rg(0, 100, '%', 1), 70],
            ['pitch', 'sl', 'Pitch Wobble', rg(0, 100, '%', 1), 0]
        ],
        fxs: [{ key: 'Modulator', mns: [A_MD, 'Modulator'], params: [['shape', ['Modulation Type', A_MD + '-0001'], ['sine', 'tri']],
            ['*', MD_RATE, function (v) { return Math.round((v.sync === 'bpm' ? 1000 / beatMs(v) : num(v.rate, 6)) * 1000) / 1000; }],
            ['pitch', ['Modulation Depth', A_MD + '-0003']], ['amp', ['Amplitude Modulation', A_MD + '-0004']]] }],
        readFix: function (L, v) {
            if (v.sync === 'bpm') { return; }
            var e = audFx(L, this, 0), P = e ? findParam(e, MD_RATE) : null;
            if (P) { try { v.rate = Math.round(P.valueAtTime(L.containingComp.time, true) * 100) / 100; } catch (er) {} }
        }
    });

    // ---------------- Audio Fade: fade in / out on the layer's own ends (a Stereo Mixer, so Audio Levels stay yours) ----------------
    var X_FADE = [
        'function sfC(u, k) {',
        '  u = u < 0 ? 0 : (u > 1 ? 1 : u);',
        '  if (k == "linear") { return u; }',
        '  if (k == "slow") { return u * u; }',
        '  if (k == "fast") { return 1 - (1 - u) * (1 - u); }',
        '  if (k == "s") { return u * u * (3 - 2 * u); }',
        '  return Math.sin(u * Math.PI / 2);',
        '}'].join('\n');
    var FADE = {
        id: 'audioFade', title: 'Audio Fade', prefix: 'Fade - ',
        controls: [
            ['fin', 'sl', 'Fade In', rg(0, 20, 's', 0.05), 0.5],
            ['fout', 'sl', 'Fade Out', rg(0, 20, 's', 0.05), 1],
            ['curve', 'dd', 'Curve', dd('Equal Power|Linear|Slow Start|Fast Start|S-Curve', 'power|linear|slow|fast|s'), 'power'],
            ['depth', 'sl', 'Depth', rg(0, 100, '%', 1), 100]
        ],
        fxs: [{ key: 'Mixer', mns: MIXER }],
        wire: function (L, fx, v) {
            var code = sfpLine(v) + X_FADE + '\n' + [
                'var sfG = 1;',
                'if (sfP.fin > 0) { sfG = sfG * sfC((time - inPoint) / sfP.fin, sfP.curve); }',
                'if (sfP.fout > 0) { sfG = sfG * sfC((outPoint - time) / sfP.fout, sfP.curve); }',
                'value * (1 - sfP.depth / 100 * (1 - sfG));'].join('\n');
            wire(fx[0], [[SM_P.ll, code], [SM_P.rl, code]]);
        }
    };
    audioTool(FADE);

    // ---------------- Crossfade: overlapping sounds hand over smoothly (Audio Fade on each side) ----------------
    function fadeSide(L, q) {
        if (hasHeader(L, FADE)) { FADE.update(L, q, null); return; }
        var v = audDefaults(FADE), k;
        v.fin = 0; v.fout = 0;
        for (k in q) { if (q.hasOwnProperty(k)) { v[k] = q[k]; } }
        FADE.apply({ comp: L.containingComp, sel: [L] }, v);
    }
    T({
        id: 'audioCrossfade', title: 'Crossfade', prefix: 'Crossfade - ', action: true,
        controls: [
            ['mode', 'dd', 'Overlap', dd('Use the Overlap|Make an Overlap', 'use|make'), 'use'],
            ['length', 'sl', 'Length', rg(0.1, 10, 's', 0.05), 1],
            ['curve', 'dd', 'Curve', dd('Equal Power|Linear|S-Curve', 'power|linear|s'), 'power']
        ],
        apply: function (ctx, p) {
            var Ls = audSel(ctx), i, n = 0, c = ctx.comp;
            if (Ls.length < 2) { return fail('needTwoAudio'); }
            Ls.sort(function (a, b) { return a.inPoint - b.inPoint; });
            var len = Math.max(c.frameDuration, num(p.length, 1)), curve = p.curve || 'power';
            if (p.mode === 'make') {
                // each sound starts Length before the one before it ends
                for (i = 1; i < Ls.length; i++) {
                    var d = (Ls[i - 1].outPoint - len) - Ls[i].inPoint;
                    if (Math.abs(d) > 1e-6) { try { Ls[i].startTime = Ls[i].startTime + d; } catch (e0) {} }
                }
            }
            for (i = 1; i < Ls.length; i++) {
                var A = Ls[i - 1], B = Ls[i], ov = Math.min(A.outPoint, B.outPoint) - B.inPoint;
                if (ov < c.frameDuration * 0.5) { continue; }
                ov = Math.round(ov * 1000) / 1000;
                fadeSide(A, { fout: ov, curve: curve });
                fadeSide(B, { fin: ov, curve: curve });
                n++;
            }
            selectOnly(c, Ls);
            if (!n) { return fail('noOverlap'); }
            return ok(n, { msgKey: 'audio.crossfaded' });
        }
    });

    // ---------------- Audio Pan: fixed, auto-pan, sweep, or following a layer across the screen ----------------
    audioTool({
        id: 'audioPan', title: 'Audio Pan', prefix: 'Pan - ',
        controls: [
            ['mode', 'dd', 'Pan', dd('Fixed|Auto Pan|Sweep|Follow a Layer', 'fixed|auto|sweep|follow'), 'fixed'],
            ['pan', 'sl', 'Position', rg(-100, 100, '', 1), 0],
            ['to', 'sl', 'Sweep To', rg(-100, 100, '', 1), 100],
            ['rate', 'sl', 'Rate', rg(0.05, 10, 'Hz', 0.05), 0.5],
            ['depth', 'sl', 'Depth', rg(0, 100, '%', 1), 80],
            ['width', 'sl', 'Stereo Width', rg(0, 100, '%', 1), 100],
            ['follow', 'ly', 'Follow', { pick: true }, 0]
        ],
        fxs: [{ key: 'Mixer', mns: MIXER }],
        // the followed layer goes in by name (an audio layer can't hold a layer control)
        prep: function (L, v) {
            var c = L.containingComp, i = Math.round(num(v.follow, 0));
            v.followName = (i >= 1 && i <= c.numLayers && i !== L.index) ? c.layer(i).name : '';
        },
        readFix: function (L, v) {
            var F = null;
            try { F = v.followName ? L.containingComp.layer(v.followName) : null; } catch (e) { F = null; }
            v.follow = F ? F.index : 0;
        },
        wire: function (L, fx, v) {
            var pre = sfpLine(v) + [
                'var sfV = sfP.pan, sfU = 0;',
                'if (sfP.mode == "auto") { sfV = sfP.pan + Math.sin((time - inPoint) * sfP.rate * Math.PI * 2) * sfP.depth; }',
                'else if (sfP.mode == "sweep") { sfU = Math.min(Math.max((time - inPoint) / Math.max(outPoint - inPoint, thisComp.frameDuration), 0), 1); sfV = sfP.pan + (sfP.to - sfP.pan) * sfU * sfU * (3 - 2 * sfU); }',
                'else if (sfP.mode == "follow" && sfP.followName != "") {',
                '  try { var sfF = thisComp.layer(sfP.followName); sfV = (sfF.toComp(sfF.transform.anchorPoint)[0] / thisComp.width * 2 - 1) * sfP.depth; } catch (sfE) {}',
                '}',
                'sfV = Math.min(Math.max(sfV, -100), 100);'].join('\n');
            wire(fx[0], [[SM_P.lp, pre + '\nMath.min(Math.max(sfV - sfP.width, -100), 100);'],
                [SM_P.rp, pre + '\nMath.min(Math.max(sfV + sfP.width, -100), 100);']]);
        }
    });

    // ---------------- Audio Speed: faster / slower, or stretched to fit a length (time stretch) ----------------
    T({
        id: 'audioSpeed', title: 'Audio Speed', action: true,
        controls: [
            ['mode', 'dd', 'Set', dd('Speed|Length', 'speed|length'), 'speed'],
            ['speed', 'sl', 'Speed', rg(10, 400, '%', 1), 150],
            ['length', 'sl', 'Length', rg(0.05, 60, 's', 0.05), 1]
        ],
        apply: function (ctx, p) {
            var Ls = audSel(ctx), n = 0;
            if (!Ls.length) { return fail('needAudio'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i], s0 = 100, inP = L.inPoint, dur = L.outPoint - L.inPoint, ns;
                try { s0 = L.stretch; } catch (e0) { s0 = 100; }
                if (p.mode === 'length') { ns = s0 * Math.max(ctx.comp.frameDuration, num(p.length, 1)) / Math.max(dur, 1e-3); }
                else { ns = (s0 < 0 ? -1 : 1) * 10000 / clampN(num(p.speed, 100), 1, 10000); }
                ns = Math.round(clampN(ns, -9900, 9900) * 1000) / 1000;
                if (Math.abs(ns) < 1) { ns = ns < 0 ? -1 : 1; }
                try {
                    L.stretch = ns;
                    // the sound still starts where it started
                    if (Math.abs(L.inPoint - inP) > 1e-6) { L.startTime = L.startTime + (inP - L.inPoint); }
                    n++;
                } catch (e1) {}
            }
            return ok(n, { msgKey: 'audio.speed' });
        }
    });

    // ---------------- sound files: import once, keep them in one project folder, place them in the comp ----------------
    function sndBin() {
        var P = app.project, i, it;
        try {
            for (i = 1; i <= P.numItems; i++) { it = P.item(i); if (it instanceof FolderItem && it.name === SND_BIN) { return it; } }
        } catch (e0) {}
        try { return P.items.addFolder(SND_BIN); } catch (e1) { return null; }
    }
    function sndSame(a, b) { return String(a).replace(/\\/g, '/').toLowerCase() === String(b).replace(/\\/g, '/').toLowerCase(); }
    function sndItem(f) {
        var P = app.project, i, it;
        try {
            for (i = 1; i <= P.numItems; i++) {
                it = P.item(i);
                try { if (it.file && sndSame(it.file.fsName, f.fsName)) { return it; } } catch (e0) {}
            }
        } catch (e1) {}
        var item = null;
        try { item = P.importFile(new ImportOptions(f)); } catch (e2) { return null; }
        var B = sndBin();
        if (B && item) { try { item.parentFolder = B; } catch (e3) {} }
        return item;
    }
    function sndFile(p) {
        var f = null;
        if (p.file) { f = new File(p.file); if (f.exists) { return f; } }
        if (p.rel && EXT_ROOT) { f = new File(EXT_ROOT + '/' + p.rel); }
        return f;
    }
    // one sound layer at the playhead, at the start of each selected layer, or at each of their markers
    function sndPlace(ctx, item, p) {
        var c = ctx.comp, out = [], times = [], at = p.at || 'playhead', i, k;
        if (at === 'layers' || at === 'markers') {
            for (i = 0; i < ctx.sel.length; i++) {
                var S = ctx.sel[i];
                if (at === 'layers') { times.push(S.inPoint); continue; }
                try { var M = S.property('ADBE Marker'); for (k = 1; k <= M.numKeys; k++) { times.push(M.keyTime(k)); } } catch (e0) {}
            }
        }
        if (!times.length) { times.push(c.time); }
        if (times.length > 200) { times.length = 200; }
        var db = num(p.level, 0), off = num(p.offset, 0);
        for (i = 0; i < times.length; i++) {
            var L = c.layers.add(item);
            try { L.startTime = times[i] + off; } catch (e1) {}
            if (db !== 0) { try { L.property('ADBE Audio Group').property('ADBE Audio Levels').setValue([db, db]); } catch (e2) {} }
            out.push(L);
        }
        selectOnly(c, out);
        return out;
    }
    function sndSaveDir() {
        var base = null;
        try { if (app.project.file) { base = app.project.file.parent; } } catch (e0) { base = null; }
        if (!base) { base = Folder.myDocuments; }
        var D = new Folder(base.fsName + '/SaaSFlow Sounds');
        if (!D.exists) { try { D.create(); } catch (e1) {} }
        return D.exists ? D : null;
    }
    // base64 -> a binary string for File.write (encoding BINARY): the fallback when the panel can't write files itself
    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function b64bin(s) {
        var map = {}, i, out = [], buf = 0, bits = 0, chunk = [];
        for (i = 0; i < 64; i++) { map[B64.charAt(i)] = i; }
        for (i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (!map.hasOwnProperty(ch)) { continue; }
            buf = ((buf << 6) | map[ch]) & 0xFFFFFF; bits += 6;
            if (bits >= 8) {
                bits -= 8;
                chunk.push(String.fromCharCode((buf >> bits) & 255));
                if (chunk.length >= 4096) { out.push(chunk.join('')); chunk = []; }
            }
        }
        out.push(chunk.join(''));
        return out.join('');
    }
    function sndClean(s) { return String(s || 'SaaSFlow Sound').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').substr(0, 80) || 'SaaSFlow Sound'; }
    function sndWrite(p) {
        var D = sndSaveDir();
        if (!D) { return fail('folderMissing'); }
        var nm = sndClean(p.name), f = new File(D.fsName + '/' + nm + '.wav'), k = 2;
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
        var list = [];
        try { list = F.getFiles() || []; } catch (e) { list = []; }
        var files = [], dirs = [], i;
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
        if (p.op === 'pick') {
            var d = null;
            try { d = Folder.selectDialog('SaaSFlow: choose your sound effects folder'); } catch (e) { d = null; }
            return d ? { ok: true, dir: d.fsName } : { ok: true, cancel: true };
        }
        if (p.op === 'list') {
            var root = new Folder(String(p.dir || ''));
            if (!p.dir || !root.exists) { return fail('folderMissing'); }
            var out = [];
            sndScan(root, '', out, 0);
            return { ok: true, dir: root.fsName, files: out, more: out.length >= 3000 };
        }
        if (p.op === 'saveDir') { var D = sndSaveDir(); return D ? { ok: true, dir: D.fsName } : fail('folderMissing'); }
        if (p.op === 'write') { return sndWrite(p); }
        return { ok: true, ext: EXT_ROOT };
    }
    var SND_PLACE = [
        ['at', 'dd', 'Place At', dd('Playhead|Start of Selected Layers|Each Marker', 'playhead|layers|markers'), 'playhead'],
        ['level', 'sl', 'Volume', rg(-40, 12, 'dB', 0.5), 0],
        ['offset', 'sl', 'Nudge', rg(-2, 2, 's', 0.01), 0]
    ];
    function sndApply(ctx, p) {
        var f = sndFile(p);
        if (!f) { return fail('noSound'); }
        if (!f.exists) { return fail('fileMissing'); }
        var item = sndItem(f);
        if (!item) { return fail('importFailed'); }
        var Ls = sndPlace(ctx, item, p);
        return ok(Ls.length, { msgKey: 'audio.added', name: item.name });
    }
    T({ id: 'soundLibrary', title: 'Sound Library', action: true, controls: SND_PLACE, apply: sndApply, query: function (ctx, p) { return sndQuery(p); } });
    T({ id: 'soundDesigner', title: 'Sound Designer', action: true, controls: SND_PLACE, apply: sndApply, query: function (ctx, p) { return sndQuery(p); } });

    // ---------------- Tone: a beep generator on a tiny invisible solid (censor bleeps, alarms, test tones) ----------------
    var CHORD_SET = [[1, 1, 1, 1, 1], [1, 1.4983, 1, 1.4983, 2], [1, 1.2599, 1.4983, 2, 1], [1, 1.1892, 1.4983, 2, 1], [0.5, 1, 2, 1, 0.5]];
    var TONE = {
        id: 'toneGen', title: 'Tone', prefix: 'Tone - ',
        len: function (p) { return num(p.length, 1); },
        controls: [
            ['wave', 'dd', 'Wave', dd('Sine|Triangle|Saw|Square', 'sine|tri|saw|square'), 'sine'],
            ['freq', 'sl', 'Frequency', rg(20, 8000, 'Hz', 1), 1000],
            ['chord', 'dd', 'Notes', dd('Single|Fifth|Major|Minor|Octaves', 'one|fifth|major|minor|oct'), 'one'],
            ['level', 'sl', 'Level', rg(0, 100, '%', 1), 30],
            ['pattern', 'dd', 'Pattern', dd('Continuous|Beeps', 'hold|beep'), 'hold'],
            ['rate', 'sl', 'Beeps per Second', rg(0.5, 16, '', 0.5), 4],
            ['edge', 'sl', 'Soft Edges', rg(0, 200, 'ms', 1), 8]
        ]
    };
    creatorTool(TONE, function (c) {
        var S = c.layers.addSolid([0.07, 0.06, 0.1], 'SaaSFlow Tone', 16, 16, 1, c.duration);
        try { S.label = 10; } catch (e0) {}
        try { tr(S).property('ADBE Opacity').setValue(0); } catch (e1) {}
        return S;
    }, function (D) {
        var K = kx(TONE), e = addFxAny(D, [A_TN, 'Tone'], TONE.prefix + 'Generator');
        if (!e) { lastWarn.push('fxMissing'); return; }
        wire(e, [[['Waveform options', 'Waveform Options', A_TN + '-0001'], 'Math.round(' + K('Wave') + ');']]);
        for (var i = 1; i <= 5; i++) {
            wire(e, [[['Frequency ' + i, A_TN + '-000' + (i + 1)],
                'var sfR = ' + js(CHORD_SET) + '[Math.min(Math.max(Math.round(' + K('Notes') + '), 1), 5) - 1];\nMath.min(20000, Math.max(1, ' + K('Frequency') + ' * sfR[' + (i - 1) + ']));']]);
        }
        wire(e, [[['Level', A_TN + '-0007'], [
            'var sfA = time - inPoint, sfB = outPoint - time, sfE = Math.max(' + K('Soft Edges') + ' / 1000, 0.0001);',
            'var sfG = Math.min(1, sfA / sfE, sfB / sfE);',
            'if (Math.round(' + K('Pattern') + ') == 2) {',
            '  var sfR = Math.max(' + K('Beeps per Second') + ', 0.01), sfOn = 0.5 / sfR, sfT = sfA - Math.floor(sfA * sfR) / sfR;',
            '  sfG = sfG * (sfT < sfOn ? Math.min(1, sfT / sfE, (sfOn - sfT) / sfE) : 0);',
            '}',
            onOr(TONE, '', K('Level') + ' * Math.max(0, Math.min(1, sfG))', '0')].join('\n')]]);
    });

    // ---------------- sound -> keyframes: After Effects' Convert Audio to Keyframes, on one sound ----------------
    function ampOf(c, A) { var hs = linkedHelpers(c, A, 'amp'); return hs.length ? hs[0] : null; }
    function ampSlider(N, ch) {
        var e = findFx(N, ch === 'left' ? 'Left Channel' : (ch === 'right' ? 'Right Channel' : 'Both Channels'));
        return e ? e.property(1) : null;
    }
    function ampPeak(N, ch) {
        var P = ampSlider(N, ch), m = 0;
        try { for (var k = 1; P && k <= P.numKeys; k++) { var v = P.keyValue(k); if (v > m) { m = v; } } } catch (e) {}
        return m > 0 ? Math.round(m * 1000) / 1000 : 1;
    }
    // runs the command with the sound soloed over its own span, then gives solos, the work area and the
    // sound's switch back; the keyframes land on a shy helper null linked to the sound
    function makeAmp(c, A) {
        var N = ampOf(c, A);
        if (N) { return N; }
        var before = [], solo = [], ids = {}, i, ws = c.workAreaStart, wd = c.workAreaDuration, aOn = true;
        for (i = 1; i <= c.numLayers; i++) {
            var Li = c.layer(i);
            before.push(Li);
            try { ids[Li.id] = true; } catch (e0) {}
            try { solo.push(!!Li.solo); if (Li.solo) { Li.solo = false; } } catch (e1) { solo.push(false); }
        }
        try { A.solo = true; } catch (e2) {}
        try { aOn = A.audioEnabled; if (!aOn) { A.audioEnabled = true; } } catch (e3) {}
        try {
            var a = Math.max(0, A.inPoint), b = Math.min(c.duration, A.outPoint);
            if (b - a >= c.frameDuration) { c.workAreaStart = a; c.workAreaDuration = b - a; }
        } catch (e4) {}
        var n0 = c.numLayers, ran = runCmdOn(c, [A], ['Convert Audio to Keyframes']);
        for (i = 0; i < before.length; i++) { try { if (!!before[i].solo !== solo[i]) { before[i].solo = solo[i]; } } catch (e5) {} }
        try { if (!aOn) { A.audioEnabled = false; } } catch (e6) {}
        try { c.workAreaStart = ws; c.workAreaDuration = wd; } catch (e7) {}
        if (!ran || c.numLayers <= n0) { return null; }
        N = null;
        for (i = 1; i <= c.numLayers && !N; i++) {
            var H = c.layer(i), isNew = false;
            try { isNew = !ids[H.id]; } catch (e8) { isNew = (i === 1); }
            if (isNew && findFx(H, 'Both Channels')) { N = H; }
        }
        if (!N) { return null; }
        try { N.name = 'SaaSFlow Amplitude - ' + A.name; } catch (e9) {}
        mark(N, 'amp');
        addLink(N, A);
        try { N.shy = true; } catch (e10) {}
        try { N.moveToEnd(); } catch (e11) {}
        return N;
    }
    // is an analysis still used (layer controls pointing at it, expressions naming it), apart from one rig?
    function ampUsed(c, N, L0, def) {
        var nm = N.name;
        for (var i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i), g = null;
            if (L.index === N.index) { continue; }
            try { g = fxGroup(L); } catch (e0) { g = null; }
            if (!g) { continue; }
            for (var k = 1; k <= g.numProperties; k++) {
                var e = g.property(k), en = e.name;
                if (L0 && L.index === L0.index && (en === HDR + def.title || startsWith(en, def.prefix))) { continue; }
                if (e.matchName === 'ADBE Layer Control' && en !== 'SaaSFlow Link') {
                    try { if (e.property(1).value === N.index) { return true; } } catch (e1) {}
                }
                try {
                    for (var j = 1; j <= e.numProperties; j++) {
                        var P = e.property(j), ex = '';
                        try { ex = P.expression; } catch (e2) { ex = ''; }
                        if (ex && ex.indexOf(nm) >= 0) { return true; }
                    }
                } catch (e3) {}
            }
        }
        return false;
    }
    var ampHold = 0; // while rigs are being rebuilt their analyses stay
    function ampRelease(c, N, L0, def) {
        if (ampHold) { return; }
        try { if (N && isMarked(N, 'amp') && !ampUsed(c, N, L0, def)) { N.remove(); } } catch (e) {}
    }
    // the sound a rig listens to: the picked layer, a selected sound, or the first sound in the comp
    function soundFor(ctx, pick) {
        var c = ctx.comp, i = Math.round(num(pick, 0));
        if (i >= 1 && i <= c.numLayers && hasAud(c.layer(i))) { return c.layer(i); }
        for (i = 0; i < ctx.sel.length; i++) { if (audioOnly(ctx.sel[i])) { return ctx.sel[i]; } }
        for (i = 1; i <= c.numLayers; i++) { if (audioOnly(c.layer(i))) { return c.layer(i); } }
        for (i = 1; i <= c.numLayers; i++) { if (hasAud(c.layer(i))) { return c.layer(i); } }
        return null;
    }

    // ---------------- drive blocks shared by Audio React and Beat Pulse ----------------
    // common defines sfA (0 .. Amount/100); Drive picks what moves: scale, opacity, bounce, rotation or shake
    function driveBlocks(L, def, common) {
        var K = kx(def), dv = 'Math.round(' + K('Drive') + ')', t = tr(L);
        setBlock(t.property('ADBE Scale'), def.id, 60, wrapFn(common, 'if (' + dv + ' != 1) { return v; }\nvar sfK = 1 + sfA;\nreturn v.length == 3 ? [v[0] * sfK, v[1] * sfK, v[2] * sfK] : [v[0] * sfK, v[1] * sfK];'));
        setBlock(t.property('ADBE Opacity'), def.id, 60, wrapFn(common, 'if (' + dv + ' != 2) { return v; }\nvar sfM = Math.min(' + K('Amount') + ' / 100, 1);\nreturn v * Math.min(1, Math.max(0, 1 - sfM + Math.min(sfA, sfM)));'));
        setBlock(t.property('ADBE Rotate Z'), def.id, 60, wrapFn(common, 'if (' + dv + ' != 4) { return v; }\nreturn v + sfA * 45;'));
        applyPosBlock(L, def.id, 60, [X_HASH, common,
            'function sfNz(x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return (sfHash(i) * (1 - f) + sfHash(i + 1) * f) * 2 - 1; }',
            'var sfDx = 0, sfDy = 0;',
            'if (' + dv + ' == 3) { sfDy = -sfA * 250; }',
            'if (' + dv + ' == 5) { sfDx = sfNz(time * 14) * sfA * 120; sfDy = sfNz(time * 14 + 71.3) * sfA * 120; }'].join('\n'), false);
    }
    var DRIVE_DD = dd('Scale|Opacity|Bounce|Rotation|Shake', 'scale|opacity|bounce|rotate|shake');
    function visualOnly(S) { return !audioOnly(S) && !isMarked(S, 'amp'); }

    // ---------------- Audio React: layers move with the loudness of a sound ----------------
    var REACT = {
        id: 'audioReact', title: 'Audio React', prefix: 'React - ', needCode: 'needVisual', motion: true,
        only: visualOnly,
        controls: [
            ['source', 'ly', 'Sound', { pick: true }, 0],
            ['drive', 'dd', 'Drive', DRIVE_DD, 'scale'],
            ['amount', 'sl', 'Amount', rg(0, 200, '%', 1), 40],
            ['threshold', 'sl', 'Threshold', rg(0, 95, '%', 1), 10],
            ['smooth', 'sl', 'Smoothing', rg(0, 15, 'f', 1), 2],
            ['channel', 'dd', 'Channel', dd('Both|Left|Right', 'both|left|right'), 'both'],
            ['peak', 'sl', 'Loudest', rg(0.01, 1000, '', 0.01), 1],
            ['amp', 'ly', 'Amplitude', null, 0]
        ],
        extra: function (L, p, ctx) {
            return { source: ctx.sfSound.index, amp: ctx.sfAmp.index, peak: ampPeak(ctx.sfAmp, p.channel) };
        },
        // a new sound or channel: analyse it and aim the rig at it
        update: function (L, q) {
            if (!q.hasOwnProperty('source') && !q.hasOwnProperty('channel')) { return; }
            var c = L.containingComp, R = readControls(L, REACT), A = soundFor({ comp: c, sel: [] }, R.source);
            if (!A) { lastWarn.push('needAudio'); return; }
            var N = makeAmp(c, A);
            if (!N) { lastWarn.push('ampFailed'); return; }
            var e = findFx(L, REACT.prefix + 'Amplitude');
            if (e) { try { e.property(1).setValue(N.index); } catch (e0) {} }
            setControls(L, REACT, { source: A.index, peak: ampPeak(N, R.channel) });
            selectOnly(c, [L]);
        },
        cleanup: function (L) {
            var c = L.containingComp, e = findFx(L, REACT.prefix + 'Amplitude'), N = null;
            try { var i = e ? e.property(1).value : 0; if (i > 0) { N = c.layer(i); } } catch (e0) { N = null; }
            if (N) { ampRelease(c, N, L, REACT); }
        }
    };
    function xReact(def) {
        var K = kx(def);
        return [
            'var sfA = 0;',
            'try {',
            '  var sfCh = ["Both Channels", "Left Channel", "Right Channel"][Math.min(Math.max(Math.round(' + K('Channel') + '), 1), 3) - 1];',
            '  var sfS = effect(' + q(def.prefix + 'Amplitude') + ')(1).effect(sfCh)("Slider"), sfN = Math.round(' + K('Smoothing') + '), sfFd = thisComp.frameDuration, sfSum = 0;',
            '  for (var sfI = 0; sfI <= sfN; sfI++) { sfSum += sfS.valueAtTime(time - sfI * sfFd); }',
            '  var sfTh = ' + K('Threshold') + ' / 100;',
            '  sfA = Math.min(1, sfSum / (sfN + 1) / Math.max(' + K('Loudest') + ', 0.001));',
            '  sfA = Math.max(0, (sfA - sfTh) / Math.max(1 - sfTh, 0.001));',
            '} catch (sfX) { sfA = 0; }',
            'sfA = ' + onX(def) + ' ? sfA * ' + K('Amount') + ' / 100 : 0;'].join('\n');
    }
    layerTool(REACT, function (L) { driveBlocks(L, REACT, xReact(REACT)); });
    var reactApply = REACT.apply;
    REACT.apply = function (ctx, p) {
        var A = soundFor(ctx, p.source);
        if (!A) { return fail('needAudio'); }
        var N = makeAmp(ctx.comp, A);
        if (!N) { selectOnly(ctx.comp, ctx.sel); return fail('ampFailed'); }
        ctx.sfSound = A; ctx.sfAmp = N;
        var r;
        ampHold++;
        try { r = reactApply.call(this, ctx, p); } finally { ampHold--; }
        selectOnly(ctx.comp, ctx.sel);
        return r;
    };

    // ---------------- Beat Pulse: a hit on every marker (from Beat Markers, or your own) ----------------
    var PULSE = {
        id: 'beatPulse', title: 'Beat Pulse', prefix: 'Pulse - ', needCode: 'needVisual', motion: true,
        only: visualOnly,
        controls: [
            ['from', 'dd', 'Beats From', dd('Layer Markers|Comp Markers', 'layer|comp'), 'layer'],
            ['source', 'ly', 'Marker Layer', { pick: true }, 0],
            ['drive', 'dd', 'Drive', DRIVE_DD, 'scale'],
            ['amount', 'sl', 'Amount', rg(0, 200, '%', 1), 25],
            ['decay', 'sl', 'Decay', rg(0.05, 2, 's', 0.01), 0.35],
            ['shape', 'dd', 'Shape', dd('Punch|Bounce|Elastic|Swell', 'punch|bounce|elastic|swell'), 'punch'],
            ['every', 'sl', 'Every', rg(1, 8, '', 1), 1],
            ['offset', 'sl', 'Offset', rg(-0.5, 0.5, 's', 0.01), 0]
        ],
        extra: function (L, p, ctx) { return ctx.sfMarks ? { source: ctx.sfMarks.index } : { source: L.index }; }
    };
    function markCount(L) { try { return L.property('ADBE Marker').numKeys; } catch (e) { return 0; } }
    function xPulse(def) {
        var K = kx(def);
        return [
            'var sfA = 0;',
            'try {',
            '  var sfMk = Math.round(' + K('Beats From') + ') == 2 ? thisComp.marker : effect(' + q(def.prefix + 'Marker Layer') + ')(1).marker;',
            '  if (sfMk.numKeys > 0) {',
            '    var sfT = time - ' + K('Offset') + ', sfN = sfMk.nearestKey(sfT).index, sfEv = Math.max(1, Math.round(' + K('Every') + '));',
            '    if (sfMk.key(sfN).time > sfT) { sfN--; }',
            '    while (sfN > 0 && (sfN - 1) % sfEv != 0) { sfN--; }',
            '    if (sfN > 0) {',
            '      var sfU = (sfT - sfMk.key(sfN).time) / Math.max(' + K('Decay') + ', 0.001), sfSh = Math.round(' + K('Shape') + ');',
            '      if (sfSh == 2) { sfA = Math.exp(-sfU * 3) * Math.abs(Math.cos(sfU * Math.PI * 2.5)); }',
            '      else if (sfSh == 3) { sfA = Math.exp(-sfU * 3) * Math.cos(sfU * Math.PI * 4); }',
            '      else if (sfSh == 4) { sfA = sfU < 0.3 ? Math.sin(sfU / 0.3 * Math.PI / 2) : Math.max(0, Math.cos(Math.min((sfU - 0.3) / 0.7, 1) * Math.PI / 2)); }',
            '      else { sfA = Math.exp(-sfU * 5); }',
            '    }',
            '  }',
            '} catch (sfX) { sfA = 0; }',
            'sfA = ' + onX(def) + ' ? sfA * ' + K('Amount') + ' / 100 : 0;'].join('\n');
    }
    layerTool(PULSE, function (L) { driveBlocks(L, PULSE, xPulse(PULSE)); });
    var pulseApply = PULSE.apply;
    PULSE.apply = function (ctx, p) {
        var c = ctx.comp, M = null, i = Math.round(num(p.source, 0));
        if (p.from !== 'comp') {
            if (i >= 1 && i <= c.numLayers) { M = c.layer(i); }
            for (i = 0; !M && i < ctx.sel.length; i++) { if (hasAud(ctx.sel[i]) && markCount(ctx.sel[i])) { M = ctx.sel[i]; } }
            for (i = 1; !M && i <= c.numLayers; i++) { if (hasAud(c.layer(i)) && markCount(c.layer(i))) { M = c.layer(i); } }
            for (i = 0; !M && i < ctx.sel.length; i++) { if (markCount(ctx.sel[i])) { M = ctx.sel[i]; } }
            if (!M) { return fail('noBeats'); }
        }
        ctx.sfMarks = M;
        return pulseApply.call(this, ctx, p);
    };

    // ---------------- Beat Markers: markers on the beats (heard in the sound, or on a tempo grid) ----------------
    function beatTimes(P, p) {
        var n = 0, t = [], v = [], i, k, mx = 0;
        try { n = P.numKeys; } catch (e) { n = 0; }
        for (i = 1; i <= n; i++) { t.push(P.keyTime(i)); v.push(P.keyValue(i)); if (v[i - 1] > mx) { mx = v[i - 1]; } }
        if (n < 3 || mx <= 0) { return []; }
        var sens = clampN(num(p.sens, 60), 0, 100) / 100, rise = mx * (0.6 - 0.5 * sens), floor = mx * (0.45 - 0.4 * sens);
        var gap = Math.max(0.02, num(p.gap, 0.2)), out = [], last = -1e9, W = 8;
        for (i = 1; i < n - 1; i++) {
            if (!(v[i] >= v[i - 1] && v[i] > v[i + 1] && v[i] >= floor)) { continue; }
            var lo = v[i];
            for (k = Math.max(0, i - W); k < i; k++) { if (v[k] < lo) { lo = v[k]; } }
            if (v[i] - lo < rise || t[i] - last < gap) { continue; }
            out.push(t[i]); last = t[i];
        }
        return out;
    }
    function clearBeats(M) {
        try {
            for (var k = M.numKeys; k >= 1; k--) {
                var mv = M.keyValue(k);
                if (mv && /^Beat \d+$/.test(String(mv.comment))) { M.removeKey(k); }
            }
        } catch (e) {}
    }
    T({
        id: 'beatMarkers', title: 'Beat Markers', action: true,
        controls: [
            ['mode', 'dd', 'Find Beats', dd('Listen to the Sound|Tempo Grid', 'detect|bpm'), 'detect'],
            ['sens', 'sl', 'Sensitivity', rg(0, 100, '%', 1), 60],
            ['gap', 'sl', 'Minimum Gap', rg(0.05, 2, 's', 0.01), 0.2],
            ['bpm', 'sl', 'Tempo', rg(40, 240, 'BPM', 1), 120],
            ['offset', 'sl', 'First Beat', rg(0, 10, 's', 0.01), 0],
            ['every', 'dd', 'Mark', dd('Every Beat|Every 2 Beats|Every Bar (4)|Every 8 Beats', '1|2|4|8'), '1'],
            ['target', 'dd', 'Put Markers On', dd('The Sound Layer|The Composition', 'layer|comp'), 'layer'],
            ['clear', 'cb', 'Replace Old Beat Markers', null, true]
        ],
        apply: function (ctx, p) {
            var c = ctx.comp, A = null, times = [], i, every = Math.max(1, Math.round(num(p.every, 1)));
            for (i = 0; i < ctx.sel.length && !A; i++) { if (hasAud(ctx.sel[i])) { A = ctx.sel[i]; } }
            if (!A) { return fail('needAudio'); }
            if (p.mode === 'bpm') {
                var step = 60 / clampN(num(p.bpm, 120), 20, 400) * every;
                for (var t = A.inPoint + num(p.offset, 0); t < A.outPoint - 1e-6 && times.length < 5000; t += step) { times.push(Math.round(t * 1e4) / 1e4); }
            } else {
                var had = !!ampOf(c, A), N = makeAmp(c, A);
                if (!N) { selectOnly(c, [A]); return fail('ampFailed'); }
                var all = beatTimes(ampSlider(N, 'both'), p);
                for (i = 0; i < all.length; i++) { if (i % every === 0) { times.push(all[i]); } }
                if (!had) { try { N.remove(); } catch (e0) {} }
            }
            var M = null;
            try { M = p.target === 'comp' ? c.markerProperty : A.property('ADBE Marker'); } catch (e1) { M = null; }
            if (!M) { selectOnly(c, [A]); return fail('noCompMarkers'); }
            if (p.clear !== false) { clearBeats(M); }
            for (i = 0; i < times.length; i++) { try { M.setValueAtTime(times[i], new MarkerValue('Beat ' + (i + 1))); } catch (e2) {} }
            selectOnly(c, [A]);
            if (!times.length) { return fail('noBeats'); }
            return ok(times.length, { msgKey: 'audio.beats', count: times.length });
        }
    });

    // ---------------- Audio Visualizer: bars, lines, dots, a waveform or a circle from a sound ----------------
    var VIZ = {
        id: 'audioVisualizer', title: 'Audio Visualizer', prefix: 'Visualizer - ', needCode: 'needAudio',
        controls: [
            ['source', 'ly', 'Sound', { pick: true }, 0],
            ['style', 'dd', 'Style', dd('Bars|Lines|Dots|Wave|Circle', 'bars|lines|dots|wave|circle'), 'bars'],
            ['colorA', 'co', 'Inside Color', null, '#FFFFFF'],
            ['colorB', 'co', 'Outside Color', null, '#8B5CF6'],
            ['size', 'sl', 'Size', rg(5, 100, '%', 1), 70],
            ['y', 'sl', 'Vertical Position', rg(0, 100, '%', 1), 50],
            ['height', 'sl', 'Bar Height', rg(0, 10000, '', 10), 2500],
            ['bands', 'sl', 'Bands', rg(4, 512, '', 1), 64],
            ['thick', 'sl', 'Thickness', rg(0.5, 60, 'px', 0.5), 8],
            ['soft', 'sl', 'Softness', rg(0, 100, '%', 1), 10],
            ['fmin', 'sl', 'Low Frequency', rg(10, 2000, 'Hz', 1), 40],
            ['fmax', 'sl', 'High Frequency', rg(200, 16000, 'Hz', 10), 2000],
            ['side', 'dd', 'Sides', dd('Both|Up|Down', 'both|a|b'), 'both'],
            ['response', 'sl', 'Response', rg(10, 1000, 'ms', 1), 90]
        ],
        extra: function (D, p, ctx) { return { source: ctx.sfSound ? ctx.sfSound.index : 0 }; },
        update: function (D, q) { if (q.hasOwnProperty('style') || q.hasOwnProperty('source')) { vizBuild(D, readControls(D, VIZ)); } }
    };
    function vizBuild(D, p) {
        var K = kx(VIZ), style = p.style || 'bars', wave = style === 'wave', circle = style === 'circle';
        removeFx(D, VIZ.prefix + 'Spectrum'); removeFx(D, VIZ.prefix + 'Waveform');
        removeMask(D, 'Visualizer Path');
        var src = 0;
        try { src = findFx(D, VIZ.prefix + 'Sound').property(1).value; } catch (e0) { src = 0; }
        if (circle) {
            var m = addMask(D, 'Visualizer Path');
            try { m.maskMode = MaskMode.NONE; } catch (e1) {}
            setExpr(m.property('ADBE Mask Shape'), [
                'var sfR = Math.min(thisComp.width, thisComp.height) * ' + K('Size') + ' / 200, sfK = sfR * 0.5523;',
                'var sfC = [thisComp.width / 2, thisComp.height * ' + K('Vertical Position') + ' / 100];',
                'createPath([[sfC[0], sfC[1] - sfR], [sfC[0] + sfR, sfC[1]], [sfC[0], sfC[1] + sfR], [sfC[0] - sfR, sfC[1]]],',
                '  [[-sfK, 0], [0, -sfK], [sfK, 0], [0, sfK]], [[sfK, 0], [0, sfK], [-sfK, 0], [0, -sfK]], true);'].join('\n'));
        }
        var mn = wave ? A_AW : A_AS, e = addFxAny(D, wave ? [A_AW, 'Audio Waveform'] : [A_AS, 'Audio Spectrum'], VIZ.prefix + (wave ? 'Waveform' : 'Spectrum'));
        if (!e) { lastWarn.push('fxMissing'); return; }
        function P(name, n) { return [name, mn + '-' + (n < 10 ? '000' : '00') + n]; }
        setDeep(e, P('Audio Layer', 1), src);
        var x0 = 'thisComp.width * (0.5 - ' + K('Size') + ' / 200)', x1 = 'thisComp.width * (0.5 + ' + K('Size') + ' / 200)', y = 'thisComp.height * ' + K('Vertical Position') + ' / 100';
        wire(e, [[P('Start Point', 2), '[' + x0 + ', ' + y + '];'], [P('End Point', 3), '[' + x1 + ', ' + y + '];']]);
        if (circle) { setDeep(e, P('Path', 4), 1); }
        if (wave) {
            wire(e, [[P('Displayed Samples', 5), 'Math.max(4, Math.round(' + K('Bands') + ' * 4));'], [P('Maximum Height', 6), K('Bar Height') + ' / 25;'],
                [P('Audio Duration (milliseconds)', 7), K('Response') + ' * 2;'], [P('Thickness', 9), K('Thickness') + ';'],
                [P('Inside Color', 12), K('Inside Color') + ';'], [P('Outside Color', 13), K('Outside Color') + ';']]);
            wirePct(e, P('Softness', 10), K('Softness'));
            setDeep(e, P('Display Options', 15), 2);
            setDeep(e, P('Composite On Original', 16), 0);
        } else {
            wire(e, [[P('Start Frequency', 6), K('Low Frequency') + ';'], [P('End Frequency', 7), 'Math.max(' + K('High Frequency') + ', ' + K('Low Frequency') + ' + 1);'],
                [P('Frequency bands', 8), 'Math.max(1, Math.round(' + K('Bands') + '));'], [P('Maximum Height', 9), K('Bar Height') + ';'],
                [P('Audio Duration (milliseconds)', 10), K('Response') + ';'], [P('Thickness', 12), K('Thickness') + ';'],
                [P('Inside Color', 14), K('Inside Color') + ';'], [P('Outside Color', 15), K('Outside Color') + ';'],
                [P('Side Options', 21), '[3, 1, 2][Math.min(Math.max(Math.round(' + K('Sides') + '), 1), 3) - 1];']]);
            wirePct(e, P('Softness', 13), K('Softness'));
            setDeep(e, P('Display Options', 20), style === 'lines' ? 2 : (style === 'dots' ? 3 : 1));
            setDeep(e, P('Composite On Original', 23), 0);
        }
    }
    creatorTool(VIZ, function (c) {
        var S = newCompSolid(c, 'SaaSFlow Visualizer', [0, 0, 0], false);
        return S;
    }, function (D, p) { vizBuild(D, p); });
    var vizApply = VIZ.apply;
    VIZ.apply = function (ctx, p) {
        var old = false, i;
        for (i = 0; i < ctx.sel.length; i++) { if (hasHeader(ctx.sel[i], VIZ)) { old = true; } }
        var A = null;
        if (old && !(num(p.source, 0) > 0)) {
            for (i = 0; i < ctx.sel.length && !A; i++) {
                if (hasHeader(ctx.sel[i], VIZ)) { try { var k = findFx(ctx.sel[i], VIZ.prefix + 'Sound').property(1).value; if (k > 0) { A = ctx.comp.layer(k); } } catch (e0) {} }
            }
        }
        if (!A) { A = soundFor(ctx, p.source); }
        if (!A) { return fail('needAudio'); }
        ctx.sfSound = A;
        // the new layer runs with the sound and sits above it
        var sel = ctx.sel;
        if (!old && !audSel(ctx).length) { ctx.sel = sel.concat([A]); }
        var r = vizApply.call(this, ctx, p);
        ctx.sel = sel;
        return r;
    };

    // ---------------- Auto Duck: music dips under a voice (the voice's loudness drives a Stereo Mixer) ----------------
    var DUCK = {
        id: 'autoDuck', title: 'Auto Duck', prefix: 'Duck - ',
        controls: [
            ['voice', 'ly', 'Voice', { pick: true }, 0],
            ['amount', 'sl', 'Duck By', rg(0, 40, 'dB', 0.5), 12],
            ['threshold', 'sl', 'Threshold', rg(0, 90, '%', 1), 15],
            ['attack', 'sl', 'Fade Down', rg(0, 3, 's', 0.01), 0.25],
            ['release', 'sl', 'Fade Up', rg(0, 5, 's', 0.01), 0.6]
        ],
        fxs: [{ key: 'Mixer', mns: MIXER }],
        // the voice: the picked layer, or the one other sound in the comp; its loudness gets analysed
        prep: function (L, v, ctx) {
            var c = L.containingComp, V = null, i = Math.round(num(v.voice, 0)), others = [];
            if (i >= 1 && i <= c.numLayers && i !== L.index && hasAud(c.layer(i))) { V = c.layer(i); }
            if (!V && v.voiceName) { try { V = c.layer(v.voiceName); } catch (e0) { V = null; } if (V && V.index === L.index) { V = null; } }
            if (!V) {
                var picked = {};
                for (i = 0; ctx && i < ctx.sel.length; i++) { picked[ctx.sel[i].index] = true; }
                for (i = 1; i <= c.numLayers; i++) { if (i !== L.index && !picked[i] && hasAud(c.layer(i))) { others.push(c.layer(i)); } }
                if (others.length === 1) { V = others[0]; }
            }
            if (!V) { return fail('needVoice'); }
            var N = makeAmp(c, V);
            if (!N) { return fail('ampFailed'); }
            v.voice = V.index; v.voiceName = V.name; v.ampName = N.name; v.peak = ampPeak(N, 'both');
            return null;
        },
        wire: function (L, fx, v) {
            var code = sfpLine(v) + [
                'var sfG = 1;',
                'try {',
                '  var sfS = thisComp.layer(sfP.ampName).effect("Both Channels")("Slider"), sfFd = thisComp.frameDuration;',
                '  var sfNa = Math.ceil(sfP.attack / sfFd), sfNr = Math.ceil(sfP.release / sfFd), sfE = 0;',
                '  for (var sfI = -sfNr; sfI <= sfNa && sfE < 1; sfI++) {',
                '    if (sfS.valueAtTime(time + sfI * sfFd) / Math.max(sfP.peak, 0.001) * 100 > sfP.threshold) {',
                '      var sfW = sfI < 0 ? 1 + sfI / (sfNr + 1) : (sfI > 0 ? 1 - sfI / (sfNa + 1) : 1);',
                '      if (sfW > sfE) { sfE = sfW; }',
                '    }',
                '  }',
                '  sfG = 1 - sfE * (1 - Math.pow(10, -sfP.amount / 20));',
                '} catch (sfX) { sfG = 1; }',
                'value * sfG;'].join('\n');
            wire(fx[0], [[SM_P.ll, code], [SM_P.rl, code]]);
        },
        readFix: function (L, v) {
            var V = null;
            try { V = v.voiceName ? L.containingComp.layer(v.voiceName) : null; } catch (e) { V = null; }
            v.voice = V ? V.index : 0;
        },
        before: function (L) {
            var e = audFx(L, DUCK, 0), s = null;
            try { s = e ? sfpOf(e.property(1)) : null; } catch (e0) { s = null; }
            return s && s.ampName ? s.ampName : null;
        },
        // the analysis goes once nothing else listens to it
        cleanup: function (L, ampName) {
            if (!ampName) { return; }
            var c = L.containingComp, N = null;
            try { N = c.layer(ampName); } catch (e) { N = null; }
            if (N) { ampRelease(c, N, null, DUCK); }
        }
    };
    audioTool(DUCK);

    // ---------------- what a panel preview plays: the source file of the selected (or picked) sound ----------------
    function audSrcFile(L) {
        try { if (L && L.source && L.source.file && !L.source.footageMissing) { return L.source.file; } } catch (e) {}
        return null;
    }
    // { path, name, at: source time at the layer's in point, len, speed } or { none: true }
    function audSrcQuery(ctx, p) {
        if (!ctx || p.op !== 'src') { return { ok: true, none: true }; }
        var c = ctx.comp, L = null, i, k = Math.round(num(p.pick, 0));
        if (k >= 1 && k <= c.numLayers && hasAud(c.layer(k)) && audSrcFile(c.layer(k))) { L = c.layer(k); }
        for (i = 0; i < ctx.sel.length && !L; i++) { if (hasAud(ctx.sel[i]) && audSrcFile(ctx.sel[i])) { L = ctx.sel[i]; } }
        if (!L && p.any) { L = soundFor(ctx, 0); if (!audSrcFile(L)) { L = null; } }
        if (!L) { return { ok: true, none: true }; }
        var st = 100;
        try { st = Math.abs(L.stretch) || 100; } catch (e) { st = 100; }
        return { ok: true, path: audSrcFile(L).fsName, name: L.name, index: L.index, at: Math.max(0, (L.inPoint - L.startTime) * 100 / st), len: L.outPoint - L.inPoint, speed: 100 / st };
    }
    (function () {
        var ids = ['audioReverb', 'audioEcho', 'audioRadio', 'audioMuffle', 'audioEQ', 'audioReverse', 'audioChorus', 'audioTremolo', 'audioFade',
            'audioCrossfade', 'audioPan', 'audioSpeed', 'audioReact', 'beatPulse', 'beatMarkers', 'audioVisualizer', 'autoDuck'];
        for (var i = 0; i < ids.length; i++) { var d = TOOLS[ids[i]]; if (d && !d.query) { d.query = audSrcQuery; } }
    })();
