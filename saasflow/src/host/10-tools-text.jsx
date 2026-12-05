    // ==================================================================
    // TEXT TOOLS
    // ==================================================================

    // ---------------- Text Animation ----------------
    function buildTextAnim(L, basedOn) {
        var H = HDR + 'Text Animation';
        var sel = [X_EASE,
            'var sfEn = ' + fx(H) + ';',
            'var sfOrd = Math.round(' + fx('Text - Order') + '), sfMode = Math.round(' + fx('Text - Mode') + '), sfEz = Math.round(' + fx('Text - Easing') + ');',
            'var sfD = Math.max(' + fx('Text - Duration') + ', 0.001), sfG = Math.max(' + fx('Text - Delay') + ', 0);',
            'var sfN = textTotal, sfI = textIndex - 1, sfMax = Math.max(sfN - 1, 0);',
            'if (sfOrd == 2) { sfI = sfMax - sfI; }',
            'else if (sfOrd == 3) { sfI = Math.abs(sfI - sfMax / 2); sfMax = sfMax / 2; }',
            'else if (sfOrd == 4) { sfI = sfMax / 2 - Math.abs(sfI - sfMax / 2); sfMax = sfMax / 2; }',
            'else if (sfOrd == 5) { seedRandom(textIndex * 13 + 7, true); sfI = random(0, sfMax); }',
            'var sfSpan = sfMax * sfG + sfD;',
            'var sfT0 = inPoint + ' + fx('Text - Start') + ';',
            'var sfT1 = outPoint - sfSpan;',
            'var sfIn = 1 - sfE(clamp((time - sfT0 - sfI * sfG) / sfD, 0, 1), sfEz);',
            'var sfOut = sfEi(clamp((time - sfT1 - sfI * sfG) / sfD, 0, 1), sfEz);',
            'var sfAmt = 0;',
            'if (sfEn != 0) { if (sfMode == 1) { sfAmt = sfIn; } else if (sfMode == 2) { sfAmt = sfOut; } else { sfAmt = (time < sfT1) ? sfIn : sfOut; } }',
            'var sfV = sfAmt * 100;',
            '[sfV, sfV, sfV];'].join('\n');
        var A = 'SaaSFlow Text';
        addAnimator(L, A, ['ADBE Text Position 3D', 'ADBE Text Scale 3D', 'ADBE Text Rotation', 'ADBE Text Opacity', 'ADBE Text Blur', 'ADBE Text Tracking Amount'], basedOn, sel);
        var st = 'var sfS = Math.round(' + fx('Text - Style') + ');';
        setExpr(animProp(L, A, 'ADBE Text Position 3D'), [st,
            'var sfA = ' + fx('Text - Amount') + ';',
            'var sfR = [0, 0, 0];',
            'if (sfS == 1 || sfS == 11) { sfR = [0, sfA, 0]; }',
            'else if (sfS == 2) { sfR = [0, -sfA, 0]; }',
            'else if (sfS == 3) { sfR = [-sfA, 0, 0]; }',
            'else if (sfS == 4) { sfR = [sfA, 0, 0]; }',
            'else if (sfS == 10) { sfR = [0, sfA * 0.6, 0]; }',
            'sfR;'].join('\n'));
        setExpr(animProp(L, A, 'ADBE Text Scale 3D'), [st,
            'var sfR = [100, 100, 100];',
            'if (sfS == 6 || sfS == 9) { sfR = [0, 0, 100]; }',
            'else if (sfS == 7) { sfR = [260, 260, 100]; }',
            'else if (sfS == 8) { sfR = [125, 125, 100]; }',
            'sfR;'].join('\n'));
        setExpr(animProp(L, A, 'ADBE Text Rotation'), [st, 'var sfR = 0;', 'if (sfS == 10) { sfR = 75; }', 'sfR;'].join('\n'));
        var op = animProp(L, A, 'ADBE Text Opacity');
        if (op) { try { op.setValue(0); } catch (e1) {} }
        setExpr(animProp(L, A, 'ADBE Text Blur'), 'var sfB = Math.max(' + fx('Text - Blur') + ', 0);\n[sfB, sfB];');
        setExpr(animProp(L, A, 'ADBE Text Tracking Amount'), [st, 'var sfR = 0;', 'if (sfS == 12) { sfR = ' + fx('Text - Amount') + '; }', 'sfR;'].join('\n'));
        try { L.property('ADBE Text Properties').property('ADBE Text More Options').property('ADBE Text Anchor Point Align').setValue([0, -50]); } catch (e2) {}
    }
    function readBasedOn(L, animName) {
        try {
            var v = findAnimator(L, animName).property('ADBE Text Selectors').property('SaaSFlow Selector').property('ADBE Text Range Type2').value;
            return v === 3 ? 'words' : (v === 4 ? 'lines' : 'letters');
        } catch (e) { return 'letters'; }
    }

    T({
        id: 'textAnim', title: 'Text Animation', prefix: 'Text - ', motion: true,
        controls: [
            ['style', 'dd', 'Style', { items: ['Rise', 'Drop', 'From Left', 'From Right', 'Fade', 'Scale Up', 'Zoom', 'Blur In', 'Pop', 'Rotate In', 'Elastic', 'Spread'],
                values: ['rise', 'drop', 'left', 'right', 'fade', 'scaleUp', 'zoom', 'blurIn', 'pop', 'rotateIn', 'elastic', 'spread'] }, 'rise'],
            ['order', 'dd', 'Order', { items: ['Forward', 'Backward', 'From Center', 'From Edges', 'Random'], values: ['forward', 'backward', 'center', 'edges', 'random'] }, 'forward'],
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['easing', 'dd', 'Easing', EASE, 'smooth'],
            ['amount', 'sl', 'Amount', null, 40],
            ['delay', 'sl', 'Delay', null, 0.04],
            ['duration', 'sl', 'Duration', null, 0.7],
            ['blur', 'sl', 'Blur', null, 5],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selText(ctx);
            if (!Ls.length) { return fail('needText'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p) });
                buildTextAnim(L, splitIndex(p.split));
            }
            return ok(Ls.length);
        },
        update: function (L, p) { if (p.hasOwnProperty('split')) { setBasedOn(L, 'SaaSFlow Text', splitIndex(p.split)); } },
        read: function (L, out) { out.split = readBasedOn(L, 'SaaSFlow Text'); },
        remove: function (L) { removeAnimators(L, 'SaaSFlow Text'); removeControls(L, this); }
    });

    // ---------------- Typing ----------------
    var TYPING_MARK = '// SaaSFlow typing';
    function typingExpr() {
        return [TYPING_MARK,
            'function sfType() {',
            '  var sfSrc = "" + value;',
            '  var sfMode = Math.round(' + fx('Typing - Mode') + ');',
            '  var sfSp = Math.max(' + fx('Typing - Speed') + ', 0.1);',
            '  var sfCurM = Math.round(' + fx('Typing - Cursor') + ');',
            '  var sfBl = Math.max(' + fx('Typing - Blink') + ', 0);',
            '  var sfHu = clamp(' + fx('Typing - Humanize') + ' / 100, 0, 1);',
            '  var sfUnit = Math.round(' + fx('Typing - Unit') + ');',
            '  var sfT0 = inPoint + ' + fx('Typing - Start') + ';',
            '  var sfL = sfSrc.length, sfCuts = [], k = 0;',
            '  if (sfUnit == 2) {',
            '    for (k = 0; k < sfL; k++) { var sfCh = sfSrc.charAt(k); if (sfCh == " " || sfCh == "\\r" || sfCh == "\\n" || sfCh == "\\u0003") { sfCuts.push(k + 1); } }',
            '    if (sfCuts.length == 0 || sfCuts[sfCuts.length - 1] != sfL) { sfCuts.push(sfL); }',
            '  } else {',
            '    for (k = 1; k <= sfL; k++) { sfCuts.push(k); }',
            '  }',
            '  var sfU = sfCuts.length, sfDurs = [], sfTot = 0;',
            '  for (k = 0; k < sfU; k++) {',
            '    seedRandom(k * 17 + 3, true);',
            '    var sfD = ((sfUnit == 2 ? 4 : 1) / sfSp) * (1 + sfHu * 0.8 * random(-1, 1));',
            '    var sfLc = sfSrc.charAt(sfCuts[k] - 1);',
            '    if (sfHu > 0 && (sfLc == " " || sfLc == "." || sfLc == "," || sfLc == "\\u060C" || sfLc == "!" || sfLc == "?" || sfLc == "\\u061F")) { sfD = sfD * (1 + sfHu); }',
            '    sfD = Math.max(sfD, 0.004);',
            '    sfDurs.push(sfD);',
            '    sfTot += sfD;',
            '  }',
            '  function sfCount(el, f) {',
            '    if (el <= 0) { return 0; }',
            '    var acc = 0;',
            '    for (var j = 0; j < sfU; j++) { acc += sfDurs[j] * f; if (acc > el) { return j; } }',
            '    return sfU;',
            '  }',
            '  var sfDelF = 0.45;',
            '  var sfTOut = outPoint - sfTot * sfDelF - 0.3;',
            '  var sfN = sfU, sfBusy = false;',
            '  if (sfMode == 1 || (sfMode == 3 && time < sfTOut)) { sfN = sfCount(time - sfT0, 1); sfBusy = (time >= sfT0) && (sfN < sfU); }',
            '  else { sfN = sfU - sfCount(time - sfTOut, sfDelF); sfBusy = (time >= sfTOut) && (sfN > 0); }',
            '  var sfCut = (sfN <= 0) ? 0 : sfCuts[Math.min(sfN, sfU) - 1];',
            '  var sfCurCh = (sfCurM == 1) ? "|" : ((sfCurM == 2) ? "_" : "");',
            '  var sfShow = true;',
            '  if (!sfBusy && sfBl > 0) { sfShow = (Math.floor(time * sfBl * 2) % 2) == 0; }',
            '  return sfSrc.substr(0, sfCut) + (sfShow ? sfCurCh : "");',
            '}',
            'var sfRes = (' + fx(HDR + 'Typing') + ' != 0) ? sfType() : value;',
            'sfRes;'].join('\n');
    }
    function clearSourceExpr(L, markLine) {
        try {
            var st = sourceTextProp(L);
            if (st.expression && st.expression.indexOf(markLine) === 0) { st.expression = ''; }
        } catch (e) {}
    }

    T({
        id: 'typing', title: 'Typing', prefix: 'Typing - ',
        controls: [
            ['mode', 'dd', 'Mode', MODE, 'in'],
            ['speed', 'sl', 'Speed', null, 15],
            ['cursor', 'dd', 'Cursor', { items: ['Bar', 'Underscore', 'None'], values: ['bar', 'underscore', 'none'] }, 'bar'],
            ['blink', 'sl', 'Blink', null, 2],
            ['humanize', 'sl', 'Humanize', null, 30],
            ['unit', 'dd', 'Unit', { items: ['Characters', 'Words'], values: ['chars', 'words'] }, 'chars'],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selText(ctx);
            if (!Ls.length) { return fail('needText'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p) });
                var st = sourceTextProp(L);
                if (st.expression && trim(st.expression) !== '') { lastWarn.push('replacedExpression'); }
                setExpr(st, typingExpr());
            }
            return ok(Ls.length);
        },
        remove: function (L) { clearSourceExpr(L, TYPING_MARK); removeControls(L, this); }
    });

    // ---------------- Exploder ----------------
    function explodeProgress() {
        return [X_EASE,
            'var sfEn = ' + fx(HDR + 'Exploder') + ';',
            'var sfMode = Math.round(' + fx('Explode - Mode') + ');',
            'var sfEz = Math.round(' + fx('Explode - Easing') + ');',
            'var sfDu = Math.max(' + fx('Explode - Duration') + ', 0.001);',
            'var sfSt = Math.max(' + fx('Explode - Stagger') + ', 0);',
            'var sfSeed = Math.round(' + fx('Explode - Seed') + ');',
            'var sfT0 = inPoint + ' + fx('Explode - Start') + ';',
            'var sfN = textTotal, sfI = textIndex - 1, sfC = (sfN - 1) / 2;',
            'var sfRaw = clamp((time - sfT0 - Math.abs(sfI - sfC) * sfSt) / sfDu, 0, 1);',
            'var sfP = (sfMode == 1) ? sfE(sfRaw, sfEz) : 1 - sfE(sfRaw, sfEz);',
            'if (sfEn == 0) { sfP = 0; }'].join('\n');
    }
    function buildExploder(L, basedOn) {
        var moveSel = [explodeProgress(),
            'var sfS = Math.max(' + fx('Explode - Strength') + ', 1);',
            'var sfRnd = clamp(' + fx('Explode - Randomness') + ' / 100, 0, 1);',
            'var sfG = ' + fx('Explode - Gravity') + ';',
            'seedRandom(textIndex * 31 + sfSeed * 101, true);',
            'var sfRx = random(-1, 1), sfRy = random(-1, 1);',
            'var sfCx = (sfN > 1) ? (sfI - sfC) / Math.max(sfC, 0.5) : 0;',
            // right-to-left text: the first characters sit on the right, so they fly to the right
            'if (/[\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF]/.test("" + text.sourceText)) { sfCx = -sfCx; }',
            'var sfDx = sfCx * (1 - sfRnd) + sfRx * sfRnd;',
            'var sfDy = -0.6 * (1 - sfRnd) * (1 - Math.abs(sfCx)) + sfRy * sfRnd;',
            'var sfAx = sfDx * sfP, sfAy = sfDy * sfP + (sfG / sfS) * sfP * sfP;',
            '[sfAx * 100, sfAy * 100, 0];'].join('\n');
        var spinSel = [explodeProgress(),
            'seedRandom(textIndex * 53 + sfSeed * 7, true);',
            'var sfV = random(-1, 1) * sfP * 100;',
            '[sfV, sfV, sfV];'].join('\n');
        // the fade follows linear time, so pieces stay visible while they fly and fade near the end of the move
        var fadeSel = [explodeProgress(),
            'var sfF = (sfMode == 1) ? sfRaw : 1 - sfRaw;',
            'if (sfEn == 0) { sfF = 0; }',
            'var sfV = clamp(sfF * 1.4 - 0.4, 0, 1) * 100;',
            '[sfV, sfV, sfV];'].join('\n');
        addAnimator(L, 'SaaSFlow Explode Move', ['ADBE Text Position 3D'], basedOn, moveSel);
        setExpr(animProp(L, 'SaaSFlow Explode Move', 'ADBE Text Position 3D'), 'var sfS = ' + fx('Explode - Strength') + ';\n[sfS, sfS, 0];');
        addAnimator(L, 'SaaSFlow Explode Spin', ['ADBE Text Rotation'], basedOn, spinSel);
        setExpr(animProp(L, 'SaaSFlow Explode Spin', 'ADBE Text Rotation'), fx('Explode - Rotation') + ';');
        addAnimator(L, 'SaaSFlow Explode Fade', ['ADBE Text Opacity', 'ADBE Text Blur', 'ADBE Text Scale 3D'], basedOn, fadeSel);
        var op = animProp(L, 'SaaSFlow Explode Fade', 'ADBE Text Opacity');
        if (op) { try { op.setValue(0); } catch (e1) {} }
        var sc = animProp(L, 'SaaSFlow Explode Fade', 'ADBE Text Scale 3D');
        if (sc) { try { sc.setValue([40, 40, 100]); } catch (e2) {} }
        setExpr(animProp(L, 'SaaSFlow Explode Fade', 'ADBE Text Blur'), 'var sfB = Math.max(' + fx('Explode - Blur') + ', 0);\n[sfB, sfB];');
        try { L.property('ADBE Text Properties').property('ADBE Text More Options').property('ADBE Text Anchor Point Align').setValue([0, -50]); } catch (e3) {}
    }
    var EXPLODE_ANIMS = ['SaaSFlow Explode Move', 'SaaSFlow Explode Spin', 'SaaSFlow Explode Fade'];

    T({
        id: 'exploder', title: 'Exploder', prefix: 'Explode - ', motion: true,
        controls: [
            ['mode', 'dd', 'Mode', { items: ['Explode Out', 'Assemble In'], values: ['out', 'in'] }, 'out'],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            ['strength', 'sl', 'Strength', null, 320],
            ['rotation', 'sl', 'Rotation', null, 180],
            ['randomness', 'sl', 'Randomness', null, 60],
            ['duration', 'sl', 'Duration', null, 1.1],
            ['stagger', 'sl', 'Stagger', null, 0.02],
            ['blur', 'sl', 'Blur', null, 8],
            ['gravity', 'sl', 'Gravity', null, 250],
            ['seed', 'sl', 'Seed', null, 1],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selText(ctx);
            if (!Ls.length) { return fail('needText'); }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: startFor(ctx.comp, L, p) });
                buildExploder(L, p.split === 'words' ? 3 : 2);
            }
            return ok(Ls.length);
        },
        update: function (L, p) {
            if (p.hasOwnProperty('split')) {
                for (var i = 0; i < EXPLODE_ANIMS.length; i++) { setBasedOn(L, EXPLODE_ANIMS[i], p.split === 'words' ? 3 : 2); }
            }
        },
        read: function (L, out) { out.split = readBasedOn(L, 'SaaSFlow Explode Move') === 'words' ? 'words' : 'letters'; },
        remove: function (L) { removeAnimators(L, 'SaaSFlow Explode'); removeControls(L, this); }
    });

    // ---------------- Counter ----------------
    var COUNTER_MARK = '// SaaSFlow counter';
    function counterExpr(pre, suf) {
        return [COUNTER_MARK,
            'var sfPre = ' + q(pre || '') + ';',
            'var sfSuf = ' + q(suf || '') + ';',
            X_EASE,
            'function sfCount() {',
            '  var sfA = ' + fx('Counter - From') + ', sfB = ' + fx('Counter - To') + ';',
            '  var sfDec = Math.round(clamp(' + fx('Counter - Decimals') + ', 0, 6));',
            '  var sfD = Math.max(' + fx('Counter - Duration') + ', 0.001);',
            '  var sfEz = Math.round(' + fx('Counter - Easing') + ');',
            '  var sfSepM = Math.round(' + fx('Counter - Separator') + ');',
            '  var sfDig = Math.round(' + fx('Counter - Digits') + ');',
            '  var sfT0 = inPoint + ' + fx('Counter - Start') + ';',
            '  var sfP = sfE(clamp((time - sfT0) / sfD, 0, 1), sfEz);',
            '  var sfV = sfA + (sfB - sfA) * sfP;',
            '  var sfS = Math.abs(sfV).toFixed(sfDec);',
            '  var sfNeg = (sfV < 0) && (parseFloat(sfS) != 0);',
            '  var sfParts = sfS.split(".");',
            '  var sfIp = sfParts[0], sfFp = (sfParts.length > 1) ? sfParts[1] : "";',
            '  var sfSep = (sfSepM == 1) ? "," : ((sfSepM == 2) ? " " : ((sfSepM == 3) ? "." : ""));',
            '  var sfDs = (sfSepM == 3) ? "," : ".";',
            '  if (sfDig == 2) { if (sfSepM == 1 || sfSepM == 3) { sfSep = "\\u066C"; } sfDs = "\\u066B"; }',
            '  var sfO = "";',
            '  for (var k = 0; k < sfIp.length; k++) { if (k > 0 && (sfIp.length - k) % 3 == 0) { sfO += sfSep; } sfO += sfIp.charAt(k); }',
            '  var sfR = (sfNeg ? "-" : "") + sfO + ((sfDec > 0) ? sfDs + sfFp : "");',
            '  if (sfDig == 2) {',
            '    var sfM = "";',
            '    for (var j = 0; j < sfR.length; j++) { var sfC = sfR.charCodeAt(j); sfM += (sfC >= 48 && sfC <= 57) ? String.fromCharCode(1632 + sfC - 48) : sfR.charAt(j); }',
            '    sfR = sfM;',
            '  }',
            '  return sfPre + sfR + sfSuf;',
            '}',
            'var sfRes = (' + fx(HDR + 'Counter') + ' != 0) ? sfCount() : value;',
            'sfRes;'].join('\n');
    }
    function counterStrings(L) {
        var out = { prefix: '', suffix: '' };
        try {
            var ex = sourceTextProp(L).expression;
            var a = ex.match(/\nvar sfPre = (".*");\n/), b = ex.match(/\nvar sfSuf = (".*");\n/);
            if (a) { out.prefix = eval(a[1]); }
            if (b) { out.suffix = eval(b[1]); }
        } catch (e) {}
        return out;
    }

    T({
        id: 'counter', title: 'Counter', prefix: 'Counter - ',
        controls: [
            ['from', 'sl', 'From', null, 0],
            ['to', 'sl', 'To', null, 1000],
            ['decimals', 'sl', 'Decimals', null, 0],
            ['duration', 'sl', 'Duration', null, 2],
            ['easing', 'dd', 'Easing', EASE, 'expo'],
            ['separator', 'dd', 'Separator', { items: ['Comma', 'Space', 'Dot', 'None'], values: ['comma', 'space', 'dot', 'none'] }, 'comma'],
            ['digits', 'dd', 'Digits', { items: ['Western', 'Arabic'], values: ['western', 'arabic'] }, 'western'],
            ['start', 'sl', 'Start', null, 0]
        ],
        apply: function (ctx, p) {
            var Ls = selText(ctx), created = false;
            if (!Ls.length) {
                var c = ctx.comp;
                var L0 = c.layers.addText('0');
                L0.name = 'SaaSFlow Counter';
                try {
                    var sp = sourceTextProp(L0), td = sp.value;
                    td.fontSize = Math.round(c.height / 8);
                    td.applyFill = true;
                    td.fillColor = [1, 1, 1];
                    td.justification = ParagraphJustification.CENTER_JUSTIFY;
                    sp.setValue(td);
                } catch (e1) {}
                tr(L0).property('ADBE Position').setValue([c.width / 2, c.height / 2 + c.height / 24]);
                L0.inPoint = c.time;
                Ls = [L0];
                created = true;
            }
            for (var i = 0; i < Ls.length; i++) {
                var L = Ls[i];
                this.remove(L, ctx);
                makeControls(L, this, p, { start: created ? 0 : startFor(ctx.comp, L, p) });
                var st = sourceTextProp(L);
                if (st.expression && trim(st.expression) !== '') { lastWarn.push('replacedExpression'); }
                setExpr(st, counterExpr(p.prefix, p.suffix));
            }
            return ok(Ls.length, { created: created });
        },
        update: function (L, p) {
            if (p.hasOwnProperty('prefix') || p.hasOwnProperty('suffix')) {
                var cur = counterStrings(L);
                var pre = p.hasOwnProperty('prefix') ? p.prefix : cur.prefix;
                var suf = p.hasOwnProperty('suffix') ? p.suffix : cur.suffix;
                if (pre !== cur.prefix || suf !== cur.suffix) { setExpr(sourceTextProp(L), counterExpr(pre, suf)); }
            }
        },
        read: function (L, out) { var s = counterStrings(L); out.prefix = s.prefix; out.suffix = s.suffix; },
        remove: function (L) { clearSourceExpr(L, COUNTER_MARK); removeControls(L, this); }
    });
