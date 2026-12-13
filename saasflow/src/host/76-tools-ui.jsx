    // ==================================================================
    // UI CONTROLS (toggle, progress, slider), FEEDBACK (toast, loader, status icon) AND BURSTS (line burst,
    // confetti, sparkles): shape-layer generators drawn round their own layer's [0, 0], so the layer's
    // position, scale and rotation (and 3D) move them like any layer
    // ==================================================================

    var X_MIX = 'function sfMix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 1]; }';
    var UI_START = ['start', 'sl', 'Start', rg(0, 60, 's', 0.05), 0.3];

    // a generator's shape layer: on the selected layers' centre, or the comp's; re-applying keeps its place
    function genShape(name, id) {
        return function (c, p, ctx, targets) {
            var pos = null, i;
            for (i = 0; i < ctx.sel.length; i++) {
                var O = rigLayerFor(TOOLS[id], ctx.sel[i]);
                if (O) { pos = positionAt(O, c.time); break; }
            }
            if (!pos && targets.length) {
                pos = [0, 0];
                for (i = 0; i < targets.length; i++) {
                    var cc = compCenter(targets[i], c.time);
                    pos[0] += cc[0] / targets.length;
                    pos[1] += cc[1] / targets.length;
                }
            }
            if (!pos) { pos = [c.width / 2, c.height / 2]; }
            var S = newShapeLayer(c, name);
            try { S.label = 10; } catch (e0) {}
            try { tr(S).property('ADBE Position').setValue([pos[0], pos[1]]); } catch (e1) {}
            return S;
        };
    }
    // shape items are set up as soon as they are added: adding the next one invalidates older references,
    // so groups and items are always found again by their path. Values are expression strings.
    function gXf(S, path) { return groupAt(S, path).property('ADBE Vector Transform Group'); }
    function gExpr(S, path, mn, code) { setExpr(gXf(S, path).property(mn), code); }
    function gRect(S, path, name, size, pos, round) {
        var r = addShapeItem(S, path, 'ADBE Vector Shape - Rect', name);
        setExpr(r.property('ADBE Vector Rect Size'), size);
        if (pos) { setExpr(r.property('ADBE Vector Rect Position'), pos); }
        if (round) { setExpr(r.property('ADBE Vector Rect Roundness'), round); }
    }
    function gEllipse(S, path, name, size, pos) {
        var r = addShapeItem(S, path, 'ADBE Vector Shape - Ellipse', name);
        setExpr(r.property('ADBE Vector Ellipse Size'), size);
        if (pos) { setExpr(r.property('ADBE Vector Ellipse Position'), pos); }
    }
    // a path: an expression (createPath ...) or a fixed shape [verts, closed]
    function gPath(S, path, name, code) {
        var it = addShapeItem(S, path, 'ADBE Vector Shape - Group', name);
        if (typeof code === 'string') { setExpr(it.property('ADBE Vector Shape'), code); }
        else {
            var z = [];
            for (var i = 0; i < code[0].length; i++) { z.push([0, 0]); }
            try { it.property('ADBE Vector Shape').setValue(makeShape(code[0], z, z, code[1])); } catch (e) {}
        }
    }
    function gFill(S, path, name, color, opacity) {
        var f = addShapeItem(S, path, 'ADBE Vector Graphic - Fill', name);
        setExpr(f.property('ADBE Vector Fill Color'), color);
        if (opacity) { setExpr(f.property('ADBE Vector Fill Opacity'), opacity); }
    }
    // cap: 1 butt, 2 round (line caps take no expressions: def.update sets them again)
    function gStroke(S, path, name, color, width, opacity, cap) {
        var s = addShapeItem(S, path, 'ADBE Vector Graphic - Stroke', name);
        setExpr(s.property('ADBE Vector Stroke Color'), color);
        setExpr(s.property('ADBE Vector Stroke Width'), width);
        if (opacity) { setExpr(s.property('ADBE Vector Stroke Opacity'), opacity); }
        try { s.property('ADBE Vector Stroke Line Cap').setValue(cap || 2); s.property('ADBE Vector Stroke Line Join').setValue(2); } catch (e) {}
    }
    function gCap(S, path, name, cap) {
        try { findByName(contentsAt(S, path), name).property('ADBE Vector Stroke Line Cap').setValue(cap); } catch (e) {}
    }
    function gDash(S, path, strokeName, dash, gap) {
        var ds = function () { return findByName(contentsAt(S, path), strokeName).property('ADBE Vector Stroke Dashes'); };
        try {
            ds().addProperty('ADBE Vector Stroke Dash 1');
            ds().addProperty('ADBE Vector Stroke Gap 1');
            setExpr(ds().property('ADBE Vector Stroke Dash 1'), dash);
            setExpr(ds().property('ADBE Vector Stroke Gap 1'), gap);
        } catch (e) {}
    }
    function gTrim(S, path, name, start, end, offset) {
        var t = addShapeItem(S, path, 'ADBE Vector Filter - Trim', name);
        if (start) { setExpr(t.property('ADBE Vector Trim Start'), start); }
        if (end) { setExpr(t.property('ADBE Vector Trim End'), end); }
        if (offset) { setExpr(t.property('ADBE Vector Trim Offset'), offset); }
    }
    function gRepeat(S, path, name, copies, pos, rot) {
        var r = addShapeItem(S, path, 'ADBE Vector Filter - Repeater', name);
        setExpr(r.property('ADBE Vector Repeater Copies'), copies);
        var x = r.property('ADBE Vector Repeater Transform');
        setExpr(x.property('ADBE Vector Repeater Position'), pos || '[0, 0];');
        if (rot) { setExpr(x.property('ADBE Vector Repeater Rotation'), rot); }
    }
    // a text layer that belongs to generator S: parented to it (so it goes with it), above it, marked `tag`.
    // Its type is 100 px; the rig scales it with an expression.
    function genText(c, S, tag, str, just) {
        var L = c.layers.addText(str);
        L.name = S.name + ' Text';
        try {
            var sp = sourceTextProp(L), td = sp.value;
            td.fontSize = 100;
            td.applyFill = true;
            td.fillColor = [1, 1, 1];
            td.justification = (just === 'l') ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY;
            sp.setValue(td);
        } catch (e0) {}
        try { L.moveBefore(S); } catch (e1) {}
        L.setParentWithJump(S);
        tr(L).property('ADBE Anchor Point').setValue([0, 0]);
        tr(L).property('ADBE Position').setValue([0, 0]);
        try { L.inPoint = S.inPoint; L.outPoint = S.outPoint; } catch (e2) {}
        mark(L, tag);
        return L;
    }
    // sizes a rig draws at a fixed size (not a slider in px) are set for a comp 1080 pixels on its short side, as
    // the panel's px sliders are: sfCf scales them to this comp, so on a 4K comp they grow with the sliders (the
    // toast's card was twice as wide but no taller, its text half size: self check 11)
    var X_CF = 'var sfCf = Math.min(thisComp.width, thisComp.height) / 1080;';
    // the rig's time: seconds since its layer starts plus Start (px reads another layer's controls)
    function uiTime(d, px) { return '(time - ' + (px || '') + 'inPoint - ' + kx(d, px)('Start') + ')'; }

    // ---------------- Toggle Switch: a knob slides across a track that changes colour ----------------
    creatorTool({
        id: 'uiToggle', title: 'Toggle Switch', prefix: 'Toggle - ',
        controls: [
            ['state', 'dd', 'Switch', dd('Off to On|On to Off', 'on|off'), 'on'],
            ['width', 'sl', 'Width', rg(40, 800, 'px', 1), 160],
            ['onColor', 'co', 'On Color', null, '#7c3aed'],
            ['offColor', 'co', 'Off Color', null, '#3b3450'],
            ['knobColor', 'co', 'Knob Color', null, '#ffffff'],
            ['stretch', 'sl', 'Knob Stretch', rg(0, 100, '%', 1), 35],
            ['press', 'sl', 'Press', rg(0, 30, '%', 0.5), 6],
            ['toggles', 'sl', 'Toggles', rg(1, 12, '', 1), 1],
            ['every', 'sl', 'Toggle Every', rg(0.1, 10, 's', 0.05), 1.2],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Speed', rg(0.05, 2, 's', 0.01), 0.35],
            UI_START
        ]
    }, genShape('SaaSFlow Toggle', 'uiToggle'), function (S) {
        var d = TOOLS.uiToggle, K = kx(d), R = kr(d);
        // sfX: knob 0 (off side) to 1 (on side); sfMv: 0..1..0 while it moves
        var g = [X_EASE,
            'var sfW = Math.max(' + K('Width') + ', 1), sfH = sfW * 0.56, sfPd = sfH * 0.1, sfKd = sfH - 2 * sfPd;',
            'var sfD = Math.max(' + K('Speed') + ', 0.01), sfN = Math.max(Math.round(' + K('Toggles') + '), 1), sfG = Math.max(' + K('Toggle Every') + ', sfD);',
            'var sfZ = ' + R('Easing') + ', sfT = ' + uiTime(d) + ';',
            'var sfS0 = (' + R('Switch') + ' == 1) ? 0 : 1, sfX = sfS0, sfMv = 0;',
            'if (' + onX(d) + ') {',
            '  for (var i = 0; i < sfN; i++) {',
            '    var sfU = clamp((sfT - i * sfG) / sfD, 0, 1);',
            '    if (sfU <= 0) { break; }',
            '    var sfFr = (i % 2 == 0) ? sfS0 : 1 - sfS0;',
            '    sfX = sfFr + (1 - 2 * sfFr) * sfE(sfU, sfZ);',
            '    sfMv = (sfU < 1) ? Math.sin(Math.PI * sfU) : 0;',
            '  }',
            '}',
            'var sfC = clamp(sfX, 0, 1);'].join('\n') + '\n';
        var ksz = g + '[sfKd * (1 + clamp(' + K('Knob Stretch') + ', 0, 100) / 100 * 0.6 * sfMv), sfKd];';
        var kpos = g + 'var sfKx = -sfW / 2 + sfPd + sfKd / 2 + (sfW - 2 * sfPd - sfKd) * sfX;\n';
        addShapeGroup(S, [], 'Toggle');
        addShapeGroup(S, ['Toggle'], 'Knob');
        gRect(S, ['Toggle', 'Knob'], 'Knob Shape', ksz, null, g + 'sfKd / 2;');
        gFill(S, ['Toggle', 'Knob'], 'Knob Fill', K('Knob Color') + ';');
        addShapeGroup(S, ['Toggle'], 'Knob Shadow');
        gRect(S, ['Toggle', 'Knob Shadow'], 'Shadow Shape', ksz, null, g + 'sfKd / 2;');
        gFill(S, ['Toggle', 'Knob Shadow'], 'Shadow Fill', '[0, 0, 0, 1];', '22;');
        addShapeGroup(S, ['Toggle'], 'Track');
        gRect(S, ['Toggle', 'Track'], 'Track Shape', g + '[sfW, sfH];', null, g + 'sfH / 2;');
        gFill(S, ['Toggle', 'Track'], 'Track Fill', g + X_MIX + '\nsfMix(' + K('Off Color') + ', ' + K('On Color') + ', sfC);');
        gExpr(S, ['Toggle', 'Knob'], 'ADBE Vector Position', kpos + '[sfKx, 0];');
        gExpr(S, ['Toggle', 'Knob Shadow'], 'ADBE Vector Position', kpos + '[sfKx, sfH * 0.05];');
        gExpr(S, ['Toggle'], 'ADBE Vector Scale', g + 'var sfP = 100 - clamp(' + K('Press') + ', 0, 30) * sfMv;\n[sfP, sfP];');
    });

    // ---------------- Progress: a bar, a ring or segments filling up, with a live percent label ----------------
    function progCode(d, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE,
            'var sfSt = ' + R('Style') + ', sfW = Math.max(' + K('Size') + ', 1), sfTh = Math.max(' + K('Thickness') + ', 0.5);',
            'var sfU = clamp(' + uiTime(d, px) + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1);',
            'var sfA = clamp(' + K('From') + ', 0, 100) / 100, sfB = clamp(' + K('To') + ', 0, 100) / 100;',
            'var sfP = (' + onX(d, px) + ') ? clamp(sfA + (sfB - sfA) * sfE(sfU, ' + R('Easing') + '), 0, 1) : sfB;'].join('\n') + '\n';
    }
    function progCaps(S, p) {
        if (!p.hasOwnProperty('round')) { return; }
        var cap = isOn(p.round) ? 2 : 1;
        gCap(S, ['Ring Fill'], 'Ring Stroke', cap);
        gCap(S, ['Ring Track'], 'Ring Track Stroke', cap);
    }
    creatorTool({
        id: 'uiProgress', title: 'Progress Bar', prefix: 'Progress - ', helpers: ['uiProgressLabel'],
        controls: [
            ['style', 'dd', 'Style', dd('Bar|Ring|Segments', 'bar|ring|seg'), 'bar'],
            ['from', 'sl', 'From', rg(0, 100, '%', 1), 0],
            ['to', 'sl', 'To', rg(0, 100, '%', 1), 100],
            ['size', 'sl', 'Size', rg(20, 2000, 'px', 1), 640],
            ['thickness', 'sl', 'Thickness', rg(1, 200, 'px', 0.5), 16],
            ['segments', 'sl', 'Segments', rg(2, 40, '', 1), 10],
            ['segGap', 'sl', 'Segment Gap', rg(0, 60, 'px', 0.5), 8],
            ['color', 'co', 'Color', null, '#a855f7'],
            ['endColor', 'co', 'End Color', null, '#f0abfc'],
            ['trackColor', 'co', 'Track Color', null, '#2a2338'],
            ['trackOpacity', 'sl', 'Track Opacity', rg(0, 100, '%', 1), 100],
            ['round', 'cb', 'Round Ends', null, true],
            ['label', 'cb', 'Percent Label', null, true],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.1, 30, 's', 0.05), 2],
            UI_START
        ],
        update: progCaps
    }, genShape('SaaSFlow Progress', 'uiProgress'), function (S, p, ctx) {
        var d = TOOLS.uiProgress, K = kx(d), g = progCode(d, '');
        var mix = X_MIX + '\nsfMix(' + K('Color') + ', ' + K('End Color') + ', sfP);';
        var rnd = g + '(' + K('Round Ends') + ' != 0) ? sfTh / 2 : 0;';
        var tOp = 'clamp(' + K('Track Opacity') + ', 0, 100);', cap = isOn(p.round === undefined ? true : p.round) ? 2 : 1;
        addShapeGroup(S, [], 'Bar Fill');
        gRect(S, ['Bar Fill'], 'Fill Shape', g + '[sfW * sfP, sfTh];', g + '[-sfW / 2 + sfW * sfP / 2, 0];', rnd);
        gFill(S, ['Bar Fill'], 'Fill', g + mix);
        addShapeGroup(S, [], 'Bar Track');
        gRect(S, ['Bar Track'], 'Track Shape', g + '[sfW, sfTh];', null, rnd);
        gFill(S, ['Bar Track'], 'Track', K('Track Color') + ';', tOp);
        // ring: an ellipse path starts at 12 o'clock and runs clockwise
        addShapeGroup(S, [], 'Ring Fill');
        gEllipse(S, ['Ring Fill'], 'Ring Shape', g + '[sfW, sfW];');
        gTrim(S, ['Ring Fill'], 'Ring Trim', null, g + 'sfP * 100;', null);
        gStroke(S, ['Ring Fill'], 'Ring Stroke', g + mix, g + 'sfTh;', null, cap);
        addShapeGroup(S, [], 'Ring Track');
        gEllipse(S, ['Ring Track'], 'Track Ring Shape', g + '[sfW, sfW];');
        gStroke(S, ['Ring Track'], 'Ring Track Stroke', K('Track Color') + ';', g + 'sfTh;', tOp, cap);
        // segments: one dashed line; the fill is trimmed to whole segments
        var seg = g + 'var sfN = Math.max(Math.round(' + K('Segments') + '), 1), sfGp = Math.max(' + K('Segment Gap') + ', 0);\nvar sfSl = Math.max((sfW - sfGp * (sfN - 1)) / sfN, 0.1);\n';
        var line = g + 'createPath([[-sfW / 2, 0], [sfW / 2, 0]], [], [], false);';
        addShapeGroup(S, [], 'Seg Fill');
        gPath(S, ['Seg Fill'], 'Seg Line', line);
        gTrim(S, ['Seg Fill'], 'Seg Trim', null, seg + 'var sfQ = Math.floor(sfP * sfN + 0.0001);\n(sfQ < 1) ? 0 : clamp((sfQ * (sfSl + sfGp) - sfGp) / sfW * 100, 0, 100);', null);
        gStroke(S, ['Seg Fill'], 'Seg Stroke', g + mix, g + 'sfTh;', null, 1);
        gDash(S, ['Seg Fill'], 'Seg Stroke', seg + 'sfSl;', seg + 'sfGp;');
        addShapeGroup(S, [], 'Seg Track');
        gPath(S, ['Seg Track'], 'Seg Track Line', line);
        gStroke(S, ['Seg Track'], 'Seg Track Stroke', K('Track Color') + ';', g + 'sfTh;', tOp, 1);
        gDash(S, ['Seg Track'], 'Seg Track Stroke', seg + 'sfSl;', seg + 'sfGp;');
        gExpr(S, ['Bar Fill'], 'ADBE Vector Group Opacity', g + '(sfSt == 1 && sfP > 0.0005) ? 100 : 0;');
        gExpr(S, ['Bar Track'], 'ADBE Vector Group Opacity', g + '(sfSt == 1) ? 100 : 0;');
        gExpr(S, ['Ring Fill'], 'ADBE Vector Group Opacity', g + '(sfSt == 2 && sfP > 0.0005) ? 100 : 0;');
        gExpr(S, ['Ring Track'], 'ADBE Vector Group Opacity', g + '(sfSt == 2) ? 100 : 0;');
        gExpr(S, ['Seg Fill'], 'ADBE Vector Group Opacity', g + '(sfSt == 3) ? 100 : 0;');
        gExpr(S, ['Seg Track'], 'ADBE Vector Group Opacity', g + '(sfSt == 3) ? 100 : 0;');
        // the percent label (100 px type, scaled): above the bar's head, or centred in the ring
        var L = genText(ctx.comp, S, 'uiProgressLabel', '0%', 'c'), gp = progCode(d, 'parent.'), Kp = kx(d, 'parent.');
        var fs = gp + X_CF + '\nvar sfFs = (sfSt == 2) ? sfW * 0.22 : Math.max(sfTh * 1.6, 26 * sfCf), sfS = sfFs / 100;\n';
        setExpr(sourceTextProp(L), gp + 'Math.round(sfP * 100) + "%";');
        setExpr(tr(L).property('ADBE Scale'), fs + '[sfS * 100, sfS * 100];');
        setExpr(tr(L).property('ADBE Position'), fs + 'var sfR = sourceRectAtTime(time, false), sfHw = sfR.width * sfS / 2;\n' +
            '(sfSt == 2) ? [0, -(sfR.top + sfR.height / 2) * sfS] : [Math.max(Math.min(-sfW / 2 + sfW * sfP, sfW / 2 - sfHw), -sfW / 2 + sfHw), -sfTh / 2 - 14 * sfCf];');
        setExpr(tr(L).property('ADBE Opacity'), '(' + Kp('Percent Label') + ' != 0) ? 100 : 0;');
    });

    // ---------------- Slider: the knob is dragged from one value to another; the fill and a value bubble follow ----------------
    function sliderCode(d, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE, X_CF,
            'var sfW = Math.max(' + K('Width') + ', 1), sfTh = Math.max(' + K('Thickness') + ', 0.5), sfKd = Math.max(' + K('Knob Size') + ', 1);',
            'var sfU = clamp(' + uiTime(d, px) + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1);',
            'var sfA = clamp(' + K('From') + ', 0, 100), sfB = clamp(' + K('To') + ', 0, 100);',
            'var sfV = sfA + (sfB - sfA) * sfE(sfU, ' + R('Easing') + '), sfMv = (sfU > 0 && sfU < 1) ? Math.sin(Math.PI * sfU) : 0;',
            'if (!' + onX(d, px) + ') { sfV = sfB; sfMv = 0; }',
            'var sfVc = clamp(sfV, 0, 100), sfX = -sfW / 2 + sfW * sfVc / 100, sfBw = sfKd * 2.1, sfBh = sfKd * 1.3, sfBy = -sfKd / 2 - 14 * sfCf - sfBh * 0.75;'].join('\n') + '\n';
    }
    creatorTool({
        id: 'uiSlider', title: 'Slider', prefix: 'Slider - ', helpers: ['uiSliderLabel'],
        controls: [
            ['from', 'sl', 'From', rg(0, 100, '', 0.1), 20],
            ['to', 'sl', 'To', rg(0, 100, '', 0.1), 75],
            ['width', 'sl', 'Width', rg(40, 2000, 'px', 1), 560],
            ['thickness', 'sl', 'Thickness', rg(1, 60, 'px', 0.5), 8],
            ['knob', 'sl', 'Knob Size', rg(4, 200, 'px', 0.5), 32],
            ['color', 'co', 'Fill Color', null, '#a855f7'],
            ['trackColor', 'co', 'Track Color', null, '#2f2840'],
            ['knobColor', 'co', 'Knob Color', null, '#ffffff'],
            ['ticks', 'sl', 'Ticks', rg(0, 20, '', 1), 0],
            ['halo', 'cb', 'Drag Halo', null, true],
            ['bubble', 'cb', 'Value Bubble', null, true],
            ['decimals', 'sl', 'Decimals', rg(0, 2, '', 1), 0],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 20, 's', 0.05), 1.2],
            UI_START
        ]
    }, genShape('SaaSFlow Slider', 'uiSlider'), function (S, p, ctx) {
        var d = TOOLS.uiSlider, K = kx(d), g = sliderCode(d, '');
        addShapeGroup(S, [], 'Bubble');
        gRect(S, ['Bubble'], 'Bubble Box', g + '[sfBw, sfBh];', null, g + 'sfBh * 0.3;');
        gPath(S, ['Bubble'], 'Bubble Tip', g + 'createPath([[-sfBh * 0.2, sfBh / 2 - 1], [sfBh * 0.2, sfBh / 2 - 1], [0, sfBh / 2 + sfBh * 0.22]], [], [], true);');
        gFill(S, ['Bubble'], 'Bubble Fill', K('Fill Color') + ';');
        addShapeGroup(S, [], 'Knob');
        gEllipse(S, ['Knob'], 'Knob Shape', g + 'var sfD = sfKd * (1 + 0.12 * sfMv);\n[sfD, sfD];');
        gFill(S, ['Knob'], 'Knob Fill', K('Knob Color') + ';');
        addShapeGroup(S, [], 'Halo');
        gEllipse(S, ['Halo'], 'Halo Shape', g + 'var sfD = sfKd * (1 + 1.1 * sfMv);\n[sfD, sfD];');
        gFill(S, ['Halo'], 'Halo Fill', K('Fill Color') + ';', g + '(' + K('Drag Halo') + ' != 0) ? 30 * sfMv : 0;');
        addShapeGroup(S, [], 'Fill');
        gRect(S, ['Fill'], 'Fill Shape', g + '[sfW * sfVc / 100, sfTh];', g + '[-sfW / 2 + sfW * sfVc / 200, 0];', g + 'sfTh / 2;');
        gFill(S, ['Fill'], 'Fill Color', K('Fill Color') + ';');
        addShapeGroup(S, [], 'Track');
        gRect(S, ['Track'], 'Track Shape', g + '[sfW, sfTh];', null, g + 'sfTh / 2;');
        gFill(S, ['Track'], 'Track Fill', K('Track Color') + ';');
        addShapeGroup(S, [], 'Ticks');
        gRect(S, ['Ticks'], 'Tick', g + '[2 * sfCf, sfTh * 1.6];', g + '[-sfW / 2, sfTh * 2.2];');
        gFill(S, ['Ticks'], 'Tick Fill', K('Track Color') + ';');
        gRepeat(S, ['Ticks'], 'Tick Repeat', 'var sfN = Math.round(' + K('Ticks') + ');\n(sfN > 0) ? sfN + 1 : 0;', g + '[sfW / Math.max(Math.round(' + K('Ticks') + '), 1), 0];');
        gExpr(S, ['Knob'], 'ADBE Vector Position', g + '[sfX, 0];');
        gExpr(S, ['Halo'], 'ADBE Vector Position', g + '[sfX, 0];');
        gExpr(S, ['Bubble'], 'ADBE Vector Position', g + '[sfX, sfBy];');
        gExpr(S, ['Bubble'], 'ADBE Vector Group Opacity', '(' + K('Value Bubble') + ' != 0) ? 100 : 0;');
        var L = genText(ctx.comp, S, 'uiSliderLabel', '0', 'c'), gp = sliderCode(d, 'parent.'), Kp = kx(d, 'parent.');
        var fs = gp + 'var sfS = sfKd * 0.6 / 100;\n';
        setExpr(sourceTextProp(L), gp + 'sfV.toFixed(Math.round(clamp(' + Kp('Decimals') + ', 0, 2)));');
        setExpr(tr(L).property('ADBE Scale'), fs + '[sfS * 100, sfS * 100];');
        setExpr(tr(L).property('ADBE Position'), fs + 'var sfR = sourceRectAtTime(time, false);\n[sfX, sfBy - (sfR.top + sfR.height / 2) * sfS];');
        setExpr(tr(L).property('ADBE Opacity'), '(' + Kp('Value Bubble') + ' != 0) ? 100 : 0;');
    });

    // ---------------- Toast: a notification card slides in, holds with a timer line, and slides away ----------------
    var TOAST_COLORS = ['[0.133, 0.773, 0.369, 1]', '[0.231, 0.510, 0.965, 1]', '[0.961, 0.620, 0.043, 1]', '[0.937, 0.267, 0.267, 1]'];
    var TOAST_GLYPHS = [
        ['Glyph Success', [[[[-9, 0.5], [-3, 7], [9.5, -6.5]], false]]],
        ['Glyph Info', [[[[0, -2], [0, 9]], false], [[[0, -9], [0, -8.6]], false]]],
        ['Glyph Warning', [[[[0, -9], [0, 3]], false], [[[0, 8.6], [0, 9]], false]]],
        ['Glyph Error', [[[[-7, -7], [7, 7]], false], [[[7, -7], [-7, 7]], false]]]
    ];
    function toastCode(d, px) {
        var K = kx(d, px), R = kr(d, px), tx = px ? 'thisLayer' : 'effect("SaaSFlow Toast Text")(1)';
        return [X_EASE, X_CF,
            'var sfTw = 0;',
            'try { var sfTx = ' + tx + ', sfTr = sfTx.sourceRectAtTime(time, false); sfTw = sfTr.width * 0.3 * sfCf; } catch (eTx) { sfTw = 0; }',
            'var sfW = Math.max(' + K('Min Width') + ', sfTw + 112 * sfCf), sfH = 88 * sfCf;',
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfHo = Math.max(' + K('Hold') + ', 0), sfZ = ' + R('Easing') + ', sfT = ' + uiTime(d, px) + ';',
            'var sfKi = sfE(clamp(sfT / sfD, 0, 1), sfZ), sfKo = sfEi(clamp((sfT - sfD - sfHo) / sfD, 0, 1), 1);',
            'if (!' + onX(d, px) + ') { sfKi = 1; sfKo = 0; }',
            'var sfFr = ' + R('Slide From') + ', sfDs = ' + K('Slide Distance') + ', sfOff = (1 - sfKi) + sfKo, sfVis = clamp(Math.min(sfKi, 1), 0, 1) * (1 - sfKo);',
            'var sfOx = (sfFr == 3) ? sfDs * sfOff : ((sfFr == 4) ? -sfDs * sfOff : 0), sfOy = (sfFr == 1) ? -sfDs * sfOff : ((sfFr == 2) ? sfDs * sfOff : 0);',
            'var sfSc = (sfFr == 5) ? 100 * (0.6 + 0.4 * (1 - Math.min(sfOff, 1))) : 100;',
            'var sfTi = clamp((sfT - sfD) / Math.max(sfHo, 0.01), 0, 1);',
            'var sfTp = ' + R('Type') + ', sfAc = (' + K('Auto Accent') + ' != 0) ? [' + TOAST_COLORS.join(', ') + '][clamp(sfTp, 1, 4) - 1] : ' + K('Accent') + ';'].join('\n') + '\n';
    }
    creatorTool({
        id: 'uiToast', title: 'Toast Notification', prefix: 'Toast - ', helpers: ['uiToastText'],
        controls: [
            ['type', 'dd', 'Type', dd('Success|Info|Warning|Error', 'success|info|warning|error'), 'success'],
            ['from', 'dd', 'Slide From', dd('Top|Bottom|Right|Left|Scale', 'top|bottom|right|left|scale'), 'top'],
            ['autoColor', 'cb', 'Auto Accent', null, true],
            ['accent', 'co', 'Accent', null, '#a855f7'],
            ['card', 'co', 'Card Color', null, '#1c1628'],
            ['textColor', 'co', 'Text Color', null, '#ffffff'],
            ['cardOpacity', 'sl', 'Card Opacity', rg(0, 100, '%', 1), 96],
            ['border', 'sl', 'Border', rg(0, 10, 'px', 0.5), 1],
            ['minWidth', 'sl', 'Min Width', rg(120, 1600, 'px', 1), 480],
            ['roundness', 'sl', 'Roundness', rg(0, 44, 'px', 0.5), 16],
            ['distance', 'sl', 'Slide Distance', rg(0, 1200, 'px', 1), 140],
            ['timer', 'cb', 'Timer Line', null, true],
            ['hold', 'sl', 'Hold', rg(0, 20, 's', 0.05), 2.5],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 3, 's', 0.05), 0.5],
            UI_START
        ]
    }, genShape('SaaSFlow Toast', 'uiToast'), function (S, p, ctx) {
        var d = TOOLS.uiToast, K = kx(d), R = kr(d), g = toastCode(d, ''), i, k;
        // the message is a text layer of its own (edit it like any text); the card grows with it
        var L = genText(ctx.comp, S, 'uiToastText', 'Changes saved', 'l');
        var ref = addFx(S, 'ADBE Layer Control', 'SaaSFlow Toast Text');
        try { ref.property(1).setValue(L.index); } catch (e0) {}
        addShapeGroup(S, [], 'Toast');
        addShapeGroup(S, ['Toast'], 'Timer');
        gRect(S, ['Toast', 'Timer'], 'Timer Bar', g + 'var sfTl = (sfW - 32 * sfCf) * (1 - sfTi);\n[sfTl, 3 * sfCf];', g + '[-sfW / 2 + 16 * sfCf + (sfW - 32 * sfCf) * (1 - sfTi) / 2, sfH / 2 - 7 * sfCf];', g + '1.5 * sfCf;');
        gFill(S, ['Toast', 'Timer'], 'Timer Fill', g + 'sfAc;');
        for (i = 0; i < TOAST_GLYPHS.length; i++) {
            var gn = TOAST_GLYPHS[i][0], gl = TOAST_GLYPHS[i][1];
            addShapeGroup(S, ['Toast'], gn);
            for (k = 0; k < gl.length; k++) { gPath(S, ['Toast', gn], 'Stroke Path ' + (k + 1), gl[k]); }
            gTrim(S, ['Toast', gn], 'Draw', null, g + '100 * sfE(clamp((sfT - sfD * 0.6) / 0.35, 0, 1), 1);', null);
            gStroke(S, ['Toast', gn], 'Glyph Stroke', g + 'sfAc;', '3.5;', null, 2);
        }
        addShapeGroup(S, ['Toast'], 'Icon');
        gEllipse(S, ['Toast', 'Icon'], 'Icon Disc', g + '[44 * sfCf, 44 * sfCf];');
        gFill(S, ['Toast', 'Icon'], 'Icon Fill', g + 'sfAc;', '20;');
        addShapeGroup(S, ['Toast'], 'Card');
        gRect(S, ['Toast', 'Card'], 'Card Shape', g + '[sfW, sfH];', null, g + 'clamp(' + K('Roundness') + ', 0, sfH / 2);');
        gStroke(S, ['Toast', 'Card'], 'Card Border', '[1, 1, 1, 1];', 'Math.max(' + K('Border') + ', 0);', '(' + K('Border') + ' > 0) ? 14 : 0;', 1);
        gFill(S, ['Toast', 'Card'], 'Card Fill', K('Card Color') + ';', 'clamp(' + K('Card Opacity') + ', 0, 100);');
        var iconAt = g + '[-sfW / 2 + 44 * sfCf, 0];';
        for (i = 0; i < TOAST_GLYPHS.length; i++) {
            gExpr(S, ['Toast', TOAST_GLYPHS[i][0]], 'ADBE Vector Position', iconAt);
            gExpr(S, ['Toast', TOAST_GLYPHS[i][0]], 'ADBE Vector Scale', g + '[100 * sfCf, 100 * sfCf];');
            gExpr(S, ['Toast', TOAST_GLYPHS[i][0]], 'ADBE Vector Group Opacity', g + '(sfTp == ' + (i + 1) + ') ? 100 : 0;');
        }
        gExpr(S, ['Toast', 'Icon'], 'ADBE Vector Position', iconAt);
        gExpr(S, ['Toast', 'Timer'], 'ADBE Vector Group Opacity', g + '(' + K('Timer Line') + ' != 0 && sfTi < 1) ? 100 : 0;');
        gExpr(S, ['Toast'], 'ADBE Vector Position', g + '[sfOx, sfOy];');
        gExpr(S, ['Toast'], 'ADBE Vector Scale', g + '[sfSc, sfSc];');
        gExpr(S, ['Toast'], 'ADBE Vector Group Opacity', g + '100 * sfVis;');
        var sh = rigFx(S, d, 'ADBE Drop Shadow', 'Shadow FX'), cf = Math.min(ctx.comp.width, ctx.comp.height) / 1080;
        if (sh) {
            setParam(sh, ['ADBE Drop Shadow-0003', 3], 180);
            setParam(sh, ['ADBE Drop Shadow-0004', 4], 12 * cf);
            setParam(sh, ['ADBE Drop Shadow-0005', 5], 36 * cf);
            wirePct(sh, ['ADBE Drop Shadow-0002', 2], '45');
        }
        // the message: 30 px type (at 1080), right of the icon, vertically centred; it slides and fades with the card
        var gt = toastCode(d, 'parent.');
        setExpr(tr(L).property('ADBE Scale'), gt + '[30 * sfCf * sfSc / 100, 30 * sfCf * sfSc / 100];');
        setExpr(tr(L).property('ADBE Position'), gt + 'var sfR = sourceRectAtTime(time, false), sfK = sfSc / 100;\n[sfOx + (-sfW / 2 + 84 * sfCf) * sfK, sfOy - (sfR.top + sfR.height / 2) * 0.3 * sfCf * sfK];');
        setExpr(tr(L).property('ADBE Opacity'), gt + '100 * sfVis;');
        var tc = addFx(L, 'ADBE Fill', 'SaaSFlow Toast Text Color');
        wire(tc, [[['ADBE Fill-0002', 3], kx(d, 'parent.')('Text Color') + ';']]);
    });

    // ---------------- Loader: spinner ring, bouncing dots, equalizer bars or a pulse ----------------
    creatorTool({
        id: 'uiLoader', title: 'Loader', prefix: 'Loader - ',
        controls: [
            ['style', 'dd', 'Style', dd('Ring|Dots|Bars|Pulse', 'ring|dots|bars|pulse'), 'ring'],
            ['size', 'sl', 'Size', rg(8, 800, 'px', 1), 96],
            ['thickness', 'sl', 'Thickness', rg(1, 80, 'px', 0.5), 9],
            ['color', 'co', 'Color', null, '#a855f7'],
            ['color2', 'co', 'Second Color', null, '#f0abfc'],
            ['trackOpacity', 'sl', 'Track Opacity', rg(0, 100, '%', 1), 18],
            ['count', 'sl', 'Count', rg(2, 8, '', 1), 3],
            ['speed', 'sl', 'Speed', rg(0.05, 5, 'x', 0.05), 1],
            ['fade', 'sl', 'Fade In and Out', rg(0, 2, 's', 0.05), 0.25]
        ]
    }, genShape('SaaSFlow Loader', 'uiLoader'), function (S) {
        var d = TOOLS.uiLoader, K = kx(d), R = kr(d), i;
        var g = [X_MIX,
            'var sfSt = ' + R('Style') + ', sfSz = Math.max(' + K('Size') + ', 1), sfTh = Math.max(' + K('Thickness') + ', 0.5);',
            'var sfC = (' + onX(d) + ') ? (time - inPoint) * Math.max(' + K('Speed') + ', 0) : 0, sfN = clamp(Math.round(' + K('Count') + '), 2, 8);',
            'var sfSp = sfSz / sfN, sfC1 = ' + K('Color') + ', sfC2 = ' + K('Second Color') + ';'].join('\n') + '\n';
        var wave = 'var sfWv = 0.5 - 0.5 * Math.cos(Math.PI * sfC);\n';
        addShapeGroup(S, [], 'Loader');
        addShapeGroup(S, ['Loader'], 'Ring Arc');
        gEllipse(S, ['Loader', 'Ring Arc'], 'Arc Shape', g + '[sfSz, sfSz];');
        gTrim(S, ['Loader', 'Ring Arc'], 'Arc Trim', null, g + wave + '14 + 56 * sfWv;', g + 'sfC * 360 + 90 * Math.sin(Math.PI * sfC);');
        gStroke(S, ['Loader', 'Ring Arc'], 'Arc Stroke', g + wave + 'sfMix(sfC1, sfC2, sfWv);', g + 'sfTh;', null, 2);
        addShapeGroup(S, ['Loader'], 'Ring Track');
        gEllipse(S, ['Loader', 'Ring Track'], 'Track Shape', g + '[sfSz, sfSz];');
        gStroke(S, ['Loader', 'Ring Track'], 'Track Stroke', g + 'sfC1;', g + 'sfTh;', 'clamp(' + K('Track Opacity') + ', 0, 100);', 1);
        for (i = 0; i < 8; i++) {
            var ix = g + 'var sfI = ' + i + ', sfX = (sfI - (sfN - 1) / 2) * sfSp;\n';
            var dot = ix + 'var sfB = Math.max(0, Math.sin(2 * Math.PI * (sfC - sfI * 0.14)));\n';
            var bar = ix + 'var sfB = 0.5 + 0.5 * Math.sin(2 * Math.PI * (sfC - sfI * 0.12));\n';
            addShapeGroup(S, ['Loader'], 'Dot ' + (i + 1));
            gEllipse(S, ['Loader', 'Dot ' + (i + 1)], 'Dot Shape', dot + 'var sfD = Math.max(sfSp * 0.55, 1) * (0.8 + 0.2 * sfB);\n[sfD, sfD];', dot + '[sfX, -sfB * sfSz * 0.22];');
            gFill(S, ['Loader', 'Dot ' + (i + 1)], 'Dot Fill', dot + 'sfMix(sfC1, sfC2, sfB);');
            addShapeGroup(S, ['Loader'], 'Bar ' + (i + 1));
            gRect(S, ['Loader', 'Bar ' + (i + 1)], 'Bar Shape', bar + '[Math.max(sfSp * 0.5, 1), sfSz * (0.3 + 0.7 * sfB)];', bar + '[sfX, 0];', bar + 'sfSp * 0.25;');
            gFill(S, ['Loader', 'Bar ' + (i + 1)], 'Bar Fill', bar + 'sfMix(sfC1, sfC2, sfB);');
        }
        for (i = 0; i < 2; i++) {
            var pu = g + 'var sfPh = sfC * 0.8 + ' + (i * 0.5) + ';\nsfPh = sfPh - Math.floor(sfPh);\n';
            addShapeGroup(S, ['Loader'], 'Pulse ' + (i + 1));
            gEllipse(S, ['Loader', 'Pulse ' + (i + 1)], 'Pulse Shape', pu + '[sfSz * sfPh, sfSz * sfPh];');
            gStroke(S, ['Loader', 'Pulse ' + (i + 1)], 'Pulse Stroke', g + 'sfC1;', g + 'sfTh * 0.6;', pu + '100 * (1 - sfPh);', 1);
        }
        addShapeGroup(S, ['Loader'], 'Pulse Core');
        gEllipse(S, ['Loader', 'Pulse Core'], 'Core Shape', g + 'var sfD = sfSz * 0.3 * (1 + 0.12 * Math.sin(2 * Math.PI * sfC));\n[sfD, sfD];');
        gFill(S, ['Loader', 'Pulse Core'], 'Core Fill', g + 'sfC2;');
        gExpr(S, ['Loader', 'Ring Arc'], 'ADBE Vector Group Opacity', g + '(sfSt == 1) ? 100 : 0;');
        gExpr(S, ['Loader', 'Ring Track'], 'ADBE Vector Group Opacity', g + '(sfSt == 1) ? 100 : 0;');
        for (i = 0; i < 8; i++) {
            gExpr(S, ['Loader', 'Dot ' + (i + 1)], 'ADBE Vector Group Opacity', g + '(sfSt == 2 && ' + i + ' < sfN) ? 100 : 0;');
            gExpr(S, ['Loader', 'Bar ' + (i + 1)], 'ADBE Vector Group Opacity', g + '(sfSt == 3 && ' + i + ' < sfN) ? 100 : 0;');
        }
        gExpr(S, ['Loader', 'Pulse 1'], 'ADBE Vector Group Opacity', g + '(sfSt == 4) ? 100 : 0;');
        gExpr(S, ['Loader', 'Pulse 2'], 'ADBE Vector Group Opacity', g + '(sfSt == 4) ? 100 : 0;');
        gExpr(S, ['Loader', 'Pulse Core'], 'ADBE Vector Group Opacity', g + '(sfSt == 4) ? 100 : 0;');
        gExpr(S, ['Loader'], 'ADBE Vector Group Opacity', 'var sfF = Math.max(' + K('Fade In and Out') + ', 0.001);\n100 * clamp(Math.min((time - inPoint) / sfF, (outPoint - time) / sfF), 0, 1);');
    });

    // ---------------- Status Icon: a ring draws, fills, the check (cross, !, i) draws, and it pops ----------------
    var STATUS_GLYPHS = [
        ['Check', [[[[-42, 2], [-12, 32], [45, -30]], false]]],
        ['Cross', [[[[-32, -32], [32, 32]], false], [[[32, -32], [-32, 32]], false]]],
        ['Exclaim', [[[[0, -44], [0, 14]], false], [[[0, 38], [0, 40]], false]]],
        ['Info', [[[[0, -40], [0, -38]], false], [[[0, -12], [0, 44]], false]]]
    ];
    creatorTool({
        id: 'uiStatus', title: 'Status Icon', prefix: 'Status - ',
        controls: [
            ['type', 'dd', 'Type', dd('Success|Error|Warning|Info', 'success|error|warning|info'), 'success'],
            ['look', 'dd', 'Look', dd('Filled|Outline|Soft', 'filled|outline|soft'), 'filled'],
            ['autoColor', 'cb', 'Auto Color', null, true],
            ['color', 'co', 'Color', null, '#a855f7'],
            ['size', 'sl', 'Size', rg(16, 1000, 'px', 1), 180],
            ['thickness', 'sl', 'Thickness', rg(1, 60, 'px', 0.5), 10],
            ['burst', 'cb', 'Burst', null, true],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.1, 5, 's', 0.05), 1.1],
            UI_START
        ]
    }, genShape('SaaSFlow Status', 'uiStatus'), function (S) {
        var d = TOOLS.uiStatus, K = kx(d), R = kr(d), i, k;
        var g = [X_EASE,
            'var sfTp = clamp(' + R('Type') + ', 1, 4), sfLk = ' + R('Look') + ', sfSz = Math.max(' + K('Size') + ', 1), sfTh = Math.max(' + K('Thickness') + ', 0.5);',
            'var sfU = (' + onX(d) + ') ? ' + uiTime(d) + ' / Math.max(' + K('Duration') + ', 0.01) : 1;',
            'var sfCol = (' + K('Auto Color') + ' != 0) ? [[0.133, 0.773, 0.369, 1], [0.937, 0.267, 0.267, 1], [0.961, 0.620, 0.043, 1], [0.231, 0.510, 0.965, 1]][sfTp - 1] : ' + K('Color') + ';',
            'var sfGs = sfSz / 200;'].join('\n') + '\n';
        addShapeGroup(S, [], 'Status');
        addShapeGroup(S, ['Status'], 'Burst');
        gPath(S, ['Status', 'Burst'], 'Ray', g + 'createPath([[0, -sfSz * 0.64], [0, -sfSz * 0.84]], [], [], false);');
        gTrim(S, ['Status', 'Burst'], 'Ray Trim', g + 'var sfV = clamp((sfU - 0.62) / 0.38, 0, 1);\n100 * sfE(clamp((sfV - 0.3) / 0.7, 0, 1), 1);', g + 'var sfV = clamp((sfU - 0.62) / 0.38, 0, 1);\n100 * sfE(clamp(sfV / 0.5, 0, 1), 2);', null);
        gStroke(S, ['Status', 'Burst'], 'Ray Stroke', g + 'sfCol;', g + 'sfTh * 0.6;', null, 2);
        gRepeat(S, ['Status', 'Burst'], 'Rays', '8;', '[0, 0];', '45;');
        for (i = 0; i < STATUS_GLYPHS.length; i++) {
            var gn = STATUS_GLYPHS[i][0], gl = STATUS_GLYPHS[i][1];
            addShapeGroup(S, ['Status'], gn);
            for (k = 0; k < gl.length; k++) { gPath(S, ['Status', gn], 'Line ' + (k + 1), gl[k]); }
            gTrim(S, ['Status', gn], 'Draw', null, g + '100 * sfE(clamp((sfU - 0.45) / 0.35, 0, 1), 1);', null);
            gStroke(S, ['Status', gn], 'Glyph Stroke', g + '(sfLk == 1) ? [1, 1, 1, 1] : sfCol;', g + 'sfTh / Math.max(sfGs, 0.001);', null, 2);
        }
        addShapeGroup(S, ['Status'], 'Ring');
        gEllipse(S, ['Status', 'Ring'], 'Ring Shape', g + '[sfSz, sfSz];');
        gTrim(S, ['Status', 'Ring'], 'Ring Draw', null, g + '100 * sfE(clamp(sfU / 0.5, 0, 1), 1);', null);
        gStroke(S, ['Status', 'Ring'], 'Ring Stroke', g + 'sfCol;', g + 'sfTh;', null, 2);
        addShapeGroup(S, ['Status'], 'Disc');
        gEllipse(S, ['Status', 'Disc'], 'Disc Shape', g + '[sfSz, sfSz];');
        gFill(S, ['Status', 'Disc'], 'Disc Fill', g + 'sfCol;', g + 'var sfF = sfE(clamp((sfU - 0.35) / 0.25, 0, 1), 1);\n(sfLk == 1) ? 100 * sfF : ((sfLk == 3) ? 18 * sfF : 0);');
        for (i = 0; i < STATUS_GLYPHS.length; i++) {
            gExpr(S, ['Status', STATUS_GLYPHS[i][0]], 'ADBE Vector Scale', g + '[sfGs * 100, sfGs * 100];');
            gExpr(S, ['Status', STATUS_GLYPHS[i][0]], 'ADBE Vector Group Opacity', g + '(sfTp == ' + (i + 1) + ') ? 100 : 0;');
        }
        gExpr(S, ['Status', 'Burst'], 'ADBE Vector Group Opacity', g + '(' + K('Burst') + ' != 0 && sfU > 0.62 && sfU < 1) ? 100 : 0;');
        gExpr(S, ['Status'], 'ADBE Vector Scale', g + 'var sfS = 100 * (0.5 + 0.5 * sfE(clamp(sfU / 0.35, 0, 1), ' + R('Easing') + ')) * (1 + 0.08 * Math.sin(Math.PI * clamp((sfU - 0.8) / 0.2, 0, 1)));\n[sfS, sfS];');
        gExpr(S, ['Status'], 'ADBE Vector Group Opacity', g + '(sfU > 0) ? 100 : 0;');
    });

    // ---------------- Line Burst: rays shoot out from a centre and vanish (alternating long and short) ----------------
    function burstCaps(S, p) {
        if (!p.hasOwnProperty('round')) { return; }
        var cap = isOn(p.round) ? 2 : 1;
        gCap(S, ['Rays A'], 'Ray Stroke', cap);
        gCap(S, ['Rays B'], 'Ray Stroke', cap);
    }
    creatorTool({
        id: 'lineBurst', title: 'Line Burst', prefix: 'Burst - ', atPlayhead: true,
        len: function (p) { return num(p.duration, 0.6); },
        controls: [
            ['lines', 'sl', 'Lines', rg(2, 48, '', 1), 12],
            ['radius', 'sl', 'Inner Radius', rg(0, 800, 'px', 1), 60],
            ['length', 'sl', 'Length', rg(2, 1000, 'px', 1), 110],
            ['travel', 'sl', 'Travel', rg(0, 800, 'px', 1), 70],
            ['thickness', 'sl', 'Thickness', rg(0.5, 60, 'px', 0.5), 6],
            ['color', 'co', 'Color', null, '#f0abfc'],
            ['alternate', 'cb', 'Alternate Rays', null, true],
            ['color2', 'co', 'Alternate Color', null, '#a855f7'],
            ['round', 'cb', 'Round Ends', null, true],
            ['rotation', 'sl', 'Rotation', rg(-180, 180, 'deg', 1), 0],
            ['duration', 'sl', 'Duration', rg(0.1, 5, 's', 0.05), 0.6]
        ],
        update: function (S, p) { phDur(S, p); burstCaps(S, p); }
    }, genShape('SaaSFlow Burst', 'lineBurst'), function (S, p) {
        var d = TOOLS.lineBurst, K = kx(d), cap = isOn(p.round === undefined ? true : p.round) ? 2 : 1;
        var parts = [['Rays A', 0, 1, K('Color')], ['Rays B', 0.08, 0.55, K('Alternate Color')]], i;
        for (i = 0; i < parts.length; i++) {
            var nm = parts[i][0];
            var g = ['var sfN = Math.max(Math.round(' + K('Lines') + '), 1), sfR0 = Math.max(' + K('Inner Radius') + ', 0), sfL = Math.max(' + K('Length') + ', 0.1) * ' + parts[i][2] + ';',
                'var sfU = (' + onX(d) + ') ? clamp((time - inPoint) / Math.max(outPoint - inPoint, 0.01) - ' + parts[i][1] + ', 0, 1) : 1;',
                'function sfO(x) { return 1 - Math.pow(1 - clamp(x, 0, 1), 3); }'].join('\n') + '\n';
            addShapeGroup(S, [], nm);
            addShapeGroup(S, [nm], 'Ray');
            gPath(S, [nm, 'Ray'], 'Ray Path', g + 'createPath([[0, -sfR0], [0, -sfR0 - sfL]], [], [], false);');
            gTrim(S, [nm], 'Ray Trim', g + '100 * sfO((sfU - 0.3) / 0.7);', g + '100 * sfO(sfU / 0.55);', null);
            gStroke(S, [nm], 'Ray Stroke', parts[i][3] + ';', 'Math.max(' + K('Thickness') + ', 0.1) * ' + (i ? 0.8 : 1) + ';', null, cap);
            gRepeat(S, [nm], 'Rays', g + 'sfN;', '[0, 0];', g + '360 / sfN;');
            gExpr(S, [nm, 'Ray'], 'ADBE Vector Position', g + '[0, -' + K('Travel') + ' * sfO(sfU)];');
        }
        // the short rays sit between the long ones
        gExpr(S, ['Rays B'], 'ADBE Vector Rotation', '180 / Math.max(Math.round(' + K('Lines') + '), 1);');
        gExpr(S, ['Rays B'], 'ADBE Vector Group Opacity', '(' + K('Alternate Rays') + ' != 0) ? 100 : 0;');
        // Rotation turns the whole burst on top of the layer's own rotation
        setExpr(tr(S).property('ADBE Rotate Z'), 'value + ' + K('Rotation') + ';');
        burstCaps(S, p);
    });

    // ---------------- Confetti: pieces fired up, exploded, rained or shot from two cannons, with drag and flutter ----------------
    var CONFETTI_MAX = 50;
    // linear air drag k (y down): v(t) = g / k + (v0 - g / k) e^(-k t), integrated for the position
    function confettiCode(d, i) {
        var K = kx(d), R = kr(d);
        return [X_HASH,
            'var sfI = ' + i + ', sfSd = ' + K('Seed') + ' * 17.13 + sfI * 3.71;',
            'function sfH(k) { return sfHash(sfSd + k * 1.913); }',
            'var sfSt = ' + R('Style') + ', sfPw = Math.max(' + K('Power') + ', 0), sfSp = clamp(' + K('Spread') + ', 0, 360) * Math.PI / 180;',
            'var sfG = Math.max(' + K('Gravity') + ', 0), sfK = Math.max(' + K('Air Drag') + ', 0), sfSz = Math.max(' + K('Size') + ', 1);',
            'var sfT = (time - inPoint) - sfH(4) * 0.08, sfX0 = 0, sfY0 = 0, sfA = -Math.PI / 2 + (sfH(1) - 0.5) * sfSp, sfV = sfPw * (0.55 + 0.45 * sfH(2));',
            'if (sfSt == 2) { sfA = sfH(1) * 2 * Math.PI; sfV = sfPw * (0.3 + 0.7 * sfH(2)); }',
            'if (sfSt == 3) { sfX0 = (sfH(1) - 0.5) * thisComp.width * 1.1; sfY0 = -thisComp.height * (0.55 + 0.5 * sfH(2)); sfA = Math.PI / 2; sfV = 60 * sfH(3); sfG = sfG * 0.12; sfT = sfT + sfH(5) * 0.6; }',
            'if (sfSt == 4) { var sfS = (sfI % 2 == 0) ? -1 : 1; sfX0 = sfS * thisComp.width * 0.48; sfY0 = thisComp.height * 0.48; sfA = -Math.PI / 2 - sfS * (0.55 + (sfH(1) - 0.5) * sfSp * 0.5); }',
            'var sfVx = Math.cos(sfA) * sfV, sfVy = Math.sin(sfA) * sfV, sfTt = Math.max(sfT, 0), sfPx = 0, sfPy = 0;',
            'if (sfK < 0.01) { sfPx = sfVx * sfTt; sfPy = sfVy * sfTt + 0.5 * sfG * sfTt * sfTt; }',
            'else { var sfF = (1 - Math.exp(-sfK * sfTt)) / sfK; sfPx = sfVx * sfF; sfPy = (sfVy - sfG / sfK) * sfF + sfG * sfTt / sfK; }',
            'if (sfSt == 3) { sfPx = sfPx + 24 * Math.sin(sfTt * 3 + sfH(6) * 6.283); }'].join('\n') + '\n';
    }
    creatorTool({
        id: 'confetti', title: 'Confetti', prefix: 'Confetti - ', atPlayhead: true,
        len: function (p) { return num(p.duration, 2.5); },
        controls: [
            ['style', 'dd', 'Style', dd('Pop Up|Explode|Rain|Side Cannons', 'up|explode|rain|cannons'), 'up'],
            ['pieces', 'sl', 'Pieces', rg(1, CONFETTI_MAX, '', 1), 40],
            ['power', 'sl', 'Power', rg(0, 6000, 'px/s', 10), 2200],
            ['spread', 'sl', 'Spread', rg(0, 360, 'deg', 1), 70],
            ['gravity', 'sl', 'Gravity', rg(0, 8000, 'px/s2', 10), 1800],
            ['drag', 'sl', 'Air Drag', rg(0, 6, '', 0.05), 2],
            ['size', 'sl', 'Size', rg(2, 120, 'px', 0.5), 16],
            ['shapes', 'dd', 'Shapes', dd('Mixed|Rectangles|Circles|Ribbons', 'mixed|rect|circle|ribbon'), 'mixed'],
            ['spin', 'sl', 'Spin', rg(0, 8, 'rev/s', 0.05), 1.5],
            ['flutter', 'cb', 'Flutter', null, true],
            ['color1', 'co', 'Color 1', null, '#a855f7'],
            ['color2', 'co', 'Color 2', null, '#f0abfc'],
            ['color3', 'co', 'Color 3', null, '#22d3ee'],
            ['color4', 'co', 'Color 4', null, '#fde047'],
            ['fade', 'cb', 'Fade Out', null, true],
            ['seed', 'sl', 'Seed', rg(1, 100, '', 1), 1],
            ['duration', 'sl', 'Duration', rg(0.2, 10, 's', 0.05), 2.5]
        ],
        update: phDur
    }, genShape('SaaSFlow Confetti', 'confetti'), function (S) {
        var d = TOOLS.confetti, K = kx(d), R = kr(d), i;
        for (i = 0; i < CONFETTI_MAX; i++) {
            var nm = 'Piece ' + (i < 9 ? '0' : '') + (i + 1), g = confettiCode(d, i);
            var kind = 'var sfSh = ' + R('Shapes') + ', sfKd = (sfSh == 1) ? ((sfI % 3 == 0) ? 2 : ((sfI % 5 == 1) ? 3 : 1)) : sfSh - 1;\n';
            addShapeGroup(S, [], nm);
            gRect(S, [nm], 'Paper', g + kind + '(sfKd == 1) ? [sfSz, sfSz * 0.62] : ((sfKd == 3) ? [sfSz * 0.32, sfSz * 1.7] : [0, 0]);', null, g + 'sfSz * 0.08;');
            gEllipse(S, [nm], 'Dot', g + kind + '(sfKd == 2) ? [sfSz * 0.7, sfSz * 0.7] : [0, 0];');
            gFill(S, [nm], 'Color', g + 'var sfC = Math.floor(sfH(9) * 4);\n(sfC == 0) ? ' + K('Color 1') + ' : ((sfC == 1) ? ' + K('Color 2') + ' : ((sfC == 2) ? ' + K('Color 3') + ' : ' + K('Color 4') + '));');
            gExpr(S, [nm], 'ADBE Vector Position', g + '[sfX0 + sfPx, sfY0 + sfPy];');
            gExpr(S, [nm], 'ADBE Vector Rotation', g + 'sfH(7) * 360 + ' + K('Spin') + ' * 360 * Math.max(sfT, 0) * ((sfH(8) > 0.5) ? 1 : -1);');
            gExpr(S, [nm], 'ADBE Vector Scale', g + 'var sfFl = (' + K('Flutter') + ' != 0) ? 100 * Math.cos(2 * Math.PI * (Math.max(sfT, 0) * (1.2 + 1.8 * sfH(10)) + sfH(11))) : 100;\n[sfFl, 100];');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + 'var sfU = (time - inPoint) / Math.max(outPoint - inPoint, 0.01), sfO = (sfT >= 0) ? 100 : 0;\n' +
                'if (' + K('Fade Out') + ' != 0) { sfO = sfO * clamp((1 - sfU) / 0.25, 0, 1); }\n(' + onX(d) + ' && sfI < Math.round(' + K('Pieces') + ')) ? sfO : 0;');
        }
    });

    // ---------------- Sparkles: stars that twinkle over an area, looping or as one burst ----------------
    var SPARKLE_MAX = 30;
    creatorTool({
        id: 'sparkles', title: 'Sparkles', prefix: 'Sparkles - ',
        controls: [
            ['count', 'sl', 'Count', rg(1, SPARKLE_MAX, '', 1), 14],
            ['areaW', 'sl', 'Area Width', rg(0, 3000, 'px', 1), 640],
            ['areaH', 'sl', 'Area Height', rg(0, 3000, 'px', 1), 320],
            ['size', 'sl', 'Size', rg(2, 300, 'px', 0.5), 26],
            ['points', 'sl', 'Points', rg(3, 8, '', 1), 4],
            ['sharp', 'sl', 'Sharpness', rg(0, 100, '%', 1), 80],
            ['color', 'co', 'Color', null, '#ffffff'],
            ['accent', 'co', 'Accent', null, '#f0abfc'],
            ['mode', 'dd', 'Mode', dd('Twinkle Loop|Burst Once', 'loop|burst'), 'loop'],
            ['speed', 'sl', 'Twinkle Speed', rg(0.05, 6, 'x', 0.05), 1],
            ['drift', 'sl', 'Float Up', rg(0, 300, 'px/s', 1), 0],
            ['glow', 'sl', 'Glow', rg(0, 100, '%', 1), 45],
            ['seed', 'sl', 'Seed', rg(1, 100, '', 1), 1]
        ]
    }, genShape('SaaSFlow Sparkles', 'sparkles'), function (S) {
        var d = TOOLS.sparkles, K = kx(d), R = kr(d), i;
        for (i = 0; i < SPARKLE_MAX; i++) {
            var nm = 'Star ' + (i < 9 ? '0' : '') + (i + 1);
            var g = [X_HASH,
                'var sfI = ' + i + ', sfSd = ' + K('Seed') + ' * 11.7 + sfI * 5.31;',
                'function sfH(k) { return sfHash(sfSd + k * 2.137); }',
                'var sfT = time - inPoint, sfSz = Math.max(' + K('Size') + ', 0.5) * (0.5 + 0.5 * sfH(5)), sfAw = ' + K('Area Width') + ', sfAh = ' + K('Area Height') + ';',
                'var sfV = 0;',
                'if (' + R('Mode') + ' == 1) { var sfPr = (0.7 + 0.6 * sfH(4)) / Math.max(' + K('Twinkle Speed') + ', 0.01), sfQ = sfT / sfPr + sfH(3); sfV = Math.pow(Math.max(0, Math.sin(2 * Math.PI * sfQ)), 3); }',
                'else { var sfB = clamp((sfT - sfH(3) * 0.7) / (0.5 / Math.max(' + K('Twinkle Speed') + ', 0.01)), 0, 1); sfV = Math.sin(Math.PI * sfB); }',
                'var sfDy = sfT * ' + K('Float Up') + ', sfY = (sfH(2) - 0.5) * sfAh - sfDy;',
                'if (sfAh > 1) { sfY = sfY + sfAh / 2; sfY = sfY - Math.floor(sfY / sfAh) * sfAh - sfAh / 2; }'].join('\n') + '\n';
            addShapeGroup(S, [], nm);
            var st = addShapeItem(S, [nm], 'ADBE Vector Shape - Star', 'Star Shape');
            try { st.property('ADBE Vector Star Type').setValue(1); } catch (e0) {}
            setExpr(st.property('ADBE Vector Star Points'), 'clamp(Math.round(' + K('Points') + '), 3, 8);');
            setExpr(st.property('ADBE Vector Star Outer Radius'), g + 'sfSz / 2;');
            setExpr(st.property('ADBE Vector Star Inner Radius'), g + 'sfSz / 2 * (1 - 0.88 * clamp(' + K('Sharpness') + ', 0, 100) / 100);');
            gFill(S, [nm], 'Star Fill', g + '(sfI % 3 == 0) ? ' + K('Accent') + ' : ' + K('Color') + ';');
            gExpr(S, [nm], 'ADBE Vector Position', g + '[(sfH(1) - 0.5) * sfAw, sfY];');
            gExpr(S, [nm], 'ADBE Vector Scale', g + '[100 * sfV, 100 * sfV];');
            gExpr(S, [nm], 'ADBE Vector Rotation', g + '(sfH(6) - 0.5) * 30 + sfT * 20 * ((sfH(7) > 0.5) ? 1 : -1);');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + '(' + onX(d) + ' && sfI < Math.round(' + K('Count') + ')) ? 100 : 0;');
        }
        var gw = rigFx(S, d, 'ADBE Glo2', 'Glow FX');
        // round each star (the star stays on top); no radius at Glow 0: with one it was a dark halo round each star
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad('', 'Math.max(' + K('Size') + ', 1) * 0.8', 'clamp(' + K('Glow') + ', 0, 100)')], [['ADBE Glo2-0004', 4], 'clamp(' + K('Glow') + ', 0, 100) / 100 * 2;'], [['ADBE Glo2-0005', 5], GLOW_BEHIND]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '35');
    });
