    // ==================================================================
    // TEXT 2.0: pro animators, reveals, word tools, highlights, Arabic type and timers
    // ==================================================================
    var ORDER5 = dd('Forward|Backward|From Center|From Edges|Random', 'forward|backward|center|edges|random');
    var ORDER_CODE = [
        'if (sfOrd == 2) { sfI = sfMax - sfI; }',
        'else if (sfOrd == 3) { sfI = Math.abs(sfI - sfMax / 2); sfMax = sfMax / 2; }',
        'else if (sfOrd == 4) { sfI = sfMax / 2 - Math.abs(sfI - sfMax / 2); sfMax = sfMax / 2; }',
        'else if (sfOrd == 5) { sfI = sfHash(textIndex * 7.31 + 3.7) * sfMax; }'].join('\n');
    // Order / Mode / Easing / Duration / Stagger / Start controls of a per-unit in/out rig
    function timingControls(mode, dur, stagger, order, ease) {
        return [['order', 'dd', 'Order', ORDER5, order || 'forward'],
            ['mode', 'dd', 'Mode', MODE, mode || 'in'],
            ['easing', 'dd', 'Easing', EASE, ease || 'smooth'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), dur || 0.6],
            ['stagger', 'sl', 'Stagger', rg(0, 0.5, 's', 0.005), stagger === undefined ? 0.04 : stagger],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]];
    }
    // selector code: sfAmt = 1 while a unit is away (before it comes in / after it goes out), 0 at rest;
    // sfAway = -1 in the out phase (rigs that leave on the other side), 1 otherwise
    function unitTiming(def) {
        var K = kx(def), R = kr(def);
        return [X_EASE, X_HASH,
            'var sfOrd = ' + R('Order') + ', sfMode = ' + R('Mode') + ', sfEz = ' + R('Easing') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.001), sfG = Math.max(' + K('Stagger') + ', 0);',
            'var sfI = textIndex - 1, sfMax = Math.max(textTotal - 1, 0);',
            ORDER_CODE,
            'var sfSpan = sfMax * sfG + sfD;',
            'var sfT0 = inPoint + ' + K('Start') + ', sfT1 = outPoint - sfSpan;',
            'var sfIn = 1 - sfE(clamp((time - sfT0 - sfI * sfG) / sfD, 0, 1), sfEz);',
            'var sfOut = sfEi(clamp((time - sfT1 - sfI * sfG) / sfD, 0, 1), sfEz);',
            'var sfAmt = 0, sfAway = 1;',
            'if (' + onX(def) + ') {',
            '  if (sfMode == 1) { sfAmt = sfIn; } else if (sfMode == 2) { sfAmt = sfOut; sfAway = -1; }',
            '  else if (time < sfT1) { sfAmt = sfIn; } else { sfAmt = sfOut; sfAway = -1; }',
            '}'].join('\n');
    }
    function selOut(v) { return 'var sfV = ' + v + ';\n[sfV, sfV, sfV];'; }
    // the text's font size (After Effects 17+), 100 when the expression engine cannot read it
    var X_FONT = 'var sfFs = 100;\ntry { sfFs = text.sourceText.style.fontSize; } catch (eFs) { sfFs = 100; }\nif (!(sfFs > 0)) { sfFs = 100; }';
    // update / read of the "Animate by" choice for every animator of a text rig
    function splitRW(def, parts) {
        def.update = function (L, p) {
            if (!p.hasOwnProperty('split')) { return; }
            for (var i = 0; i < parts.length; i++) { setBasedOn(L, animName(def, parts[i]), splitIndex(p.split)); }
        };
        def.read = function (L, out) { out.split = readBasedOn(L, animName(def, parts[0])); };
    }
    function metaDrop(L, key) {
        try { L.comment = String(L.comment).replace(new RegExp('(^|;)' + key + '=[^;]*'), '').replace(/^;/, ''); } catch (e) {}
    }
    function isOn(v) { return v === true || v === 1 || v === '1' || v === 'true'; }
    function alignCenter(L) {
        try { L.property('ADBE Text Properties').property('ADBE Text More Options').property('ADBE Text Anchor Point Align').setValue([0, -50]); } catch (e) {}
    }
    // a new centred text layer at the playhead (tools that can start from nothing)
    function newTextAt(c, str, name, size) {
        var L0 = c.layers.addText(str);
        L0.name = name;
        try {
            var sp = sourceTextProp(L0), td = sp.value;
            td.fontSize = Math.round(c.height / (size || 8));
            td.applyFill = true;
            td.fillColor = [1, 1, 1];
            td.justification = ParagraphJustification.CENTER_JUSTIFY;
            sp.setValue(td);
        } catch (e1) {}
        tr(L0).property('ADBE Position').setValue([c.width / 2, c.height / 2 + c.height / 24]);
        L0.inPoint = c.time;
        return L0;
    }
    function withText(ctx, L) {
        var o = {};
        for (var k in ctx) { if (ctx.hasOwnProperty(k)) { o[k] = ctx[k]; } }
        o.sel = [L];
        return o;
    }

    // ---------------- Text Animator Pro: every per-unit property, 3D letters and color ----------------
    function textPro3D(L, on) {
        if (on) {
            try { if (!L.threeDPerChar) { L.threeDPerChar = true; metaSet(L, 'sfPerChar', '1'); } return true; } catch (e) { return false; }
        }
        if (metaGet(L, 'sfPerChar') === '1') { try { L.threeDPerChar = false; } catch (e2) {} metaDrop(L, 'sfPerChar'); }
        return false;
    }
    function buildTextPro(L, p) {
        var d = TOOLS.textPro, K = kx(d), A = animName(d, 'Main'), C = animName(d, 'Color');
        var td = textPro3D(L, isOn(p.threeD));
        var props = ['ADBE Text Position 3D', 'ADBE Text Scale 3D', 'ADBE Text Rotation', 'ADBE Text Opacity', 'ADBE Text Blur',
            'ADBE Text Tracking Amount', 'ADBE Text Skew'];
        if (td) { props.push('ADBE Text Rotation X'); props.push('ADBE Text Rotation Y'); }
        var T0 = unitTiming(d), bo = splitIndex(p.split);
        addAnimator(L, A, props, bo, T0 + '\n' + selOut('sfAmt * 100'));
        setExpr(animProp(L, A, 'ADBE Text Position 3D'), '[' + K('Offset X') + ', ' + K('Offset Y') + ', ' + K('Offset Z') + '];');
        setExpr(animProp(L, A, 'ADBE Text Scale 3D'), 'var sfS = ' + K('Scale') + ';\n[sfS, sfS, ' + (td ? 'sfS' : '100') + '];');
        setExpr(animProp(L, A, 'ADBE Text Rotation'), K('Rotation') + ';');
        setExpr(animProp(L, A, 'ADBE Text Opacity'), 'clamp(' + K('Opacity') + ', 0, 100);');
        setExpr(animProp(L, A, 'ADBE Text Blur'), 'var sfB = Math.max(' + K('Blur') + ', 0);\n[sfB, sfB];');
        setExpr(animProp(L, A, 'ADBE Text Tracking Amount'), K('Tracking') + ';');
        setExpr(animProp(L, A, 'ADBE Text Skew'), K('Skew') + ';');
        if (td) {
            setExpr(animProp(L, A, 'ADBE Text Rotation X'), K('Rotate X') + ';');
            setExpr(animProp(L, A, 'ADBE Text Rotation Y'), K('Rotate Y') + ';');
        }
        addAnimator(L, C, ['ADBE Text Fill Color'], bo, [T0,
            'var sfCm = ' + kr(d)('Color') + ', sfC = 0;',
            'if (sfCm == 2) { sfC = sfAmt; } else if (sfCm == 3) { sfC = 1 - sfAmt; } else if (sfCm == 4) { sfC = 4 * sfAmt * (1 - sfAmt); }',
            'if (!' + onX(d) + ') { sfC = 0; }',
            selOut('clamp(sfC, 0, 1) * 100')].join('\n'));
        setExpr(animProp(L, C, 'ADBE Text Fill Color'), K('Tint') + ';');
        alignCenter(L);
    }
    var TEXT_PRO = {
        id: 'textPro', title: 'Text Animator Pro', prefix: 'Text Pro - ', motion: true, hasStart: true,
        controls: [
            ['offsetX', 'sl', 'Offset X', rg(-1000, 1000, 'px'), 0],
            ['offsetY', 'sl', 'Offset Y', rg(-1000, 1000, 'px'), 60],
            ['offsetZ', 'sl', 'Offset Z', rg(-2000, 2000, 'px'), 0],
            ['scale', 'sl', 'Scale', rg(0, 400, '%'), 100],
            ['rotation', 'sl', 'Rotation', rg(-720, 720, 'deg'), 0],
            ['threeD', 'cb', '3D Letters', null, false],
            ['rotateX', 'sl', 'Rotate X', rg(-360, 360, 'deg'), 0],
            ['rotateY', 'sl', 'Rotate Y', rg(-360, 360, 'deg'), 0],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 0],
            ['blur', 'sl', 'Blur', rg(0, 200, 'px', 0.5), 0],
            ['tracking', 'sl', 'Tracking', rg(-200, 400, ''), 0],
            ['skew', 'sl', 'Skew', rg(-70, 70, 'deg'), 0],
            ['colorMode', 'dd', 'Color', dd('Off|From Color|To Color|Flash', 'off|from|to|flash'), 'off'],
            ['color', 'co', 'Tint', null, '#c084fc']
        ].concat(timingControls('in', 0.6, 0.04, 'forward', 'expo')),
        cleanup: function (L) { textPro3D(L, false); }
    };
    splitRW(TEXT_PRO, ['Main', 'Color']);
    (function () {
        var upd = TEXT_PRO.update;
        TEXT_PRO.update = function (L, p) {
            if (p.hasOwnProperty('threeD')) {
                var want = isOn(p.threeD), has = !!animProp(L, animName(TEXT_PRO, 'Main'), 'ADBE Text Rotation X');
                if (want !== has) {
                    var sp = p.split || readBasedOn(L, animName(TEXT_PRO, 'Main'));
                    removeAnimators(L, 'SaaSFlow textPro ');
                    if (!want) { textPro3D(L, false); }
                    buildTextPro(L, { threeD: want, split: sp });
                    return;
                }
            }
            upd(L, p);
        };
    })();
    textTool(TEXT_PRO, function (L, p) { buildTextPro(L, p); });

    // ---------------- Text Wave: looping per-unit wave (rise, sway, rock, pulse, shimmer) ----------------
    function waveSel(def, phase, positive) {
        var K = kx(def), R = kr(def);
        return ['var sfI = textIndex - 1;',
            'if (' + R('Direction') + ' == 2) { sfI = textTotal - textIndex; }',
            'var sfT = time - inPoint - ' + K('Start') + ';',
            'var sfRp = Math.max(' + K('Ramp') + ', 0);',
            'var sfEnv = (sfT < 0) ? 0 : ((sfRp > 0) ? Math.min(clamp(sfT / sfRp, 0, 1), clamp((outPoint - time) / sfRp, 0, 1)) : 1);',
            'sfEnv = sfEnv * sfEnv * (3 - 2 * sfEnv);',
            'var sfA = 2 * Math.PI * ' + K('Frequency') + ' * sfT - sfI * ' + K('Spread') + ' * Math.PI / 180 + ' + phase + ';',
            'var sfW = Math.sin(sfA), sfSh = ' + R('Shape') + ';',
            'if (sfSh == 2) { sfW = Math.abs(sfW); } else if (sfSh == 3) { sfW = (sfW < 0 ? -1 : 1) * Math.pow(Math.abs(sfW), 0.3); }',
            positive ? 'if (sfSh != 2) { sfW = (sfW + 1) / 2; }' : '',
            'var sfV = ' + onX(def) + ' ? sfW * sfEnv * 100 : 0;',
            '[sfV, sfV, sfV];'].join('\n');
    }
    var TEXT_WAVE = {
        id: 'textWave', title: 'Text Wave', prefix: 'Text Wave - ', motion: true, hasStart: true,
        controls: [
            ['shape', 'dd', 'Shape', dd('Smooth|Bounce|Snappy', 'smooth|bounce|snappy'), 'smooth'],
            ['waveY', 'sl', 'Wave Y', rg(-300, 300, 'px'), 18],
            ['waveX', 'sl', 'Wave X', rg(-300, 300, 'px'), 0],
            ['rotation', 'sl', 'Rotation', rg(-180, 180, 'deg'), 0],
            ['scale', 'sl', 'Scale', rg(-100, 200, '%'), 0],
            ['fade', 'sl', 'Fade', rg(0, 100, '%'), 0],
            ['frequency', 'sl', 'Frequency', rg(0, 10, 'Hz', 0.05), 1],
            ['spread', 'sl', 'Spread', rg(0, 360, 'deg'), 30],
            ['direction', 'dd', 'Direction', dd('Forward|Backward', 'forward|backward'), 'forward'],
            ['ramp', 'sl', 'Ramp', rg(0, 5, 's', 0.05), 0.4],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    };
    splitRW(TEXT_WAVE, ['Y', 'X', 'Rot', 'Scale', 'Fade']);
    textTool(TEXT_WAVE, function (L, p) {
        var d = TEXT_WAVE, K = kx(d), bo = splitIndex(p.split);
        addAnimator(L, animName(d, 'Y'), ['ADBE Text Position 3D'], bo, waveSel(d, '0', false));
        setExpr(animProp(L, animName(d, 'Y'), 'ADBE Text Position 3D'), '[0, -' + K('Wave Y') + ', 0];');
        addAnimator(L, animName(d, 'X'), ['ADBE Text Position 3D'], bo, waveSel(d, 'Math.PI / 2', false));
        setExpr(animProp(L, animName(d, 'X'), 'ADBE Text Position 3D'), '[' + K('Wave X') + ', 0, 0];');
        addAnimator(L, animName(d, 'Rot'), ['ADBE Text Rotation'], bo, waveSel(d, 'Math.PI / 4', false));
        setExpr(animProp(L, animName(d, 'Rot'), 'ADBE Text Rotation'), K('Rotation') + ';');
        addAnimator(L, animName(d, 'Scale'), ['ADBE Text Scale 3D'], bo, waveSel(d, '0', true));
        setExpr(animProp(L, animName(d, 'Scale'), 'ADBE Text Scale 3D'), 'var sfS = 100 + ' + K('Scale') + ';\n[sfS, sfS, 100];');
        addAnimator(L, animName(d, 'Fade'), ['ADBE Text Opacity'], bo, waveSel(d, 'Math.PI', true));
        setExpr(animProp(L, animName(d, 'Fade'), 'ADBE Text Opacity'), 'clamp(100 - ' + K('Fade') + ', 0, 100);');
        alignCenter(L);
    });

    // ---------------- Cinematic Title: letters drift apart while they fade through a soft blur ----------------
    var CINEMATIC = {
        id: 'cinematicTitle', title: 'Cinematic Title', prefix: 'Cinematic - ', motion: true, hasStart: true,
        controls: [
            ['blur', 'sl', 'Blur', rg(0, 200, 'px', 0.5), 30],
            ['letterScale', 'sl', 'Letter Scale', rg(0, 400, '%'), 120],
            ['trackFrom', 'sl', 'Tracking From', rg(-200, 600, ''), 0],
            ['trackTo', 'sl', 'Tracking To', rg(-200, 600, ''), 40],
            ['zoomFrom', 'sl', 'Zoom From', rg(10, 400, '%'), 100],
            ['zoomTo', 'sl', 'Zoom To', rg(10, 400, '%'), 106]
        ].concat(timingControls('inout', 1.0, 0.05, 'center', 'smooth'))
    };
    splitRW(CINEMATIC, ['Fade', 'Track']);
    function cinemaDrift(def, px) {
        var K = kx(def, px);
        return 'var sfT0 = ' + (px || '') + 'inPoint + ' + K('Start') + ';\nvar sfU = clamp((time - sfT0) / Math.max(' + (px || '') + 'outPoint - sfT0, 0.001), 0, 1);';
    }
    textTool(CINEMATIC, function (L, p) {
        var d = CINEMATIC, K = kx(d), bo = splitIndex(p.split), F = animName(d, 'Fade'), Tk = animName(d, 'Track');
        addAnimator(L, F, ['ADBE Text Opacity', 'ADBE Text Blur', 'ADBE Text Scale 3D'], bo, unitTiming(d) + '\n' + selOut('sfAmt * 100'));
        setExpr(animProp(L, F, 'ADBE Text Opacity'), '0;');
        setExpr(animProp(L, F, 'ADBE Text Blur'), 'var sfB = Math.max(' + K('Blur') + ', 0);\n[sfB, sfB];');
        setExpr(animProp(L, F, 'ADBE Text Scale 3D'), 'var sfS = ' + K('Letter Scale') + ';\n[sfS, sfS, 100];');
        addAnimator(L, Tk, ['ADBE Text Tracking Amount'], bo, selOut(onX(d) + ' ? 100 : 0'));
        setExpr(animProp(L, Tk, 'ADBE Text Tracking Amount'), cinemaDrift(d) + '\n' + K('Tracking From') + ' + (' + K('Tracking To') + ' - ' + K('Tracking From') + ') * sfU;');
        setBlock(tr(L).property('ADBE Scale'), d.id, 55, wrapFn([cinemaDrift(d),
            'var sfK = ' + onX(d) + ' ? (' + K('Zoom From') + ' + (' + K('Zoom To') + ' - ' + K('Zoom From') + ') * sfU) / 100 : 1;'].join('\n'),
            'if (v.length == 3) { return [v[0] * sfK, v[1] * sfK, v[2] * sfK]; }\nreturn [v[0] * sfK, v[1] * sfK];'));
        alignCenter(L);
    });

    // ---------------- Mask Slide Reveal: units slide in from behind an edge (a mask around the text) ----------------
    var MASK_SLIDE_NAME = 'SaaSFlow Mask Slide';
    var MASK_SLIDE = {
        id: 'textMaskSlide', title: 'Mask Slide Reveal', prefix: 'Mask Slide - ', motion: true, hasStart: true,
        controls: [
            ['direction', 'dd', 'Direction', dd('Up|Down|Left|Right', 'up|down|left|right'), 'up'],
            ['distance', 'sl', 'Distance', rg(0, 400, '%'), 110],
            ['rotation', 'sl', 'Rotation', rg(-90, 90, 'deg'), 0],
            ['blur', 'sl', 'Blur', rg(0, 100, 'px', 0.5), 0],
            ['fade', 'cb', 'Fade', null, false],
            ['padding', 'sl', 'Padding', rg(-50, 200, 'px'), 12]
        ].concat(timingControls('in', 0.6, 0.05, 'forward', 'expo')),
        cleanup: function (L) { removeMask(L, MASK_SLIDE_NAME); }
    };
    splitRW(MASK_SLIDE, ['Move', 'Fade']);
    textTool(MASK_SLIDE, function (L, p) {
        var d = MASK_SLIDE, K = kx(d), R = kr(d), bo = splitIndex(p.split), M = animName(d, 'Move'), F = animName(d, 'Fade');
        var T0 = unitTiming(d);
        addAnimator(L, M, ['ADBE Text Position 3D', 'ADBE Text Rotation'], bo, T0 + '\n' + selOut('sfAmt * sfAway * 100'));
        setExpr(animProp(L, M, 'ADBE Text Position 3D'), [X_FONT,
            'var sfDs = sfFs * 1.3 * ' + K('Distance') + ' / 100, sfDr = ' + R('Direction') + ';',
            'var sfR = [0, sfDs, 0];',
            'if (sfDr == 2) { sfR = [0, -sfDs, 0]; } else if (sfDr == 3) { sfR = [sfDs * 2, 0, 0]; } else if (sfDr == 4) { sfR = [-sfDs * 2, 0, 0]; }',
            'sfR;'].join('\n'));
        setExpr(animProp(L, M, 'ADBE Text Rotation'), K('Rotation') + ';');
        addAnimator(L, F, ['ADBE Text Opacity', 'ADBE Text Blur'], bo, T0 + '\n' + selOut('sfAmt * 100'));
        setExpr(animProp(L, F, 'ADBE Text Opacity'), '(' + K('Fade') + ' != 0) ? 0 : 100;');
        setExpr(animProp(L, F, 'ADBE Text Blur'), 'var sfB = Math.max(' + K('Blur') + ', 0);\n[sfB, sfB];');
        var m = addMask(L, MASK_SLIDE_NAME);
        // the box is measured at a moment when every unit is at rest (the units' own offsets would grow it)
        setExpr(m.property('ADBE Mask Shape'), [
            'var sfM = ' + R('Mode') + ', sfT0 = inPoint + ' + K('Start') + ';',
            'var sfRest = (sfM == 1) ? outPoint - 0.01 : ((sfM == 2) ? sfT0 : (sfT0 + outPoint) / 2);',
            'sfRest = clamp(sfRest, inPoint, Math.max(outPoint - thisComp.frameDuration, inPoint));',
            'var sfR = sourceRectAtTime(sfRest, false), sfP = ' + K('Padding') + ', sfDr = ' + R('Direction') + ';',
            'var sfX0 = sfR.left - sfP, sfX1 = sfR.left + sfR.width + sfP, sfY0 = sfR.top - sfP, sfY1 = sfR.top + sfR.height + sfP;',
            'var sfBig = Math.max(sfR.width, sfR.height) + 2000;',
            'if (!' + onX(d) + ') { sfX0 = -100000; sfX1 = 100000; sfY0 = -100000; sfY1 = 100000; }',
            'else if (sfDr <= 2) { sfX0 -= sfBig; sfX1 += sfBig; } else { sfY0 -= sfBig; sfY1 += sfBig; }',
            'createPath([[sfX0, sfY0], [sfX1, sfY0], [sfX1, sfY1], [sfX0, sfY1]], [], [], true);'].join('\n'));
        alignCenter(L);
    });

    // ---------------- Soft Wipe Reveal: a feathered front sweeps through the text ----------------
    var SOFT_WIPE = {
        id: 'textSoftWipe', title: 'Soft Wipe Reveal', prefix: 'Soft Wipe - ', motion: true, hasStart: true,
        controls: [
            ['order', 'dd', 'Order', ORDER5, 'forward'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 8, 's', 0.05), 1.2],
            ['feather', 'sl', 'Feather', rg(0.5, 40, '', 0.5), 6],
            ['blur', 'sl', 'Blur', rg(0, 100, 'px', 0.5), 12],
            ['rise', 'sl', 'Rise', rg(-200, 200, 'px'), 0],
            ['edgeGlow', 'cb', 'Edge Color', null, false],
            ['edgeColor', 'co', 'Edge Tint', null, '#f0abfc'],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    };
    splitRW(SOFT_WIPE, ['Main', 'Edge']);
    function softWipeSel(def) {
        var K = kx(def), R = kr(def);
        return [X_EASE, X_HASH,
            'var sfOrd = ' + R('Order') + ', sfMode = ' + R('Mode') + ', sfEz = ' + R('Easing') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.001), sfF = Math.max(' + K('Feather') + ', 0.01);',
            'var sfI = textIndex - 1, sfMax = Math.max(textTotal - 1, 0);',
            ORDER_CODE,
            'var sfT0 = inPoint + ' + K('Start') + ', sfT1 = outPoint - sfD;',
            'function sfFront(u) { return -1 + (sfMax + 1 + sfF) * u; }',
            'var sfIn = 1 - clamp((sfFront(sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz)) - sfI) / sfF, 0, 1);',
            'var sfOut = clamp((sfFront(sfEi(clamp((time - sfT1) / sfD, 0, 1), sfEz)) - sfI) / sfF, 0, 1);',
            'var sfAmt = 0;',
            'if (' + onX(def) + ') { if (sfMode == 1) { sfAmt = sfIn; } else if (sfMode == 2) { sfAmt = sfOut; } else { sfAmt = (time < sfT1) ? sfIn : sfOut; } }'].join('\n');
    }
    textTool(SOFT_WIPE, function (L, p) {
        var d = SOFT_WIPE, K = kx(d), bo = splitIndex(p.split), M = animName(d, 'Main'), Ed = animName(d, 'Edge');
        var S0 = softWipeSel(d);
        addAnimator(L, M, ['ADBE Text Opacity', 'ADBE Text Blur', 'ADBE Text Position 3D'], bo, S0 + '\n' + selOut('sfAmt * 100'));
        setExpr(animProp(L, M, 'ADBE Text Opacity'), '0;');
        setExpr(animProp(L, M, 'ADBE Text Blur'), 'var sfB = Math.max(' + K('Blur') + ', 0);\n[sfB, sfB];');
        setExpr(animProp(L, M, 'ADBE Text Position 3D'), '[0, ' + K('Rise') + ', 0];');
        addAnimator(L, Ed, ['ADBE Text Fill Color'], bo, S0 + '\n' + selOut('(' + K('Edge Color') + ' != 0) ? clamp(4 * sfAmt * (1 - sfAmt), 0, 1) * 100 : 0'));
        setExpr(animProp(L, Ed, 'ADBE Text Fill Color'), K('Edge Tint') + ';');
    });

    // ---------------- Source Text blocks: tools that rewrite the text stack in one managed expression ----------------
    // priority: generators (timer, word rotator) 10, scramble 30, kashida 40, harakat 50, digits 90
    function srcBlock(L, id, pri, body) {
        var st = sourceTextProp(L);
        setBlock(st, id, pri, wrapFn(body, ''));
    }
    function srcBlockClear(L, id) { removeBlock(sourceTextProp(L), id); }
    function srcBlockCode(L, id) {
        try {
            var m = parseManaged(sourceTextProp(L).expression);
            for (var i = 0; i < m.blocks.length; i++) { if (m.blocks[i].id === id) { return m.blocks[i].code; } }
        } catch (e) {}
        return '';
    }
    var X_ISSP = 'function sfIsSp(ch) { return ch == " " || ch == "\\r" || ch == "\\n" || ch == "\\t" || ch == "\\u0003" || ch == "\\u00A0"; }';
    var X_ARSET = 'function sfArSet() { var s = "\\u0627"; for (var a = 1576; a <= 1610; a++) { if (a < 1595 || a > 1600) { s += String.fromCharCode(a); } } return s; }';
    var X_MARK = 'function sfMark(c) { return (c >= 1611 && c <= 1631) || c == 1648 || (c >= 1750 && c <= 1773); }';

    // ---------------- Scramble Text: decode / encode through random characters ----------------
    function scrambleBody(def) {
        var K = kx(def), R = kr(def);
        return ['var sfS = "" + v;',
            'if (!' + onX(def) + ') { return sfS; }',
            X_HASH, X_ISSP, X_ARSET, X_EASE,
            'var sfMode = ' + R('Mode') + ', sfSty = ' + R('Style') + ', sfCs = ' + R('Charset') + ', sfOrd = ' + R('Order') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfWn = clamp(' + K('Window') + ', 0.01, sfD), sfRt = Math.max(' + K('Rate') + ', 1), sfSd = ' + K('Seed') + ';',
            'var sfT0 = inPoint + ' + K('Start') + ', sfT1 = outPoint - sfD;',
            'if (sfCs == 1) { sfCs = /[\\u0600-\\u06FF]/.test(sfS) ? 7 : 2; }',
            'var sfSet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";',
            'if (sfCs == 3) { sfSet = "!<>-_\\\\/[]{}=+*^?#$%&@"; } else if (sfCs == 4) { sfSet = "01"; } else if (sfCs == 5) { sfSet = "0123456789ABCDEF"; }',
            'else if (sfCs == 6) { sfSet = "0123456789"; } else if (sfCs == 7) { sfSet = sfArSet(); }',
            'var sfL = sfS.length, sfOut = "", sfFr = Math.floor((time - inPoint) * sfRt), k;',
            'var sfIdx = [], sfN = 0;',
            'for (k = 0; k < sfL; k++) { if (sfIsSp(sfS.charAt(k))) { sfIdx.push(-1); } else { sfIdx.push(sfN); sfN++; } }',
            'var sfM = Math.max(sfN - 1, 1);',
            'var sfOutPh = (sfMode == 2) || (sfMode == 3 && time >= sfT1);',
            'for (k = 0; k < sfL; k++) {',
            '  var sfCh = sfS.charAt(k), j = sfIdx[k];',
            '  if (j < 0) { sfOut += sfCh; continue; }',
            '  var o = j / sfM;',
            '  if (sfOrd == 2) { o = 1 - o; } else if (sfOrd == 3) { o = Math.abs(o - 0.5) * 2; } else if (sfOrd == 4) { o = 1 - Math.abs(o - 0.5) * 2; }',
            '  else if (sfOrd == 5) { o = sfHash(j * 3.17 + sfSd); }',
            '  var st = 2;',
            '  if (!sfOutPh) {',
            '    var sfRes = sfT0 + o * (sfD - sfWn) + sfWn;',
            '    if (time >= sfRes) { st = 2; } else if (sfSty == 1 || time >= sfRes - sfWn) { st = 1; } else { st = 0; }',
            '  } else {',
            '    var sfBrk = sfT1 + o * (sfD - sfWn);',
            '    if (time < sfBrk) { st = 2; } else if (sfSty == 1 || time < sfBrk + sfWn) { st = 1; } else { st = 0; }',
            '  }',
            '  if (st == 2) { sfOut += sfCh; }',
            '  else if (st == 1) {',
            '    var sfPk = sfSet.charAt(Math.floor(sfHash(k * 1.731 + sfFr * 0.917 + sfSd * 13.1) * sfSet.length) % sfSet.length);',
            '    if (sfCs == 2 && sfCh != sfCh.toUpperCase()) { sfPk = sfPk.toLowerCase(); }',
            '    sfOut += sfPk;',
            '  }',
            '}',
            'return sfOut;'].join('\n');
    }
    var SCRAMBLE = {
        id: 'scrambleText', title: 'Scramble Text', prefix: 'Scramble - ', hasStart: true,
        controls: [
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['style', 'dd', 'Style', dd('Decode|Wave', 'decode|wave'), 'decode'],
            ['charset', 'dd', 'Charset', dd('Auto|Letters|Symbols|Binary|Hex|Digits|Arabic', 'auto|letters|symbols|binary|hex|digits|arabic'), 'auto'],
            ['order', 'dd', 'Order', ORDER5, 'forward'],
            ['duration', 'sl', 'Duration', rg(0.1, 10, 's', 0.05), 1.5],
            ['window', 'sl', 'Window', rg(0.02, 3, 's', 0.01), 0.4],
            ['rate', 'sl', 'Rate', rg(1, 60, '/s', 1), 20],
            ['seed', 'sl', 'Seed', rg(1, 100, '', 1), 1],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ],
        cleanup: function (L) { srcBlockClear(L, 'scrambleText'); }
    };
    textTool(SCRAMBLE, function (L) { srcBlock(L, 'scrambleText', 30, scrambleBody(SCRAMBLE)); });

    // ---------------- Word Rotator: one slot that cycles through words (slide, fade, type, scramble, cut) ----------------
    function splitWords(s) {
        s = String(s || '');
        var parts = s.indexOf('|') >= 0 ? s.split('|') : s.split(/[,\r\n\u060C]/);
        var out = [];
        for (var i = 0; i < parts.length; i++) { var w = trim(parts[i]); if (w !== '') { out.push(w); } }
        return out;
    }
    function arrLit(a) {
        var s = '[';
        for (var i = 0; i < a.length; i++) { s += (i ? ', ' : '') + q(a[i]); }
        return s + ']';
    }
    function rotCore(def, data) {
        var K = kx(def);
        return [X_EASE,
            'var sfW = ' + arrLit(data.words) + ';',
            'var sfPre = ' + q(data.prefix) + ', sfSuf = ' + q(data.suffix) + ';',
            'var sfNw = sfW.length;',
            'var sfHd = Math.max(' + K('Hold') + ', 0), sfTr = Math.max(' + K('Transition') + ', 0.001), sfCy = sfHd + sfTr;',
            'var sfEl = Math.max(time - inPoint - ' + K('Start') + ', 0);',
            'var sfK = Math.floor(sfEl / sfCy), sfU = sfEl - sfK * sfCy;',
            'var sfTp = (sfU > sfHd) ? clamp((sfU - sfHd) / sfTr, 0, 1) : 0;',
            'if (' + K('Loop') + ' == 0 && sfK >= sfNw - 1) { sfK = sfNw - 1; sfTp = 0; }',
            'var sfA = sfK % sfNw, sfB = (sfK + 1) % sfNw;',
            'var sfCur = (sfTp < 0.5) ? sfW[sfA] : sfW[sfB];'].join('\n');
    }
    function rotTextBody(def, data) {
        var K = kx(def), R = kr(def);
        return ['if (!' + onX(def) + ') { return "" + v; }',
            X_HASH, X_ARSET, rotCore(def, data),
            'var sfSty = ' + R('Style') + ', sfTxt = sfCur, k;',
            'if (sfSty == 3 && sfTp > 0) {',
            '  if (sfTp < 0.5) { sfTxt = sfW[sfA].substr(0, Math.round(sfW[sfA].length * (1 - sfTp * 2))); }',
            '  else { sfTxt = sfW[sfB].substr(0, Math.round(sfW[sfB].length * (sfTp - 0.5) * 2)); }',
            '} else if (sfSty == 4 && sfTp > 0) {',
            '  var sfWa = sfW[sfA], sfWb = sfW[sfB], sfNn = Math.round(sfWa.length + (sfWb.length - sfWa.length) * sfTp);',
            '  var sfOk = Math.floor(sfNn * sfTp), sfSet = /[\\u0600-\\u06FF]/.test(sfWb) ? sfArSet() : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";',
            '  sfTxt = "";',
            '  for (k = 0; k < sfNn; k++) {',
            '    if (k < sfOk && k < sfWb.length) { sfTxt += sfWb.charAt(k); }',
            '    else { sfTxt += sfSet.charAt(Math.floor(sfHash(k * 2.31 + Math.floor((time - inPoint) * 24) * 0.71) * sfSet.length) % sfSet.length); }',
            '  }',
            '}',
            'var sfCurs = "";',
            'if (sfSty == 3 && ' + K('Cursor') + ' != 0 && (sfTp > 0 || Math.floor((time - inPoint) * 2) % 2 == 0)) { sfCurs = "|"; }',
            'return sfPre + sfTxt + sfCurs + sfSuf;'].join('\n');
    }
    // per character (spaces included, so textIndex follows the string): leaving 0..1, arriving -1..0
    function rotSel(def, data, signed) {
        var K = kx(def), R = kr(def);
        return [rotCore(def, data),
            'var sfSty = ' + R('Style') + ', sfEz = ' + R('Easing') + ';',
            'var sfLen = sfCur.length, sfI = textIndex - 1 - sfPre.length, sfV = 0;',
            'if (' + onX(def) + ' && (sfSty == 1 || (sfSty == 2 && ' + (signed ? 'false' : 'true') + ')) && sfI >= 0 && sfI < sfLen && sfTp > 0) {',
            '  var sfG = Math.max(' + K('Stagger') + ', 0), sfHalf = sfTr / 2;',
            '  var sfDu = Math.max(sfHalf - sfG * Math.max(sfLen - 1, 0), sfHalf * 0.3), sfLt = sfTp * sfTr;',
            '  if (sfTp < 0.5) { sfV = sfEi(clamp((sfLt - sfI * sfG) / sfDu, 0, 1), sfEz); }',
            '  else { sfV = -(1 - sfE(clamp((sfLt - sfHalf - sfI * sfG) / sfDu, 0, 1), sfEz)); }',
            '}',
            signed ? 'sfV = sfV * 100;' : 'sfV = Math.abs(sfV) * 100;',
            '[sfV, sfV, sfV];'].join('\n');
    }
    function rotData(L) {
        var out = { words: [], prefix: '', suffix: '' };
        var code = srcBlockCode(L, 'wordRotator');
        try {
            var a = code.match(/\nvar sfW = (\[.*\]);\n/), b = code.match(/\nvar sfPre = (".*"), sfSuf = (".*");\n/);
            if (a) { out.words = eval(a[1]); }
            if (b) { out.prefix = eval(b[1]); out.suffix = eval(b[2]); }
        } catch (e) {}
        return out;
    }
    function buildRotator(L, data) {
        var d = TOOLS.wordRotator, K = kx(d), Mv = animName(d, 'Move'), F = animName(d, 'Fade');
        removeAnimators(L, 'SaaSFlow wordRotator ');
        srcBlock(L, 'wordRotator', 10, rotTextBody(d, data));
        addAnimator(L, Mv, ['ADBE Text Position 3D'], 1, rotSel(d, data, true));
        setExpr(animProp(L, Mv, 'ADBE Text Position 3D'), X_FONT + '\n[0, -sfFs * 0.9 * ' + K('Distance') + ' / 100, 0];');
        addAnimator(L, F, ['ADBE Text Opacity', 'ADBE Text Blur'], 1, rotSel(d, data, false));
        setExpr(animProp(L, F, 'ADBE Text Opacity'), '0;');
        setExpr(animProp(L, F, 'ADBE Text Blur'), 'var sfB = Math.max(' + K('Blur') + ', 0);\n[sfB, sfB];');
    }
    var ROTATOR = {
        id: 'wordRotator', title: 'Word Rotator', prefix: 'Rotator - ', motion: true, hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Slide|Fade|Type|Scramble|Cut', 'slide|fade|type|scramble|cut'), 'slide'],
            ['hold', 'sl', 'Hold', rg(0, 10, 's', 0.05), 1.2],
            ['transition', 'sl', 'Transition', rg(0.05, 4, 's', 0.05), 0.6],
            ['distance', 'sl', 'Distance', rg(0, 300, '%'), 100],
            ['blur', 'sl', 'Blur', rg(0, 100, 'px', 0.5), 6],
            ['stagger', 'sl', 'Stagger', rg(0, 0.2, 's', 0.005), 0.02],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            ['loop', 'cb', 'Loop', null, true],
            ['cursor', 'cb', 'Cursor', null, true],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ],
        cleanup: function (L) { srcBlockClear(L, 'wordRotator'); },
        update: function (L, p) {
            if (!(p.hasOwnProperty('words') || p.hasOwnProperty('prefix') || p.hasOwnProperty('suffix'))) { return; }
            var cur = rotData(L), nx = {
                words: p.hasOwnProperty('words') ? splitWords(p.words) : cur.words,
                prefix: p.hasOwnProperty('prefix') ? String(p.prefix) : cur.prefix,
                suffix: p.hasOwnProperty('suffix') ? String(p.suffix) : cur.suffix
            };
            if (nx.words.length < 1) { nx.words = cur.words; }
            if (arrLit(nx.words) !== arrLit(cur.words) || nx.prefix !== cur.prefix || nx.suffix !== cur.suffix) { buildRotator(L, nx); }
        },
        read: function (L, out) { var s = rotData(L); out.words = s.words.join('|'); out.prefix = s.prefix; out.suffix = s.suffix; }
    };
    textTool(ROTATOR, function (L, p) {
        var words = splitWords(p.words);
        if (words.length < 2) { words = splitWords(textOf(L)); }
        buildRotator(L, { words: words, prefix: String(p.prefix || ''), suffix: String(p.suffix || '') });
    });
    (function () {
        var base = ROTATOR.apply;
        ROTATOR.apply = function (ctx, p) {
            var Ls = selText(ctx), words = splitWords(p.words);
            if (Ls.length && words.length < 2) {
                // re-applying keeps the words the layer already rotates through
                var had = rotData(Ls[0]);
                if (had.words.length >= 2) {
                    var p2 = {};
                    for (var k in p) { if (p.hasOwnProperty(k)) { p2[k] = p[k]; } }
                    p2.words = had.words.join('|');
                    if (!p.hasOwnProperty('prefix')) { p2.prefix = had.prefix; }
                    if (!p.hasOwnProperty('suffix')) { p2.suffix = had.suffix; }
                    p = p2;
                    words = had.words;
                }
            }
            if (Ls.length) {
                for (var i = 0; i < Ls.length; i++) { if (words.length < 2 && splitWords(textOf(Ls[i])).length < 2) { return fail('needWords'); } }
                return base.call(this, ctx, p);
            }
            if (words.length < 2) { return fail('needWords'); }
            var L0 = newTextAt(ctx.comp, words[0], 'SaaSFlow Words', 9);
            var r = base.call(this, withText(ctx, L0), p);
            if (r && r.ok) { r.created = L0.name; }
            return r;
        };
    })();

    // ---------------- Kashida: animated Arabic letter stretching (tatweel) ----------------
    var X_JOIN = [
        'function sfDual(c) { return c == 1574 || c == 1576 || (c >= 1578 && c <= 1582) || (c >= 1587 && c <= 1594) || (c >= 1601 && c <= 1607) || c == 1609 || c == 1610 || c == 1662 || c == 1670 || c == 1705 || c == 1711 || c == 1740; }',
        'function sfJoin(c) { return (c >= 1570 && c <= 1610 && c != 1600) || c == 1662 || c == 1670 || c == 1688 || c == 1705 || c == 1711 || c == 1740; }'].join('\n');
    function kashidaBody(def) {
        var K = kx(def), R = kr(def);
        return ['var sfS = "" + v;',
            'if (!' + onX(def) + ') { return sfS; }',
            X_EASE, X_JOIN, X_MARK,
            'var sfMx = Math.max(Math.round(' + K('Amount') + '), 0), sfPl = ' + R('Placement') + ', sfMo = ' + R('Motion') + ', sfEz = ' + R('Easing') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.001), sfT0 = inPoint + ' + K('Start') + ', sfP = 1;',
            'if (sfMo == 1) { sfP = sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz); }',
            'else if (sfMo == 2) { sfP = 1 - sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz); }',
            'else if (sfMo == 3) { sfP = 0.5 - 0.5 * Math.cos(2 * Math.PI * Math.max(time - sfT0, 0) / sfD); }',
            'var sfJts = [], sfWd = 0, sfPc = 0, sfL = sfS.length, k, c;',
            'for (k = 0; k < sfL; k++) {',
            '  c = sfS.charCodeAt(k);',
            '  if (sfMark(c)) { continue; }',
            '  if (sfJoin(c) || c == 1600) {',
            '    if (sfDual(sfPc) && sfJoin(c) && !(sfPc == 1604 && (c == 1570 || c == 1571 || c == 1573 || c == 1575))) { sfJts.push([k, sfWd]); }',
            '    sfPc = c;',
            '  } else { sfPc = 0; sfWd++; }',
            '}',
            'var sfSel = [], j;',
            'for (j = 0; j < sfJts.length; j++) {',
            '  var sfW0 = sfJts[j][1], sfFst = (j == 0 || sfJts[j - 1][1] != sfW0), sfLst = (j == sfJts.length - 1 || sfJts[j + 1][1] != sfW0);',
            '  if (sfPl == 2 || (sfPl == 1 && sfLst) || (sfPl == 3 && sfFst)) { sfSel.push(sfJts[j][0]); }',
            '}',
            'var sfNs = sfSel.length;',
            'if (sfNs == 0 || sfMx == 0) { return sfS; }',
            'var sfTot = Math.round(sfMx * clamp(sfP, 0, 1.5) * sfNs), sfBase = Math.floor(sfTot / sfNs), sfXtra = sfTot - sfBase * sfNs;',
            'var sfTw = String.fromCharCode(1600), sfOut = "", sfQ = 0;',
            'for (k = 0; k < sfL; k++) {',
            '  if (sfQ < sfNs && sfSel[sfQ] == k) {',
            '    var sfCnt = sfBase + ((sfQ < sfXtra) ? 1 : 0);',
            '    for (j = 0; j < sfCnt; j++) { sfOut += sfTw; }',
            '    sfQ++;',
            '  }',
            '  sfOut += sfS.charAt(k);',
            '}',
            'return sfOut;'].join('\n');
    }
    var KASHIDA = {
        id: 'kashida', title: 'Kashida', prefix: 'Kashida - ', hasStart: true,
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 20, '', 1), 4],
            ['placement', 'dd', 'Placement', dd('Best|Every Joint|First Joint', 'best|all|first'), 'best'],
            ['motion', 'dd', 'Motion', dd('Stretch|Shrink|Breathe|Static', 'grow|shrink|breathe|static'), 'grow'],
            ['duration', 'sl', 'Duration', rg(0.1, 10, 's', 0.05), 1.2],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ],
        cleanup: function (L) { srcBlockClear(L, 'kashida'); }
    };
    textTool(KASHIDA, function (L) { srcBlock(L, 'kashida', 40, kashidaBody(KASHIDA)); });

    // ---------------- Harakat: diacritics revealed letter by letter, hidden or blinking ----------------
    function harakatBody(def) {
        var K = kx(def), R = kr(def);
        return ['var sfS = "" + v;',
            'if (!' + onX(def) + ') { return sfS; }',
            X_EASE, X_HASH, X_MARK, X_ISSP,
            'var sfSty = ' + R('Style') + ', sfMode = ' + R('Mode') + ', sfEz = ' + R('Easing') + ', sfOrd = ' + R('Order') + ';',
            'var sfD = Math.max(' + K('Duration') + ', 0.001), sfT0 = inPoint + ' + K('Start') + ', sfT1 = outPoint - sfD;',
            'var sfL = sfS.length, sfNb = 0, k, c;',
            'for (k = 0; k < sfL; k++) { c = sfS.charCodeAt(k); if (!sfMark(c) && !sfIsSp(sfS.charAt(k))) { sfNb++; } }',
            'var sfPi = sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz), sfPo = 1 - sfEi(clamp((time - sfT1) / sfD, 0, 1), sfEz);',
            'var sfP = (sfMode == 1) ? sfPi : ((sfMode == 2) ? sfPo : ((time < sfT1) ? sfPi : sfPo));',
            'var sfBlinkOn = (time < sfT0) || (Math.floor((time - sfT0) * Math.max(' + K('Blink Rate') + ', 0.01) * 2) % 2 == 0);',
            'var sfOut = "", sfB = -1;',
            'for (k = 0; k < sfL; k++) {',
            '  c = sfS.charCodeAt(k);',
            '  if (!sfMark(c)) { if (!sfIsSp(sfS.charAt(k))) { sfB++; } sfOut += sfS.charAt(k); continue; }',
            '  var sfShow = true;',
            '  if (sfSty == 2) { sfShow = false; }',
            '  else if (sfSty == 3) { sfShow = sfBlinkOn; }',
            '  else {',
            '    var o = (sfOrd == 2) ? sfHash(Math.max(sfB, 0) * 1.37 + 0.71) : Math.max(sfB, 0) / Math.max(sfNb - 1, 1);',
            '    sfShow = (sfP >= 1) || (o < sfP);',
            '  }',
            '  if (sfShow) { sfOut += sfS.charAt(k); }',
            '}',
            'return sfOut;'].join('\n');
    }
    var HARAKAT = {
        id: 'harakat', title: 'Harakat', prefix: 'Harakat - ', hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Reveal|Hide All|Blink', 'reveal|hide|blink'), 'reveal'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['order', 'dd', 'Order', dd('Reading|Random', 'reading|random'), 'reading'],
            ['duration', 'sl', 'Duration', rg(0.1, 10, 's', 0.05), 1.5],
            ['easing', 'dd', 'Easing', EASE, 'linear'],
            ['rate', 'sl', 'Blink Rate', rg(0.1, 10, 'Hz', 0.1), 1],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ],
        cleanup: function (L) { srcBlockClear(L, 'harakat'); }
    };
    textTool(HARAKAT, function (L) { srcBlock(L, 'harakat', 50, harakatBody(HARAKAT)); });

    // ---------------- Arabic Digits: digits and punctuation in Arabic-Indic, Eastern or Western forms ----------------
    function digitsBody(def) {
        var R = kr(def), K = kx(def);
        return ['var sfS = "" + v;',
            'if (!' + onX(def) + ') { return sfS; }',
            'var sfTg = ' + R('Digits') + ', sfPu = ' + K('Punctuation') + ' != 0, sfL = sfS.length, sfOut = "", k;',
            'function sfDg(c) { if (c >= 48 && c <= 57) { return c - 48; } if (c >= 1632 && c <= 1641) { return c - 1632; } if (c >= 1776 && c <= 1785) { return c - 1776; } return -1; }',
            'for (k = 0; k < sfL; k++) {',
            '  var c = sfS.charCodeAt(k), d = sfDg(c), ch = sfS.charAt(k);',
            '  if (d >= 0) { sfOut += String.fromCharCode(sfTg == 3 ? 48 + d : (sfTg == 2 ? 1776 + d : 1632 + d)); continue; }',
            '  if (sfPu) {',
            '    var sfPd = k > 0 && sfDg(sfS.charCodeAt(k - 1)) >= 0, sfNd = k < sfL - 1 && sfDg(sfS.charCodeAt(k + 1)) >= 0;',
            '    if (sfTg != 3) {',
            '      if (ch == ",") { ch = (sfPd && sfNd) ? "\\u066C" : "\\u060C"; }',
            '      else if (ch == "." && sfPd && sfNd) { ch = "\\u066B"; }',
            '      else if (ch == "?") { ch = "\\u061F"; } else if (ch == ";") { ch = "\\u061B"; } else if (ch == "%") { ch = "\\u066A"; }',
            '    } else {',
            '      if (ch == "\\u060C" || ch == "\\u066C") { ch = ","; } else if (ch == "\\u066B") { ch = "."; }',
            '      else if (ch == "\\u061F") { ch = "?"; } else if (ch == "\\u061B") { ch = ";"; } else if (ch == "\\u066A") { ch = "%"; }',
            '    }',
            '  }',
            '  sfOut += ch;',
            '}',
            'return sfOut;'].join('\n');
    }
    var DIGITS = {
        id: 'arabicDigits', title: 'Arabic Digits', prefix: 'Digits - ',
        controls: [
            ['digits', 'dd', 'Digits', dd('Arabic-Indic|Eastern|Western', 'arabic|eastern|western'), 'arabic'],
            ['punctuation', 'cb', 'Punctuation', null, true]
        ],
        cleanup: function (L) { srcBlockClear(L, 'arabicDigits'); }
    };
    textTool(DIGITS, function (L) { srcBlock(L, 'arabicDigits', 90, digitsBody(DIGITS)); });

    // ---------------- Timer: countdown, count-up and clock with formats and Arabic digits ----------------
    function timerBody(def) {
        var K = kx(def), R = kr(def);
        return ['if (!' + onX(def) + ') { return "" + v; }',
            'var sfMo = ' + R('Mode') + ', sfA = ' + K('From') + ', sfB = ' + K('To') + ', sfFm = ' + R('Format') + ', sfDg = ' + R('Digits') + ';',
            'var sfLz = ' + K('Leading Zero') + ' != 0, sfH12 = ' + K('12-Hour') + ' != 0;',
            'var sfEl = Math.max(time - inPoint - ' + K('Start') + ', 0) * Math.max(' + K('Speed') + ', 0);',
            'var sfV, sfDown = false;',
            'if (sfMo == 2) { sfV = (Math.round(' + K('Hour') + ') * 3600 + Math.round(' + K('Minute') + ') * 60 + sfEl) % 86400; }',
            'else {',
            '  var sfDir = (sfB >= sfA) ? 1 : -1;',
            '  sfDown = sfDir < 0;',
            '  sfV = sfA + sfDir * sfEl;',
            '  if ((sfDir > 0 && sfV > sfB) || (sfDir < 0 && sfV < sfB)) { sfV = sfB; }',
            '}',
            'if (sfFm == 1) { sfFm = (sfMo == 2 || Math.max(Math.abs(sfA), Math.abs(sfB)) >= 3600) ? 3 : 2; }',
            'var sfNeg = sfV < 0, sfX = Math.abs(sfV);',
            'var sfI = sfDown ? Math.ceil(sfX - 0.000001) : Math.floor(sfX + 0.000001);',
            'function sfP2(n) { return (n < 10 ? "0" : "") + n; }',
            'function sfF1(n) { return sfLz ? sfP2(n) : ("" + n); }',
            'var sfO = "";',
            'if (sfFm == 2) { sfO = sfF1(Math.floor(sfI / 60)) + ":" + sfP2(sfI % 60); }',
            'else if (sfFm == 3) {',
            '  var sfHh = Math.floor(sfI / 3600), sfSuf = "";',
            '  if (sfMo == 2 && sfH12) { sfSuf = (sfHh % 24 < 12) ? (sfDg == 2 ? " \\u0635" : " AM") : (sfDg == 2 ? " \\u0645" : " PM"); sfHh = sfHh % 12; if (sfHh == 0) { sfHh = 12; } }',
            '  sfO = sfF1(sfHh) + ":" + sfP2(Math.floor((sfI % 3600) / 60)) + ":" + sfP2(sfI % 60) + sfSuf;',
            '}',
            'else if (sfFm == 4) { sfO = "" + sfI; }',
            'else if (sfFm == 5) {',
            '  var sfCs = Math.floor(sfX * 100 + 0.000001);',
            '  sfO = sfF1(Math.floor(sfCs / 6000)) + ":" + sfP2(Math.floor(sfCs / 100) % 60) + "." + sfP2(sfCs % 100);',
            '}',
            'else {',
            '  var sfDd = Math.floor(sfI / 86400), sfHr = Math.floor((sfI % 86400) / 3600), sfMi = Math.floor((sfI % 3600) / 60), sfSe = sfI % 60;',
            '  var sfLb = (sfDg == 2) ? ["\\u064A", "\\u0633", "\\u062F", "\\u062B"] : ["d", "h", "m", "s"];',
            '  sfO = (sfDd > 0 ? sfDd + sfLb[0] + " " : "") + ((sfDd > 0 || sfHr > 0) ? sfP2(sfHr) + sfLb[1] + " " : "") + sfP2(sfMi) + sfLb[2] + " " + sfP2(sfSe) + sfLb[3];',
            '}',
            'if (sfNeg && sfI > 0) { sfO = "-" + sfO; }',
            'if (sfDg == 2) {',
            '  var sfM = "", k;',
            '  for (k = 0; k < sfO.length; k++) { var c = sfO.charCodeAt(k); sfM += (c >= 48 && c <= 57) ? String.fromCharCode(1632 + c - 48) : sfO.charAt(k); }',
            '  sfO = sfM;',
            '}',
            'return sfO;'].join('\n');
    }
    var TIMER = {
        id: 'timer', title: 'Timer', prefix: 'Timer - ', hasStart: true,
        controls: [
            ['mode', 'dd', 'Mode', dd('Timer|Clock', 'timer|clock'), 'timer'],
            ['from', 'sl', 'From', rg(0, 360000, 's', 1), 60],
            ['to', 'sl', 'To', rg(0, 360000, 's', 1), 0],
            ['speed', 'sl', 'Speed', rg(0, 100, 'x', 0.1), 1],
            ['format', 'dd', 'Format', dd('Auto|MM:SS|HH:MM:SS|Seconds|MM:SS.cc|Labels', 'auto|mmss|hhmmss|ss|mmsscc|labels'), 'auto'],
            ['digits', 'dd', 'Digits', dd('Western|Arabic', 'western|arabic'), 'western'],
            ['leadingZero', 'cb', 'Leading Zero', null, true],
            ['hour', 'sl', 'Hour', rg(0, 23, '', 1), 9],
            ['minute', 'sl', 'Minute', rg(0, 59, '', 1), 41],
            ['hour12', 'cb', '12-Hour', null, false],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ],
        cleanup: function (L) { srcBlockClear(L, 'timer'); }
    };
    textTool(TIMER, function (L) { srcBlock(L, 'timer', 10, timerBody(TIMER)); });
    (function () {
        var base = TIMER.apply;
        TIMER.apply = function (ctx, p) {
            if (selText(ctx).length) { return base.call(this, ctx, p); }
            var L0 = newTextAt(ctx.comp, '00:00', 'SaaSFlow Timer', 8);
            var r = base.call(this, withText(ctx, L0), p);
            if (r && r.ok) { r.created = L0.name; }
            return r;
        };
    })();

    // ---------------- Shape decorations that follow a text layer (highlight, underline, box) ----------------
    function decoLayer(ctx, L, def, below) {
        var S = newChildShape(ctx.comp, L, L.name + ' ' + def.title, below);
        mark(S, def.id);
        return S;
    }
    function decoProgress(def) {
        var K = kx(def, 'parent.'), R = kr(def, 'parent.');
        return [X_EASE,
            'var sfMode = ' + R('Mode') + ', sfEz = ' + R('Easing') + ', sfD = Math.max(' + K('Duration') + ', 0.001);',
            'var sfT0 = parent.inPoint + ' + K('Start') + ', sfT1 = parent.outPoint - sfD;',
            'var sfPi = sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz), sfPo = 1 - sfEi(clamp((time - sfT1) / sfD, 0, 1), sfEz);',
            'var sfP = (sfMode == 1) ? sfPi : ((sfMode == 2) ? sfPo : ((time < sfT1) ? sfPi : sfPo));',
            'if (!' + onX(def, 'parent.') + ') { sfP = 0; }'].join('\n');
    }
    // 1 left to right, 2 right to left, 3 from the center (direction 'auto' follows the text: Arabic is right to left)
    function decoDir(def) {
        return 'var sfDir = ' + kr(def, 'parent.')('Direction') + ';\nif (sfDir == 1) { sfDir = /[\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF]/.test("" + parent.text.sourceText) ? 3 : 2; }\nsfDir = sfDir - 1;';
    }
    var DECO_DIR = dd('Auto|Left to Right|Right to Left|From Center', 'auto|ltr|rtl|center');
    var DECO_TIMING = [['mode', 'dd', 'Mode', MODE, 'in'], ['easing', 'dd', 'Easing', EASE, 'inout'],
        ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.6], ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]];
    var BLENDS = { normal: 'NORMAL', multiply: 'MULTIPLY', screen: 'SCREEN', overlay: 'OVERLAY' };
    function decoBlend(S, v) { try { S.blendingMode = BlendingMode[BLENDS[v] || 'NORMAL']; } catch (e) {} }
    function decoOf(L, def) { var hs = helperLayers(L.containingComp, L, def.id); return hs.length ? hs[0] : null; }

    // Text Highlight: a marker band behind the text that draws itself on
    var HIGHLIGHT = {
        id: 'textHighlight', title: 'Text Highlight', prefix: 'Highlight - ', helpers: ['textHighlight'], hasStart: true,
        controls: [
            ['color', 'co', 'Color', null, '#a855f7'],
            ['opacity', 'sl', 'Opacity', rg(0, 100, '%'), 85],
            ['height', 'sl', 'Height', rg(5, 200, '%'), 100],
            ['offset', 'sl', 'Offset', rg(-100, 100, '%'), 0],
            ['padX', 'sl', 'Padding X', rg(-50, 200, 'px'), 14],
            ['padY', 'sl', 'Padding Y', rg(-50, 200, 'px'), 6],
            ['roundness', 'sl', 'Roundness', rg(0, 200, 'px'), 6],
            ['skew', 'sl', 'Skew', rg(-45, 45, 'deg'), -8],
            ['direction', 'dd', 'Direction', DECO_DIR, 'auto']
        ].concat(DECO_TIMING),
        update: function (L, p) { if (p.hasOwnProperty('blend')) { var S = decoOf(L, HIGHLIGHT); if (S) { decoBlend(S, p.blend); } } },
        read: function (L, out) {
            var S = decoOf(L, HIGHLIGHT);
            if (S) { for (var k in BLENDS) { if (BLENDS.hasOwnProperty(k) && S.blendingMode === BlendingMode[BLENDS[k]]) { out.blend = k; } } }
        }
    };
    textTool(HIGHLIGHT, function (L, p, ctx) {
        var d = HIGHLIGHT, K = kx(d, 'parent.');
        var S = decoLayer(ctx, L, d, true);
        decoBlend(S, p.blend);
        var g = addShapeGroup(S, [], 'Marker');
        var rc = addShapeItem(S, ['Marker'], 'ADBE Vector Shape - Rect', 'Band');
        var geo = ['var sfR = parent.sourceRectAtTime(time, false), sfPx = ' + K('Padding X') + ', sfPy = ' + K('Padding Y') + ';',
            'var sfHt = clamp(' + K('Height') + ', 1, 200) / 100;',
            'var sfFw = Math.max(sfR.width + 2 * sfPx, 0), sfFh = Math.max(sfR.height + 2 * sfPy, 0), sfH = sfFh * sfHt;',
            'var sfCx = sfR.left + sfR.width / 2, sfCy = sfR.top + sfR.height / 2 + sfFh * (1 - sfHt) / 2 + ' + K('Offset') + ' / 100 * sfR.height;'].join('\n');
        var prog = decoProgress(d) + '\n' + decoDir(d) + '\nvar sfW = sfFw * clamp(sfP, 0, 1.5);';
        setExpr(rc.property('ADBE Vector Rect Size'), geo + '\n' + prog + '\n[sfW, sfH];');
        setExpr(rc.property('ADBE Vector Rect Position'), geo + '\n' + prog + '\nvar sfX = sfCx;\nif (sfDir == 1) { sfX = sfCx - sfFw / 2 + sfW / 2; } else if (sfDir == 2) { sfX = sfCx + sfFw / 2 - sfW / 2; }\n[sfX, sfCy];');
        setExpr(rc.property('ADBE Vector Rect Roundness'), 'Math.max(' + K('Roundness') + ', 0);');
        var fl = addShapeItem(S, ['Marker'], 'ADBE Vector Graphic - Fill', 'Fill');
        setExpr(fl.property('ADBE Vector Fill Color'), K('Color') + ';');
        setExpr(fl.property('ADBE Vector Fill Opacity'), 'clamp(' + K('Opacity') + ', 0, 100);');
        var xf = groupAt(S, ['Marker']).property('ADBE Vector Transform Group');
        setExpr(xf.property('ADBE Vector Anchor'), geo + '\n[sfCx, sfCy];');
        setExpr(xf.property('ADBE Vector Position'), geo + '\n[sfCx, sfCy];');
        setExpr(xf.property('ADBE Vector Skew'), K('Skew') + ';');
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? 100 : 0;');
        return g;
    });

    // Text Underline: underline, strike, overline, double, wavy or zigzag line that draws on
    var UNDERLINE = {
        id: 'textUnderline', title: 'Text Underline', prefix: 'Underline - ', helpers: ['textUnderline'], hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Underline|Strike|Overline|Double|Wavy|Zigzag', 'underline|strike|overline|double|wavy|zigzag'), 'underline'],
            ['color', 'co', 'Color', null, '#c084fc'],
            ['width', 'sl', 'Width', rg(0.5, 60, 'px', 0.5), 6],
            ['offset', 'sl', 'Offset', rg(-200, 200, 'px'), 8],
            ['extend', 'sl', 'Extend', rg(-100, 200, 'px'), 4],
            ['waveSize', 'sl', 'Wave Size', rg(0, 60, 'px', 0.5), 6],
            ['waveLength', 'sl', 'Wave Length', rg(4, 300, 'px'), 36],
            ['direction', 'dd', 'Direction', DECO_DIR, 'auto']
        ].concat(DECO_TIMING)
    };
    function underlinePath(def, second) {
        var K = kx(def, 'parent.'), R = kr(def, 'parent.');
        return ['var sfR = parent.sourceRectAtTime(time, false), sfSty = ' + R('Style') + ';',
            'var sfEx = ' + K('Extend') + ', sfOff = ' + K('Offset') + ', sfAmp = ' + K('Wave Size') + ', sfLen = Math.max(' + K('Wave Length') + ', 4);',
            'var sfX0 = sfR.left - sfEx, sfX1 = sfR.left + sfR.width + sfEx;',
            'if (sfX1 - sfX0 < 1) { sfX1 = sfX0 + 1; }',
            'var sfY = sfR.top + sfR.height + sfOff;',
            'if (sfSty == 2) { sfY = sfR.top + sfR.height * 0.55 + sfOff; } else if (sfSty == 3) { sfY = sfR.top - sfOff; }',
            second ? 'sfY += Math.max(' + K('Width') + ' * 2.2, 6);' : '',
            'var sfPts = [];',
            'if (sfSty == 5 && !' + (second ? 'true' : 'false') + ') {',
            '  var sfN = Math.round(clamp((sfX1 - sfX0) / (sfLen / 8), 2, 400));',
            '  for (var k = 0; k <= sfN; k++) { var sfXx = sfX0 + (sfX1 - sfX0) * k / sfN; sfPts.push([sfXx, sfY + sfAmp * Math.sin(2 * Math.PI * (sfXx - sfX0) / sfLen)]); }',
            '} else if (sfSty == 6 && !' + (second ? 'true' : 'false') + ') {',
            '  var sfM = Math.max(Math.round((sfX1 - sfX0) / (sfLen / 2)), 1);',
            '  for (var j = 0; j <= sfM; j++) { sfPts.push([sfX0 + (sfX1 - sfX0) * j / sfM, sfY + ((j % 2 == 0) ? -sfAmp : sfAmp)]); }',
            '} else { sfPts = [[sfX0, sfY], [sfX1, sfY]]; }',
            'createPath(sfPts, [], [], false);'].join('\n');
    }
    textTool(UNDERLINE, function (L, p, ctx) {
        var d = UNDERLINE, K = kx(d, 'parent.'), R = kr(d, 'parent.');
        var S = decoLayer(ctx, L, d, false);
        var parts = [['Line', false], ['Line 2', true]];
        for (var i = 0; i < parts.length; i++) {
            var nm = parts[i][0];
            addShapeGroup(S, [], nm);
            var pg = addShapeItem(S, [nm], 'ADBE Vector Shape - Group', 'Path');
            setExpr(pg.property('ADBE Vector Shape'), underlinePath(d, parts[i][1]));
            var st = addShapeItem(S, [nm], 'ADBE Vector Graphic - Stroke', 'Stroke');
            setExpr(st.property('ADBE Vector Stroke Color'), K('Color') + ';');
            setExpr(st.property('ADBE Vector Stroke Width'), 'Math.max(' + K('Width') + ', 0);');
            try { st.property('ADBE Vector Stroke Line Cap').setValue(2); st.property('ADBE Vector Stroke Line Join').setValue(2); } catch (eC) {}
            if (parts[i][1]) { setExpr(st.property('ADBE Vector Stroke Opacity'), '(' + R('Style') + ' == 4) ? 100 : 0;'); }
            var tm = addShapeItem(S, [nm], 'ADBE Vector Filter - Trim', 'Trim');
            var pr = decoProgress(d) + '\n' + decoDir(d) + '\nvar sfQ = clamp(sfP, 0, 1) * 100;';
            setExpr(tm.property('ADBE Vector Trim Start'), pr + '\n(sfDir == 2) ? 100 - sfQ : ((sfDir == 3) ? 50 - sfQ / 2 : 0);');
            setExpr(tm.property('ADBE Vector Trim End'), pr + '\n(sfDir == 2) ? 100 : ((sfDir == 3) ? 50 + sfQ / 2 : sfQ);');
        }
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? 100 : 0;');
    });

    // Text Box: a rounded box behind the text with padding, fill and border, that grows, wipes or fades in
    var TEXT_BOX = {
        id: 'textBox', title: 'Text Box', prefix: 'Text Box - ', helpers: ['textBox'], hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Grow|Wipe|Wipe RTL|Fade|Static', 'grow|wipe|wipeRtl|fade|static'), 'grow'],
            ['fill', 'co', 'Fill', null, '#7c3aed'],
            ['fillOpacity', 'sl', 'Fill Opacity', rg(0, 100, '%'), 100],
            ['stroke', 'co', 'Border', null, '#f0abfc'],
            ['strokeWidth', 'sl', 'Border Width', rg(0, 40, 'px', 0.5), 0],
            ['padX', 'sl', 'Padding X', rg(-50, 300, 'px'), 32],
            ['padY', 'sl', 'Padding Y', rg(-50, 300, 'px'), 18],
            ['roundness', 'sl', 'Roundness', rg(0, 300, 'px'), 24]
        ].concat([['mode', 'dd', 'Mode', MODE, 'in'], ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.6], ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]])
    };
    textTool(TEXT_BOX, function (L, p, ctx) {
        var d = TEXT_BOX, K = kx(d, 'parent.'), R = kr(d, 'parent.');
        var S = decoLayer(ctx, L, d, true);
        addShapeGroup(S, [], 'Box');
        var rc = addShapeItem(S, ['Box'], 'ADBE Vector Shape - Rect', 'Rect');
        var geo = ['var sfR = parent.sourceRectAtTime(time, false);',
            'var sfFw = Math.max(sfR.width + 2 * ' + K('Padding X') + ', 0), sfFh = Math.max(sfR.height + 2 * ' + K('Padding Y') + ', 0);',
            'var sfCx = sfR.left + sfR.width / 2, sfCy = sfR.top + sfR.height / 2;',
            decoProgress(d),
            'var sfSty = ' + R('Style') + ';',
            'if (sfSty == 5) { sfP = ' + onX(d, 'parent.') + ' ? 1 : 0; }',
            'var sfW = (sfSty == 2 || sfSty == 3) ? sfFw * clamp(sfP, 0, 1.5) : sfFw;'].join('\n');
        setExpr(rc.property('ADBE Vector Rect Size'), geo + '\n[sfW, sfFh];');
        setExpr(rc.property('ADBE Vector Rect Position'), geo + '\nvar sfX = sfCx;\nif (sfSty == 2) { sfX = sfCx - sfFw / 2 + sfW / 2; } else if (sfSty == 3) { sfX = sfCx + sfFw / 2 - sfW / 2; }\n[sfX, sfCy];');
        setExpr(rc.property('ADBE Vector Rect Roundness'), 'Math.max(' + K('Roundness') + ', 0);');
        var st = addShapeItem(S, ['Box'], 'ADBE Vector Graphic - Stroke', 'Border');
        setExpr(st.property('ADBE Vector Stroke Color'), K('Border') + ';');
        setExpr(st.property('ADBE Vector Stroke Width'), 'Math.max(' + K('Border Width') + ', 0);');
        setExpr(st.property('ADBE Vector Stroke Opacity'), '(' + K('Border Width') + ' > 0) ? 100 : 0;');
        var fl = addShapeItem(S, ['Box'], 'ADBE Vector Graphic - Fill', 'Fill');
        setExpr(fl.property('ADBE Vector Fill Color'), K('Fill') + ';');
        setExpr(fl.property('ADBE Vector Fill Opacity'), 'clamp(' + K('Fill Opacity') + ', 0, 100);');
        var xf = groupAt(S, ['Box']).property('ADBE Vector Transform Group');
        setExpr(xf.property('ADBE Vector Anchor'), geo + '\n[sfCx, sfCy];');
        setExpr(xf.property('ADBE Vector Position'), geo + '\n[sfCx, sfCy];');
        setExpr(xf.property('ADBE Vector Scale'), geo + '\nvar sfK = (sfSty == 1) ? Math.max(sfP, 0) * 100 : 100;\n[sfK, sfK];');
        setExpr(xf.property('ADBE Vector Group Opacity'), geo + '\n(sfSty == 4) ? clamp(sfP, 0, 1) * 100 : ((sfP > 0.001) ? 100 : 0);');
        setExpr(tr(S).property('ADBE Opacity'), liveCode('parent.') + ' ? 100 : 0;');
    });

    // ---------------- Word Emphasis: a range of words changes color, grows and lifts; the rest can dim ----------------
    var EMPHASIS = {
        id: 'wordColor', title: 'Word Emphasis', prefix: 'Emphasis - ', motion: true, hasStart: true,
        controls: [
            ['from', 'sl', 'From', rg(1, 200, '', 1), 1],
            ['to', 'sl', 'To', rg(0, 200, '', 1), 0],
            ['color', 'co', 'Color', null, '#f0abfc'],
            ['scale', 'sl', 'Scale', rg(0, 300, '%'), 112],
            ['lift', 'sl', 'Lift', rg(-200, 200, 'px'), 0],
            ['dim', 'sl', 'Dim Others', rg(0, 100, '%'), 0],
            ['mode', 'dd', 'Mode', dd('In|In and Out|Pulse', 'in|inout|pulse'), 'in'],
            ['rate', 'sl', 'Pulse Rate', rg(0.1, 6, 'Hz', 0.1), 1],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.45],
            ['stagger', 'sl', 'Stagger', rg(0, 0.5, 's', 0.005), 0.06],
            ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0]
        ]
    };
    splitRW(EMPHASIS, ['Hi', 'Dim']);
    function emphasisSel(def, inside) {
        var K = kx(def), R = kr(def);
        return [X_EASE,
            'var sfF = Math.max(Math.round(' + K('From') + '), 1), sfTo = Math.round(' + K('To') + ');',
            'if (sfTo < sfF) { sfTo = sfF; }',
            'var sfIn = (textIndex >= sfF && textIndex <= sfTo);',
            'var sfJ = ' + (inside ? 'textIndex - sfF' : '0') + ';',
            'var sfMode = ' + R('Mode') + ', sfEz = ' + R('Easing') + ', sfD = Math.max(' + K('Duration') + ', 0.001), sfG = Math.max(' + K('Stagger') + ', 0);',
            'var sfT0 = inPoint + ' + K('Start') + ', sfT1 = outPoint - sfD - (sfTo - sfF) * sfG;',
            'var sfP = sfE(clamp((time - sfT0 - sfJ * sfG) / sfD, 0, 1), sfEz);',
            'if (sfMode == 2 && time >= sfT1) { sfP = 1 - sfEi(clamp((time - sfT1 - sfJ * sfG) / sfD, 0, 1), sfEz); }',
            'if (sfMode == 3) { sfP = sfP * (0.5 - 0.5 * Math.cos(2 * Math.PI * ' + K('Pulse Rate') + ' * Math.max(time - sfT0 - sfJ * sfG, 0))); }',
            'if (!' + onX(def) + ' || ' + (inside ? '!sfIn' : 'sfIn') + ') { sfP = 0; }',
            selOut('sfP * 100')].join('\n');
    }
    textTool(EMPHASIS, function (L, p) {
        var d = EMPHASIS, K = kx(d), bo = p.split ? splitIndex(p.split) : 3, Hi = animName(d, 'Hi'), Dm = animName(d, 'Dim');
        addAnimator(L, Hi, ['ADBE Text Fill Color', 'ADBE Text Scale 3D', 'ADBE Text Position 3D'], bo, emphasisSel(d, true));
        setExpr(animProp(L, Hi, 'ADBE Text Fill Color'), K('Color') + ';');
        setExpr(animProp(L, Hi, 'ADBE Text Scale 3D'), 'var sfS = ' + K('Scale') + ';\n[sfS, sfS, 100];');
        setExpr(animProp(L, Hi, 'ADBE Text Position 3D'), '[0, -' + K('Lift') + ', 0];');
        addAnimator(L, Dm, ['ADBE Text Opacity'], bo, emphasisSel(d, false));
        setExpr(animProp(L, Dm, 'ADBE Text Opacity'), 'clamp(100 - ' + K('Dim Others') + ', 0, 100);');
        alignCenter(L);
    });
