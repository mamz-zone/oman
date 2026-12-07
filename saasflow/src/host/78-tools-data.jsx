    // ==================================================================
    // DATA: charts (bars, donut or pie, line) and infographics (gauge, steps, pictogram). Every value is a
    // slider on the chart's layer, so it can be typed, keyframed or linked; labels are text layers parented
    // to the chart.
    // ==================================================================

    var UNIT = dd('None|%|$|k|M', 'none|pct|usd|k|m');
    // sfFmt(value, decimals, unit index): the number as the label shows it
    var X_FMT = 'function sfFmt(v, d, u) { var s = v.toFixed(clamp(Math.round(d), 0, 3)); if (u == 2) { return s + "%"; } if (u == 3) { return "$" + s; } if (u == 4) { return s + "k"; } if (u == 5) { return s + "M"; } return s; }';
    function valueList(K, n) { var a = []; for (var i = 1; i <= n; i++) { a.push(K('Value ' + i)); } return '[' + a.join(', ') + ']'; }
    function valueControls(vals) {
        var out = [];
        for (var i = 0; i < vals.length; i++) { out.push(['v' + (i + 1), 'sl', 'Value ' + (i + 1), rg(-100000, 100000, '', 0.1), vals[i]]); }
        return out;
    }
    // a chart label: a text layer parented to the chart, its own name, marked tag
    function chartLabel(c, S, tag, name) {
        var L = genText(c, S, tag, '0', 'c');
        L.name = S.name + ' ' + name;
        return L;
    }
    // horizontal grid lines over a W x H plot (or vertical ones for a horizontal chart): a repeated rule
    function chartGrid(S, K, R, horiz) {
        var g = 'var sfW = Math.max(' + K('Width') + ', 1), sfH = Math.max(' + K('Height') + ', 1), sfG = Math.max(Math.round(' + K('Grid Lines') + '), 0), sfHz = ' + (horiz ? '(' + R('Orientation') + ' == 2)' : 'false') + ';\n';
        addShapeGroup(S, [], 'Grid');
        gRect(S, ['Grid'], 'Grid Line', g + 'sfHz ? [1.5, sfH] : [sfW, 1.5];', g + 'sfHz ? [-sfW / 2 + sfW / Math.max(sfG, 1), 0] : [0, sfH / 2 - sfH / Math.max(sfG, 1)];');
        gFill(S, ['Grid'], 'Grid Fill', K('Grid Color') + ';');
        gRepeat(S, ['Grid'], 'Lines', g + 'sfG;', g + 'sfHz ? [sfW / Math.max(sfG, 1), 0] : [0, -sfH / Math.max(sfG, 1)];');
        gExpr(S, ['Grid'], 'ADBE Vector Group Opacity', g + '(sfG > 0) ? 30 : 0;');
    }

    // ---------------- Bar Chart: bars that grow one after another, with value labels that count up ----------------
    var BAR_MAX = 8;
    function barCode(d, i, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE, X_MIX, X_FMT,
            'var sfN = clamp(Math.round(' + K('Bars') + '), 1, ' + BAR_MAX + '), sfI = ' + i + ', sfVs = ' + valueList(K, BAR_MAX) + ';',
            'var sfMx = ' + K('Max') + ';',
            'if (sfMx <= 0) { sfMx = 0; for (var j = 0; j < sfN; j++) { sfMx = Math.max(sfMx, sfVs[j]); } }',
            'sfMx = Math.max(sfMx, 0.0001);',
            'var sfW = Math.max(' + K('Width') + ', 1), sfH = Math.max(' + K('Height') + ', 1), sfHz = (' + R('Orientation') + ' == 2);',
            'var sfSlot = (sfHz ? sfH : sfW) / sfN, sfBw = sfSlot * (1 - clamp(' + K('Gap') + ', 0, 90) / 100);',
            'var sfT = ' + uiTime(d, px) + ' - sfI * Math.max(' + K('Stagger') + ', 0);',
            'var sfK = sfE(clamp(sfT / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + ');',
            'if (!' + onX(d, px) + ') { sfK = 1; }',
            'var sfV = (sfI < sfN) ? sfVs[sfI] : 0, sfL = Math.max((sfHz ? sfW : sfH) * clamp(sfV / sfMx, 0, 1.5) * sfK, 0);',
            'var sfC = -(sfHz ? sfH : sfW) / 2 + sfSlot * (sfI + 0.5);'].join('\n') + '\n';
    }
    function barLabels(c, S) {
        var d = TOOLS.barChart, v = readControls(S, d), i;
        removeHelpers(c, S, 'barLabel');
        if (!isOn(v.labels)) { return; }
        var n = Math.max(1, Math.min(BAR_MAX, Math.round(num(v.bars, 5))));
        for (i = 0; i < n; i++) {
            var L = chartLabel(c, S, 'barLabel', 'Label ' + (i + 1)), g = barCode(d, i, 'parent.'), K = kx(d, 'parent.'), R = kr(d, 'parent.');
            setExpr(sourceTextProp(L), g + 'sfFmt(sfV * clamp(sfK, 0, 1), ' + K('Decimals') + ', ' + R('Unit') + ');');
            setExpr(tr(L).property('ADBE Scale'), 'var sfS = ' + K('Label Size') + ';\n[sfS, sfS];');
            setExpr(tr(L).property('ADBE Position'), g + 'var sfR = sourceRectAtTime(time, false), sfKs = ' + K('Label Size') + ' / 100;\n' +
                'sfHz ? [-sfW / 2 + sfL + 14 + sfR.width * sfKs / 2, sfC - (sfR.top + sfR.height / 2) * sfKs] : [sfC, sfH / 2 - sfL - 12 - (sfR.top + sfR.height) * sfKs];');
            setExpr(tr(L).property('ADBE Opacity'), g + '(sfI < sfN && ' + K('Value Labels') + ' != 0) ? 100 * clamp(sfK * 3, 0, 1) : 0;');
        }
    }
    creatorTool({
        id: 'barChart', title: 'Bar Chart', prefix: 'Bar Chart - ', helpers: ['barLabel'],
        controls: [['bars', 'sl', 'Bars', rg(1, BAR_MAX, '', 1), 5]].concat(valueControls([42, 68, 55, 90, 74, 60, 35, 80]), [
            ['max', 'sl', 'Max', rg(0, 100000, '', 1), 0],
            ['orient', 'dd', 'Orientation', dd('Vertical|Horizontal', 'v|h'), 'v'],
            ['width', 'sl', 'Width', rg(20, 4000, 'px', 1), 900],
            ['height', 'sl', 'Height', rg(20, 3000, 'px', 1), 440],
            ['gap', 'sl', 'Gap', rg(0, 90, '%', 1), 30],
            ['roundness', 'sl', 'Roundness', rg(0, 300, 'px', 0.5), 10],
            ['color1', 'co', 'Color 1', null, '#7c3aed'],
            ['color2', 'co', 'Color 2', null, '#f0abfc'],
            ['track', 'cb', 'Track', null, false],
            ['trackColor', 'co', 'Track Color', null, '#2a2338'],
            ['gridLines', 'sl', 'Grid Lines', rg(0, 12, '', 1), 4],
            ['gridColor', 'co', 'Grid Color', null, '#a78bfa'],
            ['baseline', 'cb', 'Baseline', null, true],
            ['labels', 'cb', 'Value Labels', null, true],
            ['labelSize', 'sl', 'Label Size', rg(6, 300, 'px', 1), 30],
            ['decimals', 'sl', 'Decimals', rg(0, 3, '', 1), 0],
            ['unit', 'dd', 'Unit', UNIT, 'none'],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 5, 's', 0.05), 0.9],
            ['stagger', 'sl', 'Stagger', rg(0, 2, 's', 0.01), 0.08],
            UI_START]),
        // labels follow the number of bars
        update: function (S, q, ctx) { if (q.hasOwnProperty('bars') || q.hasOwnProperty('labels')) { barLabels(ctx.comp, S); } }
    }, genShape('SaaSFlow Bar Chart', 'barChart'), function (S, p, ctx) {
        var d = TOOLS.barChart, K = kx(d), R = kr(d), i;
        var bl = 'var sfW = Math.max(' + K('Width') + ', 1), sfH = Math.max(' + K('Height') + ', 1), sfHz = (' + R('Orientation') + ' == 2);\n';
        addShapeGroup(S, [], 'Baseline');
        gRect(S, ['Baseline'], 'Baseline Rule', bl + 'sfHz ? [3, sfH + 24] : [sfW + 24, 3];', bl + 'sfHz ? [-sfW / 2, 0] : [0, sfH / 2];');
        gFill(S, ['Baseline'], 'Baseline Fill', K('Grid Color') + ';');
        gExpr(S, ['Baseline'], 'ADBE Vector Group Opacity', '(' + K('Baseline') + ' != 0) ? 70 : 0;');
        for (i = 0; i < BAR_MAX; i++) {
            var nm = 'Bar ' + (i + 1), g = barCode(d, i, '');
            addShapeGroup(S, [], nm);
            gRect(S, [nm], 'Bar Shape', g + 'sfHz ? [sfL, sfBw] : [sfBw, sfL];', g + 'sfHz ? [-sfW / 2 + sfL / 2, sfC] : [sfC, sfH / 2 - sfL / 2];',
                g + 'Math.min(Math.max(' + K('Roundness') + ', 0), sfBw / 2, sfL / 2);');
            gFill(S, [nm], 'Bar Fill', g + 'sfMix(' + K('Color 1') + ', ' + K('Color 2') + ', (sfN > 1) ? sfI / (sfN - 1) : 0);');
            addShapeGroup(S, [nm], 'Track');
            gRect(S, [nm, 'Track'], 'Track Shape', g + 'sfHz ? [sfW, sfBw] : [sfBw, sfH];', g + 'sfHz ? [0, sfC] : [sfC, 0];', g + 'Math.min(Math.max(' + K('Roundness') + ', 0), sfBw / 2);');
            gFill(S, [nm, 'Track'], 'Track Fill', K('Track Color') + ';');
            gExpr(S, [nm, 'Track'], 'ADBE Vector Group Opacity', '(' + K('Track') + ' != 0) ? 100 : 0;');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + '(sfI < sfN) ? 100 : 0;');
        }
        chartGrid(S, K, R, true);
        barLabels(ctx.comp, S);
    });

    // ---------------- Donut / Pie Chart: slices that sweep round, with the share in the middle ----------------
    var SLICE_MAX = 6, SLICE_COLORS = ['#7c3aed', '#a855f7', '#ec4899', '#f59e0b', '#22d3ee', '#10b981'];
    function donutCode(d, i, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE, X_FMT,
            'var sfN = clamp(Math.round(' + K('Slices') + '), 1, ' + SLICE_MAX + '), sfI = ' + i + ', sfVs = ' + valueList(K, SLICE_MAX) + ';',
            'var sfTot = 0, sfA = 0;',
            'for (var j = 0; j < sfN; j++) { var vj = Math.max(sfVs[j], 0); if (j < sfI) { sfA += vj; } sfTot += vj; }',
            'sfTot = Math.max(sfTot, 0.0001);',
            'var sfA0 = sfA / sfTot, sfB0 = sfA0 + ((sfI < sfN) ? Math.max(sfVs[sfI], 0) : 0) / sfTot;',
            'var sfU = clamp(' + uiTime(d, px) + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1), sfZ = ' + R('Easing') + ', sfGr = ' + R('Animation') + ';',
            'if (!' + onX(d, px) + ') { sfU = 1; }',
            'var sfK = clamp(sfE(sfU, sfZ), 0, 1), sfEnd = sfB0, sfSc = 100;',
            'if (sfGr == 1) { sfEnd = Math.min(sfB0, sfK); }',
            'if (sfGr == 2) { sfEnd = sfA0 + (sfB0 - sfA0) * clamp(sfE(clamp(sfU * sfN - sfI, 0, 1), sfZ), 0, 1); }',
            'if (sfGr == 3) { sfSc = 100 * sfE(clamp((sfU * (sfN + 1) - sfI) / 2, 0, 1), 3); }',
            'var sfGp = (sfN > 1) ? clamp(' + K('Gap') + ', 0, 30) / 360 / 2 : 0;'].join('\n') + '\n';
    }
    function donutCaps(S, p) {
        if (!p.hasOwnProperty('round')) { return; }
        for (var i = 0; i < SLICE_MAX; i++) { gCap(S, ['Slice ' + (i + 1)], 'Slice Stroke', isOn(p.round) ? 2 : 1); }
    }
    creatorTool({
        id: 'donutChart', title: 'Donut Chart', prefix: 'Donut - ', helpers: ['donutLabel'],
        controls: [['slices', 'sl', 'Slices', rg(1, SLICE_MAX, '', 1), 4]].concat(valueControls([40, 25, 20, 15, 10, 5]), [
            ['style', 'dd', 'Style', dd('Donut|Pie', 'donut|pie'), 'donut'],
            ['size', 'sl', 'Size', rg(20, 3000, 'px', 1), 420],
            ['thickness', 'sl', 'Thickness', rg(1, 1000, 'px', 0.5), 70],
            ['gap', 'sl', 'Gap', rg(0, 30, 'deg', 0.1), 2],
            ['rotation', 'sl', 'Start Angle', rg(-360, 360, 'deg', 1), 0],
            ['c1', 'co', 'Color 1', null, SLICE_COLORS[0]], ['c2', 'co', 'Color 2', null, SLICE_COLORS[1]], ['c3', 'co', 'Color 3', null, SLICE_COLORS[2]],
            ['c4', 'co', 'Color 4', null, SLICE_COLORS[3]], ['c5', 'co', 'Color 5', null, SLICE_COLORS[4]], ['c6', 'co', 'Color 6', null, SLICE_COLORS[5]],
            ['round', 'cb', 'Round Ends', null, false],
            ['track', 'cb', 'Track', null, true],
            ['trackColor', 'co', 'Track Color', null, '#2a2338'],
            ['center', 'dd', 'Center Label', dd('None|First Share|Total', 'none|first|total'), 'first'],
            ['labelSize', 'sl', 'Label Size', rg(6, 400, 'px', 1), 80],
            ['decimals', 'sl', 'Decimals', rg(0, 3, '', 1), 0],
            ['unit', 'dd', 'Unit', UNIT, 'none'],
            ['grow', 'dd', 'Animation', dd('Sweep|One By One|Pop', 'sweep|seq|pop'), 'sweep'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 6, 's', 0.05), 1.4],
            UI_START]),
        update: donutCaps
    }, genShape('SaaSFlow Donut Chart', 'donutChart'), function (S, p, ctx) {
        var d = TOOLS.donutChart, K = kx(d), R = kr(d), i, cap = isOn(p.round) ? 2 : 1;
        // a pie is a donut whose ring is as thick as its radius
        var geo = 'var sfSz = Math.max(' + K('Size') + ', 1), sfPie = (' + R('Style') + ' == 2), sfTh = sfPie ? sfSz / 2 : clamp(' + K('Thickness') + ', 0.5, sfSz / 2), sfDm = sfSz - sfTh;\n';
        for (i = 0; i < SLICE_MAX; i++) {
            var nm = 'Slice ' + (i + 1), g = donutCode(d, i, '');
            addShapeGroup(S, [], nm);
            gEllipse(S, [nm], 'Slice Path', geo + '[sfDm, sfDm];');
            gTrim(S, [nm], 'Slice Trim', g + 'clamp((sfA0 + sfGp) * 100, 0, 100);', g + 'clamp(Math.max(sfA0 + sfGp, sfEnd - sfGp) * 100, 0, 100);', K('Start Angle') + ';');
            gStroke(S, [nm], 'Slice Stroke', K('Color ' + (i + 1)) + ';', geo + 'sfTh;', null, cap);
            gExpr(S, [nm], 'ADBE Vector Scale', g + '[sfSc, sfSc];');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', g + '(sfI < sfN && sfEnd - sfGp > sfA0 + sfGp + 0.0001) ? 100 : 0;');
        }
        addShapeGroup(S, [], 'Track');
        gEllipse(S, ['Track'], 'Track Path', geo + '[sfDm, sfDm];');
        gStroke(S, ['Track'], 'Track Stroke', K('Track Color') + ';', geo + 'sfTh;', null, 1);
        gExpr(S, ['Track'], 'ADBE Vector Group Opacity', '(' + K('Track') + ' != 0) ? 100 : 0;');
        // the middle: the first slice's share or the total, counting up with the sweep
        var L = chartLabel(ctx.comp, S, 'donutLabel', 'Label'), g2 = donutCode(d, 0, 'parent.'), KP = kx(d, 'parent.'), RP = kr(d, 'parent.');
        setExpr(sourceTextProp(L), g2 + 'var sfKl = (sfGr == 1) ? sfK : sfU;\n(' + RP('Center Label') + ' == 3) ? sfFmt(sfTot * sfKl, ' + KP('Decimals') + ', ' + RP('Unit') + ') : sfFmt(100 * (sfB0 - sfA0) * sfKl, ' + KP('Decimals') + ', 2);');
        setExpr(tr(L).property('ADBE Scale'), 'var sfS = ' + KP('Label Size') + ';\n[sfS, sfS];');
        setExpr(tr(L).property('ADBE Position'), 'var sfR = sourceRectAtTime(time, false), sfKs = ' + KP('Label Size') + ' / 100;\n[0, -(sfR.top + sfR.height / 2) * sfKs];');
        setExpr(tr(L).property('ADBE Opacity'), g2 + '(' + RP('Center Label') + ' != 1) ? 100 * clamp(sfU * 3, 0, 1) : 0;');
    });

    // ---------------- Line Chart: a line that draws across its points, an area under it and dots that pop ----------------
    var PT_MAX = 10;
    function lineCode(d, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE,
            'var sfN = clamp(Math.round(' + K('Points') + '), 2, ' + PT_MAX + '), sfVs = ' + valueList(K, PT_MAX) + ';',
            'var sfMn = ' + K('Min') + ', sfMx = ' + K('Max') + ';',
            'if (sfMx <= sfMn) { sfMx = sfMn; for (var j = 0; j < sfN; j++) { sfMx = Math.max(sfMx, sfVs[j]); } }',
            'if (sfMx - sfMn < 0.000001) { sfMx = sfMn + 1; }',
            'var sfW = Math.max(' + K('Width') + ', 1), sfH = Math.max(' + K('Height') + ', 1), sfSm = (' + K('Smooth') + ' != 0) ? 1 : 0;',
            'function sfPt(j) { j = clamp(j, 0, sfN - 1); return [-sfW / 2 + sfW * j / (sfN - 1), sfH / 2 - sfH * clamp((sfVs[j] - sfMn) / (sfMx - sfMn), -0.25, 1.25)]; }',
            'function sfTg(j) { var a = sfPt(j - 1), b = sfPt(j + 1); return [(b[0] - a[0]) / ((j == 0 || j == sfN - 1) ? 3 : 6) * sfSm, (b[1] - a[1]) / ((j == 0 || j == sfN - 1) ? 3 : 6) * sfSm]; }',
            'var sfK = clamp(sfE(clamp(' + uiTime(d, px) + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + '), 0, 1);',
            'if (!' + onX(d, px) + ') { sfK = 1; }',
            'var sfXc = -sfW / 2 + sfW * sfK;',
            // the line up to sfXc: whole segments, then the last one split where it crosses sfXc (de Casteljau)
            'function sfLq(a, b, q) { return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }',
            'var sfP = [], sfIn = [], sfOut = [], sfHead = sfPt(0);',
            'for (var i = 0; i < sfN; i++) {',
            '  var p = sfPt(i), t = sfTg(i);',
            '  if (i == 0 || p[0] <= sfXc + 0.0001) { sfP.push(p); sfIn.push([-t[0], -t[1]]); sfOut.push([t[0], t[1]]); sfHead = p; continue; }',
            '  var p0 = sfPt(i - 1), q = clamp((sfXc - p0[0]) / Math.max(p[0] - p0[0], 0.0001), 0, 1);',
            '  if (q <= 0.0001) { sfOut[sfOut.length - 1] = [0, 0]; break; }',
            '  var t0 = sfTg(i - 1), c1 = [p0[0] + t0[0], p0[1] + t0[1]], c2 = [p[0] - t[0], p[1] - t[1]];',
            '  var A = sfLq(p0, c1, q), B = sfLq(c1, c2, q), C = sfLq(c2, p, q), D = sfLq(A, B, q), E2 = sfLq(B, C, q), F = sfLq(D, E2, q);',
            '  sfOut[sfOut.length - 1] = [A[0] - p0[0], A[1] - p0[1]];',
            '  sfP.push(F); sfIn.push([D[0] - F[0], D[1] - F[1]]); sfOut.push([0, 0]); sfHead = F;',
            '  break;',
            '}'].join('\n') + '\n';
    }
    creatorTool({
        id: 'lineChart', title: 'Line Chart', prefix: 'Line Chart - ',
        controls: [['points', 'sl', 'Points', rg(2, PT_MAX, '', 1), 7]].concat(valueControls([20, 35, 28, 52, 46, 70, 64, 88, 80, 95]), [
            ['min', 'sl', 'Min', rg(-100000, 100000, '', 1), 0],
            ['max', 'sl', 'Max', rg(-100000, 100000, '', 1), 0],
            ['width', 'sl', 'Width', rg(20, 4000, 'px', 1), 900],
            ['height', 'sl', 'Height', rg(20, 3000, 'px', 1), 400],
            ['smooth', 'cb', 'Smooth', null, true],
            ['thickness', 'sl', 'Thickness', rg(0.5, 40, 'px', 0.5), 6],
            ['color', 'co', 'Line Color', null, '#c084fc'],
            ['area', 'cb', 'Area Fill', null, true],
            ['areaColor', 'co', 'Area Color', null, '#7c3aed'],
            ['areaOpacity', 'sl', 'Area Opacity', rg(0, 100, '%', 1), 35],
            ['dots', 'cb', 'Point Dots', null, true],
            ['dotSize', 'sl', 'Dot Size', rg(0, 80, 'px', 0.5), 14],
            ['dotColor', 'co', 'Dot Color', null, '#ffffff'],
            ['gridLines', 'sl', 'Grid Lines', rg(0, 12, '', 1), 4],
            ['gridColor', 'co', 'Grid Color', null, '#a78bfa'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 8, 's', 0.05), 1.6],
            UI_START])
    }, genShape('SaaSFlow Line Chart', 'lineChart'), function (S) {
        var d = TOOLS.lineChart, K = kx(d), R = kr(d), g = lineCode(d, ''), i;
        addShapeGroup(S, [], 'Head');
        gEllipse(S, ['Head'], 'Head Dot', 'var sfS = Math.max(' + K('Dot Size') + ', 0) * 1.3;\n[sfS, sfS];');
        gFill(S, ['Head'], 'Head Fill', K('Line Color') + ';');
        gExpr(S, ['Head'], 'ADBE Vector Position', g + 'sfHead;');
        gExpr(S, ['Head'], 'ADBE Vector Group Opacity', g + '(sfK > 0.001 && sfK < 0.999) ? 100 : 0;');
        for (i = 0; i < PT_MAX; i++) {
            var nm = 'Dot ' + (i + 1), gi = g + 'var sfI = ' + i + ', sfPi = sfPt(sfI), sfPop = sfE(clamp((sfXc - sfPi[0]) / (sfW * 0.05) + 0.0001, 0, 1), 3);\n';
            addShapeGroup(S, [], nm);
            gEllipse(S, [nm], 'Dot Shape', 'var sfS = Math.max(' + K('Dot Size') + ', 0);\n[sfS, sfS];');
            gStroke(S, [nm], 'Dot Ring', K('Line Color') + ';', 'Math.max(' + K('Thickness') + ', 0.5) * 0.6;', null, 1);
            gFill(S, [nm], 'Dot Fill', K('Dot Color') + ';');
            gExpr(S, [nm], 'ADBE Vector Position', gi + 'sfPi;');
            gExpr(S, [nm], 'ADBE Vector Scale', gi + '[100 * sfPop, 100 * sfPop];');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', gi + '(sfI < sfN && ' + K('Point Dots') + ' != 0 && sfPop > 0) ? 100 : 0;');
        }
        addShapeGroup(S, [], 'Line');
        gPath(S, ['Line'], 'Line Path', g + 'createPath(sfP, sfIn, sfOut, false);');
        gStroke(S, ['Line'], 'Line Stroke', K('Line Color') + ';', 'Math.max(' + K('Thickness') + ', 0.1);', null, 2);
        addShapeGroup(S, [], 'Area');
        gPath(S, ['Area'], 'Area Path', g + 'var sfB = sfH / 2;\nsfP.push([sfHead[0], sfB], [-sfW / 2, sfB]); sfIn.push([0, 0], [0, 0]); sfOut.push([0, 0], [0, 0]);\ncreatePath(sfP, sfIn, sfOut, true);');
        gFill(S, ['Area'], 'Area Fill', K('Area Color') + ';', 'clamp(' + K('Area Opacity') + ', 0, 100);');
        gExpr(S, ['Area'], 'ADBE Vector Group Opacity', g + '(' + K('Area Fill') + ' != 0 && sfK > 0.001) ? 100 : 0;');
        chartGrid(S, K, R, false);
    });

    // ---------------- Gauge: a dial that sweeps to a value, coloured by it, with a needle and a readout ----------------
    function gaugeCode(d, px) {
        var K = kx(d, px), R = kr(d, px);
        return [X_EASE, X_MIX, X_FMT,
            'var sfMn = ' + K('Min') + ', sfMx = ' + K('Max') + ';',
            'if (sfMx - sfMn < 0.000001) { sfMx = sfMn + 1; }',
            'var sfF0 = clamp((' + K('Value') + ' - sfMn) / (sfMx - sfMn), 0, 1), sfArc = clamp(' + K('Arc') + ', 10, 360);',
            'var sfK = sfE(clamp(' + uiTime(d, px) + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1), ' + R('Easing') + ');',
            'if (!' + onX(d, px) + ') { sfK = 1; }',
            'var sfF = Math.max(sfF0 * sfK, 0), sfSz = Math.max(' + K('Size') + ', 1), sfTh = clamp(' + K('Thickness') + ', 0.5, sfSz / 2);',
            'var sfFc = Math.min(sfF, 1), sfCol = (sfFc < 0.5) ? sfMix(' + K('Low Color') + ', ' + K('Mid Color') + ', sfFc * 2) : sfMix(' + K('Mid Color') + ', ' + K('High Color') + ', (sfFc - 0.5) * 2);',
            'if (' + R('Fill Color') + ' == 2) { sfCol = ' + K('Low Color') + '; }'].join('\n') + '\n';
    }
    function gaugeCaps(S, p) {
        if (!p.hasOwnProperty('round')) { return; }
        gCap(S, ['Fill'], 'Fill Stroke', isOn(p.round) ? 2 : 1);
        gCap(S, ['Track'], 'Track Stroke', isOn(p.round) ? 2 : 1);
    }
    creatorTool({
        id: 'gauge', title: 'Gauge', prefix: 'Gauge - ', helpers: ['gaugeLabel'],
        controls: [
            ['value', 'sl', 'Value', rg(-100000, 100000, '', 0.1), 72],
            ['min', 'sl', 'Min', rg(-100000, 100000, '', 1), 0],
            ['max', 'sl', 'Max', rg(-100000, 100000, '', 1), 100],
            ['arc', 'sl', 'Arc', rg(10, 360, 'deg', 1), 240],
            ['size', 'sl', 'Size', rg(20, 3000, 'px', 1), 440],
            ['thickness', 'sl', 'Thickness', rg(0.5, 400, 'px', 0.5), 34],
            ['colorMode', 'dd', 'Fill Color', dd('By Value|Single', 'value|single'), 'value'],
            ['lowColor', 'co', 'Low Color', null, '#22c55e'],
            ['midColor', 'co', 'Mid Color', null, '#f59e0b'],
            ['highColor', 'co', 'High Color', null, '#ef4444'],
            ['trackColor', 'co', 'Track Color', null, '#2a2338'],
            ['round', 'cb', 'Round Ends', null, true],
            ['ticks', 'sl', 'Ticks', rg(0, 60, '', 1), 10],
            ['tickColor', 'co', 'Tick Color', null, '#c4b5fd'],
            ['needle', 'cb', 'Needle', null, true],
            ['needleColor', 'co', 'Needle Color', null, '#ffffff'],
            ['label', 'cb', 'Value Label', null, true],
            ['labelSize', 'sl', 'Label Size', rg(6, 400, 'px', 1), 90],
            ['decimals', 'sl', 'Decimals', rg(0, 3, '', 1), 0],
            ['unit', 'dd', 'Unit', UNIT, 'none'],
            ['easing', 'dd', 'Easing', EASE, 'back'],
            ['duration', 'sl', 'Duration', rg(0.05, 6, 's', 0.05), 1.6],
            UI_START
        ],
        update: gaugeCaps
    }, genShape('SaaSFlow Gauge', 'gauge'), function (S, p, ctx) {
        var d = TOOLS.gauge, K = kx(d), g = gaugeCode(d, ''), cap = isOn(p.round === undefined ? true : p.round) ? 2 : 1;
        // the dial is an ellipse trimmed to Arc, centred on 12 o'clock
        addShapeGroup(S, [], 'Needle');
        gPath(S, ['Needle'], 'Needle Path', g + 'var sfR = sfSz / 2 - sfTh * 0.5, sfB = Math.max(sfTh * 0.28, 3);\ncreatePath([[-sfB, 0], [0, -sfR], [sfB, 0]], [], [], true);');
        gEllipse(S, ['Needle'], 'Hub', g + 'var sfHb = Math.max(sfTh * 0.9, 10);\n[sfHb, sfHb];');
        gFill(S, ['Needle'], 'Needle Fill', K('Needle Color') + ';');
        gExpr(S, ['Needle'], 'ADBE Vector Rotation', g + '-sfArc / 2 + sfArc * sfF;');
        gExpr(S, ['Needle'], 'ADBE Vector Group Opacity', '(' + K('Needle') + ' != 0) ? 100 : 0;');
        addShapeGroup(S, [], 'Ticks');
        gRect(S, ['Ticks'], 'Tick', g + '[Math.max(sfTh * 0.08, 2), Math.max(sfTh * 0.4, 4)];', g + '[0, -(sfSz / 2 - sfTh - Math.max(sfTh * 0.4, 4) / 2 - 10)];');
        gFill(S, ['Ticks'], 'Tick Fill', K('Tick Color') + ';');
        gRepeat(S, ['Ticks'], 'Every', 'Math.round(' + K('Ticks') + ') + ((' + K('Arc') + ' >= 359.9) ? 0 : 1);', null,
            'var sfT = Math.max(Math.round(' + K('Ticks') + '), 1);\nclamp(' + K('Arc') + ', 10, 360) / sfT;');
        gExpr(S, ['Ticks'], 'ADBE Vector Rotation', '-clamp(' + K('Arc') + ', 10, 360) / 2;');
        gExpr(S, ['Ticks'], 'ADBE Vector Group Opacity', '(Math.round(' + K('Ticks') + ') > 0) ? 70 : 0;');
        addShapeGroup(S, [], 'Fill');
        gEllipse(S, ['Fill'], 'Fill Path', g + '[sfSz - sfTh, sfSz - sfTh];');
        gTrim(S, ['Fill'], 'Fill Trim', null, g + 'Math.min(sfF, 1.05) * sfArc / 360 * 100;', g + '-sfArc / 2;');
        gStroke(S, ['Fill'], 'Fill Stroke', g + 'sfCol;', g + 'sfTh;', g + '(sfF > 0.0005) ? 100 : 0;', cap);
        addShapeGroup(S, [], 'Track');
        gEllipse(S, ['Track'], 'Track Path', g + '[sfSz - sfTh, sfSz - sfTh];');
        gTrim(S, ['Track'], 'Track Trim', null, g + 'sfArc / 360 * 100;', g + '-sfArc / 2;');
        gStroke(S, ['Track'], 'Track Stroke', K('Track Color') + ';', g + 'sfTh;', null, cap);
        var L = chartLabel(ctx.comp, S, 'gaugeLabel', 'Label'), g2 = gaugeCode(d, 'parent.'), KP = kx(d, 'parent.'), RP = kr(d, 'parent.');
        setExpr(sourceTextProp(L), g2 + 'sfFmt(sfMn + (sfMx - sfMn) * Math.min(sfF, 1), ' + KP('Decimals') + ', ' + RP('Unit') + ');');
        setExpr(tr(L).property('ADBE Scale'), 'var sfS = ' + KP('Label Size') + ';\n[sfS, sfS];');
        setExpr(tr(L).property('ADBE Position'), g2 + 'var sfR = sourceRectAtTime(time, false), sfKs = ' + KP('Label Size') + ' / 100;\n[0, sfSz * ((sfArc < 300) ? 0.24 : 0) - (sfR.top + sfR.height / 2) * sfKs];');
        setExpr(tr(L).property('ADBE Opacity'), g2 + '(' + KP('Value Label') + ' != 0) ? 100 * clamp(sfK * 4, 0, 1) : 0;');
    });

    // ---------------- Steps: a row of numbered nodes joined by a line that fills step by step ----------------
    var STEP_MAX = 8;
    function stepCode(d) {
        var K = kx(d), R = kr(d);
        return [X_EASE,
            'var sfN = clamp(Math.round(' + K('Steps') + '), 2, ' + STEP_MAX + '), sfA = clamp(Math.round(' + K('Complete') + '), 0, sfN);',
            'var sfLen = Math.max(' + K('Length') + ', 1), sfV = (' + R('Orientation') + ' == 2), sfNd = Math.max(' + K('Node Size') + ', 1), sfLt = Math.max(' + K('Line Thickness') + ', 0.5);',
            'var sfU = ' + uiTime(d, '') + ' / Math.max(' + K('Step Time') + ', 0.01);',
            'if (!' + onX(d) + ') { sfU = 99; }',
            'var sfStop = Math.max(sfA - 1, 0), sfUf = clamp(sfU, 0, sfStop), sfFl = Math.floor(sfUf);',
            'var sfLine = (sfUf >= sfStop) ? sfStop : sfFl + sfE(sfUf - sfFl, ' + R('Easing') + ');',
            'function sfAt(i) { var o = -sfLen / 2 + sfLen * i / (sfN - 1); return sfV ? [0, o] : [o, 0]; }'].join('\n') + '\n';
    }
    creatorTool({
        id: 'steps', title: 'Steps', prefix: 'Steps - ',
        controls: [
            ['steps', 'sl', 'Steps', rg(2, STEP_MAX, '', 1), 5],
            ['active', 'sl', 'Complete', rg(0, STEP_MAX, '', 1), 3],
            ['orient', 'dd', 'Orientation', dd('Horizontal|Vertical', 'h|v'), 'h'],
            ['length', 'sl', 'Length', rg(20, 4000, 'px', 1), 900],
            ['node', 'sl', 'Node Size', rg(4, 300, 'px', 0.5), 56],
            ['line', 'sl', 'Line Thickness', rg(0.5, 60, 'px', 0.5), 6],
            ['doneColor', 'co', 'Done Color', null, '#a855f7'],
            ['todoColor', 'co', 'To Do Color', null, '#3b3450'],
            ['markColor', 'co', 'Mark Color', null, '#ffffff'],
            ['mark', 'dd', 'Mark', dd('Check|Dot|None', 'check|dot|none'), 'check'],
            ['pulse', 'cb', 'Pulse Next', null, true],
            ['stepTime', 'sl', 'Step Time', rg(0.05, 5, 's', 0.05), 0.6],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            UI_START
        ]
    }, genShape('SaaSFlow Steps', 'steps'), function (S) {
        var d = TOOLS.steps, K = kx(d), R = kr(d), g = stepCode(d), i;
        for (i = 0; i < STEP_MAX; i++) {
            var nm = 'Node ' + (i + 1), gi = g + 'var sfI = ' + i + ', sfDn = (sfI < sfA) ? sfE(clamp((sfU - sfI) / 0.35, 0, 1), 3) : 0;\n';
            addShapeGroup(S, [], nm);
            addShapeGroup(S, [nm], 'Check');
            gPath(S, [nm, 'Check'], 'Check Path', gi + 'var s = sfNd / 100;\ncreatePath([[-18 * s, 1 * s], [-5 * s, 14 * s], [19 * s, -12 * s]], [], [], false);');
            gTrim(S, [nm, 'Check'], 'Check Draw', null, gi + '100 * clamp((sfU - sfI - 0.15) / 0.35, 0, 1);', null);
            gStroke(S, [nm, 'Check'], 'Check Stroke', K('Mark Color') + ';', 'Math.max(' + K('Node Size') + ' * 0.09, 1);', null, 2);
            gExpr(S, [nm, 'Check'], 'ADBE Vector Group Opacity', gi + '(' + R('Mark') + ' == 1 && sfDn > 0) ? 100 : 0;');
            addShapeGroup(S, [nm], 'Dot');
            gEllipse(S, [nm, 'Dot'], 'Dot Shape', gi + '[sfNd * 0.34 * sfDn, sfNd * 0.34 * sfDn];');
            gFill(S, [nm, 'Dot'], 'Dot Fill', K('Mark Color') + ';');
            gExpr(S, [nm, 'Dot'], 'ADBE Vector Group Opacity', gi + '(' + R('Mark') + ' == 2) ? 100 : 0;');
            addShapeGroup(S, [nm], 'Done');
            gEllipse(S, [nm, 'Done'], 'Done Shape', gi + '[sfNd, sfNd];');
            gFill(S, [nm, 'Done'], 'Done Fill', K('Done Color') + ';');
            gExpr(S, [nm, 'Done'], 'ADBE Vector Scale', gi + '[100 * sfDn, 100 * sfDn];');
            addShapeGroup(S, [nm], 'Pulse');
            gEllipse(S, [nm, 'Pulse'], 'Pulse Ring', gi + 'var sfPh = (Math.max(sfU - sfStop, 0) * 0.9) % 1;\n[sfNd * (1 + 0.7 * sfPh), sfNd * (1 + 0.7 * sfPh)];');
            gStroke(S, [nm, 'Pulse'], 'Pulse Stroke', K('Done Color') + ';', 'Math.max(' + K('Line Thickness') + ' * 0.6, 1);',
                gi + 'var sfPh = (Math.max(sfU - sfStop, 0) * 0.9) % 1;\n(' + K('Pulse Next') + ' != 0 && sfI == sfA && sfU >= sfStop) ? 100 * (1 - sfPh) : 0;', 1);
            addShapeGroup(S, [nm], 'Base');
            gEllipse(S, [nm, 'Base'], 'Base Shape', gi + '[sfNd, sfNd];');
            gFill(S, [nm, 'Base'], 'Base Fill', K('To Do Color') + ';');
            gExpr(S, [nm], 'ADBE Vector Position', gi + 'sfAt(sfI);');
            gExpr(S, [nm], 'ADBE Vector Group Opacity', gi + '(sfI < sfN) ? 100 : 0;');
        }
        addShapeGroup(S, [], 'Line Fill');
        gRect(S, ['Line Fill'], 'Fill Bar', g + 'var sfL = sfLen * sfLine / (sfN - 1);\nsfV ? [sfLt, sfL] : [sfL, sfLt];', g + 'var sfL = sfLen * sfLine / (sfN - 1);\nsfV ? [0, -sfLen / 2 + sfL / 2] : [-sfLen / 2 + sfL / 2, 0];');
        gFill(S, ['Line Fill'], 'Fill Color', K('Done Color') + ';');
        addShapeGroup(S, [], 'Line Track');
        gRect(S, ['Line Track'], 'Track Bar', g + 'sfV ? [sfLt, sfLen] : [sfLen, sfLt];');
        gFill(S, ['Line Track'], 'Track Color', K('To Do Color') + ';');
    });

    // ---------------- Pictogram: a grid of icons where a share of them light up ("7 in 10 people") ----------------
    function pictoCode(d) {
        var K = kx(d), R = kr(d);
        return [X_EASE,
            'var sfCo = clamp(Math.round(' + K('Columns') + '), 1, 40), sfRo = clamp(Math.round(' + K('Rows') + '), 1, 30), sfTot = sfCo * sfRo;',
            'var sfS = Math.max(' + K('Icon Size') + ', 0.5), sfSt = sfS + Math.max(' + K('Spacing') + ', 0), sfRtl = (' + R('Direction') + ' == 2), sfIc = ' + R('Icon') + ';',
            'var sfU = clamp(' + uiTime(d, '') + ' / Math.max(' + K('Duration') + ', 0.01), 0, 1);',
            'if (!' + onX(d) + ') { sfU = 1; }',
            'var sfOn = Math.round(sfTot * clamp(' + K('Highlight') + ', 0, 100) / 100 * clamp(sfE(sfU, ' + R('Easing') + '), 0, 1));',
            'var sfFull = Math.floor(sfOn / sfCo), sfRest = sfOn - sfFull * sfCo;',
            'var sfX0 = (sfRtl ? 1 : -1) * (sfCo - 1) / 2 * sfSt, sfDx = sfRtl ? -sfSt : sfSt, sfY0 = -(sfRo - 1) / 2 * sfSt;'].join('\n') + '\n';
    }
    // an icon (head and body; a dot or a square uses one of them) inside group path, coloured col
    function pictoIcon(S, path, g, col) {
        addShapeGroup(S, path, 'Icon');
        var ip = path.concat(['Icon']);
        gEllipse(S, ip, 'Head', g + '(sfIc == 1) ? [sfS * 0.42, sfS * 0.42] : ((sfIc == 2) ? [sfS, sfS] : [0, 0]);', g + '(sfIc == 1) ? [0, -sfS * 0.29] : [0, 0];');
        gRect(S, ip, 'Body', g + '(sfIc == 1) ? [sfS * 0.64, sfS * 0.5] : ((sfIc == 3) ? [sfS, sfS] : [0, 0]);', g + '(sfIc == 1) ? [0, sfS * 0.24] : [0, 0];', g + '(sfIc == 1) ? sfS * 0.25 : sfS * 0.18;');
        gFill(S, path, 'Icon Fill', col);
    }
    creatorTool({
        id: 'pictogram', title: 'Pictogram', prefix: 'Pictogram - ',
        controls: [
            ['columns', 'sl', 'Columns', rg(1, 40, '', 1), 10],
            ['rows', 'sl', 'Rows', rg(1, 30, '', 1), 5],
            ['highlight', 'sl', 'Highlight', rg(0, 100, '%', 0.1), 64],
            ['icon', 'dd', 'Icon', dd('Person|Dot|Square', 'person|dot|square'), 'person'],
            ['size', 'sl', 'Icon Size', rg(2, 300, 'px', 0.5), 44],
            ['spacing', 'sl', 'Spacing', rg(0, 300, 'px', 0.5), 16],
            ['onColor', 'co', 'Highlight Color', null, '#a855f7'],
            ['offColor', 'co', 'Base Color', null, '#3b3450'],
            ['direction', 'dd', 'Direction', dd('Left to Right|Right to Left', 'ltr|rtl'), 'ltr'],
            ['easing', 'dd', 'Easing', EASE, 'inout'],
            ['duration', 'sl', 'Duration', rg(0.05, 8, 's', 0.05), 1.6],
            UI_START
        ]
    }, genShape('SaaSFlow Pictogram', 'pictogram'), function (S) {
        var d = TOOLS.pictogram, K = kx(d), g = pictoCode(d);
        // lit icons: the full rows, then the part of the next row; the base grid under them
        addShapeGroup(S, [], 'Lit Rows');
        addShapeGroup(S, ['Lit Rows'], 'Row');
        pictoIcon(S, ['Lit Rows', 'Row'], g, K('Highlight Color') + ';');
        gRepeat(S, ['Lit Rows', 'Row'], 'Across', g + 'sfCo;', g + '[sfDx, 0];');
        gExpr(S, ['Lit Rows', 'Row'], 'ADBE Vector Position', g + '[sfX0, sfY0];');
        gRepeat(S, ['Lit Rows'], 'Down', g + 'sfFull;', g + '[0, sfSt];');
        gExpr(S, ['Lit Rows'], 'ADBE Vector Group Opacity', g + '(sfFull > 0) ? 100 : 0;');
        addShapeGroup(S, [], 'Lit Part');
        pictoIcon(S, ['Lit Part'], g, K('Highlight Color') + ';');
        gRepeat(S, ['Lit Part'], 'Across', g + 'sfRest;', g + '[sfDx, 0];');
        gExpr(S, ['Lit Part'], 'ADBE Vector Position', g + '[sfX0, sfY0 + sfFull * sfSt];');
        gExpr(S, ['Lit Part'], 'ADBE Vector Group Opacity', g + '(sfRest > 0) ? 100 : 0;');
        addShapeGroup(S, [], 'Base');
        addShapeGroup(S, ['Base'], 'Row');
        pictoIcon(S, ['Base', 'Row'], g, K('Base Color') + ';');
        gRepeat(S, ['Base', 'Row'], 'Across', g + 'sfCo;', g + '[sfDx, 0];');
        gExpr(S, ['Base', 'Row'], 'ADBE Vector Position', g + '[sfX0, sfY0];');
        gRepeat(S, ['Base'], 'Down', g + 'sfRo;', g + '[0, sfSt];');
        gExpr(S, ['Base'], 'ADBE Vector Group Opacity', g + '100 * clamp(sfU * 5, 0, 1);');
    });
