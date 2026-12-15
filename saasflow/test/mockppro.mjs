// A small stand-in for Premiere Pro's scripting objects, enough for jsx/ppro.jsx: a sequence with video and
// audio tracks, clips with Opacity, Motion and Volume settings, keys (linear, or smooth with ease), markers,
// project bins and imports. Files on disk are found; what the script writes stays in memory.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TPS = 254016000000;

// Premiere Pro's ExtendScript is ES3: what JavaScript gained later is taken out of the stand-in before
// ppro.jsx loads, so that a test fails where Premiere Pro would
export const ES3_ONLY = `(function (g) {
  var i, drop = function (o, names) { for (i = 0; i < names.length; i++) { try { delete o[names[i]]; } catch (e) { } } };
  drop(Array.prototype, ['indexOf', 'lastIndexOf', 'forEach', 'map', 'filter', 'some', 'every', 'reduce', 'reduceRight', 'find', 'findIndex',
    'findLast', 'findLastIndex', 'includes', 'fill', 'flat', 'flatMap', 'keys', 'entries', 'values', 'copyWithin', 'at']);
  drop(Array, ['isArray', 'from', 'of']);
  drop(String.prototype, ['trim', 'trimStart', 'trimEnd', 'trimLeft', 'trimRight', 'startsWith', 'endsWith', 'includes', 'repeat', 'padStart',
    'padEnd', 'codePointAt', 'normalize', 'at', 'replaceAll', 'matchAll']);
  drop(Object, ['keys', 'create', 'defineProperty', 'defineProperties', 'getOwnPropertyNames', 'getOwnPropertyDescriptor', 'getPrototypeOf',
    'setPrototypeOf', 'assign', 'entries', 'values', 'fromEntries', 'freeze', 'isFrozen', 'seal', 'isSealed', 'preventExtensions', 'isExtensible', 'is']);
  drop(Function.prototype, ['bind']);
  drop(Date, ['now']);
  drop(Date.prototype, ['toISOString', 'toJSON']);
  drop(Number, ['isFinite', 'isNaN', 'isInteger', 'isSafeInteger', 'parseFloat', 'parseInt', 'EPSILON', 'MAX_SAFE_INTEGER', 'MIN_SAFE_INTEGER']);
  drop(Math, ['hypot', 'sign', 'trunc', 'log10', 'log2', 'log1p', 'expm1', 'cbrt', 'fround', 'clz32', 'imul', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh']);
  drop(g, ['JSON', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Symbol', 'Promise', 'Proxy', 'Reflect', 'globalThis']);
})(this);`;

export class Time {
  constructor() { this._t = 0; }
  get ticks() { return String(Math.round(this._t)); }
  set ticks(v) { this._t = Math.round(Number(v)); }
  get seconds() { return this._t / TPS; }
  set seconds(v) { this._t = Math.round(Number(v) * TPS); }
}
const T = (sec) => { const t = new Time(); t.seconds = sec; return t; };
// a Time, or a number of seconds
const tickOf = (x) => (x instanceof Time ? x._t : Math.round(Number(x) * TPS));
const copy = (v) => (Array.isArray(v) ? Array.from(v) : v);
// arrays handed to the script are made in the script's own (ES3) realm, as ExtendScript's are: a method it lacks fails
let OUT = null;
const give = (v) => (Array.isArray(v) && OUT ? OUT(v) : copy(v));
const coll = (a) => { a.numItems = a.length; return a; };
const push = (a, x) => { a.push(x); a.numItems = a.length; return x; };
const smooth = (u) => u * u * (3 - 2 * u);

export class Param {
  constructor(name, value) { this.displayName = name; this.value = value; this.keys = null; this.ease = false; }
  isTimeVarying() { return !!this.keys; }
  setTimeVarying(on) { this.keys = on ? new Map() : null; return true; }
  ticks() { return [...this.keys.keys()].sort((a, b) => a - b); }
  getKeys() { return this.keys ? give(this.ticks().map((k) => { const t = new Time(); t._t = k; return t; })) : null; }
  addKey(t) { const k = tickOf(t); if (!this.keys.has(k)) { this.keys.set(k, copy(this.at(k))); } return true; }
  removeKey(t) { return this.keys.delete(tickOf(t)); }
  getValueAtKey(t) { return give(this.keys.get(tickOf(t))); }
  setValueAtKey(t, v) { const k = tickOf(t); if (!this.keys.has(k)) { return false; } this.keys.set(k, copy(v)); return true; }
  getValue() { return give(this.keys && this.keys.size ? this.at(0) : this.value); }
  setValue(v) { this.value = copy(v); return true; }
  getValueAtTime(t) { return give(this.at(tickOf(t))); }
  at(k) {
    if (!this.keys || !this.keys.size) { return this.value; }
    const ks = this.ticks();
    if (k <= ks[0]) { return this.keys.get(ks[0]); }
    if (k >= ks[ks.length - 1]) { return this.keys.get(ks[ks.length - 1]); }
    let i = 0;
    while (ks[i + 1] < k) { i++; }
    let u = (k - ks[i]) / (ks[i + 1] - ks[i]);
    if (this.ease) { u = smooth(u); }
    const a = this.keys.get(ks[i]), b = this.keys.get(ks[i + 1]);
    return Array.isArray(a) ? a.map((x, j) => x + (b[j] - x) * u) : a + (b - a) * u;
  }
  // for the tests
  key(sec, v) { if (!this.keys) { this.setTimeVarying(true); } this.keys.set(tickOf(sec), copy(v)); return this; }
  table() { return this.ticks().map((k) => [k, copy(this.keys.get(k))]); }
  clone() { const c = new Param(this.displayName, this.value); c.ease = this.ease; c.keys = new Map(this.keys); return c; }
}

let NODE = 0;
const comp = (displayName, matchName, params) => ({ displayName, matchName, properties: coll(params) });
export class Clip {
  constructor(o = {}) {
    const start = o.start || 0, dur = o.dur || 5, inP = o.inPoint || 0;
    this.name = o.name || 'Clip'; this.mediaType = o.mediaType || 'Video'; this.nodeId = 'n' + ++NODE;
    this.start = T(start); this.end = T(start + dur); this.inPoint = T(inP); this.outPoint = T(inP + dur);
    this.projectItem = o.projectItem || null; this.selected = !!o.selected;
    this.components = coll(this.mediaType === 'Video'
      ? [comp('Opacity', 'AE.ADBE Opacity', [new Param('Opacity', 100), new Param('Blend Mode', 0)]),
        comp('Motion', 'AE.ADBE Motion', [new Param('Position', [0.5, 0.5]), new Param('Scale', 100), new Param('Scale Width', 100),
          new Param('Uniform Scale', true), new Param('Rotation', 0), new Param('Anchor Point', [0.5, 0.5]), new Param('Anti-flicker Filter', 0)])]
      : [comp('Volume', 'audiovolume', [new Param('Bypass', false), new Param('Level', Math.pow(10, -0.75))]),
        comp('Panner', 'audiopanner', [new Param('Balance', 0)])]);
  }
  setSelected(on) { this.selected = !!on; return true; }
  param(name) { for (const c of this.components) { for (const p of c.properties) { if (p.displayName === name) { return p; } } } return null; }
}

export function createPP(o = {}) {
  const fps = o.fps || 30, imports = [], dirs = new Set(['/mock/Documents']), files = new Map();
  const bin = (name, type) => ({ name, type, nodeId: 'n' + ++NODE, children: coll([]),
    createBin(n) { const b = bin(n, 2); b.parent = this; return push(this.children, b); },
    deleteBin() { const a = this.parent.children, i = a.indexOf(this); if (i >= 0) { a.splice(i, 1); a.numItems = a.length; } return true; } });
  const rootItem = bin('Project', 3);
  const project = {
    rootItem, path: o.projectPath || '', activeSequence: null,
    importFiles(paths, suppressUI, target, numbered) {
      for (const p of paths) {
        const nm = String(p).split(/[\\/]/).pop(), dur = (o.durations || {})[nm] || 1;
        imports.push(p);
        const it = { name: nm, type: 1, nodeId: 'n' + ++NODE, numbered: !!numbered, getMediaPath: () => p, getInPoint: () => T(0),
          getOutPoint: () => T(it.frames ? it.frames / it.rate : dur) };
        // numbered stills: the pictures that follow the first, at the default rate for stills until the script sets one
        const m = numbered ? String(p).replace(/\\/g, '/').match(/^(.*?)(\d+)(\.png)$/i) : null;
        if (m) {
          let k = Number(m[2]), n = 0;
          while (files.has(m[1] + String(k).padStart(m[2].length, '0') + m[3])) { n++; k++; }
          it.frames = n; it.rate = 25; it.setOverrideFrameRate = (r) => { it.rate = Number(r); return true; };
        }
        push((target || rootItem).children, it);
      }
      return true;
    }
  };
  const track = (kind) => ({
    clips: coll([]), locked: false,
    isLocked() { return this.locked; },
    add(c) { return push(this.clips, c); },
    overwriteClip(item, time) {
      const s = tickOf(time) / TPS, d = (tickOf(item.getOutPoint()) - tickOf(item.getInPoint())) / TPS;
      push(this.clips, new Clip({ name: item.name, mediaType: kind, start: s, dur: d, projectItem: item }));
      return true;
    }
  });
  const sequences = coll([]);
  sequences.numSequences = 0;
  function newSeq(name, marks) {
    const video = coll([track('Video'), track('Video')]), audio = coll([track('Audio'), track('Audio'), track('Audio')]);
    video.numTracks = video.length; audio.numTracks = audio.length;
    let ph = 0;
    const s = {
      name, sequenceID: 'seq-' + (sequences.length + 1), frameSizeHorizontal: 1920, frameSizeVertical: 1080,
      timebase: String(TPS / fps), end: String(20 * TPS), videoTracks: video, audioTracks: audio,
      markers: { numMarkers: marks.length, getFirstMarker: () => marks[0] || null, getNextMarker: (m) => marks[marks.indexOf(m) + 1] || null },
      getPlayerPosition: () => T(ph),
      setPlayhead(x) { ph = x; },
      setPlayerPosition(ticks) { ph = Number(ticks) / TPS; return true; },
      getSelection() { const out = []; for (const tr of [...video, ...audio]) { for (const c of tr.clips) { if (c.selected) { out.push(c); } } } return give(out); }
    };
    push(sequences, s); sequences.numSequences = sequences.length;
    return s;
  }
  const seq = newSeq('Sequence 01', (o.markers || []).map((x) => ({ start: T(x) })));
  seq.setPlayhead(o.playhead || 0);
  const video = seq.videoTracks, audio = seq.audioTracks;
  project.sequences = sequences;
  // the check's sequences: one clip of the item each
  project.createNewSequenceFromClips = (name, items) => {
    const s = newSeq(name, []);
    let t = 0;
    for (const it of items) { const d = (tickOf(it.getOutPoint()) - tickOf(it.getInPoint())) / TPS; s.videoTracks[0].add(new Clip({ name: it.name, start: t, dur: d, projectItem: it })); t += d; }
    return s;
  };
  project.deleteSequence = (s) => { const i = sequences.indexOf(s); if (i < 0) { return false; } sequences.splice(i, 1); sequences.numItems = sequences.numSequences = sequences.length; return true; };
  project.activeSequence = o.noSequence ? null : seq;
  project.openSequence = (id) => { const s = sequences.find((x) => x.sequenceID === id); if (s) { project.activeSequence = s; } return !!s; };
  // Premiere Pro keeping the sequence it has open, whatever the script asks
  if (o.stickyActive) { const cur = project.activeSequence; Object.defineProperty(project, 'activeSequence', { get: () => cur, set: () => {} }); }
  class Folder {
    constructor(p) { this.fsName = String(p).replace(/\\/g, '/'); this.name = this.fsName.split('/').pop(); }
    get exists() { return dirs.has(this.fsName) || (fs.existsSync(this.fsName) && fs.statSync(this.fsName).isDirectory()); }
    get parent() { return new Folder(this.fsName.replace(/\/[^/]*$/, '') || '/'); }
    create() { dirs.add(this.fsName); return true; }
    getFiles(mask) {
      const ext = mask ? String(mask).replace(/^\*/, '').toLowerCase() : '';
      return [...files.keys()].filter((k) => k.replace(/\/[^/]*$/, '') === this.fsName && k.toLowerCase().endsWith(ext)).map((k) => new File(k));
    }
  }
  Folder.myDocuments = new Folder('/mock/Documents');
  class File {
    constructor(p) { this.fsName = String(p).replace(/\\/g, '/'); this.name = this.fsName.split('/').pop(); this.encoding = 'UTF-8'; this.buf = null; }
    get exists() { return files.has(this.fsName) || (fs.existsSync(this.fsName) && fs.statSync(this.fsName).isFile()); }
    get parent() { return new Folder(this.fsName.replace(/\/[^/]*$/, '') || '/'); }
    get displayName() { return this.name; }
    open(m) { this.buf = m === 'a' && files.has(this.fsName) ? files.get(this.fsName) : ''; return true; }
    write(s) { this.buf += s; return true; }
    writeln(s) { this.buf += s + '\n'; return true; }
    close() { if (this.buf !== null) { files.set(this.fsName, this.buf); } return true; }
  }
  // Premiere Pro's QE: the frame at the playhead saved as a picture (here a line of text)
  const qe = { project: { getActiveSequence() {
    const s = project.activeSequence;
    return { name: s.name, CTI: { timecode: String(s.getPlayerPosition().seconds) }, exportFramePNG(tc, p) { files.set(String(p).replace(/\\/g, '/') + '.png', 'PNG ' + tc); return true; } };
  } } };
  const ctx = vm.createContext({ app: { project, version: '25.1.0', enableQE() { return true; } }, qe, Time, File, Folder, ProjectItemType: { CLIP: 1, BIN: 2, ROOT: 3, FILE: 4 } });
  vm.runInContext(ES3_ONLY, ctx);
  OUT = vm.runInContext('(function (a) { var o = [], i; for (i = 0; i < a.length; i++) { o.push(a[i]); } return o; })', ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'extension', 'jsx', 'ppro.jsx'), 'utf8'), ctx, { filename: 'ppro.jsx' });
  const raw = (fn, ...a) => ctx.SaaSFlowPP[fn](...a);
  const call = (fn, ...a) => JSON.parse(raw(fn, ...a));
  return { ctx, raw, call, seq, project, root: rootItem, imports, files, video, audio, sequences };
}
