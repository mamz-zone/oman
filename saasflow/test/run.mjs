// SaaSFlow host tests: runs every tool against the After Effects mock (test/mockae.mjs).
//   npm test        (builds first)
// For each tool: apply -> evaluate every expression over time (per character for text selectors)
// -> behaviour checks -> read/update round trip -> remove -> verify the project is clean again.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import { createAE } from './mockae.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = fs.readFileSync(path.join(root, 'extension', 'jsx', 'host.jsx'), 'utf8');
const ONLY = process.argv[2] || '';
const VERBOSE = process.argv.includes('-v');

// ---------------------------------------------------------------- framework
const results = [];
let cur = null;
function test(name, fn) {
  if (ONLY && !name.startsWith(ONLY)) { return; }
  cur = { name, fails: [] };
  try { fn(); } catch (e) { cur.fails.push('threw: ' + ((e && e.stack) || e)); }
  results.push(cur);
}
function check(cond, msg) { if (!cond) { cur.fails.push(typeof msg === 'function' ? msg() : msg); } return !!cond; }
function near(a, b, tol = 0.5) {
  if (Array.isArray(a) && Array.isArray(b)) { return a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tol); }
  return typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol;
}
const r2 = (v) => (Array.isArray(v) ? v.map(r2) : (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
const asciiJSON = (o) => JSON.stringify(o).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// ---------------------------------------------------------------- boot
function boot() {
  const ae = createAE();
  const names = Object.keys(ae.globals);
  const SF = new Function(...names, HOST + '\nreturn SaaSFlow;')(...names.map((n) => ae.globals[n]));
  const call = (fn, ...args) => {
    const out = SF[fn](...args);
    if (typeof out !== 'string') { throw new Error(fn + ' did not return a string'); }
    if (/[^\x00-\x7e]/.test(out)) { cur.fails.push(fn + ': returned JSON is not plain ASCII'); }
    return JSON.parse(out);
  };
  return { ae, SF, call };
}

// ---------------------------------------------------------------- scene
const EN_TEXT = 'Ship faster with SaaSFlow';
const AR_TEXT = 'ابدأ رحلتك معنا اليوم'; // "start your journey with us today"
const T = (L) => L.property('ADBE Transform Group');

function addRectShape(ae, c, name, w, h, pos) {
  const L = c.layers.addShape();
  L.name = name;
  const g = L.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group');
  g.name = 'Card';
  const contents = () => L.property('ADBE Root Vectors Group').property('Card').property('ADBE Vectors Group');
  const r = contents().addProperty('ADBE Vector Shape - Rect');
  r.property('ADBE Vector Rect Size').setValue([w, h]);
  r.property('ADBE Vector Rect Roundness').setValue(24);
  contents().addProperty('ADBE Vector Graphic - Fill');
  T(L).property('ADBE Position').setValue(pos);
  return L;
}
function addTextLayer(ae, c, name, txt, pos, just) {
  const L = c.layers.addText(txt);
  L.name = name;
  const sp = L.property('ADBE Text Properties').property('ADBE Text Document');
  const td = sp.value;
  td.fontSize = 80;
  td.justification = just;
  sp.setValue(td);
  T(L).property('ADBE Position').setValue(pos);
  return L;
}
function scene(ae) {
  const g = ae.globals;
  const c = ae.newComp('Main', 1920, 1080, 10, 30);
  const bg = c.layers.addSolid([0.08, 0.04, 0.18], 'BG', 1920, 1080);
  const img = c.layers.addFootage('dashboard.png', 1200, 700);
  T(img).property('ADBE Position').setValue([960, 520]);
  const cards = [addRectShape(ae, c, 'Card 1', 360, 220, [480, 760]), addRectShape(ae, c, 'Card 2', 360, 220, [960, 760]),
    addRectShape(ae, c, 'Card 3', 360, 220, [1440, 760])];
  const en = addTextLayer(ae, c, 'Title EN', EN_TEXT, [240, 260], g.ParagraphJustification.LEFT_JUSTIFY);
  const ar = addTextLayer(ae, c, 'Title AR', AR_TEXT, [1680, 400], g.ParagraphJustification.RIGHT_JUSTIFY);
  return { c, bg, img, cards, en, ar };
}

// ---------------------------------------------------------------- walking & evaluating
function leaves(group, out = []) {
  for (const k of group._kids) { if (k._kids) { leaves(k, out); } else { out.push(k); } }
  return out;
}
function pathOf(p) {
  const a = [];
  let q = p;
  while (q && q._parent) { a.unshift(q._name); q = q._parent; }
  return p._layer._name + ' :: ' + a.join(' / ');
}
function exprLeaves(c) {
  const out = [];
  for (const L of c._layers) { for (const lf of leaves(L._root)) { if (lf._expr && lf._exprOn) { out.push(lf); } } }
  return out;
}
function textOfLayer(L, t) {
  const v = L.property('ADBE Text Properties').property('ADBE Text Document')._post(t);
  return typeof v === 'string' ? v : v.text;
}
function unitsOf(lf, t) {
  const based = lf._parent.property('ADBE Text Range Type2')._static(t);
  const txt = textOfLayer(lf._layer, t);
  if (based === 3) { return Math.max(1, txt.split(/\s+/).filter(Boolean).length); }
  if (based === 4) { return Math.max(1, txt.split(/\r|\n|\u0003/).length); }
  if (based === 2) { return Math.max(1, txt.replace(/\s/g, '').length); }
  return Math.max(1, txt.length);
}
function evalLeaf(lf, t) {
  if (lf._def.selector) {
    const n = unitsOf(lf, t), out = [];
    for (let i = 1; i <= n; i++) { out.push(lf._post(t, { textIndex: i, textTotal: n })[0]); }
    return out;
  }
  return lf._post(t);
}
const TIMES = Array.from({ length: 41 }, (_, i) => i * 0.25 - (i === 40 ? 0.01 : 0));
function evalAll(c, tag) {
  let n = 0;
  for (const lf of exprLeaves(c)) {
    for (const t of TIMES) {
      try { evalLeaf(lf, t); n++; } catch (e) { cur.fails.push(`${tag}: ${pathOf(lf)} @${t}s: ${e.message}`); break; }
    }
  }
  return n;
}
// syntax: must parse as ES3 (legacy ExtendScript engine) and avoid ES5+ library calls
const ES5_API = /\.(forEach|map|filter|reduce|some|every|trim|bind|toISOString)\(|\bJSON\.|\bObject\.(keys|create|defineProperty|assign)|Array\.isArray|=>|\blet\s|\bconst\s|`/;
const seenCode = new Set();
function syntaxAll(c, tag) {
  for (const lf of exprLeaves(c)) {
    const code = lf._expr;
    if (seenCode.has(code)) { continue; }
    seenCode.add(code);
    try { acorn.parse(code, { ecmaVersion: 3 }); } catch (e) { cur.fails.push(`${tag}: ES3 parse error in ${pathOf(lf)}: ${e.message}`); }
    const m = code.match(ES5_API);
    if (m) { cur.fails.push(`${tag}: ES5+ construct "${m[0]}" in ${pathOf(lf)}`); }
    if (/\[[^\]]*\]\s*[+\-]\s*\[/.test(code)) { cur.fails.push(`${tag}: array arithmetic with + or - in ${pathOf(lf)}`); }
  }
}
function snap(c, t) {
  const o = {};
  for (const lf of exprLeaves(c)) {
    try { o[pathOf(lf)] = JSON.stringify(r2(evalLeaf(lf, t))); } catch (e) { o[pathOf(lf)] = 'ERR ' + e.message; }
  }
  return o;
}
function changedBetween(c, t1, t2) {
  const a = snap(c, t1), b = snap(c, t2);
  return Object.keys(a).filter((k) => a[k] !== b[k]);
}
// static state of the whole project (to prove remove() leaves nothing behind)
function statics(c) {
  const o = { __layers: c._layers.map((L) => L._name + (L._3d ? ' [3D]' : '') + (L.comment ? ' {' + L.comment + '}' : '')).join(' | ') };
  for (const L of c._layers) {
    for (const lf of leaves(L._root)) {
      const v = lf._def.dims === 'layer' ? (lf._ref ? lf._ref._name : 0) : lf._value;
      o[pathOf(lf)] = JSON.stringify(r2(v instanceof Object && v.vertices ? v.vertices : v)) + (lf._keys.length ? ' keys' : '') + (lf._expr ? ' expr: ' + lf._expr : '');
    }
  }
  return o;
}
function diffStatics(a, b, ignore) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[k] === b[k]) { continue; }
    if (ignore && ignore.some((re) => re.test(k))) { continue; }
    out.push(`${k}: ${a[k] === undefined ? '(none)' : a[k]} -> ${b[k] === undefined ? '(none)' : b[k]}`);
  }
  return out;
}
function defaultsOf(def) {
  const o = {};
  for (const c of def.controls) { if (c[4] !== null && c[4] !== undefined) { o[c[0]] = c[4]; } }
  return o;
}
const fxOf = (L, name) => L.property('ADBE Effect Parade').property(name);
const fxVal = (L, name) => fxOf(L, name).property(1)._post(L._comp.time);
const prop = (L, mn) => T(L).property(mn);
const animatorOf = (L, name) => L.property('ADBE Text Properties').property('ADBE Text Animators').property(name);
function selectorAmounts(L, anim, t) {
  const a = animatorOf(L, anim);
  return evalLeaf(a.property('ADBE Text Selectors').property('SaaSFlow Selector').property('ADBE Text Expressible Amount'), t);
}
function maskPath(L, name, t) { return L.property('ADBE Mask Parade').property(name).property('ADBE Mask Shape')._post(t); }
function bbox(shape) {
  const xs = shape.vertices.map((v) => v[0]), ys = shape.vertices.map((v) => v[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
function maxOver(fn, t0 = 0, t1 = 9.9, dt = 0.1) {
  let m = -Infinity, at = t0;
  for (let t = t0; t <= t1 + 1e-9; t += dt) { const v = fn(t); if (v > m) { m = v; at = t; } }
  return { m, at };
}
function cleanCheck(c, before, nLayers, ignore) {
  check(c.numLayers === nLayers, () => `layer count after remove: ${c.numLayers}, expected ${nLayers} (${c._layers.map((L) => L._name).join(', ')})`);
  const d = diffStatics(before, statics(c), ignore);
  check(d.length === 0, () => 'not clean after remove:\n      ' + d.slice(0, 12).join('\n      '));
}

// ---------------------------------------------------------------- generic tool flow
// spec: sel(s) -> layers to select for apply; params; after(ctx); readSel/removeSel; update {param: value};
//       created: layers apply adds; keep: layers that stay after remove; ignore: static diffs allowed after remove
function toolTest(id, spec) {
  test(id + (spec.label ? ' (' + spec.label + ')' : ''), () => {
    const { ae, call } = boot();
    const s = scene(ae);
    const c = s.c;
    if (spec.setup) { spec.setup(s, ae, call); }
    const before = statics(c), n0 = c.numLayers;
    const defs = call('defs');
    check(defs[id], 'tool missing from defs');
    const p = Object.assign(defaultsOf(defs[id]), spec.params || {});
    c.time = spec.time || 0;
    c.select(spec.sel(s));
    const r = call('apply', id, asciiJSON(p));
    if (!check(r.ok, () => 'apply failed: ' + JSON.stringify(r))) { return; }
    if (spec.warn !== undefined) { check(JSON.stringify(r.warn || []) === JSON.stringify(spec.warn), () => 'warnings: ' + JSON.stringify(r.warn)); }
    check(c.numLayers === n0 + (spec.created || 0), () => `apply created ${c.numLayers - n0} layers, expected ${spec.created || 0}`);
    syntaxAll(c, 'apply');
    const nEval = evalAll(c, 'apply');
    if (VERBOSE) { console.log(`   ${id}: ${exprLeaves(c).length} expressions, ${nEval} evaluations`); }
    if (spec.animated !== false) {
      const ch = changedBetween(c, spec.t1 === undefined ? 0.05 : spec.t1, spec.t2 === undefined ? 2 : spec.t2);
      check(ch.length > 0, 'nothing animates between the two probe times');
    }
    const ctx = { s, c, ae, call, p, r };
    if (spec.after) { spec.after(ctx); }
    // state reports the rig
    c.select(spec.readSel ? spec.readSel(s, c) : spec.sel(s));
    const st = call('state');
    check(st.ok && st.comp && st.comp.name === 'Main', 'state: no comp');
    // read
    const rd = call('read', id);
    check(rd.ok && rd.found, () => 'read: rig not found ' + JSON.stringify(rd));
    if (rd.found) {
      for (const k of Object.keys(spec.params || {})) {
        if (spec.noReadBack && spec.noReadBack.includes(k)) { continue; }
        const want = p[k], got = rd.values[k];
        check(near(got, want, 0.6) || got === want, () => `read ${k}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
      }
      check(rd.values.enabled === true, 'read: enabled flag missing');
    }
    // update
    if (spec.update) {
      const u = call('update', id, asciiJSON(spec.update));
      check(u.ok && u.code === 'updated', () => 'update failed ' + JSON.stringify(u));
      const rd2 = call('read', id);
      for (const k of Object.keys(spec.update)) {
        const got = rd2.values[k], want = spec.update[k];
        check(near(got, want, 0.6) || got === want, () => `after update ${k}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
      }
      syntaxAll(c, 'update');
      evalAll(c, 'update');
      if (spec.afterUpdate) { spec.afterUpdate(ctx); }
      // switching the rig off returns layers to rest
    }
    // disable through the header checkbox (the panel's On switch): nothing may throw
    c.select(spec.readSel ? spec.readSel(s, c) : spec.sel(s));
    const off = call('update', id, '{"enabled": false}');
    if (check(off.ok && off.code === 'updated', () => 'disable failed ' + JSON.stringify(off))) {
      check(call('read', id).values.enabled === false, 'disable: header still on');
      evalAll(c, 'disabled');
      call('update', id, '{"enabled": true}');
      check(call('read', id).values.enabled === true, 'enable: header still off');
    }
    // remove
    c.select(spec.removeSel ? spec.removeSel(s, c) : spec.sel(s));
    const rm = call('remove', id);
    check(rm.ok, () => 'remove failed ' + JSON.stringify(rm));
    evalAll(c, 'after remove');
    cleanCheck(c, spec.keep ? statics(c) : before, n0 + (spec.keep || 0), spec.ignore);
  });
}

// ---------------------------------------------------------------- tool specs
const TXT_IGNORE = [/More Options \/ Grouping Alignment/];

toolTest('textAnim', {
  sel: (s) => [s.en, s.ar], params: { style: 'rise', amount: 40 }, update: { amount: 70, style: 'pop', split: 'words' }, ignore: TXT_IGNORE,
  after: ({ s }) => {
    for (const L of [s.en, s.ar]) {
      const a0 = selectorAmounts(L, 'SaaSFlow Text', 0), a5 = selectorAmounts(L, 'SaaSFlow Text', 5);
      check(a0.every((v) => near(v, 100)), () => `${L._name}: amounts at 0s should be 100: ${r2(a0)}`);
      check(a5.every((v) => near(v, 0)), () => `${L._name}: amounts at 5s should be 0: ${r2(a5)}`);
      const mid = selectorAmounts(L, 'SaaSFlow Text', 0.4);
      check(mid[0] < mid[mid.length - 1], () => `${L._name}: first unit should lead: ${r2(mid)}`);
    }
    const pos = animatorOf(s.en, 'SaaSFlow Text').property('ADBE Text Animator Properties').property('ADBE Text Position 3D')._post(0);
    check(near(pos, [0, 40, 0]), () => 'rise offset ' + JSON.stringify(pos));
  },
  afterUpdate: ({ s }) => {
    const sel = animatorOf(s.en, 'SaaSFlow Text').property('ADBE Text Selectors').property('SaaSFlow Selector');
    check(sel.property('ADBE Text Range Type2')._value === 3, 'split words not applied');
    check(selectorAmounts(s.en, 'SaaSFlow Text', 0).length === 4, 'word count');
  }
});
toolTest('textAnim', {
  label: 'out mode, random order', sel: (s) => [s.ar], params: { mode: 'out', order: 'random' }, ignore: TXT_IGNORE, t1: 5, t2: 9.9,
  after: ({ s }) => {
    check(selectorAmounts(s.ar, 'SaaSFlow Text', 5).every((v) => near(v, 0)), 'out: visible at 5s');
    check(selectorAmounts(s.ar, 'SaaSFlow Text', 9.99).every((v) => near(v, 100)), 'out: hidden at the end');
  }
});
toolTest('typing', {
  sel: (s) => [s.en, s.ar], params: { speed: 15 }, update: { speed: 30, cursor: 'underscore' },
  after: ({ s }) => {
    const t0 = textOfLayer(s.en, 0), t5 = textOfLayer(s.en, 5), a5 = textOfLayer(s.ar, 5);
    check(t0 === '' || t0 === '|', () => 'typing at 0s: ' + JSON.stringify(t0));
    check(t5.replace(/\|$/, '') === EN_TEXT, () => 'typing at 5s: ' + JSON.stringify(t5));
    check(a5.replace(/\|$/, '') === AR_TEXT, () => 'typing (Arabic) at 5s: ' + JSON.stringify(a5));
    const mid = textOfLayer(s.ar, 0.5);
    check(mid.length > 1 && AR_TEXT.startsWith(mid.replace(/\|$/, '')), () => 'Arabic partial text: ' + JSON.stringify(mid));
  }
});
toolTest('typing', {
  label: 'words, in and out', sel: (s) => [s.ar], params: { unit: 'words', mode: 'inout', humanize: 0 }, t1: 0.3, t2: 9.9,
  after: ({ s }) => {
    const parts = new Set();
    for (let t = 0; t < 2; t += 0.05) { parts.add(textOfLayer(s.ar, t).replace(/\|$/, '')); }
    for (const x of parts) { check(x === '' || x.endsWith(' ') || x === AR_TEXT, () => 'word cut mid-word: ' + JSON.stringify(x)); }
    check(textOfLayer(s.ar, 9.99).replace(/\|$/, '').length < AR_TEXT.length, 'in-out: text should be deleted by the end');
  }
});
toolTest('exploder', {
  sel: (s) => [s.en], params: { strength: 320 }, update: { strength: 500, split: 'words' }, ignore: TXT_IGNORE,
  after: ({ s }) => {
    const f0 = selectorAmounts(s.en, 'SaaSFlow Explode Fade', 0), f5 = selectorAmounts(s.en, 'SaaSFlow Explode Fade', 5);
    check(f0.every((v) => near(v, 0)), () => 'explode: intact at 0s ' + r2(f0));
    check(f5.every((v) => near(v, 100)), () => 'explode: gone at 5s ' + r2(f5));
  }
});
toolTest('exploder', {
  label: 'assemble, Arabic', sel: (s) => [s.ar], params: { mode: 'in' }, ignore: TXT_IGNORE,
  after: ({ s }) => {
    check(selectorAmounts(s.ar, 'SaaSFlow Explode Move', 5).every((v) => near(v, 0)), 'assemble: settled at 5s');
  }
});
toolTest('counter', {
  sel: (s) => [s.en], params: { to: 1000, prefix: '$', suffix: '+' }, update: { digits: 'arabic', suffix: ' مستخدم' },
  after: ({ s }) => {
    check(textOfLayer(s.en, 0) === '$0+', () => 'counter at 0s: ' + textOfLayer(s.en, 0));
    check(textOfLayer(s.en, 5) === '$1,000+', () => 'counter at 5s: ' + textOfLayer(s.en, 5));
  },
  afterUpdate: ({ s, call }) => {
    const want = '$١٬٠٠٠ مستخدم';
    check(textOfLayer(s.en, 5) === want, () => 'Arabic digits: ' + JSON.stringify(textOfLayer(s.en, 5)));
    check(call('read', 'counter').values.suffix === ' مستخدم', 'suffix read back');
  }
});
toolTest('counter', {
  label: 'creates a layer', sel: () => [], created: 1, keep: 1, readSel: (s, c) => [c.layer('SaaSFlow Counter')], removeSel: (s, c) => [c.layer('SaaSFlow Counter')],
  params: { from: 2.5, to: -1234.5, decimals: 1, separator: 'space' },
  after: ({ c }) => {
    const L = c.layer('SaaSFlow Counter');
    check(textOfLayer(L, 5) === '-1 234.5', () => 'counter negative/decimals: ' + JSON.stringify(textOfLayer(L, 5)));
  }
});
toolTest('uiSequence', {
  sel: (s) => s.cards.slice().reverse(), params: { order: 'position', stagger: 0.1 }, created: 1, update: { distance: 120, order: 'rtl' },
  readSel: (s) => [s.cards[1]], removeSel: (s, c) => [c.layer('SaaSFlow Sequence')],
  after: ({ s }) => {
    for (const L of s.cards) {
      check(near(prop(L, 'ADBE Opacity')._post(0), 0), `${L._name}: hidden at 0s`);
      check(near(prop(L, 'ADBE Opacity')._post(5), 100), `${L._name}: visible at 5s`);
      check(near(prop(L, 'ADBE Position')._post(5), prop(L, 'ADBE Position')._static(5)), `${L._name}: at rest at 5s`);
    }
    // position order: the left card starts first
    const o = s.cards.map((L) => prop(L, 'ADBE Opacity')._post(0.2));
    check(o[0] > o[1] && o[1] > o[2], () => 'stagger order (left to right) ' + r2(o));
  },
  afterUpdate: ({ s }) => {
    const o = s.cards.map((L) => prop(L, 'ADBE Opacity')._post(0.2));
    check(o[2] > o[1] && o[1] > o[0], () => 'stagger order after switching to RTL ' + r2(o));
  }
});
toolTest('uiSequence', {
  label: 'blur style, members only removal', sel: (s) => s.cards, params: { style: 'blur', mode: 'inout' }, created: 1,
  removeSel: (s) => s.cards, readSel: (s) => [s.cards[0]],
  after: ({ s }) => {
    check(fxOf(s.cards[0], 'Seq - Blur FX').property(1)._post(0) > 20, 'blur at start');
    check(near(fxOf(s.cards[0], 'Seq - Blur FX').property(1)._post(5), 0), 'no blur at rest');
    check(fxOf(s.cards[2], 'Seq - Blur FX').property(1)._post(9.99) > 20, 'blur at the end (out)');
  }
});
toolTest('bounce', {
  sel: (s) => [s.cards[0], s.img], update: { elasticity: 80, mode: 'drop' },
  after: ({ s }) => {
    const sc = prop(s.cards[0], 'ADBE Scale');
    check(near(sc._post(0), [0, 0]), () => 'pop starts at 0 ' + JSON.stringify(sc._post(0)));
    check(near(sc._post(5), [100, 100], 1), () => 'pop settles ' + JSON.stringify(r2(sc._post(5))));
    check(maxOver((t) => sc._post(t)[0], 0, 2).m > 104, 'pop overshoots');
  },
  afterUpdate: ({ s }) => {
    const P = prop(s.cards[0], 'ADBE Position');
    check(P._post(0.01)[1] < P._static(0)[1] - 200, 'drop starts above');
    check(near(P._post(6), P._static(6), 1), 'drop lands');
    check(near(prop(s.cards[0], 'ADBE Scale')._post(1), [100, 100]), 'drop does not scale');
  }
});
toolTest('bounce', {
  label: 'keyframes inertia, separated position', sel: (s) => [s.cards[1]], params: { mode: 'keys' }, t1: 1.2, t2: 1.6,
  setup: (s) => {
    const P = prop(s.cards[1], 'ADBE Position');
    P.dimensionsSeparated = true;
    const X = prop(s.cards[1], 'ADBE Position_0');
    X.setValueAtTime(0, 200); X.setValueAtTime(1, 960);
  },
  after: ({ s }) => {
    const X = prop(s.cards[1], 'ADBE Position_0');
    check(!near(X._post(1.15), 960, 0.5), 'inertia overshoot after the last key');
    check(near(X._post(6), 960, 0.5), 'inertia settles');
  }
});
toolTest('carousel', {
  sel: (s) => s.cards, created: 1, params: { radius: 500 }, update: { rotX: 10, style: 'line' }, readSel: (s) => [s.cards[0]],
  removeSel: (s, c) => [c.layer('SaaSFlow Carousel')], ignore: [/Transform \/ (Anchor Point|Position|Scale)$/, /^__layers$/],
  after: ({ s, c }) => {
    const P = s.cards.map((L) => prop(L, 'ADBE Position')._post(0));
    check(P.every((p) => p.length === 3), 'items are 3D');
    // default order = layer order: the top layer (Card 3) is item 1 and starts in front
    check(near(P[2], [960, 540, 0], 1), () => 'item 1 in front at 0s ' + JSON.stringify(r2(P[2])));
    check(new Set(P.map((p) => JSON.stringify(r2(p)))).size === 3, 'items at distinct places');
    const P2 = prop(s.cards[2], 'ADBE Position')._post(2.5);
    check(!near(P2, P[2], 1), 'step motion moves items');
    const op = s.cards.map((L) => prop(L, 'ADBE Opacity')._post(0));
    check(op[2] > op[0] && near(op[0], op[1]), () => 'depth fade ' + r2(op));
  },
  afterUpdate: ({ s }) => {
    const P = s.cards.map((L) => prop(L, 'ADBE Position')._post(0));
    check(near(P[2].slice(0, 2), [960, 1080 * 0.46], 2), () => 'line: item 1 at the middle pin ' + JSON.stringify(r2(P[2])));
    check(P[1][0] > P[2][0] && P[0][0] < P[2][0], () => 'line: neighbours on both sides ' + JSON.stringify(r2(P)));
  }
});
toolTest('autoInOut', {
  sel: (s) => [s.cards[0], s.en], params: { inStyle: 'up', outStyle: 'blur' }, update: { distance: 150, inStyle: 'rotate' },
  after: ({ s }) => {
    const L = s.cards[0];
    check(near(prop(L, 'ADBE Opacity')._post(0), 0), 'hidden at in point');
    check(near(prop(L, 'ADBE Opacity')._post(5), 100), 'visible in the middle');
    check(near(prop(L, 'ADBE Position')._post(5), prop(L, 'ADBE Position')._static(5)), 'rest in the middle');
    check(prop(L, 'ADBE Position')._post(0)[1] > prop(L, 'ADBE Position')._static(0)[1] + 50, 'slide up starts lower');
    check(fxOf(L, 'AutoIO - Blur FX').property(1)._post(9.99) > 20, 'blur out at the end');
  }
});
toolTest('float', {
  sel: (s) => [s.cards[2]], params: { amplitude: 20, scale: 3 }, update: { amplitude: 40, style: 'drift' }, t1: 0, t2: 0.7,
  after: ({ s }) => {
    const P = prop(s.cards[2], 'ADBE Position'), d = maxOver((t) => Math.abs(P._post(t)[1] - P._static(t)[1]), 0, 6, 0.05).m;
    check(d > 15 && d <= 20.01, () => 'float amplitude ' + d);
  }
});
toolTest('shake', {
  sel: (s) => [s.img], params: { strength: 30 }, update: { style: 'wiggle', strength: 10 }, t1: 0, t2: 0.1,
  after: ({ s }) => {
    const P = prop(s.img, 'ADBE Position');
    check(maxOver((t) => Math.abs(P._post(t)[0] - P._static(t)[0]), 0, 0.5, 0.01).m > 10, 'shakes at the start');
    check(near(P._post(3), P._static(3)), 'still after the duration');
  }
});
toolTest('wipeReveal', {
  sel: (s) => [s.img, s.ar], created: 2, params: { direction: 'auto' }, noReadBack: ['direction'], update: { style: 'block', softness: 0 },
  readSel: (s) => [s.img], removeSel: (s) => [s.img, s.ar],
  after: ({ s, call }) => {
    const m0 = bbox(maskPath(s.img, 'SaaSFlow Wipe', 0)), m5 = bbox(maskPath(s.img, 'SaaSFlow Wipe', 5));
    check(m0.x1 <= 0.5, () => 'wipe: nothing visible at 0s ' + JSON.stringify(m0));
    check(m5.x0 < 0 && m5.x1 > 1200, () => 'wipe: fully open at 5s ' + JSON.stringify(m5));
    check(fxVal(s.ar, 'Wipe - Direction') === 2, 'Arabic text defaults to right-to-left');
    check(fxVal(s.img, 'Wipe - Direction') === 1, 'other layers default to left-to-right');
    const a = maskPath(s.ar, 'SaaSFlow Wipe', 0.4), r = s.ar.sourceRectAtTime(0.4);
    check(bbox(a).x1 > r.left + r.width - 1 && bbox(a).x0 > r.left, () => 'RTL wipe grows from the right ' + JSON.stringify(bbox(a)));
  },
  afterUpdate: ({ s, c }) => {
    const blk = c._layers.find((L) => L._name === 'SaaSFlow Wipe Block' && L._parentLayer === s.img);
    const pth = blk.property('ADBE Root Vectors Group').property('Block').property('ADBE Vectors Group').property('Block Path').property('ADBE Vector Shape');
    check(bbox(pth._post(0.2)).w > 10, 'block visible mid-way');
    check(bbox(pth._post(5)).w < 0.01, 'block gone at rest');
  }
});
toolTest('gradientReveal', {
  sel: (s) => [s.en, s.ar, s.cards[0]], params: { angle: 90 }, update: { softness: 80, tint: false }, readSel: (s) => [s.en], ignore: TXT_IGNORE,
  after: ({ s }) => {
    for (const L of [s.en, s.ar]) {
      check(selectorAmounts(L, 'SaaSFlow GReveal Fade', 0).every((v) => near(v, 100)), `${L._name}: hidden at 0s`);
      check(selectorAmounts(L, 'SaaSFlow GReveal Fade', 5).every((v) => near(v, 0)), `${L._name}: visible at 5s`);
      check(selectorAmounts(L, 'SaaSFlow GReveal Tint 1', 5).every((v) => near(v, 0)), `${L._name}: no tint at rest`);
    }
    const en = selectorAmounts(s.en, 'SaaSFlow GReveal Fade', 0.2), ar = selectorAmounts(s.ar, 'SaaSFlow GReveal Fade', 0.2);
    check(en[0] < en[en.length - 1], () => 'EN reveals from the first letter ' + r2(en));
    check(ar[0] > ar[ar.length - 1], () => 'AR at 90 deg reveals visually left-to-right (last logical letter first) ' + r2(ar));
    const tint = selectorAmounts(s.en, 'SaaSFlow GReveal Tint 1', 0.2);
    check(Math.max(...tint) > 50, () => 'tint band visible mid-way ' + r2(tint));
    const m0 = bbox(maskPath(s.cards[0], 'SaaSFlow Gradient Reveal', 0)), m5 = bbox(maskPath(s.cards[0], 'SaaSFlow Gradient Reveal', 5));
    check(m0.x1 < -180, () => 'card hidden at 0s ' + JSON.stringify(m0));
    check(m5.x1 > 180 + 100, () => 'card visible at 5s ' + JSON.stringify(m5));
  }
});
toolTest('pixelWipe', {
  sel: (s) => [s.img, s.ar], created: 2, params: { direction: 'auto' }, noReadBack: ['direction'], update: { pixels: 24, mode: 'out' }, readSel: (s) => [s.img],
  after: ({ s, c }) => {
    const m0 = bbox(maskPath(s.img, 'SaaSFlow Pixel Wipe', 0)), m5 = bbox(maskPath(s.img, 'SaaSFlow Pixel Wipe', 5));
    check(m0.x1 <= 0.5, () => 'pixel: nothing visible at 0s ' + JSON.stringify(m0));
    check(m5.x0 < 0 && m5.x1 >= 1200, () => 'pixel: fully open at 5s ' + JSON.stringify(m5));
    const band = c._layers.find((L) => L._name === 'SaaSFlow Pixel Band' && L._parentLayer === s.img);
    const pth = band.property('ADBE Root Vectors Group').property('Band').property('ADBE Vectors Group').property('Band Path').property('ADBE Vector Shape');
    check(bbox(pth._post(0.65)).w > 10, 'band visible mid-way');
    const mid = maskPath(s.img, 'SaaSFlow Pixel Wipe', 0.65);
    const xs = new Set(mid.vertices.map((v) => Math.round(v[0])));
    check(xs.size > 3, 'ragged edge has several columns');
    check(fxVal(s.ar, 'Pixel - Direction') === 2, 'Arabic text defaults to right-to-left');
  }
});

// interaction tools
function cursorScene(s, call, extra) {
  s.c.select(s.cards);
  const r = call('apply', 'cursor', asciiJSON(Object.assign({}, extra || {})));
  check(r.ok, () => 'cursor apply ' + JSON.stringify(r));
  return s.c.layer('SaaSFlow Cursor');
}
toolTest('cursor', {
  sel: (s) => s.cards, created: 1, params: { moveTime: 0.7, holdTime: 0.8 }, update: { size: 140, style: 'hand' }, readSel: (s) => [s.cards[1]],
  removeSel: (s) => [s.cards[0]],
  after: ({ c, s }) => {
    const C = c.layer('SaaSFlow Cursor'), P = prop(C, 'ADBE Position');
    check(near(P._post(0), [1920 * 0.82, 1080 * 0.86], 1), () => 'cursor starts at the start point ' + JSON.stringify(r2(P._post(0))));
    for (let k = 0; k < 3; k++) {
      const ctr = s.cards[k].sourceRectAtTime(0); const want = [prop(s.cards[k], 'ADBE Position')._static(0)[0] + ctr.left + ctr.width / 2, prop(s.cards[k], 'ADBE Position')._static(0)[1] + ctr.top + ctr.height / 2];
      const hit = maxOver((t) => -Math.hypot(P._post(t)[0] - want[0], P._post(t)[1] - want[1]), 0, 9.9, 0.05);
      check(hit.m > -2, () => `cursor reaches card ${k + 1} (closest ${(-hit.m).toFixed(1)} px)`);
    }
  }
});
toolTest('hover', {
  label: 'with cursor', sel: (s) => [s.cards[1]], params: { radius: 150, scale: 40 }, update: { radius: 260 },
  setup: (s, ae, call) => { cursorScene(s, call, {}); }, t1: 0.05, t2: 2.2,
  after: ({ s }) => {
    const sc = prop(s.cards[1], 'ADBE Scale');
    const m = maxOver((t) => sc._post(t)[0], 0, 9.9, 0.05);
    check(m.m > 125, () => 'hover scales up when the cursor arrives: max ' + m.m.toFixed(1));
    check(near(sc._post(0), [100, 100]), 'no hover while the cursor is away');
  }
});
toolTest('hover', {
  label: 'manual, no cursor', sel: (s) => [s.cards[1]], params: {}, animated: false, update: { amount: 50 },
  afterUpdate: ({ s }) => { check(near(prop(s.cards[1], 'ADBE Scale')._post(1), [120, 120], 0.5), () => 'manual amount 50 -> scale 120: ' + JSON.stringify(prop(s.cards[1], 'ADBE Scale')._post(1))); }
});
toolTest('smartZoom', {
  sel: (s) => [s.img], update: { zoom: 220, mode: 'in' },
  after: ({ s }) => {
    const sc = prop(s.img, 'ADBE Scale');
    check(maxOver((t) => sc._post(t)[0]).m > 120, 'zooms in');
    check(near(sc._post(0), [100, 100]), 'starts at 100%');
  }
});
toolTest('spotlight', {
  sel: (s) => [s.cards[1]], created: 2, update: { dim: 60 }, readSel: (s) => [s.cards[1]], removeSel: (s) => [s.cards[1]],
  after: ({ c }) => {
    const D = c.layer('SaaSFlow Spotlight'), B = c.layer('SaaSFlow Spotlight Blur');
    check(D && B && B.adjustmentLayer && B._parentLayer === D, 'dim + blur layers');
    check(near(prop(D, 'ADBE Opacity')._post(0), 0) && near(prop(D, 'ADBE Opacity')._post(2), 65), () => 'dim fades in to 65: ' + prop(D, 'ADBE Opacity')._post(2));
    check(near(prop(D, 'ADBE Opacity')._post(9.99), 0, 1), 'dim fades out at the end');
    const hole = bbox(D.property('ADBE Mask Parade').property('Spotlight Hole 1').property('ADBE Mask Shape')._post(2));
    check(near([hole.x0, hole.y0, hole.x1, hole.y1], [780 - 18, 650 - 18, 1140 + 18, 870 + 18], 0.5), () => 'hole around card 2 ' + JSON.stringify(hole));
    const hb = bbox(B.property('ADBE Mask Parade').property('Spotlight Hole 1').property('ADBE Mask Shape')._post(2));
    check(near([hb.x0, hb.y0, hb.x1, hb.y1], [hole.x0, hole.y0, hole.x1, hole.y1], 0.5), 'blur layer has the same hole');
    check(near(fxOf(B, 'Spotlight Blur FX').property(1)._post(2), 6), 'background blur');
    check(near(fxOf(D, 'Spotlight - Fill FX').property('ADBE Fill-0002')._post(2), [7 / 255, 4 / 255, 13 / 255, 1], 0.002), 'dim colour');
  }
});
toolTest('glass', {
  sel: (s) => [s.cards[0]], created: 2, animated: false, update: { blur: 50 }, readSel: (s) => [s.cards[0]], removeSel: (s) => [s.cards[0]],
  after: ({ c, s }) => {
    const B = c.layer('SaaSFlow Glass Blur'), G = c.layer('SaaSFlow Glass');
    check(B.adjustmentLayer && B.index === s.cards[0].index + 2 && G.index === s.cards[0].index + 1, () => 'glass layers sit under the card: ' + c._layers.map((L) => L._name).join(', '));
    const m = bbox(B.property('ADBE Mask Parade').property('Glass Shape').property('ADBE Mask Shape')._post(1));
    check(near([m.x0, m.y0, m.x1, m.y1], [280, 630, 680, 890], 0.5), () => 'blur mask wraps the card ' + JSON.stringify(m));
    const gp = G.property('ADBE Root Vectors Group').property('Glass').property('ADBE Vectors Group').property('Glass Path').property('ADBE Vector Shape')._post(1);
    const g = bbox(gp);
    check(near([g.x0, g.y0, g.x1, g.y1], [-200, -130, 200, 130], 0.5), () => 'glass shape in card space ' + JSON.stringify(g));
    check(near(fxOf(B, 'Glass Blur FX').property(1)._post(1), 30), 'blur amount');
  }
});
toolTest('gradient', {
  sel: (s) => [s.en, s.cards[0]], animated: false, update: { angle: 45 }, readSel: (s) => [s.cards[0]],
  after: ({ s }) => {
    const R = fxOf(s.cards[0], 'Gradient - Ramp FX');
    check(near(R.property('ADBE Ramp-0001')._post(0), [-180, 0]) && near(R.property('ADBE Ramp-0003')._post(0), [180, 0]), 'ramp spans the card left to right');
    check(near(R.property('ADBE Ramp-0007')._post(0), 0), 'no blend with original');
    check(fxOf(s.cards[0], 'Gradient - Matte FX').property(1)._ref === s.cards[0], 'matte keeps the layer alpha');
  }
});
toolTest('gradient', {
  label: 'animated radial', sel: (s) => [s.img], params: { shape: 'radial', speed: 90 }, t1: 0, t2: 1,
  after: ({ s }) => { check(fxOf(s.img, 'Gradient - Ramp FX').property('ADBE Ramp-0005')._post(0) === 2, 'radial ramp'); }
});
toolTest('shadow', {
  sel: (s) => [s.cards[0], s.img], animated: false, update: { distance: 40 },
  after: ({ s }) => {
    const K = fxOf(s.cards[0], 'Shadow - Key FX'), A = fxOf(s.cards[0], 'Shadow - Ambient FX');
    check(near(K.property('ADBE Drop Shadow-0002')._post(0), 35 * 2.55, 0.01), 'key opacity on the 0-255 scale');
    check(near(A.property('ADBE Drop Shadow-0002')._post(0), 0.6 * 0.5 * 35 * 2.55, 0.01), 'ambient opacity');
    check(near(K.property('ADBE Drop Shadow-0004')._post(0), 18) && near(A.property('ADBE Drop Shadow-0005')._post(0), 110), 'distance / softness');
  }
});

// ---------------------------------------------------------------- host script itself
test('host script: ES3, ASCII, no trailing commas', () => {
  try { acorn.parse(HOST, { ecmaVersion: 3 }); } catch (e) { check(false, 'ES3 parse: ' + e.message); }
  check(!/[^\x00-\x7e\t\r\n]/.test(HOST), 'non-ASCII character in host.jsx');
  check(!/,\s*[\]}]/.test(HOST.replace(/'(?:[^'\\\n]|\\.)*'/g, "''")), 'trailing comma before ] or } (ExtendScript adds an undefined element)');
  const m = HOST.match(/\.(forEach|map|filter|reduce|some|every|trim|bind)\(|\bJSON\.|Object\.keys|Array\.isArray/);
  check(!m, () => 'ES5 library call in host: ' + m[0]);
});

// ---------------------------------------------------------------- special tests
test('hover follows an existing cursor', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  const C = cursorScene(s, call, {});
  c.select([s.cards[1]]);
  const r = call('apply', 'hover', asciiJSON({}));
  check(r.ok, () => 'hover apply ' + JSON.stringify(r));
  check(fxOf(s.cards[1], 'Hover - Cursor Layer').property(1)._ref === C, 'hover linked to the cursor');
  syntaxAll(c, 'hover');
  evalAll(c, 'hover');
  const L = s.cards[1], sc = prop(L, 'ADBE Scale');
  const m = maxOver((t) => sc._post(t)[0], 0, 9.9, 0.05);
  check(m.m > 125, () => 'hover scales up when the cursor arrives: max ' + m.m.toFixed(1));
  // the content centre must not drift while the layer scales (anchor compensation)
  const centre = (t) => { const rc = L.sourceRectAtTime(t); return ae.toComp(L, [rc.left + rc.width / 2, rc.top + rc.height / 2], t); };
  check(near(centre(m.at), centre(0), 1.5), () => `content centre drifts while hovering: ${JSON.stringify(r2(centre(0)))} -> ${JSON.stringify(r2(centre(m.at)))}`);
  // a new cursor replaces the old one and hover follows it
  c.select([s.cards[0], s.cards[1], C]);
  const r2_ = call('apply', 'cursor', asciiJSON({}));
  check(r2_.ok, 'second cursor');
  const C2 = c.layer('SaaSFlow Cursor');
  check(C2 !== C && C._removed, 'old cursor replaced');
  check(fxOf(s.cards[1], 'Hover - Cursor Layer').property(1)._ref === C2, 'hover repointed to the new cursor');
  evalAll(c, 'after cursor swap');
});
test('composition: float + shake + hover on one layer', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[2];
  cursorScene(s, call, {});
  for (const id of ['float', 'shake', 'hover', 'autoInOut', 'smartZoom']) {
    c.select([L]);
    const r = call('apply', id, asciiJSON({}));
    check(r.ok, () => id + ' apply ' + JSON.stringify(r));
  }
  const ex = prop(L, 'ADBE Position').expression;
  check(/<sf:float/.test(ex) && /<sf:shake/.test(ex) && /<sf:autoInOut/.test(ex), 'all position blocks present');
  check(ex.indexOf('<sf:shake') > ex.indexOf('<sf:float') && ex.indexOf('<sf:float') > ex.indexOf('<sf:autoInOut'), 'blocks sorted by priority');
  syntaxAll(c, 'stack');
  evalAll(c, 'stack');
  c.select([L]);
  check(call('remove', 'shake').ok, 'remove shake');
  const ex2 = prop(L, 'ADBE Position').expression;
  check(!/<sf:shake/.test(ex2) && /<sf:float/.test(ex2), 'only shake removed');
  check(call('state').sel[0].rigs.sort().join(',') === 'autoInOut,float,hover,smartZoom', () => 'rigs: ' + JSON.stringify(call('state').sel[0].rigs));
  evalAll(c, 'after partial remove');
  for (const id of ['float', 'hover', 'autoInOut', 'smartZoom']) { c.select([L]); check(call('remove', id).ok, 'remove ' + id); }
  for (const lf of leaves(L._root)) { check(!lf._expr, () => 'expression left on ' + pathOf(lf)); }
});
test('foreign expressions are kept and restored', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[0];
  const P = prop(L, 'ADBE Position');
  const mine = '[value[0] + 10, value[1]]; // user code */ with a comment';
  P.expression = mine;
  c.select([L]);
  const r = call('apply', 'float', asciiJSON({}));
  check(r.ok && (r.warn || []).includes('replacedExpression'), () => 'expected a replacedExpression warning ' + JSON.stringify(r));
  evalAll(c, 'float over user expression');
  c.select([L]);
  call('remove', 'float');
  check(P.expression === mine, () => 'user expression not restored: ' + JSON.stringify(P.expression));
});
test('smartEase: bezier ease on selected keys', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[0];
  const P = prop(L, 'ADBE Position'), O = prop(L, 'ADBE Opacity');
  P.setValueAtTime(0, [200, 700]); P.setValueAtTime(1, [800, 700]); P.setValueAtTime(2, [800, 300]);
  O.setValueAtTime(0, 0); O.setValueAtTime(1, 100);
  P._selKeys = [1, 2, 3]; O._selKeys = [2];
  L.selectedProperties = [P, O];
  c.select([L]);
  const r = call('apply', 'smartEase', asciiJSON({ x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }));
  check(r.ok && r.n === 3, () => 'smartEase result ' + JSON.stringify(r));
  const k1 = P.keyOutTemporalEase(1)[0], k2 = P.keyInTemporalEase(2)[0];
  check(near(k1.influence, 25, 0.01) && near(k2.influence, 75, 0.01), () => `influences ${k1.influence} / ${k2.influence}`);
  check(near(k1.speed, 0.4 * 600, 0.5), () => 'out speed ' + k1.speed);
  check(near(k2.speed, 0, 0.01), () => 'in speed ' + k2.speed);
  const o = O.keyInTemporalEase(2)[0];
  check(near(o.influence, 75, 0.01), 'single selected key eases its incoming segment');
  L.selectedProperties = [];
  check(call('apply', 'smartEase', asciiJSON({})).code === 'noKeys', 'no keys -> noKeys');
});
test('loop: cycle after the keys', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[0];
  const R = prop(L, 'ADBE Rotate Z');
  R.setValueAtTime(0, 0); R.setValueAtTime(1, 90);
  c.select([L]);
  const r = call('apply', 'loop', asciiJSON({ type: 'cycle' }));
  check(r.ok && r.n === 1, () => 'loop apply ' + JSON.stringify(r));
  syntaxAll(c, 'loop');
  evalAll(c, 'loop');
  check(near(R._post(1.5), 45), () => 'cycle at 1.5s ' + R._post(1.5));
  check(call('update', 'loop', asciiJSON({ type: 'pingpong' })).ok, 'update loop');
  check(near(R._post(1.25), 67.5), () => 'pingpong at 1.25s ' + R._post(1.25));
  check(near(R._post(-0.5), 0), 'nothing before the first key (side = after)');
  c.select([L]);
  check(call('remove', 'loop').ok, 'remove loop');
  check(!R.expression, 'loop expression removed');
});
test('anchor: move to a corner without visual jump', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  for (const L of [s.cards[0], s.img, s.en]) {
    prop(L, 'ADBE Scale').setValue([150, 80]);
    prop(L, 'ADBE Rotate Z').setValue(30);
    const r = L.sourceRectAtTime(0), probe = [r.left + r.width * 0.3, r.top + r.height * 0.7];
    const before = ae.toComp(L, probe, 0);
    c.select([L]);
    const res = call('apply', 'anchor', asciiJSON({ pos: 'br' }));
    check(res.ok, () => 'anchor ' + JSON.stringify(res));
    const A = prop(L, 'ADBE Anchor Point')._static(0);
    check(near(A, [r.left + r.width, r.top + r.height], 0.01), () => `${L._name}: anchor ${JSON.stringify(r2(A))}`);
    check(near(ae.toComp(L, probe, 0), before, 0.01), () => `${L._name}: content moved ${JSON.stringify(r2(before))} -> ${JSON.stringify(r2(ae.toComp(L, probe, 0)))}`);
  }
  // keyframed position + a float rig on top: keys shift, expression value is not baked in
  const L = s.cards[1], P = prop(L, 'ADBE Position');
  P.setValueAtTime(0, [500, 500]); P.setValueAtTime(1, [900, 500]);
  c.select([L]);
  call('apply', 'float', asciiJSON({}));
  c.select([L]);
  call('apply', 'anchor', asciiJSON({ pos: 'tl' }));
  check(near(P.keyValue(1).slice(0, 2), [500 - 180, 500 - 110], 0.01), () => 'keys shifted ' + JSON.stringify(P.keyValue(1)));
  check(near(P.keyValue(2).slice(0, 2), [900 - 180, 500 - 110], 0.01), () => 'second key shifted ' + JSON.stringify(P.keyValue(2)));
  const A = prop(L, 'ADBE Anchor Point');
  A.setValueAtTime(0, [0, 0]); A.setValueAtTime(1, [10, 10]);
  c.select([L]);
  const sk = call('apply', 'anchor', asciiJSON({ pos: 'c' }));
  check(!sk.ok && sk.code === 'anchorSkipped', 'animated anchor skipped');
});
test('state: Arabic text is reported intact', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  c.select([s.ar, s.cards[0]]);
  const st = call('state');
  check(st.sel.length === 2 && st.sel[0].t === 'text' && st.sel[0].text === AR_TEXT, () => 'state text ' + JSON.stringify(st.sel[0]));
  check(st.sel[1].t === 'shape', 'shape type');
  ae.app.project.activeItem = null;
  check(call('state').comp === null, 'no comp');
  check(call('apply', 'float', '{}').code === 'noComp', 'noComp');
});
test('errors: empty selection and wrong layer types', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  c.select([]);
  for (const id of ['textAnim', 'typing', 'exploder']) { check(call('apply', id, '{}').code === 'needText', id + ' needs text'); }
  for (const id of ['bounce', 'float', 'wipeReveal', 'glass', 'shadow', 'hover', 'spotlight', 'cursor', 'uiSequence']) { check(call('apply', id, '{}').code === 'noSel', id + ' needs a selection'); }
  c.select([s.cards[0]]);
  check(call('apply', 'carousel', '{}').code === 'needTwo', 'carousel needs two');
  check(call('apply', 'nope', '{}').code === 'unknownTool', 'unknown tool');
  check(call('remove', 'float').code === 'noRig', 'remove without rig');
  check(call('update', 'float', '{}').code === 'noRig', 'update without rig');
  check(call('read', 'float').found === false, 'read without rig');
});
test('update: auto direction per layer, exploder follows text direction', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  c.select([s.ar, s.en]);
  check(call('apply', 'wipeReveal', asciiJSON({ direction: 'auto' })).ok, 'wipe apply');
  const u = call('update', 'wipeReveal', asciiJSON({ direction: 'auto', duration: 1 }));
  check(u.ok && u.n === 2, () => 'wipe update ' + JSON.stringify(u));
  c.select([s.ar]);
  check(call('read', 'wipeReveal').values.direction === 'rtl', 'auto stays right-to-left on Arabic text after update');
  c.select([s.en]);
  check(call('read', 'wipeReveal').values.direction === 'ltr', 'auto stays left-to-right on English text after update');
  for (const [L, sign] of [[s.en, -1], [s.ar, 1]]) {
    c.select([L]);
    check(call('apply', 'exploder', asciiJSON({ randomness: 0, mode: 'out' })).ok, 'exploder apply');
    const xs = selectorAmounts(L, 'SaaSFlow Explode Move', 0.5);
    check(Math.sign(xs[0]) === sign && Math.sign(xs[xs.length - 1]) === -sign,
      () => (sign > 0 ? 'Arabic' : 'English') + ' exploder: first/last pieces move ' + r2([xs[0], xs[xs.length - 1]]));
  }
});
test('undo groups are balanced', () => {
  const { ae, call } = boot();
  const s = scene(ae);
  s.c.select([s.cards[0]]);
  call('apply', 'float', '{}');
  call('update', 'float', '{"amplitude": 3}');
  call('remove', 'float');
  check(ae.log.undo === 0, 'undo depth ' + ae.log.undo);
});

// every tool on awkward layers: 3D, separated position, parented to a rotated + scaled null, camera in the selection
const LAYER_TOOLS = ['bounce', 'carousel', 'autoInOut', 'float', 'shake', 'uiSequence', 'wipeReveal', 'gradientReveal', 'pixelWipe',
  'cursor', 'hover', 'smartZoom', 'spotlight', 'glass', 'gradient', 'shadow', 'textAnim', 'typing', 'exploder', 'counter'];
for (const variant of ['3D', 'separated', 'parented']) {
  test('awkward layers: ' + variant, () => {
    for (const id of LAYER_TOOLS) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c;
      const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
      c._layers.unshift(cam);
      const targets = [s.cards[0], s.cards[1], s.en];
      if (variant === '3D') { for (const L of targets) { L.threeDLayer = true; } }
      if (variant === 'separated') { for (const L of targets) { prop(L, 'ADBE Position').dimensionsSeparated = true; } }
      if (variant === 'parented') {
        const N = c.layers.addNull();
        N.name = 'Rig';
        prop(N, 'ADBE Rotate Z').setValue(20);
        prop(N, 'ADBE Scale').setValue([80, 120]);
        prop(N, 'ADBE Position').setValue([900, 500]);
        for (const L of targets) { L.setParentWithJump(N); }
      }
      if (id === 'hover') { cursorScene(s, call, {}); }
      const before = statics(c), n0 = c.numLayers;
      const isText = ['textAnim', 'typing', 'exploder', 'counter'].includes(id);
      c.select(isText ? [s.en, cam] : [cam].concat(targets));
      const r = call('apply', id, '{}');
      if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      const nErr = cur.fails.length;
      syntaxAll(c, id);
      evalAll(c, id);
      if (cur.fails.length > nErr) { continue; }
      c.select(isText ? [s.en] : targets);
      const rm = call('remove', id);
      check(rm.ok, () => `${id}: remove ${JSON.stringify(rm)}`);
      const n1 = c.numLayers;
      if (id === 'cursor' || id === 'spotlight' || id === 'glass') {
        check(n1 === n0, () => `${id}: ${n1 - n0} helper layers left`);
      }
      const d = diffStatics(before, statics(c), TXT_IGNORE.concat(id === 'carousel' ? [/Transform \/ (Anchor Point|Position|Scale)$/, /^__layers$/] : []));
      check(d.length === 0 || id === 'uiSequence' || id === 'carousel', () => `${id}: not clean:\n      ` + d.slice(0, 6).join('\n      '));
    }
  });
}

// ---------------------------------------------------------------- layers that start mid-timeline
// Every tool on layers trimmed or slid to [4s, 9s], with the playhead before, inside and after them, and with
// After Effects creating new layers at the playhead ("Create Layers at Composition Start Time" off).
const IN = 4, OUT = 9;
const TIMED = {
  textAnim: { sel: (s) => [s.en, s.ar] }, typing: { sel: (s) => [s.en] }, exploder: { sel: (s) => [s.en] }, counter: { sel: (s) => [s.en] },
  uiSequence: { sel: (s) => s.cards }, bounce: { sel: (s) => [s.cards[0]] }, carousel: { sel: (s) => s.cards },
  autoInOut: { sel: (s) => [s.en] }, float: { sel: (s) => s.cards, loop: true }, shake: { sel: (s) => [s.cards[0]], loop: true },
  wipeReveal: { sel: (s) => [s.en], params: { style: 'block' } }, gradientReveal: { sel: (s) => [s.en] }, pixelWipe: { sel: (s) => [s.en] },
  cursor: { sel: (s) => s.cards }, hover: { sel: (s) => [s.cards[0]], loop: true }, smartZoom: { sel: (s) => [s.img] },
  spotlight: { sel: (s) => [s.cards[1]] }, glass: { sel: (s) => [s.en], still: true }, gradient: { sel: (s) => [s.en], still: true },
  shadow: { sel: (s) => [s.en], still: true }
};
const opacityAt = (L, t) => prop(L, 'ADBE Opacity')._post(t);
function midScene(ae, how) {
  const s = scene(ae);
  for (const L of [s.img, ...s.cards, s.en, s.ar]) {
    if (how === 'slid' || L === s.img) { L.startTime = IN; L.outPoint = OUT; } else { L.inPoint = IN; L.outPoint = OUT; }
  }
  return s;
}
for (const [how, cti, atCTI] of [['trimmed', 0, false], ['slid', 6, false], ['trimmed', 9.5, true], ['slid', 6, true]]) {
  test(`mid-timeline layers: ${how}, playhead at ${cti}s${atCTI ? ', new layers at the playhead' : ''}`, () => {
    for (const id of Object.keys(TIMED)) {
      const spec = TIMED[id];
      const { ae, call } = boot();
      ae.prefs.createAtCTI = atCTI;
      const s = midScene(ae, how), c = s.c;
      const before = new Set(c._layers);
      c.time = cti;
      c.select(spec.sel(s));
      const defs = call('defs');
      const r = call('apply', id, asciiJSON(Object.assign(defaultsOf(defs[id]), spec.params || {})));
      if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      check(!(r.warn || []).includes('exprError'), () => `${id}: After Effects would report ${JSON.stringify(r.exprError)}`);
      const nErr = cur.fails.length;
      evalAll(c, id);
      if (cur.fails.length > nErr) { continue; }
      // the rig's own clock: 'start' is the playhead's offset into the layer, or 0 when the playhead is outside it
      if (defs[id].controls.some((k) => k[0] === 'start')) {
        c.select(spec.sel(s));
        const rd = call('read', id);
        // the spotlight layer itself starts at the playhead, so its own clock starts at 0
        const want = (cti > IN && cti < OUT && id !== 'spotlight') ? cti - IN : 0;
        check(rd.found && near(rd.values.start, want, 0.001), () => `${id}: start ${rd.values && rd.values.start}, expected ${want}`);
      }
      // the animation plays while the layer is on screen: the first frame differs from a frame 3.5 s later
      if (!spec.still && !spec.loop) {
        const ch = changedBetween(c, IN + 0.02 + ((cti > IN && cti < OUT) ? cti - IN : 0), Math.min(IN + 3.5 + ((cti > IN && cti < OUT) ? cti - IN : 0), OUT - 0.05));
        check(ch.length > 0, () => `${id}: nothing animates after the layer's in point`);
      }
      // layers the tool created: controllers and owners live with their layers, helpers cover them and hide outside
      for (const H of c._layers.filter((L) => !before.has(L))) {
        const tag = String(H.comment || '');
        if (tag.startsWith('saasflow:')) {
          check(H.inPoint <= IN + 1e-6 && H.outPoint >= OUT - 1e-6, () => `${id}: helper ${H._name} spans ${H.inPoint}-${H.outPoint}`);
          check(near(opacityAt(H, 1), 0, 1e-6) && near(opacityAt(H, OUT + 0.4), 0, 1e-6), () => `${id}: helper ${H._name} shows outside its layer`);
          if (id === 'glass') { check(opacityAt(H, 6) > 50, () => `${id}: helper ${H._name} hidden while its layer is on screen`); }
        } else {
          check(H.inPoint >= IN - 1e-6 && H.outPoint <= OUT + 1e-6 && H.inPoint < OUT, () => `${id}: ${H._name} spans ${H.inPoint}-${H.outPoint}, layers are ${IN}-${OUT}`);
          if (id === 'spotlight') { check(near(H.inPoint, (cti > IN && cti < OUT) ? cti : IN, 1e-6), () => `spotlight starts at ${H.inPoint}`); }
        }
      }
      c.select(spec.sel(s));
      check(call('remove', id).ok, () => `${id}: remove`);
    }
  });
}
test('mid-timeline layers: helpers follow a layer moved after apply', () => {
  const { ae, call } = boot();
  const s = midScene(ae, 'trimmed'), c = s.c;
  c.select([s.en]);
  check(call('apply', 'glass', '{}').ok, 'glass apply');
  c.select([s.en]);
  check(call('apply', 'wipeReveal', asciiJSON({ style: 'block' })).ok, 'wipe apply');
  s.en.startTime = 3;                                   // slide: now 7 - 12
  const helpers = c._layers.filter((L) => String(L.comment).startsWith('saasflow:'));
  check(helpers.length === 3, () => 'helpers: ' + helpers.map((L) => L._name).join(', '));
  const glassShape = helpers.find((L) => L.comment === 'saasflow:glassShape'), blur = helpers.find((L) => L.comment === 'saasflow:glassBlur');
  check(opacityAt(glassShape, 8) > 50 && opacityAt(blur, 8) > 50, 'glass shown where the layer now is');
  check(near(opacityAt(glassShape, 5), 0) && near(opacityAt(blur, 5), 0), 'glass hidden where the layer was');
  evalAll(c, 'moved');
});
test('mid-timeline layers: UI Sequence members animate when they appear', () => {
  const { ae, call } = boot();
  const s = midScene(ae, 'trimmed'), c = s.c;
  s.cards[2].inPoint = 6;                                // the last card appears later than the others
  c.select(s.cards);
  check(call('apply', 'uiSequence', asciiJSON({ mode: 'in', duration: 0.6, stagger: 0.1 })).ok, 'apply');
  for (const L of s.cards) {
    const a = L.inPoint;
    check(opacityAt(L, a + 0.01) < 50, () => `${L._name}: already visible at its first frame (${opacityAt(L, a + 0.01)})`);
    check(near(opacityAt(L, a + 1.5), 100), () => `${L._name}: not fully in 1.5 s after appearing`);
  }
});
test('expression errors are reported to the panel', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  c.select([s.cards[0]]);
  const r = call('apply', 'shadow', '{}');
  check(r.ok && !r.warn, () => 'clean apply reports nothing ' + JSON.stringify(r));
  // break a control the rig reads: AE would flag the expressions that use it
  fxOf(s.cards[0], 'Shadow - Distance').name = 'Renamed';
  c.select([s.cards[0]]);
  const u = call('update', 'shadow', '{"color": "#ff0000"}');
  check(u.ok, 'update still succeeds');
  c.select([s.cards[0]]);
  const r2 = call('apply', 'shadow', '{}');
  check(r2.ok && !(r2.warn || []).includes('exprError'), 'a fresh apply rebuilds a clean rig');
});

// ---------------------------------------------------------------- carousel v2
function carouselScene(params) {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  const cards = s.cards.concat([addRectShape(ae, c, 'Card 4', 360, 220, [700, 300]), addRectShape(ae, c, 'Card 5', 360, 220, [1200, 300])]);
  c.select(cards);
  const r = call('apply', 'carousel', asciiJSON(Object.assign({ order: 'selection' }, params)));
  check(r.ok, () => 'carousel apply ' + JSON.stringify(r));
  syntaxAll(c, 'carousel');
  evalAll(c, 'carousel');
  const at = (k, mn, t) => prop(cards[k], mn)._post(t);
  return { ae, call, s, c, cards, at, N: c.layer('SaaSFlow Carousel') };
}
test('carousel: cover flow', () => {
  const { at } = carouselScene({ style: 'coverflow', motion: 'static', spacing: 420, sideAngle: 55 });
  check(near(at(0, 'ADBE Position', 0), [960, 540, 0], 0.5) && near(at(0, 'ADBE Rotate Y', 0), 0), () => 'front item faces the camera ' + JSON.stringify(r2(at(0, 'ADBE Position', 0))));
  check(near(at(1, 'ADBE Position', 0), [1380, 540, 336], 0.5) && near(at(1, 'ADBE Rotate Y', 0), 55), () => 'next item on the right, turned toward the front ' + JSON.stringify(r2(at(1, 'ADBE Position', 0))));
  check(near(at(4, 'ADBE Position', 0), [540, 540, 336], 0.5) && near(at(4, 'ADBE Rotate Y', 0), -55), () => 'previous item on the left ' + JSON.stringify(r2(at(4, 'ADBE Position', 0))));
  check(near(at(2, 'ADBE Position', 0)[0], 1527, 0.5) && at(2, 'ADBE Position', 0)[2] > 336, 'outer items stack up behind');
  check(near(at(1, 'ADBE Opacity', 0), 85, 0.01) && near(at(2, 'ADBE Opacity', 0), 70, 0.01), () => 'depth fade ' + at(1, 'ADBE Opacity', 0) + ' ' + at(2, 'ADBE Opacity', 0));
});
test('carousel: stack', () => {
  const { at } = carouselScene({ style: 'stack', motion: 'step', hold: 1.2, transition: 0.8, stackOffset: 44, exitDir: 'left' });
  check(near(at(0, 'ADBE Position', 0), [960, 540, 0], 0.5), 'top card in the middle');
  check(near(at(1, 'ADBE Position', 0), [960, 496, 40], 0.5), () => 'next card peeks out above ' + JSON.stringify(r2(at(1, 'ADBE Position', 0))));
  check(at(1, 'ADBE Scale', 0)[0] < 100 && near(at(1, 'ADBE Opacity', 0), 85, 0.01), 'cards behind are smaller and dimmer');
  check(near(at(3, 'ADBE Opacity', 0), 0) && near(at(4, 'ADBE Opacity', 0), 0), 'only three cards show behind the top one');
  const mid = at(0, 'ADBE Position', 1.6);
  check(mid[0] < 860 && at(0, 'ADBE Rotate Z', 1.6) < 0, () => 'the top card flies out to the left, tilting ' + JSON.stringify(r2(mid)));
  check(at(0, 'ADBE Opacity', 1.95) < 50, 'and fades out');
  check(near(at(1, 'ADBE Position', 2.5), [960, 540, 0], 0.5), 'the next card is on top after the step');
  check(near(at(0, 'ADBE Opacity', 2.5), 0), 'the old top card waits hidden at the back');
});
test('carousel: wheel', () => {
  const { at } = carouselScene({ style: 'wheel', motion: 'static', radius: 520, faceCamera: false });
  check(near(at(0, 'ADBE Position', 0), [960, 540, 0], 0.5), 'front item in the middle');
  const y1 = 540 + 520 * Math.sin(Math.PI / 3);
  check(near(at(1, 'ADBE Position', 0), [960, y1, 260], 0.5) && near(at(1, 'ADBE Rotate X', 0), 60, 0.01), () => 'next item below, turned with the drum ' + JSON.stringify(r2(at(1, 'ADBE Position', 0))));
  check(near(at(4, 'ADBE Position', 0)[1], 540 - 520 * Math.sin(Math.PI / 3), 0.5), 'previous item above');
  check(near(at(2, 'ADBE Opacity', 0), 0), 'items on the back of the drum are hidden');
});
test('carousel: active item, steps, reverse, step size, focus and depth blur', () => {
  let k = carouselScene({ motion: 'static', active: 3 });
  check(near(k.at(2, 'ADBE Position', 0), [960, 540, 0], 0.5), 'active item 3 is in front');
  // keyframe the active item: the carousel follows
  fxOf(k.N, 'Carousel - Active Item').property(1).setValueAtTime(0, 1);
  fxOf(k.N, 'Carousel - Active Item').property(1).setValueAtTime(1, 2);
  check(near(k.at(0, 'ADBE Position', 0), [960, 540, 0], 0.5) && near(k.at(1, 'ADBE Position', 1), [960, 540, 0], 0.5), 'keyframed active item drives it');
  k = carouselScene({ motion: 'step', steps: 2, hold: 1.2, transition: 0.8 });
  check(near(k.at(2, 'ADBE Position', 9.9), [960, 540, 0], 0.5), 'stops after two steps');
  k = carouselScene({ motion: 'step', reverse: true, hold: 1.2, transition: 0.8 });
  check(near(k.at(4, 'ADBE Position', 2.5), [960, 540, 0], 0.5), 'reverse goes back one item');
  k = carouselScene({ motion: 'step', stepSize: 2, hold: 1.2, transition: 0.8 });
  check(near(k.at(2, 'ADBE Position', 2.5), [960, 540, 0], 0.5), 'step size 2 skips an item');
  k = carouselScene({ motion: 'static', focusScale: 120, depthBlur: 10 });
  check(near(k.at(0, 'ADBE Scale', 0), [120, 120, 120], 0.01), () => 'focus scale on the front item ' + JSON.stringify(k.at(0, 'ADBE Scale', 0)));
  const blur = (j) => fxOf(k.cards[j], 'Carousel - Blur FX').property(1)._post(0);
  check(near(blur(0), 0) && near(blur(1), 10, 0.01), () => 'depth blur ' + blur(0) + ' ' + blur(1));
  const rm = (k.c.select([k.N]), k.call('remove', 'carousel'));
  check(rm.ok && k.cards.every((L) => !fxOf(L, 'Carousel - Blur FX')), 'remove takes the blur effect away');
});
test('carousel: a carousel from 1.0 is upgraded when edited', () => {
  const k = carouselScene({ motion: 'static' });
  for (const n of ['Active Item', 'Step Size', 'Steps', 'Reverse', 'Side Angle', 'Stack Offset', 'Exit', 'Focus Scale', 'Depth Blur']) { fxOf(k.N, 'Carousel - ' + n).remove(); }
  k.c.select([k.cards[0]]);
  const u = k.call('update', 'carousel', asciiJSON({ style: 'coverflow', radius: 600 }));
  check(u.ok && !(u.warn || []).includes('exprError'), () => 'update ' + JSON.stringify(u));
  check(!!fxOf(k.N, 'Carousel - Active Item') && near(fxVal(k.N, 'Carousel - Radius'), 600), 'controls rebuilt with the new values');
  evalAll(k.c, 'carousel upgraded');
  check(near(k.at(1, 'ADBE Position', 0), [1380, 540, 336], 0.5), () => 'members follow the new style ' + JSON.stringify(r2(k.at(1, 'ADBE Position', 0))));
  const rd = k.call('read', 'carousel');
  check(rd.found && rd.values.style === 'coverflow' && rd.values.active === 1, () => 'read-back ' + JSON.stringify(rd.values && rd.values.style));
});

// ---------------------------------------------------------------- motion blur
test('motion blur: switch, strength and read-back', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[0];
  c.shutterAngle = 360; c.shutterPhase = -180;
  c.select([L]);
  let r = call('apply', 'float', asciiJSON({ mb: false, mbAmount: 100 }));
  check(r.ok && L.motionBlur === false && c.motionBlur === false && c.shutterAngle === 360, 'blur off: the layer and the comp are left alone');
  s.cards[1].motionBlur = true;
  c.select([s.cards[1]]);
  call('apply', 'shake', asciiJSON({ mb: false }));
  check(s.cards[1].motionBlur === true, 'blur off does not switch off blur the user turned on');
  c.select([L]);
  r = call('update', 'float', asciiJSON({ mb: true }));
  check(r.ok && L.motionBlur === true && c.motionBlur === true, 'live: switching on sets the layer and the comp switches');
  check(c.shutterAngle === 360, 'switching on alone keeps the comp strength');
  call('update', 'float', asciiJSON({ mbAmount: 150 }));
  check(c.shutterAngle === 270 && c.shutterPhase === -135, () => `150% = 270 deg, phase -135 (got ${c.shutterAngle}, ${c.shutterPhase})`);
  let rd = call('read', 'float');
  check(rd.values.mb === true && rd.values.mbAmount === 150, () => 'read-back ' + JSON.stringify(rd.values));
  call('update', 'float', asciiJSON({ mbAmount: 400 }));
  check(c.shutterAngle === 720 && c.shutterPhase === -360 && c.motionBlurSamplesPerFrame === 64 && c.motionBlurAdaptiveSampleLimit === 256, 'maximum strength with more samples');
  call('update', 'float', asciiJSON({ mbAmount: 33.3 }));
  check(c.shutterAngle === 60 && c.shutterPhase === -30, () => 'integer angle and phase ' + c.shutterAngle + ' ' + c.shutterPhase);
  check(c.motionBlurSamplesPerFrame === 64, 'samples are never lowered');
  call('update', 'float', asciiJSON({ mb: false, mbAmount: 200 }));
  check(L.motionBlur === false && c.shutterAngle === 60, 'switching off leaves the comp strength alone');
  rd = call('read', 'float');
  check(rd.values.mb === false, 'read-back after switching off');
  call('update', 'float', asciiJSON({ mbAmount: 250 }));
  check(c.shutterAngle === 60, 'the strength does nothing while blur is off');
  c.select([s.cards[2]]);
  r = call('apply', 'bounce', asciiJSON({ mb: true, mbAmount: 100 }));
  check(r.ok && s.cards[2].motionBlur && c.shutterAngle === 180 && c.shutterPhase === -90, 'apply with blur on');
  const st = call('state');
  check(st.comp.sa === 180 && st.comp.mb === true, () => 'state reports the comp shutter ' + JSON.stringify(st.comp));
  // tools that move nothing ignore the switch
  c.select([s.en]);
  s.en.motionBlur = false;
  call('apply', 'shadow', asciiJSON({ mb: true }));
  check(s.en.motionBlur === false, 'a non-motion tool does not touch motion blur');
});

test('motion blur: every motion tool, members, helpers and keyframes', () => {
  const defs = boot().call('defs');
  const motion = Object.keys(defs).filter((id) => defs[id].motion);
  check(motion.length >= 14, () => 'motion tools: ' + motion.join(','));
  for (const id of motion) {
    if (defs[id].action) { continue; }
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const spec = TIMED[id] || (id === 'loop' ? null : { sel: (x) => [x.cards[0]] });
    if (!spec) { continue; }
    const targets = spec.sel(s);
    c.select(targets);
    const r = call('apply', id, asciiJSON(Object.assign({}, spec.params || {}, { mb: true, mbAmount: 120 })));
    if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
    check(c.motionBlur === true && c.shutterAngle === 216, () => `${id}: comp blur on at 216 deg (got ${c.motionBlur}, ${c.shutterAngle})`);
    const moving = id === 'cursor' ? [c.layer('SaaSFlow Cursor')] : targets;
    for (const L of moving) { check(L && L.motionBlur === true, () => `${id}: ${L && L.name} has motion blur`); }
    if (id === 'cursor') { for (const L of targets) { check(L.motionBlur === false, `${id}: the targets do not move, no blur`); } }
    if (id === 'wipeReveal') {
      const helpers = [];
      for (let i = 1; i <= c.numLayers; i++) { const H = c.layer(i); if (String(H.comment).indexOf('saasflow:') === 0) { helpers.push(H); } }
      check(helpers.length && helpers.every((H) => H.motionBlur === true), `${id}: the moving block helper is blurred`);
    }
    c.select([targets[0]]);
    const rd = call('read', id);
    check(rd.found && rd.values.mb === true && rd.values.mbAmount === 120, () => `${id}: read-back ${JSON.stringify(rd.values && { mb: rd.values.mb, a: rd.values.mbAmount })}`);
    c.select(targets);
    const u = call('update', id, asciiJSON({ mb: false }));
    check(u.ok && moving.every((L) => L.motionBlur === false), () => `${id}: live switch off ${JSON.stringify(u)}`);
  }
  // a cursor that replaces the one in the selection
  {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const C0 = cursorScene(s, call, {});
    c.select([C0].concat(s.cards));
    const r = call('apply', 'cursor', asciiJSON({ mb: true, mbAmount: 100 }));
    check(r.ok && !r.warn, () => 'replacing a cursor with blur on ' + JSON.stringify(r));
    check(c.layer('SaaSFlow Cursor').motionBlur === true, 'the new cursor is blurred');
  }
  // smart ease: the layers whose keys were eased
  {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], P = prop(L, 'ADBE Position');
    P.setValueAtTime(0, [100, 100]); P.setValueAtTime(1, [800, 100]);
    P._selKeys = [1, 2];
    L.selectedProperties = [P];
    c.select([L]);
    const r = call('apply', 'smartEase', asciiJSON({ x1: 0.7, y1: 0, x2: 0.3, y2: 1, mb: true, mbAmount: 100 }));
    check(r.ok && L.motionBlur === true && c.motionBlur === true, () => 'smart ease with blur ' + JSON.stringify(r));
  }
});

// ---------------------------------------------------------------- report
let failed = 0;
for (const r of results) {
  const okR = r.fails.length === 0;
  if (!okR) { failed++; }
  console.log(`${okR ? 'PASS' : 'FAIL'}  ${r.name}`);
  for (const f of r.fails.slice(0, 25)) { console.log('      - ' + f.split('\n').join('\n        ')); }
  if (r.fails.length > 25) { console.log(`      ... ${r.fails.length - 25} more`); }
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
