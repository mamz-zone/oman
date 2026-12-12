    // ==================================================================
    // 3D: objects (a real 3D cube of six layers, a point cloud drawn in perspective) and scene pieces (a lit
    // stage with a floor and shadows, a perspective grid floor). They work with After Effects' own camera
    // and lights; the point cloud is a flat layer that draws its own perspective.
    // ==================================================================

    // a 3D null on the selection's centre (or the old rig's place, or the comp's centre); anchor at 0 so
    // its children sit round it
    function gen3dNull(name, id, placeAt) {
        return function (c, p, ctx, targets) {
            var pos = null, i;
            for (i = 0; i < ctx.sel.length; i++) {
                var O = rigLayerFor(TOOLS[id], ctx.sel[i]);
                if (O) { pos = positionAt(O, c.time); break; }
            }
            if (!pos && placeAt) { pos = placeAt(c, targets); }
            if (!pos && targets.length) {
                pos = [0, 0, 0];
                for (i = 0; i < targets.length; i++) {
                    var cc = compCenter(targets[i], c.time);
                    pos[0] += cc[0] / targets.length;
                    pos[1] += cc[1] / targets.length;
                }
            }
            if (!pos) { pos = [c.width / 2, c.height / 2, 0]; }
            var N = c.layers.addNull();
            N.name = name;
            try { N.threeDLayer = true; } catch (e0) {}
            try { N.label = 10; } catch (e1) {}
            tr(N).property('ADBE Anchor Point').setValue([0, 0, 0]);
            tr(N).property('ADBE Position').setValue([pos[0], pos[1], pos.length > 2 ? pos[2] : 0]);
            return N;
        };
    }
    // a helper layer of rig N: 3D, parented to N at its origin, as long as N, marked tag
    function child3d(c, N, H, tag) {
        try { H.threeDLayer = true; } catch (e0) {}
        mark(H, tag);
        try { H.moveAfter(N); } catch (e1) {}
        try { H.setParentWithJump(N); } catch (e2) { try { H.parent = N; } catch (e2b) {} }
        try { setSpan(H, N.inPoint, N.outPoint); } catch (e3) {}
        return H;
    }

    // ---------------- 3D Cube: six shape layers round a null, shaded by a fixed light, spinning or tumbling ----------------
    var CUBE_FACES = [['Front', [0, 0, -1], [0, 0, 0]], ['Back', [0, 0, 1], [0, 180, 0]], ['Left', [-1, 0, 0], [0, 90, 0]],
        ['Right', [1, 0, 0], [0, 270, 0]], ['Top', [0, -1, 0], [90, 0, 0]], ['Bottom', [0, 1, 0], [270, 0, 0]]];
    function cubeMotion(d) {
        var K = kx(d), R = kr(d);
        return [X_EASE,
            'var sfSp = ' + R('Spin') + ', sfV = ' + K('Speed') + ', sfT = Math.max(time - inPoint - ' + K('Start') + ', 0);'].join('\n') + '\n';
    }
    creatorTool({
        id: 'cube3d', title: '3D Cube', prefix: 'Cube - ', helpers: ['cubeFace'],
        controls: [
            ['size', 'sl', 'Size', rg(2, 3000, 'px', 1), 300],
            ['color', 'co', 'Face Color', null, '#7c3aed'],
            ['opacity', 'sl', 'Face Opacity', rg(0, 100, '%', 1), 100],
            ['edge', 'sl', 'Edge Width', rg(0, 40, 'px', 0.5), 3],
            ['edgeColor', 'co', 'Edge Color', null, '#f0abfc'],
            ['roundness', 'sl', 'Corner Roundness', rg(0, 50, '%', 1), 6],
            ['shading', 'sl', 'Shading', rg(0, 100, '%', 1), 55],
            ['spin', 'dd', 'Spin', dd('None|Turn|Tumble|Wobble', 'none|y|tumble|wobble'), 'tumble'],
            ['speed', 'sl', 'Speed', rg(-360, 360, 'deg/s', 1), 30],
            ['tiltX', 'sl', 'Tilt X', rg(-180, 180, 'deg', 1), -20],
            ['tiltY', 'sl', 'Tilt Y', rg(-180, 180, 'deg', 1), 35],
            ['popIn', 'cb', 'Pop In', null, true],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            UI_START
        ]
    }, gen3dNull('SaaSFlow Cube', 'cube3d'), function (N, p, ctx) {
        var d = TOOLS.cube3d, K = kx(d), R = kr(d), c = ctx.comp, m = cubeMotion(d), i;
        setExpr(tr(N).property('ADBE Rotate X'), m + onOr(d, '', K('Tilt X') + ' + ((sfSp == 3) ? sfV * sfT * 0.7 : ((sfSp == 4) ? 14 * Math.sin(sfT * sfV * Math.PI / 90) : 0))', 'value'));
        setExpr(tr(N).property('ADBE Rotate Y'), m + onOr(d, '', K('Tilt Y') + ' + ((sfSp == 2 || sfSp == 3) ? sfV * sfT : ((sfSp == 4) ? 22 * Math.sin(sfT * sfV * Math.PI / 140) : 0))', 'value'));
        setExpr(tr(N).property('ADBE Scale'), m + 'var sfK = (' + onX(d) + ' && ' + K('Pop In') + ' != 0) ? sfE(clamp((time - inPoint - ' + K('Start') + ') / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + ') : 1;\n[100 * sfK, 100 * sfK, 100 * sfK];');
        var KP = kx(d, 'parent.');
        // shading: the face's outward direction (from the cube's centre to the face's) against a light up-left in front
        var shade = ['var sfO = thisLayer.toWorld([0, 0, 0]), sfC = parent.toWorld([0, 0, 0]), sfNv = [sfO[0] - sfC[0], sfO[1] - sfC[1], sfO[2] - sfC[2]];',
            'var sfNl = Math.sqrt(sfNv[0] * sfNv[0] + sfNv[1] * sfNv[1] + sfNv[2] * sfNv[2]), sfLv = [-0.36, -0.6, -0.71], sfLl = Math.sqrt(0.36 * 0.36 + 0.6 * 0.6 + 0.71 * 0.71);',
            'var sfB = (sfNl > 0.0001) ? (sfNv[0] * sfLv[0] + sfNv[1] * sfLv[1] + sfNv[2] * sfLv[2]) / (sfNl * sfLl) : 1;',
            'var sfLit = 0.3 + 0.7 * Math.max(sfB, 0), sfK = 1 - clamp(' + KP('Shading') + ', 0, 100) / 100 * (1 - sfLit), sfCo = ' + KP('Face Color') + ';',
            '[sfCo[0] * sfK, sfCo[1] * sfK, sfCo[2] * sfK, 1];'].join('\n');
        var sz = 'var sfS = Math.max(' + KP('Size') + ', 0.1);\n';
        for (i = 0; i < CUBE_FACES.length; i++) {
            var fc = CUBE_FACES[i], F = child3d(c, N, newShapeLayer(c, 'SaaSFlow Cube ' + fc[0]), 'cubeFace');
            tr(F).property('ADBE Anchor Point').setValue([0, 0, 0]);
            try { tr(F).property('ADBE Orientation').setValue(fc[2]); } catch (eO) {}
            setExpr(tr(F).property('ADBE Position'), sz + '[' + fc[1][0] + ' * sfS / 2, ' + fc[1][1] + ' * sfS / 2, ' + fc[1][2] + ' * sfS / 2];');
            addShapeGroup(F, [], 'Face');
            gRect(F, ['Face'], 'Face Shape', sz + '[sfS, sfS];', null, sz + 'sfS * clamp(' + KP('Corner Roundness') + ', 0, 50) / 100;');
            gStroke(F, ['Face'], 'Edge', KP('Edge Color') + ';', 'Math.max(' + KP('Edge Width') + ', 0);', '(' + KP('Edge Width') + ' > 0) ? 100 : 0;', 1);
            gFill(F, ['Face'], 'Face Fill', shade, 'clamp(' + KP('Face Opacity') + ', 0, 100);');
        }
    });

    // ---------------- Point Cloud: dots on a sphere, helix, torus, wave or ring, turning in perspective ----------------
    var PC_MAX = 80;
    function cloudCode(d, i) {
        var K = kx(d), R = kr(d);
        return [X_EASE, X_MIX,
            'var sfN = clamp(Math.round(' + K('Points') + '), 4, ' + PC_MAX + '), sfI = ' + i + ', sfF = ' + R('Form') + ', sfT = time - inPoint, x = 0, y = 0, z = 0;',
            'if (sfF == 1) { y = 1 - 2 * (sfI + 0.5) / sfN; var r = Math.sqrt(Math.max(1 - y * y, 0)), ph = sfI * 2.399963; x = Math.cos(ph) * r; z = Math.sin(ph) * r; }',
            'else if (sfF == 2) { var u = sfI / Math.max(sfN - 1, 1), a = u * 4 * Math.PI + (sfI % 2) * Math.PI; x = Math.cos(a) * 0.45; z = Math.sin(a) * 0.45; y = u * 2 - 1; }',
            'else if (sfF == 3) { var m = 8, nr = Math.ceil(sfN / m), tu = 2 * Math.PI * Math.floor(sfI / m) / nr + (sfI % m) * 0.13, tv = 2 * Math.PI * (sfI % m) / m; x = (0.7 + 0.3 * Math.cos(tv)) * Math.cos(tu); y = 0.3 * Math.sin(tv); z = (0.7 + 0.3 * Math.cos(tv)) * Math.sin(tu); }',
            'else if (sfF == 4) { var g = Math.ceil(Math.sqrt(sfN)); x = (sfI % g) / Math.max(g - 1, 1) * 2 - 1; z = Math.floor(sfI / g) / Math.max(g - 1, 1) * 2 - 1; y = 0.22 * Math.sin(3.2 * x + 1.6 * z - sfT * 2.2); }',
            'else { var a2 = 2 * Math.PI * sfI / sfN; x = Math.cos(a2); z = Math.sin(a2); }',
            'var sfAy = ' + K('Spin Speed') + ' * sfT * Math.PI / 180, sfAx = ' + K('Tilt') + ' * Math.PI / 180;',
            'if (!' + onX(d) + ') { sfAy = 0; }',
            'var x1 = x * Math.cos(sfAy) + z * Math.sin(sfAy), z1 = -x * Math.sin(sfAy) + z * Math.cos(sfAy);',
            'var y2 = y * Math.cos(sfAx) - z1 * Math.sin(sfAx), z2 = y * Math.sin(sfAx) + z1 * Math.cos(sfAx);',
            'var sfR = Math.max(' + K('Size') + ', 1) / 2, sfPr = clamp(' + K('Perspective') + ', 0, 100) / 100, sfSc = 1 / Math.max(1 + sfPr * 0.6 * z2, 0.1);',
            'var sfNear = clamp((1 - z2) / 2, 0, 1);',
            'var sfPop = (' + K('Pop In') + ' != 0 && ' + onX(d) + ') ? sfE(clamp((sfT - ' + K('Start') + ' - sfI / sfN * Math.max(' + K('Pop Duration') + ', 0.01) * 0.5) / (Math.max(' + K('Pop Duration') + ', 0.01) * 0.5), 0, 1), 3) : 1;'].join('\n') + '\n';
    }
    creatorTool({
        id: 'pointCloud', title: 'Point Cloud', prefix: 'Cloud - ',
        controls: [
            ['form', 'dd', 'Form', dd('Sphere|Helix|Torus|Wave|Ring', 'sphere|helix|torus|wave|ring'), 'sphere'],
            ['points', 'sl', 'Points', rg(4, PC_MAX, '', 1), 60],
            ['size', 'sl', 'Size', rg(10, 3000, 'px', 1), 380],
            ['dotSize', 'sl', 'Dot Size', rg(0.5, 100, 'px', 0.5), 10],
            ['nearColor', 'co', 'Near Color', null, '#f0abfc'],
            ['farColor', 'co', 'Far Color', null, '#6d28d9'],
            ['spin', 'sl', 'Spin Speed', rg(-360, 360, 'deg/s', 1), 25],
            ['tilt', 'sl', 'Tilt', rg(-90, 90, 'deg', 1), 20],
            ['perspective', 'sl', 'Perspective', rg(0, 100, '%', 1), 50],
            ['depthFade', 'sl', 'Depth Fade', rg(0, 100, '%', 1), 60],
            ['popIn', 'cb', 'Pop In', null, true],
            ['duration', 'sl', 'Pop Duration', rg(0.05, 5, 's', 0.05), 1],
            UI_START
        ]
    }, genShape('SaaSFlow Point Cloud', 'pointCloud'), function (S) {
        var d = TOOLS.pointCloud, K = kx(d), i;
        for (i = 0; i < PC_MAX; i++) {
            var nm = 'Dot ' + (i < 9 ? '0' : '') + (i + 1), g = cloudCode(d, i);
            addShapeGroup(S, [], nm);
            gEllipse(S, [nm], 'Dot Shape', 'var sfD = Math.max(' + K('Dot Size') + ', 0.1);\n[sfD, sfD];');
            gFill(S, [nm], 'Dot Fill', g + 'sfMix(' + K('Far Color') + ', ' + K('Near Color') + ', sfNear);');
            gExpr(S, [nm], 'ADBE Vector Position', g + '[x1 * sfR * sfSc, y2 * sfR * sfSc];');
            gExpr(S, [nm], 'ADBE Vector Scale', g + '[100 * sfSc * sfPop, 100 * sfSc * sfPop];');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + '(sfI < sfN) ? 100 * (1 - clamp(' + K('Depth Fade') + ', 0, 100) / 100 * (1 - sfNear)) : 0;');
        }
    });

    // ---------------- 3D Stage: a floor, a key light that casts shadows and an ambient fill, round a null ----------------
    // the floor goes under the selected layers, which become 3D and cast shadows onto it
    function stageFloorAt(c, targets) {
        if (!targets.length) { return null; }
        var x = 0, z = 0, y = -1e9, i;
        for (i = 0; i < targets.length; i++) {
            var L = targets[i], cc = compCenter(L, c.time), h = 0;
            try { h = L.sourceRectAtTime(c.time, false).height * tr(L).property('ADBE Scale').value[1] / 100; } catch (e) { h = 0; }
            x += cc[0] / targets.length;
            try { var pz = tr(L).property('ADBE Position').value; z += (pz.length > 2 ? pz[2] : 0) / targets.length; } catch (e2) {}
            y = Math.max(y, cc[1] + h / 2);
        }
        return [x, y, z];
    }
    function ellipseShape(w, h) {
        var k = 0.5523, rx = w / 2, ry = h / 2;
        return makeShape([[rx, 0], [w, ry], [rx, h], [0, ry]], [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]], [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]], true);
    }
    creatorTool({
        id: 'stage3d', title: '3D Stage', prefix: '3D Stage - ', wholeComp: true, helpers: ['stageFloor', 'stageLight'],
        controls: [
            ['floorColor', 'co', 'Floor Color', null, '#1b1230'],
            ['floorSize', 'sl', 'Floor Size', rg(100, 20000, 'px', 1), 4000],
            ['floorOffset', 'sl', 'Floor Offset', rg(-2000, 2000, 'px', 1), 0],
            ['floorFade', 'sl', 'Edge Fade', rg(0, 100, '%', 1), 60],
            ['lightColor', 'co', 'Light Color', null, '#fff1e6'],
            ['intensity', 'sl', 'Light Intensity', rg(0, 400, '%', 1), 110],
            ['angle', 'sl', 'Light Angle', rg(-180, 180, 'deg', 1), -55],
            ['height', 'sl', 'Light Height', rg(0, 6000, 'px', 1), 1000],
            ['distance', 'sl', 'Light Distance', rg(0, 6000, 'px', 1), 800],
            ['shadow', 'sl', 'Shadow Darkness', rg(0, 100, '%', 1), 60],
            ['softness', 'sl', 'Shadow Softness', rg(0, 500, 'px', 1), 60],
            ['ambient', 'sl', 'Ambient', rg(0, 200, '%', 1), 35],
            ['ambientColor', 'co', 'Ambient Color', null, '#b4a7ff']
        ]
    }, gen3dNull('SaaSFlow 3D Stage', 'stage3d', function (c, targets) {
        var p = stageFloorAt(c, targets);
        return p || [c.width / 2, c.height * 0.78, 0];
    }), function (N, p, ctx, targets) {
        var d = TOOLS.stage3d, c = ctx.comp, KP = kx(d, 'parent.'), i;
        // the floor: a comp-sized solid laid flat, scaled to Floor Size, its edge faded by a feathered oval mask
        var F = child3d(c, N, newCompSolid(c, 'SaaSFlow 3D Stage Floor', [0.1, 0.07, 0.19], false), 'stageFloor');
        tr(F).property('ADBE Anchor Point').setValue([c.width / 2, c.height / 2, 0]);
        setExpr(tr(F).property('ADBE Position'), '[0, ' + KP('Floor Offset') + ', 0];');
        try { tr(F).property('ADBE Orientation').setValue([90, 0, 0]); } catch (eO) {}
        setExpr(tr(F).property('ADBE Scale'), 'var sfF = Math.max(' + KP('Floor Size') + ', 1);\n[sfF / width * 100, sfF / height * 100, 100];');
        var fl = addFx(F, 'ADBE Fill', 'SaaSFlow Floor Color');
        wire(fl, [[['ADBE Fill-0002', 3], KP('Floor Color') + ';']]);
        var m = addMask(F, 'SaaSFlow Floor Fade');
        try { m.maskMode = MaskMode.ADD; } catch (eM) {}
        try { m.property('ADBE Mask Shape').setValue(ellipseShape(c.width, c.height)); } catch (eS) {}
        setExpr(m.property('ADBE Mask Feather'), 'var sfF = clamp(' + KP('Edge Fade') + ', 0, 100) / 100;\n[width * 0.5 * sfF, height * 0.5 * sfF];');
        // the key light, up and round from the front; an ambient light for the fill
        var L = child3d(c, N, c.layers.addLight('SaaSFlow Key Light', [c.width / 2, c.height / 2]), 'stageLight');
        try { L.lightType = LightType.POINT; } catch (eT) {}
        setExpr(tr(L).property('ADBE Position'), 'var sfA = ' + KP('Light Angle') + ' * Math.PI / 180, sfD = Math.max(' + KP('Light Distance') + ', 0);\n[Math.sin(sfA) * sfD, -Math.max(' + KP('Light Height') + ', 0), -Math.cos(sfA) * sfD];');
        var lo = L.property('ADBE Light Options Group');
        setExpr(lo.property('ADBE Light Intensity'), 'Math.max(' + KP('Light Intensity') + ', 0);');
        setExpr(lo.property('ADBE Light Color'), KP('Light Color') + ';');
        try { lo.property('ADBE Casts Shadows').setValue(1); } catch (eC) {}
        setExpr(lo.property('ADBE Light Shadow Darkness'), 'clamp(' + KP('Shadow Darkness') + ', 0, 100);');
        setExpr(lo.property('ADBE Light Shadow Diffusion'), 'Math.max(' + KP('Shadow Softness') + ', 0);');
        var A = child3d(c, N, c.layers.addLight('SaaSFlow Ambient Light', [c.width / 2, c.height / 2]), 'stageLight');
        try { A.lightType = LightType.AMBIENT; } catch (eA) {}
        var ao = A.property('ADBE Light Options Group');
        setExpr(ao.property('ADBE Light Intensity'), 'Math.max(' + KP('Ambient') + ', 0);');
        setExpr(ao.property('ADBE Light Color'), KP('Ambient Color') + ';');
        // the selection steps onto the stage: 3D, casting shadows
        for (i = 0; i < targets.length; i++) {
            try { if (!targets[i].threeDLayer) { targets[i].threeDLayer = true; } } catch (e3) {}
            try { targets[i].property('ADBE Material Options Group').property('ADBE Casts Shadows').setValue(1); } catch (e4) {}
        }
    });

    // ---------------- Perspective Grid: a glowing grid floor running to the horizon, scrolling towards you ----------------
    creatorTool({
        id: 'perspectiveGrid', title: 'Perspective Grid', prefix: 'Persp Grid - ', wholeComp: true,
        controls: [
            ['color', 'co', 'Color', null, '#e879f9'],
            ['spacing', 'sl', 'Spacing', rg(10, 2000, 'px', 1), 140],
            ['extent', 'sl', 'Extent', rg(200, 30000, 'px', 1), 7000],
            ['lineWidth', 'sl', 'Line Width', rg(0.5, 40, 'px', 0.5), 4],
            ['floorHeight', 'sl', 'Floor Height', rg(-3000, 3000, 'px', 1), 260],
            ['speed', 'sl', 'Scroll Speed', rg(-3000, 3000, 'px/s', 1), 260],
            ['farFade', 'sl', 'Far Fade', rg(0, 100, '%', 1), 90],
            ['glow', 'sl', 'Glow', rg(0, 100, '%', 1), 45]
        ]
    }, function (c) {
        var S = newShapeLayer(c, 'SaaSFlow Perspective Grid');
        try { S.label = 10; } catch (e0) {}
        try { S.threeDLayer = true; } catch (e1) {}
        tr(S).property('ADBE Anchor Point').setValue([0, 0, 0]);
        try { tr(S).property('ADBE Orientation').setValue([90, 0, 0]); } catch (e2) {}
        return S;
    }, function (S) {
        var d = TOOLS.perspectiveGrid, K = kx(d);
        // laid flat: the layer's y runs away from the camera. The near edge stays in front of the comp camera.
        setExpr(tr(S).property('ADBE Position'), 'var sfE = Math.max(' + K('Extent') + ', 1);\n[thisComp.width / 2, thisComp.height / 2 + ' + K('Floor Height') + ', sfE / 2 - 1800];');
        var g = 'var sfE = Math.max(' + K('Extent') + ', 1), sfSp = Math.max(' + K('Spacing') + ', 1), sfLw = Math.max(' + K('Line Width') + ', 0.1), sfN = Math.ceil(sfE / sfSp) + 1;\n';
        addShapeGroup(S, [], 'Across');
        gRect(S, ['Across'], 'Rule', g + '[sfE, sfLw];', g + '[0, -sfE / 2];');
        gFill(S, ['Across'], 'Ink', K('Color') + ';');
        gRepeat(S, ['Across'], 'Rows', g + 'sfN;', g + '[0, sfSp];');
        try {
            var rx = findByName(contentsAt(S, ['Across']), 'Rows').property('ADBE Vector Repeater Transform');
            setExpr(rx.property('ADBE Vector Repeater Opacity 2'), '100 - clamp(' + K('Far Fade') + ', 0, 100);');
        } catch (eR) {}
        gExpr(S, ['Across'], 'ADBE Vector Position', g + 'var sfO = (' + onX(d) + ') ? ((time - inPoint) * ' + K('Scroll Speed') + ') % sfSp : 0;\nif (sfO < 0) { sfO += sfSp; }\n[0, -sfO];');
        addShapeGroup(S, [], 'Along');
        gRect(S, ['Along'], 'Rule', g + '[sfLw, sfE];', g + '[-sfE / 2, 0];');
        gFill(S, ['Along'], 'Ink', K('Color') + ';');
        gRepeat(S, ['Along'], 'Columns', g + 'sfN;', g + '[sfSp, 0];');
        var gw = rigFx(S, d, 'ADBE Glo2', 'Glow FX');
        // round the lines (they stay on top); no radius at Glow 0: with one it laid a dark halo round the lines
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad('', '20 + 60 * clamp(' + K('Glow') + ', 0, 100) / 100', 'clamp(' + K('Glow') + ', 0, 100)')], [['ADBE Glo2-0004', 4], 'clamp(' + K('Glow') + ', 0, 100) / 100 * 2;'], [['ADBE Glo2-0005', 5], GLOW_BEHIND]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '35');
    });
