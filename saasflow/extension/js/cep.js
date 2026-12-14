/* SaaSFlow panel - bridge to the host script (CEP evalScript): jsx/host.jsx in After Effects, jsx/ppro.jsx in Premiere Pro.
 * Every argument is sent as an ASCII-only JS string literal (\uXXXX escapes), so Arabic text and
 * non-Latin user names survive the trip to ExtendScript on every system. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var cep = window.__adobe_cep__ || null;
  // the app the panel runs in: After Effects, or Premiere Pro with its own host script and only the tools that
  // work there (js/tools.js); ?app=ppro shows the Premiere Pro panel in a browser
  var APP = 'AEFT';
  if (cep) { try { APP = JSON.parse(cep.getHostEnvironment()).appName; } catch (e) { APP = 'AEFT'; } }
  else if (/[?&]app=ppro\b/i.test(String((window.location && window.location.search) || ''))) { APP = 'PPRO'; }
  if (APP !== 'PPRO') { APP = 'AEFT'; }
  var SCRIPT = APP === 'PPRO' ? '/jsx/ppro.jsx' : '/jsx/host.jsx';
  // the host script's object: Premiere Pro's has its own name, so that jsx/host.jsx (which Premiere Pro also loads,
  // through the manifest's ScriptPath) cannot take its place
  var HOST = APP === 'PPRO' ? 'SaaSFlowPP' : 'SaaSFlow';

  function asciiLiteral(s) {
    return JSON.stringify(String(s)).replace(/[\u007f-￿]/g, function (c) {
      return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
    });
  }
  function evalScript(code) {
    return new Promise(function (resolve) {
      try { cep.evalScript(code, function (res) { resolve(res); }); } catch (e) { resolve('EvalScript error.'); }
    });
  }
  function extensionPath() {
    try {
      var p = decodeURI(cep.getSystemPath('extension'));
      p = p.replace(/^file:\/{2,3}/, '');
      if (!/^[A-Za-z]:/.test(p) && p.charAt(0) !== '/') { p = '/' + p; }
      return p;
    } catch (e) { return ''; }
  }
  var loading = null, loadErr = '';
  function tryCode(body) { return 'try { ' + body + '; "ok"; } catch (e) { "fail: " + e + (e && e.line ? " (line " + e.line + ")" : ""); }'; }
  // the text of one of the extension's files
  function readText(rel) {
    try { if (window.cep && window.cep.fs) { var f = window.cep.fs.readFile(extensionPath() + rel); if (f && f.err === 0 && f.data) { return String(f.data); } } } catch (e) { }
    try { var x = new XMLHttpRequest(); x.open('GET', '.' + rel, false); x.send(null); if (x.responseText) { return x.responseText; } } catch (e2) { }
    return '';
  }
  // loads the host script. Premiere Pro gets its code as it is (as the manifest's ScriptPath would give it), and
  // $.evalFile only when that fails; the answer is "ok" or why not
  function load(path) {
    var byFile = function (before) {
      return evalScript(tryCode('$.evalFile(File(' + asciiLiteral(path + SCRIPT) + '))')).then(function (r) {
        return r === 'ok' ? r : (before ? before + '; ' : '') + r;
      });
    };
    if (APP !== 'PPRO') { return byFile(''); }
    var src = readText(SCRIPT);
    if (!src) { return byFile('could not read ' + SCRIPT); }
    return evalScript(tryCode('eval(' + asciiLiteral(src) + ')')).then(function (r) { return r === 'ok' ? r : byFile(r); });
  }
  // makes sure the host script is loaded (ScriptPath normally does it; this covers a failed load, and a host
  // script of another version still loaded after an update while After Effects was open)
  function ensureHost() {
    if (loading) { return loading; }
    loading = evalScript('typeof ' + HOST + ' === "object" ? ' + HOST + '.version() : "none"').then(function (r) {
      var ok = false;
      try { var v = JSON.parse(r); ok = v.ok === true && (v.app || 'AEFT') === APP && (!window.SF_HOST_VERSION || v.v === window.SF_HOST_VERSION); } catch (e) { ok = false; }
      var path = extensionPath();
      if (ok) { return tellExt(path); }
      if (!path) { loadErr = 'no extension folder'; return false; }
      return load(path).then(function (r2) {
        if (r2 !== 'ok') { loadErr = String(r2 || 'no answer'); return false; }
        return evalScript('typeof ' + HOST + ' === "object" ? "yes" : "no"').then(function (r3) {
          if (r3 !== 'yes') { loadErr = 'loaded, but ' + HOST + ' is missing'; return false; }
          loadErr = '';
          return tellExt(path);
        });
      });
    });
    loading.then(function (ok) { if (!ok) { loading = null; } });
    return loading;
  }
  // the host learns where the extension is: loaded through the manifest's ScriptPath it may not know its own
  // file, and the built-in sounds and the self check need the folder
  function tellExt(path) {
    if (!path) { return true; }
    return evalScript('(typeof ' + HOST + ' === "object" && ' + HOST + '.ext) ? ' + HOST + '.ext(' + asciiLiteral(path) + ') : ""').then(function () { return true; });
  }
  var queue = Promise.resolve();
  // calls SaaSFlow.<fn>(args...) in After Effects; resolves with the parsed JSON reply
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1).map(function (a) {
      return asciiLiteral(typeof a === 'string' ? a : JSON.stringify(a));
    });
    var code = '(typeof ' + HOST + ' === "object") ? ' + HOST + '.' + fn + '(' + args.join(', ') + ') : "{\\"ok\\":false,\\"code\\":\\"noHost\\"}"';
    var job = queue.then(function () {
      return ensureHost().then(function () { return evalScript(code); }).then(function (res) {
        var o;
        try { o = JSON.parse(res); } catch (e) { o = { ok: false, code: 'error', msg: String(res) }; }
        // the host script did not load: why goes with the message
        if (o && o.code === 'noHost' && !o.msg) { o.msg = loadErr || '?'; }
        return o;
      });
    });
    queue = job.catch(function () {});
    return job;
  }

  // ------------------------------------------------------------------ demo host (outside After Effects)
  // lets the panel run in a normal browser for previews and screenshots
  var demo = {
    comp: { id: 1, name: 'Promo', w: 1920, h: 1080, fps: 30, t: 0, d: 10, n: 6, sa: 180, mb: false },
    sel: [{ i: 1, n: 'Headline', t: 'text', rigs: [], text: '', keys: 0 }],
    rigs: {},
    keys: {}
  };
  // like the host: one shutter angle per comp
  function demoShutter(p) {
    demo.comp.mb = true;
    if (p.hasOwnProperty('mbAmount')) { demo.comp.sa = Math.max(0, Math.min(720, Math.round(Number(p.mbAmount) * 1.8))); }
  }
  function demoKeyStates(id) {
    var out = {}, ks = demo.keys[id] || {}, tt = String(demo.comp.t || 0);
    Object.keys(ks).forEach(function (c) { var n = Object.keys(ks[c]).length; if (n) { out[c] = { n: n, on: ks[c].hasOwnProperty(tt) }; } });
    return out;
  }
  function demoCall(fn, id, s) {
    var p = {};
    try { p = typeof s === 'string' ? JSON.parse(s) : (s || {}); } catch (e) { p = {}; }
    var res;
    if (fn === 'state') { res = { ok: true, v: window.SF_HOST_VERSION || '', comp: demo.comp, sel: demo.sel.map(function (x) { var y = JSON.parse(JSON.stringify(x)); y.rigs = Object.keys(demo.rigs); return y; }) }; }
    else if (fn === 'defs') { res = window.SF_DEFS; }
    else if (fn === 'version') { res = { ok: true, v: window.SF_HOST_VERSION || '' }; }
    else if (fn === 'apply') {
      var tool = (SF.tools && SF.tools.meta[id]) || {}, da = SF.host.demoA && SF.host.demoA[id];
      if (da) { res = da(p, demo); } else {
        if (!tool.action) { demo.rigs[id] = Object.assign({}, demo.rigs[id] || {}, p); }
        if (p.mb) { demoShutter(p); }
        res = { ok: true, code: 'applied', n: demo.sel.length };
      }
    } else if (fn === 'update') {
      if (!demo.rigs[id]) { res = { ok: false, code: 'noRig' }; } else {
        Object.assign(demo.rigs[id], p);
        if (demo.rigs[id].mb && (p.hasOwnProperty('mb') || p.hasOwnProperty('mbAmount'))) { demoShutter(demo.rigs[id]); }
        res = { ok: true, code: 'updated', n: 1, changed: Object.keys(p).length };
      }
    } else if (fn === 'read') {
      var rv = demo.rigs[id] ? Object.assign({ enabled: true }, demo.rigs[id]) : null;
      if (rv && rv.hasOwnProperty('mbAmount')) { rv.mbAmount = Math.round(demo.comp.sa / 1.8); }
      res = rv ? { ok: true, found: true, values: rv, layer: demo.sel[0].n, count: 1, keys: demoKeyStates(id) } : { ok: true, found: false };
    } else if (fn === 'key') {
      // keys on a demo rig: { control: { time: value } }, at the demo playhead
      if (!demo.rigs[id]) { res = { ok: false, code: 'noRig' }; } else {
        var ks = (demo.keys[id] = demo.keys[id] || {}), kk = (ks[p.id] = ks[p.id] || {}), tt = String(demo.comp.t || 0), op = p.op || 'toggle';
        if (op === 'clear') { delete ks[p.id]; }
        else if (op === 'toggle') { if (kk.hasOwnProperty(tt)) { delete kk[tt]; } else { kk[tt] = p.value; } if (!Object.keys(kk).length) { delete ks[p.id]; } }
        res = { ok: true, code: 'keyed', keys: demoKeyStates(id), values: demo.rigs[id], time: null };
      }
    } else if (fn === 'remove') {
      if (!demo.rigs[id]) { res = { ok: false, code: 'noRig' }; } else { delete demo.rigs[id]; delete demo.keys[id]; res = { ok: true, code: 'removed', n: 1 }; }
    } else if (fn === 'check') {
      // the self check outside After Effects: a short pretend run (js/tools/util.js)
      var dc = SF.host.demoCheck, pc = {};
      try { pc = typeof id === 'string' ? JSON.parse(id) : (id || {}); } catch (eC) { pc = {}; }
      res = dc ? dc(pc, demo) : { ok: false, code: 'unknownTool' };
    } else if (fn === 'query') {
      // tool widgets answer their own read-only questions outside After Effects (see js/tools/*.js)
      var dq = SF.host.demoQ && SF.host.demoQ[id];
      res = dq ? dq(p, demo) : { ok: false, code: 'unknownTool' };
    } else { res = { ok: false, code: 'unknownTool' }; }
    return new Promise(function (r) { setTimeout(function () { r(JSON.parse(JSON.stringify(res))); }, 30); });
  }

  SF.host = {
    inAE: !!cep,
    // 'AEFT' or 'PPRO'
    app: APP,
    call: cep ? call : demoCall,
    demo: demo,
    demoQ: {},
    demoA: {},
    // the extension's folder on disk ('' outside After Effects)
    extPath: function () { return cep ? extensionPath() : ''; },
    asciiLiteral: asciiLiteral
  };
})();
