    // ==================================================================
    // CAMERA: shakes (adjustment layer over the frame), camera rigs, lens & frame
    // ==================================================================

    // ---------------- Shake engine ----------------
    // body defines sfDX, sfDY (px), sfR (degrees) and sfS (extra scale %) from sfT (seconds into the layer),
    // sfU (0..1 over the layer), sfA (envelope incl. the On switch) and sfSd (seed)
    var SHAKE_ENV = dd('Constant|Build Up & Fade|Ramp Up|Ramp Down|Impact', 'constant|swell|rampUp|rampDown|impact');
    var SHAKE_EDGES = dd('Mirror|Zoom In|None', 'mirror|zoom|none');
    function camShakeCommon() {
        return [['blur', 'sl', 'Motion Blur', rg(0, 100, '%'), 60], ['edges', 'dd', 'Edges', SHAKE_EDGES, 'mirror'], ['seed', 'sl', 'Seed', rg(0, 100, '', 1), 7]];
    }
    function shakeTool(def, body, extraFx) {
        def.top = true;
        if (!def.len) { def.len = function (p) { return num(p.length, 2); }; }
        def.controls = def.controls.concat(camShakeCommon());
        creatorTool(def, makeAdjust('SaaSFlow ' + def.title), function (A, p, ctx) {
            var d = TOOLS[def.id], K = kx(d), R = kr(d);
            var pre = [X_FNOISE, X_ENV,
                'var sfOn = ' + onX(d) + ' ? 1 : 0;',
                'var sfT = time - inPoint, sfU = sfT / Math.max(outPoint - inPoint, 0.001), sfSd = ' + K('Seed') + ';',
                body(K, R),
                'sfDX = sfDX * sfOn; sfDY = sfDY * sfOn; sfR = sfR * sfOn; sfS = sfS * sfOn;',
                'var sfE = ' + R('Edges') + ';',
                'if (sfE == 2) { sfS = sfS + (Math.abs(sfDX) + Math.abs(sfDY)) / Math.min(width, height) * 220 + Math.abs(sfR) * 1.6; }'].join('\n');
            var tile = rigFx(A, d, 'ADBE Tile', 'Edges FX');
            wire(tile, [
                [['ADBE Tile-0001', 1], '[width / 2, height / 2];'],
                [['ADBE Tile-0004', 4], '(' + R('Edges') + ' == 1) ? 160 : 100;'],
                [['ADBE Tile-0005', 5], '(' + R('Edges') + ' == 1) ? 160 : 100;'],
                [['ADBE Tile-0006', 6], 1]
            ]);
            var e = rigFx(A, d, 'ADBE Geometry2', 'Shake FX');
            wire(e, [
                [['ADBE Geometry2-0001', 1], '[width / 2, height / 2];'],
                [['ADBE Geometry2-0002', 2], pre + '\n[width / 2 + sfDX, height / 2 + sfDY];'],
                [['ADBE Geometry2-0011', 3], 1],
                [['ADBE Geometry2-0003', 4], pre + '\n100 + sfS;'],
                [['ADBE Geometry2-0007', 8], pre + '\nsfR;'],
                [['ADBE Geometry2-0009', 10], 0],
                [['ADBE Geometry2-0010', 11], 'clamp(' + K('Motion Blur') + ', 0, 100) * 3.6;']
            ]);
            if (extraFx) { extraFx(A, d, K, R, pre); }
        });
    }
    function SHAKE_PANEL() { return [['shape', 'dd', 'Shape', SHAKE_ENV, 'swell']]; }

    // ---------------- Camera Shake ----------------
    shakeTool({
        id: 'camShake', title: 'Camera Shake', prefix: 'Camera Shake - ',
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 300, 'px'), 32],
            ['rotation', 'sl', 'Rotation', rg(0, 30, 'deg', 0.1), 2.5],
            ['zoom', 'sl', 'Zoom Shake', rg(0, 30, '%', 0.1), 2],
            ['frequency', 'sl', 'Frequency', rg(0, 30, 'Hz', 0.1), 9],
            ['roughness', 'sl', 'Roughness', rg(0, 100, '%'), 55],
            ['axis', 'dd', 'Axis', dd('Both|Horizontal|Vertical', 'both|x|y'), 'both']
        ].concat(SHAKE_PANEL())
    }, function (K, R) {
        return ['var sfF = ' + K('Frequency') + ', sfRg = ' + K('Roughness') + ' / 100, sfAx = ' + R('Axis') + ';',
            'var sfA = sfEnv(sfU, ' + R('Shape') + ', 1.1);',
            'var sfDX = (sfAx == 3 ? 0 : 1) * ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd, sfRg);',
            'var sfDY = (sfAx == 2 ? 0 : 1) * ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd + 17.3, sfRg);',
            'var sfR = ' + K('Rotation') + ' * sfA * sfN(sfT * sfF * 0.8, sfSd + 41.9, sfRg);',
            'var sfS = ' + K('Zoom Shake') + ' * sfA * Math.abs(sfN(sfT * sfF * 0.6, sfSd + 77.1, sfRg));'].join('\n');
    });

    // ---------------- Handheld: slow organic drift, breathing zoom and an optional walking bob ----------------
    shakeTool({
        id: 'handheld', title: 'Handheld', prefix: 'Handheld - ',
        len: function (p) { return num(p.length, 5); },
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 120, 'px'), 14],
            ['rotation', 'sl', 'Rotation', rg(0, 10, 'deg', 0.05), 0.8],
            ['speed', 'sl', 'Speed', rg(0.05, 4, 'Hz', 0.05), 0.6],
            ['breathing', 'sl', 'Breathing', rg(0, 10, '%', 0.1), 1.2],
            ['walk', 'sl', 'Walk Bob', rg(0, 60, 'px'), 0],
            ['stepRate', 'sl', 'Step Rate', rg(0.5, 4, 'Hz', 0.05), 1.8],
            ['shape', 'dd', 'Shape', SHAKE_ENV, 'constant']
        ]
    }, function (K, R) {
        return ['var sp = ' + K('Speed') + ', sfA = sfEnv(sfU, ' + R('Shape') + ', 1);',
            'if (' + R('Shape') + ' == 1) { sfA = clamp(sfT / 0.4, 0, 1) * clamp((outPoint - time) / 0.4, 0, 1); }',
            'var sfDX = ' + K('Amount') + ' * sfA * (sfN(sfT * sp, sfSd, 0.35) + 0.25 * sfN(sfT * sp * 4.1, sfSd + 5, 0.5));',
            'var sfDY = ' + K('Amount') + ' * sfA * (sfN(sfT * sp * 0.9, sfSd + 9, 0.35) + 0.25 * sfN(sfT * sp * 3.7, sfSd + 13, 0.5)) + ' + K('Walk Bob') + ' * sfA * (Math.abs(Math.sin(Math.PI * ' + K('Step Rate') + ' * sfT)) - 0.5);',
            'var sfR = ' + K('Rotation') + ' * sfA * sfN(sfT * sp * 0.7, sfSd + 21, 0.3);',
            'var sfS = ' + K('Breathing') + ' * sfA * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.18 * sfT + sfSd));'].join('\n');
    });

    // ---------------- Earthquake: heavy low rumble, fast tremor and random aftershocks ----------------
    shakeTool({
        id: 'earthquake', title: 'Earthquake', prefix: 'Earthquake - ',
        len: function (p) { return num(p.length, 3); },
        controls: [
            ['magnitude', 'sl', 'Magnitude', rg(0, 300, 'px'), 45],
            ['rumble', 'sl', 'Tremor', rg(0, 60, 'px'), 8],
            ['frequency', 'sl', 'Frequency', rg(0.5, 12, 'Hz', 0.1), 3.5],
            ['tilt', 'sl', 'Tilt', rg(0, 15, 'deg', 0.1), 1.5],
            ['aftershocks', 'sl', 'Aftershocks', rg(0, 100, '%'), 50],
            ['dust', 'sl', 'Vertical Blur', rg(0, 100, '%'), 30],
            ['shape', 'dd', 'Shape', SHAKE_ENV, 'swell']
        ]
    }, function (K, R) {
        return ['var sfA = sfEnv(sfU, ' + R('Shape') + ', 1);',
            'var sfFq = ' + K('Frequency') + ';',
            'var sfB = 1 + ' + K('Aftershocks') + ' / 100 * Math.max(0, sfN(sfT * 0.7, sfSd + 3, 0.2)) * 2;',
            'var sfLx = sfN(sfT * sfFq, sfSd, 0.6), sfLy = sfN(sfT * sfFq * 1.1, sfSd + 11, 0.6);',
            'var sfHx = noise(sfT * 38 + sfSd), sfHy = noise(sfT * 41 + sfSd * 2);',
            'var sfDX = sfA * sfB * (' + K('Magnitude') + ' * sfLx + ' + K('Tremor') + ' * sfHx);',
            'var sfDY = sfA * sfB * (' + K('Magnitude') + ' * 1.25 * sfLy + ' + K('Tremor') + ' * sfHy);',
            'var sfR = sfA * sfB * ' + K('Tilt') + ' * sfN(sfT * sfFq * 0.5, sfSd + 31, 0.4);',
            'var sfS = sfA * 1.5 * Math.abs(sfLy);'].join('\n');
    }, function (A, d, K, R, pre) {
        var e = rigFx(A, d, 'ADBE Motion Blur', 'Tremor Blur FX');
        wire(e, [[['ADBE Motion Blur-0001', 1], 0],
            [['ADBE Motion Blur-0002', 2], pre + '\n' + K('Vertical Blur') + ' / 100 * Math.abs(sfDY) * 0.35;']]);
    });

    // ---------------- Impact: one hit, a damped kick in a direction plus a punch-in ----------------
    shakeTool({
        id: 'impactShake', title: 'Impact Shake', prefix: 'Impact - ',
        len: function (p) { return num(p.length, 1.5); },
        controls: [
            ['strength', 'sl', 'Strength', rg(0, 300, 'px'), 60],
            ['direction', 'an', 'Direction', null, 90],
            ['frequency', 'sl', 'Frequency', rg(1, 30, 'Hz', 0.1), 11],
            ['decay', 'sl', 'Decay', rg(0.5, 20, '', 0.1), 6],
            ['punch', 'sl', 'Punch Zoom', rg(0, 40, '%', 0.5), 8],
            ['kick', 'sl', 'Rotation Kick', rg(0, 20, 'deg', 0.1), 3],
            ['jitter', 'sl', 'Jitter', rg(0, 100, '%'), 25],
            ['hit', 'sl', 'Hit Time', rg(0, 10, 's', 0.01), 0]
        ]
    }, function (K, R) {
        return ['var sfTt = sfT - ' + K('Hit Time') + ';',
            'var sfEv = sfTt < 0 ? 0 : Math.exp(-' + K('Decay') + ' * sfTt);',
            'var sfOs = sfTt < 0 ? 0 : Math.sin(2 * Math.PI * ' + K('Frequency') + ' * sfTt);',
            'var sfAn = ' + K('Direction') + ' * Math.PI / 180, sfJt = ' + K('Jitter') + ' / 100 * ' + K('Strength') + ' * sfEv;',
            'var sfDX = ' + K('Strength') + ' * sfEv * sfOs * Math.cos(sfAn) + sfJt * sfN(sfT * 24, sfSd, 0.5);',
            'var sfDY = ' + K('Strength') + ' * sfEv * sfOs * Math.sin(sfAn) + sfJt * sfN(sfT * 24, sfSd + 9, 0.5);',
            'var sfR = ' + K('Rotation Kick') + ' * sfEv * Math.sin(2 * Math.PI * ' + K('Frequency') + ' * 0.7 * sfTt + 0.6);',
            'var sfS = sfTt < 0 ? 0 : ' + K('Punch Zoom') + ' * Math.exp(-sfTt * 6) * (1 - Math.exp(-sfTt * 60));'].join('\n');
    });

    // ---------------- Shake + Flash: a shake that hits with a flash of light ----------------
    shakeTool({
        id: 'shakeFlash', title: 'Shake Flash', prefix: 'Shake Flash - ',
        len: function (p) { return num(p.length, 1.2); },
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 300, 'px'), 40],
            ['frequency', 'sl', 'Frequency', rg(0, 30, 'Hz', 0.1), 12],
            ['rotation', 'sl', 'Rotation', rg(0, 30, 'deg', 0.1), 2],
            ['flash', 'sl', 'Flash', rg(0, 100, '%'), 85],
            ['flashLength', 'sl', 'Flash Length', rg(0.02, 3, 's', 0.01), 0.35],
            ['flashColor', 'co', 'Flash Color', null, '#ffffff'],
            ['glow', 'sl', 'Glow', rg(0, 300, '%'), 80],
            ['shape', 'dd', 'Shape', SHAKE_ENV, 'impact']
        ]
    }, function (K, R) {
        return ['var sfA = sfEnv(sfU, ' + R('Shape') + ', 1.2), sfF = ' + K('Frequency') + ';',
            'var sfDX = ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd, 0.6);',
            'var sfDY = ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd + 7.7, 0.6);',
            'var sfR = ' + K('Rotation') + ' * sfA * sfN(sfT * sfF * 0.8, sfSd + 19, 0.5);',
            'var sfS = 0;'].join('\n');
    }, function (A, d, K, R, pre) {
        var flash = 'var sfFl = (' + onX(d) + ') ? ' + K('Flash') + ' / 100 * Math.exp(-(time - inPoint) / Math.max(' + K('Flash Length') + ', 0.01) * 2.5) : 0;';
        // the flash colour over the frame (see tintFx: a Fill at the flash amount blanked the frame between flashes)
        tintFx(A, d, 'Flash FX', K('Flash Color'), 'sfFl * 100', flash);
        var g = rigFx(A, d, 'ADBE Glo2', 'Flash Glow FX');
        // over the picture while it flashes (glowOver): On Top the glow stayed behind the opaque frame
        wire(g, [[['ADBE Glo2-0003', 3], glowRad(flash, '90', K('Glow') + ' / 100 * sfFl * 2')], [['ADBE Glo2-0005', 5], flash + '\n' + glowOver(K('Glow') + ' / 100 * sfFl * 2')],
            [['ADBE Glo2-0004', 4], flash + '\n' + K('Glow') + ' / 100 * sfFl * 2;']]);
        wirePct(g, ['ADBE Glo2-0002', 2], '45');
    });

    // ---------------- Shake + Lens: a shake with barrel distortion, colour fringing and zoom blur ----------------
    shakeTool({
        id: 'shakeLens', title: 'Lens Shake', prefix: 'Lens Shake - ',
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 300, 'px'), 30],
            ['frequency', 'sl', 'Frequency', rg(0, 30, 'Hz', 0.1), 8],
            ['distortion', 'sl', 'Lens Distortion', rg(0, 120, '', 0.5), 35],
            ['chroma', 'sl', 'Color Fringe', rg(0, 60, 'px', 0.5), 12],
            ['zoomBlur', 'sl', 'Zoom Blur', rg(0, 100, '', 0.5), 18],
            ['shape', 'dd', 'Shape', SHAKE_ENV, 'swell']
        ]
    }, function (K, R) {
        return ['var sfA = sfEnv(sfU, ' + R('Shape') + ', 1.2), sfF = ' + K('Frequency') + ';',
            'var sfDX = ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd, 0.55);',
            'var sfDY = ' + K('Amount') + ' * sfA * sfN(sfT * sfF, sfSd + 6.1, 0.55);',
            'var sfR = sfA * sfN(sfT * sfF * 0.7, sfSd + 23, 0.4) * 1.5;',
            'var sfS = sfA * 3 * Math.abs(sfN(sfT * sfF * 0.5, sfSd + 51, 0.4));',
            'var sfLv = sfA * (0.55 + 0.45 * Math.abs(sfN(sfT * sfF * 0.9, sfSd + 99, 0.5)));'].join('\n');
    }, function (A, d, K, R, pre) {
        wire(rigFx(A, d, 'ADBE Optics Compensation', 'Distortion FX'), [
            [['ADBE Optics Compensation-0001', 1], pre + '\nclamp(' + K('Lens Distortion') + ' * sfLv * sfOn, 0, 180);'],
            [['ADBE Optics Compensation-0004', 4], '[width / 2, height / 2];']]);
        wire(rigFx(A, d, 'ADBE Channel Blur', 'Fringe FX'), [
            [['ADBE Channel Blur-0001', 1], pre + '\nMath.max(' + K('Color Fringe') + ' * sfLv * sfOn, 0);'],
            [['ADBE Channel Blur-0003', 3], pre + '\nMath.max(' + K('Color Fringe') + ' * 0.7 * sfLv * sfOn, 0);'],
            [['ADBE Channel Blur-0005', 5], 1]]);
        wire(rigFx(A, d, 'CC Radial Fast Blur', 'Zoom Blur FX'), [
            [['CC Radial Fast Blur-0001', 1], '[width / 2, height / 2];'],
            [['CC Radial Fast Blur-0002', 2], pre + '\nMath.max(' + K('Zoom Blur') + ' * sfLv * sfOn, 0);']]);
    });

    // ---------------- Beat Shake: hits on the beat (BPM) or on the markers of a layer ----------------
    shakeTool({
        id: 'beatShake', title: 'Beat Shake', prefix: 'Beat Shake - ', wholeComp: true,
        controls: [
            ['bpm', 'sl', 'BPM', rg(30, 240, '', 1), 120],
            ['every', 'dd', 'Hit On', dd('Every beat|Every 2 beats|Every 4 beats|Off-beats', 'b1|b2|b4|off'), 'b1'],
            ['offset', 'sl', 'Offset', rg(0, 4, 's', 0.01), 0],
            ['strength', 'sl', 'Strength', rg(0, 200, 'px'), 26],
            ['decay', 'sl', 'Decay', rg(1, 30, '', 0.5), 9],
            ['punch', 'sl', 'Punch Zoom', rg(0, 30, '%', 0.5), 5],
            ['markers', 'ly', 'Marker Layer', { pick: true }, 0]
        ]
    }, function (K, R) {
        return ['var sfEv2 = Math.round(' + K('Hit On') + '), sfPer = 60 / Math.max(' + K('BPM') + ', 1) * (sfEv2 == 2 ? 2 : (sfEv2 == 3 ? 4 : 1));',
            'var sfOff = ' + K('Offset') + ' + (sfEv2 == 4 ? sfPer / 2 : 0), sfLast = -1;',
            'var sfM = null; try { sfM = effect(' + q('Beat Shake - Marker Layer') + ')(1); } catch (sfE0) { sfM = null; }',
            'if (sfM != null && sfM.marker.numKeys > 0) {',
            '  for (var sfI = 1; sfI <= sfM.marker.numKeys; sfI++) { var sfMt = sfM.marker.key(sfI).time; if (sfMt <= time) { sfLast = sfMt - inPoint; } }',
            '} else { var sfTb = sfT - sfOff; sfLast = sfTb < 0 ? -1 : sfOff + Math.floor(sfTb / sfPer) * sfPer; }',
            'var sfDt = sfLast < -0.5 ? 999 : sfT - sfLast, sfA = Math.exp(-' + K('Decay') + ' * sfDt);',
            'var sfDX = ' + K('Strength') + ' * sfA * sfN(sfT * 22, sfSd, 0.5);',
            'var sfDY = ' + K('Strength') + ' * sfA * sfN(sfT * 22, sfSd + 4.4, 0.5);',
            'var sfR = sfA * 1.2 * sfN(sfT * 18, sfSd + 8, 0.4);',
            'var sfS = ' + K('Punch Zoom') + ' * sfA * (1 - Math.exp(-sfDt * 50));'].join('\n');
    });

    // ==================================================================
    // Camera rigs: a 3D camera parented to a controller null that holds the controls
    // ==================================================================
    function camChild(c, N, tag, dist) {
        var C = c.layers.addCamera('SaaSFlow Camera', [c.width / 2, c.height / 2]);
        try { C.autoOrient = AutoOrientType.NO_AUTO_ORIENT; } catch (e0) {}
        mark(C, tag);
        try { C.setParentWithJump(N); } catch (e1) { try { C.parent = N; } catch (e1b) {} }
        try { tr(C).property('ADBE Position').setValue([0, 0, -dist]); } catch (e2) {}
        try { tr(C).property('ADBE Orientation').setValue([0, 0, 0]); } catch (e3) {}
        coverSpan(c, C, [N]);
        try { C.moveAfter(N); } catch (e4) {}
        return C;
    }
    function camZoomOf(c) { return c.width / 2 / Math.tan(39.6 / 2 * Math.PI / 180); }
    function makeCamNull(name) {
        return function (c) {
            var N = c.layers.addNull();
            N.name = name;
            try { N.threeDLayer = true; } catch (e0) {}
            try { N.label = 10; } catch (e1) {}
            tr(N).property('ADBE Position').setValue([c.width / 2, c.height / 2, 0]);
            return N;
        };
    }
    function camOptions(C) { return C.property('ADBE Camera Options Group'); }

    // ---------------- Camera Rig: dolly, truck, pedestal, orbit, tilt, roll and lens on one null ----------------
    creatorTool({
        id: 'camRig', title: 'Camera Rig', prefix: 'Camera Rig - ', top: true, wholeComp: true, helpers: ['camRig'],
        controls: [
            ['dolly', 'sl', 'Dolly (Z)', rg(-3000, 3000, 'px'), 0],
            ['truck', 'sl', 'Truck (X)', rg(-2000, 2000, 'px'), 0],
            ['pedestal', 'sl', 'Pedestal (Y)', rg(-2000, 2000, 'px'), 0],
            ['orbit', 'sl', 'Orbit', rg(-180, 180, 'deg'), 0],
            ['tilt', 'sl', 'Tilt', rg(-90, 90, 'deg'), 0],
            ['roll', 'sl', 'Roll', rg(-180, 180, 'deg'), 0],
            ['lens', 'sl', 'Lens (mm)', rg(10, 200, 'mm'), 50],
            ['drift', 'sl', 'Handheld Drift', rg(0, 100, '%'), 0],
            ['dof', 'cb', 'Depth of Field', null, false],
            ['blurLevel', 'sl', 'Blur Level', rg(0, 300, '%'), 100]
        ]
    }, makeCamNull('SaaSFlow Camera Rig'), function (N, p, ctx) {
        var d = TOOLS.camRig, K = kx(d), c = ctx.comp, Z = camZoomOf(c);
        var dr = [X_FNOISE, 'var sfD = ' + K('Handheld Drift') + ' / 100, sfT = time - inPoint;'].join('\n');
        setExpr(tr(N).property('ADBE Position'), dr + '\n' + onOr(d, '', '[thisComp.width / 2 + ' + K('Truck (X)') + ' + sfD * 30 * sfN(sfT * 0.5, 1, 0.3), thisComp.height / 2 + ' + K('Pedestal (Y)') + ' + sfD * 24 * sfN(sfT * 0.45, 5, 0.3), ' + K('Dolly (Z)') + ']', 'value'));
        setExpr(tr(N).property('ADBE Rotate Y'), dr + '\n' + onOr(d, '', K('Orbit') + ' + sfD * 1.2 * sfN(sfT * 0.4, 9, 0.3)', 'value'));
        setExpr(tr(N).property('ADBE Rotate X'), dr + '\n' + onOr(d, '', '-' + K('Tilt') + ' + sfD * 0.9 * sfN(sfT * 0.38, 13, 0.3)', 'value'));
        setExpr(tr(N).property('ADBE Rotate Z'), dr + '\n' + onOr(d, '', K('Roll') + ' + sfD * 0.6 * sfN(sfT * 0.33, 17, 0.3)', 'value'));
        var C = camChild(c, N, 'camRig', Z);
        var o = camOptions(C), zoom = 'thisComp.width / 2 / Math.tan(Math.atan(36 / 2 / Math.max(' + cx('parent.', d.prefix + 'Lens (mm)') + ', 1)));';
        setExpr(o.property('ADBE Camera Zoom'), zoom);
        setExpr(tr(C).property('ADBE Position'), '[0, 0, -(' + zoom.replace(/;$/, '') + ')];');
        setExpr(o.property('ADBE Camera Depth of Field'), '(' + cx('parent.', d.prefix + 'Depth of Field') + ' != 0) ? 1 : 0;');
        setExpr(o.property('ADBE Camera Focus Distance'), zoom);
        setExpr(o.property('ADBE Camera Blur Level'), 'Math.max(' + cx('parent.', d.prefix + 'Blur Level') + ', 0);');
    });

    // ---------------- Orbit Camera: circles a layer (or the comp centre) continuously ----------------
    creatorTool({
        id: 'orbitCam', title: 'Orbit Camera', prefix: 'Orbit Camera - ', top: true, wholeComp: true, helpers: ['orbitCam'],
        controls: [
            ['speed', 'sl', 'Speed', rg(-90, 90, 'deg/s', 0.5), 12],
            ['startAngle', 'sl', 'Start Angle', rg(-180, 180, 'deg'), -20],
            ['tilt', 'sl', 'Tilt', rg(-80, 80, 'deg'), 12],
            ['distance', 'sl', 'Distance', rg(20, 300, '%'), 100],
            ['bob', 'sl', 'Bob', rg(0, 200, 'px'), 20],
            ['target', 'ly', 'Target', { pick: true }, 0],
            ['ease', 'sl', 'Ease In', rg(0, 5, 's', 0.05), 1]
        ],
        extra: function (N, p, ctx, targets) { return targets.length ? { target: targets[0].index } : {}; }
    }, makeCamNull('SaaSFlow Orbit Camera'), function (N, p, ctx) {
        var d = TOOLS.orbitCam, K = kx(d), c = ctx.comp, Z = camZoomOf(c);
        setExpr(tr(N).property('ADBE Position'), ['var T = null; try { T = ' + 'effect(' + q(d.prefix + 'Target') + ')(1); } catch (e) { T = null; }',
            'var P = [thisComp.width / 2, thisComp.height / 2, 0];',
            'if (T != null) { var r = T.sourceRectAtTime(time, false); var q2 = T.toWorld([r.left + r.width / 2, r.top + r.height / 2]); P = [q2[0], q2[1], q2.length > 2 ? q2[2] : 0]; }',
            '[P[0], P[1] + ' + K('Bob') + ' * Math.sin((time - inPoint) * 0.9), P[2]];'].join('\n'));
        setExpr(tr(N).property('ADBE Rotate Y'), ['var t = time - inPoint, e = Math.max(' + K('Ease In') + ', 0.001);',
            'var w = t < e ? t * t / (2 * e) : t - e / 2;',
            onOr(d, '', K('Start Angle') + ' + ' + K('Speed') + ' * w', 'value')].join('\n'));
        setExpr(tr(N).property('ADBE Rotate X'), onOr(d, '', '-' + K('Tilt'), 'value'));
        var C = camChild(c, N, 'orbitCam', Z);
        setExpr(tr(C).property('ADBE Position'), '[0, 0, -' + Z.toFixed(1) + ' * Math.max(' + cx('parent.', d.prefix + 'Distance') + ', 1) / 100];');
        setExpr(camOptions(C).property('ADBE Camera Zoom'), Z.toFixed(1) + ';');
    });

    // ---------------- Dolly Zoom: the camera pulls back while the lens zooms in (vertigo) ----------------
    creatorTool({
        id: 'dollyZoom', title: 'Dolly Zoom', prefix: 'Dolly Zoom - ', top: true, helpers: ['dollyZoom'],
        len: function (p) { return num(p.length, 3); },
        controls: [
            ['strength', 'sl', 'Strength', rg(-90, 300, '%'), 80],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['subject', 'sl', 'Subject Depth', rg(-2000, 2000, 'px'), 0]
        ]
    }, makeCamNull('SaaSFlow Dolly Zoom'), function (N, p, ctx) {
        var d = TOOLS.dollyZoom, K = kx(d), c = ctx.comp, Z = camZoomOf(c);
        setExpr(tr(N).property('ADBE Position'), '[thisComp.width / 2, thisComp.height / 2, ' + K('Subject Depth') + '];');
        var C = camChild(c, N, 'dollyZoom', Z);
        var dist = [X_EASE, 'var u = clamp((time - parent.inPoint) / Math.max(parent.outPoint - parent.inPoint, 0.01), 0, 1);',
            'var k = (' + onX(d, 'parent.') + ') ? ' + cx('parent.', d.prefix + 'Strength') + ' / 100 * sfE(u, Math.round(' + cx('parent.', d.prefix + 'Easing') + ')) : 0;',
            Z.toFixed(1) + ' * Math.max(1 + k, 0.1)'].join('\n');
        setExpr(tr(C).property('ADBE Position'), dist + ';\n[0, 0, -sfDist];'.replace('sfDist', '(' + Z.toFixed(1) + ' * Math.max(1 + k, 0.1))'));
        setExpr(camOptions(C).property('ADBE Camera Zoom'), dist + ';');
    });

    // ---------------- Ken Burns: slow push or pull with a pan across a still ----------------
    layerTool({
        id: 'kenBurns', title: 'Ken Burns', prefix: 'Ken Burns - ', motion: true,
        controls: [
            ['from', 'sl', 'Start Scale', rg(50, 300, '%'), 100],
            ['to', 'sl', 'End Scale', rg(50, 300, '%'), 118],
            ['panX', 'sl', 'Pan X', rg(-1000, 1000, 'px'), -60],
            ['panY', 'sl', 'Pan Y', rg(-1000, 1000, 'px'), -24],
            ['rotate', 'sl', 'Rotation', rg(-20, 20, 'deg', 0.1), 0],
            ['easing', 'dd', 'Easing', EASE, 'inout']
        ]
    }, function (L) {
        var d = TOOLS.kenBurns, K = kx(d);
        var common = [X_EASE, 'if (' + onX(d) + ' == false) { return v; }',
            'var sfU = sfE(clamp((time - inPoint) / Math.max(outPoint - inPoint, 0.01), 0, 1), Math.round(' + K('Easing') + '));',
            'var sfK = (' + K('Start Scale') + ' + (' + K('End Scale') + ' - ' + K('Start Scale') + ') * sfU) / 100;',
            'var sfDx = ' + K('Pan X') + ' * sfU, sfDy = ' + K('Pan Y') + ' * sfU;'].join('\n');
        setBlock(tr(L).property('ADBE Scale'), 'kenBurns', 60, wrapFn(common, 'if (v.length > 2) { return [v[0] * sfK, v[1] * sfK, v[2]]; }\nreturn [v[0] * sfK, v[1] * sfK];'));
        applyPosBlock(L, 'kenBurns', 60, common, false);
        setBlock(tr(L).property('ADBE Rotate Z'), 'kenBurns', 60, wrapFn(common, 'return v + ' + K('Rotation') + ' * sfU;'));
    });

    // ---------------- Vignette: darkened, soft edges over the frame ----------------
    creatorTool({
        id: 'vignette', title: 'Vignette', prefix: 'Vignette - ', top: true, wholeComp: true,
        controls: [
            ['amount', 'sl', 'Amount', rg(0, 100, '%'), 55],
            ['size', 'sl', 'Size', rg(20, 200, '%'), 95],
            ['softness', 'sl', 'Softness', rg(0, 1500, 'px'), 420],
            ['roundness', 'sl', 'Roundness', rg(0, 100, '%'), 70],
            ['color', 'co', 'Color', null, '#05020c'],
            ['offsetY', 'sl', 'Offset Y', rg(-500, 500, 'px'), 0]
        ]
    }, makeSolid('SaaSFlow Vignette', [0, 0, 0]), function (S) {
        var d = TOOLS.vignette, K = kx(d);
        var m = addMask(S, 'Vignette');
        try { m.maskMode = MaskMode.ADD; } catch (e0) {}
        try { m.inverted = true; } catch (e1) {}
        setExpr(m.property('ADBE Mask Shape'), ['var w = width, h = height, s = ' + K('Size') + ' / 100, rd = clamp(' + K('Roundness') + ', 0, 100) / 100;',
            'var a = w / 2 * s * (1 + (1 - rd) * 0.25), b = h / 2 * s * (1 + (1 - rd) * 0.25) * (0.75 + 0.25 * rd) / 0.75 * 0.75;',
            'var cx = w / 2, cy = h / 2 + ' + K('Offset Y') + ', k = 0.5523 + (1 - rd) * 0.35;',
            'createPath([[cx, cy - b], [cx + a, cy], [cx, cy + b], [cx - a, cy]], [[-a * k, 0], [0, -b * k], [a * k, 0], [0, b * k]], [[a * k, 0], [0, b * k], [-a * k, 0], [0, -b * k]], true);'].join('\n'));
        setExpr(m.property('ADBE Mask Feather'), '[Math.max(' + K('Softness') + ', 0), Math.max(' + K('Softness') + ', 0)];');
        wire(rigFx(S, d, 'ADBE Fill', 'Color FX'), [[['ADBE Fill-0002', 3], K('Color') + ';']]);
        setExpr(tr(S).property('ADBE Opacity'), onOr(d, '', 'clamp(' + K('Amount') + ', 0, 100)', '0'));
    });

    // ---------------- Letterbox: cinematic bars that slide in, at any aspect ratio ----------------
    creatorTool({
        id: 'letterbox', title: 'Letterbox', prefix: 'Letterbox - ', top: true, wholeComp: true,
        controls: [
            ['ratio', 'dd', 'Aspect', dd('2.39:1|2:1|1.85:1|4:3|1:1|9:16', '239|200|185|133|100|56'), '239'],
            ['color', 'co', 'Color', null, '#000000'],
            ['mode', 'dd', 'Animate', dd('In|Out|In and Out|Static', 'in|out|inout|static'), 'in'],
            ['duration', 'sl', 'Duration', rg(0, 5, 's', 0.05), 0.8],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['extra', 'sl', 'Extra', rg(-200, 200, 'px'), 0]
        ]
    }, makeShapeLayer('SaaSFlow Letterbox'), function (S) {
        var d = TOOLS.letterbox, K = kx(d);
        var bar = [X_EASE, 'var w = thisComp.width, h = thisComp.height, rs = [2.39, 2, 1.85, 4 / 3, 1, 9 / 16];',
            'var r = rs[clamp(Math.round(' + K('Aspect') + '), 1, 6) - 1], vert = (w / h) < r;',
            'var g = vert ? Math.max((h - w / r) / 2, 0) : Math.max((w - h * r) / 2, 0);',
            'g = Math.max(g + ' + K('Extra') + ', 0);',
            'var md = Math.round(' + K('Animate') + '), du = Math.max(' + K('Duration') + ', 0.001), ez = Math.round(' + K('Easing') + ');',
            'var vin = (md == 2 || md == 4) ? 1 : sfE(clamp((time - inPoint) / du, 0, 1), ez);',
            'var vout = (md == 2 || md == 3) ? 1 - sfEi(clamp((time - (outPoint - du)) / du, 0, 1), ez) : 1;',
            'var k = (' + onX(d) + ') ? Math.min(vin, vout) : 0;',
            'g = g * k;'].join('\n');
        var parts = [['Top', 1], ['Bottom', -1]];
        for (var i = 0; i < parts.length; i++) {
            addShapeGroup(S, [], parts[i][0]);
            var rc = addShapeItem(S, [parts[i][0]], 'ADBE Vector Shape - Rect', 'Bar');
            setExpr(rc.property('ADBE Vector Rect Size'), bar + '\nvert ? [w, g] : [g, h];');
            setExpr(rc.property('ADBE Vector Rect Position'), bar + '\nvert ? [w / 2, ' + (parts[i][1] > 0 ? 'g / 2' : 'h - g / 2') + '] : [' + (parts[i][1] > 0 ? 'g / 2' : 'w - g / 2') + ', h / 2];');
            var fl = addShapeItem(S, [parts[i][0]], 'ADBE Vector Graphic - Fill', 'Fill');
            setExpr(fl.property('ADBE Vector Fill Color'), cx('', d.prefix + 'Color') + ';');
        }
    });
