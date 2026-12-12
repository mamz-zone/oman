    // ==================================================================
    // EFFECT STACK: order a layer's effects (rig by rig), copy rigs between layers, clean up
    // ==================================================================
    // where a rig sits when the stack is put in the natural order: distortion first, then colour, materials,
    // glow, blur, and what is cast from the result (shadows, outlines, reflections) last
    var STACK_RANK = { glitch: 10, pixelate: 10, gradient: 20, glass: 30, shine: 35, spotlight: 35, neon: 40, shadow: 60 };
    var FX_RANK = {
        'ADBE Geometry2': 5, 'ADBE Bulge': 10, 'ADBE Twirl': 10, 'ADBE Ripple': 10, 'ADBE Wave Warp': 10, 'ADBE Turbulent Displace': 10, 'ADBE Polar Coordinates': 10,
        'ADBE Optics Compensation': 10, 'ADBE Mirror': 10, 'CC Kaleida': 10, 'CC Lens': 10, 'ADBE Tile': 10, 'ADBE Offset': 10,
        'ADBE Fill': 20, 'ADBE Tint': 20, 'ADBE Tritone': 20, 'ADBE Ramp': 20, 'ADBE 4ColorGradient': 20, 'ADBE Color Balance (HLS)': 20, 'ADBE Leave Color': 20,
        'ADBE Brightness & Contrast 2': 20, 'ADBE Posterize': 20, 'ADBE Noise': 25, 'ADBE Bevel Alpha': 30, 'CC Light Sweep': 35,
        'ADBE Glo2': 40, 'CC Light Rays': 40, 'ADBE Lens Flare': 40,
        'ADBE Gaussian Blur 2': 50, 'ADBE Box Blur2': 50, 'ADBE Motion Blur': 50, 'ADBE Radial Blur': 50, 'CC Radial Fast Blur': 50, 'ADBE Channel Blur': 50,
        'ADBE Drop Shadow': 60, 'ADBE Minimax': 60
    };
    function rigOfEffect(name) {
        var best = null, bl = 0;
        for (var id in TOOLS) {
            if (!TOOLS.hasOwnProperty(id)) { continue; }
            var d = TOOLS[id];
            if (!d.prefix || d.action) { continue; }
            if (name === HDR + d.title) { return d; }
            if (name.indexOf(d.prefix) === 0 && d.prefix.length > bl) { best = d; bl = d.prefix.length; }
        }
        return best;
    }
    // the layer's effects in blocks: one per SaaSFlow rig (header, controls and effects), one per other effect
    function stackBlocks(L) {
        var g = fxGroup(L), blocks = [], byRig = {}, i;
        for (i = 1; i <= g.numProperties; i++) {
            var e = g.property(i), nm = e.name, mn = e.matchName, d = rigOfEffect(nm);
            if (d) {
                var b = byRig[d.id];
                if (!b) {
                    b = { key: 'rig:' + d.id, rig: d.id, title: d.title, idx: [], fx: 0, rank: d.stack || STACK_RANK[d.id] || 35 };
                    byRig[d.id] = b;
                    blocks.push(b);
                }
                b.idx.push(i);
                if (!isCtrlMN(mn)) { b.fx++; }
                try { if (nm === HDR + d.title) { b.on = e.property(1).value ? true : false; } } catch (eOn) {}
            } else {
                var sys = nm.indexOf('SaaSFlow') === 0 || isCtrlMN(mn);
                blocks.push({ key: 'fx:' + i, title: nm, mn: mn, idx: [i], fx: sys ? 0 : 1, sys: sys, rank: sys ? 0 : (FX_RANK.hasOwnProperty(mn) ? FX_RANK[mn] : 35) });
                try { blocks[blocks.length - 1].on = e.enabled; } catch (eEn) {}
            }
        }
        return blocks;
    }
    // reorder the effects so the original indices come in `order` (moveTo, tracking where each one went)
    function reorderFx(L, order) {
        var n = fxGroup(L).numProperties, cur = [], i, moved = 0;
        for (i = 1; i <= n; i++) { cur.push(i); }
        for (var pos = 0; pos < order.length && pos < n; pos++) {
            var orig = order[pos], at = -1;
            for (i = 0; i < cur.length; i++) { if (cur[i] === orig) { at = i; break; } }
            if (at < 0 || at === pos) { continue; }
            fxGroup(L).property(at + 1).moveTo(pos + 1);
            cur.splice(at, 1);
            cur.splice(pos, 0, orig);
            moved++;
        }
        return moved;
    }
    function blocksInOrder(blocks, keys) {
        var out = [], used = {}, i, k;
        // effects that render nothing (controls, links) stay on top
        for (i = 0; i < blocks.length; i++) { if (blocks[i].sys || !blocks[i].fx) { out.push(blocks[i]); used[blocks[i].key] = true; } }
        for (k = 0; k < keys.length; k++) {
            for (i = 0; i < blocks.length; i++) { if (blocks[i].key === keys[k] && !used[keys[k]]) { out.push(blocks[i]); used[keys[k]] = true; } }
        }
        for (i = 0; i < blocks.length; i++) { if (!used[blocks[i].key]) { out.push(blocks[i]); } }
        return out;
    }
    function autoOrder(blocks) {
        var a = blocks.slice();
        for (var i = 0; i < a.length; i++) { a[i]._o = i; }
        a.sort(function (x, y) { return (x.rank - y.rank) || (x._o - y._o); });
        var keys = [];
        for (var k = 0; k < a.length; k++) { keys.push(a[k].key); }
        return keys;
    }
    T({
        id: 'effectOrder', title: 'Effect Order', prefix: 'Effect Order - ', action: true, controls: [],
        // the stack of the first selected layer, for the panel's list
        query: function (ctx) {
            var Ls = selAV(ctx);
            if (!Ls.length) { return fail('noSel'); }
            var L = Ls[0], bl = stackBlocks(L), out = [];
            for (var i = 0; i < bl.length; i++) {
                if (bl[i].sys || !bl[i].fx) { continue; }
                out.push({ key: bl[i].key, rig: bl[i].rig || '', title: bl[i].title, n: bl[i].fx, rank: bl[i].rank, on: bl[i].on !== false });
            }
            return ok(out.length, { layer: L.name, blocks: out, auto: autoOrder(bl) });
        },
        // p.op: 'auto' (natural order) or 'move' with p.order = block keys top to bottom; every selected layer
        // gets the same order of the rigs it has
        apply: function (ctx, p) {
            var Ls = selAV(ctx), n = 0;
            if (!Ls.length) { return fail('noSel'); }
            for (var l = 0; l < Ls.length; l++) {
                var L = Ls[l], bl = stackBlocks(L);
                var keys = (p.op === 'auto' || !(p.order instanceof Array)) ? autoOrder(bl) : p.order;
                // effects of another layer have other indices: other layers follow by rig only
                if (l > 0 && p.op !== 'auto') { var rk = []; for (var k = 0; k < keys.length; k++) { if (String(keys[k]).indexOf('rig:') === 0) { rk.push(keys[k]); } } keys = rk; }
                var ord = blocksInOrder(bl, keys), flat = [];
                for (var b = 0; b < ord.length; b++) { for (var j = 0; j < ord[b].idx.length; j++) { flat.push(ord[b].idx[j]); } }
                if (reorderFx(L, flat)) { n++; }
            }
            return ok(n, { msgKey: n ? 'stack.done' : 'stack.same' });
        },
        remove: function () {}
    });

    // ---------------- Copy Rigs: every SaaSFlow look and animation of the first layer onto the others ----------------
    function layerRigs(L) {
        var out = [];
        for (var id in TOOLS) {
            if (!TOOLS.hasOwnProperty(id)) { continue; }
            var d = TOOLS[id];
            if (d.action || d.creates || d.controller || !d.prefix) { continue; }
            if (hasHeader(L, d)) { out.push(d); }
        }
        return out;
    }
    T({
        id: 'copyRig', title: 'Copy Rigs', prefix: 'Copy Rigs - ', action: true, controls: [],
        apply: function (ctx, p) {
            var Ls = selAV(ctx);
            if (Ls.length < 2) { return fail('needTwo'); }
            var src = Ls[0], rigs = layerRigs(src), n = 0;
            if (!rigs.length) { return fail('noRig'); }
            for (var i = 1; i < Ls.length; i++) {
                for (var r = 0; r < rigs.length; r++) {
                    var vals = readControls(src, rigs[r]);
                    try { rigs[r].apply({ comp: ctx.comp, sel: [Ls[i]] }, vals); } catch (e) { continue; }
                    if (vals.enabled === false) { setControls(Ls[i], rigs[r], { enabled: false }); }
                }
                n++;
            }
            return ok(n);
        },
        remove: function () {}
    });

    // ---------------- Clean Up: remove every SaaSFlow rig and helper from the selected layers ----------------
    T({
        id: 'cleanup', title: 'Clean Up', prefix: 'Clean Up - ', action: true, controls: [],
        apply: function (ctx) {
            var Ls = [], i, n = 0;
            for (i = 0; i < ctx.sel.length; i++) { if (isAV(ctx.sel[i]) || ctx.sel[i] instanceof CameraLayer || ctx.sel[i] instanceof LightLayer) { Ls.push(ctx.sel[i]); } }
            if (!Ls.length) { return fail('noSel'); }
            for (i = 0; i < Ls.length; i++) {
                var L = Ls[i], did = false;
                try { if (!L.containingComp) { continue; } } catch (eGone) { continue; }
                for (var id in TOOLS) {
                    if (!TOOLS.hasOwnProperty(id)) { continue; }
                    var d = TOOLS[id];
                    if (d.action || !d.prefix) { continue; }
                    try { if (hasHeader(L, d)) { d.remove(L, ctx); did = true; if (d.creates) { break; } } } catch (eR) {}
                }
                if (did) { n++; }
            }
            return ok(n);
        },
        remove: function () {}
    });
