// SaaSFlow 2.0 export tools: a .mogrt for Premiere Pro with clear control names, master controls on a template
// comp, quick renders through the render queue (other queued items wait), PNG frames, social versions of a comp,
// and saved looks. The mock's file system starts with /docs (Documents, and the user data folder) and /tmp.

export function registerExport(h) {
  const { test, check, boot, scene, prop, fxOf, near, r2, asciiJSON } = h;
  const egpOf = (ae, c) => ae.log.egp.filter((e) => e.comp === c).map((e) => e.name);
  const rigged = (call, c, L, id, p) => { c.select([L]); const r = call('apply', id, asciiJSON(p || {})); check(r.ok, () => id + ' ' + JSON.stringify(r)); return r; };

  // ---------------------------------------------------------------- Export to Premiere
  test('export to premiere: texts and SaaSFlow controls under clear names, once; a .mogrt where Premiere finds it', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    rigged(call, c, s.en, 'shadow', { opacity: 60 });
    c.select([]);
    const lbl = { shadow: { t: 'ظل', c: { opacity: 'الكثافة' } } };
    let r = call('apply', 'mogrtExport', asciiJSON({ name: 'Promo', where: 'docs', lbl, skip: { shadow: ['ambient'] } }));
    check(r.ok && r.msgKey === 'export.mogrt' && r.path === '/docs/SaaSFlow/MOGRT/Promo.mogrt', () => 'saved in Documents ' + JSON.stringify(r));
    const names = egpOf(ae, c);
    check(names.includes('Title EN') && names.includes('Title AR'), () => 'both texts ' + names.join(' | '));
    check(names.includes('ظل') && names.includes('ظل · الكثافة'), () => 'the panel names: on/off and opacity ' + names.join(' | '));
    check(names.includes('ظل · Color') && !names.some((n) => /Ambient/.test(n)), () => 'English where no name came, skipped controls stay out ' + names.join(' | '));
    check(!names.some((n) => /Card/.test(n)), 'no shape colors unless asked');
    check(ae.log.mogrt.length === 1 && ae.log.mogrt[0].name === 'Promo' && c.motionGraphicsTemplateName === 'Promo', 'template named');
    check(r.n === names.length && r.added === names.length, () => 'count ' + r.n + ' of ' + names.length);
    // again: nothing added twice, the file is replaced
    r = call('apply', 'mogrtExport', asciiJSON({ name: 'Promo', where: 'docs', lbl, skip: { shadow: ['ambient'] } }));
    check(r.ok && r.added === 0 && egpOf(ae, c).length === names.length && r.n === names.length, () => 'second export adds nothing ' + JSON.stringify(r));
    // shape colors; Premiere's templates folder (the user data folder is /docs in the mock)
    r = call('apply', 'mogrtExport', asciiJSON({ colors: true, rigs: false }));
    const n2 = egpOf(ae, c);
    check(n2.includes('Card 1 · Card Fill') && n2.includes('Card 3 · Card Fill'), () => 'fill colors by layer and group ' + n2.filter((n) => /Card/.test(n)).join(' | '));
    check(r.ok && r.msgKey === 'export.mogrtPr' && r.path === '/docs/Adobe/Common/Motion Graphics Templates/Main.mogrt', () => 'Premiere folder ' + r.path);
  });
  test('export to premiere: protected intro and outro, a save dialog, and what it refuses', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    let r = call('apply', 'mogrtExport', asciiJSON({ protect: 1.5, where: 'docs' }));
    const mk = () => c.markerProperty._keys.map((k) => [k.t, k.v.comment, k.v.duration, k.v.protectedRegion]);
    check(r.ok && JSON.stringify(mk()) === JSON.stringify([[0, 'SaaSFlow intro', 1.5, true], [8.5, 'SaaSFlow outro', 1.5, true]]), () => 'regions ' + JSON.stringify(mk()));
    c.markerProperty.setValueAtTime(4, new ae.globals.MarkerValue('Mine'));
    r = call('apply', 'mogrtExport', asciiJSON({ protect: 0, where: 'docs' }));
    check(JSON.stringify(mk().map((m) => m[1])) === '["Mine"]', () => 'regions gone, your marker stays ' + JSON.stringify(mk()));
    ae.fsys.pick = null;
    r = call('apply', 'mogrtExport', asciiJSON({ where: 'ask' }));
    check(!r.ok && r.code === 'cancelled', 'cancelled dialog');
    ae.fsys.pick = '/tmp/Lower Third';
    r = call('apply', 'mogrtExport', asciiJSON({ where: 'ask', reveal: true }));
    check(r.ok && r.path === '/tmp/Lower Third.mogrt' && ae.log.reveal === '/tmp', () => 'saved where asked ' + JSON.stringify(r) + ' ' + ae.log.reveal);
    c.select([]);
    check(call('apply', 'mogrtExport', asciiJSON({ scope: 'sel' })).code === 'noSel', 'selected layers: none');
    const e = ae.app.project.items.addComp('Empty', 800, 600, 1, 5, 30);
    e.layers.addSolid([0, 0, 0], 'BG', 800, 600);
    ae.app.project.activeItem = e;
    check(call('apply', 'mogrtExport', '{}').code === 'egpEmpty', 'nothing editable');
  });

  // ---------------------------------------------------------------- Master Controls
  test('master controls: selected layers become a template comp; its copies are edited from outside', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    rigged(call, c, s.cards[0], 'shadow', {});
    const n0 = c.numLayers, y0 = prop(s.cards[0], 'ADBE Position').value[1];
    c.select([s.en, s.cards[0]]);
    const r = call('apply', 'masterControls', asciiJSON({ copies: 3, gap: 100, name: 'Lower Third' }));
    check(r.ok && r.n === 3 && r.msgKey === 'export.master' && r.name === 'Lower Third', () => JSON.stringify(r));
    const P = ae.app.project.items.find((it) => it instanceof ae.globals.CompItem && it.name === 'Lower Third');
    check(P && P.numLayers === 2 && P.layer(1) === s.en && P.layer(2) === s.cards[0], 'both layers moved, order kept');
    check(c.numLayers === n0 - 2 + 3, () => 'three copies of the template in the comp ' + c.numLayers);
    const copies = c.selectedLayers;
    check(copies.length === 3 && copies.every((L) => L.source === P), 'the copies are selected');
    const ys = copies.map((L) => prop(L, 'ADBE Position').value[1]);
    check(near(ys[1] - ys[0], 100) && near(ys[2] - ys[0], 200), () => 'stacked 100 px apart ' + r2(ys));
    const names = egpOf(ae, P);
    check(names.includes('Title EN') && names.includes('Shadow') && names.includes('Shadow · Opacity'), () => names.join(' | '));
    check(ae.log.egOpen === 1, 'Essential Graphics opened');
    check(near(y0, prop(s.cards[0], 'ADBE Position').value[1]), 'the layers did not move inside the template');
    // the template layer alone: controls added to its comp, nothing moves
    c.select([copies[0]]);
    const r2b = call('apply', 'masterControls', asciiJSON({ colors: true, open: false }));
    check(r2b.ok && ae.app.project.items.filter((it) => it instanceof ae.globals.CompItem).length === 1 && egpOf(ae, P).includes('Card 1 · Card Fill'), () => 'no second template ' + JSON.stringify(r2b));
    check(ae.log.egOpen === 1, 'not opened when asked not to');
  });

  // ---------------------------------------------------------------- Quick Render
  test('quick render: renders only its own item, with the right file for each format', () => {
    const { ae, call, SF } = boot();
    const s = scene(ae), c = s.c, rq = ae.app.project.renderQueue;
    // the render runs from a task After Effects starts once the panel's call has returned
    const runTasks = () => { const out = []; for (const t of ae.log.tasks.splice(0)) { out.push(new Function('SaaSFlow', 'return ' + t.code)(SF)); } return out; };
    const go = (p) => { const r = call('apply', 'quickRender', p); runTasks(); return r; };
    const other = ae.app.project.items.addComp('Other', 100, 100, 1, 2, 30);
    const mine = rq.items.add(other);
    c.workAreaStart = 2; c.workAreaDuration = 3;
    let r = call('apply', 'quickRender', '{}');
    let run = ae.log.renderRuns;
    check(r.ok && r.msgKey === 'export.rendering' && run.length === 0 && ae.log.tasks.length === 1 && ae.log.rqWindow === true,
      () => 'the panel gets its answer first, the Render Queue (with Stop) is shown ' + JSON.stringify(r));
    const done = runTasks();
    check(JSON.parse(done[0]).ok && run.length === 1, () => 'one render ' + JSON.stringify(run) + ' ' + done[0]);
    check(run[0].comp === 'Main' && run[0].path === '/docs/SaaSFlow/Renders/Main.mp4' && /^H\.264/.test(run[0].template) && run[0].rs === 'Best Settings', () => JSON.stringify(run[0]));
    check(run[0].start === 2 && run[0].dur === 3, 'the work area');
    check(mine.status === ae.globals.RQItemStatus.QUEUED, 'the other queued item is queued again');
    check(ae.log.reveal === '/docs/SaaSFlow/Renders', 'folder shown');
    r = go(asciiJSON({ range: 'comp', quality: 'draft' }));
    run = ae.log.renderRuns;
    check(r.ok && run.length === 2 && run[1].path === '/docs/SaaSFlow/Renders/Main 2.mp4' && run[1].start === 0 && run[1].dur === 10 && run[1].rs === 'Draft Settings', () => 'second file beside the first ' + JSON.stringify(run[1]));
    r = go(asciiJSON({ format: 'png' }));
    run = ae.log.renderRuns;
    check(r.ok && run[2].path === '/docs/SaaSFlow/Renders/Main/Main_[#####].png' && r.path === '/docs/SaaSFlow/Renders/Main', () => 'a sequence in its own folder ' + JSON.stringify(run[2]));
    r = go(asciiJSON({ format: 'audio' }));
    check(r.ok && ae.log.renderRuns[3].path === '/docs/SaaSFlow/Renders/Main.wav', () => 'audio ' + JSON.stringify(ae.log.renderRuns[3]));
    r = call('apply', 'quickRender', asciiJSON({ format: 'alpha', go: 'queue' }));
    const last = rq.item(rq.numItems);
    check(r.ok && r.msgKey === 'export.queued' && last.status === ae.globals.RQItemStatus.QUEUED && ae.log.renderRuns.length === 4 && /\.mov$/.test(last.outputModule(1).file.fsName), 'queued, not rendered');
    last.render = false;
    r = call('apply', 'quickRender', asciiJSON({ go: 'ame' }));
    check(r.ok && r.msgKey === 'export.ame' && JSON.stringify(ae.log.ame) === JSON.stringify([{ go: true, comps: ['Main'] }]), () => 'Media Encoder gets this comp only ' + JSON.stringify(ae.log.ame));
    ae.prefs.noAME = true;
    r = call('apply', 'quickRender', asciiJSON({ go: 'ame' }));
    check(!r.ok && r.code === 'ameFailed', 'no Media Encoder');
    ae.app.project.file = new ae.globals.File('/work/Promo.aep');
    r = go(asciiJSON({ reveal: false }));
    check(r.ok && r.path === '/work/Renders/Main.mp4', () => 'next to the saved project ' + r.path);
    // stopped in the Render Queue: no folder shown, the panel's answer says so
    ae.log.reveal = null; ae.prefs.stopRender = true;
    call('apply', 'quickRender', '{}');
    const st = JSON.parse(runTasks()[0]);
    check(!st.ok && st.code === 'stopped' && ae.log.reveal === null, () => 'stopped: ' + JSON.stringify(st));
    ae.prefs.stopRender = false;
    // an After Effects without scheduled tasks renders right away
    ae.app.scheduleTask = undefined;
    r = call('apply', 'quickRender', '{}');
    check(r.ok && r.msgKey === 'export.rendered' && ae.log.tasks.length === 0, () => 'renders in the call ' + JSON.stringify(r));
  });

  // ---------------------------------------------------------------- Save Frame
  test('save frame: the playhead, every marker or every few seconds; a one-frame render when the snapshot is late', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.time = 2;
    let r = call('apply', 'saveFrame', '{}');
    check(r.ok && r.n === 1 && r.path === '/docs/SaaSFlow/Frames/Main_00060.png' && ae.fsys.files.has(r.path), () => JSON.stringify(r));
    check(call('apply', 'saveFrame', asciiJSON({ when: 'markers' })).code === 'noMarkers', 'no markers');
    c.markerProperty.setValueAtTime(1, new ae.globals.MarkerValue('A'));
    c.markerProperty.setValueAtTime(3.5, new ae.globals.MarkerValue('B'));
    r = call('apply', 'saveFrame', asciiJSON({ when: 'markers', where: 'docs' }));
    check(r.ok && r.n === 2 && ae.log.frames.slice(-2).map((f) => f.path).join() === '/docs/SaaSFlow/Frames/Main_00030.png,/docs/SaaSFlow/Frames/Main_00105.png', () => JSON.stringify(ae.log.frames.slice(-2)));
    r = call('apply', 'saveFrame', asciiJSON({ when: 'step', step: 2.5 }));
    check(r.ok && r.n === 4, () => 'every 2.5 s of 10 s ' + r.n);
    ae.prefs.frameAsync = true;
    c.time = 5;
    r = call('apply', 'saveFrame', '{}');
    const rq = ae.app.project.renderQueue, run = ae.log.renderRuns.slice(-1)[0];
    check(r.ok && ae.fsys.files.has('/docs/SaaSFlow/Frames/Main_00150.png'), () => 'the frame came from a render ' + JSON.stringify(r));
    check(run && run.start === 5 && near(run.dur, 1 / 30) && rq.numItems === 0, () => 'one frame, the item removed ' + JSON.stringify(run) + ' ' + rq.numItems);
    check(![...ae.fsys.files.keys()].some((k) => k.startsWith('/tmp/')) && ![...ae.fsys.dirs].some((k) => k.startsWith('/tmp/SaaSFlow')), 'nothing left in temp');
  });

  // ---------------------------------------------------------------- Social Versions
  test('social versions: 9:16 and 1:1 comps with a blurred fill, rebuilt in place', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, CI = ae.globals.CompItem;
    let r = call('apply', 'socialSizes', '{}');
    const comps = () => ae.app.project.items.filter((it) => it instanceof CI);
    const v = comps();
    check(r.ok && r.n === 2 && v.map((x) => x.name + ' ' + x.width + 'x' + x.height).join() === 'Main 9x16 1080x1920,Main 1x1 1080x1080', () => v.map((x) => x.name).join());
    const V = v[0], fg = V.layer(1), bg = V.layer(2);
    check(V.numLayers === 2 && fg.source === c && bg.source === c && bg.name === 'Background (blurred)', 'comp over its blurred copy');
    check(near(prop(fg, 'ADBE Scale').value[0], 56.25) && near(prop(bg, 'ADBE Scale').value[0], 1920 / 1080 * 106, 0.01), () => 'fit and fill ' + r2([prop(fg, 'ADBE Scale').value[0], prop(bg, 'ADBE Scale').value[0]]));
    check(near(prop(fg, 'ADBE Position').value[0], 540) && near(prop(fg, 'ADBE Position').value[1], 960), 'centred');
    check(fxOf(bg, 'Social - Blur').property('Blurriness').value === 80 && fxOf(bg, 'Social - Darken').property('Brightness').value === -37.5, 'blurred and darker');
    check(V.parentFolder && V.parentFolder.name === 'SaaSFlow Social', 'in their own project folder');
    r = call('apply', 'socialSizes', asciiJSON({ v11: false, fit: 'fill', bg: 'color' }));
    check(r.ok && comps().length === 2 && V.numLayers === 2 && V.layer(2).name === 'Background' && near(prop(V.layer(1), 'ADBE Scale').value[0], 1920 / 1080 * 100, 0.01), () => 'rebuilt, not copied ' + comps().map((x) => x.name).join());
    r = call('apply', 'socialSizes', asciiJSON({ v916: false, v11: false, v169: true }));
    check(!r.ok && r.code === 'noSizes', 'the comp is already 16:9 at 1080');
    r = call('apply', 'socialSizes', asciiJSON({ v916: false, v11: false, v45: true, res: '720', bg: 'none', queue: true }));
    const P = comps().find((x) => x.name === 'Main 4x5');
    check(r.ok && P && P.width === 720 && P.height === 900 && P.numLayers === 1 && ae.app.project.renderQueue.numItems === 1, 'portrait, no fill, queued');
  });

  // ---------------------------------------------------------------- My Looks
  test('my looks: save the rigs of a layer under a name, list them, put them on other layers, delete', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    rigged(call, c, s.en, 'shadow', { opacity: 33, distance: 40 });
    rigged(call, c, s.en, 'glow', {});
    c.select([s.en]);
    let r = call('query', 'lookLibrary', asciiJSON({ op: 'save', name: 'Neon / Title' }));
    check(r.ok && r.file === '/docs/SaaSFlow/Looks/Neon Title.sflook' && r.n === 2, () => JSON.stringify(r));
    check(call('query', 'lookLibrary', asciiJSON({ op: 'save', name: 'Neon / Title' })).code === 'lookExists', 'asks before replacing');
    check(call('query', 'lookLibrary', asciiJSON({ op: 'save', name: 'Neon / Title', force: true })).ok, 'replaced');
    r = call('query', 'lookLibrary', '{}');
    check(r.ok && r.looks.length === 1 && r.looks[0].name === 'Neon Title' && r.looks[0].rigs.slice().sort().join() === 'glow,shadow' && r.sel.slice().sort().join() === 'glow,shadow', () => JSON.stringify(r));
    c.select([s.cards[0], s.cards[1]]);
    r = call('apply', 'lookLibrary', asciiJSON({ file: '/docs/SaaSFlow/Looks/Neon Title.sflook' }));
    check(r.ok && r.n === 2 && r.msgKey === 'export.look', () => JSON.stringify(r));
    const op = (L) => fxOf(L, 'Shadow - Opacity').property(1).value;
    check(op(s.cards[0]) === 33 && op(s.cards[1]) === 33 && fxOf(s.cards[1], 'SaaSFlow | Glow'), 'same settings on both');
    check(call('apply', 'lookLibrary', asciiJSON({ file: '/docs/elsewhere.sflook' })).code === 'noLook', 'only looks from the looks folder');
    check(call('query', 'lookLibrary', asciiJSON({ op: 'delete', file: '/docs/other.sflook' })).code === 'fileMissing', 'deletes nothing outside it');
    check(call('query', 'lookLibrary', asciiJSON({ op: 'delete', file: '/docs/SaaSFlow/Looks/Neon Title.sflook' })).ok && call('query', 'lookLibrary', '{}').looks.length === 0, 'deleted');
    c.select([s.img]);
    check(call('query', 'lookLibrary', asciiJSON({ op: 'save', name: 'x' })).code === 'noRig', 'a layer without rigs has nothing to save');
  });
}
