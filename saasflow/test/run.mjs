// SaaSFlow host tests: runs every tool against the After Effects mock (test/mockae.mjs).
//   npm test        (builds first)
// For each tool: apply -> evaluate every expression over time (per character for text selectors)
// -> behaviour checks -> read/update round trip -> remove -> verify the project is clean again.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import { createAE, BlendingMode } from './mockae.mjs';
import { LAYER2, TEXT2, TIMED2, CREATORS2, register } from './specs2.mjs';
import { TIMED_KEYS, registerKeys } from './specs-keys.mjs';
import { registerPpro } from './specs-ppro.mjs';
import { registerTrack } from './specs-track.mjs';
import { registerAudio, addSound } from './specs-audio.mjs';
import { registerExport } from './specs-export.mjs';
import { registerGrid } from './specs-grid.mjs';
import { registerText2 } from './specs-text2.mjs';
import { LAYER3, TIMED3, CREATORS3, MB3, registerPhysics } from './specs-physics.mjs';
import { CREATORS4, registerUI } from './specs-ui.mjs';
import { LAYER5, TIMED5, CREATORS5, registerGen } from './specs-gen.mjs';
import { CREATORS6, registerData } from './specs-data.mjs';
LAYER2.push(...LAYER3, ...LAYER5);
Object.assign(TIMED2, TIMED3, TIMED5);
Object.assign(CREATORS2, CREATORS3, CREATORS4, CREATORS5, CREATORS6);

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
function boot(opts) {
  const ae = createAE(opts);
  // set up before the host loads (it reads $.fileName for the extension's folder as it starts)
  if (opts && opts.pre) { opts.pre(ae); }
  const names = Object.keys(ae.globals);
  const SF = new Function(...names, HOST + '\nreturn SaaSFlow;')(...names.map((n) => ae.globals[n]));
  const call = (fn, ...args) => {
    ae.strict.fx = true;
    let out;
    try { out = SF[fn](...args); } finally { ae.strict.fx = false; }
    // the host fell back to a guessed match name: its English name for that parameter did not match
    if (ae.log.guessedMN.length) { cur.fails.push(fn + ': looked up guessed match names ' + [...new Set(ae.log.guessedMN)].slice(0, 6).join(', ')); ae.log.guessedMN.length = 0; }
    // a parameter After Effects treats in a way that breaks the rig (Fill's Opacity fades the whole layer);
    // the self check measures it on purpose, on a throwaway layer
    const traps = ae.log.traps.filter((x) => !/ on Check Units \//.test(x));
    if (traps.length) { cur.fails.push(fn + ': ' + [...new Set(traps)].slice(0, 4).join('; ')); }
    ae.log.traps.length = 0;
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
  const o = { __layers: c._layers.map((L) => L._name + (L._3d ? ' [3D]' : '') + (L.enabled ? '' : ' [hidden]') + (L._matte ? ' <matte ' + L._matte._name + '>' : '') +
    (L.blendingMode !== BlendingMode.NORMAL ? ' (blend ' + L.blendingMode + ')' : '') + (L.comment ? ' {' + L.comment + '}' : '')).join(' | ') };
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
const opacityAt = (L, t) => prop(L, 'ADBE Opacity')._post(t);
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
    // Size 100% is a pointer 1.6 times a desktop one on a 1080 frame (26 px tall was lost in a video: self check 10)
    const sz = fxVal(C, 'Cursor - Size');
    check(near(prop(C, 'ADBE Scale')._post(0.5), [sz * 1.6, sz * 1.6], 1e-6), () => 'cursor size ' + JSON.stringify(r2(prop(C, 'ADBE Scale')._post(0.5))));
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
  label: 'no cursor: hovers in and out by itself', sel: (s) => [s.cards[1]], params: {}, t1: 0.1, t2: 1.2,
  after: ({ s }) => {
    const sc = (t) => prop(s.cards[1], 'ADBE Scale')._post(t)[0];
    check(fxOf(s.cards[1], 'Hover - Mode').property(1)._post(0) === 3, 'timed mode without a cursor');
    check(near(sc(0.2), 100, 0.01) && near(sc(1.2), 140, 0.01) && near(sc(3), 100, 0.01), () => 'in at 0.5 s, held, out ' + r2([sc(0.2), sc(1.2), sc(3)]));
  }
});
toolTest('hover', {
  label: 'manual, no cursor', sel: (s) => [s.cards[1]], params: { mode: 'manual' }, animated: false, update: { amount: 50 },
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
    // a shape layer's effects run in comp space: the card (at 480, 760) spans x 300..660
    check(near(R.property('ADBE Ramp-0001')._post(0), [300, 760]) && near(R.property('ADBE Ramp-0003')._post(0), [660, 760]), 'ramp spans the card left to right');
    check(near(R.property('ADBE Ramp-0007')._post(0), 0), 'no blend with original');
    check(!fxOf(s.cards[0], 'Gradient - Matte FX'), 'no matte from the shape layer itself (it made it vanish)');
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

// ---------------------------------------------------------------- paths
const trimOf = (L) => L.property('ADBE Root Vectors Group').property('SaaSFlow Trim');
function addPenPath(ae, c, name, verts, closed, pos, groupPos) {
  const L = c.layers.addShape();
  L.name = name;
  L.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').name = 'Shape 1';
  const grp = () => L.property('ADBE Root Vectors Group').property('Shape 1');
  grp().property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Group').name = 'Path 1';
  const sh = new ae.globals.Shape();
  sh.vertices = verts; sh.inTangents = verts.map(() => [0, 0]); sh.outTangents = verts.map(() => [0, 0]); sh.closed = closed;
  grp().property('ADBE Vectors Group').property('Path 1').property('ADBE Vector Shape').setValue(sh);
  grp().property('ADBE Vectors Group').addProperty('ADBE Vector Graphic - Stroke');
  T(L).property('ADBE Position').setValue(pos);
  if (groupPos) { grp().property('ADBE Vector Transform Group').property('ADBE Vector Position').setValue(groupPos); }
  return L;
}
toolTest('pathDraw', {
  sel: (s) => [s.cards[0], s.cards[1], s.en], params: { mode: 'inout', duration: 1 }, update: { direction: 'center', sequential: true },
  readSel: (s) => [s.cards[0]], removeSel: (s) => [s.cards[0], s.cards[1]],
  after: ({ s }) => {
    check(!s.en.property('ADBE Effect Parade').property('SaaSFlow | Path Draw'), 'text layers are skipped');
    const tm = trimOf(s.cards[0]), a = tm.property('ADBE Vector Trim Start'), b = tm.property('ADBE Vector Trim End');
    check(near(b._post(0), 0) && near(a._post(0), 0), 'nothing drawn at 0s');
    check(near(b._post(0.5), 50, 1), () => 'half drawn at 0.5s: ' + b._post(0.5));
    check(near(a._post(5), 0) && near(b._post(5), 100), 'fully drawn in the middle');
    check(a._post(9.99) > 99 && near(b._post(9.99), 100), () => 'erased at the end: ' + a._post(9.99));
    check(tm.property('ADBE Vector Trim Type')._post(0) === 1, 'simultaneous by default');
  },
  afterUpdate: ({ s }) => {
    const tm = trimOf(s.cards[0]), a = tm.property('ADBE Vector Trim Start')._post(0.5), b = tm.property('ADBE Vector Trim End')._post(0.5);
    check(near(a + b, 100, 0.01) && a < 50 && b > 50, () => 'from the centre: ' + r2([a, b]));
    check(tm.property('ADBE Vector Trim Type')._post(0) === 2, 'one by one');
  }
});
toolTest('pathDraw', {
  label: 'loop', sel: (s) => [s.cards[2]], params: { mode: 'loop', length: 25, duration: 2 }, t1: 0.2, t2: 0.7,
  after: ({ s }) => {
    const tm = trimOf(s.cards[2]);
    check(near(tm.property('ADBE Vector Trim End')._post(3), 25) && near(tm.property('ADBE Vector Trim Start')._post(3), 0), 'a 25% segment');
    check(near(tm.property('ADBE Vector Trim Offset')._post(1), 180), () => 'half a turn after 1s: ' + tm.property('ADBE Vector Trim Offset')._post(1));
  }
});
const centreOf = (ae, L, t) => { const rc = L.sourceRectAtTime(t); return ae.toComp(L, [rc.left + rc.width / 2, rc.top + rc.height / 2], t).slice(0, 2); };
toolTest('followPath', {
  label: 'new guide path', sel: (s) => [s.cards[0], s.cards[1], s.en], created: 1, params: { duration: 2, spacing: 10 },
  update: { mode: 'loop', orient: false }, ignore: [/Transform \/ (Anchor Point|Position)$/],
  after: ({ s, c, ae }) => {
    const G = c.layer('SaaSFlow Path');
    check(G && G.guideLayer === true && G.comment === 'saasflow:path', 'a guide path is created');
    check(!G.property('ADBE Effect Parade').property('SaaSFlow | Follow Path'), 'the guide itself does not follow');
    const W = 1920, H = 1080;
    check(near(centreOf(ae, s.cards[0], 0), [0.1 * W, 0.62 * H], 1.5), () => 'first layer at the start ' + r2(centreOf(ae, s.cards[0], 0)));
    check(near(centreOf(ae, s.cards[0], 5), [0.9 * W, 0.38 * H], 1.5), () => 'first layer at the end ' + r2(centreOf(ae, s.cards[0], 5)));
    check(!near(centreOf(ae, s.cards[1], 0), [0.1 * W, 0.62 * H], 20), 'the second layer is spaced along the path');
    check(near(centreOf(ae, s.en, 5), [0.9 * W, 0.38 * H], 1.5), () => 'text centred on the path ' + r2(centreOf(ae, s.en, 5)));
    const rot = prop(s.cards[0], 'ADBE Rotate Z')._post(0), want = Math.atan2(-0.3 * H, 0.14 * W) * 180 / Math.PI;
    check(near(rot, want, 3), () => `oriented along the path: ${r2(rot)} vs ${r2(want)}`);
  },
  afterUpdate: ({ s }) => { check(near(prop(s.cards[0], 'ADBE Rotate Z')._post(1), 0), 'orient off'); }
});
test('keyframes on tool controls: add at the playhead, follow live edits, survive a re-apply, step, remove, clear', () => {
  for (const [id, sel, ctrl, nm] of [['outline', (s) => [s.en], 'width', 'Outline - Width'], ['gridBuilder', (s) => [s.cards[0], s.cards[1], s.cards[2]], 'zoom', 'Grid - Zoom'],
    ['liquidGlass', (s) => [s.ar], 'refraction', 'Liquid Glass - Refraction']]) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select(sel(s));
    check(call('apply', id, '{}').ok, id + ': apply');
    const rig = () => c._layers.find((L) => L.property('ADBE Effect Parade').property(nm));
    const P = () => rig().property('ADBE Effect Parade').property(nm).property(1);
    c.select(sel(s));
    c.time = 1;
    let r = call('key', id, asciiJSON({ id: ctrl, value: 4 }));
    check(r.ok && r.keys[ctrl] && r.keys[ctrl].n === 1 && r.keys[ctrl].on, () => id + ': a key at the playhead ' + JSON.stringify(r));
    c.time = 3;
    call('update', id, asciiJSON({ [ctrl]: 20 }));
    check(P().numKeys === 2 && near(P().valueAtTime(3, false), 20) && near(P().valueAtTime(1, false), 4), () => id + ': a live edit on an animated control keys the playhead ' + P().numKeys);
    r = call('read', id);
    check(r.keys && r.keys[ctrl] && r.keys[ctrl].n === 2 && r.keys[ctrl].on, () => id + ': read reports the keys ' + JSON.stringify(r.keys));
    c.time = 2;
    r = call('read', id);
    check(r.keys[ctrl] && !r.keys[ctrl].on, id + ': no key between the two');
    // apply again over the same rig: the keys stay
    check(call('apply', id, '{}').ok, id + ': apply again');
    check(P().numKeys === 2 && near(P().valueAtTime(1, false), 4) && near(P().valueAtTime(3, false), 20), () => id + ': keys kept through a re-apply ' + P().numKeys);
    c.select(sel(s));
    c.time = 0;
    r = call('key', id, asciiJSON({ id: ctrl, op: 'next' }));
    check(near(c.time, 1, 1e-6), () => id + ': next key ' + c.time);
    call('key', id, asciiJSON({ id: ctrl, op: 'next' }));
    check(near(c.time, 3, 1e-6), id + ': next key again');
    call('key', id, asciiJSON({ id: ctrl, op: 'prev' }));
    check(near(c.time, 1, 1e-6), id + ': previous key');
    r = call('key', id, asciiJSON({ id: ctrl }));
    check(P().numKeys === 1 && r.keys[ctrl] && !r.keys[ctrl].on, () => id + ': toggled off at the playhead ' + P().numKeys);
    r = call('key', id, asciiJSON({ id: ctrl, op: 'clear' }));
    check(P().numKeys === 0 && !r.keys[ctrl], id + ': cleared');
    // a control without keys still takes a plain value
    call('update', id, asciiJSON({ [ctrl]: 9 }));
    check(P().numKeys === 0 && near(P().value, 9), id + ': plain value');
  }
});
test('follow path: a selected pen path and a mask', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c;
  const pen = addPenPath(ae, c, 'Pen', [[-300, 0], [0, -200], [300, 0]], false, [960, 540], [50, 20]);
  const n0 = c.numLayers, before = statics(c);
  c.select([s.cards[0], pen]);
  const r = call('apply', 'followPath', asciiJSON({ mode: 'manual', progress: 0 }));
  check(r.ok && r.n === 1 && c.numLayers === n0, () => 'the selected path is the track, no guide ' + JSON.stringify(r));
  check(!pen.property('ADBE Effect Parade').property('SaaSFlow | Follow Path'), 'the pen path does not follow anything');
  syntaxAll(c, 'pen'); evalAll(c, 'pen');
  const L = s.cards[0];
  check(near(centreOf(ae, L, 1), [710, 560], 1), () => 'start of the pen path, through its group ' + r2(centreOf(ae, L, 1)));
  c.select([L]);
  call('update', 'followPath', asciiJSON({ progress: 50 }));
  check(near(centreOf(ae, L, 1), [1010, 360], 1.5), () => 'half way by length ' + r2(centreOf(ae, L, 1)));
  call('update', 'followPath', asciiJSON({ progress: 25 }));
  check(near(prop(L, 'ADBE Rotate Z')._post(1), Math.atan2(-200, 300) * 180 / Math.PI, 1), () => 'tangent ' + prop(L, 'ADBE Rotate Z')._post(1));
  call('update', 'followPath', asciiJSON({ reverse: true, angle: 90 }));
  // reversed: 25% from the far end, on the second segment, facing back along the path
  check(near(centreOf(ae, L, 1), [1010 + 150, 360 + 100], 1.5), () => 'reversed progress ' + r2(centreOf(ae, L, 1)));
  check(near(prop(L, 'ADBE Rotate Z')._post(1), Math.atan2(200, 300) * 180 / Math.PI + 180 + 90, 1), () => 'reversed, with an angle offset ' + prop(L, 'ADBE Rotate Z')._post(1));
  c.select([L]);
  check(call('remove', 'followPath').ok, 'remove');
  check(c.numLayers === n0 && !pen._removed, 'the pen path stays');
  // a mask of another layer: a closed loop
  const m = s.img.property('ADBE Mask Parade').addProperty('ADBE Mask Atom');
  m.name = 'Mask 1';
  const sh = new ae.globals.Shape();
  sh.vertices = [[100, 100], [1100, 100], [1100, 600], [100, 600]]; sh.inTangents = sh.vertices.map(() => [0, 0]); sh.outTangents = sh.vertices.map(() => [0, 0]); sh.closed = true;
  s.img.property('ADBE Mask Parade').property('Mask 1').property('ADBE Mask Shape').setValue(sh);
  c.select([s.cards[1], s.img]);
  check(call('apply', 'followPath', asciiJSON({ mode: 'loop', duration: 2 })).ok, 'mask apply');
  syntaxAll(c, 'mask'); evalAll(c, 'mask');
  const L2 = s.cards[1];
  check(near(centreOf(ae, L2, 0), ae.toComp(s.img, [100, 100], 0), 1), () => 'mask start ' + r2(centreOf(ae, L2, 0)));
  check(near(centreOf(ae, L2, 1), ae.toComp(s.img, [1100, 600], 1), 1.5), () => 'half the loop ' + r2(centreOf(ae, L2, 1)));
  check(near(centreOf(ae, L2, 2.5), centreOf(ae, L2, 0.5), 1), 'loops around a closed path');
  c.select([L2]);
  check(call('remove', 'followPath').ok, 'remove mask follower');
  s.img.property('ADBE Mask Parade').property('Mask 1').remove();
  const d = diffStatics(before, statics(c), [/Transform \/ (Anchor Point|Position)$/]);
  check(d.length === 0, () => 'not clean: ' + d.slice(0, 6).join('\n      '));
});
test('follow path: re-apply keeps the track, guides are shared and cleaned up', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, n0 = c.numLayers;
  const trackOf = (L) => fxOf(L, 'Path - Layer').property(1)._ref;
  c.select([s.cards[0]]);
  check(call('apply', 'followPath', '{}').ok, 'apply');
  const G = c.layer('SaaSFlow Path');
  c.select([s.cards[0]]);
  check(call('apply', 'followPath', asciiJSON({ duration: 4 })).ok && c.numLayers === n0 + 1 && !G._removed && trackOf(s.cards[0]) === G, 're-apply keeps the guide');
  c.select([G]);
  const rd = call('read', 'followPath');
  check(rd.found && rd.values.duration === 4, () => 'the guide reads its follower ' + JSON.stringify(rd));
  c.select([s.cards[1], G]);
  check(call('apply', 'followPath', '{}').ok && c.numLayers === n0 + 1 && trackOf(s.cards[1]) === G, 'a second layer joins the selected guide');
  c.select([s.cards[0]]);
  check(call('apply', 'followPath', asciiJSON({ source: 'new' })).ok && c.numLayers === n0 + 2 && !G._removed, 'a new guide; the old one still has a follower');
  c.select([s.cards[0], s.cards[1]]);
  check(call('apply', 'followPath', asciiJSON({ source: 'new' })).ok, 'both on a fresh guide');
  check(c.numLayers === n0 + 1 && G._removed, () => 'guides nobody follows are removed: ' + c._layers.map((L) => L._name).join(', '));
  const G2 = trackOf(s.cards[0]);
  check(G2 && trackOf(s.cards[1]) === G2, 'shared guide');
  evalAll(c, 'shared');
  c.select([G2]);
  check(call('remove', 'followPath').ok, 'remove from the guide');
  check(c.numLayers === n0 && G2._removed, 'every follower detached and the guide removed');
  for (const L of [s.cards[0], s.cards[1]]) { check(!fxOf(L, 'SaaSFlow | Follow Path'), L._name + ' detached'); }
});

// ---------------------------------------------------------------- shape reveal & pixelate
function inPoly(P, x, y) {
  let ins = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) { ins = !ins; }
  }
  return ins;
}
toolTest('shapeReveal', {
  sel: (s) => [s.img, s.cards[0]], params: { shape: 'circle', duration: 1 }, update: { shape: 'star', feather: 20 },
  after: ({ s }) => {
    const m0 = bbox(maskPath(s.img, 'SaaSFlow Shape Reveal', 0)), m5 = bbox(maskPath(s.img, 'SaaSFlow Shape Reveal', 5));
    check(m0.w < 1 && m0.h < 1, () => 'closed at 0s ' + JSON.stringify(m0));
    check(m5.x0 <= 0 && m5.x1 >= 1200 && m5.y0 <= 0 && m5.y1 >= 700, () => 'open at rest ' + JSON.stringify(m5));
    const mid = bbox(maskPath(s.img, 'SaaSFlow Shape Reveal', 0.5));
    check(near((mid.x0 + mid.x1) / 2, 600, 1) && near((mid.y0 + mid.y1) / 2, 350, 1), () => 'opens from the centre ' + JSON.stringify(mid));
  },
  afterUpdate: ({ s }) => {
    check(near(s.img.property('ADBE Mask Parade').property('SaaSFlow Shape Reveal').property('ADBE Mask Feather')._post(5), [20, 20]), 'feather');
  }
});
test('shape reveal: every shape opens fully, at any centre and rotation', () => {
  const shapes = ['circle', 'box', 'diamond', 'splitH', 'splitV', 'blinds', 'clock', 'star'];
  for (const shape of shapes) {
    for (const [cx, cy, rot] of [[50, 50, 0], [10, 85, 0], [70, 20, 37], [50, 50, -120]]) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.img;
      c.select([L]);
      const r = call('apply', 'shapeReveal', asciiJSON({ shape, centerX: cx, centerY: cy, rotation: rot, duration: 1, count: 6, points: 5 }));
      if (!check(r.ok, () => shape + ': apply ' + JSON.stringify(r))) { continue; }
      syntaxAll(c, shape);
      const P = maskPath(L, 'SaaSFlow Shape Reveal', 5).vertices;
      const corners = [[0, 0], [1200, 0], [1200, 700], [0, 700], [600, 350], [0, 350], [1200, 350], [600, 0], [600, 700]];
      if (shape === 'circle') {
        const R = Math.hypot(P[1][0] - P[3][0], P[1][1] - P[3][1]) / 2, ox = (P[1][0] + P[3][0]) / 2, oy = (P[1][1] + P[3][1]) / 2;
        check(corners.every(([x, y]) => Math.hypot(x - ox, y - oy) <= R), () => `circle ${cx},${cy},${rot}: corner outside`);
      } else if (shape === 'blinds') {
        // strips side by side: a point is covered when it lies in one of them
        const strips = [];
        for (let i = 0; i + 3 < P.length; i += 4) { strips.push([P[i], P[i + 1], P[i + 2], P[i + 3]]); }
        check(corners.every(([x, y]) => strips.some((q) => inPoly(q, x, y) || inPoly(q, x + 0.01, y + 0.01))), () => `blinds ${cx},${cy},${rot}: gap at rest`);
      } else {
        check(corners.every(([x, y]) => inPoly(P, x, y)), () => `${shape} ${cx},${cy},${rot}: corner outside ` + JSON.stringify(r2(P.slice(0, 6))));
      }
      const P0 = maskPath(L, 'SaaSFlow Shape Reveal', 0).vertices;
      const area = (Q) => Math.abs(Q.reduce((a, p, i) => { const q = Q[(i + 1) % Q.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
      check(area(P0) < 1, () => `${shape} ${cx},${cy},${rot}: not closed at 0s (area ${area(P0)})`);
    }
  }
});
toolTest('pixelate', {
  sel: (s) => [s.img, s.en], params: { size: 64, duration: 1 }, update: { steps: 4, fade: false }, readSel: (s) => [s.img],
  after: ({ s }) => {
    const e = fxOf(s.img, 'Pixelate - Mosaic FX'), h = (t) => e.property('ADBE Mosaic-0001')._post(t), v = (t) => e.property('ADBE Mosaic-0002')._post(t);
    check(h(0) === Math.round(1200 / 64) && v(0) === Math.round(700 / 64), () => `big blocks at 0s: ${h(0)} x ${v(0)}`);
    check(h(5) === 1200 && v(5) === 700, () => `one-pixel blocks at rest: ${h(5)} x ${v(5)}`);
    check(h(0.3) > h(0) && h(0.3) < h(0.9), 'blocks shrink over time');
    check(near(prop(s.img, 'ADBE Opacity')._post(0), 0) && near(prop(s.img, 'ADBE Opacity')._post(0.6), 100), 'fades in during the first part');
  },
  afterUpdate: ({ s }) => {
    const e = fxOf(s.img, 'Pixelate - Mosaic FX');
    const seen = new Set();
    for (let t = 0; t < 1.2; t += 0.02) { seen.add(e.property('ADBE Mosaic-0001')._post(t)); }
    check(seen.size <= 5, () => 'four steps (plus the rest state): ' + [...seen].join(','));
    check(near(prop(s.img, 'ADBE Opacity')._post(0), 100), 'no fade');
  }
});

// ---------------------------------------------------------------- quick effects
const scaleAt = (L, t) => prop(L, 'ADBE Scale')._post(t), rotAt = (L, t) => prop(L, 'ADBE Rotate Z')._post(t);
toolTest('pulse', {
  sel: (s) => [s.cards[0], s.en], params: { amount: 20, period: 1 }, update: { style: 'heartbeat', amount: 10 }, t1: 0, t2: 0.5,
  after: ({ s }) => {
    const m = maxOver((t) => scaleAt(s.cards[0], t)[0], 0, 3, 0.01);
    check(near(m.m, 120, 0.1) && near(scaleAt(s.cards[0], 1)[0], 100, 0.1), () => `pulse to 120% and back: max ${m.m} at ${m.at}`);
    check(near(scaleAt(s.cards[0], 0.5)[0], scaleAt(s.cards[0], 0.5)[1]), 'uniform');
  },
  afterUpdate: ({ s }) => { check(near(maxOver((t) => scaleAt(s.cards[0], t)[0], 0, 3, 0.01).m, 110, 0.6), 'heartbeat peak'); }
});
toolTest('swing', {
  sel: (s) => [s.cards[0]], params: { angle: 20, period: 2, decay: 0 }, update: { pivot: 'left', decay: 1 }, t1: 0, t2: 0.5,
  after: ({ s }) => {
    check(near(rotAt(s.cards[0], 0.5), 20, 0.01) && near(rotAt(s.cards[0], 1.5), -20, 0.01), 'swings both ways');
    check(near(rotAt(s.cards[0], 8.5), 20, 0.01), 'keeps swinging without decay');
  },
  afterUpdate: ({ s }) => { check(Math.abs(rotAt(s.cards[0], 8.5)) < 0.01, 'decays'); }
});
toolTest('spin', {
  sel: (s) => [s.cards[0]], params: { duration: 2 }, update: { style: 'flipX', turns: 2 }, t1: 0, t2: 0.5,
  after: ({ s }) => { check(near(rotAt(s.cards[0], 1), 180, 0.01) && near(rotAt(s.cards[0], 3), 540, 0.01), 'continuous spin'); },
  afterUpdate: ({ s }) => {
    check(near(rotAt(s.cards[0], 1), 0, 0.01), 'no rotation while flipping');
    check(Math.min(...[0.2, 0.4, 0.6, 0.8, 1, 1.2].map((t) => scaleAt(s.cards[0], t)[0])) < -50, 'flips horizontally');
    check(near(scaleAt(s.cards[0], 3)[0], 100, 0.01), 'ends the right way round');
  }
});
toolTest('spin', {
  label: 'once, repeating', sel: (s) => [s.en], params: { style: 'once', duration: 1, repeat: 3, easing: 'linear' }, t1: 0, t2: 0.5,
  after: ({ s }) => {
    check(near(rotAt(s.en, 0.5), 180, 0.01) && near(rotAt(s.en, 2), 360, 0.01) && near(rotAt(s.en, 3.5), 180, 0.01), () => 'once then again every 3s ' + r2([rotAt(s.en, 0.5), rotAt(s.en, 2), rotAt(s.en, 3.5)]));
  }
});
toolTest('blink', {
  sel: (s) => [s.cards[0]], params: { speed: 2, style: 'strobe' }, update: { style: 'flicker', minOpacity: 30 }, t1: 0, t2: 0.3,
  after: ({ s }) => {
    check(near(opacityAt(s.cards[0], 0.1), 100) && near(opacityAt(s.cards[0], 0.35), 0), 'on, then off');
  },
  afterUpdate: ({ s }) => {
    const vals = []; for (let t = 0; t < 10; t += 1 / 30) { vals.push(opacityAt(s.cards[0], t)); }
    check(Math.min(...vals) >= 30 - 1e-6 && Math.min(...vals) < 60 && vals.filter((v) => v > 99.9).length > vals.length / 2, () => 'flicker: mostly on, dips to the floor ' + Math.min(...vals));
  }
});
toolTest('jelly', {
  sel: (s) => [s.cards[0]], params: { amount: 20, frequency: 2.5, decay: 2 }, update: { repeat: 2 }, t1: 0, t2: 0.1,
  after: ({ s }) => {
    const sc = scaleAt(s.cards[0], 0.1);
    check(sc[0] > 110 && sc[1] < 90 && near(sc[0] + sc[1], 200, 0.01), () => 'squash and stretch ' + r2(sc));
    check(near(scaleAt(s.cards[0], 6)[0], 100, 0.05), 'settles');
  },
  afterUpdate: ({ s }) => { check(near(scaleAt(s.cards[0], 2.1), scaleAt(s.cards[0], 0.1), 0.01), 'repeats every 2s'); }
});
toolTest('glitch', {
  sel: (s) => [s.cards[0]], params: { strength: 40, frequency: 2, length: 0.3 }, update: { slices: false, seed: 7 }, animated: false,
  after: ({ s }) => {
    const L = s.cards[0], P = prop(L, 'ADBE Position'), WH = fxOf(L, 'Glitch - Slices FX').property('ADBE Wave Warp-0002');
    check(fxOf(L, 'Glitch - Slices FX').property('ADBE Wave Warp-0001')._post(0) === 2, 'square waves');
    let bursts = 0, bad = [];
    for (let f = 0; f < 300; f++) {
      const t = f / 30, off = Math.hypot(P._post(t)[0] - P._static(t)[0], P._post(t)[1] - P._static(t)[1]), h = WH._post(t), o = opacityAt(L, t);
      const on = h > 1e-9;
      if (on) { bursts++; }
      if (on !== (o < 100 - 1e-9) || (!on && off > 1e-9) || off > 40 * 1.01) { bad.push(r2([t, off, h, o])); }
    }
    check(bursts > 20 && bursts < 200, () => 'glitch bursts on ' + bursts + ' of 300 frames');
    check(bad.length === 0, () => 'jumps, flicker and slices disagree at ' + JSON.stringify(bad.slice(0, 4)));
  },
  afterUpdate: ({ s }) => {
    const WH = fxOf(s.cards[0], 'Glitch - Slices FX').property('ADBE Wave Warp-0002');
    check([...Array(300).keys()].every((f) => WH._post(f / 30) === 0), 'slices off');
  }
});
toolTest('neon', {
  sel: (s) => [s.en, s.cards[0]], params: { intensity: 80, radius: 20 }, update: { flicker: true, pulse: 60 }, animated: false,
  after: ({ s }) => {
    const g = [1, 2, 3].map((i) => fxOf(s.en, 'Neon - Glow ' + i + ' FX'));
    check(g.every((e) => e && near(e.property('ADBE Drop Shadow-0004')._post(0), 0)), 'three glows, no offset');
    check(near(g[0].property('ADBE Drop Shadow-0002')._post(0), 80 * 2.55, 0.01) && near(g[2].property('ADBE Drop Shadow-0002')._post(0), 80 * 0.55 * 2.55, 0.01), 'glow strengths');
    check(near(g[0].property('ADBE Drop Shadow-0005')._post(0), 7) && near(g[2].property('ADBE Drop Shadow-0005')._post(0), 48), 'glow radii');
    check(near(opacityAt(s.en, 3), 100), 'steady without flicker');
  },
  afterUpdate: ({ s }) => {
    const vals = []; for (let t = 0; t < 10; t += 1 / 30) { vals.push(opacityAt(s.en, t)); }
    check(Math.min(...vals) < 60 && vals.filter((v) => v > 99.9).length > vals.length * 0.7, () => 'flickers now and then ' + Math.min(...vals));
    const op = (t) => fxOf(s.en, 'Neon - Glow 1 FX').property('ADBE Drop Shadow-0002')._post(t);
    check(op(0.8) < op(0) * 0.75, 'pulses');
  }
});
toolTest('shine', {
  sel: (s) => [s.cards[0]], params: { duration: 1, repeat: 3, easing: 'linear' }, update: { angle: 40, width: 120 }, t1: 0.2, t2: 0.6,
  after: ({ s }) => {
    const e = fxOf(s.cards[0], 'Shine - Sweep FX'), C = (t) => e.property('CC Light Sweep-0001')._post(t), I = (t) => e.property('CC Light Sweep-0005')._post(t);
    // comp space (the card spans x 300..660)
    check(C(0.01)[0] < 300 && C(0.99)[0] > 660 && near(C(0.5)[0], 480, 1), () => 'sweeps across the card ' + r2([C(0.01)[0], C(0.5)[0], C(0.99)[0]]));
    check(I(0.5) > 0 && I(2) === 0, 'lit only while sweeping');
    check(near(C(3.5), C(0.5), 0.01), 'again every 3s');
    check(e.property('CC Light Sweep-0003')._post(0) === 2, 'smooth sweep shape');
  }
});
test('quick effects: the pivot stays put on any layer', () => {
  const cases = [['pulse', { amount: 30, period: 1 }, [0.5, 0.5]], ['swing', { angle: 30, period: 1, pivot: 'top' }, [0.5, 0]],
    ['swing', { angle: 25, period: 1.3, pivot: 'left' }, [0, 0.5]], ['spin', { style: 'loop', duration: 2 }, [0.5, 0.5]],
    ['spin', { style: 'flipY', duration: 2 }, [0.5, 0.5]], ['jelly', { amount: 25 }, [0.5, 1]], ['jelly', { amount: 25, pivot: 'center' }, [0.5, 0.5]]];
  for (const variant of ['plain', 'parented', '3D']) {
    for (const [id, params, f] of cases) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.cards[1];
      if (variant === '3D') { L.threeDLayer = true; }
      const d3 = (v, z) => (variant === '3D' ? v.concat([z]) : v);
      // an anchor point away from the content, and a scale and rotation of the layer's own
      prop(L, 'ADBE Anchor Point').setValue(d3([120, -60], 0));
      prop(L, 'ADBE Scale').setValue(d3([80, 120], 100));
      prop(L, 'ADBE Rotate Z').setValue(25);
      if (variant === 'parented') {
        const N = c.layers.addNull();
        prop(N, 'ADBE Rotate Z').setValue(-30); prop(N, 'ADBE Scale').setValue([70, 130]); prop(N, 'ADBE Position').setValue([800, 400]);
        L.setParentWithJump(N);
      }
      const pin = (t) => { const rc = L.sourceRectAtTime(t); return ae.toComp(L, d3([rc.left + rc.width * f[0], rc.top + rc.height * f[1]], 0), t).slice(0, 2); };
      const p0 = pin(0);
      c.select([L]);
      const r = call('apply', id, asciiJSON(params));
      if (!check(r.ok, () => `${variant} ${id}: apply ${JSON.stringify(r)}`)) { continue; }
      syntaxAll(c, id);
      evalAll(c, id);
      const sc = prop(L, 'ADBE Scale'), rz = prop(L, 'ADBE Rotate Z');
      const moved = maxOver((t) => Math.abs(sc._post(t)[0] - sc._static(t)[0]) + Math.abs(sc._post(t)[1] - sc._static(t)[1]) + Math.abs(rz._post(t) - rz._static(t)), 0, 3, 0.05).m;
      check(moved > 5, () => `${variant} ${id}: does not animate`);
      const drift = maxOver((t) => Math.hypot(pin(t)[0] - p0[0], pin(t)[1] - p0[1]), 0, 3, 0.05);
      check(drift.m < 0.5, () => `${variant} ${id} ${JSON.stringify(params)}: the pivot drifts ${drift.m.toFixed(2)} px at ${drift.at.toFixed(2)}s`);
    }
  }
});
test('quick effects stack on one layer', () => {
  const { ae, call } = boot();
  const s = scene(ae), c = s.c, L = s.cards[2];
  const before = statics(c);
  const ids = ['pulse', 'swing', 'blink', 'glitch', 'neon', 'shine', 'jelly', 'spin', 'float', 'hover'];
  cursorScene(s, call, {});
  const withCursor = statics(c);
  for (const id of ids) { c.select([L]); check(call('apply', id, '{}').ok, id + ' apply'); }
  syntaxAll(c, 'stack');
  evalAll(c, 'stack');
  check(call('state').sel.length === 1, 'state');
  c.select([L]);
  check(call('state').sel[0].rigs.length === ids.length, () => 'rigs: ' + call('state').sel[0].rigs.join(','));
  for (const id of ids) { c.select([L]); check(call('remove', id).ok, id + ' remove'); }
  const d = diffStatics(withCursor, statics(c));
  check(d.length === 0, () => 'not clean: ' + d.slice(0, 6).join('\n      '));
  check(before !== null, '');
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
  for (const id of ['bounce', 'float', 'wipeReveal', 'glass', 'shadow', 'hover', 'spotlight', 'cursor', 'uiSequence', 'followPath', 'shapeReveal', 'pixelate',
    'pulse', 'swing', 'spin', 'blink', 'jelly', 'glitch', 'neon', 'shine']) { check(call('apply', id, '{}').code === 'noSel', id + ' needs a selection'); }
  check(call('apply', 'pathDraw', '{}').code === 'needShape', 'path draw needs a shape layer');
  c.select([s.en, s.img]);
  check(call('apply', 'pathDraw', '{}').code === 'needShape', 'path draw skips text and footage');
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
  'cursor', 'hover', 'smartZoom', 'spotlight', 'glass', 'gradient', 'shadow', 'textAnim', 'typing', 'exploder', 'counter',
  'pathDraw', 'followPath', 'shapeReveal', 'pixelate', 'pulse', 'swing', 'spin', 'blink', 'jelly', 'glitch', 'neon', 'shine'].concat(LAYER2);
// 2.0's text tools and the tools that lay out or link several layers go through the same awkward layers
const AWK_TEXT = ['textPro', 'textWave', 'cinematicTitle', 'scrambleText', 'wordRotator', 'timer', 'textMaskSlide', 'textSoftWipe',
  'textHighlight', 'textUnderline', 'textBox', 'wordColor', 'kashida', 'harakat', 'arabicDigits'];
const AWK_MULTI = ['magnet', 'cubeTurn', 'gridBuilder', 'radialLayout', 'scatterLayout', 'deckLayout'];
LAYER_TOOLS.push(...AWK_TEXT, ...AWK_MULTI);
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
      const isText = ['textAnim', 'typing', 'exploder', 'counter'].concat(TEXT2, AWK_TEXT).includes(id);
      c.select(isText ? [s.en, cam] : [cam].concat(targets));
      const r = call('apply', id, id === 'wordRotator' ? asciiJSON({ words: 'Fast|Simple|Free' }) : '{}');
      if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      const nErr = cur.fails.length;
      syntaxAll(c, id);
      evalAll(c, id);
      if (cur.fails.length > nErr) { continue; }
      c.select(isText ? [s.en] : targets);
      const rm = call('remove', id);
      check(rm.ok, () => `${id}: remove ${JSON.stringify(rm)}`);
      const n1 = c.numLayers;
      if (id === 'cursor' || id === 'spotlight' || id === 'glass' || id === 'followPath') {
        check(n1 === n0, () => `${id}: ${n1 - n0} helper layers left`);
      }
      const d = diffStatics(before, statics(c), TXT_IGNORE.concat(id === 'carousel' ? [/Transform \/ (Anchor Point|Position|Scale)$/, /^__layers$/] : [])
        .concat(id === 'followPath' ? [/Transform \/ (Anchor Point|Position|X Position|Y Position|Z Position)$/] : []));
      check(d.length === 0 || id === 'uiSequence' || id === 'carousel', () => `${id}: not clean:\n      ` + d.slice(0, 6).join('\n      '));
    }
  });
}

// After Effects: `instanceof AVLayer` is false for text and shape layers. Every tool must still take a lone
// text layer and a lone shape layer (1.1 answered "select one or more layers" for every tool outside Text).
test('every tool applies to a lone text layer and a lone shape layer', () => {
  {
    const { ae } = boot();
    const s = scene(ae), AV = ae.globals.AVLayer;
    check(!(s.en instanceof AV) && !(s.cards[0] instanceof AV) && (s.img instanceof AV), 'mock: text and shape layers must not be AVLayer instances');
  }
  const TEXT_ONLY = ['textAnim', 'typing', 'exploder'].concat(TEXT2, AWK_TEXT.filter((id) => id !== 'timer' && id !== 'wordRotator'));
  for (const id of LAYER_TOOLS.concat(['smartZoom', 'anchor', 'loop'])) {
    for (const kind of ['text', 'shape']) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = kind === 'text' ? s.en : s.cards[0];
      if (id === 'loop') { const R = prop(L, 'ADBE Rotate Z'); R.setValueAtTime(0, 0); R.setValueAtTime(1, 90); }
      c.select([L]);
      const r = call('apply', id, id === 'anchor' ? asciiJSON({ pos: 'tl' }) : (id === 'wordRotator' ? asciiJSON({ words: 'Fast|Simple|Free' }) : '{}'));
      let want = null;
      if (id === 'carousel' || AWK_MULTI.includes(id)) { want = 'needTwo'; }
      else if (kind === 'shape' && TEXT_ONLY.includes(id)) { want = 'needText'; }
      else if (kind === 'text' && id === 'pathDraw') { want = 'needShape'; }
      if (want) { check(!r.ok && r.code === want, () => `${id} on a ${kind} layer: expected ${want}, got ${JSON.stringify(r)}`); continue; }
      if (!check(r.ok, () => `${id} on a ${kind} layer: ${JSON.stringify(r)}`)) { continue; }
      if (id !== 'counter' && id !== 'cursor') { check(r.n === 1, () => `${id} on a ${kind} layer: n = ${r.n}`); }
      syntaxAll(c, id + ' on ' + kind);
      evalAll(c, id + ' on ' + kind);
    }
  }
});

// ---------------------------------------------------------------- effect points land on the layer
// Text and shape layers run their effects after the layer is moved (their effect points are comp points);
// footage, solids and precomps run them on the layer's own pixels. Every point an effect of a layer rig takes
// (a centre, a ramp end, a pivot) must sit on or near the layer in the comp, whatever the layer type.
function fxPointToComp(ae, L, p, t) {
  const g = ae.globals, vec = (L instanceof g.TextLayer) || (L instanceof g.ShapeLayer);
  return vec && !L.threeDLayer ? p.slice(0, 2) : ae.toComp(L, p, t).slice(0, 2);
}
function layerBoxComp(ae, L, t) {
  const r = L.sourceRectAtTime(t);
  const pts = [[r.left, r.top], [r.left + r.width, r.top], [r.left, r.top + r.height], [r.left + r.width, r.top + r.height]].map((p) => ae.toComp(L, p, t));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// effect points that may sit away from the layer by design: [tool, effect name suffix, param name, on these
// kinds of layer only (all if left out)]
const FX_POINT_FREE = [['lensFlare', 'Flare FX', 'Flare Center'], ['shine', '', 'Center'], ['chrome', 'Shine FX', 'Center'],
  // Polar Warp fits the layer into the effect buffer and back: those two points are buffer points
  ['polarWarp', 'Fit FX', 'Position'], ['polarWarp', 'Place FX', 'Anchor Point'],
  // CC Page Turn folds the whole effect area, the frame on text and shape: the frame's corner is lifted, to its
  // mirror image across the layer's fold (off the frame while it turns)
  ['pageCurl', 'Curl FX', 'Fold Position', ['text', 'shape']]];
test('effect points land on the layer (text, shape, footage)', () => {
  for (const id of LAYER_TOOLS) {
    for (const kind of ['text', 'shape', 'footage']) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = kind === 'text' ? s.en : (kind === 'shape' ? s.cards[0] : s.img);
      c.select([L]);
      const r = call('apply', id, id === 'wordRotator' ? asciiJSON({ words: 'Fast|Simple|Free' }) : '{}');
      if (!r.ok) { continue; }
      const t = 1.5, box = layerBoxComp(ae, L, t), m = Math.min(box[2] - box[0], box[3] - box[1]) * 0.5 + 40;
      // the layer and the copies a rig keeps right under it (reflections, shadows)
      const Ls = c._layers.filter((X) => X === L || X._parentLayer === L);
      for (const X of Ls) {
        const fx = X.property('ADBE Effect Parade');
        for (const e of fx._kids) {
          // expression controls hold values for expressions, not points an effect draws at
          if (/^SaaSFlow \| /.test(e._name) || !e._def.effect || / Control$/.test(e.matchName)) { continue; }
          // a Transform effect that only fades (anchor on position, no scale, turn or skew) draws at no point
          if (e.matchName === 'ADBE Geometry2') {
            const g = (k) => { try { return e.property('ADBE Geometry2-' + k)._post(t); } catch (err) { return null; } };
            const a = g('0001'), ps = g('0002');
            if (a && ps && Math.abs(a[0] - ps[0]) < 1e-3 && Math.abs(a[1] - ps[1]) < 1e-3 && g('0003') === 100 && g('0004') === 100 &&
              g('0005') === 0 && g('0007') === 0) { continue; }
          }
          // a ramp's ends follow its angle out past the layer: its middle must sit on the layer
          if (e.matchName === 'ADBE Ramp') {
            let a, b;
            try { a = e.property('ADBE Ramp-0001')._post(t); b = e.property('ADBE Ramp-0003')._post(t); } catch (err) { continue; }
            const v = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = fxPointToComp(ae, X, v, t);
            const inside = q[0] >= box[0] - m && q[0] <= box[2] + m && q[1] >= box[1] - m && q[1] <= box[3] + m;
            check(inside, () => `${id} on ${kind}: ${X._name} / ${e._name} ramp middle = ${r2(v)} shows at ${r2(q)}, layer box ${r2(box)}`);
            continue;
          }
          for (const p of e._kids) {
            if (p._def.dims !== 2 || !p._def.spatial) { continue; }
            // a noise texture offset moves the texture, not a point on screen
            if (/^Offset \(Turbulence\)$/.test(p._name)) { continue; }
            if (FX_POINT_FREE.some(([tid, en, pn, ks]) => tid === id && e._name.endsWith(en) && p._name === pn && (!ks || ks.includes(kind)))) { continue; }
            let v;
            try { v = p._post(t); } catch (err) { continue; }
            const q = fxPointToComp(ae, X, v, t);
            const inside = q[0] >= box[0] - m && q[0] <= box[2] + m && q[1] >= box[1] - m && q[1] <= box[3] + m;
            check(inside, () => `${id} on ${kind}: ${X._name} / ${e._name} / ${p._name} = ${r2(v)} shows at ${r2(q)}, layer box ${r2(box)}`);
          }
        }
      }
    }
  }
});

// ---------------------------------------------------------------- generators stay inside the layer
// On text and shape layers After Effects runs effects after placing the layer in the comp, and Gradient Ramp /
// 4-Color Gradient there keep the layer's own alpha (the gradient shows inside the letters). Set Matte taking
// the layer itself reads it unplaced, so there it missed the text and the text vanished (seen in After
// Effects 2.0.3 self check): no self Set Matte on them, and no generator that fills its buffer. On footage
// (effects in the layer's own space) a generator is still cut back to the layer with Set Matte.
const FILLERS = ['ADBE Ramp', 'ADBE 4ColorGradient', 'ADBE Fractal Noise', 'ADBE Cell Pattern', 'ADBE Checkerboard', 'ADBE Grid'];
const KEEPS_ALPHA = ['ADBE Ramp', 'ADBE 4ColorGradient'];
test('generators on a layer stay in its shape', () => {
  for (const id of LAYER_TOOLS) {
    for (const kind of ['text', 'shape', 'footage']) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = kind === 'text' ? s.en : (kind === 'shape' ? s.cards[0] : s.img);
      c.select([L]);
      const r = call('apply', id, id === 'wordRotator' ? asciiJSON({ words: 'Fast|Simple|Free' }) : '{}');
      if (!r.ok) { continue; }
      for (const X of c._layers.filter((x) => x === L || x._parentLayer === L)) {
        const fx = X.property('ADBE Effect Parade')._kids, vector = kind !== 'footage';
        fx.forEach((e, i) => {
          if (vector && e.matchName === 'ADBE Set Matte3' && e.property(1)._ref === X) {
            check(false, () => `${id} on ${kind}: ${X._name} / ${e._name} takes its matte from the layer itself (the text vanishes in After Effects)`);
          }
          if (!FILLERS.includes(e.matchName)) { return; }
          if (vector) {
            check(KEEPS_ALPHA.includes(e.matchName), () => `${id} on ${kind}: ${X._name} / ${e._name} fills the whole buffer`);
          } else {
            const m = fx.slice(i + 1).find((f) => f.matchName === 'ADBE Set Matte3' && f.property(1)._ref === X);
            check(!!m, () => `${id} on ${kind}: ${X._name} / ${e._name} paints the whole buffer and nothing cuts it back to the layer`);
          }
        });
      }
    }
  }
});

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
  shadow: { sel: (s) => [s.en], still: true },
  pathDraw: { sel: (s) => [s.cards[0]] }, followPath: { sel: (s) => [s.cards[0], s.en] }, shapeReveal: { sel: (s) => [s.en] }, pixelate: { sel: (s) => [s.img] },
  pulse: { sel: (s) => [s.cards[0]], loop: true }, swing: { sel: (s) => [s.cards[0]], loop: true }, spin: { sel: (s) => [s.en], loop: true },
  blink: { sel: (s) => [s.cards[0]], loop: true }, jelly: { sel: (s) => [s.cards[0]] }, glitch: { sel: (s) => [s.cards[0]], loop: true },
  neon: { sel: (s) => [s.en], still: true }, shine: { sel: (s) => [s.cards[1]] }
};
Object.assign(TIMED, TIMED2, TIMED_KEYS);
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
      if (spec.setup) { spec.setup(s, ae); }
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
          // a guide layer (the follow path track) never renders, so it may stay visible in the viewer
          if (!H.guideLayer) { check(near(opacityAt(H, 1), 0, 1e-6) && near(opacityAt(H, OUT + 0.4), 0, 1e-6), () => `${id}: helper ${H._name} shows outside its layer`); }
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

// ---------------------------------------------------------------- every tool, shifted in time
// The tools the lists above leave out (2.0 text, layout, tracking, audio, generators, charts, 3D...): applied
// to layers that start 4 s into the comp, slid or trimmed, with the playhead at their start and After Effects
// making new layers at the playhead, each must play exactly as it does on layers that start at 0 (same length),
// only later. With the playhead inside the layer, a Start control holds the playhead's offset into it.
const SHIFT = 4, SPAN = 5, SHIFT_TIMES = [0.13, 0.63, 1.43, 2.63, 3.63];
const SHIFT_SELS = [(s) => [s.en], (s) => [s.ar], (s) => [s.cards[0]], (s) => [s.img], (s) => s.cards, (s) => [s.en, s.ar], (s) => [s.music], () => []];
function shiftScene(ae, at, how) {
  const s = scene(ae);
  s.music = addSound(s, ae, 'Music', 10);
  for (const L of [s.img, ...s.cards, s.en, s.ar, s.music]) {
    if (how === 'trimmed' && L !== s.img && L !== s.music) { L.inPoint = at; } else { L.startTime = at; }
    L.outPoint = at + SPAN;
  }
  return s;
}
// tools that need more than a selection: their own words, beat markers on the music, a voice to duck under
const SHIFT_SETUP = {
  wordRotator: { params: { words: 'Fast|Simple|Free' } },
  beatPulse: { setup: (s, ae, at) => { for (const t of [1, 2, 3]) { s.music.property('ADBE Marker').setValueAtTime(at + t, new ae.globals.MarkerValue('Beat')); } } },
  autoDuck: { setup: (s, ae, at) => { s.voice = addSound(s, ae, 'Voice', 4, at); } }
};
function shiftRun(id, selIdx, at, how, cti, atCTI) {
  const { ae, call } = boot();
  ae.prefs.createAtCTI = atCTI;
  const s = shiftScene(ae, at, how), c = s.c, x = SHIFT_SETUP[id] || {};
  if (x.setup) { x.setup(s, ae, at); }
  c.time = cti;
  c.select(SHIFT_SELS[selIdx](s));
  const defs = call('defs');
  const r = call('apply', id, asciiJSON(Object.assign(defaultsOf(defs[id]), x.params || {})));
  return { ae, call, s, c, r, defs };
}
function shiftVals(c, t) {
  const o = {}, seen = {};
  for (const lf of exprLeaves(c)) {
    const L = lf._layer, n = seen[L._name + '@' + L.index] = seen[L._name + '@' + L.index] || (Object.keys(seen).filter((k) => k.startsWith(L._name + '@')).length + 1);
    let v;
    try { v = JSON.stringify(r2(evalLeaf(lf, t))); } catch (e) { v = 'ERR ' + e.message; }
    o[pathOf(lf).replace(' :: ', ' #' + n + ' :: ')] = v;
  }
  return o;
}
const SHIFT_SKIP = new Set(Object.keys(TIMED));
// equal, or numbers that differ only by rounding
function sameVal(a, b) {
  if (a === b) { return true; }
  const na = (a || '').match(/-?\d+(\.\d+)?(e-?\d+)?/g) || [], nb = (b || '').match(/-?\d+(\.\d+)?(e-?\d+)?/g) || [];
  if (na.length !== nb.length || a.replace(/-?\d+(\.\d+)?(e-?\d+)?/g, '#') !== b.replace(/-?\d+(\.\d+)?(e-?\d+)?/g, '#')) { return false; }
  return na.every((x, i) => Math.abs(Number(x) - Number(nb[i])) <= 0.05 + Math.abs(Number(x)) * 1e-4);
}
test('every tool: the same animation on layers that start later, slid or trimmed', () => {
  const ids = Object.keys(boot().call('defs')).filter((id) => !SHIFT_SKIP.has(id));
  const notApplied = [];
  for (const id of ids) {
    // the first selection the tool takes on layers that start at 0
    let sel = -1, A = null;
    for (let i = 0; i < SHIFT_SELS.length && sel < 0; i++) {
      const run = shiftRun(id, i, 0, 'slid', 0, false);
      if (run.r.ok && run.r.created !== undefined || run.r.ok && run.c._layers.some((L) => exprLeaves({ _layers: [L] }).length)) { sel = i; A = run; }
    }
    if (sel < 0 || !A.defs[id] || A.defs[id].action) { notApplied.push(id); continue; }
    if (!exprLeaves(A.c).length) { notApplied.push(id); continue; }
    for (const how of ['slid', 'trimmed']) {
      const B = shiftRun(id, sel, SHIFT, how, SHIFT, true);
      if (!check(B.r.ok, () => `${id} (${how}): apply ${JSON.stringify(B.r)}`)) { continue; }
      check(!(B.r.warn || []).includes('exprError'), () => `${id} (${how}): After Effects would report ${JSON.stringify(B.r.exprError)}`);
      const nErr = cur.fails.length;
      evalAll(B.c, id + ' (' + how + ')');
      if (cur.fails.length > nErr) { continue; }
      const bad = [];
      // a rig that covers the whole comp (a vignette, a background, a camera) keeps the comp's clock
      const base = new Set([B.s.bg, B.s.img, ...B.s.cards, B.s.en, B.s.ar, B.s.music, B.s.voice]);
      const own = B.c._layers.filter((L) => !base.has(L) && !/^saasflow:/.test(String(L.comment || '')));
      const whole = own.some((L) => L.inPoint < 1e-6);
      for (const t of (whole ? [] : SHIFT_TIMES)) {
        const a = shiftVals(A.c, t), b = shiftVals(B.c, t + SHIFT);
        for (const k of Object.keys(a)) { if (!sameVal(a[k], b[k]) && bad.length < 4) { bad.push(`@${t}s ${k}: ${a[k]} -> ${b[k]}`); } }
        if (Object.keys(a).length !== Object.keys(b).length && bad.length < 4) { bad.push(`@${t}s ${Object.keys(a).length} expressions -> ${Object.keys(b).length}`); }
      }
      check(!bad.length, () => `${id} (${how}, ${SHIFT} s later): plays differently\n        ${bad.join('\n        ')}`);
      // remove, with the rig's own layer selected when the tool made one
      B.c.select(own.length ? own.slice(0, 1) : SHIFT_SELS[sel](B.s));
      check(B.call('remove', id).ok, () => `${id} (${how}): remove`);
    }
    // a rig that makes its own layer, with nothing selected: made at the playhead, it plays from there
    const NONE = SHIFT_SELS.length - 1;
    if (A.c._layers.some((L) => L.comment && !/^saasflow:/.test(String(L.comment))) || A.defs[id].creates) {
      const A0 = shiftRun(id, NONE, 0, 'slid', 0, false), B0 = shiftRun(id, NONE, SHIFT, 'slid', SHIFT, true);
      if (A0.r.ok && check(B0.r.ok, () => `${id} (nothing selected, playhead at ${SHIFT} s): apply ${JSON.stringify(B0.r)}`)) {
        const base = new Set([B0.s.bg, B0.s.img, ...B0.s.cards, B0.s.en, B0.s.ar, B0.s.music, B0.s.voice]);
        const own = B0.c._layers.filter((L) => !base.has(L) && !/^saasflow:/.test(String(L.comment || '')));
        if (own.length && own[0].inPoint > 1e-6) {
          check(near(own[0].inPoint, SHIFT, 1e-6), () => `${id}: made at ${own[0].inPoint} s, the playhead is at ${SHIFT} s`);
          const bad = [];
          for (const t of SHIFT_TIMES) {
            const a = shiftVals(A0.c, t), b = shiftVals(B0.c, t + SHIFT);
            for (const k of Object.keys(a)) { if (!sameVal(a[k], b[k]) && bad.length < 4) { bad.push(`@${t}s ${k}: ${a[k]} -> ${b[k]}`); } }
          }
          check(!bad.length, () => `${id} (nothing selected, made at the playhead): plays differently\n        ${bad.join('\n        ')}`);
        } else if (own.length) {
          // made at the comp's start: only a rig that covers the whole comp may
          check(own[0].outPoint >= B0.c.duration - 1e-6, () => `${id}: made at 0 s for ${own[0].outPoint} s with the playhead at ${SHIFT} s`);
        }
      }
    }
    // the playhead inside the layer: a Start control holds its offset into the layer
    if (A.defs[id].controls.some((k) => k[0] === 'start')) {
      const C = shiftRun(id, sel, SHIFT, 'slid', SHIFT + 2, false);
      const base = new Set([C.s.bg, C.s.img, ...C.s.cards, C.s.en, C.s.ar, C.s.music, C.s.voice]);
      const own = C.c._layers.filter((L) => !base.has(L) && !/^saasflow:/.test(String(L.comment || '')));
      // a layer rig starts at the playhead; a rig layer made over the selection starts its own delay after it,
      // and one made at the playhead (it ignores the selection) keeps its delay
      const d0 = A.defs[id].controls.find((k) => k[0] === 'start')[4];
      const want = !own.length ? 2 : (own[0].inPoint > SHIFT + 1 ? d0 : d0 + 2);
      if (C.r.ok) {
        C.c.select(own.length ? own.slice(0, 1) : SHIFT_SELS[sel](C.s));
        const rd = C.call('read', id);
        check(rd.found && near(rd.values.start, want, 0.001), () => `${id}: start ${rd.values && rd.values.start} with the playhead 2 s into the layer, expected ${want}`);
      }
    }
  }
  if (VERBOSE) { console.log('  shift test: not applied or no expressions: ' + notApplied.join(' ')); }
});

// ---------------------------------------------------------------- glows that fade to nothing
// A Glow keeps its blurred alpha whatever its intensity: at 0 it drew a dark ring round the layer (self check 7,
// After Effects 2027: Pro Gradient at its default Radiance 0), and self check 10 measured it in every Composite
// Original mode (a ring 38% black just outside an opaque square). Only a radius of 0 leaves the layer as it was.
// Every tool applied with its defaults, then switched off: no glow may keep a radius while its intensity is 0,
// except on a layer in Screen or Add mode, where black adds nothing (the liquid glass surface).
test('every tool: no glow keeps a radius at intensity 0 (a dark ring in After Effects)', () => {
  const sels = [(s) => [s.en], (s) => [s.cards[0]], (s) => [s.img], (s) => s.cards, () => []];
  const ids = Object.keys(boot().call('defs'));
  const bad = [], withGlow = [];
  const blackShows = (L) => L.blendingMode !== BlendingMode.SCREEN && L.blendingMode !== BlendingMode.ADD;
  for (const id of ids) {
    for (const sel of sels) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, defs = call('defs');
      if (!defs[id] || defs[id].action) { break; }
      c.select(sel(s));
      if (!call('apply', id, asciiJSON(defaultsOf(defs[id]))).ok) { continue; }
      const glows = [];
      for (const L of c._layers) {
        const g = !L._removed && L.property('ADBE Effect Parade');
        for (let i = 1; g && i <= g.numProperties; i++) { if (g.property(i).matchName === 'ADBE Glo2') { glows.push([L, g.property(i)]); } }
      }
      if (glows.length) { withGlow.push(id); }
      const look = (state) => {
        for (const [L, e] of glows) {
          for (const t of [0, 0.4, 1, 2.5, 6]) {
            const rd = e.property('ADBE Glo2-0003')._post(t), it = e.property('ADBE Glo2-0004')._post(t);
            if (!(it > 1e-6) && rd > 1e-6 && blackShows(L)) { bad.push(`${id} ${state}: "${e.name}" on "${L.name}" radius ${r2(rd)} at intensity ${r2(it)} (${t} s)`); return; }
          }
        }
      };
      look('defaults');
      // its on/off switch off
      let sw = null;
      for (const L of c._layers) { const g = !L._removed && L.property('ADBE Effect Parade'), e = g && g.property('SaaSFlow | ' + defs[id].title); if (e) { sw = e; break; } }
      if (sw && glows.length) { sw.property(1).setValue(0); look('switched off'); }
      break;
    }
  }
  check(withGlow.length >= 12, () => 'tools with a glow: ' + withGlow.join(', '));
  check(!bad.length, () => bad.slice(0, 12).join('\n  '));
});

// 2.1.0's check in After Effects: Bloom (Composite Original 1, the layer over its glow) on its adjustment layer
// over the opaque stage changed not a pixel. A glow over the whole frame is over the picture (2) while it glows.
test('frame-wide glows: over the picture while they glow', () => {
  for (const id of ['bloom', 'crt', 'flashTrans', 'shakeFlash']) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, defs = call('defs');
    c.select([]);
    const r = call('apply', id, asciiJSON(defaultsOf(defs[id])));
    if (!check(r && r.ok, () => id + ' applied: ' + JSON.stringify(r))) { continue; }
    const glows = [];
    for (const L of c._layers) {
      const g = !L._removed && L.property('ADBE Effect Parade');
      for (let i = 1; g && i <= g.numProperties; i++) { if (g.property(i).matchName === 'ADBE Glo2') { glows.push(g.property(i)); } }
    }
    let over = 0, lit = 0;
    for (const e of glows) {
      for (let t = 0; t <= 4; t += 0.05) {
        const it = e.property('ADBE Glo2-0004')._post(t), cm = Math.round(e.property('ADBE Glo2-0005')._post(t));
        if (it > 0.01) { lit++; if (cm === 2) { over++; } }
      }
    }
    check(glows.length && lit && over === lit, () => id + ': ' + glows.length + ' glows, lit at ' + lit + ' moments, over the picture at ' + over);
  }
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

// motion tools that listen to a sound
const MB_EXTRA = {
  audioReact: { setup: (s, ae) => { addSound(s, ae, 'Music', 8); }, sel: (s) => [s.cards[0]] },
  beatPulse: { setup: (s, ae) => { addSound(s, ae, 'Music', 8).property('ADBE Marker').setValueAtTime(1, new ae.globals.MarkerValue('Beat 1')); }, sel: (s) => [s.cards[0]] },
  gridBuilder: { sel: (s) => s.cards }, radialLayout: { sel: (s) => s.cards }, scatterLayout: { sel: (s) => s.cards }, deckLayout: { sel: (s) => s.cards },
  textPro: { sel: (s) => [s.en] }, textWave: { sel: (s) => [s.en] }, cinematicTitle: { sel: (s) => [s.en] }, textMaskSlide: { sel: (s) => [s.en] },
  textSoftWipe: { sel: (s) => [s.en] }, wordColor: { sel: (s) => [s.en] }, wordRotator: { sel: (s) => [s.en], params: { words: 'Design|Motion|Story' } }, ...MB3
};
test('motion blur: every motion tool, members, helpers and keyframes', () => {
  const defs = boot().call('defs');
  const motion = Object.keys(defs).filter((id) => defs[id].motion);
  check(motion.length >= 14, () => 'motion tools: ' + motion.join(','));
  for (const id of motion) {
    if (defs[id].action) { continue; }
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const spec = TIMED[id] || MB_EXTRA[id] || (id === 'loop' ? null : { sel: (x) => [x.cards[0]] });
    if (!spec) { continue; }
    if (spec.setup) { spec.setup(s, ae); }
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

// ---------------------------------------------------------------- 2.0 tools
register({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, opacityAt, maskPath, bbox, maxOver, cleanCheck, TXT_IGNORE });

registerKeys({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck });
registerTrack({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox });
registerAudio({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox });
registerExport({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox });
registerGrid({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox });
registerText2({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox, selectorAmounts, animatorOf, textOfLayer, EN_TEXT, AR_TEXT, TXT_IGNORE });
registerPhysics({ test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, diffStatics,
  defaultsOf, changedBetween, maxOver, cleanCheck, maskPath, bbox });
registerUI({ test, check, toolTest, boot, scene, prop, near, r2, asciiJSON, evalAll, syntaxAll });
registerGen({ test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll });
registerData({ test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll });

// the panel's catalogue (its scripts run as index.html loads them): what the full self check goes through
function panelTools(app) {
  const html = fs.readFileSync(path.join(root, 'extension', 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => /^js\/(defs|tools)\.js$|^js\/tools\/|^sounds\//.test(f));
  const win = { SF: { host: { demoQ: {}, demoA: {}, app: app || 'AEFT' } } };
  win.window = win;
  const ctx = vm.createContext(win);
  for (const f of files) { vm.runInContext(fs.readFileSync(path.join(root, 'extension', f), 'utf8'), ctx, { filename: f }); }
  vm.runInContext('SF.tools.finalize()', ctx);
  return win.SF.tools;
}
registerPpro({ test, check, root, panelTools });
// the extension's own sounds, where the host looks for them
const CHECK_SOUNDS = [['typing', 1.68], ['riser-dark', 4.72], ['riser', 3.36], ['impact', 2.02], ['pop', 0.28], ['chime', 1.18]];
// the extension's folder with its sounds; fileName '' is the host loaded through ScriptPath, not knowing its file
function extFiles(ae) {
  ['/ext', '/ext/jsx', '/ext/sounds'].forEach((d) => ae.fsys.dirs.add(d));
  for (const [n, d] of CHECK_SOUNDS) { ae.fsys.files.set('/ext/sounds/' + n + '.wav', { size: 100, duration: d }); }
}
function checkBoot(fileName) {
  return boot({ pre: (ae) => {
    ae.globals.$.fileName = fileName === undefined ? '/ext/jsx/host.jsx' : fileName;
    extFiles(ae);
  } });
}
const inBin = (ae, F) => ae.globals.app.project.items.filter((it) => it.parentFolder === F);

// 2.1.0 on Windows: loaded through the manifest's ScriptPath, the host did not know its own file, so the
// built-in sounds were not found (19 audio cases failed). The panel tells it the extension's folder.
test('extension folder: told by the panel when the host does not know its own file', () => {
  const { ae, call } = checkBoot('');
  const P = ae.globals.app.project;
  const c = ae.newComp('Comp', 1080, 1920, 10, 30);
  P.items.push(c); P.activeItem = c;
  const chk = (o) => call('check', asciiJSON(o));
  const st0 = chk({ op: 'start', scope: 'x', count: 1, size: 'comp', keep: false });
  check(/built-in sounds: NOT FOUND/.test(st0.lines[1]), () => 'no folder at first: ' + st0.lines[1]);
  const r0 = chk({ op: 'case', run: st0.run, id: 'soundLibrary', n: 1, need: 'comp', sec: 'audio.library', name: 'Sound Library' });
  check(r0.status === 'fail' && /FAIL (fileMissing|noSound)/.test(r0.lines[0]), () => 'no sound without the folder: ' + r0.lines[0]);
  // a folder without the sounds is not taken; the extension's folder is
  check(call('ext', '/docs').ext === '' && call('ext', '/ext').ext === '/ext', 'only a folder with the sounds');
  const st = chk({ op: 'start', scope: 'x', count: 1, size: 'comp', keep: false });
  check(/built-in sounds: found/.test(st.lines[1]) && st.run.ext === '/ext', () => 'found: ' + st.lines[1]);
  const r = chk({ op: 'case', run: st.run, id: 'soundLibrary', n: 1, need: 'comp', sec: 'audio.library', name: 'Sound Library' });
  check(r.status === 'ok' && /\| out \| OK/.test(r.lines[0]) && /"pop[^"]*" 0-0\.3s/.test(r.lines.join('\n')), () => 'the library sound placed\n' + r.lines.join('\n'));
  // the start can tell it too (the panel sends the folder with it)
  const b = checkBoot('');
  b.ae.globals.app.project.items.push(c);
  const st2 = b.call('check', asciiJSON({ op: 'start', scope: 'x', count: 1, size: 'comp', keep: false, ext: '/ext' }));
  check(/built-in sounds: found/.test(st2.lines[1]), () => 'told by the start: ' + st2.lines[1]);
});

// 2.1.3's check: Controls 5 of CC Page Turn lifts the bottom LEFT corner. The check shows what every value lifts
// the measuring page as After Effects would turn it: LIFT[v] the corner value v lifts to the fold position;
// CLASSIC[v] a value whose fold turns with Fold Direction: 'half' folds away the right half at 0 and the left half
// half round (as After Effects showed for 1 and 2), 'corner' lifts the bottom right at 0 and the top left half
// round. Any other value shows no single corner
const AE_LIFT = { 3: [0, 0], 4: [64, 0], 5: [0, 64], 6: [64, 64] }, AE_CLASSIC = { 1: 'half', 2: 'half' };
function curlStandIn(LIFT, CLASSIC) {
  return (L, p) => {
    if (!L.source || !/Curl Corners/.test(L.source.name || '')) { return [0, 0, 0, 0]; }
    // (by index: while the host runs, the mock finds nothing by the match names of an unverified effect)
    const e = L.source.layer(1).property('ADBE Effect Parade').property(1), v = e.property(1).value, F = e.property(2).value;
    const dir = ((e.property(3).value % 360) + 360) % 360, cl = CLASSIC && CLASSIC[v];
    if (cl === 'half') { return [1, 1, 1, (dir < 1 ? p[0] > 32 : p[0] < 32) ? 0 : 1]; }
    const B = cl === 'corner' ? (dir < 1 ? [64, 64] : [0, 0]) : LIFT[v];
    if (!B) { return [1, 1, 1, 0.5]; }
    const u = [B[0] - F[0], B[1] - F[1]], d = (p[0] - (B[0] + F[0]) / 2) * u[0] + (p[1] - (B[1] + F[1]) / 2) * u[1];
    return [1, 1, 1, (u[0] || u[1]) && d > 0 ? 0 : 1];
  };
}
function curlLine(st) { return st.lines.find((l) => /^page curl corners/.test(l)) || ''; }
function curlStart(LIFT, CLASSIC, before) {
  const { ae, call } = checkBoot();
  const P = ae.globals.app.project;
  const c = ae.newComp('Comp', 1080, 1920, 10, 30);
  P.items.push(c); P.activeItem = c;
  ae.prefs.sampleImage = curlStandIn(LIFT, CLASSIC);
  if (before) { before(ae); }
  const st = call('check', asciiJSON({ op: 'start', scope: 'x', count: 1, size: 'comp', keep: false }));
  return { ae, call, P, st, line: curlLine(st) };
}
// self check 14 in After Effects: a new one starts at 6; 1 and 2 follow Fold Direction; 3 top left, 4 top right,
// 5 bottom left. It tried 1 to 5 only, the bottom right went to the guess 2, and the page folded away whole
test('self check: the corners CC Page Turn lifts, as After Effects shows them', () => {
  const { ae, call, P, st, line } = curlStart(AE_LIFT, AE_CLASSIC);
  check(/^page curl corners [^:]*: a new one starts at 6 \| 1: 100 0 100 0 follows Fold Direction \(the Classic control\) \| 2: 100 0 100 0 follows Fold Direction \(the Classic control\) \| 3: 0 100 100 100 \(tl\) \| 4: 100 0 100 100 \(tr\) \| 5: 100 100 0 100 \(bl\) \| 6: 100 100 100 0 \(br\) \|/.test(line),
    () => 'each value and its corner\n' + line);
  check(/map tl 3 tr 4 bl 5 br 6 \(measured\)/.test(line) && /past the page \(bottom right to -32,-32\) at 24,24: 0 followed/.test(line) && !/ERR/.test(line), () => 'the map, measured\n' + line);
  check(!P.items.some((it) => /SaaSFlow Curl/.test(it.name || '')), 'the measuring comps are gone');
  // the tool then uses what the line shows, and the case says so
  ae.prefs.sampleImage = null;
  const r = call('check', asciiJSON({ op: 'case', run: st.run, id: 'pageCurl', n: 63, need: 'text', sec: 'trans.3d', name: 'Page Curl' }));
  const dl = (r.lines || []).find((l) => /^ {2}curl /.test(l)) || '';
  check(r.status === 'ok' && /^ {2}curl 4\.9 controls 6 fold -?[\d.]+,-?[\d.]+ \| 5\.4 controls 6 fold [^|]+\| 5\.9 controls 6 fold [^|]+\| corners measured, not moved$/.test(dl), () => 'the case\n' + (r.lines || []).join('\n'));
});

// Fold Direction refused: the Classic control cannot be told apart, and 2 lifts the bottom right as it stands.
// The value a new one starts with is a corner of its own, so it goes first
test('self check: page curl corners when Fold Direction cannot be set, the value a new one starts with first', () => {
  const { line } = curlStart(AE_LIFT, { 1: 'half', 2: 'corner' }, (ae) => { ae.prefs.refuseSet = (leaf) => leaf.matchName === 'CC Page Turn-0003'; });
  check(/ 2: 100 100 100 0 \(br\) \(Fold Direction not tried\) \|/.test(line) && /map tl 3 tr 4 bl 5 br 6 \(measured\)/.test(line) && !/ERR/.test(line),
    () => 'the value it starts with first\n' + line);
});

// a line between the menu's items: one that keeps the value it had, one that refuses the value; the values
// after it are measured all the same
test('self check: page curl corners past a value that does not stay, or is refused', () => {
  const sep = (how) => (ae) => { ae.prefs.refuseSet = (leaf, v) => (leaf.matchName === 'CC Page Turn-0001' && v === 2 ? how : false); };
  for (const how of ['ignore', true]) {
    const { line } = curlStart(AE_LIFT, AE_CLASSIC, sep(how));
    check(/ 1: 100 0 100 0 follows Fold Direction \(the Classic control\) \| 3: 0 100 100 100 \(tl\) \|/.test(line) && /map tl 3 tr 4 bl 5 br 6 \(measured\)/.test(line) && !/ERR/.test(line),
      () => (how === 'ignore' ? 'kept' : 'refused') + ', passed over\n' + line);
  }
});

test('self check: page curl corners partly seen, the rest guessed', () => {
  // 4 shows no single corner: bottom left 3, top left 5, bottom right 6 as seen, the top right the guess (4)
  const { line } = curlStart({ 3: [0, 64], 5: [0, 0], 6: [64, 64] }, AE_CLASSIC);
  check(/ 4: 50 50 50 50 \|/.test(line) && /map tl 5 tr 4 bl 3 br 6 \(NOT MEASURED: tl bl br seen, tr the guess\)/.test(line) && !/past the page/.test(line),
    () => 'seen where seen\n' + line);
});

test('self check: page curl corners partly seen, the value a new one starts with the Classic control', () => {
  // 6 follows Fold Direction here: never the bottom right, nor any corner, even unmeasured; 2 is the value left
  const { line } = curlStart({ 3: [0, 0], 4: [64, 0], 5: [0, 64] }, { 1: 'half', 6: 'corner' });
  check(/a new one starts at 6 \|/.test(line) && / 6: 100 100 100 0 \(br\) follows Fold Direction \(the Classic control\) \|/.test(line) &&
    /map tl 3 tr 4 bl 5 br 2 \(NOT MEASURED: tl tr bl seen, br the guess\)/.test(line), () => 'not the Classic control\n' + line);
});

test('self check: the quick check (a script run), test comps the size of the active one, a report', () => {
  const { ae, call } = checkBoot();
  const P = ae.globals.app.project;
  const c = ae.newComp('Tall', 1080, 1920, 10, 25);
  P.items.push(c); P.activeItem = c;
  const n0 = P.items.length;
  const r = call('apply', 'selfCheck', '{"keep": false}');
  check(r.ok && typeof r.report === 'string', () => 'ran ' + JSON.stringify(r).slice(0, 300));
  const rep = r.report || '';
  check(/self check 15 /.test(rep) && /comp 1080x1920 @25/.test(rep), 'self check 15, at the size and rate of the active comp');
  // which corner CC Page Turn lifts for each Controls value, read in After Effects (the mock has no pixels: the
  // bottom right the value a new one starts with, the rest the guess)
  const curl = (rep.match(/^page curl corners \(CC Page Turn.*$/m) || [''])[0];
  check(/: a new one starts at 6 \| map tl 3 tr 4 bl 5 br 6 \(NOT MEASURED: br the value a new one starts with, tl tr bl the guess\)/.test(curl) && /ERR [^|]*sampleImage/.test(curl) && !/SaaSFlow Curl/.test(P.items.map((it) => it.name).join('|')),
    () => 'page curl corners\n' + curl);
  check(/built-in sounds: found/.test(rep) && /glow composite \(a 40% grey square[^\n]*1: over [^\n]*\| 2: over [^\n]*\| 3: over /.test(rep), () => 'sounds found, glow composite measured\n' + (rep.match(/^glow composite.*$/m) || [''])[0]);
  ['plain', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'outline', 'liquidGlass', 'lightRays', 'proGradient', 'glow', 'gridBuilder'].forEach((id, i) => {
    check(new RegExp('^\\[' + String(i).padStart(3, '0') + ' ' + id + '\\] [^\\n]*\\| OK \\|', 'm').test(rep), () => id + ' ran in the check\n' + (rep.match(new RegExp('^\\[\\d+ ' + id + '\\].*', 'm')) || [''])[0]);
  });
  check(/SUMMARY: 11\/11/.test(rep), () => 'summary ' + (rep.match(/SUMMARY.*/) || [''])[0]);
  check(/^ {2}offsets @1s: "Check text Outline" -?[\d.]+,-?[\d.]+/m.test(rep), () => 'the outline over its text\n' + rep.split('\n').filter((l) => /offsets/.test(l)).slice(0, 4).join('\n'));
  check(/^ {2}ink box \.3 .+ \| whole \.3 /m.test(rep) && /^ {2}ring L .+ R .+ T .+ \| below .+ \| far /m.test(rep), 'pixel probes');
  check(/units \(script value\/max\/expression per script unit\): Fill Opacity 1\/1\/x100 \| Amount to Tint 100\/100\/x1 \| Shadow Opacity 127\.5\/255\/x1/.test(rep), () => 'the units line\n' + (rep.match(/units.*/) || [''])[0]);
  check(/your comp "Tall": left as it was \(0 layers\)/.test(rep), () => 'the comp you had open checked\n' + rep.split('\n').slice(-2).join('\n'));
  check(P.items.length === n0, () => 'keep off: the test comps, footage and bins are removed: ' + P.items.filter((it) => it !== c).map((it) => it.name).join(', '));
  check(c.numLayers === 0, 'the active comp untouched');
  check(ae.log.frames.length === 11, () => 'a strip of each case saved: ' + ae.log.frames.length);
  // report.txt, next to the pictures
  const dir = (rep.match(/pictures: (.+)/) || [])[1];
  const txt = dir && ae.fsys.files.get(dir + '/report.txt');
  check(txt && /\[010 gridBuilder\]/.test(txt.text) && /SUMMARY: 11\/11/.test(txt.text), 'report.txt written as it went');
  // kept: in a bin per run, the case comps and their strips
  const r2 = call('apply', 'selfCheck', '{}');
  const top = P.items.find((it) => it.__folder && it.name === 'SaaSFlow Check');
  const run = top && inBin(ae, top).find((it) => it.__folder && /^Run /.test(it.name));
  const held = run ? inBin(ae, run) : [];
  check(r2.ok && held.filter((it) => /^Check \d{3} \w+$/.test(it.name)).length === 11 && held.filter((it) => /^Check \d{3} \w+ view$/.test(it.name)).length === 11,
    () => 'kept in the SaaSFlow Check bin: ' + held.map((it) => it.name).join(', '));
  check(ae.log.frames.length === 22, () => 'frames saved ' + ae.log.frames.length);
  // Pro Gradient measured again with its radiance turned up, then put back for its frame
  check(/^ {2}with Radiance 60: box .+ \| ring L .+ R .+ T .+$/m.test(rep), () => 'the radiance measured\n' + rep.split('\n').filter((l) => /Radiance/.test(l)).join('\n'));
  const pg = held.find((it) => /^Check \d{3} proGradient$/.test(it.name));
  const pt = pg && pg._layers.find((L) => L.name === 'Check text');
  const rad = pt && pt.property('ADBE Effect Parade').property('Pro Gradient - Radiance');
  check(rad && rad.property(1).value === 0, () => 'the radiance back at 0 for the frame: ' + (rad ? rad.property(1).value : 'no control'));
  // Remove Test Comps: the bin and all in it
  const cl = call('check', '{"op":"clean"}');
  check(cl.ok && !P.items.some((it) => it.name === 'SaaSFlow Check' || /^Check /.test(it.name)) && P.items.length === n0, () => 'cleaned: ' + P.items.map((it) => it.name).join(', '));
});

// a script may not be allowed to make a tracker: the tracked scenes then use After Effects' Track Motion, which
// acts on the comp in the viewer, so it runs only when the test comp is that comp
test('self check: tracked scenes when only Track Motion makes a tracker', () => {
  const { ae, call } = checkBoot();
  ae.prefs.noScriptTrackers = true;
  const P = ae.globals.app.project;
  const user = ae.newComp('My Comp', 1080, 1920, 10, 30);
  P.items.push(user); P.activeItem = user;
  const chk = (o) => call('check', asciiJSON(o));
  const st = chk({ op: 'start', scope: 'cat:track', count: 2 });
  const r = chk({ op: 'case', run: st.run, id: 'lockOn', n: 1, need: 'footage', sec: 'track.data', name: 'Lock On' });
  const txt = (r.lines || []).join('\n');
  check(r.status === 'ok' && r.viewer && /tracker made with Track Motion/.test(txt) && /trackers on the footage: "Check Track" 4 points/.test(txt), () => 'with Track Motion\n' + txt);
  // the test comp does not become the active one: no Track Motion at all (it would act on your comp)
  ae.prefs.viewerStays = true;
  P.activeItem = user;
  const n0 = ae.log.commands.length;
  const r2 = chk({ op: 'case', run: st.run, id: 'lockOn', n: 2, need: 'footage', sec: 'track.data', name: 'Lock On' });
  const txt2 = (r2.lines || []).join('\n');
  check(r2.status === 'fail' && /the test comp could not be made the active comp/.test(txt2) && ae.log.commands.length === n0, () => 'no command on your comp\n' + txt2 + '\n' + ae.log.commands.slice(n0).join(', '));
  check(user.numLayers === 0 && !user.selectedLayers.length, 'your comp untouched');
  const fin = chk({ op: 'finish', run: st.run, lines: [], viewer: true });
  check(fin.ok && P.activeItem === user && /left as it was/.test(fin.guard), () => 'finished ' + JSON.stringify(fin));
});

// every tool can be found on the home screen: in a group, in one of that group's sections (2.0 to 2.0.9 hid the
// Animate, Camera and Transitions groups: their sections are anim., cam. and trans.)
test('panel catalogue: every tool is in a group and in one of its sections', () => {
  const TL = panelTools();
  const defs = boot().call('defs');
  const lost = TL.list.filter((id) => !TL.cats.includes(TL.meta[id].cat) || !TL.sectionsOf(TL.meta[id].cat).includes(TL.meta[id].sec));
  check(!lost.length, () => 'not on the home screen: ' + lost.map((id) => id + ' (' + TL.meta[id].sec + ')').join(', '));
  check(TL.list.length === Object.keys(defs).length, () => 'the panel lists ' + TL.list.length + ' of the ' + Object.keys(defs).length + ' tools of the host');
  const shown = TL.cats.reduce((n, c) => n + TL.sectionsOf(c).reduce((m, sec) => m + TL.list.filter((id) => TL.meta[id].sec === sec).length, 0), 0);
  check(shown === TL.list.length, () => 'all tools grid shows ' + shown + ' of ' + TL.list.length);
  for (const c of TL.cats) { check(TL.list.some((id) => TL.meta[id].cat === c), 'group ' + c + ' has tools'); }
});

// the full check as the panel runs it: one call per tool, then a contact sheet per group, then the end
test('self check: every tool of the panel, one by one, each with its scene, picture and report line', () => {
  const TL = panelTools();
  const { ae, call } = checkBoot();
  const P = ae.globals.app.project;
  const user = ae.newComp('My Comp', 2160, 3840, 10, 100);
  P.items.push(user); P.activeItem = user;
  user.layers.addText('mine');
  // as in After Effects (2.1.0 on Windows): a new layer deselects the others and their keys; Master Controls
  // and Export to Premiere leave objects invalid
  ae.prefs.aeSelect = true; ae.prefs.aeInvalidate = true;
  const n0 = P.items.length;
  const tools = TL.list.filter((id) => id !== 'selfCheck');
  check(tools.length >= 196, () => 'the panel lists ' + tools.length + ' tools');
  const list = [{ id: 'plain', need: 'text', sec: '', cat: 'text', name: 'plain text' }]
    .concat(tools.map((id) => ({ id, need: TL.meta[id].need, sec: TL.meta[id].sec, cat: TL.meta[id].cat, name: TL.meta[id].name[0] })));
  const chk = (o) => call('check', asciiJSON(o));
  const st = chk({ op: 'start', scope: 'all', count: list.length, size: 'comp', keep: true });
  if (!check(st.ok && st.run && st.run.W === 2160 && st.run.H === 3840 && st.run.fps === 100, () => 'started ' + JSON.stringify(st).slice(0, 300))) { return; }
  const run = st.run, res = [];
  let viewer = false;
  list.forEach((it, i) => {
    const r = chk({ op: 'case', run, id: it.id, n: i, need: it.need, sec: it.sec, name: it.name });
    if (r.ok === false) { res.push({ id: it.id, status: 'error', msg: r.code + ' ' + r.msg, cat: it.cat }); return; }
    if (r.base) { run.base = r.base; }
    if (r.viewer) { viewer = true; }
    res.push({ id: it.id, status: r.status, cat: it.cat, file: r.strip, lines: r.lines, n: i });
  });
  const bad = res.filter((r) => r.status !== 'ok');
  check(!bad.length, () => bad.length + ' cases not ok:\n' + bad.slice(0, 12).map((r) => r.id + ' ' + r.status + ' ' + (r.msg || (r.lines || []).filter((l) => /FAIL|WARN|SKIP|ERROR|NOTHING/.test(l)).join(' / ').slice(0, 300))).join('\n'));
  // a line for each, in order, and a picture for each but the sound-only scenes
  res.forEach((r) => {
    if (!r.lines) { return; }
    check(new RegExp('^\\[' + String(r.n).padStart(3, '0') + ' ' + r.id + '\\] ').test(r.lines[0]), () => 'report line of ' + r.id + ': ' + r.lines[0]);
    const kind = (r.lines[0].split(' | ')[2] || '').trim();
    if (!/^sounds?$|^soundPair$|^out$/.test(kind)) { check(r.file && /\/tools\/\d{3} \w+\.png$/.test(r.file), () => 'a picture of ' + r.id + ' (' + kind + '): ' + r.file); }
  });
  const strips = ae.log.frames.filter((f) => /\/tools\/\d{3} \w+\.png$/.test(f.path));
  check(strips.length === res.filter((r) => r.file).length && strips.every((f) => /^Check \d{3} \w+ view$/.test(f.comp)), () => 'strips saved ' + strips.length + ' of ' + res.filter((r) => r.file).length);
  // the scenes the tools needed, there and used
  const line = (id) => ((res.find((r) => r.id === id) || {}).lines || []).join('\n');
  check(/"Check text" Position 0\.5 2 3\.5/.test(line('smartEase')), () => 'keyframe tools get selected keys\n' + line('smartEase'));
  check(/"Check text" Rotation (\d|\.| )+\.\.\(600\)/.test(line('bakeKeys')), () => 'Bake Keys turns the expression into a key a frame\n' + line('bakeKeys'));
  check(/trackers on the footage: "Check Track" 4 points/.test(line('lockOn')), () => 'tracked footage\n' + line('lockOn'));
  check(/set up: Beat Markers on the sound/.test(line('beatPulse')), () => 'beats before the pulse\n' + line('beatPulse'));
  check(/\| picture \| OK/.test(line('colorPop')), () => 'colour looks on a picture\n' + line('colorPop'));
  // keys selected on all three layers (2.1.0: on the last one made only), and moved by a quarter second a layer:
  // 4 frames at 100 fps showed in no picture (self check 11). The comp here runs at 100 fps: 25 frames
  check(/"Key B" Position 0\.75 2\.25 3\.75/.test(line('staggerKeys')) && /"Key C" Position 1 2\.5 4/.test(line('staggerKeys')), () => 'Stagger Keys moved the keys of B and C\n' + line('staggerKeys'));
  // Elastic End measured along the move into the last key: a fifth past it at 3.7 s, a tenth back, at rest by 4.2 s
  check(/past the key: top \+20% at 3\.7s, back -10% at 3\.9\d?s, reaches the key \(3\.5s\) at 3\.4\d?s, rests by 4\.[12]\d?s \| the keys alone: top \+0% of a 632 px move/.test(line('elasticEnd')), () => 'Elastic End measured\n' + line('elasticEnd'));
  // a tool that replaces the comp or the text (Master Controls, Export to Premiere): measured all the same
  check(['masterControls', 'mogrtExport'].every((id) => /\| OK \|/.test(line(id)) && /text moves/.test(line(id))), () => 'invalid objects found again\n' + line('masterControls') + '\n' + line('mogrtExport'));
  // the built-in sounds: the library's and the designer's placed, the tone made, the audio effects on a sound
  check(['soundLibrary', 'soundDesigner', 'toneGen'].every((id) => /\| out \| OK/.test(line(id)) && /\n  "[^"]+" [\d.]+-[\d.]+s/.test(line(id))), () => 'sounds made\n' + ['soundLibrary', 'soundDesigner', 'toneGen'].map(line).join('\n'));
  check(['audioReverb', 'audioEcho', 'audioCrossfade', 'autoDuck'].every((id) => /\| OK \|/.test(line(id)) && !/no test sound/.test(line(id))), () => 'audio scenes\n' + ['audioReverb', 'autoDuck'].map(line).join('\n'));
  // the scenes made for a tool: diacritics, digits, a coloured text, glass over a backdrop, a fast move
  check(/\| glassText \| OK/.test(line('liquidGlass')) && /\| glassText \| OK/.test(line('glass')) && /\| keysFast \| OK/.test(line('motionStreak')), () => 'scenes\n' + line('glass') + '\n' + line('motionStreak'));
  // the menu commands ran on the test comp, in the viewer
  check(viewer && ['motionTrack', 'cameraTrack', 'stabilize', 'audioReact', 'beatPulse', 'beatMarkers', 'audioVisualizer', 'autoDuck'].every((id) => res.find((r) => r.id === id).status === 'ok'), 'menu-command tools ran on their test comp');
  // nothing left behind outside the check: exports deleted, the render queue as it was, analyses removed
  check(/file written: Check \d{3} saveFrame_\d+\.png \(deleted again\)/.test(line('saveFrame')) && /file written: .+\.mogrt \(deleted again\)/.test(line('mogrtExport')), () => 'export files removed\n' + line('saveFrame') + '\n' + line('mogrtExport'));
  check(P.renderQueue.numItems === 0, () => 'render queue left empty: ' + P.renderQueue.numItems);
  check(/3D Camera Tracker removed again/.test(line('cameraTrack')), 'the camera analysis removed');
  // contact sheets, twelve strips to a sheet, a group at a time
  let k = 0;
  const sheets = [];
  for (const cat of [...new Set(res.map((r) => r.cat))]) {
    const items = res.filter((r) => r.cat === cat && r.file);
    for (let j = 0; j < items.length; j += 12) {
      k++;
      const r = chk({ op: 'sheet', run, n: k, title: cat, items: items.slice(j, j + 12).map((x) => ({ id: x.id, file: x.file })) });
      check(r.ok && r.file && r.n === Math.min(12, items.length - j), () => 'sheet ' + cat + ': ' + JSON.stringify(r));
      sheets.push(r.file);
    }
  }
  check(sheets.length >= 15 && sheets.every((f) => /\/sheets\/\d{2} [\w ]+\.png$/.test(f)), () => 'sheets ' + sheets.join(', '));
  const fin = chk({ op: 'finish', run, lines: ['', 'SUMMARY: test'], viewer });
  check(fin.ok && /your comp "My Comp": left as it was \(1 layers\)/.test(fin.guard), () => 'your comp checked: ' + JSON.stringify(fin));
  check(P.activeItem === user, () => 'your comp back in the viewer: ' + (P.activeItem && P.activeItem.name));
  const txt = ae.fsys.files.get(run.dir + '/report.txt');
  const text = txt ? txt.text : '';
  check(/self check 15/.test(text) && res.every((r) => !r.lines || text.includes(r.lines[0])) && /SUMMARY: test\n.*left as it was/.test(text), 'report.txt holds every case and the end');
  // all of it in one bin, gone again with Remove Test Comps
  const top = P.items.find((it) => it.__folder && it.name === 'SaaSFlow Check');
  const outside = P.items.filter((it) => it !== user && it !== top && !(function up(x) { return x && (x === top || up(x.parentFolder)); })(it.parentFolder));
  check(!outside.length, () => 'everything the check made is in its bin: ' + outside.slice(0, 8).map((it) => it.name).join(', '));
  const cl = chk({ op: 'clean' });
  check(cl.ok && P.items.length === n0, () => 'cleaned: ' + P.items.map((it) => it.name).slice(0, 10).join(', '));
  check(user.numLayers === 1, 'your comp untouched');
});

// every tool with a slider: a key added from the panel works, and stays through applying the tool again
test('every tool: slider keys from the panel stay through a re-apply', () => {
  const defs = boot().call('defs');
  const bad = [], tried = [];
  for (const id of Object.keys(defs)) {
    const d = defs[id];
    if (d.action || d.noKeys) { continue; }
    const sl = d.controls.find((c) => c[1] === 'sl');
    if (!sl) { continue; }
    let run = null;
    for (let i = 0; i < SHIFT_SELS.length && !run; i++) {
      const R = shiftRun(id, i, 0, 'slid', 0, false);
      if (R.r.ok) { run = Object.assign(R, { sel: i }); }
    }
    if (!run) { continue; }
    tried.push(id);
    const { c, call, s } = run, nm = d.prefix + sl[2];
    const rigHolder = () => c._layers.find((L) => { const e = !L._removed && L.property('ADBE Effect Parade').property('SaaSFlow | ' + d.title); return e && e.matchName !== 'ADBE Layer Control'; });
    const selKey = () => c.select(rigHolder() ? [rigHolder()] : SHIFT_SELS[run.sel](s));
    const reselect = () => c.select(SHIFT_SELS[run.sel](s).length && !d.creates ? SHIFT_SELS[run.sel](s) : (rigHolder() ? [rigHolder()] : SHIFT_SELS[run.sel](s)));
    selKey();
    const lo = sl[3] && sl[3].min !== undefined ? sl[3].min : 0, hi = sl[3] && sl[3].max !== undefined ? sl[3].max : 100;
    const v1 = lo + (hi - lo) * 0.25, v2 = lo + (hi - lo) * 0.75;
    c.time = 1;
    let r = call('key', id, asciiJSON({ id: sl[0], value: v1 }));
    if (!r.ok) { bad.push(`${id}: key ${JSON.stringify(r)}`); continue; }
    c.time = 2;
    call('key', id, asciiJSON({ id: sl[0], value: v2 }));
    const holder = rigHolder;
    const H = holder();
    const Pk = H && H.property('ADBE Effect Parade').property(nm);
    if (!Pk || Pk.property(1).numKeys !== 2) { bad.push(`${id}: two keys on ${nm} (${H ? H._name : 'no holder'}, ${Pk ? Pk.property(1).numKeys : 'no control'})`); continue; }
    reselect();
    const x = SHIFT_SETUP[id] || {};
    const pa = Object.assign(defaultsOf(defs[id]), x.params || {});
    delete pa[sl[0]];
    const r2a = call('apply', id, asciiJSON(pa));
    if (!r2a.ok) { bad.push(`${id}: apply again ${JSON.stringify(r2a)}`); continue; }
    const H2 = holder(), P = H2 && H2.property('ADBE Effect Parade').property(nm) && H2.property('ADBE Effect Parade').property(nm).property(1);
    if (!P || P.numKeys !== 2 || !near(P.valueAtTime(1, false), v1, 1e-3) || !near(P.valueAtTime(2, false), v2, 1e-3)) { bad.push(`${id}: keys after a re-apply ${P ? P.numKeys : 'no control'}`); }
  }
  check(tried.length > 120, () => 'tools tried: ' + tried.length);
  check(!bad.length, () => bad.length + ' tools:\n        ' + bad.join('\n        '));
});
// ---------------------------------------------------------------- report
let failed = 0;
for (const r of results) {
  const okR = r.fails.length === 0;
  if (!okR) { failed++; }
  console.log(`${okR ? 'PASS' : 'FAIL'}  ${r.name}`);
  for (const f of r.fails.slice(0, VERBOSE ? 400 : 25)) { console.log('      - ' + f.split('\n').join('\n        ')); }
  if (r.fails.length > 25) { console.log(`      ... ${r.fails.length - 25} more`); }
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
