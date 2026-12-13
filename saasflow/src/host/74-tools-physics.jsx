    // ==================================================================
    // PHYSICS (gravity, orbit, wind, magnet), LIGHT TRANSITIONS (light leak, flash, blur dissolve) AND
    // 3D TRANSITIONS (flip and door, cube turn, page curl)
    // ==================================================================

    // position offsets sfDx, sfDy and sfDz (z only moves 3D layers) on every position target, so the
    // rigs work on separated dimensions too
    function phPos3(L, id, pri, common) {
        var ts = posTargets(L);
        for (var i = 0; i < ts.length; i++) {
            var dm = ts[i].dim, ret;
            if (dm === 'all') { ret = 'if (v.length == 3) { return [v[0] + sfDx, v[1] + sfDy, v[2] + sfDz]; }\nreturn [v[0] + sfDx, v[1] + sfDy];'; }
            else if (dm === 'x') { ret = 'return v + sfDx;'; }
            else if (dm === 'y') { ret = 'return v + sfDy;'; }
            else { ret = 'return v + sfDz;'; }
            setBlock(ts[i].prop, id, pri, wrapFn(common, ret));
        }
    }
    // Anchor point that turns a layer by sfTh degrees round its Y axis (ax 1) or X axis (ax 2) about the
    // layer-space point Q (x, y and depth z) instead of its own anchor: with the turn at 0 the anchor stays
    // where it is. Rotations are right-handed with Z applied first (scale, Z rotation, then the turn).
    var X_PIV3 = [
        'function sfPiv3(v, sfQ, sfAx, sfTh) {',
        '  var a0 = [v[0], v[1], (v.length > 2) ? v[2] : 0];',
        '  var sc = transform.scale.value, sx = sc[0] / 100, sy = sc[1] / 100, sz = (sc.length > 2) ? sc[2] / 100 : 1;',
        '  if (Math.abs(sx) < 0.0001) { sx = 0.0001; }',
        '  if (Math.abs(sy) < 0.0001) { sy = 0.0001; }',
        '  if (Math.abs(sz) < 0.0001) { sz = 0.0001; }',
        '  var rz = transform.rotation.value * Math.PI / 180, cz = Math.cos(rz), sn = Math.sin(rz);',
        '  var wx = (sfQ[0] - a0[0]) * sx, wy = (sfQ[1] - a0[1]) * sy, wz = (sfQ[2] - a0[2]) * sz;',
        '  var dx = wx * cz - wy * sn, dy = wx * sn + wy * cz, dz = wz;',
        '  var t = -sfTh * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), ex = dx, ey = dy, ez = dz;',
        '  if (sfAx == 1) { ex = dx * c + dz * s; ez = -dx * s + dz * c; }',
        '  else { ey = dy * c - dz * s; ez = dy * s + dz * c; }',
        '  var fx = ex * cz + ey * sn, fy = -ex * sn + ey * cz, fz = ez;',
        '  var out = [sfQ[0] - fx / sx, sfQ[1] - fy / sy, sfQ[2] - fz / sz];',
        '  if (v.length > 2) { return out; }',
        '  return [out[0], out[1]];',
        '}'].join('\n');
    // transition progress sfK: 0 at rest, 1 fully away. In: from the layer's start (+ Start), out: ending at
    // its out point, in and out: both
    function phTrans(K, R) {
        return [X_EASE,
            'var sfD = Math.max(' + K('Duration') + ', 0.01), sfZ = ' + R('Easing') + ', sfM = ' + R('Mode') + ';',
            'var sfU = (time - inPoint - ' + K('Start') + ') / sfD, sfO = (time - (outPoint - sfD)) / sfD, sfK = 0;',
            'if (sfM == 1) { sfK = 1 - sfE(clamp(sfU, 0, 1), sfZ); }',
            'else if (sfM == 2) { sfK = sfE(clamp(sfO, 0, 1), sfZ); }',
            'else { sfK = (time < (inPoint + outPoint) / 2) ? 1 - sfE(clamp(sfU, 0, 1), sfZ) : sfE(clamp(sfO, 0, 1), sfZ); }'].join('\n');
    }
    function phDur(D, p) { if (p.hasOwnProperty('duration')) { try { D.outPoint = D.inPoint + Math.max(num(p.duration, 1), 0.05); } catch (e) {} } }

    // ---------------- Gravity: drop, toss or fall with real ballistics and bounces ----------------
    function gravityCommon(d) {
        var K = kx(d), R = kr(d);
        return ['if (!' + onX(d) + ') { return v; }',
            'var sfMd = ' + R('Motion') + ', sfH = Math.max(' + K('Height') + ', 0), sfG = Math.max(' + K('Gravity') + ', 1);',
            'var sfRe = clamp(' + K('Bounciness') + ' / 100, 0, 0.95), sfSd = (' + R('Throw From') + ' == 2) ? -1 : 1;',
            'var sfDi = ' + K('Throw Distance') + ', sfSp = ' + K('Spin') + ', sfSq = clamp(' + K('Squash') + ' / 100, 0, 0.8);',
            'var sfT = time - (inPoint + ' + K('Start') + ');',
            'var sfY = 0, sfX = 0, sfTh = 0, sfAq = 0, sfGr = false, sfHide = false;',
            'if (sfMd == 3) {',
            '  var sfV0 = Math.sqrt(2 * sfG * sfH * 0.25), sfTf = Math.max(sfT, 0);',
            '  sfY = sfV0 * sfTf - 0.5 * sfG * sfTf * sfTf;',
            '  sfX = sfSd * sfDi * sfTf;',
            '  sfTh = sfSp * sfTf;',
            '} else {',
            '  var sfT1 = Math.sqrt(2 * sfH / sfG);',
            '  if (sfT < 0) { sfY = sfH; sfHide = true; sfTh = sfSp; if (sfMd == 2) { sfX = -sfSd * sfDi; } }',
            '  else if (sfT < sfT1) {',
            '    sfY = sfH - 0.5 * sfG * sfT * sfT;',
            '    var sfR1 = 1 - sfT / sfT1;',
            '    sfTh = sfSp * sfR1;',
            '    if (sfMd == 2) { sfX = -sfSd * sfDi * sfR1; }',
            '  } else {',
            '    sfGr = true;',
            '    var sfVi = sfG * sfT1, sfV = sfVi * sfRe, sfU = sfT - sfT1, sfNb = 0;',
            '    while (sfNb < 40 && sfV > 2) { var sfDb = 2 * sfV / sfG; if (sfU < sfDb) { break; } sfU -= sfDb; sfVi = sfV; sfV *= sfRe; sfNb++; }',
            '    if (sfV > 2) { sfY = Math.max(sfV * sfU - 0.5 * sfG * sfU * sfU, 0); }',
            '    var sfW = (sfU < 0.14) ? Math.sin(Math.PI * sfU / 0.14) : 0;',
            '    sfAq = sfSq * sfW * ((sfT1 > 0) ? sfVi / (sfG * sfT1) : 0);',
            '  }',
            '}',
            'var sfDx = sfX, sfDy = -sfY, sfDz = 0;',
            'var sfMx = 1 + sfAq, sfMy = 1 - sfAq, sfFx = 0.5, sfFy = sfGr ? 1 : 0.5;'].join('\n');
    }
    layerTool({
        id: 'gravity', title: 'Gravity', prefix: 'Gravity - ', motion: true, hasStart: true,
        controls: [
            ['mode', 'dd', 'Motion', dd('Drop In|Toss In|Fall Away', 'drop|toss|fall'), 'drop'],
            ['height', 'sl', 'Height', rg(0, 3000, 'px', 1), 700],
            ['gravity', 'sl', 'Gravity', rg(200, 20000, 'px/s2', 10), 4000],
            ['bounce', 'sl', 'Bounciness', rg(0, 95, '%', 1), 45],
            ['side', 'dd', 'Throw From', dd('Left|Right', 'left|right'), 'left'],
            ['distance', 'sl', 'Throw Distance', rg(0, 3000, 'px', 1), 500],
            ['spin', 'sl', 'Spin', rg(-1440, 1440, 'deg', 1), 0],
            ['squash', 'sl', 'Squash', rg(0, 80, '%', 1), 18],
            START_AT
        ]
    }, function (L) {
        var cm = gravityCommon(TOOLS.gravity);
        phPos3(L, 'gravity', 40, cm);
        buildPivotRig(L, 'gravity', cm, true, true);
        setBlock(tr(L).property('ADBE Opacity'), 'gravity', 40, wrapFn(cm, 'return sfHide ? 0 : v;'));
    });

    // ---------------- Orbit: circle or figure eight round the layer's own spot, tilted in depth ----------------
    function orbitCommon(d) {
        var K = kx(d), R = kr(d);
        return ['if (!' + onX(d) + ') { return v; }',
            'var sfRd = Math.max(' + K('Radius') + ', 0), sfPe = Math.max(' + K('Period') + ', 0.05);',
            'var sfDr = (' + K('Counter-Clockwise') + ' != 0) ? -1 : 1, sfPh = ' + K('Phase') + ' * Math.PI / 180;',
            'var sfTl = ' + K('Tilt') + ' * Math.PI / 180, sfSh = ' + R('Path') + ';',
            'var sfT = time - (inPoint + ' + K('Start') + '), sfTp = Math.max(sfT, 0);',
            'var sfRi = Math.max(' + K('Ramp In') + ', 0), sfRk = (sfRi > 0) ? clamp(sfTp / sfRi, 0, 1) : ((sfT >= 0) ? 1 : 0);',
            'sfRk = sfRk * sfRk * (3 - 2 * sfRk);',
            'var sfA = sfPh + sfDr * 2 * Math.PI * sfTp / sfPe, sfLx = 0, sfLy = 0;',
            'if (sfSh == 2) { sfLx = sfRd * Math.sin(sfA); sfLy = sfRd * Math.sin(sfA) * Math.cos(sfA); }',
            'else { sfLx = sfRd * Math.cos(sfA); sfLy = sfRd * Math.sin(sfA); }',
            'sfLx *= sfRk;',
            'sfLy *= sfRk;',
            'var sfLz = sfLy * Math.sin(sfTl);',
            'sfLy = sfLy * Math.cos(sfTl);',
            'var sfDx = sfLx, sfDy = sfLy, sfDz = sfLz;',
            'var sfD01 = (sfRd > 0.001) ? clamp((sfLz / sfRd + 1) / 2, 0, 1) : 0.5;',
            'var sfMs = 1 - clamp(' + K('Depth Scale') + ', 0, 100) / 100 * (sfD01 - 0.5);',
            'var sfSpin = (' + R('Rotation') + ' == 2) ? (sfA - sfPh) * 180 / Math.PI : 0;'].join('\n');
    }
    layerTool({
        id: 'orbit', title: 'Orbit', prefix: 'Orbit - ', motion: true, hasStart: true,
        controls: [
            ['path', 'dd', 'Path', dd('Circle|Figure Eight', 'circle|eight'), 'circle'],
            ['radius', 'sl', 'Radius', rg(0, 2000, 'px', 1), 160],
            ['period', 'sl', 'Period', rg(0.1, 30, 's', 0.05), 4],
            ['reverse', 'cb', 'Counter-Clockwise', null, false],
            ['phase', 'sl', 'Phase', rg(-360, 360, 'deg', 1), 0],
            ['spread', 'cb', 'Spread Phases', null, true],
            ['tilt', 'sl', 'Tilt', rg(-85, 85, 'deg', 1), 0],
            ['depthScale', 'sl', 'Depth Scale', rg(0, 100, '%', 1), 30],
            ['align', 'dd', 'Rotation', dd('Upright|Follow Path', 'upright|follow'), 'upright'],
            ['rampIn', 'sl', 'Ramp In', rg(0, 5, 's', 0.05), 0.6],
            START_AT
        ],
        // several layers at once: their phases spread evenly round the path
        extra: function (L, p, ctx) {
            if (p.spread === false) { return {}; }
            var Ls = [], i;
            for (i = 0; i < ctx.sel.length; i++) { if (isAV(ctx.sel[i])) { Ls.push(ctx.sel[i]); } }
            if (Ls.length < 2) { return {}; }
            for (i = 0; i < Ls.length; i++) { if (Ls[i] === L) { return { phase: num(p.phase, 0) + i * 360 / Ls.length }; } }
            return {};
        }
    }, function (L) {
        var cm = orbitCommon(TOOLS.orbit);
        phPos3(L, 'orbit', 40, cm);
        setBlock(tr(L).property('ADBE Scale'), 'orbit', 40, wrapFn(cm, 'if (v.length > 2) { return v; }\nreturn [v[0] * sfMs, v[1] * sfMs];'));
        setBlock(tr(L).property('ADBE Rotate Z'), 'orbit', 40, wrapFn(cm, 'return v + sfSpin;'));
    });

    // ---------------- Wind: gusts bend the layer round an edge, with sway and flutter ----------------
    function windCommon(d) {
        var K = kx(d), R = kr(d);
        return [X_FNOISE, 'if (!' + onX(d) + ') { return v; }',
            'var sfSt = ' + K('Strength') + ', sfGu = clamp(' + K('Gustiness') + ' / 100, 0, 1), sfSp = Math.max(' + K('Gust Speed') + ', 0.01);',
            'var sfFl = clamp(' + K('Flutter') + ' / 100, 0, 2), sfSd = ' + K('Seed') + ';',
            'var sfDir = (' + R('Wind From') + ' == 2) ? -1 : 1, sfPv = ' + R('Pivot') + ';',
            'var sfT = time - (inPoint + ' + K('Start') + '), sfTp = Math.max(sfT, 0);',
            'var sfRi = Math.max(' + K('Ramp In') + ', 0), sfRk = (sfRi > 0) ? clamp(sfTp / sfRi, 0, 1) : ((sfT >= 0) ? 1 : 0);',
            'sfRk = sfRk * sfRk * (3 - 2 * sfRk);',
            'var sfGs = clamp(0.5 + 0.6 * sfN(sfTp * sfSp * 0.3, sfSd, 0.4), 0, 1);',
            'var sfLean = sfSt * ((1 - sfGu) * 0.6 + sfGu * sfGs);',
            'var sfSw = sfSt * 0.3 * Math.sin(sfTp * sfSp * 2.2 + 1.3 * sfN(sfTp * 0.4, sfSd + 5, 0.3)) * (0.35 + 0.65 * sfGs);',
            'var sfFt = sfSt * sfFl * 0.35 * sfN(sfTp * sfSp * 7, sfSd + 9, 0.7);',
            'var sfB = (sfLean + sfSw + sfFt) * sfRk;',
            'var sfTh = ((sfPv == 2) ? -sfDir : sfDir) * sfB, sfMx = 1, sfMy = 1;',
            'var sfFx = (sfPv == 3) ? 0 : ((sfPv == 4) ? 1 : 0.5), sfFy = (sfPv == 1) ? 1 : ((sfPv == 2) ? 0 : 0.5);',
            'var sfDx = sfDir * ' + K('Drift') + ' * ((sfSt != 0) ? sfB / sfSt : 0), sfDy = 0, sfDz = 0;'].join('\n');
    }
    layerTool({
        id: 'wind', title: 'Wind', prefix: 'Wind - ', motion: true, hasStart: true,
        controls: [
            ['strength', 'sl', 'Strength', rg(0, 60, 'deg', 0.5), 10],
            ['gust', 'sl', 'Gustiness', rg(0, 100, '%', 1), 60],
            ['speed', 'sl', 'Gust Speed', rg(0.05, 5, '', 0.05), 1],
            ['flutter', 'sl', 'Flutter', rg(0, 200, '%', 1), 30],
            ['from', 'dd', 'Wind From', dd('Left|Right', 'left|right'), 'left'],
            ['pivot', 'dd', 'Pivot', dd('Bottom|Top|Left|Right', 'bottom|top|left|right'), 'bottom'],
            ['drift', 'sl', 'Drift', rg(0, 500, 'px', 1), 0],
            ['seed', 'sl', 'Seed', rg(0, 100, '', 1), 1],
            ['rampIn', 'sl', 'Ramp In', rg(0, 5, 's', 0.05), 1],
            START_AT
        ]
    }, function (L) {
        var cm = windCommon(TOOLS.wind);
        phPos3(L, 'wind', 40, cm);
        buildPivotRig(L, 'wind', cm, false, true);
    });

    // ---------------- Magnet: a null pushes, pulls or swirls the layers round it ----------------
    // The members move through their anchor point (not their position), so separated dimensions, parents
    // and keyframed positions all keep working; the controller null is the magnet.
    function magnetCommon(k, n) {
        var K = function (nm) { return cfx('Magnet - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Magnet - ' + nm) + ')'; };
        return [groupHead('Magnet', k, n),
            'var sfMd = ' + R('Mode') + ', sfSt = ' + K('Strength') + ', sfRd = Math.max(' + K('Radius') + ', 1);',
            'var sfPp = transform.position.value;',
            'var sfPc = hasParent ? ((sfPp.length > 2) ? parent.toWorld(sfPp) : parent.toComp(sfPp)) : sfPp;',
            'var sfMg = sfC.toComp(sfC.transform.anchorPoint.value, time - Math.max(' + K('Lag') + ', 0));',
            'var sfVx = sfPc[0] - sfMg[0], sfVy = sfPc[1] - sfMg[1], sfDs = Math.sqrt(sfVx * sfVx + sfVy * sfVy);',
            'var sfU = sfDs / sfRd, sfF = (sfU < 1) ? Math.pow(1 - sfU * sfU, 2) : 0;',
            'var sfUx = (sfDs > 0.001) ? sfVx / sfDs : 0, sfUy = (sfDs > 0.001) ? sfVy / sfDs : -1;',
            'var sfOx = 0, sfOy = 0;',
            'if (sfMd == 1) { sfOx = sfUx * sfSt * sfF; sfOy = sfUy * sfSt * sfF; }',
            'else if (sfMd == 2) { var sfPl = Math.min(Math.abs(sfSt) * sfF, sfDs * 0.9); sfOx = -sfUx * sfPl; sfOy = -sfUy * sfPl; }',
            'else { sfOx = -sfUy * sfSt * sfF; sfOy = sfUx * sfSt * sfF; }',
            'var sfK = 1 + ' + K('Scale Boost') + ' / 100 * sfF;',
            'var sfTl = ' + K('Tilt') + ' * sfF * sfUx * ((sfMd == 2) ? -1 : 1);',
            'var sfO = 1 - clamp(' + K('Fade') + ' / 100, 0, 1) * sfF;'].join('\n');
    }
    var MAGNET_ANCHOR = [
        'var sfDx = sfOx, sfDy = sfOy;',
        'if (hasParent) {',
        '  var sfA2 = (sfPp.length > 2) ? parent.fromWorld([sfPc[0] + sfOx, sfPc[1] + sfOy, sfPc[2]]) : parent.fromComp([sfPc[0] + sfOx, sfPc[1] + sfOy]);',
        '  sfDx = sfA2[0] - sfPp[0];',
        '  sfDy = sfA2[1] - sfPp[1];',
        '}',
        'var sfSc = transform.scale.value, sfSx = sfSc[0] / 100, sfSy = sfSc[1] / 100;',
        'if (Math.abs(sfSx) < 0.0001) { sfSx = 0.0001; }',
        'if (Math.abs(sfSy) < 0.0001) { sfSy = 0.0001; }',
        'var sfRz = -transform.rotation.value * Math.PI / 180;',
        'var sfLx = (sfDx * Math.cos(sfRz) - sfDy * Math.sin(sfRz)) / sfSx, sfLy = (sfDx * Math.sin(sfRz) + sfDy * Math.cos(sfRz)) / sfSy;',
        'if (v.length > 2) { return [v[0] - sfLx, v[1] - sfLy, v[2]]; }',
        'return [v[0] - sfLx, v[1] - sfLy];'].join('\n');
    groupTool({
        id: 'magnet', title: 'Magnet', prefix: 'Magnet - ', motion: true, hasStart: true,
        controls: [
            ['mode', 'dd', 'Mode', dd('Repel|Attract|Swirl', 'repel|attract|swirl'), 'repel'],
            ['strength', 'sl', 'Strength', rg(-1000, 1000, 'px', 1), 160],
            ['radius', 'sl', 'Radius', rg(10, 3000, 'px', 1), 380],
            ['scale', 'sl', 'Scale Boost', rg(-100, 200, '%', 1), 15],
            ['tilt', 'sl', 'Tilt', rg(-90, 90, 'deg', 1), 10],
            ['fade', 'sl', 'Fade', rg(0, 100, '%', 1), 0],
            ['lag', 'sl', 'Lag', rg(0, 2, 's', 0.01), 0.08],
            ['path', 'dd', 'Magnet Path', dd('Static|Sweep|Orbit|Figure Eight', 'static|sweep|orbit|eight'), 'sweep'],
            ['pathSize', 'sl', 'Path Size', rg(0, 3000, 'px', 1), 500],
            ['pathDur', 'sl', 'Path Duration', rg(0.1, 30, 's', 0.05), 3],
            ['start', 'sl', 'Start', null, 0]
        ],
        // the null itself travels along the chosen path (Static: it stays where you put it or keyframe it)
        setup: function (N) {
            var d = TOOLS.magnet, K = kx(d), R = kr(d);
            setBlock(tr(N).property('ADBE Position'), 'magnet', 40, wrapFn(['if (!' + onX(d) + ') { return v; }',
                'var sfPa = ' + R('Magnet Path') + ', sfZ = ' + K('Path Size') + ', sfPe = Math.max(' + K('Path Duration') + ', 0.1);',
                'var sfT = Math.max(time - (inPoint + ' + K('Start') + '), 0), sfA = 2 * Math.PI * sfT / sfPe, sfX = 0, sfY = 0;',
                'if (sfPa == 2) { sfX = -sfZ * Math.cos(sfA / 2); }',
                'else if (sfPa == 3) { sfX = sfZ * Math.cos(sfA); sfY = sfZ * 0.55 * Math.sin(sfA); }',
                'else if (sfPa == 4) { sfX = sfZ * Math.sin(sfA); sfY = sfZ * 0.35 * Math.sin(2 * sfA); }'].join('\n'),
                'if (v.length > 2) { return [v[0] + sfX, v[1] + sfY, v[2]]; }\nreturn [v[0] + sfX, v[1] + sfY];'));
            return false;
        }
    }, function (L, k, n) {
        var cm = magnetCommon(k, n);
        setBlock(tr(L).property('ADBE Anchor Point'), 'magnet', 45, wrapFn(cm, MAGNET_ANCHOR));
        setBlock(tr(L).property('ADBE Scale'), 'magnet', 45, wrapFn(cm, 'return mul(v, sfK);'));
        setBlock(tr(L).property('ADBE Rotate Z'), 'magnet', 45, wrapFn(cm, 'return v + sfTl;'));
        setBlock(tr(L).property('ADBE Opacity'), 'magnet', 45, wrapFn(cm, 'return v * clamp(sfO, 0, 1);'));
    });

    // ---------------- Light Leak: two soft blobs of warm light sweep over the cut ----------------
    var LEAK_COLORS = [
        ['[1, 0.62, 0.25, 1]', '[1, 0.27, 0.45, 1]'],
        ['[1, 0.45, 0.1, 1]', '[0.78, 0.16, 0.62, 1]'],
        ['[0.3, 0.78, 1, 1]', '[0.46, 0.36, 1, 1]'],
        ['[0.75, 0.52, 0.99, 1]', '[0.93, 0.29, 0.6, 1]']];
    function leakColor(K, R, which) {
        var s = K(which ? 'Color B' : 'Color A');
        for (var i = LEAK_COLORS.length - 1; i >= 0; i--) { s = '(sfPa == ' + (i + 1) + ') ? ' + LEAK_COLORS[i][which] + ' : (' + s + ')'; }
        return 'var sfPa = ' + R('Palette') + ';\n' + s + ';';
    }
    creatorTool({
        id: 'lightLeak', title: 'Light Leak', prefix: 'Light Leak - ', top: true, atPlayhead: true,
        len: function (p) { return num(p.duration, 1.2); },
        controls: [
            ['palette', 'dd', 'Palette', dd('Warm|Sunset|Cool|Purple|Custom', 'warm|sunset|cool|purple|custom'), 'warm'],
            ['colorA', 'co', 'Color A', null, '#ffb347'],
            ['colorB', 'co', 'Color B', null, '#ff4f8b'],
            ['motion', 'dd', 'Motion', dd('Sweep Right|Sweep Left|Burst|Drift', 'ltr|rtl|burst|drift'), 'ltr'],
            ['intensity', 'sl', 'Intensity', rg(0, 100, '%', 1), 85],
            ['size', 'sl', 'Size', rg(10, 200, '%', 1), 70],
            ['flash', 'sl', 'Peak Flash', rg(0, 100, '%', 1), 25],
            ['duration', 'sl', 'Duration', rg(0.1, 10, 's', 0.05), 1.2]
        ],
        update: phDur
    }, makeSolid('SaaSFlow Light Leak', [0, 0, 0]), function (D) {
        var d = TOOLS.lightLeak, K = kx(d), R = kr(d), on = onX(d);
        try { D.blendingMode = BlendingMode.ADD; } catch (e0) {}
        var u = 'var sfU = clamp((time - inPoint) / Math.max(outPoint - inPoint, 0.01), 0, 1);\n';
        var ctr = [u, 'var sfW = thisComp.width, sfH = thisComp.height, sfMo = ' + R('Motion') + ', sfR = ' + K('Size') + ' / 100 * sfW * 0.5;',
            'var sfC1 = [sfW * (-0.25 + 1.5 * sfU), sfH * (0.35 + 0.1 * Math.sin(Math.PI * sfU))], sfC2 = [sfC1[0] + sfR * 0.55, sfC1[1] + sfR * 0.3];',
            'if (sfMo == 2) { sfC1 = [sfW - sfC1[0], sfC1[1]]; sfC2 = [sfC1[0] - sfR * 0.55, sfC1[1] + sfR * 0.3]; }',
            'if (sfMo == 3) { sfR = sfR * (0.3 + 1.2 * sfU); sfC1 = [sfW / 2, sfH / 2]; sfC2 = [sfW / 2 + sfR * 0.25, sfH / 2 + sfR * 0.2]; }',
            'if (sfMo == 4) { sfC1 = [sfW * (0.3 + 0.4 * sfU), sfH * 0.3]; sfC2 = [sfW * (0.72 - 0.3 * sfU), sfH * 0.66]; }'].join('\n') + '\n';
        // (adding an effect invalidates the references to the ones before it: wire each one first)
        var a = rigFx(D, d, 'ADBE Ramp', 'Leak A FX');
        wire(a, [[['ADBE Ramp-0001', 1], ctr + 'sfC1;'], [['ADBE Ramp-0003', 3], ctr + '[sfC1[0] + sfR, sfC1[1]];'],
            [['ADBE Ramp-0002', 2], leakColor(K, R, 0)], [['ADBE Ramp-0004', 4], [0, 0, 0, 1]], [['ADBE Ramp-0005', 5], 2], [['ADBE Ramp-0006', 6], 30]]);
        var b = rigFx(D, d, 'ADBE Ramp', 'Leak B FX');
        wire(b, [[['ADBE Ramp-0001', 1], ctr + 'sfC2;'], [['ADBE Ramp-0003', 3], ctr + '[sfC2[0] + sfR * 0.8, sfC2[1]];'],
            [['ADBE Ramp-0002', 2], leakColor(K, R, 1)], [['ADBE Ramp-0004', 4], [0, 0, 0, 1]], [['ADBE Ramp-0005', 5], 2], [['ADBE Ramp-0006', 6], 30],
            [['ADBE Ramp-0007', 7], 50]]);
        var env = u + 'var sfEv = (sfU < 0.35) ? sfU / 0.35 : (1 - sfU) / 0.65;\nsfEv = sfEv * sfEv * (3 - 2 * sfEv);\nif (!' + on + ') { sfEv = 0; }\n';
        var fl = rigFx(D, d, 'ADBE Brightness & Contrast 2', 'Flash FX');
        wire(fl, [[['ADBE Brightness & Contrast 2-0001', 1], env + 'clamp(' + K('Peak Flash') + ', 0, 100) * 1.5 * Math.pow(sfEv, 4);']]);
        setBlock(tr(D).property('ADBE Opacity'), 'lightLeak', 40, wrapFn(env, 'return 100 * clamp(' + K('Intensity') + ' / 100, 0, 1) * sfEv;'));
    });

    // ---------------- Flash Transition: white flash, dip to a colour, exposure burn or strobe ----------------
    creatorTool({
        id: 'flashTrans', title: 'Flash Transition', prefix: 'Flash - ', top: true, atPlayhead: true,
        len: function (p) { return num(p.duration, 0.8); },
        controls: [
            ['style', 'dd', 'Style', dd('White Flash|Dip to Color|Exposure Burn|Strobe', 'flash|dip|burn|strobe'), 'flash'],
            ['color', 'co', 'Color', null, '#ffffff'],
            ['intensity', 'sl', 'Intensity', rg(0, 100, '%', 1), 100],
            ['peak', 'sl', 'Peak At', rg(5, 95, '%', 1), 35],
            ['strobes', 'sl', 'Strobes', rg(1, 12, '', 1), 3],
            ['bloom', 'sl', 'Bloom', rg(0, 100, '%', 1), 40],
            ['duration', 'sl', 'Duration', rg(0.1, 5, 's', 0.05), 0.8]
        ],
        update: phDur
    }, makeAdjust('SaaSFlow Flash'), function (A) {
        var d = TOOLS.flashTrans, K = kx(d), R = kr(d), on = onX(d);
        var env = ['var sfU = clamp((time - inPoint) / Math.max(outPoint - inPoint, 0.01), 0, 1), sfSt = ' + R('Style') + ';',
            'var sfPk = clamp(' + K('Peak At') + ' / 100, 0.05, 0.95);',
            'function sfS(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }',
            'var sfK = (sfU < sfPk) ? sfS(sfU / sfPk) : sfS((1 - sfU) / (1 - sfPk));',
            'if (sfSt == 1 || sfSt == 3) { sfK = (sfU < sfPk) ? Math.pow(sfU / sfPk, 2) : Math.exp(-(sfU - sfPk) / (1 - sfPk) * 4) * sfS((1 - sfU) / 0.12); }',
            'if (sfSt == 2) { var sfHw = 0.12; sfK = (sfU < sfPk - sfHw) ? sfS(sfU / Math.max(sfPk - sfHw, 0.01)) : ((sfU > sfPk + sfHw) ? sfS((1 - sfU) / Math.max(1 - sfPk - sfHw, 0.01)) : 1); }',
            'if (sfSt == 4) { var sfNs = Math.max(Math.round(' + K('Strobes') + '), 1), sfQ = sfU * sfNs; sfK = (sfU < 1 && (sfQ - Math.floor(sfQ)) < 0.4) ? 1 - 0.5 * sfU : 0; }',
            'if (!' + on + ') { sfK = 0; }',
            'sfK = sfK * clamp(' + K('Intensity') + ' / 100, 0, 1);'].join('\n') + '\n';
        // the flash colour over the cut (see tintFx: a Fill at the flash amount blanked the frame around the peak)
        tintFx(A, d, 'Tint FX', K('Color'), '((sfSt == 3) ? 0.15 : 1) * sfK * 100', env);
        var ex = rigFx(A, d, 'ADBE Brightness & Contrast 2', 'Exposure FX');
        wire(ex, [[['ADBE Brightness & Contrast 2-0001', 1], env + '((sfSt == 3) ? 150 : 30) * sfK;']]);
        var gw = rigFx(A, d, 'ADBE Glo2', 'Bloom FX');
        // over the picture while it glows (glowOver): On Top the bloom stayed behind the opaque frame
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad(env, '80', 'clamp(' + K('Bloom') + ', 0, 100) / 100 * 2.5 * sfK')], [['ADBE Glo2-0004', 4], env + 'clamp(' + K('Bloom') + ', 0, 100) / 100 * 2.5 * sfK;'],
            [['ADBE Glo2-0005', 5], env + glowOver('clamp(' + K('Bloom') + ', 0, 100) / 100 * 2.5 * sfK')]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '50');
    });

    // ---------------- Blur Dissolve: the layer melts in or out through blur, glow, scale and fade ----------------
    layerTool({
        id: 'blurDissolve', title: 'Blur Dissolve', prefix: 'Blur Dissolve - ', stack: 73, motion: true, hasStart: true,
        controls: [
            ['type', 'dd', 'Blur', dd('Soft|Directional|Zoom|Spin', 'soft|dir|zoom|spin'), 'soft'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['amount', 'sl', 'Blur Amount', rg(0, 300, 'px', 0.5), 60],
            ['angle', 'sl', 'Angle', rg(-180, 180, 'deg', 1), 0],
            ['scale', 'sl', 'Scale From', rg(0, 300, '%', 1), 108],
            ['glow', 'sl', 'Glow', rg(0, 200, '%', 1), 40],
            ['fade', 'cb', 'Fade', null, true],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.7],
            ['easing', 'dd', 'Easing', EASE, 'smooth'],
            START_AT
        ]
    }, function (L) {
        var d = TOOLS.blurDissolve, K = kx(d), R = kr(d), on = onX(d);
        var k = phTrans(K, R) + '\nif (!' + on + ') { sfK = 0; }\nvar sfTy = ' + R('Blur') + ', sfAm = Math.max(' + K('Blur Amount') + ', 0) * sfK;\n';
        var gb = rigFx(L, d, 'ADBE Gaussian Blur 2', 'Soft FX');
        wire(gb, [[['ADBE Gaussian Blur 2-0001', 1], k + '(sfTy == 1) ? sfAm : 0;']]);
        var db = rigFx(L, d, 'ADBE Motion Blur', 'Directional FX');
        wire(db, [[['ADBE Motion Blur-0001', 1], K('Angle') + ' + 90;'], [['ADBE Motion Blur-0002', 2], k + '(sfTy == 2) ? sfAm * 1.5 : 0;']]);
        var rb = rigFx(L, d, 'ADBE Radial Blur', 'Zoom FX');
        wire(rb, [[['ADBE Radial Blur-0001', 1], k + '(sfTy >= 3) ? sfAm / ((sfTy == 4) ? 4 : 2) : 0;'],
            [['ADBE Radial Blur-0002', 2], fxSpace(L) + 'var sfR = sourceRectAtTime(time, false);\nsfFx([sfR.left + sfR.width / 2, sfR.top + sfR.height / 2]);'],
            [['ADBE Radial Blur-0003', 3], R('Blur') + ' == 4 ? 1 : 2;']]);
        var gw = rigFx(L, d, 'ADBE Glo2', 'Glow FX');
        // no radius at rest (no glow): with one it kept a dark outline round the layer, in any composite mode
        wire(gw, [[['ADBE Glo2-0003', 3], glowRad(k, 'Math.max(' + K('Blur Amount') + ', 0) * 1.5 * sfK', 'Math.max(' + K('Glow') + ', 0) * sfK')],
            [['ADBE Glo2-0004', 4], k + 'Math.max(' + K('Glow') + ', 0) / 100 * sfK;'], [['ADBE Glo2-0005', 5], GLOW_BEHIND]]);
        wirePct(gw, ['ADBE Glo2-0002', 2], '55');
        var cm = k + 'var sfMx = 1 + (' + K('Scale From') + ' / 100 - 1) * sfK, sfMy = sfMx, sfTh = 0, sfFx = 0.5, sfFy = 0.5;';
        buildPivotRig(L, 'blurDissolve', cm, true, false);
        setBlock(tr(L).property('ADBE Opacity'), 'blurDissolve', 40, wrapFn(k, 'return (' + K('Fade') + ' != 0) ? v * clamp(1 - sfK, 0, 1) : v;'));
    });

    // ---------------- Flip 3D: flip, swing like a door or fold down from an edge ----------------
    function flipCommon(d) {
        var K = kx(d), R = kr(d);
        return [phTrans(K, R), X_PIV3,
            'if (!' + onX(d) + ') { return v; }',
            'var sfSy = ' + R('Style') + ', sfSg = (' + K('Reverse') + ' != 0) ? -1 : 1;',
            'var sfAx = (sfSy == 2 || sfSy == 5 || sfSy == 6) ? 2 : 1, sfDs = (sfSy == 3 || sfSy == 6) ? -1 : 1;',
            'var sfTh = sfSg * sfDs * ' + K('Angle') + ' * sfK;',
            'var sfR = sourceRectAtTime(time, false), sfQx = sfR.left + sfR.width / 2, sfQy = sfR.top + sfR.height / 2;',
            'if (sfSy == 3) { sfQx = sfR.left; } else if (sfSy == 4) { sfQx = sfR.left + sfR.width; }',
            'else if (sfSy == 5) { sfQy = sfR.top; } else if (sfSy == 6) { sfQy = sfR.top + sfR.height; }',
            'var sfDx = 0, sfDy = 0, sfDz = ' + K('Push Back') + ' * sfK;'].join('\n');
    }
    layerTool({
        id: 'flip3d', title: 'Flip 3D', prefix: 'Flip 3D - ', motion: true, hasStart: true,
        controls: [
            ['style', 'dd', 'Style', dd('Flip Horizontal|Flip Vertical|Door Left|Door Right|Fold Top|Fold Bottom', 'flipY|flipX|doorL|doorR|foldT|foldB'), 'flipY'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['angle', 'sl', 'Angle', rg(-360, 360, 'deg', 1), 90],
            ['reverse', 'cb', 'Reverse', null, false],
            ['push', 'sl', 'Push Back', rg(-2000, 2000, 'px', 1), 0],
            ['fade', 'cb', 'Fade', null, true],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.8],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            START_AT
        ],
        cleanup: function (L) { undo3D(L, 'sfFlip3D'); }
    }, function (L) {
        make3D(L, 'sfFlip3D');
        var d = TOOLS.flip3d, K = kx(d), cm = flipCommon(d);
        setBlock(tr(L).property('ADBE Rotate Y'), 'flip3d', 45, wrapFn(cm, 'return (sfAx == 1) ? v + sfTh : v;'));
        setBlock(tr(L).property('ADBE Rotate X'), 'flip3d', 45, wrapFn(cm, 'return (sfAx == 2) ? v + sfTh : v;'));
        setBlock(tr(L).property('ADBE Anchor Point'), 'flip3d', 45, wrapFn(cm, 'return sfPiv3(v, [sfQx, sfQy, 0], sfAx, sfTh);'));
        phPos3(L, 'flip3d', 45, cm);
        setBlock(tr(L).property('ADBE Opacity'), 'flip3d', 45, wrapFn(cm, 'return (' + K('Fade') + ' != 0) ? v * clamp(1 - sfK, 0, 1) : v;'));
    });

    // ---------------- Cube Turn: the layers are the faces of a cube that turns from one to the next ----------------
    function cubeCommon(k, n) {
        var K = function (nm) { return cfx('Cube - ' + nm); };
        var R = function (nm) { return 'Math.round(' + cfx('Cube - ' + nm) + ')'; };
        return [X_EASE, X_PIV3, groupHead('Cube Turn', k, n),
            'var sfDi = ' + R('Direction') + ', sfAx = (sfDi <= 2) ? 1 : 2, sfSg = (sfDi == 1 || sfDi == 4) ? 1 : -1;',
            'var sfHo = Math.max(' + K('Hold') + ', 0), sfDu = Math.max(' + K('Turn Duration') + ', 0.05), sfEz = ' + R('Easing') + ', sfS = sfHo + sfDu;',
            'var sfLp = (' + K('Loop') + ' != 0), sfT = time - (sfC.inPoint + ' + K('Start') + ');',
            'if (sfLp && sfT > 0) { sfT = sfT - sfN * sfS * Math.floor(sfT / (sfN * sfS)); }',
            'var sfTi = sfI * sfS, sfTo = sfTi + sfHo, sfP = 0;',
            'if (sfI > 0 && sfT < sfTi - sfDu) { sfP = -1; }',
            'else if (sfI > 0 && sfT < sfTi) { sfP = -(1 - sfE(clamp((sfT - (sfTi - sfDu)) / sfDu, 0, 1), sfEz)); }',
            'else if (sfT >= sfTo && (sfI < sfN - 1 || sfLp)) { sfP = (sfT >= sfTo + sfDu) ? 1 : sfE(clamp((sfT - sfTo) / sfDu, 0, 1), sfEz); }',
            'if (sfLp && sfI == 0 && sfT >= sfN * sfS - sfDu) { sfP = -(1 - sfE(clamp((sfT - (sfN * sfS - sfDu)) / sfDu, 0, 1), sfEz)); }',
            'var sfTh = sfSg * 90 * sfP, sfAb = Math.abs(sfP);',
            'var sfR = sourceRectAtTime(time, false), sfSc = transform.scale.value;',
            'var sfSx = Math.abs(sfSc[0]) / 100, sfSy = Math.abs(sfSc[1]) / 100, sfSz = (sfSc.length > 2) ? Math.max(Math.abs(sfSc[2]) / 100, 0.0001) : 1;',
            'var sfHw = (sfAx == 1) ? sfR.width * sfSx / 2 : sfR.height * sfSy / 2;',
            'var sfQ = [sfR.left + sfR.width / 2, sfR.top + sfR.height / 2, sfHw / sfSz];',
            'var sfDx = 0, sfDy = 0, sfDz = clamp(' + K('Push Back') + ', 0, 200) / 100 * sfHw * Math.sin(Math.PI * Math.min(sfAb, 1));'].join('\n');
    }
    groupTool({
        id: 'cubeTurn', title: 'Cube Turn', prefix: 'Cube - ', motion: true, hasStart: true, memberFx: ['Shade FX'],
        controls: [
            ['direction', 'dd', 'Direction', dd('Left|Right|Up|Down', 'left|right|up|down'), 'left'],
            ['hold', 'sl', 'Hold', rg(0, 30, 's', 0.05), 1.5],
            ['duration', 'sl', 'Turn Duration', rg(0.05, 5, 's', 0.05), 0.9],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['push', 'sl', 'Push Back', rg(0, 200, '%', 1), 20],
            ['shade', 'sl', 'Shade', rg(0, 100, '%', 1), 40],
            ['loop', 'cb', 'Loop', null, false],
            ['start', 'sl', 'Start', null, 0]
        ],
        cleanMember: function (L) { undo3D(L, 'sfCube3D'); }
    }, function (L, k, n) {
        make3D(L, 'sfCube3D');
        var cm = cubeCommon(k, n);
        setBlock(tr(L).property('ADBE Rotate Y'), 'cubeTurn', 30, wrapFn(cm, 'return (sfAx == 1) ? v + sfTh : v;'));
        setBlock(tr(L).property('ADBE Rotate X'), 'cubeTurn', 30, wrapFn(cm, 'return (sfAx == 2) ? v + sfTh : v;'));
        setBlock(tr(L).property('ADBE Anchor Point'), 'cubeTurn', 30, wrapFn(cm, 'return sfPiv3(v, sfQ, sfAx, sfTh);'));
        phPos3(L, 'cubeTurn', 30, cm);
        setBlock(tr(L).property('ADBE Opacity'), 'cubeTurn', 30, wrapFn(cm, 'return (sfAb >= 0.999) ? 0 : v;'));
        removeFx(L, 'Cube - Shade FX');
        var sh = addFx(L, 'ADBE Brightness & Contrast 2', 'Cube - Shade FX');
        wire(sh, [[['ADBE Brightness & Contrast 2-0001', 1], fxCode(cm, 0, 'return -clamp(' + cfx('Cube - Shade') + ', 0, 100) * 1.2 * Math.abs(Math.sin(sfTh * Math.PI / 180));')]]);
    });

    // ---------------- Page Curl: a corner peels the layer away like paper (or lays it back down) ----------------
    // Which corner of the page CC Page Turn lifts for each value of its Controls menu (2 to 5), and whether it
    // follows a fold point past the page. Self check 12 found 5 lifting the bottom LEFT corner: since 2.0 the
    // tool had taken 5 for the bottom right, so the fold ran through the empty frame and the text stayed as it
    // was (self checks 10 to 12). Nothing we could read gives the menu's order, so After Effects shows it, once a
    // session: a white 64 px page, each value in turn with the fold point at the middle; the corner that goes is
    // the one that value lifts. Then the bottom right corner pulled to -32,-32, past the page's far corner: a page
    // that follows the point is gone at 24,24, one held at its edge folds along the diagonal and keeps that spot.
    // Self check 13 could not measure (Fold Radius takes 4 to 1000, and it was set to 1), so the tool took the
    // guess 4 for the bottom right; its pictures showed 4 lifting the TOP RIGHT corner (the fold cut the text's
    // top right along a line like \ and turned the letters about 90 degrees), followed to -868,2584, off the frame.
    // Self check 14 measured: a new CC Page Turn starts at 6, 1 and 2 follow Fold Direction (the Classic control,
    // and the line under it in the menu), 3 lifts the top left, 4 the top right, 5 the bottom left. It tried 1 to
    // 5 only, so the bottom right (6, the value a new one starts with: it curls that corner) went to the guess 2
    // and the page folded away whole. Every value is tried now, to the menu's end; the guess is what was seen
    var CURL_GUESS = { tl: 3, tr: 4, bl: 5, br: 6 }, CURL_SEEN = null, CURL_MAXV = 12;
    var CURL_SPOTS = [[5, 5], [59, 5], [5, 59], [59, 59]], CURL_NAMES = ['tl', 'tr', 'bl', 'br'];
    // alphas at the four corners (TL, TR, BL, BR) -> the one corner that went, or ''
    function curlPick(a) {
        var gone = '', i;
        if (!a || a.length < 4) { return ''; }
        for (i = 0; i < 4; i++) {
            if (typeof a[i] !== 'number' || isNaN(a[i])) { return ''; }
            if (a[i] < 0.25) {
                if (gone) { return ''; }
                gone = CURL_NAMES[i];
            } else if (a[i] < 0.75) { return ''; }
        }
        return gone;
    }
    // what the page showed: corner -> the value seen lifting it alone. The value a new CC Page Turn starts with
    // first (it curls the bottom right corner, and Fold Direction is locked in it: a corner of its own, not the
    // Classic control), then 2 to the menu's end, then 1. A value whose fold turned with Fold Direction is the
    // Classic control, whose fold the tool cannot place: never one. { map, n: corners found, used: value -> true }
    function curlSeen(m) {
        var g = {}, used = {}, n = 0, by = {}, order = [], i, k, r, rows = (m && m.rows) || [];
        for (i = 0; i < rows.length; i++) { by[rows[i][0]] = rows[i]; }
        if (m && typeof m.dflt === 'number') { order.push(m.dflt); }
        for (i = 2; i <= CURL_MAXV; i++) { order.push(i); }
        order.push(1);
        for (i = 0; i < order.length; i++) {
            r = by[order[i]];
            if (!r || r[2] === true) { continue; }
            k = curlPick(r[1]);
            if (k && !g[k] && !used[r[0]]) { g[k] = r[0]; used[r[0]] = true; n++; }
        }
        return { map: g, n: n, used: used };
    }
    // { map: corner -> Controls value (null unless the page showed all four), beyond: true (followed) / false
    // (held) / null, rows: [[value, alphas, turns with Fold Direction: true / false / null]], far: the alpha at
    // 24,24, dflt: the Controls value a new CC Page Turn starts with, err }
    function curlMeasure() {
        var out = { map: null, beyond: null, rows: [], far: null, dflt: null, err: '' }, c = null, V = null, v, n = 0;
        try {
            c = app.project.items.addComp('SaaSFlow Curl Corners', 64, 64, 1, 1, 30);
            var S = newShapeLayer(c, 'Curl Page');
            addShapeGroup(S, [], 'Page');
            addShapeItem(S, ['Page'], 'ADBE Vector Shape - Rect', 'Rect');
            addShapeItem(S, ['Page'], 'ADBE Vector Graphic - Fill', 'Fill');
            // found again each time: adding to a group leaves the objects found in it before invalid
            var item = function (nm) { return findByName(contentsAt(S, ['Page']), nm); };
            item('Rect').property('ADBE Vector Rect Size').setValue([64, 64]);
            item('Rect').property('ADBE Vector Rect Position').setValue([32, 32]);
            item('Fill').property('ADBE Vector Fill Color').setValue([1, 1, 1, 1]);
            fxGroup(S).addProperty('CC Page Turn');
            var par = function (mn, i, kind) { return fxParam(fxGroup(S).property(1), [mn, i], kind); };
            try { out.dflt = par('CC Page Turn-0001', 1, 'n').value; } catch (eD) {}
            // the curl as small as it goes (After Effects takes 4 to 1000), and the front and back drawn: neither
            // stops the measuring when it cannot be set
            var rad = par('CC Page Turn-0004', 4, 'n');
            try { rad.setValue(4); } catch (eR) { try { rad.setValue(rad.minValue); } catch (eR2) {} }
            try { par('CC Page Turn-0006', 6, 'n').setValue(1); } catch (eM) {}
            V = app.project.items.addComp('SaaSFlow Curl View', 64, 64, 1, 1, 30);
            var VL = V.layers.add(c);
            VL.name = 'Curl Page';
            var N = V.layers.addNull();
            N.property('ADBE Effect Parade').addProperty('ADBE Color Control');
            // alphas at the given spots (up to four), read by After Effects from the turned page
            var look = function (spots) {
                var P = N.property('ADBE Effect Parade').property(1).property(1), code = [], r;
                for (var j = 0; j < 4; j++) {
                    var p = spots[Math.min(j, spots.length - 1)];
                    code.push('L.sampleImage([' + p[0] + ', ' + p[1] + '], [3, 3], true, 0)[3]');
                }
                // a new expression each time (sfN), so After Effects reads the page again and keeps nothing it read
                P.expression = 'var sfN = ' + (++n) + ', L = thisComp.layer("Curl Page");\n[' + code.join(', ') + '];';
                r = P.valueAtTime(0, false);
                var er = '';
                try { er = String(P.expressionError || ''); } catch (e0) {}
                if (er) { throw new Error(er); }
                return [r[0], r[1], r[2], r[3]];
            };
            var dir = null, d0 = 0;
            try { dir = par('CC Page Turn-0003', 3, 'n'); d0 = dir.value; } catch (eF) { dir = null; }
            // every value of the menu, and past its end (After Effects refuses those): a value refused, or one
            // that does not stay (a line between the menu's items, say), is passed over
            for (v = 1; v <= CURL_MAXV; v++) {
                var ctl = par('CC Page Turn-0001', 1, 'n'), got = v;
                if (v === 1) { ctl.setValue(v); } else { try { ctl.setValue(v); } catch (eV) { continue; } }
                try { got = ctl.value; } catch (eV2) {}
                if (got !== v) { continue; }
                par('CC Page Turn-0002', 2, 'p').setValue([32, 32]);
                var a = look(CURL_SPOTS), turns = null;
                // Fold Direction turned half round: the Classic control's fold goes elsewhere, a corner's stays
                if (dir) {
                    var turned = false;
                    try { dir.setValue(d0 + 180); turned = true; } catch (eT) {}
                    if (turned) {
                        var b = look(CURL_SPOTS);
                        turns = false;
                        for (var q = 0; q < 4; q++) { if (!(Math.abs(b[q] - a[q]) <= 0.5)) { turns = true; } }
                        try { dir.setValue(d0); } catch (eT2) {}
                    }
                }
                out.rows.push([v, a, turns]);
            }
            var seen = curlSeen(out);
            if (seen.n === 4) { out.map = seen.map; }
            if (out.map) {
                par('CC Page Turn-0001', 1, 'n').setValue(out.map.br);
                par('CC Page Turn-0002', 2, 'p').setValue([-32, -32]);
                out.far = look([[24, 24]])[0];
                out.beyond = (out.far < 0.25) ? true : ((out.far > 0.75) ? false : null);
            }
        } catch (e) { out.err = String(e); }
        try { if (V) { V.remove(); } } catch (e1) {}
        try { if (c) { c.remove(); } } catch (e2) {}
        return out;
    }
    // the map when the page did not show all four corners: those it showed; the bottom right, if not among them,
    // the value a new CC Page Turn starts with (when read, and not seen lifting another corner or following Fold
    // Direction); the rest the guess, or the values left, never one seen following Fold Direction. { map, how:
    // corner -> 'seen' / 'default' / 'guess' }
    function curlGuess(m) {
        var s = curlSeen(m), g = s.map, used = s.used, how = {}, i, k, v, d = m ? m.dflt : null, top = 6;
        var order = ['br', 'tl', 'tr', 'bl'], rows = (m && m.rows) || [];
        // a value seen following Fold Direction is the Classic control: no corner's
        for (i = 0; i < rows.length; i++) { if (rows[i][2] === true) { used[rows[i][0]] = true; } if (rows[i][0] > top) { top = rows[i][0]; } }
        for (i = 0; i < 4; i++) { if (g[order[i]]) { how[order[i]] = 'seen'; } }
        if (!g.br && typeof d === 'number' && d >= 1 && d <= CURL_MAXV && d === Math.round(d) && !used[d]) {
            g.br = d; how.br = 'default'; used[d] = true;
        }
        for (i = 0; i < 4; i++) {
            k = order[i];
            if (!g[k] && !used[CURL_GUESS[k]]) { g[k] = CURL_GUESS[k]; how[k] = 'guess'; used[g[k]] = true; }
        }
        for (i = 0; i < 4; i++) {
            k = order[i];
            for (v = 2; !g[k] && v <= top; v++) { if (!used[v]) { g[k] = v; how[k] = 'guess'; used[v] = true; } }
        }
        return { map: g, how: how };
    }
    // the map Page Curl uses (measured once a session, else what curlGuess makes of it)
    function curlKeep(m) {
        if (m && m.map) {
            CURL_SEEN = { map: m.map, beyond: m.beyond !== false, measured: true, far: m.far };
        } else {
            var q = curlGuess(m);
            CURL_SEEN = { map: q.map, how: q.how, beyond: true, measured: false, far: null, err: m ? m.err : '' };
        }
        return CURL_SEEN;
    }
    function curlCorners() {
        if (CURL_SEEN) { return CURL_SEEN; }
        var m = null;
        try { m = curlMeasure(); } catch (e) { m = null; }
        return curlKeep(m);
    }

    layerTool({
        id: 'pageCurl', title: 'Page Curl', prefix: 'Page Curl - ', stack: 74, hasStart: true,
        controls: [
            ['corner', 'dd', 'Corner', dd('Bottom Right|Bottom Left|Top Right|Top Left', 'br|bl|tr|tl'), 'br'],
            ['mode', 'dd', 'Mode', MODE, 'out'],
            ['radius', 'sl', 'Curl Radius', rg(1, 500, 'px', 1), 60],
            ['arc', 'sl', 'Arc', rg(-50, 50, '%', 1), 12],
            ['backOpacity', 'sl', 'Back Opacity', rg(0, 100, '%', 1), 80],
            ['paper', 'co', 'Paper Color', null, '#f5f3ff'],
            ['light', 'sl', 'Light Direction', rg(-180, 180, 'deg', 1), -45],
            ['duration', 'sl', 'Duration', rg(0.1, 6, 's', 0.05), 1.2],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            START_AT
        ]
    }, function (L) {
        var d = TOOLS.pageCurl, K = kx(d), R = kr(d), on = onX(d), cm = curlCorners();
        // a page held at its edge (measured): a text or shape layer is moved onto the frame's corner for the
        // turn, as 2.1.3 did, so the fold point stays on the page
        var mv = isVectorLayer(L) && !cm.beyond;
        var k = phTrans(K, R) + '\nif (!' + on + ') { sfK = 0; }\n';
        // in the effect's space: the layer's corner (sfC), the corner across from it (sfO) and the way the corner
        // goes (sfDx, sfDy: twice across the layer at the end, bent sideways by Arc). The page CC Page Turn folds
        // is the effect's whole area: for a text or shape layer the comp's frame, for any other layer the layer.
        // Its corner on the same side (sfB) is the one lifted, to the point that makes the fold the line half way
        // between the layer's corner and where it goes (sfP: sfB mirrored across that line). The back of the page
        // is the layer's own picture, where the layer is: with no move the two agree (2.1.3 moved the text onto
        // the frame's corner, and the back showed the letters mirrored at their old place)
        var geo = fxSpace(L) + k + ['var sfR = sourceRectAtTime(time, false), sfCo = ' + R('Corner') + ';',
            'var sfX0 = sfR.left, sfX1 = sfR.left + sfR.width, sfY0 = sfR.top, sfY1 = sfR.top + sfR.height;',
            'var sfCx = (sfCo == 1 || sfCo == 3) ? sfX1 : sfX0, sfCy = (sfCo <= 2) ? sfY1 : sfY0;',
            'var sfVx = (sfX0 + sfX1 - sfCx) - sfCx, sfVy = (sfY0 + sfY1 - sfCy) - sfCy, sfLf = ' + K('Arc') + ' / 100 * Math.sin(Math.PI * sfK);',
            'var sfC = sfFx([sfCx, sfCy]), sfO = sfFx([sfCx + sfVx, sfCy + sfVy]);',
            'var sfF = sfFx([sfCx + sfVx * 2 * sfK - sfVy * sfLf, sfCy + sfVy * 2 * sfK + sfVx * sfLf]);',
            // never outwards: a fold point pulled away from the page folds nothing (self check 12, -600,400)
            'var sfDx = sfF[0] - sfC[0], sfDy = sfF[1] - sfC[1];',
            'if (sfDx * (sfO[0] - sfC[0]) < 0) { sfDx = 0; }',
            'if (sfDy * (sfO[1] - sfC[1]) < 0) { sfDy = 0; }',
            'var sfBx = (sfC[0] >= sfO[0]) ? 1 : 0, sfBy = (sfC[1] >= sfO[1]) ? 1 : 0, sfB = [sfBx * sfBuf[0], sfBy * sfBuf[1]];',
            // moved (a page held at its edge): the layer's corner onto the page's, smaller when the layer is more
            // than half the frame, so the whole turn stays inside it
            'var sfMv = ' + (mv ? '(sfK > 0.0001 && sfK < 0.9999)' : 'false') + ', sfS = 1, sfT = [sfC[0], sfC[1]];',
            'if (sfMv) {',
            '  sfS = Math.min(1, (sfBuf[0] - 4) / Math.max(2 * Math.abs(sfO[0] - sfC[0]), 1), (sfBuf[1] - 4) / Math.max(2 * Math.abs(sfO[1] - sfC[1]), 1));',
            '  sfT = (sfS >= 1) ? [sfC[0] + Math.round(sfB[0] - sfC[0]), sfC[1] + Math.round(sfB[1] - sfC[1])] : [sfB[0], sfB[1]];',
            '}',
            'var sfP = [sfB[0], sfB[1]], sfNl = Math.sqrt(sfDx * sfDx + sfDy * sfDy);',
            'if (sfNl > 0.01) {',
            '  var sfNx = sfDx / sfNl, sfNy = sfDy / sfNl;',
            '  var sfDd = (sfB[0] - sfT[0] - sfDx * sfS / 2) * sfNx + (sfB[1] - sfT[1] - sfDy * sfS / 2) * sfNy;',
            '  sfP = [sfB[0] - 2 * sfDd * sfNx, sfB[1] - 2 * sfDd * sfNy];',
            '}',
            mv ? 'sfP = [clamp(sfP[0], 0, sfBuf[0]), clamp(sfP[1], 0, sfBuf[1])];' : '', ''].join('\n');
        var M = cm.map;
        // the move and the move back: no motion blur of their own (they jump when the turn starts and ends)
        var mover = function (nm, anchor, pos, scale) {
            wire(rigFx(L, d, 'ADBE Geometry2', nm), [
                [['ADBE Geometry2-0001', 1], geo + anchor],
                [['ADBE Geometry2-0002', 2], geo + pos],
                [['ADBE Geometry2-0011', 3], 1],
                [['ADBE Geometry2-0003', 4], geo + scale],
                [['ADBE Geometry2-0009', 10], 0],
                [['ADBE Geometry2-0010', 11], 0]
            ]);
        };
        if (mv) { mover('Move FX', 'sfC;', 'sfT;', '100 * sfS;'); }
        var e = rigFx(L, d, 'CC Page Turn', 'Curl FX');
        wire(e, [
            [['CC Page Turn-0001', 1], geo + '(sfBx == 1) ? ((sfBy == 1) ? ' + M.br + ' : ' + M.tr + ') : ((sfBy == 1) ? ' + M.bl + ' : ' + M.tl + ');'],
            [['CC Page Turn-0002', 2], geo + 'sfP;'],
            [['CC Page Turn-0004', 4], geo + 'Math.max(' + K('Curl Radius') + ', 1) * sfFk * sfS;'],
            [['CC Page Turn-0005', 5], K('Light Direction') + ';'],
            [['CC Page Turn-0006', 6], 1],
            [['CC Page Turn-0009', 9], K('Paper Color') + ';']
        ]);
        wirePct(e, ['CC Page Turn-0008', 8], 'clamp(' + K('Back Opacity') + ', 0, 100)');
        // moved, the layer's own picture would be at the wrong place: the back is the paper alone
        if (mv) {
            var bp = fxParam(e, ['CC Page Turn-0007', 7], 'l');
            try { if (bp) { bp.setValue(0); } } catch (e0) {}
            mover('Back FX', 'sfT;', 'sfC;', '100 / sfS;');
        }
        setBlock(tr(L).property('ADBE Opacity'), 'pageCurl', 40, wrapFn(k, 'return (sfK >= 0.999) ? 0 : v;'));
    });
