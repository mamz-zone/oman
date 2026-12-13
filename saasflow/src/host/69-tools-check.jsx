    // ==================================================================
    // SELF CHECK: every tool tried on test comps the size of yours, measured and pictured by After Effects
    // ==================================================================
    // The panel runs the check one tool at a time (SaaSFlow.check, op 'case'): After Effects stays responsive
    // between tools, the panel shows how far it got, and Stop works. Each case is its own comp (your comp's
    // size and frame rate, transparent) holding what the tool needs: a text (Arabic and English), cards,
    // keyframes, a sound, tracked footage or nothing at all. The tool goes on with the panel's default
    // settings and every expression in the comp is evaluated at several times. A strip comp then holds the
    // case at three moments: probe expressions there ask After Effects for its rendered pixels (sampleImage on
    // a precomp renders it, effects and helper layers included) in a few places, and the strip is saved as a
    // PNG. The strips of a group are put together on contact sheets, and the report is written next to them,
    // in Documents/SaaSFlow/Check/<date and time>. The comps stay in a 'SaaSFlow Check' bin to look at; the
    // panel's Remove Test Comps takes them away again.
    var CHECK_CORE = ['plain', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'outline', 'liquidGlass', 'lightRays', 'proGradient', 'glow', 'gridBuilder'];
    var CHECK_TIMES = [0.25, 1, 2.5, 4.5];
    // the three moments of a strip (seconds into the case)
    var CHECK_SHOTS = [0.3, 1, 3];
    // the keys are at 0.5, 2 and 3.5 s: a moment just after the first key, one just after the middle one
    // (overshoot, bounce) and one after the last (loops, go and back). 2.1.0's moments showed several keyframe
    // tools the same as the keys they were given.
    var CHECK_SHOTS_KIND = { keys: [0.8, 2.15, 4.6], keysMany: [0.8, 2.15, 4.6] };
    // a page curl leaves at the end of the layer (its default); the fast move of the streak is at 0.9-1 s; a
    // continuous spin turns once in 2 s, so at 1 and 3 s it was upside down both times (2.1.1); the shake is over
    // by 0.55 s; the riser under Audio React is loudest at 4 s
    var CHECK_SHOTS_FOR = { gridBuilder: [1, 2.5, 4.5], pageCurl: [4.9, 5.4, 5.9], motionStreak: [0.85, 0.95, 1.2], spin: [0.3, 0.7, 1.6],
        shake: [0.08, 0.2, 0.4], audioReact: [1, 3, 4] };
    var CHECK_LEN = 6;
    var CHECK_TXT = '\u0627\u0646\u0637\u0644\u0642 Go';
    // the tools that work on something in the text get it: diacritics to reveal, digits to turn Arabic
    var CHECK_TXT_FOR = { harakat: '\u0627\u0650\u0646\u0652\u0637\u064E\u0644\u0650\u0642\u0652 Go', arabicDigits: '\u0627\u0646\u0637\u0644\u0642 2026' };
    // a coloured text where a white light on the white text would not show
    var CHECK_FILL_FOR = { shine: [0.55, 0.36, 0.97] };
    var CHECK_BG = [0.07, 0.05, 0.12];
    // light cells behind the shadows: a dark shadow does not show on the dark cells
    var CHECK_BG_LIGHT = [0.74, 0.73, 0.78];
    var CHECK_LIGHT = { shadow: 1, castShadow: 1, longShadow: 1, contactShadow: 1 };
    // settings a case runs with besides the panel's defaults: what is off by default switched on, and the
    // exports kept out of your way (no dialogs, no renders, no windows)
    var CHECK_PARAMS = {
        outline: { glow: 150 },
        quickRender: { go: 'queue', where: 'docs', reveal: false },
        saveFrame: { when: 'now', where: 'docs', reveal: false },
        mogrtExport: { where: 'docs', reveal: false },
        masterControls: { open: false },
        socialSizes: { queue: false },
        soundLibrary: { rel: 'sounds/pop.wav', at: 'playhead' },
        soundDesigner: { rel: 'sounds/chime.wav', at: 'playhead' },
        effectOrder: { op: 'auto' },
        // a burst in every quarter second (the default, one a second at a random moment, missed all three)
        glitch: { frequency: 4, length: 0.25 },
        // the streak's full length: at a high frame rate one frame of motion is short
        motionStreak: { shutter: 400 }
    };
    // settings a case needs when the panel sends none (a script run): what the panel fills in by default
    var CHECK_FALLBACK = { wordRotator: { words: 'Design|Motion|Story' } };
    var CHECK_SKIP = { selfCheck: 'this check itself' };
    // tools that run an After Effects menu command, which acts on the comp in the viewer: their case comp is
    // opened there first, and the tool is skipped when After Effects does not make it the active comp (so
    // your own comp is never touched)
    var CHECK_VIEWER = { motionTrack: 1, cameraTrack: 1, stabilize: 1, audioReact: 1, beatPulse: 1, beatMarkers: 1, audioVisualizer: 1, autoDuck: 1 };
    // scenes that the panel's 'need' does not tell
    var CHECK_KIND = {
        plain: 'text', gridBuilder: 'cards', gridKey: 'cards', carouselKey: 'cards', copyRig: 'cards', uiSequence: 'cards',
        squashStretch: 'keys', staggerKeys: 'keysMany', randomKeys: 'keysMany', bakeKeys: 'exprText', motionStreak: 'keysFast',
        glass: 'glassText', liquidGlass: 'glassText', toneGen: 'out', soundLibrary: 'out', soundDesigner: 'out',
        colorPop: 'picture', posterize: 'picture',
        audioReact: 'textRiser', beatPulse: 'textSound', audioVisualizer: 'sound0', autoDuck: 'sounds', audioCrossfade: 'soundPair',
        lockOn: 'tracked', attachToTrack: 'trackedText', trackCornerPin: 'trackedText', trackNull: 'tracked0', trackCensor: 'tracked0', trackSmooth: 'tracked0',
        camRig: 'stage3d', orbitCam: 'stage3d', dollyZoom: 'stage3d'
    };
    // scenes without a picture worth saving ('out': a tool that makes a sound in an empty comp)
    var CHECK_NOPIC = { sound: 1, sounds: 1, soundPair: 1, out: 1 };
    // scenes measured where the text sits
    var CHECK_BOX = { text: 1, keys: 1, textSound: 1, textRiser: 1, trackedText: 1, glassText: 1 };
    // scenes on an opaque stage (the frame is full): the text's place is measured, and the frame in nine parts
    var CHECK_STAGE = { stage: 1, stage3d: 1, picture: 1 };
    function chkKind(id, need, sec) {
        if (CHECK_KIND.hasOwnProperty(id)) { return CHECK_KIND[id]; }
        var s = String(sec || ''), top = s.split('.')[0];
        if (need === 'keys') { return 'keys'; }
        if (need === 'animated') { return 'keysMany'; }
        if (need === 'two') { return 'cards'; }
        if (need === 'shape') { return 'shape'; }
        if (need === 'audio') { return 'sound'; }
        if (need === 'footage') { return 'footage'; }
        if (need === 'comp') { return 'text0'; }
        if (need === 'none') { return (top === 'look' || top === 'cam' || s === 'trans.light' || s === '3d.scene') ? 'stage' : 'empty'; }
        return 'text';
    }

    // ---------------- small helpers ----------------
    function chkR(v) { return Math.round(v * 10) / 10; }
    function chkPad(n, w) { var s = String(n); while (s.length < (w || 3)) { s = '0' + s; } return s; }
    function chkSec(t) { return String(t).replace(/^0\./, '.'); }
    function chkFrame(t, fps) { return Math.round(t * fps) / fps; }
    function chkStamp() {
        var d = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + '.' + p2(d.getMinutes()) + '.' + p2(d.getSeconds());
    }
    function chkItem(id) {
        var P = app.project, i, it;
        if (!id) { return null; }
        try { for (i = 1; i <= P.numItems; i++) { it = P.item(i); if (it.id === id) { return it; } } } catch (e1) {}
        return null;
    }
    function chkParentId(it) { try { return it.parentFolder ? it.parentFolder.id : 0; } catch (e) { return 0; } }
    // is an item inside folder F (at any depth)?
    function chkInside(it, F) {
        var x = it, d = 0;
        while (x && d < 30) {
            var pf = null;
            try { pf = x.parentFolder; } catch (e) { pf = null; }
            if (!pf) { return false; }
            if (pf.id === F.id) { return true; }
            x = pf; d++;
        }
        return false;
    }
    function chkSubBin(parent, name) {
        var P = app.project, i, it;
        try {
            for (i = 1; i <= P.numItems; i++) {
                it = P.item(i);
                if (it instanceof FolderItem && it.name === name && (parent ? chkParentId(it) === parent.id : true)) { return it; }
            }
        } catch (e0) {}
        try { var f = P.items.addFolder(name); if (parent) { f.parentFolder = parent; } return f; } catch (e1) { return null; }
    }
    function chkItemIds() {
        var o = {}, P = app.project, i;
        try { for (i = 1; i <= P.numItems; i++) { o[P.item(i).id] = true; } } catch (e) {}
        return o;
    }
    // what a tool added to the project (social versions, precomps, sounds, the footage of a case) goes into
    // the case's bin; folders it made and left empty go
    function chkTidy(before, bin) {
        if (!bin) { return; }
        var P = app.project, i, it, folders = [];
        for (i = P.numItems; i >= 1; i--) {
            try { it = P.item(i); } catch (e0) { continue; }
            if (before[it.id] || it.id === bin.id) { continue; }
            if (it instanceof FolderItem) { folders.push(it); continue; }
            try { if (!chkInside(it, bin)) { it.parentFolder = bin; } } catch (e1) {}
        }
        for (i = 0; i < folders.length; i++) {
            var F = folders[i], used = false, k;
            for (k = 1; k <= P.numItems && !used; k++) { try { if (chkParentId(P.item(k)) === F.id) { used = true; } } catch (e2) {} }
            if (!used && !chkInside(F, bin)) { try { F.remove(); } catch (e3) {} }
        }
    }
    // Keep Test Comps off: what a case added to the project goes again (comps first: they use the footage,
    // then the footage, then the folders)
    function chkDrop(before) {
        var P = app.project, i, it, k;
        var pass = [function (x) { return x instanceof CompItem; }, function (x) { return !(x instanceof FolderItem); }, function (x) { return x instanceof FolderItem; }];
        for (k = 0; k < pass.length; k++) {
            for (i = P.numItems; i >= 1; i--) {
                try { it = P.item(i); } catch (e0) { continue; }
                if (before[it.id] || !pass[k](it)) { continue; }
                try { it.remove(); } catch (e1) {}
            }
        }
    }
    // and at the end the run's bins, when nothing is left in them
    function chkPrune(run) {
        var P = app.project, bin = run.bin ? chkItem(run.bin) : null, i, k;
        if (!bin) { return; }
        var top = null;
        try { top = bin.parentFolder; } catch (e0) { top = null; }
        var empty = function (F) { for (k = 1; k <= P.numItems; k++) { try { if (chkParentId(P.item(k)) === F.id) { return false; } } catch (e1) {} } return true; };
        for (i = P.numItems; i >= 1; i--) { var it = null; try { it = P.item(i); } catch (e2) { continue; } if (it instanceof FolderItem && chkParentId(it) === bin.id && empty(it)) { try { it.remove(); } catch (e3) {} } }
        if (empty(bin)) { try { bin.remove(); } catch (e4) {} }
        if (top && top.name === 'SaaSFlow Check' && empty(top)) { try { top.remove(); } catch (e5) {} }
    }
    function chkExt() { return EXT_ROOT || ''; }
    function checkDir() {
        try { return ensureDir(new Folder(Folder.myDocuments.fsName + '/SaaSFlow/Check')); } catch (e) { return null; }
    }
    // a line or more at the end of the run's report.txt (written as the check goes: a stopped or crashed run
    // keeps what it got)
    function chkAppend(run, lines) {
        if (!run || !run.dir || !lines.length) { return; }
        try {
            var f = new File(run.dir + '/report.txt');
            f.encoding = 'UTF-8';
            if (!f.open(f.exists ? 'a' : 'w')) { return; }
            f.write(lines.join('\n') + '\n');
            f.close();
        } catch (e) {}
    }
    function chkWaitFile(f, ms) {
        for (var w = 0; w < ms / 100 && !f.exists; w++) { try { $.sleep(100); } catch (e) { break; } }
        return f.exists;
    }

    // ---------------- scenes ----------------
    function checkText(c, name, str, pos, fill) {
        var L = c.layers.addText(str);
        try { L.name = name; } catch (e0) {}
        try {
            var P = L.property('ADBE Text Properties').property('ADBE Text Document'), td = P.value;
            td.fontSize = Math.round(Math.min(c.width, c.height) * 0.09);
            try { td.applyFill = true; } catch (eF) {}
            td.fillColor = fill || [1, 1, 1];
            td.justification = ParagraphJustification.CENTER_JUSTIFY;
            P.setValue(td);
        } catch (e1) {}
        try { L.property('ADBE Transform Group').property('ADBE Position').setValue(pos); } catch (e2) {}
        return L;
    }
    // a striped gradient behind the text, so glass has something to bend (in the case comp, under everything),
    // on an opaque base: glass lit in Screen mode shows its black body where nothing is under it
    function checkBackdrop(c) {
        var B = c.layers.addSolid([0.16, 0.12, 0.3], 'Check Backdrop Base', c.width, c.height, 1);
        var S = c.layers.addSolid([0.2, 0.15, 0.35], 'Check Backdrop', c.width, c.height, 1);
        try {
            var fx = S.property('ADBE Effect Parade');
            var r = fx.addProperty('ADBE Ramp');
            r.property(1).setValue([0, 0]); r.property(2).setValue([0.95, 0.35, 0.55, 1]);
            r.property(3).setValue([c.width, c.height]); r.property(4).setValue([0.15, 0.3, 0.9, 1]);
            var v = fx.addProperty('ADBE Venetian Blinds');
            v.property(1).setValue(50); v.property(2).setValue(45); v.property(3).setValue(Math.round(Math.min(c.width, c.height) / 24));
        } catch (e0) {}
        try { S.moveToEnd(); } catch (e1) {}
        try { B.moveToEnd(); } catch (e2) {}
        return S;
    }
    function isBackdrop(X) { return /^Check Backdrop/.test(X.name); }
    // Position keys (at 0.5, 2 and 3.5 s unless told), all of them selected (the keyframe tools work on selected
    // keys)
    function chkKeysOn(L, pts, ts) {
        var P = tr(L).property('ADBE Position'), k;
        ts = ts || [0.5, 2, 3.5];
        for (k = 0; k < ts.length; k++) { P.setValueAtTime(ts[k], pts[k]); }
        chkSelKeysOf(L);
        return P;
    }
    function chkSelKeysOf(L) {
        var P = null, k;
        try { L.selected = true; P = tr(L).property('ADBE Position'); } catch (e0) { return; }
        try { P.selected = true; } catch (e1) {}
        for (k = 1; k <= P.numKeys; k++) { try { P.setSelectedAtKey(k, true); } catch (e2) {} }
    }
    // the keys of a case selected again just before its tool runs: in After Effects making a layer deselects the
    // others, and a layer that is deselected loses its selected keys (2.1.0: Stagger Keys found keys on one layer
    // of three)
    function chkSelKeys(S) {
        var i, k;
        if (!S.keyLayers || !S.keyLayers.length) { return; }
        for (i = 0; i < S.sel.length; i++) { try { S.sel[i].selected = true; } catch (e0) {} }
        for (k = 0; k < S.keyLayers.length; k++) { chkSelKeysOf(S.keyLayers[k]); }
    }
    // is an After Effects object still usable? One that a tool's work replaced says 'Object is invalid'
    function chkAlive(x) {
        if (!x) { return false; }
        try { var v = x.name; if (x instanceof CompItem) { v = x.numLayers; } return v !== undefined; } catch (e) { return false; }
    }
    function chkNameOf(x) { try { return String(x.name); } catch (e) { return ''; } }
    // the names of the layers of a case, taken before its tool runs ...
    function chkNames(S) {
        var f = function (a) { var o = [], i; for (i = 0; a && i < a.length; i++) { o.push(chkNameOf(a[i])); } return o; };
        return { target: S.target ? chkNameOf(S.target) : '', sel: f(S.sel), cards: f(S.cards), sounds: f(S.sounds), keyLayers: f(S.keyLayers), footage: S.footage ? chkNameOf(S.footage) : '' };
    }
    // ... to find them again when the tool replaced them (2.1.0: Master Controls moves the text into a precomp
    // that takes its name; Export to Premiere renews the comp)
    function chkRefind(c, S, nm) {
        var one = function (L, n) {
            if (chkAlive(L)) { return L; }
            if (!n) { return null; }
            try { return c.layer(n) || null; } catch (e) { return null; }
        };
        var all = function (a, ns) { var o = [], i, L; for (i = 0; a && i < a.length; i++) { L = one(a[i], ns[i]); if (L) { o.push(L); } } return o; };
        if (S.target) { S.target = one(S.target, nm.target); }
        S.sel = all(S.sel, nm.sel);
        S.sounds = all(S.sounds, nm.sounds);
        if (S.cards) { S.cards = all(S.cards, nm.cards); }
        if (S.keyLayers) { S.keyLayers = all(S.keyLayers, nm.keyLayers); }
        if (S.footage) { S.footage = one(S.footage, nm.footage); }
    }
    // a sound from the panel's own library, imported once per run into the run's bin
    function chkSoundItem(rel, bin) {
        var root = chkExt();
        if (!root) { return null; }
        var f = new File(root + '/' + rel), P = app.project, i, it;
        if (!f.exists) { return null; }
        try {
            for (i = 1; i <= P.numItems; i++) {
                it = P.item(i);
                try { if (it.file && sndSame(it.file.fsName, f.fsName) && (!bin || chkInside(it, bin))) { return it; } } catch (e0) {}
            }
        } catch (e1) {}
        try { it = P.importFile(new ImportOptions(f)); } catch (e2) { return null; }
        try { if (bin && it) { it.parentFolder = bin; } } catch (e3) {}
        return it;
    }
    function chkSound(c, S, rel, name, start, bin) {
        var it = chkSoundItem(rel, bin);
        if (!it) { S.notes.push('no test sound (' + rel + ' not found in the extension)'); return null; }
        var A = c.layers.add(it);
        try { A.name = name; A.startTime = start; } catch (e0) {}
        return A;
    }
    // test footage: the striped backdrop with four dots moving as the corners of a screen; the tracker data of
    // the tracked scenes follows the dots
    function chkDot(i, t, W, H) {
        var cx = W * (0.5 + 0.08 * Math.sin(t * 0.9)), cy = H * (0.45 + 0.05 * Math.sin(t * 0.6 + 1)), a = t * 0.08;
        var ox = (i % 2 ? 1 : -1) * W * 0.18, oy = (i < 2 ? -1 : 1) * H * 0.12;
        return [cx + ox * Math.cos(a) - oy * Math.sin(a), cy + ox * Math.sin(a) + oy * Math.cos(a)];
    }
    function chkDotKeys(i, W, H) {
        var ts = [], vs = [], k;
        for (k = 0; k <= CHECK_LEN * 4; k++) { ts.push(k / 4); vs.push(chkDot(i, k / 4, W, H)); }
        return [ts, vs];
    }
    function chkFootage(c, bin) {
        var W = c.width, H = c.height, F = app.project.items.addComp('Check Footage', W, H, 1, CHECK_LEN, c.frameRate), i;
        try { F.comment = 'saasflow:check'; if (bin) { F.parentFolder = bin; } } catch (e0) {}
        checkBackdrop(F);
        var d = Math.max(4, Math.round(Math.min(W, H) * 0.05));
        for (i = 0; i < 4; i++) {
            var D = F.layers.addSolid([1, 1, 1], 'Dot ' + (i + 1), d, d, 1), kv = chkDotKeys(i, W, H);
            try { tr(D).property('ADBE Position').setValuesAtTimes(kv[0], kv[1]); } catch (e1) {}
        }
        var L = c.layers.add(F);
        try { L.name = 'Check Footage'; } catch (e2) {}
        return L;
    }
    // a tracker with four keyed track points on the footage layer, as a Point Tracker analysis leaves them.
    // If a script may not make a tracker, After Effects' Track Motion command makes one: it acts on the comp in
    // the viewer, so the case comp goes there first and the command runs only when it is the active comp.
    function chkTrack(c, F, S) {
        var W = c.width, H = c.height, g = trackersOf(F), i, n0 = trackCount(F), how = '', out = [];
        if (!g) { return 'the footage has no Motion Trackers'; }
        try { g.addProperty('ADBE MTracker'); } catch (e0) { how = String(e0); }
        if (trackCount(F) <= n0) {
            try { c.openInViewer(); } catch (eV) {}
            var ac = activeComp();
            if (ac && ac.id === c.id) { S.viewer = true; runCmdOn(c, [F], ['Track Motion']); }
            if (trackCount(F) <= n0) { return 'After Effects did not add a tracker (' + (how || 'no error') + (S.viewer ? '; Track Motion made none either' : '; the test comp could not be made the active comp') + ')'; }
            out.push('tracker made with Track Motion (a script could not add one: ' + how + ')');
        }
        var nT = trackCount(F);
        try { trackerAt(F, nT).name = 'Check Track'; } catch (e1) {}
        for (i = 1; i <= 4; i++) {
            if (pointCount(F, nT) < i) {
                try { trackerAt(F, nT).addProperty('ADBE MTracker Pt'); } catch (e2) { out.push('only ' + (i - 1) + ' track points: After Effects did not add more (' + e2 + ')'); break; }
            }
            var kv = chkDotKeys(i - 1, W, H);
            try { pointAt(F, nT, i).name = 'Track Point ' + i; } catch (e3) {}
            try {
                pointAt(F, nT, i).property('ADBE MTracker Pt Feature Center').setValuesAtTimes(kv[0], kv[1]);
                pointAt(F, nT, i).property('ADBE MTracker Pt Attach Pt').setValuesAtTimes(kv[0], kv[1]);
            } catch (e4) { out.push('track keys: ' + e4); break; }
        }
        return out.join('; ');
    }
    function chkCards(c, S) {
        var W = c.width, H = c.height, cols = [[0.55, 0.36, 0.97], [0.93, 0.36, 0.6], [0.24, 0.55, 0.95], [0.2, 0.8, 0.7]];
        var cw = Math.max(4, Math.round(W * 0.26)), ch = Math.max(4, Math.round(H * 0.12)), i;
        S.cards = [];
        for (i = 0; i < 4; i++) {
            var L = c.layers.addSolid(cols[i], 'Card ' + (i + 1), cw, ch, 1);
            try { tr(L).property('ADBE Position').setValue([W * (i % 2 ? 0.68 : 0.32), H * (i < 2 ? 0.42 : 0.58)]); } catch (e0) {}
            S.cards.push(L); S.sel.push(L);
        }
    }
    function chkShape(c, S) {
        var W = c.width, H = c.height, L = newShapeLayer(c, 'Check Path');
        try {
            addShapeGroup(L, [], 'Path');
            var pg = addShapeItem(L, ['Path'], 'ADBE Vector Shape - Group', 'Path 1');
            pg.property('ADBE Vector Shape').setValue(makeShape([[W * 0.2, H * 0.62], [W * 0.4, H * 0.42], [W * 0.6, H * 0.62], [W * 0.8, H * 0.42]],
                [[0, 0], [-W * 0.08, 0], [-W * 0.08, 0], [0, 0]], [[0, 0], [W * 0.08, 0], [W * 0.08, 0], [0, 0]], false));
            var st = addShapeItem(L, ['Path'], 'ADBE Vector Graphic - Stroke', 'Stroke 1');
            st.property('ADBE Vector Stroke Color').setValue([1, 1, 1]);
            st.property('ADBE Vector Stroke Width').setValue(Math.max(2, Math.round(Math.min(W, H) * 0.012)));
        } catch (e0) { S.notes.push('path: ' + e0); }
        S.target = L; S.sel.push(L);
    }
    function chkScene(c, kind, bin, id) {
        var W = c.width, H = c.height, at = [W * 0.5, H * 0.58], S = { kind: kind, sel: [], target: null, notes: [], sounds: [], keyLayers: [] }, i, L;
        var str0 = CHECK_TXT_FOR[id] || CHECK_TXT, fill0 = CHECK_FILL_FOR[id] || null;
        var text = function (sel, name, str, pos) { var T0 = checkText(c, name || 'Check text', str || str0, pos || at, fill0); if (!S.target) { S.target = T0; } if (sel) { S.sel.push(T0); } return T0; };
        var keys = function (L0, pts, ts) { chkKeysOn(L0, pts, ts); S.keyLayers.push(L0); };
        if (kind === 'text' || kind === 'keys' || kind === 'keysFast') { text(true); }
        else if (kind === 'text0') { text(false); }
        else if (kind === 'exprText') {
            // a text turned by an expression (what Bake Keys turns into keys)
            var X = text(true);
            try { tr(X).property('ADBE Rotate Z').expression = 'Math.sin(time * 3) * 12'; } catch (eX) { S.notes.push('expression: ' + eX); }
        } else if (kind === 'picture') {
            // a picture with many colours (the colour looks change colours inside pictures and video), the text on it
            var B0 = checkBackdrop(c);
            text(false);
            S.target = B0; S.sel.push(B0);
        } else if (kind === 'glassText') {
            // glass bends and frosts what is behind it: the striped backdrop under the selected text
            checkBackdrop(c);
            text(true);
        } else if (kind === 'stage' || kind === 'stage3d') {
            checkBackdrop(c);
            text(false);
            if (kind === 'stage3d') {
                // depth for the camera to show: the backdrop far behind the text (scaled up to fill the frame again)
                for (i = 1; i <= c.numLayers; i++) {
                    L = c.layer(i);
                    try { L.threeDLayer = true; } catch (e0) {}
                    if (!isBackdrop(L)) { continue; }
                    try { tr(L).property('ADBE Position').setValue([W / 2, H / 2, Math.max(W, H) * 1.5]); tr(L).property('ADBE Scale').setValue([320, 320, 100]); } catch (eZ) {}
                }
            }
        } else if (kind === 'keysMany') {
            // the three layers first, then their keys: making a layer deselects the others (and their keys)
            var names = ['Key A', 'Key B', 'Key C'], made = [];
            for (i = 0; i < 3; i++) { made.push(text(true, names[i], i === 1 ? 'Two' : (i ? '\u062B\u0627\u0644\u062B' : '\u0623\u0648\u0644'), [W * 0.5, H * (0.4 + i * 0.12)])); }
            for (i = 0; i < 3; i++) { try { made[i].selected = true; } catch (eS) {} }
            for (i = 0; i < 3; i++) { keys(made[i], [[W * 0.3, H * (0.4 + i * 0.12)], [W * 0.7, H * (0.4 + i * 0.12)], [W * 0.5, H * (0.34 + i * 0.12)]]); }
        } else if (kind === 'cards') { chkCards(c, S); }
        else if (kind === 'shape') { chkShape(c, S); }
        else if (kind === 'sound' || kind === 'sound0') {
            // a rhythmic sound for the effects and the beats; a long one for the visualizer (sound at all three moments)
            var A0 = kind === 'sound0' ? chkSound(c, S, 'sounds/riser-dark.wav', 'Check Sound', 0, bin) : chkSound(c, S, 'sounds/typing.wav', 'Check Sound', 0.2, bin);
            if (A0) { S.sounds.push(A0); if (kind === 'sound') { S.sel.push(A0); } }
        } else if (kind === 'textSound' || kind === 'textRiser') {
            // the beats of the typing for Beat Pulse; a sound that swells for Audio React (the typing's clicks fell
            // between the moments of the pictures: 2.1.1 showed the text unmoved)
            text(true);
            var A1 = kind === 'textRiser' ? chkSound(c, S, 'sounds/riser-dark.wav', 'Check Sound', 0, bin) : chkSound(c, S, 'sounds/typing.wav', 'Check Sound', 0.2, bin);
            if (A1) { S.sounds.push(A1); }
        } else if (kind === 'sounds') {
            // music (selected) under a voice (the other sound): the voice ducks the music
            var M = chkSound(c, S, 'sounds/riser-dark.wav', 'Check Music', 0, bin), V = chkSound(c, S, 'sounds/typing.wav', 'Check Voice', 0.4, bin);
            if (M) { S.sounds.push(M); S.sel.push(M); }
            if (V) { S.sounds.push(V); }
        } else if (kind === 'soundPair') {
            // two sounds that overlap for a moment
            var A2 = chkSound(c, S, 'sounds/riser.wav', 'Check Sound A', 0, bin), B2 = chkSound(c, S, 'sounds/impact.wav', 'Check Sound B', 0, bin);
            if (A2 && B2) { try { B2.startTime = Math.max(0.1, A2.outPoint - Math.min(0.6, (A2.outPoint - A2.inPoint) / 2)); } catch (e1) {} }
            if (A2) { S.sounds.push(A2); S.sel.push(A2); }
            if (B2) { S.sounds.push(B2); S.sel.push(B2); }
        } else if (kind === 'footage' || kind === 'tracked' || kind === 'tracked0' || kind === 'trackedText') {
            var F = chkFootage(c, bin);
            S.footage = F;
            if (kind !== 'footage') { var tk = chkTrack(c, F, S); if (tk) { S.notes.push('test track data: ' + tk); } }
            if (kind === 'trackedText') { text(true, 'Check text', CHECK_TXT, [W * 0.5, H * 0.45]); }
            else if (kind === 'footage' || kind === 'tracked') { S.sel.push(F); S.target = F; }
        }
        // 'out' and 'empty': nothing (the tool makes what there is)
        if (kind === 'keys') { keys(S.target, [[W * 0.3, H * 0.5], [W * 0.7, H * 0.5], [W * 0.5, H * 0.38]]); }
        // a fast move (half the frame in a tenth of a second), so a streak has motion to follow
        if (kind === 'keysFast') { keys(S.target, [[W * 0.3, H * 0.5], [W * 0.7, H * 0.5]], [0.9, 1]); }
        for (i = 0; i < S.sel.length; i++) { try { S.sel[i].selected = true; } catch (e2) {} }
        // where the text is before the tool: the box the probes look at
        if (S.target && isText(S.target)) {
            try {
                var r = S.target.sourceRectAtTime(0, false), p0 = tr(S.target).property('ADBE Position').valueAtTime(0, false);
                S.box = { cx: p0[0] + r.left + r.width / 2, cy: p0[1] + r.top + r.height / 2, hw: r.width / 2, hh: r.height / 2, h: r.height };
            } catch (e3) { S.box = null; }
        }
        return S;
    }

    // ---------------- probes ----------------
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
    // centre of a layer's content in its comp
    function probeCentre(P, L, t) {
        return probeVal(P, 'var L = thisComp.layer(' + lq(L.name) + '); var r = L.sourceRectAtTime(time, false);\nvar q = L.toComp([r.left + r.width / 2, r.top + r.height / 2]); [q[0], q[1]];', t);
    }
    // rendered pixels of a layer around a point: [alpha %, brightness %] (the probe's Point Control carries two
    // numbers)
    function probeInk(P, caseName, ctr, rad, t) {
        return probeVal(P, 'var s = thisComp.layer(' + lq(caseName) + ').sampleImage([' + chkR(ctr[0]) + ', ' + chkR(ctr[1]) + '], [' + chkR(Math.max(rad[0], 1)) + ', ' + chkR(Math.max(rad[1], 1)) + '], true, time);\n' +
            '[s[3] * 100, (s[0] + s[1] + s[2]) / 3 * 100];', t);
    }
    function vtxt(r) {
        if (r.err) { return 'ERR ' + r.err; }
        if (!r.v || r.v.length < 2) { return '?'; }
        return chkR(r.v[0]) + '/' + chkR(r.v[1]);
    }
    function vnum(r) { return (r && !r.err && r.v && r.v.length >= 2) ? [r.v[0], r.v[1]] : null; }
    // every expression of a comp's layers, at a few times: the first error of each property
    function checkExprs(c, times) {
        var out = [];
        function walk(L, G, path) {
            var n = 0;
            try { n = G.numProperties; } catch (e0) { n = 0; }
            for (var i = 1; i <= n && out.length < 6; i++) {
                var P = null;
                try { P = G.property(i); } catch (e1) { P = null; }
                if (!P) { continue; }
                var isProp = false;
                try { isProp = (P.propertyType === PropertyType.PROPERTY); } catch (e2) { isProp = false; }
                if (!isProp) { walk(L, P, path + P.name + ' > '); continue; }
                var ex = '';
                try { ex = P.canSetExpression ? String(P.expression) : ''; } catch (e3) { ex = ''; }
                if (!ex) { continue; }
                // an Expression Selector's Amount is worked out per character (textIndex, textTotal): a script
                // reading it gets no character, so only the error After Effects keeps from its own run counts
                if (P.matchName === 'ADBE Text Expressible Amount') {
                    var es = '';
                    try { es = String(P.expressionError || ''); } catch (e5) { es = ''; }
                    if (es) { out.push(L.name + ' > ' + path + P.name + ': ' + es.replace(/\s+/g, ' ').substr(0, 220)); }
                    continue;
                }
                for (var k = 0; k < times.length; k++) {
                    var er = '';
                    try { P.valueAtTime(times[k], false); er = String(P.expressionError || ''); } catch (e4) { er = String(e4); }
                    if (er) { out.push(L.name + ' > ' + path + P.name + ' @' + times[k] + 's: ' + er.replace(/\s+/g, ' ').substr(0, 220)); break; }
                }
            }
        }
        for (var j = 1; j <= c.numLayers; j++) { if (c.layer(j).name !== 'Check Probe') { walk(c.layer(j), c.layer(j), ''); } }
        return out;
    }
    function shortFx(nm) { return String(nm).replace(/^.* - /, ''); }
    // the effects of a layer that draw (not its controls), enabled ones only unless all is set
    function drawingFx(X, all) {
        var g = null, out = [], i;
        try { g = X.property('ADBE Effect Parade'); } catch (e0) { return out; }
        for (i = 1; g && i <= g.numProperties; i++) { var e = g.property(i); if (e && !isCtrlMN(e.matchName) && (all || e.enabled)) { out.push(e); } }
        return out;
    }
    function chkFxNames(X) {
        var g = null, out = [], i;
        try { g = fxGroup(X); } catch (e0) { return out; }
        for (i = 1; g && i <= g.numProperties; i++) { try { out.push(String(g.property(i).name)); } catch (e1) {} }
        return out;
    }
    // ink with each effect of fx switched off in turn, then all of them
    function inkEachOff(fx, ink, allLabel) {
        var out = [], i;
        for (i = 0; i < fx.length; i++) {
            try { fx[i].enabled = false; } catch (e1) {}
            out.push(shortFx(fx[i].name) + ' off ' + ink());
            try { fx[i].enabled = true; } catch (e2) {}
        }
        if (fx.length > 1) {
            for (i = 0; i < fx.length; i++) { try { fx[i].enabled = false; } catch (e3) {} }
            out.push(allLabel + ' ' + ink());
            for (i = 0; i < fx.length; i++) { try { fx[i].enabled = true; } catch (e4) {} }
        }
        return out;
    }
    // a flipped copy (reflection, water, cast shadow) measured with one part of it switched off at a time, to
    // show which part hides it. ink(ctr, rad) measures the case at the middle moment.
    function checkFlipDiag(c, L0, ink0, t) {
        var D = null, k, out = [], i, m, ms = [];
        for (k = 1; k <= c.numLayers; k++) { try { if (c.layer(k).parent === L0) { D = c.layer(k); break; } } catch (e0) {} }
        if (!D) { return 'no copy found'; }
        var ink = function () { return vtxt(ink0()); };
        out.push('as built ' + ink());
        try { m = D.property('ADBE Mask Parade'); for (i = 1; i <= m.numProperties; i++) { ms.push([m.property(i), m.property(i).maskMode]); } } catch (e1) {}
        for (i = 0; i < ms.length; i++) { try { ms[i][0].maskMode = MaskMode.NONE; } catch (e2) {} }
        out.push('masks off ' + ink());
        for (i = 0; i < ms.length; i++) { try { ms[i][0].maskMode = ms[i][1]; } catch (e3) {} }
        // the copy's effects in their order, then each one but the flip switched off in turn, then all of them
        var all = drawingFx(D, true), names = [], fx = [];
        for (i = 0; i < all.length; i++) {
            names.push(shortFx(all[i].name) + (all[i].enabled ? '' : ' (off)'));
            if (all[i].enabled && !/Flip FX$/.test(all[i].name)) { fx.push(all[i]); }
        }
        out.push('effects ' + names.join(' > '));
        out = out.concat(inkEachOff(fx, ink, 'all but the flip off'));
        // the copy's opacity as After Effects computes it
        try { out.push('copy opacity ' + chkR(D.property('ADBE Transform Group').property('ADBE Opacity').valueAtTime(t, false))); } catch (e9) {}
        try { var ff = D.property('ADBE Effect Parade'), fe = null; for (i = 1; i <= ff.numProperties; i++) { if (/Flip FX$/.test(ff.property(i).name)) { fe = ff.property(i); } }
            if (fe) { out.push('flip effect scale ' + chkR(fe.property('ADBE Geometry2-0004').valueAtTime(t, false)) + ',' + chkR(fe.property('ADBE Geometry2-0003').valueAtTime(t, false)) +
                ' skew ' + chkR(fe.property('ADBE Geometry2-0005').valueAtTime(t, false)) + ' axis ' + chkR(fe.property('ADBE Geometry2-0006').valueAtTime(t, false))); } } catch (eF) { out.push('flip effect ERR ' + eF); }
        try { out.push('flip scale ' + D.property('ADBE Transform Group').property('ADBE Scale').valueAtTime(t, false).join(',')); } catch (eA) {}
        return out.join(' | ');
    }
    // a case measured again with some of its settings changed, then put back: set = { label: value }
    function checkWith(L, def, set, measure) {
        var g = fxGroup(L), old = [], s = [], k, pr;
        for (k in set) {
            if (!set.hasOwnProperty(k)) { continue; }
            pr = null;
            try { pr = g.property(def.prefix + k).property(1); } catch (e0) { pr = null; }
            if (!pr) { s.push(k + ' not found'); continue; }
            try { old.push([pr, pr.value]); pr.setValue(set[k]); s.push(k + ' ' + set[k]); } catch (e1) { s.push(k + ' ERR ' + e1); }
        }
        var out = 'with ' + s.join(', ') + ': ' + measure();
        for (k = old.length - 1; k >= 0; k--) { try { old[k][0].setValue(old[k][1]); } catch (e2) {} }
        return out;
    }
    // the effects on a layer, and the rendered pixels with each one switched off in turn
    function checkFxDiag(L, ink0) {
        var fx = drawingFx(L, false), i, out = [];
        if (!fx.length) { return 'no effects'; }
        for (i = 0; i < fx.length; i++) {
            try { fx[i].enabled = false; } catch (e1) {}
            out.push(shortFx(fx[i].name) + ' (' + fx[i].matchName + ') off ' + vtxt(ink0()));
            try { fx[i].enabled = true; } catch (e2) {}
        }
        return out.join(' | ');
    }
    // the glass: each of its layers hidden in turn (and its blending mode), then the body's effects switched
    // off one at a time and all together (the body is the adjustment layer)
    function checkGlassDiag(c, ink0) {
        var out = [], k, X, A = null;
        var ink = function () { return vtxt(ink0()); };
        for (k = 1; k <= c.numLayers; k++) {
            X = c.layer(k);
            if (X.name === 'Check Probe' || isBackdrop(X) || !X.enabled) { continue; }
            try { if (X.adjustmentLayer) { A = X; } } catch (eA) {}
            var bm = '';
            try { bm = ' mode ' + X.blendingMode + (X.blendingMode === BlendingMode.SCREEN ? '=screen' : ''); } catch (e0) {}
            try { X.enabled = false; } catch (e1) {}
            out.push('"' + X.name + '"' + bm + ' hidden ' + ink());
            try { X.enabled = true; } catch (e2) {}
        }
        var s = 'glass layers: ' + out.join(' | ');
        if (A) {
            var mt = '';
            try { mt = 'matte "' + (A.trackMatteLayer ? A.trackMatteLayer.name : '') + '" type ' + A.trackMatteType + ' | '; } catch (eM) {}
            s += '\n  glass body: ' + mt + inkEachOff(drawingFx(A, false), ink, 'all its effects off').join(' | ');
        }
        return s;
    }
    // the units After Effects gives a few percentage parameters: the value and range a script reads, and what
    // an expression sees per script unit (see exprUnit; 2.0.6: Fill's Opacity read 0-1 here, 0-100 there)
    function checkUnits(fps) {
        var c = null, L = null, out = [], P = [['ADBE Fill', 'ADBE Fill-0005', 7, 'Fill Opacity'], ['ADBE Tint', 'ADBE Tint-0003', 3, 'Amount to Tint'],
            ['ADBE Drop Shadow', 'ADBE Drop Shadow-0002', 2, 'Shadow Opacity'], ['ADBE Glo2', 'ADBE Glo2-0002', 2, 'Glow Threshold'],
            ['ADBE Geometry2', 'ADBE Geometry2-0008', 8, 'Transform Opacity']];
        var f4 = function (v) { return Math.round(v * 10000) / 10000; };
        try { c = app.project.items.addComp('Check units', 100, 100, 1, 1, fps); L = c.layers.addSolid([0, 0, 0], 'Check Units', 100, 100, 1, 1); } catch (e) {
            try { if (c) { c.remove(); } } catch (e0) {}
            return 'units: ' + e;
        }
        for (var i = 0; i < P.length; i++) {
            var s = P[i][3] + ' ';
            try {
                var pr = fxParam(fxGroup(L).addProperty(P[i][0]), [P[i][1], P[i][2]], 'n');
                s += pr ? f4(pr.valueAtTime(0, true)) + '/' + (pr.hasMax ? f4(pr.maxValue) : '-') + '/x' + f4(exprRatio(pr)) : 'not found';
            } catch (e1) { s += 'error ' + e1; }
            out.push(s);
        }
        try { c.remove(); } catch (e2) {}
        return 'units (script value/max/expression per script unit): ' + out.join(' | ');
    }
    // Glow's Composite Original measured on an opaque square: with which value the glow's light shows over the
    // square (2.1.0: Bloom over the whole frame showed nothing), and which leaves a dark edge round it at
    // intensity 0 (2.0.9). over = on the square, beside = where only glow can be, edge = just outside the square
    function checkGlowDiag(fps) {
        var c = null, V = null, out = [], v;
        try {
            c = app.project.items.addComp('Check glow', 120, 120, 1, 1, fps);
            var L = c.layers.addSolid([0.4, 0.4, 0.4], 'Check Glow', 60, 60, 1, 1);
            fxGroup(L).addProperty('ADBE Glo2');
            V = app.project.items.addComp('Check glow view', 120, 120, 1, 1, fps);
            var VL = V.layers.add(c);
            try { VL.name = 'Glow Case'; } catch (e0) {}
            var PV = checkProbe(V);
            var par = function (mn, i) { return fxParam(fxGroup(L).property(1), [mn, i], 'n'); };
            var ink = function (x, y, r) { return vtxt(probeInk(PV, 'Glow Case', [x, y], [r, r], 0)); };
            // all of the grey glows (threshold 0), a wide glow
            try { par('ADBE Glo2-0002', 2).setValue(0); par('ADBE Glo2-0003', 3).setValue(20); } catch (e1) { out.push('set-up ERR ' + e1); }
            for (v = 1; v <= 3; v++) {
                try { par('ADBE Glo2-0005', 5).setValue(v); par('ADBE Glo2-0004', 4).setValue(2); } catch (e2) { out.push(v + ' ERR ' + e2); continue; }
                var s = v + ': over ' + ink(60, 60, 20) + ' beside ' + ink(60, 20, 6);
                try { par('ADBE Glo2-0004', 4).setValue(0); } catch (e3) {}
                out.push(s + ', at 0: over ' + ink(60, 60, 20) + ' edge ' + ink(60, 27, 2));
            }
            // what the tools set for a glow of 0 since 2.1.2: no radius (at 0 with a radius every mode left a dark edge)
            try { par('ADBE Glo2-0005', 5).setValue(1); par('ADBE Glo2-0004', 4).setValue(0); par('ADBE Glo2-0003', 3).setValue(0); out.push('at 0 with radius 0: over ' + ink(60, 60, 20) + ' edge ' + ink(60, 27, 2)); } catch (e6) { out.push('radius 0 ERR ' + e6); }
        } catch (e) { out.push('ERR ' + e); }
        try { if (V) { V.remove(); } } catch (e4) {}
        try { if (c) { c.remove(); } } catch (e5) {}
        return 'glow composite (a 40% grey square with Glow, intensity 2 then 0): ' + out.join(' | ');
    }

    // where CC Page Turn folds a shape layer. Self checks 10 and 11 showed Page Curl leaving text unchanged: on a
    // text or shape layer the effect runs in comp space, and which page it folds there (the frame or the box of
    // the layer's content), and what it does with a fold point outside the frame, decides how the tool has to
    // drive it. A white 200 px square in the lower right of a 400 px frame, the bottom right corner turned, the
    // back of the page red; ink (alpha%/brightness%) read at five spots each time
    function checkCurlDiag(fps) {
        var c = null, V = null, out = [], k;
        var SPOTS = [[370, 370], [300, 300], [230, 230], [150, 150], [100, 300]];
        try {
            c = app.project.items.addComp('Check curl', 400, 400, 1, 1, fps);
            var S = newShapeLayer(c, 'Check Curl');
            addShapeGroup(S, [], 'Box');
            addShapeItem(S, ['Box'], 'ADBE Vector Shape - Rect', 'Rect');
            addShapeItem(S, ['Box'], 'ADBE Vector Graphic - Fill', 'Fill');
            // found again each time: adding to a group leaves the objects found in it before invalid
            var item = function (nm) { return findByName(contentsAt(S, ['Box']), nm); };
            var box = function (x, y, w) {
                item('Rect').property('ADBE Vector Rect Size').setValue([w, w]);
                item('Rect').property('ADBE Vector Rect Position').setValue([x, y]);
            };
            box(300, 300, 200);
            try { item('Fill').property('ADBE Vector Fill Color').setValue([1, 1, 1, 1]); } catch (eC) {}
            fxGroup(S).addProperty('CC Page Turn');
            var e = fxGroup(S).property(1);
            V = app.project.items.addComp('Check curl view', 400, 400, 1, 1, fps);
            var VL = V.layers.add(c);
            try { VL.name = 'Curl Case'; } catch (e0) {}
            var PV = checkProbe(V);
            var par = function (ef, mn, i, want) { return fxParam(ef, [mn, i], want); };
            var set = function (ef, mode, x, y) {
                par(ef, 'CC Page Turn-0001', 1, 'n').setValue(mode);
                par(ef, 'CC Page Turn-0002', 2, 'p').setValue([x, y]);
            };
            var looks = function (spots) {
                var s = [];
                for (var j = 0; j < spots.length; j++) { s.push(vtxt(probeInk(PV, 'Curl Case', spots[j], [6, 6], 0))); }
                return s.join(' ');
            };
            try {
                par(e, 'CC Page Turn-0004', 4, 'n').setValue(20);
                par(e, 'CC Page Turn-0006', 6, 'n').setValue(1);
                par(e, 'CC Page Turn-0008', 8, 'n').setValue(100);
                par(e, 'CC Page Turn-0009', 9, 'c').setValue([1, 0, 0, 1]);
            } catch (eS) { out.push('set-up ERR ' + eS); }
            // the corner where it is, pulled in, pulled past the middle, then far outside the frame to the left
            // and to the top left (followed, held at the frame's edge, or ignored)
            var FOLDS = [[400, 400], [300, 300], [200, 200], [-600, 400], [-200, -200]];
            for (k = 0; k < FOLDS.length; k++) {
                try { set(e, 5, FOLDS[k][0], FOLDS[k][1]); out.push(FOLDS[k].join(',') + ': ' + looks(SPOTS)); } catch (e1) { out.push(FOLDS[k].join(',') + ' ERR ' + e1); }
            }
            // the Classic UI control (Controls 1) at the same point
            try { set(e, 1, 300, 300); out.push('classic 300,300: ' + looks(SPOTS)); } catch (e2) { out.push('classic ERR ' + e2); }
            // a 100 px square at 150,150, the fold at its middle: folded at 185,185 if the page is the box of the
            // content, left whole if it is the frame
            try { box(150, 150, 100); set(e, 5, 150, 150); out.push('100 px square at 150,150, fold 150,150: ' + looks([[185, 185], [120, 120]])); } catch (e3) { out.push('small square ERR ' + e3); }
            // the same square moved onto the frame's corner by a Transform before the turn: how Page Curl
            // turns a text or a shape since 2.1.3
            try {
                fxGroup(S).addProperty('ADBE Geometry2').moveTo(1);
                var mv = fxGroup(S).property(1);
                e = fxGroup(S).property(2);
                par(mv, 'ADBE Geometry2-0001', 1, 'p').setValue([200, 200]);
                par(mv, 'ADBE Geometry2-0002', 2, 'p').setValue([400, 400]);
                set(e, 5, 350, 350);
                out.push('moved onto the corner, fold 350,350: ' + looks([[385, 385], [330, 330]]));
            } catch (e4) { out.push('moved ERR ' + e4); }
            // a solid (a raster layer: the page is the layer), as a control
            try {
                S.enabled = false;
                var D = c.layers.addSolid([1, 1, 1], 'Check Curl Solid', 200, 200, 1, 1);
                tr(D).property('ADBE Position').setValue([300, 300]);
                var eD = fxGroup(D).addProperty('CC Page Turn');
                par(eD, 'CC Page Turn-0004', 4, 'n').setValue(20);
                par(eD, 'CC Page Turn-0008', 8, 'n').setValue(100);
                par(eD, 'CC Page Turn-0009', 9, 'c').setValue([1, 0, 0, 1]);
                set(eD, 5, 100, 100);
                out.push('solid, fold 100,100 of its 200: ' + looks(SPOTS));
            } catch (e5) { out.push('solid ERR ' + e5); }
        } catch (e) { out.push('ERR ' + e); }
        try { if (V) { V.remove(); } } catch (e6) {}
        try { if (c) { c.remove(); } } catch (e7) {}
        return 'page curl (CC Page Turn, bottom right, on a white 200 px square shape in the lower right of a 400 x 400 frame, back red; ink at ' +
            '370,370 300,300 230,230 150,150 100,300): ' + out.join(' | ');
    }

    // ---------------- the strip: the case at three moments, with the probes ----------------
    function chkLabel(V, s, pos, size, centre) {
        var L = V.layers.addText(s);
        try {
            var P = L.property('ADBE Text Properties').property('ADBE Text Document'), td = P.value;
            td.fontSize = size;
            try { td.font = 'ArialMT'; } catch (eF) {}
            try { td.applyFill = true; td.applyStroke = false; } catch (eA) {}
            td.fillColor = [0.93, 0.9, 1];
            td.justification = centre ? ParagraphJustification.CENTER_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY;
            P.setValue(td);
        } catch (e) {}
        try { tr(L).property('ADBE Position').setValue(pos); } catch (e2) {}
        return L;
    }
    function chkSetText(L, s) {
        try { var P = L.property('ADBE Text Properties').property('ADBE Text Document'), td = P.value; td.text = s; P.setValue(td); } catch (e) {}
    }
    function chkStrip(c, tag, shots, bin, light) {
        var W = c.width, H = c.height, LONG = 440, fw, fh, k;
        if (W >= H) { fw = LONG; fh = Math.max(2, Math.round(LONG * H / W)); } else { fh = LONG; fw = Math.max(2, Math.round(LONG * W / H)); }
        var gap = 10, band = 46, foot = 30, SW = 3 * fw + 4 * gap, SH = band + fh + foot;
        var V = app.project.items.addComp('Check ' + tag + ' view', SW, SH, 1, 1, c.frameRate);
        try { V.comment = 'saasflow:check'; V.time = 0; if (bin) { V.parentFolder = bin; } } catch (e0) {}
        V.layers.addSolid([0.04, 0.03, 0.08], 'Check BG', SW, SH, 1);
        var sc = fh / H * 100;
        for (k = 0; k < 3; k++) {
            var x = gap + fw / 2 + k * (fw + gap), y = band + fh / 2;
            var cell = V.layers.addSolid(light ? CHECK_BG_LIGHT : CHECK_BG, 'Cell ' + (k + 1), fw, fh, 1);
            try { tr(cell).property('ADBE Position').setValue([x, y]); } catch (e1) {}
            var L = V.layers.add(c);
            try { L.name = 'Case ' + (k + 1); L.startTime = -chkFrame(shots[k], c.frameRate); } catch (e2) {}
            try { tr(L).property('ADBE Scale').setValue([sc, sc]); tr(L).property('ADBE Position').setValue([x, y]); } catch (e3) {}
            chkLabel(V, chkR(shots[k]) + ' s', [x, band + fh + 21], 17, true);
        }
        var title = chkLabel(V, tag, [gap, 31], 21, false);
        return { V: V, PV: checkProbe(V), title: title };
    }

    // what a rig is driven by and what it drives, read at the case's moments, where the picture alone does not
    // tell: Audio React (the analysed loudness and the scale it gives), Auto Duck (the music's mixer level: the
    // dB line reads Audio Levels, which the duck leaves alone), Copy Rigs (each card's glow: 2.1.1's picture
    // showed the first card, the one copied from, without any)
    function chkDriveDiag(id, c, S, shots) {
        var out = [], k, i, v, a = [];
        var at = function (P, t) { try { var x = P.valueAtTime(t, false); return (x instanceof Array) ? x[0] : x; } catch (e) { return null; } };
        var r = function (x) { return (x === null || x === undefined) ? '?' : chkR(x); };
        if (id === 'audioReact' && S.target) {
            var d = TOOLS.audioReact, e = findFx(S.target, d.prefix + 'Amplitude'), lo = findFx(S.target, d.prefix + 'Loudest'), N = null, pk = null, sl = null;
            try { var ix = e ? e.property(1).value : 0; if (ix > 0) { N = c.layer(ix); } } catch (e0) { N = null; }
            try { pk = lo ? lo.property(1).value : null; } catch (e1) { pk = null; }
            try { sl = N ? findFx(N, 'Both Channels').property(1) : null; } catch (e2) { sl = null; }
            for (k = 0; k < shots.length; k++) {
                v = sl ? at(sl, shots[k]) : null;
                a.push(chkSec(shots[k]) + ' ' + r(v) + ((v !== null && pk) ? ' (' + Math.round(v / pk * 100) + '%)' : '') + ' scale ' + r(at(tr(S.target).property('ADBE Scale'), shots[k])));
            }
            out.push('loudness (Loudest ' + r(pk) + ') and the scale it gives: ' + a.join(' | ') + (N ? '' : ' | NO ANALYSIS LAYER'));
        }
        if (id === 'autoDuck') {
            for (i = 0; i < S.sounds.length; i++) {
                var g = fxGroup(S.sounds[i]), P = null;
                for (k = 1; g && k <= g.numProperties && !P; k++) { if (g.property(k).matchName === A_SM) { P = fxParam(g.property(k), SM_P.ll, 'n'); } }
                if (!P) { continue; }
                a = [];
                for (k = 0; k < shots.length; k++) { a.push(chkSec(shots[k]) + ' ' + r(at(P, shots[k]))); }
                out.push('"' + S.sounds[i].name + '" mixer left level ' + a.join(' '));
            }
        }
        if (id === 'copyRig' && S.cards) {
            for (i = 0; i < S.cards.length; i++) {
                var L = S.cards[i], h = findFx(L, HDR + 'Glow'), p1 = findFx(L, 'Glow - Pass 1'), s = '"' + L.name + '" ';
                if (!h) { a.push(s + 'no glow'); continue; }
                try { s += 'on ' + (h.property(1).value ? 1 : 0); } catch (e3) { s += 'on ?'; }
                if (p1) {
                    try { s += (p1.enabled === false ? ' PASS 1 OFF' : '') + ' radius ' + r(at(fxParam(p1, ['ADBE Glo2-0003', 3], 'n'), shots[1])) + ' intensity ' + r(at(fxParam(p1, ['ADBE Glo2-0004', 4], 'n'), shots[1])) +
                        ' composite ' + r(at(fxParam(p1, ['ADBE Glo2-0005', 5], 'n'), shots[1])); } catch (e4) { s += ' pass 1 ERR ' + e4; }
                } else { s += ' NO PASS 1'; }
                a.push(s);
            }
            out.push('glow @' + shots[1] + 's: ' + a.join('; '));
        }
        return out;
    }

    // ---------------- one case ----------------
    // the settings a tool runs with: the panel's (its defaults as it sends them), else the tool's own defaults,
    // then the check's own
    function chkParams(def, given, id, S, f, fps) {
        var o = {}, k, x = CHECK_PARAMS[id] || {};
        if (given && typeof given === 'object') { for (k in given) { if (given.hasOwnProperty(k)) { o[k] = given[k]; } } }
        else if (def && def.controls) { o = chkPx(def, withDefaults(def, {}), f || 1); }
        for (k in x) { if (x.hasOwnProperty(k)) { o[k] = x[k]; } }
        x = CHECK_FALLBACK[id] || {};
        for (k in x) { if (x.hasOwnProperty(k) && (o[k] === undefined || o[k] === null || o[k] === '')) { o[k] = x[k]; } }
        if (id === 'lookLibrary' && S.look) { o.file = S.look; }
        // offsets in frames: 4 frames at 100 fps is 0.04 s, which no picture shows (self check 11). A quarter of a
        // second, in frames of this comp
        var q = Math.max(4, Math.round((fps || 30) * 0.25));
        if (id === 'staggerKeys') { o.offset = q; }
        if (id === 'randomKeys') { o.time = q; }
        // a built-in sound: its file in the extension's folder (the panel sends the file of the sound you picked)
        if (CHECK_PARAMS[id] && CHECK_PARAMS[id].rel) { o.file = chkExt() ? chkExt() + '/' + CHECK_PARAMS[id].rel : ''; }
        return o;
    }
    // the tool's sizes in pixels for a comp of this size, as the panel sends them (set for a comp 1080 pixels on
    // its short side; f = short side / 1080)
    function chkPx(def, o, f) {
        var i, c, r, st;
        if (f === 1) { return o; }
        for (i = 0; i < def.controls.length; i++) {
            c = def.controls[i]; r = c[3];
            if (c[1] !== 'sl' || !r || r.unit !== 'px' || typeof o[c[0]] !== 'number') { continue; }
            st = r.step || 1;
            o[c[0]] = Math.round(o[c[0]] * f / st) * st;
        }
        return o;
    }
    function chkApplyTool(tid, c, sel) {
        var d = TOOLS[tid];
        if (!d) { return fail('unknownTool'); }
        try { return d.apply({ comp: c, sel: sel }, withDefaults(d, CHECK_PARAMS[tid] || {})); } catch (e) { return fail('error', String(e)); }
    }
    // what a tool needs in place before it runs (a rig to key, rigs to copy, reorder or clear, a saved look)
    function chkPrep(id, c, S) {
        var r = null, what = '';
        if (id === 'gridKey') { what = 'Grid Builder'; r = chkApplyTool('gridBuilder', c, S.sel); }
        else if (id === 'carouselKey') { what = 'Carousel'; r = chkApplyTool('carousel', c, S.sel); }
        else if (id === 'copyRig') { what = 'Glow on Card 1'; r = chkApplyTool('glow', c, [S.sel[0]]); }
        else if (id === 'effectOrder' || id === 'cleanup') {
            what = 'Glow and Shadow';
            r = chkApplyTool('glow', c, S.sel);
            if (r && r.ok) { r = chkApplyTool('shadow', c, S.sel); }
        } else if (id === 'beatPulse') {
            // the pulse follows beat markers: Beat Markers puts them on the sound first
            what = 'Beat Markers on the sound';
            r = S.sounds.length ? chkApplyTool('beatMarkers', c, [S.sounds[0]]) : { ok: false, code: 'noSound' };
        } else if (id === 'lookLibrary') {
            what = 'a look saved from a glowing text';
            var Ls = checkText(c, 'Look source', 'Look', [c.width * 0.5, c.height * 0.3]);
            r = chkApplyTool('glow', c, [Ls]);
            if (r && r.ok) {
                r = lookQuery({ comp: c, sel: [Ls] }, { op: 'save', name: 'SaaSFlow Check Look', force: true });
                if (r && r.ok) { S.look = r.file; }
            }
        } else { return ''; }
        selectOnly(c, S.sel);
        return (r && r.ok) ? 'set up: ' + what : 'SET-UP FAILED (' + what + '): ' + (r ? r.code + ' ' + (r.msg || '') : '?');
    }
    // after the measurements: background analyses stopped, files the check made removed again
    function chkPost(id, c, S, res) {
        var out = [], i, k;
        if (id === 'cameraTrack' || id === 'stabilize') {
            var g = S.footage ? fxGroup(S.footage) : null;
            for (k = g ? g.numProperties : 0; k >= 1; k--) {
                var e = g.property(k);
                if (idxOf(CAM_TRACKER, e.matchName) >= 0 || idxOf(WARP, e.matchName) >= 0) { out.push(shortFx(e.name) + ' removed again (its analysis needs real footage)'); try { e.remove(); } catch (e0) {} }
            }
        }
        if (id === 'quickRender') {
            var rq = app.project.renderQueue, n = 0;
            try { for (i = rq.numItems; i >= 1; i--) { var it = rq.item(i); if (it.comp && it.comp.id === c.id) { it.remove(); n++; } } } catch (e1) {}
            out.push('render queue items for the test comp: ' + n + ' (removed again)');
        }
        if ((id === 'saveFrame' || id === 'mogrtExport') && res && res.path) {
            var f = new File(res.path), there = chkWaitFile(f, id === 'mogrtExport' ? 3000 : 1500);
            out.push('file ' + (there ? 'written' : 'NOT FOUND') + ': ' + fileName(f) + (there ? ' (deleted again)' : ''));
            try { if (there) { f.remove(); } } catch (e2) {}
        }
        if (id === 'lookLibrary' && S.look) { try { new File(S.look).remove(); } catch (e3) {} }
        return out;
    }
    // keys of the transform properties of a layer: 'Position 0.5 2 3.5' (and whether an expression drives it)
    function chkKeysOf(L) {
        var out = [], g = null, i, k;
        try { g = tr(L); } catch (e0) { return out; }
        for (i = 1; g && i <= g.numProperties; i++) {
            var P = g.property(i), n = 0, ex = '';
            try { n = P.numKeys; } catch (e1) { n = 0; }
            try { ex = P.expressionEnabled && P.expression ? ' +expr' : ''; } catch (e2) { ex = ''; }
            if (!n && !ex) { continue; }
            var ts = [];
            for (k = 1; k <= n && k <= 12; k++) { ts.push(Math.round(P.keyTime(k) * 100) / 100); }
            out.push(P.name + (n ? ' ' + ts.join(' ') + (n > 12 ? ' ..(' + n + ')' : '') : '') + ex);
        }
        return out;
    }
    function chkLayerNames(c, from) {
        var out = [], i;
        for (i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i), seen = false, k;
            for (k = 0; k < from.length; k++) { if (from[k] === L.id) { seen = true; break; } }
            if (!seen) { out.push(L.name); }
        }
        return out;
    }
    function chkLayerIds(c) { var o = [], i; for (i = 1; i <= c.numLayers; i++) { try { o.push(c.layer(i).id); } catch (e) { o.push(i); } } return o; }
    function chkSame(a, b) {
        if (!a || !b || a.length !== b.length) { return false; }
        for (var i = 0; i < a.length; i++) { if (!a[i] || !b[i] || Math.abs(a[i][0] - b[i][0]) > 0.6 || Math.abs(a[i][1] - b[i][1]) > 0.6) { return false; } }
        return true;
    }
    function chkCase(run, p) {
        var id = String(p.id || ''), n = Math.round(num(p.n, 0)), def = id === 'plain' ? null : (TOOLS.hasOwnProperty(id) ? TOOLS[id] : null);
        var tag = chkPad(n) + ' ' + id, nm = String(p.name || (def ? def.title : 'plain text')), head = '[' + tag + '] ' + nm + (p.sec ? ' | ' + p.sec : ''), lines = [];
        var out = { ok: true, id: id, n: n, status: 'ok', lines: lines, strip: '' };
        if (id !== 'plain' && !def) { out.status = 'fail'; lines.push(head + ' | NOT A TOOL OF THIS VERSION'); chkAppend(run, lines); return out; }
        if (CHECK_SKIP[id]) { out.status = 'skip'; lines.push(head + ' | skipped: ' + CHECK_SKIP[id]); chkAppend(run, lines); return out; }
        var t0 = new Date().getTime(), W = run.W, H = run.H, fps = run.fps, bin = run.bin ? chkItem(run.bin) : null, i, k;
        var kind = chkKind(id, p.need, p.sec), shots = CHECK_SHOTS_FOR[id] || CHECK_SHOTS_KIND[kind] || CHECK_SHOTS, before = chkItemIds();
        var c = app.project.items.addComp('Check ' + tag, W, H, 1, CHECK_LEN, fps), cid = c.id;
        try { c.comment = 'saasflow:check'; c.time = 0; if (bin) { c.parentFolder = bin; } } catch (e0) {}
        var S = chkScene(c, kind, bin, id), notes = S.notes, warn = [], res = { ok: true }, errs = [], made1 = 'layers ?', detail = [], ink = [], step = 'setting up';
        if (S.viewer) { out.viewer = true; }
        // a menu command acts on the comp in the viewer: this one, or the tool is not run
        var skip = '';
        if (def && CHECK_VIEWER[id]) {
            try { c.openInViewer(); } catch (eV) {}
            var ac = activeComp();
            if (!ac || ac.id !== c.id) { skip = 'After Effects did not make the test comp the active comp, and this tool works on the active comp'; }
            else { out.viewer = true; }
        }
        var prep = (def && !skip) ? chkPrep(id, c, S) : '';
        if (prep) { notes.push(prep); }
        var ids0 = chkLayerIds(c), fx0 = S.target ? chkFxNames(S.target) : [], prm = def ? chkParams(def, p.p, id, S, Math.min(W, H) / 1080, c.frameRate) : {};
        if (def && !skip) {
            var w0 = lastWarn.length, names = chkNames(S);
            chkSelKeys(S);
            var ctx = { comp: c, sel: S.sel };
            exprLog = [];
            try {
                res = def.apply(ctx, prm);
                if (res && res.ok) { mbAfterApply(def, ctx, prm); afterRigChange(def, ctx); }
            } catch (eA) { res = { ok: false, code: 'error', msg: String(eA) + (eA && eA.line ? ' (line ' + eA.line + ')' : '') }; }
            exprLog = [];
            warn = uniq(lastWarn.slice(w0));
            // what the tool's work replaced is found again: the comp by its id, the layers by their names
            if (!chkAlive(c)) { c = chkItem(cid); notes.push('the test comp was replaced by the tool\'s work (found again by its id)'); }
            if (c) { chkRefind(c, S, names); }
        }
        if (skip) { out.status = 'skip'; }
        else if (!res || !res.ok) { out.status = 'fail'; }
        if (!c) {
            out.status = 'fail';
            lines.push(head + ' | ' + kind + ' | FAIL' + (res && !res.ok ? ' ' + res.code : '') + ' | the test comp is gone after the tool ran');
            if (notes.length) { lines.push('  note: ' + notes.join(' | ')); }
            chkAppend(run, lines);
            return out;
        }
        try {
            step = 'listing what the tool made';
            var newL = chkLayerNames(c, ids0), fx1 = S.target ? chkFxNames(S.target) : [], addFx = [];
            for (i = fx0.length; i < fx1.length; i++) { addFx.push(shortFx(fx1[i])); }
            made1 = 'layers ' + c.numLayers + (newL.length ? ' (+' + newL.length + ': ' + newL.slice(0, 6).join(', ') + (newL.length > 6 ? ', ..' : '') + ')' : '');
            if (addFx.length) { detail.push('effects +' + addFx.length + ': ' + addFx.slice(0, 8).join(', ') + (addFx.length > 8 ? ', ..' : '')); }
            if (kind === 'keys' || kind === 'keysMany' || kind === 'keysFast' || kind === 'exprText') {
                for (i = 0; i < S.sel.length && i < 3; i++) { var kk = chkKeysOf(S.sel[i]); if (kk.length) { detail.push('"' + S.sel[i].name + '" ' + kk.join('; ')); } }
            }
            // the sounds of the case and the ones the tool made (a tone, a sound from the library)
            for (k = 1; k <= c.numLayers; k++) {
                var D1 = c.layer(k);
                if (idxOf(ids0, D1.id) < 0 && hasAud(D1) && idxOf(S.sounds, D1) < 0) { S.sounds.push(D1); }
            }
            for (i = 0; i < S.sounds.length; i++) {
                var A = S.sounds[i], lv = [];
                for (k = 0; k < shots.length; k++) { try { lv.push(chkSec(shots[k]) + ' ' + chkR(A.property('ADBE Audio Group').property('ADBE Audio Levels').valueAtTime(shots[k], false)[0])); } catch (eL) {} }
                var afx = [], ga = chkFxNames(A), mk = 0;
                for (k = 0; k < ga.length; k++) { afx.push(shortFx(ga[k])); }
                try { mk = A.property('ADBE Marker').numKeys; } catch (eK) { mk = 0; }
                detail.push('"' + A.name + '" ' + chkR(A.inPoint) + '-' + chkR(A.outPoint) + 's' + (afx.length ? ' fx ' + afx.join(', ') : '') + (lv.length ? ' | dB ' + lv.join(' ') : '') + (mk ? ' | markers ' + mk : ''));
            }
            var dv = chkDriveDiag(id, c, S, shots);
            for (i = 0; i < dv.length; i++) { detail.push(dv[i]); }
            if (S.footage) {
                var tl = [], tn = trackCount(S.footage);
                for (k = 1; k <= tn; k++) { try { tl.push('"' + trackerAt(S.footage, k).name + '" ' + pointCount(S.footage, k) + (pointCount(S.footage, k) === 1 ? ' point' : ' points')); } catch (eK2) {} }
                detail.push('trackers on the footage: ' + (tl.length ? tl.join(', ') : 'none'));
            }
            // where the layers are (in the case comp)
            step = 'measuring where the layers are';
            var P0 = checkProbe(c);
            if (S.box && S.target) {
                var c0 = [S.box.cx, S.box.cy], mv = [], pos = [];
                for (k = 0; k < shots.length; k++) {
                    var ck = vnum(probeCentre(P0, S.target, shots[k]));
                    mv.push(chkSec(shots[k]) + ' ' + (ck ? chkR(ck[0] - c0[0]) + ',' + chkR(ck[1] - c0[1]) : '?'));
                }
                detail.push('text moves ' + mv.join(' '));
                for (k = 1; k <= c.numLayers && pos.length < 6; k++) {
                    var D = c.layer(k);
                    if (D === S.target || D.name === 'Check Probe' || isBackdrop(D) || D.nullLayer || audioOnly(D) || idxOf(newL, D.name) < 0) { continue; }
                    var cd = probeCentre(P0, D, shots[1]);
                    if (vnum(cd)) { pos.push('"' + D.name + '" ' + chkR(cd.v[0] - c0[0]) + ',' + chkR(cd.v[1] - c0[1])); }
                    else if (cd.err) { pos.push('"' + D.name + '" ERR ' + cd.err); }
                }
                if (pos.length) { detail.push('offsets @' + shots[1] + 's: ' + pos.join('; ')); }
            }
            if (S.cards) {
                var cs = [];
                for (k = 0; k < S.cards.length; k++) {
                    var cc = vnum(probeCentre(P0, S.cards[k], shots[1]));
                    cs.push(cc ? Math.round(cc[0] / W * 100) + '%,' + Math.round(cc[1] / H * 100) + '%' : '?');
                }
                detail.push('cards @' + shots[1] + 's ' + cs.join(' '));
            }
            // the picture and the ink
            if (!CHECK_NOPIC[kind] && !skip) {
                step = 'drawing the picture';
                var SP = chkStrip(c, tag, shots, bin, CHECK_LIGHT[id]), V = SP.V, PV = SP.PV, whole = [], wn = [];
                var at = function (j, ctr, rad) { return probeInk(PV, 'Case ' + (j + 1), ctr, rad, 0); };
                step = 'measuring the picture';
                for (k = 0; k < 3; k++) { var wk = at(k, [W / 2, H / 2], [W / 2, H / 2]); whole.push(chkSec(shots[k]) + ' ' + vtxt(wk)); wn.push(vnum(wk)); }
                if (S.box && CHECK_BOX[kind]) {
                    var b = S.box, m = Math.max(Math.min(W, H) * 0.0108, 6), bx = [], bn = [];
                    for (k = 0; k < 3; k++) { var bk = at(k, [b.cx, b.cy], [b.hw, b.hh]); bx.push(chkSec(shots[k]) + ' ' + vtxt(bk)); bn.push(vnum(bk)); }
                    ink.push('ink box ' + bx.join(' ') + ' | whole ' + whole.join(' '));
                    var belR = at(1, [b.cx, b.cy + b.h * 1.05], [b.hw, b.hh]);
                    ink.push('  ring L ' + vtxt(at(1, [b.cx - b.hw - m, b.cy], [m / 2, b.hh])) + ' R ' + vtxt(at(1, [b.cx + b.hw + m, b.cy], [m / 2, b.hh])) + ' T ' + vtxt(at(1, [b.cx, b.cy - b.hh - m], [b.hw, m / 2])) +
                        ' | below ' + vtxt(belR) + ' | far ' + vtxt(at(1, [W / 2, H * 0.12], [W * 0.4, H * 0.08])));
                    // the box in quarters at the middle moment: a wave or a bend moves ink inside the box without
                    // changing how much there is (Waves was "the same as the plain text" in self check 10, and so
                    // was Reflection, its copy below the box)
                    var quads = function () {
                        var q = [], qx, qy;
                        for (qy = -1; qy <= 1; qy += 2) { for (qx = -1; qx <= 1; qx += 2) { q.push(vnum(at(1, [b.cx + qx * b.hw / 2, b.cy + qy * b.hh / 2], [b.hw / 2, b.hh / 2]))); } }
                        return q;
                    };
                    if (id === 'plain') { out.base = { box: bn, whole: wn, below: [vnum(belR)], quads: quads() }; }
                    else if (run.base && kind === 'text' && !CHECK_TXT_FOR[id] && !CHECK_FILL_FOR[id] && chkSame(bn, run.base.box) && chkSame(wn, run.base.whole) &&
                        chkSame([vnum(belR)], run.base.below) && chkSame(quads(), run.base.quads)) { notes.push('looks the same as the plain text at all three moments'); }
                    var hid = true;
                    for (k = 0; k < 3; k++) { if (!bn[k] || bn[k][0] > 0.5 || !wn[k] || wn[k][0] > 0.5) { hid = false; } }
                    if (hid) { notes.push('NOTHING SHOWS: the text is gone at all three moments'); }
                    // the looks that follow a layer, taken apart
                    var one = function () { return at(1, [b.cx, b.cy], [b.hw, b.hh]); };
                    if (id === 'liquidGlass') { ink.push('  ' + checkGlassDiag(c, one)); }
                    if (id === 'proGradient') {
                        ink.push('  box with one effect off: ' + checkFxDiag(S.target, one));
                        // the radiance (0 by default) turned up: light round the text, not a dark ring
                        ink.push('  ' + checkWith(S.target, def, { 'Radiance': 60 }, function () {
                            return 'box ' + vtxt(one()) + ' | ring L ' + vtxt(at(1, [b.cx - b.hw - m, b.cy], [m / 2, b.hh])) +
                                ' R ' + vtxt(at(1, [b.cx + b.hw + m, b.cy], [m / 2, b.hh])) + ' T ' + vtxt(at(1, [b.cx, b.cy - b.hh - m], [b.hw, m / 2]));
                        }));
                    }
                    if (id === 'lightRays') { ink.push('  above the text with one effect off: ' + checkFxDiag(S.target, function () { return at(1, [b.cx, b.cy - b.hh - b.h], [b.hw, b.h]); })); }
                    if (id === 'reflection' || id === 'waterReflect' || id === 'castShadow') {
                        // just under the edge it is flipped about, where the copy is strongest
                        ink.push('  copy under the text: ' + checkFlipDiag(c, S.target, function () { return at(1, [b.cx, b.cy + b.hh + b.h * 0.3], [b.hw, b.h * 0.3]); }, shots[1]));
                    }
                    if (id === 'castShadow') {
                        // which way it leans: past the text's left and right ends, in the shadow's band
                        var bw = b.h * 0.25, by = b.cy + b.hh + b.h * 0.3, bh = b.h * 0.3;
                        ink.push('  shadow past the ends: L ' + vtxt(at(1, [b.cx - b.hw - bw, by], [bw, bh])) + ' R ' + vtxt(at(1, [b.cx + b.hw + bw, by], [bw, bh])));
                    }
                } else {
                    // on a stage the whole frame is opaque: where the text sits shows a shake or a camera move
                    if (S.box && CHECK_STAGE[kind]) {
                        var sb = [];
                        for (k = 0; k < 3; k++) { sb.push(chkSec(shots[k]) + ' ' + vtxt(at(k, [S.box.cx, S.box.cy], [S.box.hw, S.box.hh]))); }
                        ink.push('ink where the text was ' + sb.join(' '));
                    }
                    // the frame in nine parts at the middle moment
                    var gr = [], gn = [], r3, c3;
                    for (r3 = 0; r3 < 3; r3++) {
                        var row = [];
                        for (c3 = 0; c3 < 3; c3++) { var g3 = at(1, [W * (c3 + 0.5) / 3, H * (r3 + 0.5) / 3], [W / 6, H / 6]); row.push(vtxt(g3)); gn.push(vnum(g3)); }
                        gr.push(row.join(' '));
                    }
                    ink.push('ink whole ' + whole.join(' ') + ' | nine parts @' + shots[1] + 's: ' + gr.join(' / '));
                    // nothing at all: no cover and no colour anywhere (sampleImage gives the colour unmultiplied, so
                    // a small thing in a big frame reads as alpha 0.0 but with its colour, as 2.1.0's loader did)
                    var blank = true, all9 = wn.concat(gn);
                    for (k = 0; k < all9.length; k++) { if (!all9[k] || all9[k][0] >= 0.05 || all9[k][1] >= 0.5) { blank = false; } }
                    if (blank && kind === 'empty') { notes.push('NOTHING SHOWS: the frame is empty at all three moments'); }
                }
                // the expressions, once After Effects has drawn the case (a text selector is worked out as it draws)
                step = 'reading the expressions';
                errs = checkExprs(c, CHECK_TIMES);
                if (errs.length) { out.status = 'fail'; }
                if (out.status === 'ok' && (warn.length || /NOTHING SHOWS|FAILED/.test(notes.join(' ')))) { out.status = 'warn'; }
                chkSetText(SP.title, tag + '   ' + nm + '   ' + out.status.toUpperCase() + (res && !res.ok ? ' ' + res.code : ''));
                step = 'saving the picture';
                if (run.dir && V.saveFrameToPng) {
                    var f = new File(run.dir + '/tools/' + tag + '.png');
                    try { V.saveFrameToPng(0, f); } catch (eS) { notes.push('picture: ' + eS); }
                    if (chkWaitFile(f, 1500)) { out.strip = f.fsName; } else { out.strip = f.fsName; notes.push('picture not written yet'); }
                }
            } else {
                step = 'reading the expressions';
                errs = checkExprs(c, CHECK_TIMES);
                if (errs.length) { out.status = 'fail'; }
                if (out.status === 'ok' && (warn.length || /FAILED/.test(notes.join(' ')))) { out.status = 'warn'; }
            }
        } catch (eM) {
            // the case's line is written all the same, with what the check got to
            out.status = 'fail';
            notes.push('CHECK ERROR while ' + step + ': ' + eM + (eM && eM.line ? ' (line ' + eM.line + ')' : ''));
        }
        try { notes = notes.concat(chkPost(id, c, S, res)); } catch (eP) { notes.push('clean-up: ' + eP); }
        try { chkTidy(before, bin); } catch (eT) {}
        var ms = new Date().getTime() - t0;
        lines.push(head + ' | ' + kind + ' | ' + out.status.toUpperCase() +
            (skip ? ': ' + skip : (res && !res.ok ? ' ' + res.code + (res.msg && res.msg !== res.code ? ' (' + res.msg + ')' : '') : '')) +
            (warn.length ? ' | warn ' + warn.join(',') : '') + ' | ' + chkR(ms / 1000) + 's | ' + made1);
        for (i = 0; i < detail.length; i++) { lines.push('  ' + detail[i]); }
        for (i = 0; i < ink.length; i++) { lines.push(/^  /.test(ink[i]) ? ink[i] : '  ' + ink[i]); }
        if (notes.length) { lines.push('  note: ' + notes.join(' | ')); }
        if (errs.length) { lines.push('  EXPRESSION ERRORS:\n    ' + errs.join('\n    ')); }
        if (!run.keep) { try { chkDrop(before); } catch (eD) {} }
        chkAppend(run, lines);
        out.ms = ms;
        return out;
    }

    // ---------------- the run ----------------
    function chkStart(p) {
        var src = activeComp(), W = 1080, H = 1920, fps = 30, note = '';
        if (p.ext) { extSet(p.ext); }
        if (src) { W = src.width; H = src.height; fps = src.frameRate; } else { note = ' (no comp open: a 1080x1920 test size)'; }
        if (p.size === 'half') { W = Math.max(2, Math.round(W / 4) * 2); H = Math.max(2, Math.round(H / 4) * 2); }
        var stamp = chkStamp(), root = checkDir(), D = null;
        if (root) { D = ensureDir(new Folder(root.fsName + '/' + stamp)); }
        if (D) { ensureDir(new Folder(D.fsName + '/tools')); ensureDir(new Folder(D.fsName + '/sheets')); }
        var top = projBin('SaaSFlow Check'), bin = top ? chkSubBin(top, 'Run ' + stamp) : null;
        var run = { v: 1, stamp: stamp, dir: D ? D.fsName : '', bin: bin ? bin.id : 0, W: W, H: H, fps: fps, keep: p.keep !== false, src: src ? src.id : 0, srcSig: src ? chkSig(src) : '', ext: chkExt() };
        var lines = [
            'SaaSFlow ' + VERSION + ' self check 12 | After Effects ' + app.version + ' | ' + ($.os || '') + ' | comp ' + W + 'x' + H + ' @' + chkR(fps) + note + (p.size === 'half' ? ' (half size)' : ''),
            'scope: ' + String(p.scope || 'core') + ', ' + Math.round(num(p.count, 0)) + ' tools | started ' + stamp + ' | built-in sounds: ' + (chkExt() ? 'found' : 'NOT FOUND (the extension folder is unknown)'),
            'ink = alpha%/brightness% of the rendered case (.3 1 3 = seconds): box = where the text sits, below = under it, ring = just outside it, far = top of the frame, whole = the whole frame',
            checkUnits(fps),
            checkGlowDiag(fps),
            checkCurlDiag(fps)
        ];
        chkAppend(run, lines);
        return { ok: true, run: run, lines: lines };
    }
    // a contact sheet: the strips of a group (PNG files, imported) in a grid, saved as one PNG
    function chkSheet(run, p) {
        var items = p.items || [], title = String(p.title || 'Check'), k = Math.round(num(p.n, 1)), i;
        var bin = run.bin ? chkItem(run.bin) : null, sub = bin ? chkSubBin(bin, 'Strips') : null, foot = [];
        for (i = 0; i < items.length; i++) {
            if (!items[i] || !items[i].file) { continue; }
            var f = new File(String(items[i].file)), it = null;
            if (!f.exists) { continue; }
            try { it = app.project.importFile(new ImportOptions(f)); } catch (e0) { it = null; }
            if (!it) { continue; }
            try { if (sub) { it.parentFolder = sub; } } catch (e1) {}
            foot.push(it);
        }
        if (!foot.length) { return { ok: true, file: '', n: 0 }; }
        var sw = foot[0].width, sh = foot[0].height, cols = sw <= 1000 ? 3 : (sw <= 1500 ? 2 : 1), gap = 16, band = 70;
        var s = Math.min(1, (1800 - (cols + 1) * gap) / (cols * sw)), cw = Math.round(sw * s), chh = Math.round(sh * s);
        var rows = Math.ceil(foot.length / cols), SW = cols * cw + (cols + 1) * gap, SH = band + rows * (chh + gap);
        var V = app.project.items.addComp('Check sheet ' + chkPad(k, 2) + ' ' + title, SW, SH, 1, 1, run.fps);
        try { V.comment = 'saasflow:check'; if (bin) { V.parentFolder = bin; } } catch (e2) {}
        V.layers.addSolid([0.03, 0.02, 0.06], 'Sheet BG', SW, SH, 1);
        for (i = 0; i < foot.length; i++) {
            var L = V.layers.add(foot[i]), cx = gap + cw / 2 + (i % cols) * (cw + gap), cy = band + chh / 2 + Math.floor(i / cols) * (chh + gap);
            try { tr(L).property('ADBE Scale').setValue([s * 100, s * 100]); tr(L).property('ADBE Position').setValue([cx, cy]); } catch (e3) {}
        }
        chkLabel(V, 'SaaSFlow ' + VERSION + ' check  -  ' + title + '  -  ' + run.W + 'x' + run.H + '  -  ' + run.stamp, [gap, 46], 30, false);
        var out = { ok: true, file: '', n: foot.length };
        if (run.dir && V.saveFrameToPng) {
            var g = new File(run.dir + '/sheets/' + chkPad(k, 2) + ' ' + fileSafe(title, 'Check') + '.png');
            try { V.saveFrameToPng(0, g); out.file = g.fsName; } catch (e4) { out.err = String(e4); }
        }
        if (!run.keep) {
            try { V.remove(); } catch (e5) {}
            for (i = foot.length - 1; i >= 0; i--) { try { foot[i].remove(); } catch (e6) {} }
        }
        return out;
    }
    // what the comp you had open holds (its layers, their names and keys): the check must leave it as it was
    function chkSig(c) {
        var s = [], i;
        try { for (i = 1; i <= c.numLayers; i++) { var L = c.layer(i); s.push(L.name + ':' + chkFxNames(L).length + ':' + chkKeysOf(L).join(',')); } } catch (e) { return '?'; }
        // kept short: the run (and this) goes to After Effects with every case
        var t = s.join('|'), h = 5381;
        for (i = 0; i < t.length; i++) { h = (h * 33 + t.charCodeAt(i)) % 2147483647; }
        return c.numLayers + ':' + h;
    }
    function chkFinish(run, p) {
        var lines = [], i, S0 = run.src ? chkItem(run.src) : null;
        for (i = 0; p.lines && i < p.lines.length; i++) { lines.push(String(p.lines[i])); }
        // a case opened its comp in the viewer: yours goes back there
        if (p.viewer && S0) { try { S0.openInViewer(); } catch (e0) {} }
        var guard = '';
        if (run.src) {
            if (!S0) { guard = 'YOUR COMP: not found any more'; }
            else if (run.srcSig && chkSig(S0) !== run.srcSig) { guard = 'YOUR COMP CHANGED during the check: "' + S0.name + '" (' + S0.numLayers + ' layers now)'; }
            else { guard = 'your comp "' + S0.name + '": left as it was (' + S0.numLayers + ' layers)'; }
            lines.push(guard);
        }
        chkAppend(run, lines);
        if (!run.keep) { chkPrune(run); }
        return { ok: true, dir: run.dir, report: run.dir ? run.dir + '/report.txt' : '', guard: guard };
    }
    // the test comps of every run (the 'SaaSFlow Check' bin and what is in it)
    function chkClean() {
        var P = app.project, top = null, i, n = 0, it;
        try { for (i = 1; i <= P.numItems; i++) { it = P.item(i); if (it instanceof FolderItem && it.name === 'SaaSFlow Check') { top = it; break; } } } catch (e0) {}
        if (!top) { return { ok: true, n: 0 }; }
        // comps first (they use the footage), then footage, then the folders deepest first
        var pass = [function (x) { return x instanceof CompItem; }, function (x) { return !(x instanceof FolderItem); }, function (x) { return x instanceof FolderItem; }];
        for (var k = 0; k < pass.length; k++) {
            for (i = P.numItems; i >= 1; i--) {
                try { it = P.item(i); } catch (e1) { continue; }
                if (it.id !== top.id && chkInside(it, top) && pass[k](it)) { try { it.remove(); n++; } catch (e2) {} }
            }
        }
        try { top.remove(); } catch (e3) {}
        return { ok: true, n: n };
    }
    function chkRun(p) {
        var r = p.run;
        if (!r || !r.W || !r.H || !r.fps) { return null; }
        return { v: 1, stamp: String(r.stamp || ''), dir: String(r.dir || ''), bin: Math.round(num(r.bin, 0)), W: Math.round(num(r.W, 1080)), H: Math.round(num(r.H, 1920)),
            fps: num(r.fps, 30), keep: r.keep !== false, src: Math.round(num(r.src, 0)), srcSig: String(r.srcSig || ''), base: r.base || null, ext: String(r.ext || '') };
    }
    // SaaSFlow.check(op): start | case | sheet | finish | clean | reveal
    function checkOp(p) {
        var op = String(p.op || ''), run = chkRun(p);
        if (op === 'start') { return chkStart(p); }
        if (op === 'clean') { return chkClean(); }
        if (op === 'reveal') {
            var D = new Folder(String(p.dir || ''));
            if (!p.dir || !D.exists) { return fail('folderMissing'); }
            try { D.execute(); } catch (e0) {}
            return { ok: true };
        }
        if (!run) { return fail('noRun'); }
        // the extension's folder for the built-in sounds, should the host have been loaded again since the start
        if (run.ext && !EXT_ROOT) { extSet(run.ext); }
        if (op === 'case') { return chkCase(run, p); }
        if (op === 'sheet') { return chkSheet(run, p); }
        if (op === 'finish') { return chkFinish(run, p); }
        return fail('unknownOp');
    }
    T({
        id: 'selfCheck', title: 'Self Check', prefix: 'Check - ', action: true,
        controls: [
            ['keep', 'cb', 'Keep Test Comps', null, true]
        ],
        // the quick check in one go (scripts; the panel runs the check tool by tool through SaaSFlow.check)
        apply: function (ctx, p) {
            var st = chkStart({ keep: !(p && p.keep === false), scope: 'core', count: CHECK_CORE.length, size: p && p.size });
            var run = st.run, lines = st.lines.slice(0), bad = 0, frames = 0, i;
            for (i = 0; i < CHECK_CORE.length; i++) {
                var id = CHECK_CORE[i], r = chkCase(run, { id: id, n: i, need: id === 'gridBuilder' ? 'two' : 'layers', sec: id === 'plain' ? '' : 'core' });
                lines = lines.concat(r.lines);
                if (r.status === 'fail') { bad++; }
                if (r.strip) { frames++; }
                if (r.base) { run.base = r.base; }
            }
            var sum = 'SUMMARY: ' + (CHECK_CORE.length - bad) + '/' + CHECK_CORE.length + ' cases without errors' + (frames ? ' | pictures: ' + run.dir : '');
            var fin = chkFinish(run, { lines: [sum] });
            lines.push(sum);
            if (fin.guard) { lines.push(fin.guard); }
            return ok(CHECK_CORE.length, { report: lines.join('\n'), msgKey: 'check.done', folder: frames ? run.dir : '' });
        },
        remove: function () {}
    });
