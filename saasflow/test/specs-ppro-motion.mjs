// Premiere Pro: the motion tools and the Premiere Pro check, jsx/ppro.jsx on the stand-in Premiere Pro (test/mockppro.mjs)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createPP, Clip, TPS, ES3_ONLY } from './mockppro.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BY_FILE_CTX = {};
// the panel's bridge (js/cep.js) in Premiere Pro, on a stand-in ExtendScript engine: a vm where the code the
// panel sends runs, with $.global and $.evalFile
async function bridge(o = {}) {
  const codes = [], es = vm.createContext({});
  vm.runInContext(ES3_ONLY, es);
  BY_FILE_CTX.es = es;
  es.$ = { global: es, evalFile: o.evalFile || ((f) => { throw new Error('evalFile ' + f); }) };
  es.File = (p) => String(p);
  const src = o.src !== undefined ? o.src : fs.readFileSync(path.join(ROOT, 'extension', 'jsx', 'ppro.jsx'), 'utf8');
  const win = { location: { search: '' },
    cep: { fs: { readFile: (p) => (p === '/ext/jsx/ppro.jsx' && !o.noRead ? { err: 0, data: src } : { err: 3 }) } },
    __adobe_cep__: {
      getHostEnvironment: () => JSON.stringify({ appName: 'PPRO' }),
      evalScript: (code, cb) => { codes.push(code); let r; try { r = String(vm.runInContext(code, es)); } catch (e) { r = 'EvalScript error.'; } setTimeout(() => cb(r), 0); },
      getSystemPath: () => 'file:///ext' } };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'extension', 'js', 'cep.js'), 'utf8'), vm.createContext({ window: win, setTimeout, console }));
  const r = await win.SF.host.call('version'), r2 = await win.SF.host.call('state');
  return { codes, r, r2, app: win.SF.host.app, es };
}
const run = (o) => bridge(o).catch((e) => ({ err: String((e && e.stack) || e) }));
const BRIDGE = await run();
// $.evalFile running the file inside a function: only $.global gets SaaSFlowPP out
const BY_FILE = await run({ noRead: true, evalFile: (f) => vm.runInContext('(function () {' + fs.readFileSync(path.join(ROOT, 'extension', 'jsx', 'ppro.jsx'), 'utf8') + '\n})()', BY_FILE_CTX.es) });
const BROKEN = await run({ src: 'throw new Error("boom")' });

export const PP_MOTION = ['pulse', 'swing', 'spin', 'blink', 'jelly', 'shake', 'bounce', 'autoInOut', 'float', 'uiSequence', 'camShake', 'handheld',
  'earthquake', 'impactShake', 'smartZoom', 'kenBurns'];
export const PP_KEYS = ['overshoot', 'bounceKeys', 'springKeys', 'reverseKeys', 'stopMotion', 'loop'];

export function registerPproMotion({ test, check, root }) {
  const NAMES = ['Opacity', 'Position', 'Scale', 'Scale Width', 'Uniform Scale', 'Rotation'];
  // a clip of 4 seconds, selected; with keys: a move from the left and a 45 degree turn, from 0.5s to 1.5s
  function setup(keys, o = {}) {
    const P = createPP({ fps: 30 });
    const ip = o.inPoint || 0;
    const c = P.video[0].add(new Clip({ name: 'Card', start: o.start || 0, dur: 4, inPoint: ip, selected: true }));
    if (keys) {
      c.param('Position').key(ip + 0.5, [0.25, 0.5]).key(ip + 1.5, [0.5, 0.5]);
      c.param('Rotation').key(ip + 0.5, 0).key(ip + 1.5, 45);
    }
    return { P, c };
  }
  const snap = (c) => JSON.stringify(NAMES.map((n) => { const p = c.param(n); return [p.isTimeVarying(), p.keys ? p.table() : null, p.value]; }));
  const finite = (c) => NAMES.every((n) => { const p = c.param(n); return !p.keys || p.table().every(([, v]) => [].concat(v).every((x) => Number.isFinite(x))); });
  const nkeys = (c) => NAMES.reduce((s, n) => s + (c.param(n).keys ? c.param(n).keys.size : 0), 0);
  const at = (p, s) => p.at(Math.round(s * TPS));
  const xs = (p, a, b) => p.table().filter(([k]) => k > a * TPS + 1 && k <= b * TPS).map(([, v]) => v[0]);

  test('ppro: in Premiere Pro the panel talks to SaaSFlowPP, which the After Effects script cannot replace', () => {
    check(!BRIDGE.err && BRIDGE.app === 'PPRO' && BRIDGE.r && BRIDGE.r.ok && BRIDGE.r.app === 'PPRO' && BRIDGE.r2 && BRIDGE.r2.ok, () => BRIDGE.err || JSON.stringify([BRIDGE.r, BRIDGE.r2]));
    const calls = (BRIDGE.codes || []).filter((c) => /SaaSFlow/.test(c) && !/^try \{ eval\(/.test(c));
    check(calls.length >= 5 && calls.every((c) => /SaaSFlowPP\b/.test(c) && !/SaaSFlow\./.test(c)), () => calls.join('\n'));
    // the script goes over as code (once), not through $.evalFile
    check((BRIDGE.codes || []).filter((c) => /^try \{ eval\(/.test(c)).length === 1 && !(BRIDGE.codes || []).some((c) => /^try \{ \$\.evalFile/.test(c)) && typeof BRIDGE.es.SaaSFlowPP === 'object', 'Premiere Pro script not sent as code');
    check(!BY_FILE.err && BY_FILE.r && BY_FILE.r.ok && BY_FILE.r.app === 'PPRO', () => 'through $.evalFile: ' + (BY_FILE.err || JSON.stringify(BY_FILE.r)));
    check(BROKEN.r && BROKEN.r.code === 'noHost' && /boom/.test(BROKEN.r.msg) && /evalFile/.test(BROKEN.r.msg), () => 'why it failed: ' + JSON.stringify(BROKEN.r));
    check(/^var SaaSFlowPP = \(function/m.test(fs.readFileSync(path.join(ROOT, 'extension', 'jsx', 'ppro.jsx'), 'utf8')), 'ppro.jsx does not define SaaSFlowPP');
    check(!/SaaSFlowPP/.test(fs.readFileSync(path.join(ROOT, 'extension', 'jsx', 'host.jsx'), 'utf8')), 'host.jsx names SaaSFlowPP');
  });

  // ExtendScript reads ES3, where float, int, class and the like are reserved even as names of keys
  test('ppro: the host scripts are ES3, reserved words included, as ExtendScript reads them', () => {
    let acorn = null;
    try { acorn = createRequire(import.meta.url)('acorn'); } catch (e) { acorn = null; }
    if (!check(acorn, 'acorn is missing (npm install)')) { return; }
    for (const f of ['ppro.jsx', 'host.jsx']) {
      try { acorn.parse(fs.readFileSync(path.join(ROOT, 'extension', 'jsx', f), 'utf8'), { ecmaVersion: 3, allowReserved: 'never' }); } catch (e) { check(false, f + ' is not ES3: ' + e.message); }
    }
  });

  test('ppro: every motion tool writes its keys, the same again, and Remove puts the clip back', () => {
    for (const id of PP_MOTION.concat(PP_KEYS)) {
      const { P, c } = setup(PP_KEYS.includes(id), { start: 2, inPoint: 1 });
      const orig = snap(c), k0 = nkeys(c);
      let r = P.call('apply', id, '{}');
      if (!check(r.ok && r.n === 1 && r.msgKey === 'pp.baked' && r.keys > 0, () => id + ': ' + JSON.stringify(r))) { continue; }
      check(finite(c), () => id + ': a value that is not a number');
      check(snap(c) !== orig && (nkeys(c) > k0 || id === 'reverseKeys'), () => id + ': nothing changed');
      const ks = NAMES.flatMap((n) => (c.param(n).keys ? c.param(n).ticks() : []));
      check(ks.every((k) => k >= TPS - 1 && k <= 5 * TPS + 1), () => id + ': keys outside the clip');
      const once = snap(c);
      r = P.call('apply', id, '{}');
      check(r.ok && snap(c) === once, () => id + ': applying again piles on');
      r = P.call('remove', id);
      check(r.ok && r.n === 1 && snap(c) === orig, () => id + ': Remove did not put the clip back ' + JSON.stringify(r));
      r = P.call('remove', id);
      check(!r.ok && r.code === 'noRig', () => id + ': remove twice ' + JSON.stringify(r));
    }
  });

  test('ppro: the motion tools move the clip the way they say', () => {
    let { P, c } = setup(false);
    P.call('apply', 'pulse', '{}');
    check(Math.abs(at(c.param('Scale'), 0.6) - 108) < 1e-6 && Math.abs(at(c.param('Scale'), 0) - 100) < 1e-6, () => 'pulse ' + at(c.param('Scale'), 0.6));
    ({ P, c } = setup(false)); P.call('apply', 'spin', '{}');
    check(Math.abs(at(c.param('Rotation'), 1) - 180) < 1e-6, () => 'spin ' + at(c.param('Rotation'), 1));
    ({ P, c } = setup(false)); P.call('apply', 'blink', '{}');
    check(at(c.param('Opacity'), 0.1) === 100 && at(c.param('Opacity'), 0.3) === 0, 'blink');
    // Swing turns about the top: the top middle of the frame stays where it is
    ({ P, c } = setup(false)); P.call('apply', 'swing', '{}');
    let r = at(c.param('Rotation'), 0.4) * Math.PI / 180, pos = at(c.param('Position'), 0.4);
    check(Math.abs(r * 180 / Math.PI - 14) < 1e-6 && Math.hypot(pos[0] * 1920 + Math.sin(r) * 540 - 960, pos[1] * 1080 - Math.cos(r) * 540) < 0.5, () => 'swing pivot ' + pos);
    // Jelly: width and height apart, Uniform Scale off while it is on, and back after Remove
    ({ P, c } = setup(false)); P.call('apply', 'jelly', '{}');
    const w = 18 * Math.exp(-0.25);
    check(c.param('Uniform Scale').value === false && Math.abs(at(c.param('Scale Width'), 0.1) - 100 - w) < 1e-6 && Math.abs(at(c.param('Scale'), 0.1) - 100 + w) < 1e-6, 'jelly');
    P.call('remove', 'jelly');
    check(c.param('Uniform Scale').value === true, 'jelly: Uniform Scale not back on');
    ({ P, c } = setup(false)); P.call('apply', 'autoInOut', '{}');
    check(at(c.param('Opacity'), 0) === 0 && Math.abs(at(c.param('Position'), 0)[1] - (0.5 + 80 / 1080)) < 1e-9 && at(c.param('Opacity'), 2) === 100 && at(c.param('Opacity'), 4 - 1 / 30) < 25, 'auto in and out');
    // Smart Zoom brings the focus to the middle
    ({ P, c } = setup(false)); P.call('apply', 'smartZoom', JSON.stringify({ focus: [480, 270] }));
    pos = at(c.param('Position'), 1.2);
    check(Math.abs(at(c.param('Scale'), 1.2) - 180) < 1e-6 && Math.abs(pos[0] * 1920 + 1.8 * (480 - 960) - 960) < 0.5 && Math.abs(pos[1] * 1080 + 1.8 * (270 - 540) - 540) < 0.5, () => 'smart zoom ' + pos);
    // UI Sequence: the second clip starts a stagger later
    ({ P, c } = setup(false));
    const c2 = P.video[1].add(new Clip({ name: 'B', start: 1, dur: 3, selected: true }));
    P.call('apply', 'uiSequence', '{}');
    check(at(c.param('Opacity'), 1 / 30) > 10 && at(c2.param('Opacity'), 1 / 30) === 0, 'ui sequence stagger');
    // the key tools
    ({ P, c } = setup(true)); P.call('apply', 'reverseKeys', '{}');
    check(JSON.stringify(c.param('Position').table().map(([, v]) => v)) === '[[0.5,0.5],[0.25,0.5]]' && at(c.param('Rotation'), 0.5) === 45, 'reverse keys');
    ({ P, c } = setup(true)); P.call('apply', 'loop', '{}');
    check(Math.abs(at(c.param('Position'), 2)[0] - 0.375) < 1e-9 && Math.abs(at(c.param('Rotation'), 2) - 22.5) < 1e-9, () => 'loop ' + at(c.param('Position'), 2));
    check(c.param('Position').ticks().every((k) => k <= 0.5 * TPS || k >= 1.5 * TPS), 'loop wrote keys between the keys');
    ({ P, c } = setup(true)); P.call('apply', 'loop', JSON.stringify({ type: 'pingpong' }));
    check(Math.abs(at(c.param('Position'), 2)[0] - 0.375) < 1e-9 && Math.abs(at(c.param('Position'), 2.5)[0] - 0.25) < 1e-9, 'loop ping-pong');
    ({ P, c } = setup(true)); P.call('apply', 'overshoot', '{}');
    let v = xs(c.param('Position'), 1.5, 4);
    check(Math.max(...v) > 0.503 && Math.max(...v) < 0.52 && Math.abs(v[v.length - 1] - 0.5) < 1e-4, () => 'overshoot ' + Math.max(...v));
    ({ P, c } = setup(true)); P.call('apply', 'bounceKeys', '{}');
    v = xs(c.param('Position'), 1.5, 4);
    check(Math.min(...v) < 0.495 && Math.min(...v) > 0.48 && Math.max(...v) <= 0.5 + 1e-9, () => 'bounce keys ' + Math.min(...v));
    ({ P, c } = setup(true)); P.call('apply', 'springKeys', '{}');
    v = xs(c.param('Position'), 1.5, 4);
    check(Math.max(...v) > 0.502 && Math.abs(v[v.length - 1] - 0.5) < 0.002, () => 'spring ' + Math.max(...v));
    ({ P, c } = setup(true)); P.call('apply', 'stopMotion', '{}');
    v = xs(c.param('Position'), 0.5, 1.5);
    check(v.length >= 29 && new Set(v).size <= 9, () => 'stop motion: ' + new Set(v).size + ' steps in ' + v.length + ' frames');
    ({ P, c } = setup(true)); r = P.call('apply', 'bounce', JSON.stringify({ mode: 'keys' }));
    check(r.ok && Math.min(...xs(c.param('Position'), 1.5, 4)) < 0.5, () => 'bounce on keys ' + JSON.stringify(r));
    // what the panel is told
    ({ P, c } = setup(false));
    check(P.call('apply', 'overshoot', '{}').code === 'noKeys', 'no keys');
    c.selected = false;
    check(P.call('apply', 'pulse', '{}').code === 'noSel' && P.call('remove', 'pulse').code === 'noRig', 'nothing selected');
  });

  test('ppro: the check works only on its own sequence, even when Premiere Pro keeps another one open', () => {
    const P = createPP({ fps: 30, durations: { 'check-card.png': 5 }, stickyActive: true });
    const mine = P.video[0].add(new Clip({ name: 'Mine', start: 0, dur: 4, selected: true }));
    let r = P.call('check', JSON.stringify({ op: 'start', ext: path.join(root, 'extension') }));
    const x = P.call('check', JSON.stringify({ op: 'case', run: r.run, id: 'pulse', n: 0, need: 'layer', name: 'Pulse' }));
    check(x.status === 'ok' && /scale \d+ keys/.test(x.lines[0]), () => JSON.stringify(x));
    check(!mine.param('Scale').isTimeVarying() && !mine.param('Position').isTimeVarying(), 'the check changed a clip of the open sequence');
    const f = P.call('check', JSON.stringify({ op: 'finish', run: r.run, lines: [] }));
    check(f.ok && /\[000 pulse\] Pulse \| pictures 0 \(another sequence is open in Premiere Pro: /.test(f.guard), () => JSON.stringify(f));
    r = P.call('apply', 'pulse', '{}');
    check(r.ok && mine.param('Scale').isTimeVarying(), () => 'the tools after the check: ' + JSON.stringify(r));
  });

  test('ppro: the Premiere Pro check runs each tool in its own sequence and writes its report', () => {
    const P = createPP({ fps: 30, durations: { 'check-card.png': 5 } });
    let r = P.call('check', JSON.stringify({ op: 'start', scope: 'all', count: 4, ext: path.join(root, 'extension') }));
    if (!check(r.ok && /^\/mock\/Documents\/SaaSFlow Premiere Check\/\d{4}-/.test(r.run.dir) && /Premiere Pro self check 1/.test(r.lines[0]) && P.imports.length === 1, () => JSON.stringify(r))) { return; }
    const run = r.run;
    // the pictures of a case come with the next step: Premiere Pro shows a new sequence once the script hands back
    const shot = (line, n, id, at) => check(new RegExp('^\\[' + n + ' ' + id + '\\] .* \\| pictures 3 at ' + at + ', 3 on disk$').test(line || ''), () => 'pictures ' + n + ' ' + line);
    [['plain', 'layer'], ['pulse', 'layer'], ['overshoot', 'keys'], ['soundLibrary', 'comp'], ['selfCheck', 'none']].forEach(([id, need], i) => {
      const x = P.call('check', JSON.stringify({ op: 'case', run, id, n: i, need, sec: 'x', name: id, p: null }));
      const own = x.lines[x.lines.length - 1];
      if (i === 1) { shot(x.lines[0], '000', 'plain', '0.3s, 1s, 1.8s'); }
      if (i === 2) { shot(x.lines[0], '001', 'pulse', '0.3s, 1s, 1.8s'); }
      if (i === 3) { shot(x.lines[0], '002', 'overshoot', '1.2s, 1.7s, 2.1s'); }
      if (i === 4) { check(x.lines.length === 1, () => 'a sound has no pictures ' + JSON.stringify(x)); }
      if (id === 'selfCheck') { check(x.status === 'ok' && /SKIPPED/.test(own), () => JSON.stringify(x)); return; }
      if (id === 'plain') { check(x.status === 'ok' && /\| OK \(the card, no tool\) \| no keys$/.test(own), () => JSON.stringify(x)); return; }
      check(x.status === 'ok' && / OK \|/.test(own), () => JSON.stringify(x));
      check(id === 'soundLibrary' ? /audio clips 1/.test(own) : /(scale|pos) \d+ keys/.test(own), () => own);
    });
    r = P.call('check', JSON.stringify({ op: 'finish', run, lines: ['summary'] }));
    const rep = P.files.get(run.dir + '/report.txt') || '';
    check(r.ok && rep.split('\n').filter(Boolean).length === 12 && /\npictures on disk: 9\nsummary\n$/.test(rep), () => rep);
    check([...P.files.keys()].filter((k) => k.endsWith('.png') && k.indexOf(run.dir) === 0).length === 9, 'the pictures in the check folder');
    check(P.sequences.numSequences === 5, () => 'sequences ' + P.sequences.numSequences);
    r = P.call('check', JSON.stringify({ op: 'clean' }));
    check(r.ok && r.n === 4 && P.sequences.numSequences === 1 && !P.root.children.some((b) => b.name === 'SaaSFlow Check'), () => JSON.stringify(r));
  });
}
