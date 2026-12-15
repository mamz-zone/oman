/* SaaSFlow panel - the application: home grid, tool pages, controls, live preview and the live link
 * with After Effects (apply, read back, live updates, remove). */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, I18 = SF.i18n, t = I18.t, pick = I18.pick, icon = SF.icons.icon;

  // ------------------------------------------------------------------ helpers
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!attrs.hasOwnProperty(k)) { continue; }
        var v = attrs[k];
        if (v === undefined || v === null || v === false) { continue; }
        if (k === 'class') { e.className = v; }
        else if (k === 'html') { e.innerHTML = v; }
        else if (k === 'text') { e.textContent = v; }
        else if (k === 'style') { e.style.cssText = v; }
        else if (k.slice(0, 2) === 'on') { e.addEventListener(k.slice(2), v); }
        else { e.setAttribute(k, v === true ? '' : v); }
      }
    }
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); } });
    return e;
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('saasflow.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('saasflow.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function decimals(step) { var s = String(step); return s.indexOf('.') >= 0 ? Math.min(s.length - s.indexOf('.') - 1, 4) : 0; }
  function fmt(v, step) { var n = Number(v); if (!isFinite(n)) { return ''; } return n.toFixed(decimals(step || 1)); }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  // Arabic-insensitive search: drop marks, unify alef / ya / ta marbuta forms
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[ً-ٰٟـ]/g, '').replace(/[آأإ]/g, 'ا')
      .replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  }

  // ------------------------------------------------------------------ state
  var S = {
    lang: store.get('lang', 'ar'),
    theme: store.get('theme', 'dark'),
    view: 'home', cat: store.get('cat', 'all'), q: '',
    tool: null, p: {},
    host: { comp: null, sel: [] }, conn: 'connecting',
    linked: false, link: { layer: '', count: 0, enabled: true },
    selSig: null, interact: 0, deferRender: false, edits: {}, keys: {}, lastT: null
  };
  function meta() { return TL.meta[S.tool] || {}; }
  function comp() { return S.host.comp || { w: 1920, h: 1080 }; }

  var EASE_PRESETS = [
    ['smooth', 'Smooth', 'ناعم', [0.75, 0, 0.25, 1]],
    ['out', 'Ease out', 'تباطؤ', [0.16, 1, 0.3, 1]],
    ['in', 'Ease in', 'تسارع', [0.7, 0, 0.84, 0]],
    ['snappy', 'Snappy', 'حاد', [0.9, 0, 0.1, 1]],
    ['easy', 'Easy Ease', 'Easy Ease', [0.333, 0, 0.667, 1]],
    ['linear', 'Linear', 'خطي', [0.33, 0.33, 0.67, 0.67]]
  ];
  var ANCHOR_POS = [['tl', 'Top left', 'أعلى اليسار'], ['t', 'Top', 'الأعلى'], ['tr', 'Top right', 'أعلى اليمين'],
    ['l', 'Left', 'اليسار'], ['c', 'Center', 'المنتصف'], ['r', 'Right', 'اليمين'],
    ['bl', 'Bottom left', 'أسفل اليسار'], ['b', 'Bottom', 'الأسفل'], ['br', 'Bottom right', 'أسفل اليمين']];
  var TIMING = ['duration', 'delay', 'stagger', 'start', 'inDur', 'outDur', 'hold', 'transition', 'moveTime', 'holdTime', 'period', 'smooth', 'atPlayhead', 'blink', 'speed', 'steps', 'repeat'];
  var LOOK = ['blur', 'softness', 'roundness', 'padding', 'feather', 'dim', 'tintOpacity', 'border', 'borderWidth', 'size', 'depthScale', 'depthFade',
    'opacity', 'ambient', 'spread', 'blend', 'ragged', 'pixels', 'tint', 'ripple', 'focusScale', 'depthBlur'];

  // ------------------------------------------------------------------ params
  function textIsArabic() {
    var sel = S.host.sel || [];
    for (var i = 0; i < sel.length; i++) { if (sel[i].t === 'text' && sel[i].text) { return I18.hasArabic(sel[i].text); } }
    return !sel.length && S.lang === 'ar';
  }
  // ------------------------------------------------------------------ sizes in pixels follow the comp
  // A tool's sizes in pixels (sliders in px) are set for a comp 1080 pixels on its short side. On a bigger or
  // smaller comp the panel scales them, so a loader, a cursor or a shake is as big on a 4K comp as on an HD
  // one (2.1.0's check on a 2160x3840 comp: everything half size). The panel shows the comp's real pixels and
  // saves sizes for 1080 (_px), so they follow the next comp too.
  var PX_REF = 1080;
  function pxScale() {
    var c = S.host.comp;
    if (!c || !(c.w > 0) || !(c.h > 0)) { return 1; }
    return Math.min(Math.max(Math.round(Math.min(c.w, c.h) / PX_REF * 1000) / 1000, 0.25), 8);
  }
  function isPx(c) { return !!(c && c.type === 'sl' && c.m && c.m.unit === 'px'); }
  function pxRound(c, v) { var st = (c.m && c.m.step) || 1; return r4(Math.round(v / st) * st); }
  function ctrlOf(id, k) {
    var list = TL.controlsOf(id);
    for (var i = 0; i < list.length; i++) { if (list[i].id === k) { return list[i]; } }
    return null;
  }
  // the pixel sizes of tool id in p times f
  function pxTimes(id, p, f) {
    if (f === 1) { return p; }
    TL.controlsOf(id).forEach(function (c) { if (isPx(c) && typeof p[c.id] === 'number') { p[c.id] = pxRound(c, p[c.id] * f); } });
    return p;
  }
  // a preset's value for control k, at this comp's size
  function presetVal(k, v) { var c = ctrlById(k); return (isPx(c) && typeof v === 'number') ? pxRound(c, v * pxScale()) : v; }
  function defaultsFor(id) {
    var d = TL.defaults(id), m = TL.meta[id] || {};
    if (m.action === 'ease') { return withBlur({ x1: 0.75, y1: 0, x2: 0.25, y2: 1, side: 'both', scope: 'sel', split: 'auto' }, d); }
    if (m.action === 'anchor') { return { pos: 'c' }; }
    TL.controlsOf(id).forEach(function (c) { if (c.m && c.m.rtlFlip && textIsArabic()) { d[c.id] = (360 - d[c.id]) % 360; } });
    return pxTimes(id, d, pxScale());
  }
  // the motion blur values of a tool that otherwise sends only its own fields
  function withBlur(o, from) {
    if (from && from.hasOwnProperty('mb')) { o.mb = from.mb; o.mbAmount = from.mbAmount; }
    return o;
  }
  function loadParams(id) {
    var d = defaultsFor(id), s = store.get('p.' + id, null) || {}, f = pxScale();
    Object.keys(d).forEach(function (k) {
      if (!s.hasOwnProperty(k)) { return; }
      var a = d[k], b = s[k], c = ctrlOf(id, k);
      // sizes saved for 1080; ones saved before 2.1.1 (for no size in particular) give way to the scaled default
      if (isPx(c)) { if (s._px === PX_REF && typeof b === 'number') { d[k] = pxRound(c, b * f); } return; }
      if (a === null || Array.isArray(a)) { if (b === null || (Array.isArray(b) && b.length === 2)) { d[k] = b; } }
      else if (typeof a === typeof b) { d[k] = b; }
    });
    return d;
  }
  var saveTimer = 0;
  function saveParams() {
    clearTimeout(saveTimer);
    var id = S.tool, p = S.p, f = pxScale();
    saveTimer = setTimeout(function () { store.set('p.' + id, paramsToSave(id, p, f)); }, 400);
  }
  // what is saved of a tool's settings: its sizes for a comp 1080 pixels high
  function paramsToSave(id, p, f) {
    var o = {};
    Object.keys(p).forEach(function (k) { o[k] = p[k]; });
    pxTimes(id, o, 1 / f);
    o._px = PX_REF;
    return o;
  }
  function ctrlById(id) {
    var list = TL.controlsOf(S.tool);
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }
  // panel value -> host value
  function toHost(c, v) {
    if (!c) { return v; }
    if (c.type === 'pt') { if (!v || v.length !== 2) { return undefined; } var cc = comp(); return [Math.round(v[0] * cc.w * 100) / 100, Math.round(v[1] * cc.h * 100) / 100]; }
    return v;
  }
  function fromHost(vals) {
    var out = {}, cc = comp();
    Object.keys(vals).forEach(function (k) {
      var c = ctrlById(k), v = vals[k];
      if (k === 'enabled' || k === 'count') { out[k] = v; return; }
      if (!c) { return; }
      if (c.type === 'pt') { out[k] = (v && v.length >= 2) ? [r4(v[0] / cc.w), r4(v[1] / cc.h)] : null; }
      else if (c.type === 'co') { out[k] = String(v).toLowerCase(); }
      else if (c.type === 'cb') { out[k] = !!v; }
      else if (c.type === 'sl' || c.type === 'an') { out[k] = r4(Number(v)); }
      else if (c.type === 'ly') { out[k] = Math.round(Number(v)) || 0; }
      else { out[k] = v; }
    });
    return out;
  }
  function same(a, b) {
    if (typeof a === 'number' && typeof b === 'number') { return Math.abs(a - b) < 1e-4; }
    if (Array.isArray(a) && Array.isArray(b)) { return a.length === b.length && a.every(function (x, i) { return Math.abs(x - b[i]) < 2e-3; }); }
    if (typeof a === 'string' && typeof b === 'string') { return a.toLowerCase() === b.toLowerCase(); }
    return a === b;
  }
  // the values a tool sends to After Effects for params p
  function payloadFor(id, p) {
    var m = TL.meta[id] || {}, out = {};
    if (m.action === 'ease') { return withBlur({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, side: p.side || 'both', scope: p.scope || 'sel', split: p.split || 'auto' }, p); }
    if (m.action === 'anchor') { return { pos: p.pos || 'c' }; }
    TL.controlsOf(id).forEach(function (c) {
      var v = toHost(c, p[c.id]);
      if (v !== undefined) { out[c.id] = v; }
    });
    return out;
  }
  function payload() { return payloadFor(S.tool, S.p); }

  // ------------------------------------------------------------------ host link
  var polling = false;
  function selSignature() {
    var c = S.host.comp;
    if (!c) { return 'none'; }
    return c.id + '|' + (S.host.sel || []).map(function (s) { return s.i + ':' + s.n + ':' + (s.rigs || []).join('+') + ':' + (s.text || '') + ':' + (s.keys || 0); }).join(',');
  }
  function poll() {
    if (polling) { return; }
    polling = true;
    SF.host.call('state').then(function (r) {
      polling = false;
      if (!r || r.ok === false) {
        S.conn = 'err';
        S.host = { comp: null, sel: [] };
      } else {
        S.conn = SF.host.inAE ? 'ok' : 'demo';
        S.host = { comp: r.comp || null, sel: r.sel || [], v: r.v };
      }
      renderStatus();
      syncShutter();
      pxFollow();
      var sig = selSignature();
      if (sig !== S.selSig) {
        S.selSig = sig;
        renderBadges();
        if (S.view === 'tool') { refreshEnv(); readLink(); renderFoot(); }
      } else if (S.view === 'tool' && S.linked && Object.keys(S.keys).length && S.host.comp && S.host.comp.t !== S.lastT) {
        // the playhead moved: which settings sit on a key changes
        readLink();
      } else if (S.view === 'tool' && S.linked && Date.now() - S.interact > 1500 && ++idleReads % 3 === 0) {
        readLink();
      }
      S.lastT = S.host.comp ? S.host.comp.t : null;
    }, function () { polling = false; });
  }
  // another comp, another size: an open tool's sizes follow (a linked layer's own values come from After Effects)
  function pxFollow() {
    if (!S.host.comp) { return; }
    var f = pxScale(), f0 = S.pxF;
    S.pxF = f;
    if (!f0 || f0 === f || S.view !== 'tool' || !S.tool) { return; }
    if (!S.linked) { pxTimes(S.tool, S.p, f / f0); pushPreview(); }
    if (Date.now() - S.interact > 1200 && !typing()) { renderControls(); } else { S.deferRender = true; }
  }
  // the blur strength slider shows the comp's own shutter angle until it is moved
  function syncShutter() {
    var c = S.host.comp;
    if (S.view !== 'tool' || !S.tool || S.mbTouched || !c || c.sa === undefined || !S.p.hasOwnProperty('mbAmount')) { return; }
    var v = Math.round(c.sa / 1.8);
    if (S.p.mbAmount === v) { return; }
    S.p.mbAmount = v;
    pushPreview();
    if (S.p.mb) { if (Date.now() - S.interact > 1200 && !typing()) { renderControls(); } else { S.deferRender = true; } }
  }
  var idleReads = 0, readSeq = 0;
  function readLink() {
    var m = meta();
    if (!S.tool || m.action) { setLinked(false); return; }
    var my = ++readSeq, tool = S.tool;
    SF.host.call('read', tool).then(function (r) {
      if (my !== readSeq || tool !== S.tool) { return; }
      if (r && r.ok && r.found) {
        var vals = fromHost(r.values || {}), was = S.linked, changed = false;
        S.link = { layer: r.layer || '', count: r.count || 1, enabled: vals.enabled !== false };
        delete vals.enabled; delete vals.count;
        Object.keys(vals).forEach(function (k) {
          if (!S.p.hasOwnProperty(k) || busy(k)) { return; }
          if (!same(S.p[k], vals[k])) { S.p[k] = vals[k]; changed = true; }
        });
        S.linked = true;
        S.keys = r.keys || {};
        paintKeys();
        if (!was || changed) {
          if (Date.now() - S.interact > 1200 && !typing()) { renderControls(); } else { S.deferRender = true; }
        }
        pushPreview();
        renderFoot();
        renderStatus();
      } else { setLinked(false); }
    });
  }
  // a value the user changed in the last few seconds, or that is still on its way to After Effects, is not
  // replaced by what After Effects reports: that answer can be older than the edit (letters typed meanwhile)
  function busy(k) { return Date.now() - (S.edits[k] || 0) < 4000 || pend.hasOwnProperty(k) || inflight; }
  // the cursor is in one of the tool's text or number fields: redrawing the controls would replace it mid-word
  function typing() {
    var a = document.activeElement;
    return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.type !== 'range' && a.closest && a.closest('#controls'));
  }
  function setLinked(on) {
    if (!on) { S.keys = {}; }
    if (S.linked === on) { return; }
    S.linked = on;
    if (S.view === 'tool') { renderControls(); renderFoot(); renderStatus(); }
  }
  // live updates: coalesced and sent one at a time
  var pend = {}, pendTimer = 0, inflight = false, dirty = false;
  function queueUpdate(id, v) {
    if (!S.linked) { return; }
    pend[id] = v;
    if (!pendTimer) { pendTimer = setTimeout(flush, 90); }
  }
  var lastExprErr = '';
  function flush() {
    pendTimer = 0;
    if (inflight) { dirty = true; return; }
    var keys = Object.keys(pend);
    if (!keys.length) { return; }
    var body = {};
    keys.forEach(function (k) { var v = k === 'enabled' ? pend[k] : toHost(ctrlById(k), pend[k]); if (v !== undefined) { body[k] = v; } });
    pend = {};
    inflight = true;
    var tool = S.tool;
    SF.host.call('update', tool, body).then(function (r) {
      inflight = false;
      if (r && r.ok === false) {
        if (r.code === 'noRig') { setLinked(false); }
        else if (r.code !== 'noComp') { showErr(r); }
      }
      // a live edit can break an expression (say, a renamed control): report each new message once
      if (r && r.exprError && r.exprError.join() !== lastExprErr) { lastExprErr = r.exprError.join(); showWarnings({ warn: ['exprError'], exprError: r.exprError }); }
      if (dirty) { dirty = false; flush(); }
    });
  }

  // ------------------------------------------------------------------ toasts
  function toast(kind, msg) {
    var box = $('#toasts');
    var ico = kind === 'ok' ? 'check' : (kind === 'err' ? 'alert' : (kind === 'warn' ? 'alert' : 'info'));
    var n = el('div', { class: 'toast ' + kind, role: 'status' }, [el('span', { html: icon(ico) }), el('span', { text: msg })]);
    box.appendChild(n);
    while (box.children.length > 3) { box.removeChild(box.firstChild); }
    setTimeout(function () { n.classList.add('out'); setTimeout(function () { if (n.parentNode) { n.parentNode.removeChild(n); } }, 220); }, Math.max(kind === 'err' ? 4600 : 3000, Math.min(9000, String(msg).length * 55)));
  }
  function showErr(r) {
    var code = (r && r.code) || 'error', key = 'err.' + code, msg = t(key, { msg: (r && r.msg) || '' });
    // a dialog the user closed is not an error
    if (code === 'cancelled') { return; }
    if (msg === key) { msg = t('err.error', { msg: (r && (r.msg || r.code)) || '?' }); }
    toast('err', msg);
  }

  // ------------------------------------------------------------------ shell
  function buildShell() {
    var app = $('#app');
    app.innerHTML = '';
    app.appendChild(el('header', { class: 'top' }, [
      el('span', { html: SF.icons.logo }),
      el('div', { class: 'brand' }, [el('b', { text: 'SaaSFlow' }), el('span', { id: 'tagline' })]),
      el('div', { class: 'sp' }),
      el('button', { class: 'top-btn', id: 'btnSearch', onclick: function () { openPalette(); }, html: icon('search') }),
      el('button', { class: 'top-btn', id: 'btnLang', onclick: toggleLang }),
      el('button', { class: 'top-btn', id: 'btnTheme', onclick: toggleTheme }),
      el('button', { class: 'top-btn', id: 'btnAbout', onclick: function () { setView(S.view === 'about' ? (S.tool ? 'tool' : 'home') : 'about'); }, html: icon('info') })
    ]));
    app.appendChild(el('div', { class: 'status' }, [el('span', { class: 'dot', id: 'dot' }), el('span', { class: 'txt', id: 'statusTxt' }), el('span', { id: 'statusPill' })]));
    var views = el('div', { class: 'views' });
    // home
    views.appendChild(el('section', { class: 'view', id: 'vHome' }, [
      el('div', { class: 'home-head' }, [
        el('label', { class: 'search' }, [el('span', { html: icon('search') }), el('input', { id: 'q', type: 'search', autocomplete: 'off', spellcheck: 'false',
          oninput: function (e) { S.q = e.target.value; renderGrid(); },
          onkeydown: function (e) { if (e.key === 'Enter') { var f = $('#gridWrap .tcard'); if (f) { f.click(); } } } })]),
        el('div', { class: 'cats', id: 'cats' })
      ]),
      el('div', { class: 'grid-wrap', id: 'gridWrap' })
    ]));
    // tool
    var stageCanvas = el('canvas', { id: 'stage', width: 640, height: 360 });
    views.appendChild(el('section', { class: 'view off-end', id: 'vTool' }, [
      el('div', { class: 'tool-head' }, [
        el('button', { class: 'icon-btn flip-rtl', id: 'btnBack', onclick: function () { setView('home'); }, html: icon('back') }),
        el('div', { class: 'tool-title' }, [el('span', { class: 'ic', id: 'toolIc' }), el('div', { class: 'tt' }, [el('b', { id: 'toolName' }), el('small', { id: 'toolNeed' })])]),
        el('button', { class: 'icon-btn', id: 'btnReset', onclick: resetParams, html: icon('reset') })
      ]),
      // the preview stays in place; only the settings below it scroll
      el('div', { class: 'tool-preview', id: 'toolPreview' }, [
        el('div', { class: 'stage' }, [el('div', { class: 'stage-in' }, [
          stageCanvas,
          el('div', { class: 'tag' }, [el('span', { class: 'pill live', id: 'stageTag' })]),
          el('div', { class: 'hint', id: 'stageHint' })
        ])]),
        el('div', { class: 'transport' }, [
          el('button', { class: 'icon-btn', id: 'btnPlay', onclick: function () { stage.toggle(); renderPlay(); } }),
          el('button', { class: 'icon-btn', id: 'btnRestart', onclick: function () { stage.restart(); renderPlay(); }, html: icon('restart') }),
          el('input', { type: 'range', class: 'scrub', id: 'scrub', min: 0, max: 1000, step: 1, value: 0,
            onpointerdown: function () { scrubbing = true; stage.pause(); renderPlay(); },
            onpointerup: function () { scrubbing = false; },
            oninput: function (e) { stage.pause(); stage.seek(e.target.value / 1000 * stage.duration); renderPlay(); } }),
          el('span', { class: 'time', id: 'time' }),
          el('button', { class: 'icon-btn mini-toggle', id: 'btnMini', onclick: toggleMiniPreview })
        ])
      ]),
      el('div', { class: 'tool-body', id: 'toolBody', onscroll: function (e) { $('#toolPreview').classList.toggle('lifted', e.target.scrollTop > 2); } }, [
        el('div', { id: 'controls' })
      ]),
      el('div', { class: 'foot', id: 'foot' }, [
        el('div', { class: 'link-state', id: 'linkState' }),
        el('div', { class: 'foot-row' }, [
          el('button', { class: 'btn primary', id: 'btnApply', onclick: applyTool }),
          el('button', { class: 'btn ghost', id: 'btnRemove', onclick: removeTool })
        ])
      ])
    ]));
    // about
    views.appendChild(el('section', { class: 'view off-end', id: 'vAbout' }, [
      el('div', { class: 'tool-head' }, [
        el('button', { class: 'icon-btn flip-rtl', onclick: function () { setView(S.tool ? 'tool' : 'home'); }, html: icon('back') }),
        el('div', { class: 'tool-title' }, [el('b', { id: 'aboutTitle' })])
      ]),
      el('div', { class: 'tool-body about', id: 'aboutBody' })
    ]));
    app.appendChild(views);
    app.appendChild(el('div', { class: 'palette hidden', id: 'palette', onclick: function (e) { if (e.target.id === 'palette') { closePalette(); } } }, [
      el('div', { class: 'pal-box', role: 'dialog', 'aria-modal': 'true' }, [
        el('label', { class: 'search pal-search' }, [el('span', { html: icon('search') }), el('input', { id: 'palQ', type: 'search', autocomplete: 'off', spellcheck: 'false',
          oninput: function () { pal.idx = 0; renderPalette(); }, onkeydown: palKey })]),
        el('div', { class: 'pal-list', id: 'palList', role: 'listbox' }),
        el('div', { class: 'pal-foot', id: 'palFoot' })
      ])
    ]));
    app.appendChild(el('div', { class: 'toasts', id: 'toasts', 'aria-live': 'polite' }));
    stage = SF.createStage(stageCanvas, {
      onTick: onTick,
      onHandle: function (id, v) { setParam(id, [r4(v[0]), r4(v[1])], { noRender: true }); updatePointRow(id); },
      onHandleEnd: function () { saveParams(); }
    });
  }
  var stage = null, scrubbing = false, lastTimeTxt = '';
  // hide / show the preview screen (the transport stays). Until the user chooses, a very short panel
  // hides it by itself so the settings keep room to scroll.
  function previewHidden() {
    var choice = store.get('miniPreview', null);
    return choice === null ? window.innerHeight < 470 : !!choice;
  }
  function toggleMiniPreview() {
    store.set('miniPreview', !previewHidden());
    renderMini();
  }
  function renderMini() {
    var b = $('#btnMini'), box = $('#toolPreview'), mini = previewHidden();
    if (!b || !box) { return; }
    box.classList.toggle('mini', mini);
    b.innerHTML = icon(mini ? 'eye' : 'eyeOff');
    b.title = t(mini ? 'showPreview' : 'hidePreview');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', mini ? 'true' : 'false');
  }
  var lastPlaying = null;
  function onTick(tt, dur, playing) {
    // a sound that ends by itself flips the play button back
    if (playing !== lastPlaying) { lastPlaying = playing; renderPlay(); }
    if (!scrubbing) { var sc = $('#scrub'); if (sc) { sc.value = Math.round(tt / dur * 1000); sc.style.setProperty('--pct', (tt / dur * 100) + '%'); } }
    var txt = tt.toFixed(1) + ' / ' + dur.toFixed(1) + ' ' + t('secondsShort');
    if (txt !== lastTimeTxt) { lastTimeTxt = txt; $('#time').textContent = txt; }
  }
  function renderPlay() {
    var b = $('#btnPlay');
    b.innerHTML = icon(stage.playing ? 'pause' : 'play');
    b.title = t(stage.playing ? 'pause' : 'play');
  }

  // ------------------------------------------------------------------ chrome: language, theme, status
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme);
    var b = $('#btnTheme');
    b.innerHTML = icon(S.theme === 'dark' ? 'sun' : 'moon');
    b.title = t('theme');
  }
  function toggleTheme() { S.theme = S.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); applyTheme(); }
  function toggleLang() { S.lang = S.lang === 'ar' ? 'en' : 'ar'; store.set('lang', S.lang); applyLang(); }
  function applyLang() {
    I18.set(S.lang);
    $('#tagline').textContent = t('tagline');
    var bl = $('#btnLang');
    bl.innerHTML = icon('globe') + '<span>' + esc(t('langShort')) + '</span>';
    bl.title = t('language');
    $('#btnAbout').title = t('about');
    // the shortcut is shown only in a browser: inside After Effects the host gets key presses first (Ctrl/Cmd+K is Composition Settings there)
    $('#btnSearch').title = t('searchBtn') + (SF.host.inAE ? '' : (/Mac/i.test(navigator.platform || '') ? ' (⌘K)' : ' (Ctrl+K)'));
    $('#btnSearch').setAttribute('aria-label', t('searchBtn'));
    $('#palQ').placeholder = t('searchAll');
    $('#palFoot').textContent = t('searchKeys');
    $('#q').placeholder = t('search');
    $('#btnBack').title = t('back');
    $('#btnReset').title = t('reset');
    $('#btnRestart').title = t('restart');
    $('#stageTag').textContent = t('livePreview');
    renderMini();
    applyTheme();
    renderCats(); renderGrid(); renderStatus(); renderAbout();
    if (S.tool) { renderToolHead(); refreshEnv(); renderControls(); renderFoot(); renderPlay(); }
  }
  function renderStatus() {
    var dot = $('#dot'), txt = $('#statusTxt'), pill = $('#statusPill');
    dot.className = 'dot';
    var c = S.host.comp, sel = S.host.sel || [];
    if (S.conn === 'connecting') { txt.textContent = t('connecting'); }
    else if (S.conn === 'err') { dot.className = 'dot err'; txt.textContent = t('err.noHost'); }
    else if (!c) { txt.textContent = t('noComp'); }
    else {
      dot.className = 'dot on';
      var s = sel.length === 0 ? t('selNone') : (sel.length === 1 ? t('selOne') : t('selMany', { n: sel.length }));
      txt.innerHTML = '<b>' + esc(c.name) + '</b> · ' + esc(s) + (S.conn === 'demo' ? ' · ' + esc(t('demo')) : '');
    }
    pill.innerHTML = (S.view === 'tool' && S.linked) ? '<span class="pill live">' + esc(t('liveLink')) + '</span>' : '';
  }

  // ------------------------------------------------------------------ home
  function renderCats() {
    var box = $('#cats');
    box.innerHTML = '';
    ['all'].concat(TL.cats).forEach(function (c) {
      var n = c === 'all' ? TL.list.length : TL.list.filter(function (id) { return TL.meta[id].cat === c; }).length;
      if (!n) { return; }
      box.appendChild(el('button', { class: 'cat' + (S.cat === c ? ' on' : ''), text: c === 'all' ? t('all') : t('cat.' + c),
        onclick: function () { S.cat = c; store.set('cat', c); renderCats(); renderGrid(); $('#gridWrap').scrollTop = 0; } }));
    });
    // one scrolling row: the mouse wheel scrolls it sideways, the chosen group stays in view
    if (!box.sfWheel) {
      box.sfWheel = true;
      box.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { box.scrollLeft += (document.documentElement.dir === 'rtl' ? -1 : 1) * e.deltaY; e.preventDefault(); }
      }, { passive: false });
    }
    var on = $('.cat.on', box);
    if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
  }
  function rigOnSelection(id) {
    var sel = S.host.sel || [];
    for (var i = 0; i < sel.length; i++) { if ((sel[i].rigs || []).indexOf(id) >= 0) { return true; } }
    return false;
  }
  function toolCard(id) {
    var m = TL.meta[id];
    var card = el('button', { class: 'tcard', 'data-id': id, onclick: function () { openTool(id); } }, [
      el('span', { class: 'ic', html: icon(id) }),
      el('span', { class: 'nm', text: pick(m.name) }),
      el('span', { class: 'ds', text: pick(m.desc) }),
      el('span', { class: 'badge', html: rigOnSelection(id) ? '<span class="pill live">' + esc(t('liveLink')) + '</span>' : '' })
    ]);
    if (m.action) { return el('div', { class: 'tcell' }, [card]); }
    var qa = el('button', { class: 'qa' + (m.cat === 'quick' ? ' hot' : ''), title: t('quickApply'), 'aria-label': pick(m.name) + ' · ' + t('quickApply'),
      html: icon('bolt'), onclick: function (e) { e.stopPropagation(); quickApply(id, qa); } });
    return el('div', { class: 'tcell' }, [card, qa]);
  }
  function renderGrid() {
    var wrap = $('#gridWrap');
    wrap.innerHTML = '';
    var q = norm(S.q.trim());
    var ids = TL.list.filter(function (id) {
      var m = TL.meta[id];
      if (S.cat !== 'all' && m.cat !== S.cat) { return false; }
      if (!q) { return true; }
      var tx = toolText(id);
      return q.split(/\s+/).every(function (w) { return tx.indexOf(w) >= 0; });
    });
    if (!ids.length) { wrap.appendChild(el('div', { class: 'empty', text: t('noResults') })); return; }
    if (!q) {
      // a group: its sections; all tools: every group with its sections
      (S.cat === 'all' ? TL.cats : [S.cat]).forEach(function (c) {
        var secs = TL.sectionsOf(c).filter(function (sec) { return ids.some(function (id) { return TL.meta[id].sec === sec; }); });
        if (!secs.length) { return; }
        if (S.cat === 'all') { wrap.appendChild(el('div', { class: 'grp-title', text: t('cat.' + c) })); }
        secs.forEach(function (sec) {
          var list = ids.filter(function (id) { return TL.meta[id].sec === sec; });
          wrap.appendChild(el('div', { class: 'sec-title' }, [el('span', { text: pick(TL.secName[sec]) }), el('small', { text: String(list.length) })]));
          wrap.appendChild(el('div', { class: 'grid' }, list.map(toolCard)));
        });
      });
    } else {
      wrap.appendChild(el('div', { class: 'grid' }, ids.map(toolCard)));
    }
  }
  function renderBadges() {
    var cards = document.querySelectorAll('#gridWrap .tcard');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-id');
      $('.badge', cards[i]).innerHTML = rigOnSelection(id) ? '<span class="pill live">' + esc(t('liveLink')) + '</span>' : '';
    }
  }

  // ------------------------------------------------------------------ global search (header button; Ctrl/Cmd+K or / in a browser)
  // Finds tools by name, keyword, description or category, and settings by label or option, in both
  // languages (Arabic letter forms and marks are normalised). Enter opens the tool at that setting.
  var pal = { items: [], idx: 0 };
  function toolText(id) {
    var m = TL.meta[id];
    return norm([m.name.join(' '), (m.kw || []).join(' '), m.desc.join(' '), I18.both('cat.' + m.cat), (TL.secName[m.sec] || []).join(' '), id].join(' '));
  }
  function tokens(q) { return norm(q).split(/\s+/).filter(Boolean); }
  function scoreText(toks, text, base) {
    for (var i = 0; i < toks.length; i++) { if (text.indexOf(toks[i]) < 0) { return 0; } }
    return base;
  }
  function searchAll(q) {
    var toks = tokens(q), out = [];
    if (!toks.length) { return out; }
    var whole = toks.join(' ');
    TL.list.forEach(function (id, order) {
      var m = TL.meta[id], names = norm(m.name.join(' ')), kw = norm((m.kw || []).join(' '));
      var sc = 0;
      if (norm(m.name[0]).indexOf(whole) === 0 || norm(m.name[1]).indexOf(whole) === 0) { sc = 100; }
      else { sc = scoreText(toks, names, 80) || scoreText(toks, names + ' ' + kw, 60) || scoreText(toks, toolText(id), 35); }
      if (sc) { out.push({ kind: 'tool', id: id, score: sc - order * 0.01 }); }
      TL.controlsOf(id).forEach(function (c) {
        var lbl = norm(c.en + ' ' + c.ar), opts = norm((c.items || []).map(function (it) { return it[1] + ' ' + it[2]; }).join(' '));
        var s2 = scoreText(toks, lbl, 30) || scoreText(toks, lbl + ' ' + opts, 18) || scoreText(toks, lbl + ' ' + opts + ' ' + names, 12);
        if (!s2) { return; }
        // the option that matched, shown next to the setting's name
        var opt = null;
        if (s2 < 30) {
          (c.items || []).some(function (it) {
            var o = norm(it[1] + ' ' + it[2]);
            if (toks.some(function (tk) { return o.indexOf(tk) >= 0 && lbl.indexOf(tk) < 0; })) { opt = [it[1], it[2]]; return true; }
            return false;
          });
        }
        out.push({ kind: 'set', id: id, ctrl: c.id, opt: opt, score: s2 - order * 0.01 });
      });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    // settings matched only through the tool name add noise when that tool is already listed
    var seenTool = {};
    out.forEach(function (r) { if (r.kind === 'tool') { seenTool[r.id] = true; } });
    out = out.filter(function (r) { return r.kind === 'tool' || r.score >= 17 || !seenTool[r.id]; });
    return out.slice(0, 40);
  }
  function recentTools() { return store.get('recent', []).filter(function (id) { return !!TL.meta[id]; }); }
  function remember(id) {
    var r = recentTools().filter(function (x) { return x !== id; });
    r.unshift(id);
    store.set('recent', r.slice(0, 6));
  }
  function openPalette() {
    var p = $('#palette');
    p.classList.remove('hidden');
    var q = $('#palQ');
    q.value = '';
    pal.idx = 0;
    renderPalette();
    setTimeout(function () { q.focus(); }, 0);
  }
  function closePalette() { $('#palette').classList.add('hidden'); }
  function paletteOpen() { return !$('#palette').classList.contains('hidden'); }
  function ctrlLabel(id, cid) {
    var list = TL.controlsOf(id);
    for (var i = 0; i < list.length; i++) { if (list[i].id === cid) { return S.lang === 'ar' ? (list[i].ar || list[i].en) : list[i].en; } }
    return cid;
  }
  function renderPalette() {
    var q = $('#palQ').value, box = $('#palList');
    box.innerHTML = '';
    var res = searchAll(q), sections = [];
    if (!tokens(q).length) {
      var rec = recentTools();
      if (rec.length) { sections.push([t('recent'), rec.map(function (id) { return { kind: 'tool', id: id }; })]); }
      sections.push([t('allTools'), TL.list.map(function (id) { return { kind: 'tool', id: id }; })]);
    } else {
      var tl = res.filter(function (r) { return r.kind === 'tool'; }), st = res.filter(function (r) { return r.kind === 'set'; });
      if (tl.length) { sections.push([t('tools'), tl]); }
      if (st.length) { sections.push([t('settingsFound'), st]); }
    }
    pal.items = [];
    if (!sections.length) { box.appendChild(el('div', { class: 'empty', text: t('noResults') })); return; }
    sections.forEach(function (sec) {
      box.appendChild(el('div', { class: 'pal-sec', text: sec[0] }));
      sec[1].forEach(function (r) {
        var m = TL.meta[r.id], k = pal.items.length;
        var title = r.kind === 'tool' ? pick(m.name) : ctrlLabel(r.id, r.ctrl) + (r.opt ? ': ' + pick(r.opt) : '');
        var sub = r.kind === 'tool' ? pick(TL.secName[m.sec]) + ' · ' + pick(m.desc) : t('settingIn', { tool: pick(m.name), group: pick(TL.secName[m.sec]) });
        var item = el('button', { class: 'pal-item' + (k === pal.idx ? ' on' : ''), role: 'option', 'data-k': k,
          onclick: function () { choosePalette(r); }, onmousemove: function () { if (pal.idx !== k) { pal.idx = k; markPalette(); } } }, [
          el('span', { class: 'ic', html: icon(r.kind === 'tool' ? r.id : 'sliders') }),
          el('span', { class: 'tx' }, [el('b', { text: title }), el('small', { text: sub })]),
          r.kind === 'set' ? el('span', { class: 'pal-tool', html: icon(r.id) }) : null
        ]);
        pal.items.push({ r: r, node: item });
        box.appendChild(item);
      });
    });
    markPalette();
  }
  function markPalette() {
    pal.items.forEach(function (it, k) { it.node.classList.toggle('on', k === pal.idx); it.node.setAttribute('aria-selected', k === pal.idx ? 'true' : 'false'); });
    var cur = pal.items[pal.idx];
    if (cur && cur.node.scrollIntoView) { cur.node.scrollIntoView({ block: 'nearest' }); }
  }
  function palKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      var n = pal.items.length;
      if (n) { pal.idx = (pal.idx + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; markPalette(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var cur = pal.items[pal.idx];
      if (cur) { choosePalette(cur.r); }
    } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
  }
  function choosePalette(r) {
    closePalette();
    if (S.tool !== r.id || S.view !== 'tool') { openTool(r.id); }
    if (r.kind === 'set') { setTimeout(function () { focusControl(r.ctrl); }, 340); }
  }
  // scrolls a setting into view and flashes it (controls that are hidden right now are skipped)
  function focusControl(cid) {
    var row = document.querySelector('#controls [data-ctrl="' + cid + '"]');
    if (!row) { return; }
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
  }

  // ------------------------------------------------------------------ views
  function setView(v) {
    S.view = v;
    var home = $('#vHome'), tool = $('#vTool'), about = $('#vAbout');
    home.className = 'view' + (v === 'home' ? '' : ' off-start');
    tool.className = 'view' + (v === 'tool' ? '' : (v === 'about' ? ' off-start' : ' off-end'));
    about.className = 'view' + (v === 'about' ? '' : ' off-end');
    if (v === 'tool') { stage.start(); } else { stage.stop(); }
    if (v === 'home') { renderBadges(); }
    renderStatus();
  }
  function openTool(id) {
    remember(id);
    S.tool = id;
    S.pxF = pxScale();
    S.p = loadParams(id);
    S.mbTouched = false;
    S.linked = false;
    S.link = { layer: '', count: 0, enabled: true };
    pend = {};
    renderToolHead();
    refreshEnv();
    stage.set(id, S.p, previewEnv());
    stage.reset();
    renderPlay();
    renderControls();
    renderFoot();
    $('#toolBody').scrollTop = 0;
    setView('tool');
    readLink();
  }
  function renderToolHead() {
    var m = meta();
    $('#toolIc').innerHTML = icon(S.tool);
    $('#toolName').textContent = pick(m.name);
    $('#toolNeed').textContent = t('need.' + m.need);
  }

  // ------------------------------------------------------------------ preview
  // the text tools in Premiere Pro preview what they will draw: your text at its size and place in the sequence's frame
  function ppTextTool() { return !!(SF.host.app === 'PPRO' && SF.ppText && SF.ppText.on(S.tool)); }
  function previewEnv() {
    if (ppTextTool()) { return SF.ppText.envOf(S.tool, S.p, comp(), S.lang, t); }
    var m = meta(), sel = S.host.sel || [], textSel = null, i;
    for (i = 0; i < sel.length; i++) { if (sel[i].t === 'text' && sel[i].text) { textSel = sel[i]; break; } }
    var kind = m.preview || 'ui', tgt;
    if (sel.length) { tgt = sel[0].t === 'text' ? 'text' : 'card'; }
    else { tgt = (kind === 'text' || kind === 'reveal') ? 'text' : 'card'; }
    if (kind === 'text' && S.tool !== 'gradientReveal') { tgt = 'text'; }
    var c = comp();
    return {
      text: textSel ? textSel.text : t(S.lang === 'ar' ? 'sampleAr' : 'sampleEn'), fromLayer: !!textSel,
      target: tgt, lang: S.lang, n: sel.length, compW: c.w || 1920, compH: c.h || 1080, fps: c.fps || 30
    };
  }
  function refreshEnv() {
    if (!S.tool) { return; }
    var env = previewEnv();
    stage.env(env);
    var hint = '', m = meta(), P = SF.previews[S.tool];
    if (m.pointer) { hint = t('hoverHint'); }
    else if (P && P.handles && P.handles(S.p, { t: 0, dur: 1 }).length) { hint = t('dragHint'); }
    else if (P && P.hint) { hint = pick(typeof P.hint === 'function' ? P.hint(S.p) : P.hint); }
    else if (env.fromLayer && env.target === 'text') { hint = t('previewText') + ': ' + t('fromLayer'); }
    $('#stageHint').textContent = hint;
  }
  function pushPreview() { stage.params(S.p); }

  // ------------------------------------------------------------------ controls
  function groupOf(c) {
    if (c.m && c.m.group) { return c.m.group; }
    if (c.type === 'pt') { return 'points'; }
    if (TIMING.indexOf(c.id) >= 0) { return 'timing'; }
    if (c.type === 'co' || LOOK.indexOf(c.id) >= 0) { return 'look'; }
    return 'settings';
  }
  function visible(c) {
    var m = c.m || {};
    if (m.linkedOnly && !S.linked) { return false; }
    if (c.extra && c.extra.applyOnly && S.linked) { return false; }
    if (typeof m.vis === 'function') { try { return !!m.vis(S.p); } catch (e) { return true; } }
    return true;
  }
  function label(c) { return S.lang === 'ar' ? (c.ar || c.en) : c.en; }
  function setParam(id, v, o) {
    o = o || {};
    S.p[id] = v;
    S.interact = Date.now();
    S.edits[id] = S.interact;
    if (id === 'mbAmount') { S.mbTouched = true; }
    pushPreview();
    var c = ctrlById(id);
    if (S.linked && (!c || !(c.extra && c.extra.applyOnly)) && !(c && c.extra && !c.extra.live)) { queueUpdate(id, v); }
    if (!o.noSave) { saveParams(); }
    if (o.rerender) { renderControls(); }
    if (id === 'style' || id === 'pin1' || id === 'pin2' || id === 'pin3' || (/^pp[A-Z]/.test(id) && ppTextTool())) { refreshEnv(); }
  }
  // ------------------------------------------------------------------ keyframes on a setting
  // a diamond beside every slider, angle, colour and switch of the tool: a key at the playhead (again: off),
  // right-click clears the setting's keys; arrows step to its previous / next key once it has some
  var KEYABLE = { sl: 1, an: 1, co: 1, cb: 1 };
  function keyable(c) {
    var d = (window.SF_DEFS || {})[S.tool] || {};
    return !!(c && c.host && KEYABLE[c.type] && !d.noKeys && !d.action && !meta().action);
  }
  function keyBox(c) {
    if (!keyable(c)) { return null; }
    var k = S.keys[c.id];
    var box = el('span', { class: 'kf' + (k ? ' has' : ''), 'data-kf': c.id });
    box.appendChild(el('button', { class: 'kf-step', title: t('kf.prev'), 'aria-label': t('kf.prev'), html: icon('kprev'), onclick: function () { keyOp(c, 'prev'); } }));
    box.appendChild(el('button', { class: 'kf-btn' + (k && k.on ? ' on' : ''), title: t('kf.toggle'), 'aria-label': t('kf.toggle'), 'aria-pressed': k && k.on ? 'true' : 'false', html: icon('diamond'),
      onclick: function () { keyOp(c, 'toggle'); }, oncontextmenu: function (e) { e.preventDefault(); if (S.keys[c.id]) { keyOp(c, 'clear'); } } }));
    box.appendChild(el('button', { class: 'kf-step', title: t('kf.next'), 'aria-label': t('kf.next'), html: icon('knext'), onclick: function () { keyOp(c, 'next'); } }));
    return box;
  }
  // the diamonds follow the key states without redrawing the controls
  function paintKeys() {
    var list = document.querySelectorAll('#controls [data-kf]');
    for (var i = 0; i < list.length; i++) {
      var id = list[i].getAttribute('data-kf'), k = S.keys[id], b = list[i].querySelector('.kf-btn');
      list[i].classList.toggle('has', !!k);
      if (b) { b.classList.toggle('on', !!(k && k.on)); b.setAttribute('aria-pressed', k && k.on ? 'true' : 'false'); }
    }
  }
  var keyBusy = false;
  function keyOp(c, op) {
    if (keyBusy) { return; }
    var tool = S.tool;
    var body = { id: c.id, op: op };
    if (op === 'toggle') { var hv = toHost(c, S.p[c.id]); if (hv !== undefined) { body.value = c.type === 'cb' ? (hv ? 1 : 0) : hv; } }
    keyBusy = true;
    // not on a layer yet: apply the tool first (with these settings), then key it
    var first = S.linked ? Promise.resolve({ ok: true }) : SF.host.call('apply', tool, payload());
    first.then(function (ra) {
      if (!ra || !ra.ok) { keyBusy = false; showErr(ra); return null; }
      return SF.host.call('key', tool, body).then(function (r) {
        keyBusy = false;
        if (tool !== S.tool) { return; }
        if (!r || !r.ok) { showErr(r); return; }
        var had = !!(S.keys[c.id] && S.keys[c.id].on);
        S.keys = r.keys || {};
        if (!S.linked) { toast('ok', t('kf.applyFirst')); S.selSig = null; poll(); setTimeout(readLink, 120); }
        else if (op === 'clear') { toast('ok', t('kf.cleared')); }
        else if (op === 'toggle') { toast('ok', had ? t('kf.removed') : t('kf.added')); }
        if (S.host.comp && r.time !== null && r.time !== undefined) { S.host.comp.t = r.time; S.lastT = r.time; }
        // the value on this frame (a step to another key, a removed key)
        if (r.values) {
          var vals = fromHost(r.values), ch = false;
          delete vals.enabled; delete vals.count;
          Object.keys(vals).forEach(function (k) { if (S.p.hasOwnProperty(k) && !same(S.p[k], vals[k])) { S.p[k] = vals[k]; ch = true; } });
          if (ch) { pushPreview(); saveParams(); if (!typing()) { renderControls(); return; } }
        }
        paintKeys();
      });
    }, function (e) { keyBusy = false; showErr(e && e.code ? e : { code: 'error', msg: String(e) }); });
  }
  function sliderRow(c) {
    var m = c.m || {}, unit = m.unit === 's' ? t('secondsShort') : (m.unit === 'f' ? t('framesShort') : (m.unit || ''));
    var min = m.min !== undefined ? m.min : 0, max = m.max !== undefined ? m.max : Math.max(100, Math.abs(c.def || 0) * 2), step = m.step !== undefined ? m.step : 1;
    if (c.type === 'an') { min = 0; max = 360; step = 1; unit = '°'; }
    // pixel sizes: the range of a comp this size
    if (isPx(c)) { var pf = pxScale(); min = pxRound(c, min * pf); max = pxRound(c, max * pf); }
    var v = Number(S.p[c.id]);
    if (!isFinite(v)) { v = Number(c.def) || 0; }
    var lbl = el('div', { class: 'lbl' }, [el('span', { text: label(c) })]);
    if (m.input === 'number') {
      var n0 = el('input', { class: 'num wide', type: 'text', inputmode: 'decimal', value: fmt(v, step),
        onchange: function (e) { var x = parseFloat(String(e.target.value).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(',', '.')); if (isFinite(x)) { setParam(c.id, x); } e.target.value = fmt(S.p[c.id], step); },
        onkeydown: function (e) { if (e.key === 'Enter') { e.target.blur(); } } });
      return el('div', { class: 'row inline' }, [lbl, n0]);
    }
    var pct = function (x) { return ((Math.min(Math.max(x, min), max) - min) / ((max - min) || 1) * 100) + '%'; };
    var range = el('input', { type: 'range', min: min, max: max, step: step, value: Math.min(Math.max(v, min), max) });
    range.style.setProperty('--pct', pct(v));
    var numIn = el('input', { class: 'num', type: 'text', inputmode: 'decimal', value: fmt(v, step) });
    range.addEventListener('input', function () {
      var x = Number(range.value);
      range.style.setProperty('--pct', pct(x));
      numIn.value = fmt(x, step);
      setParam(c.id, x, { noSave: true });
    });
    range.addEventListener('change', function () { saveParams(); });
    numIn.addEventListener('change', function () {
      var x = parseFloat(String(numIn.value).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(',', '.'));
      if (!isFinite(x)) { numIn.value = fmt(S.p[c.id], step); return; }
      range.value = Math.min(Math.max(x, min), max);
      range.style.setProperty('--pct', pct(x));
      numIn.value = fmt(x, step);
      setParam(c.id, x);
    });
    numIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { numIn.blur(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        var x = Number(S.p[c.id]) + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
        x = Math.round(x / step) * step;
        numIn.value = fmt(x, step); range.value = Math.min(Math.max(x, min), max); range.style.setProperty('--pct', pct(x));
        setParam(c.id, x);
      }
    });
    var kb = keyBox(c);
    if (kb) { lbl.appendChild(kb); }
    return el('div', { class: 'row' }, [lbl, el('div', { class: 'slider-line' }, [range, numIn, el('span', { class: 'unit', text: unit })])]);
  }
  function switchRow(c) {
    var on = S.p[c.id] !== false && !!S.p[c.id];
    var sw = el('button', { class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label(c),
      onclick: function () { var nv = !(S.p[c.id] === true); setParam(c.id, nv, { rerender: true }); } });
    return el('div', { class: 'row inline' }, [el('div', { class: 'lbl' }, [el('span', { text: label(c) }), keyBox(c)]), sw]);
  }
  function colorRow(c) {
    var v = String(S.p[c.id] || c.def || '#ffffff');
    var hex = el('span', { class: 'hex', text: v });
    var sw = el('span', { class: 'swatch', style: 'background:' + v });
    var inp = el('input', { type: 'color', value: v, 'aria-label': label(c) });
    inp.addEventListener('input', function () { sw.style.background = inp.value; hex.textContent = inp.value; setParam(c.id, inp.value, { noSave: true }); });
    inp.addEventListener('change', function () { saveParams(); });
    sw.appendChild(inp);
    return el('div', { class: 'row inline' }, [el('div', { class: 'lbl' }, [el('span', { text: label(c) }), keyBox(c)]), el('div', { class: 'color' }, [hex, sw])]);
  }
  function choiceRow(c) {
    var m = c.m || {}, items = c.items || [];
    var chips = m.ui === 'chips' || items.length > 4;
    var box = el('div', { class: chips ? 'chips' : 'seg', role: 'radiogroup', 'aria-label': label(c) });
    items.forEach(function (it) {
      var on = S.p[c.id] === it[0];
      box.appendChild(el('button', { class: on ? 'on' : '', role: 'radio', 'aria-checked': on ? 'true' : 'false', text: S.lang === 'ar' ? (it[2] || it[1]) : it[1],
        onclick: function () { if (S.p[c.id] !== it[0]) { setParam(c.id, it[0], { rerender: true }); } } }));
    });
    return el('div', { class: 'row' }, [el('div', { class: 'lbl' }, [el('span', { text: label(c) })]), box]);
  }
  function textInput(c) {
    var multi = !!(c.m && c.m.multi);
    var inp = multi ? el('textarea', { class: 'text-in multi', rows: '2', dir: 'auto', spellcheck: 'false' }) : el('input', { class: 'text-in', type: 'text', value: S.p[c.id] || '', dir: 'auto', spellcheck: 'false' });
    if (multi) { inp.value = S.p[c.id] || ''; }
    inp.addEventListener('input', function () { setParam(c.id, inp.value, { noSave: true }); });
    inp.addEventListener('change', function () { saveParams(); });
    return el('div', {}, [el('div', { class: 'lbl' }, [el('span', { text: label(c) })]), inp]);
  }
  function pointText(v) { if (!v || v.length !== 2) { return t('auto'); } var cc = comp(); return Math.round(v[0] * cc.w) + ', ' + Math.round(v[1] * cc.h); }
  function pointRow(c) {
    return el('div', { class: 'row inline' }, [
      el('div', { class: 'lbl' }, [el('span', { text: label(c) })]),
      el('span', { class: 'hex', 'data-pt': c.id, text: pointText(S.p[c.id]) }),
      el('button', { class: 'icon-btn mini', title: t('reset'), html: icon('reset'),
        onclick: function () { var d = c.def && c.def.slice ? c.def.slice() : null; setParam(c.id, d); updatePointRow(c.id); } })
    ]);
  }
  // a layer of the open comp (0 = none); the list comes with the host state
  function layerRow(c) {
    var ls = comp().ls || [], cur = Math.round(Number(S.p[c.id])) || 0;
    var sel = el('select', { class: 'layer-in', 'aria-label': label(c) });
    sel.appendChild(el('option', { value: '0', text: t('none') }));
    ls.forEach(function (it) { var o = el('option', { value: String(it[0]), text: it[0] + '. ' + it[1] }); if (it[0] === cur) { o.selected = true; } sel.appendChild(o); });
    if (cur && !ls.some(function (it) { return it[0] === cur; })) { sel.appendChild(el('option', { value: String(cur), text: '#' + cur, selected: 'selected' })); }
    sel.value = String(cur);
    sel.addEventListener('change', function () { setParam(c.id, Number(sel.value) || 0); });
    return el('div', { class: 'row inline' }, [el('div', { class: 'lbl' }, [el('span', { text: label(c) })]), sel]);
  }
  function updatePointRow(id) { var s = document.querySelector('[data-pt="' + id + '"]'); if (s) { s.textContent = pointText(S.p[id]); } }
  var GROUPS = [['ppText', 'ppTextGroup'], ['sound', 'soundGroup'], ['settings', 'settings'], ['look', 'look'], ['anim', 'animation'], ['timing', 'timing'], ['motion', 'motionBlur'], ['points', 'points']];
  function renderControls() {
    S.deferRender = false;
    var box = $('#controls'), body = $('#toolBody'), scroll = body.scrollTop;
    box.innerHTML = '';
    var m = meta();
    if (m.action === 'ease' && !m.widget) { box.appendChild(easeEditor()); }
    else if (m.action === 'anchor') { box.appendChild(anchorPicker()); }
    // tools with their own editor (effect stack, curve library, sound browser ...): js/tools/*.js register SF.widgets[name]
    if (m.widget && SF.widgets && SF.widgets[m.widget]) {
      try { var wg = SF.widgets[m.widget](widgetApi()); if (wg) { box.appendChild(wg); } } catch (eW) { if (window.console) { console.error(eW); } }
    }
    if (m.presets && m.presets.length) { box.appendChild(presetsGroup(m.presets)); }
    var list = TL.controlsOf(S.tool).filter(visible);
    GROUPS.forEach(function (gp) {
      var items = list.filter(function (c) { return groupOf(c) === gp[0]; });
      if (!items.length) { return; }
      var g = el('div', { class: 'group' }, [el('div', { class: 'group-title', text: t(gp[1]) })]);
      for (var i = 0; i < items.length; i++) {
        var c = items[i];
        if (c.type === 'text' && c.m && c.m.half && items[i + 1] && items[i + 1].type === 'text') {
          g.appendChild(el('div', { class: 'row pair', 'data-ctrl': c.id }, [textInput(c), textInput(items[i + 1])]));
          i++;
          continue;
        }
        var row = null;
        if (c.type === 'sl' || c.type === 'an') { row = sliderRow(c); }
        else if (c.type === 'cb') { row = switchRow(c); }
        else if (c.type === 'co') { row = colorRow(c); }
        else if (c.type === 'dd') { row = choiceRow(c); }
        else if (c.type === 'text') { row = el('div', { class: 'row' }, [textInput(c)]); }
        else if (c.type === 'pt') { row = pointRow(c); }
        else if (c.type === 'ly') { row = layerRow(c); }
        if (row && c.m && c.m.hint) { row.appendChild(el('div', { class: 'row-hint', text: pick(c.m.hint) })); }
        if (row) { row.setAttribute('data-ctrl', c.id); g.appendChild(row); }
      }
      box.appendChild(g);
    });
    if (!m.action && !S.linked) {
      box.appendChild(el('div', { class: 'note' }, [el('span', { html: icon('link') }), el('span', { text: t('tip.linked') })]));
    }
    body.scrollTop = scroll;
    refreshEnv();
  }

  // ready-made settings (meta.presets: [{ n: [en, ar], p: { control: value } }]): a click loads one (live on a linked
  // layer), a double-click loads and applies it
  function presetOn(ps) { return Object.keys(ps.p).every(function (k) { return same(S.p[k], presetVal(k, ps.p[k])); }); }
  function usePreset(ps) {
    Object.keys(ps.p).forEach(function (k) { setParam(k, presetVal(k, ps.p[k]), { noSave: true }); });
    saveParams();
    renderControls();
  }
  function presetsGroup(list) {
    var g = el('div', { class: 'group' }, [el('div', { class: 'group-title', text: t('presets') })]);
    var pr = el('div', { class: 'presets' });
    list.forEach(function (ps) {
      var on = presetOn(ps);
      pr.appendChild(el('button', { class: on ? 'on' : '', 'aria-pressed': on ? 'true' : 'false', text: pick(ps.n), title: t('presetTip'),
        onclick: function () { usePreset(ps); }, ondblclick: function () { usePreset(ps); applyTool(); } }));
    });
    g.appendChild(pr);
    return g;
  }

  // Smart Ease: bezier editor
  function easeEditor() {
    var g = el('div', { class: 'group' }, [el('div', { class: 'group-title', text: t('curve') })]);
    var box = el('div', { class: 'ease-editor' }), cv = el('canvas');
    box.appendChild(cv);
    var read = el('div', { class: 'ease-read hex' });
    var Y0 = -0.4, Y1 = 1.4, PAD = 16, drag = null;
    function geo() { var r = cv.getBoundingClientRect(); return { w: r.width, h: r.height }; }
    function X(x, G) { return PAD + x * (G.w - 2 * PAD); }
    function Y(y, G) { return PAD + (Y1 - y) / (Y1 - Y0) * (G.h - 2 * PAD); }
    function draw() {
      var G = geo();
      if (!G.w) { return; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cv.width = Math.round(G.w * dpr); cv.height = Math.round(G.h * dpr);
      var x = cv.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, G.w, G.h);
      var light = S.theme === 'light', lineC = light ? 'rgba(91,33,182,.16)' : 'rgba(196,181,253,.14)';
      x.strokeStyle = lineC; x.lineWidth = 1;
      for (var i = 0; i <= 4; i++) {
        x.beginPath(); x.moveTo(X(i / 4, G), Y(0, G)); x.lineTo(X(i / 4, G), Y(1, G)); x.stroke();
        x.beginPath(); x.moveTo(X(0, G), Y(i / 4, G)); x.lineTo(X(1, G), Y(i / 4, G)); x.stroke();
      }
      x.setLineDash([4, 4]); x.beginPath(); x.moveTo(X(0, G), Y(0, G)); x.lineTo(X(1, G), Y(1, G)); x.stroke(); x.setLineDash([]);
      var p = S.p;
      x.strokeStyle = light ? 'rgba(91,33,182,.55)' : 'rgba(221,214,254,.6)'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(X(0, G), Y(0, G)); x.lineTo(X(p.x1, G), Y(p.y1, G)); x.stroke();
      x.beginPath(); x.moveTo(X(1, G), Y(1, G)); x.lineTo(X(p.x2, G), Y(p.y2, G)); x.stroke();
      var gr = x.createLinearGradient(X(0, G), 0, X(1, G), 0); gr.addColorStop(0, '#7c3aed'); gr.addColorStop(1, '#e9d5ff');
      x.strokeStyle = gr; x.lineWidth = 3; x.lineCap = 'round';
      x.beginPath(); x.moveTo(X(0, G), Y(0, G)); x.bezierCurveTo(X(p.x1, G), Y(p.y1, G), X(p.x2, G), Y(p.y2, G), X(1, G), Y(1, G)); x.stroke();
      [[0, 0], [1, 1]].forEach(function (q) { x.beginPath(); x.arc(X(q[0], G), Y(q[1], G), 3.5, 0, Math.PI * 2); x.fillStyle = light ? '#5b21b6' : '#ddd6fe'; x.fill(); });
      [[p.x1, p.y1], [p.x2, p.y2]].forEach(function (q) {
        x.beginPath(); x.arc(X(q[0], G), Y(q[1], G), 7, 0, Math.PI * 2);
        var hg = x.createLinearGradient(X(q[0], G) - 7, Y(q[1], G) - 7, X(q[0], G) + 7, Y(q[1], G) + 7); hg.addColorStop(0, '#6d28d9'); hg.addColorStop(1, '#c4b5fd');
        x.fillStyle = hg; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
      });
      read.textContent = 'cubic-bezier(' + [p.x1, p.y1, p.x2, p.y2].map(function (v) { return Number(v).toFixed(2); }).join(', ') + ')';
    }
    function pos(e) { var r = cv.getBoundingClientRect(); var G = geo(); return [((e.clientX - r.left) - PAD) / (G.w - 2 * PAD), Y1 - ((e.clientY - r.top) - PAD) / (G.h - 2 * PAD) * (Y1 - Y0)]; }
    cv.addEventListener('pointerdown', function (e) {
      var q = pos(e), G = geo(), d1 = Math.hypot((q[0] - S.p.x1) * (G.w - 2 * PAD), (q[1] - S.p.y1) / (Y1 - Y0) * (G.h - 2 * PAD));
      var d2 = Math.hypot((q[0] - S.p.x2) * (G.w - 2 * PAD), (q[1] - S.p.y2) / (Y1 - Y0) * (G.h - 2 * PAD));
      drag = d1 <= d2 ? 1 : 2;
      cv.setPointerCapture(e.pointerId);
      move(e);
    });
    function move(e) {
      if (!drag) { return; }
      var q = pos(e);
      var nx = Math.round(Math.min(Math.max(q[0], 0), 1) * 100) / 100, ny = Math.round(Math.min(Math.max(q[1], -0.4), 1.4) * 100) / 100;
      S.p['x' + drag] = nx; S.p['y' + drag] = ny;
      S.interact = Date.now();
      pushPreview(); draw();
    }
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', function () { drag = null; saveParams(); });
    var pr = el('div', { class: 'presets' });
    EASE_PRESETS.forEach(function (ps) {
      var v = ps[3];
      var svg = '<svg viewBox="0 0 24 16"><path d="M2 14C' + (2 + v[0] * 20) + ' ' + (14 - v[1] * 12) + ' ' + (2 + v[2] * 20) + ' ' + (14 - v[3] * 12) + ' 22 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
      pr.appendChild(el('button', { html: svg + '<span>' + esc(S.lang === 'ar' ? ps[2] : ps[1]) + '</span>',
        onclick: function () { S.p.x1 = v[0]; S.p.y1 = v[1]; S.p.x2 = v[2]; S.p.y2 = v[3]; pushPreview(); draw(); saveParams(); } }));
    });
    g.appendChild(box); g.appendChild(read); g.appendChild(pr);
    requestAnimationFrame(draw);
    if (window.ResizeObserver) { new ResizeObserver(draw).observe(box); }
    return g;
  }
  // Anchor Point: 3 x 3 picker
  function anchorPicker() {
    var g = el('div', { class: 'group' }, [el('div', { class: 'group-title', text: t('position') })]);
    var grid = el('div', { class: 'anchor-grid', role: 'radiogroup' });
    ANCHOR_POS.forEach(function (a) {
      var on = (S.p.pos || 'c') === a[0];
      grid.appendChild(el('button', { class: on ? 'on' : '', title: S.lang === 'ar' ? a[2] : a[1], role: 'radio', 'aria-checked': on ? 'true' : 'false',
        'aria-label': S.lang === 'ar' ? a[2] : a[1], html: '<i></i>',
        onclick: function () { S.p.pos = a[0]; pushPreview(); saveParams(); renderControls(); },
        ondblclick: function () { S.p.pos = a[0]; applyTool(); } }));
    });
    g.appendChild(grid);
    return g;
  }

  // ------------------------------------------------------------------ footer: link state + actions
  function canApply() { return canApplyTool(S.tool); }
  function canApplyTool(id) {
    if (!SF.host.inAE) { return true; }
    var m = TL.meta[id] || {}, sel = S.host.sel || [];
    if (!S.host.comp) { return false; }
    if (m.need === 'text') { return sel.some(function (s) { return s.t === 'text'; }); }
    if (m.need === 'shape') { return sel.some(function (s) { return s.t === 'shape'; }); }
    if (m.need === 'textOrNone') { return true; }
    if (m.need === 'two') { return sel.length >= 2; }
    // keys: the selected properties carry them (Curve Studio on whole layers needs only the layers)
    if (m.need === 'keys') { return m.action && !(id === S.tool && S.p.scope === 'layers') ? sel.some(function (s) { return s.keys > 0; }) : sel.length > 0; }
    if (m.need === 'animated') { return sel.length > 0; }
    if (m.need === 'none' || m.need === 'comp') { return true; }
    if (m.need === 'footage') { return sel.some(function (s) { return s.t === 'footage' || s.t === 'comp'; }); }
    if (m.need === 'audio') { return sel.some(function (s) { return s.a; }); }
    return sel.length > 0;
  }
  function renderFoot() {
    if (!S.tool) { return; }
    var m = meta(), ls = $('#linkState'), ok = canApply();
    ls.innerHTML = '';
    ls.className = 'link-state';
    if (S.linked) {
      var lay = el('span', { class: 'txt', html: esc(t('linkedOn', { layer: '\u0001' })).replace('\u0001', '<b>' + esc(S.link.layer) + '</b>') });
      var sw = el('button', { class: 'switch' + (S.link.enabled ? ' on' : ''), role: 'switch', 'aria-checked': S.link.enabled ? 'true' : 'false' });
      var chk = el('label', { class: 'check', onclick: function (e) {
        e.preventDefault();
        S.link.enabled = !S.link.enabled;
        sw.className = 'switch' + (S.link.enabled ? ' on' : '');
        S.interact = Date.now();
        queueUpdate('enabled', S.link.enabled);
      } }, [sw, el('span', { text: t('enabled') })]);
      ls.appendChild(el('span', { class: 'dot on' }));
      ls.appendChild(lay);
      ls.appendChild(el('span', { class: 'sp' }));
      ls.appendChild(chk);
    } else {
      var msg;
      if (S.conn === 'ok' && !S.host.comp) { msg = t('noComp'); }
      else if (!ok) { msg = t('need.' + m.need); ls.className = 'link-state warn'; }
      else { msg = m.action ? t('need.' + m.need) : t('linkedOff'); }
      ls.appendChild(el('span', { class: 'dot' + (ls.className.indexOf('warn') >= 0 ? ' warn' : '') }));
      ls.appendChild(el('span', { class: 'txt', text: msg }));
    }
    var ap = $('#btnApply');
    var key = m.action === 'ease' ? 'applyEase' : (m.action === 'anchor' ? 'applyAnchor' : (m.action ? 'run' : (S.linked ? 'applyAgain' : 'apply')));
    ap.innerHTML = icon(m.action ? 'check' : 'sparkle') + '<span>' + esc(m.runLabel ? pick(m.runLabel) : t(key)) + '</span>';
    ap.classList.toggle('hidden', !!m.noRun);
    ap.disabled = !ok;
    var rm = $('#btnRemove');
    rm.innerHTML = icon('trash') + '<span>' + esc(t('remove')) + '</span>';
    rm.classList.toggle('hidden', !!m.action && !m.ppUndo);
    rm.disabled = m.ppUndo ? !ok : !S.linked;
  }
  function applyTool() {
    var m = meta(), btn = $('#btnApply'), tool = S.tool;
    if (btn.disabled) { return; }
    btn.classList.add('busy');
    // a tool may get something ready first (the sound tools pick or write the file): extra payload, or false to stop
    var pre = null;
    try { pre = m.prepare ? m.prepare(widgetApi()) : null; } catch (eP) { pre = Promise.reject(eP); }
    Promise.resolve(pre).then(function (extra) {
      if (extra === false) { return null; }
      var body = payload();
      if (extra && typeof extra === 'object') { Object.keys(extra).forEach(function (k) { body[k] = extra[k]; }); }
      return SF.host.call('apply', tool, body);
    }, function (e) { showErr(e && e.code ? e : { code: 'error', msg: String((e && e.message) || e) }); return null; }).then(function (r) {
      btn.classList.remove('busy');
      if (r === null) { return; }
      if (r && r.ok) {
        var key = m.action === 'ease' ? 'appliedEase' : (m.action === 'anchor' ? 'appliedAnchor' : (m.action ? 'done' : 'applied'));
        toast('ok', r.msgKey ? t(r.msgKey, r) : t(key, { n: r.n === undefined ? 1 : r.n }));
        if (m.onResult) { try { m.onResult(r, widgetApi()); } catch (eR) {} }
        showWarnings(r);
        S.selSig = null;
        poll();
        if (!m.action) { setTimeout(readLink, 120); }
      } else { showErr(r); }
    });
  }
  // one click from the tool grid: the tool's last settings (or its defaults) on the current selection
  function quickApply(id, btn) {
    var m = TL.meta[id];
    if (!m || m.action) { openTool(id); return; }
    if (btn) { btn.classList.add('busy'); }
    SF.host.call('apply', id, payloadFor(id, loadParams(id))).then(function (r) {
      if (btn) { btn.classList.remove('busy'); }
      if (r && r.ok) {
        remember(id);
        toast('ok', t('quickApplied', { tool: pick(m.name), n: r.n === undefined ? 1 : r.n }));
        showWarnings(r);
        S.selSig = null;
        poll();
      } else { showErr(r); }
    });
  }
  // host warnings; an expression error carries After Effects' own message
  function showWarnings(r) {
    (r && r.warn || []).forEach(function (w) {
      var k = 'warn.' + w, s = t(k, { msg: (r.exprError || []).join(' | ') });
      if (s !== k) { toast('warn', s); }
    });
  }
  function removeTool() {
    var btn = $('#btnRemove');
    if (btn.disabled) { return; }
    btn.classList.add('busy');
    SF.host.call('remove', S.tool).then(function (r) {
      btn.classList.remove('busy');
      if (r && r.ok) { toast('ok', t('removed', { n: r.n || 1 })); setLinked(false); S.selSig = null; poll(); }
      else { showErr(r); }
    });
  }
  function resetParams() {
    if (!S.tool) { return; }
    S.p = defaultsFor(S.tool);
    store.set('p.' + S.tool, paramsToSave(S.tool, S.p, pxScale()));
    pushPreview();
    renderControls();
    if (S.linked) {
      TL.controlsOf(S.tool).forEach(function (c) {
        if (c.extra && (c.extra.applyOnly || !c.extra.live)) { return; }
        if (c.type === 'pt' && !S.p[c.id]) { return; }
        queueUpdate(c.id, S.p[c.id]);
      });
    }
    toast('info', t('reset'));
  }

  // ------------------------------------------------------------------ about
  function renderAbout() {
    $('#aboutTitle').textContent = t('about');
    var b = $('#aboutBody');
    b.innerHTML = '';
    b.appendChild(el('div', { class: 'about-hero' }, [el('span', { html: SF.icons.logo }), el('div', {}, [el('h3', { text: 'SaaSFlow ' + String(window.SF_HOST_VERSION || '').replace(/\.0$/, '') }), el('p', { text: t('tagline') })])]));
    b.appendChild(el('p', { text: t('aboutText') }));
    b.appendChild(el('p', { text: (S.lang === 'ar' ? 'الأدوات: ' : 'Tools: ') + TL.list.length }));
    b.appendChild(el('p', { class: 'fine', text: S.lang === 'ar' ? 'الخطوط: Inter و IBM Plex Sans Arabic — رخصة SIL Open Font License 1.1.' : 'Fonts: Inter and IBM Plex Sans Arabic — SIL Open Font License 1.1.' }));
  }

  // ------------------------------------------------------------------ start
  function init() {
    TL.finalize();
    if (S.cat !== 'all' && TL.cats.indexOf(S.cat) < 0) { S.cat = 'all'; }
    I18.set(S.lang);
    buildShell();
    applyLang();
    setView('home');
    renderStatus();
    poll();
    // talk to After Effects only while the panel is in use (focused, or the pointer on it): a script that runs
    // while you type in the comp viewer can scramble the letters being typed. Coming back refreshes at once.
    var lastPointer = 0;
    function panelActive() { return !SF.host.inAE || document.hasFocus() || Date.now() - lastPointer < 2500; }
    function wake() { var was = panelActive(); lastPointer = Date.now(); if (!was) { poll(); } }
    ['mousemove', 'mouseover', 'mousedown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, wake, { passive: true }); });
    window.addEventListener('focus', function () { poll(); });
    setInterval(function () { if (!document.hidden && panelActive()) { poll(); } }, 700);
    setInterval(function () { if (S.deferRender && Date.now() - S.interact > 1200 && !typing()) { renderControls(); } }, 400);
    window.addEventListener('resize', renderMini);
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (paletteOpen()) { closePalette(); } else { openPalette(); } return; }
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && !paletteOpen()) { e.preventDefault(); openPalette(); return; }
      if (paletteOpen()) { if (e.key === 'Escape') { closePalette(); } return; }
      if (e.key === 'Escape' && S.view !== 'home') { setView(S.view === 'about' && S.tool ? 'tool' : 'home'); }
      if (e.key === ' ' && S.view === 'tool' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'BUTTON') { e.preventDefault(); stage.toggle(); renderPlay(); }
    });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
  // what a tool widget may use (js/tools/*.js)
  function widgetApi() {
    return { S: S, p: function () { return S.p; }, set: setParam, call: SF.host.call, t: t, pick: pick, el: el, icon: icon, toast: toast, esc: esc,
      lang: function () { return S.lang; }, comp: comp, sel: function () { return S.host.sel || []; }, apply: applyTool, refresh: renderControls,
      preview: pushPreview, showErr: showErr, poll: poll,
      // what the panel would send for a tool at its default settings (the self check runs every tool so)
      payloadOf: function (id) { return payloadFor(id, defaultsFor(id)); } };
  }
  SF.app = { state: S, open: openTool, setView: setView, api: widgetApi };
})();
