
    // ------------------------------------------------------------------
    // EFFECT PARAMETERS
    // After Effects does not number an effect's parameter match names in panel order (CC Toner lists
    // -0005 first, Fill -0001 then -0007...), and the numbers are not documented. Tools name a
    // parameter by a key 'Effect-000N'. For the effects in FXV that key is the real match name (read
    // from files After Effects exported). For every other effect the key is only our own label for the
    // Nth parameter of the panel, so the parameter is found by its English name first, and every lookup
    // checks the kind of value (number, point, color, layer) before anything is written into it.
    // ------------------------------------------------------------------
    var FXV = {};
    (function () {
        var v = ['ADBE Gaussian Blur 2', 'ADBE Drop Shadow', 'ADBE Fill', 'ADBE Ramp', 'ADBE Set Matte3', 'ADBE Geometry2',
            'ADBE Motion Blur', 'ADBE Bulge', 'ADBE Tile', 'ADBE Corner Pin', 'ADBE Brightness & Contrast 2', 'CC Toner', 'ADBE Tint',
            'ADBE Tritone', 'ADBE Venetian Blinds', 'ADBE Linear Wipe', 'ADBE Radial Wipe', 'ADBE Echo', 'ADBE Fractal Noise',
            'ADBE Slider Control', 'ADBE Checkbox Control', 'ADBE Color Control', 'ADBE Angle Control', 'ADBE Point Control',
            'ADBE Layer Control', 'ADBE Dropdown Control', 'ADBE Invert', 'ADBE Fast Blur', 'ADBE HUE SATURATION', 'ADBE Stroke'];
        for (var i = 0; i < v.length; i++) { FXV[v[i]] = 1; }
    })();
    // key -> [English name, kind]; kind: n number (sliders, angles, menus, checkboxes), p point, c color, l layer
    var FXN = {};
    function fxNames(mn, list) {
        for (var i = 0; i < list.length; i++) {
            var s = list[i], k = 'n', c = s.indexOf(':');
            if (c === 1) { k = s.charAt(0); s = s.substr(2); }
            var n = String(i + 1);
            while (n.length < 4) { n = '0' + n; }
            FXN[mn + '-' + n] = [s, k];
        }
    }
    fxNames('ADBE Glo2', ['Glow Based On', 'Glow Threshold', 'Glow Radius', 'Glow Intensity', 'Composite Original', 'Glow Operation',
        'Glow Colors', 'Color Looping', 'Color Loops', 'Color Phase', 'A & B Midpoint', 'c:Color A', 'c:Color B', 'Glow Dimensions']);
    fxNames('ADBE Mosaic', ['Horizontal Blocks', 'Vertical Blocks', 'Sharp Colors']);
    fxNames('ADBE Box Blur2', ['Blur Radius', 'Iterations', 'Blur Dimensions', 'Repeat Edge Pixels']);
    fxNames('ADBE Wave Warp', ['Wave Type', 'Wave Height', 'Wave Width', 'Direction', 'Wave Speed', 'Pinning', 'Phase', 'Antialiasing (Best Quality)']);
    fxNames('CC Light Sweep', ['p:Center', 'Direction', 'Shape', 'Width', 'Sweep Intensity', 'Edge Intensity', 'Edge Thickness', 'c:Light Color', 'Light Reception']);
    fxNames('ADBE Radial Blur', ['Amount', 'p:Center', 'Type', 'Antialiasing (Best Quality)']);
    fxNames('CC Radial Fast Blur', ['p:Center', 'Amount', 'Zoom']);
    fxNames('ADBE Channel Blur', ['Red Blurriness', 'Green Blurriness', 'Blue Blurriness', 'Alpha Blurriness', 'Edge Behavior', 'Blur Dimensions']);
    fxNames('ADBE Optics Compensation', ['Field Of View (FOV)', 'Reverse Lens Distortion', 'FOV Orientation', 'p:View Center',
        'Optimal Pixels (Invalidates Reversal)', 'Resize']);
    fxNames('ADBE Lens Flare', ['p:Flare Center', 'Flare Brightness', 'Lens Type', 'Blend With Original']);
    fxNames('ADBE Grow Bounds', ['Number of Pixels']);
    fxNames('CC Light Rays', ['Intensity', 'p:Center', 'Radius', 'Warp Softness', 'Shape', 'Direction', 'Color from Source', 'Allow Brightening',
        'c:Color', 'Transfer Mode']);
    fxNames('CC Composite', ['Opacity', 'Composite Original', 'RGB Only']);
    fxNames('ADBE Noise', ['Amount of Noise', 'Noise Type', 'Clipping']);
    fxNames('ADBE Posterize', ['Level']);
    fxNames('ADBE Color Balance (HLS)', ['Hue', 'Lightness', 'Saturation']);
    fxNames('ADBE Leave Color', ['Amount to Decolor', 'c:Color To Leave', 'Tolerance', 'Edge Softness', 'Match colors']);
    fxNames('ADBE 4ColorGradient', ['p:Point 1', 'c:Color 1', 'p:Point 2', 'c:Color 2', 'p:Point 3', 'c:Color 3', 'p:Point 4', 'c:Color 4',
        'Blend', 'Jitter', 'Opacity', 'Blending Mode']);
    fxNames('ADBE Bevel Alpha', ['Edge Thickness', 'Light Angle', 'c:Light Color', 'Light Intensity']);
    fxNames('ADBE Twirl', ['Angle', 'Twirl Radius', 'p:Twirl Center']);
    fxNames('ADBE Ripple', ['Radius', 'p:Center of Ripple', 'Type of Conversion', 'Wave Speed', 'Wave Width', 'Wave Height', 'Ripple Phase']);
    fxNames('CC Lens', ['p:Center', 'Size', 'Convergence']);
    fxNames('CC Kaleida', ['p:Center', 'Size', 'Mirroring', 'Rotation', 'Floating Center']);
    fxNames('ADBE Polar Coordinates', ['Interpolation', 'Type of Conversion']);
    fxNames('ADBE Turbulent Displace', ['Displacement', 'Amount', 'Size', 'p:Offset (Turbulence)', 'Complexity', 'Evolution']);
    fxNames('ADBE Mirror', ['p:Reflection Center', 'Reflection Angle']);
    fxNames('ADBE Posterize Time', ['Frame Rate']);
    fxNames('ADBE Block Dissolve', ['Transition Completion', 'Block Width', 'Block Height', 'Feather', 'Soft Edges (Best Quality)']);
    fxNames('CC Page Turn', ['Controls', 'p:Fold Position', 'Fold Direction', 'Fold Radius', 'Light Direction', 'Render', 'l:Back Page',
        'Back Opacity', 'c:Paper Color']);
    fxNames('ADBE Offset', ['p:Shift Center To', 'Blend With Original']);
    fxNames('ADBE Minimax', ['Operation', 'Radius', 'Channel', 'Direction', "Don't Shrink Edges"]);
    fxNames('ADBE CHANNEL MIXER', ['Red-Red', 'Red-Green', 'Red-Blue', 'Red-Const', 'Green-Red', 'Green-Green', 'Green-Blue', 'Green-Const',
        'Blue-Red', 'Blue-Green', 'Blue-Blue', 'Blue-Const', 'Monochrome']);

    function isMN(k) { return /-\d{4}$/.test(k); }
    // the kind of value v needs: a number, a 2D point or a color
    function kindOf(v) {
        if (typeof v === 'number' || typeof v === 'boolean') { return 'n'; }
        if (v instanceof Array) { return v.length === 2 ? 'p' : (v.length >= 3 ? 'c' : ''); }
        return '';
    }
    function kindOK(p, kind) {
        if (!kind) { return true; }
        var t;
        try { t = p.propertyValueType; } catch (e) { return false; }
        var V = PropertyValueType;
        if (kind === 'n') { return t === V.OneD; }
        if (kind === 'c') { return t === V.COLOR; }
        if (kind === 'p') { return t === V.TwoD_SPATIAL || t === V.TwoD || t === V.ThreeD_SPATIAL || t === V.ThreeD; }
        if (kind === 'l') { return t === V.LAYER_INDEX; }
        if (kind === 'm') { return t === V.MASK_INDEX; }
        return true;
    }
    function fxTry(e, key) {
        try { return e.property(key); } catch (err) { return null; }
    }
    // effect parameter from keys: match names ('Effect-000N'), English names and panel indices.
    // want: the kind of value about to be written ('' = take it from the key's entry in FXN).
    function fxParam(e, keys, want) {
        if (!e) { return null; }
        var mnE = '';
        try { mnE = e.matchName; } catch (e0) {}
        var names = [], mns = [], idx = [], kind = want || '', i, k, info;
        for (i = 0; i < keys.length; i++) {
            k = keys[i];
            if (typeof k === 'number') { idx.push(k); continue; }
            if (!isMN(k)) { names.push(k); continue; }
            mns.push(k);
            info = FXN[k];
            if (info) { if (!kind) { kind = info[1]; } if (!FXV[mnE]) { names.unshift(info[0]); } }
        }
        var order = FXV[mnE] ? [mns, names, idx] : [names, mns, idx];
        for (var g = 0; g < order.length; g++) {
            for (i = 0; i < order[g].length; i++) {
                var p = fxTry(e, order[g][i]);
                if (p && kindOK(p, kind)) { return p; }
            }
        }
        // a point, color or layer parameter that is the only one of its kind on the effect
        if (kind === 'c' || kind === 'p' || kind === 'l') {
            var one = null, n = 0;
            try { n = e.numProperties; } catch (e1) {}
            for (i = 1; i <= n; i++) {
                var q2 = fxTry(e, i);
                if (q2 && kindOK(q2, kind)) { if (one) { return null; } one = q2; }
            }
            return one;
        }
        return null;
    }

    // CC Toner, by its real match names (After Effects added Tones, Brights and Darktones later, as -0005..-0007)
    var TN = { tones: ['CC Toner-0005', 'Tones'], hi: ['CC Toner-0001', 'Highlights'], br: ['CC Toner-0006', 'Brights'],
        mid: ['CC Toner-0002', 'Midtones'], dk: ['CC Toner-0007', 'Darktones'], sh: ['CC Toner-0003', 'Shadows'], blend: ['CC Toner-0004', 'Blend w. Original'] };
    var TN_PENTONE = 3;
