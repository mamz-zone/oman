/**
 * In-memory After Effects. Indices count from 1 and shift when layers come and
 * go, removed objects throw, edits need an open undo group, imports need
 * ImportOptions, and frames are written later, in two parts, like the real one.
 */
import { deflateSync } from "node:zlib";
import { decodeWav } from "../src/core/wav.js";
import { createHost } from "./mock-host.mjs";

/** PNG with the Paeth filter, as real encoders use it. */
export function encodePng({ width, height, rgb, alpha = null }, { colour = 2, depth = 8 } = {}) {
  const size = depth / 8, n = colour === 6 ? 4 : 3, step = n * size, row = width * step, raw = Buffer.alloc((row + 1) * height), lines = [];
  for (let y = 0; y < height; y++) {
    const line = Buffer.alloc(row), up = lines[y - 1] || Buffer.alloc(row), filter = y % 5;
    for (let x = 0; x < width; x++) for (let c = 0; c < n; c++) line[(x * n + c) * size] = c === 3 ? (alpha ?? 255) : rgb(x, y)[c];
    lines.push(line);
    raw[y * (row + 1)] = filter;
    for (let i = 0; i < row; i++) {
      const a = i >= step ? line[i - step] : 0, b = up[i], c = i >= step ? up[i - step] : 0, p = a + b - c, [pa, pb, pc] = [a, b, c].map((v) => Math.abs(p - v));
      raw[y * (row + 1) + 1 + i] = line[i] - [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
  }
  const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32BE(data.length); h.write(type, 4, "latin1"); return Buffer.concat([h, data, Buffer.alloc(4)]); }, head = Buffer.alloc(13);
  head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = depth; head[9] = colour;
  const packed = deflateSync(raw), half = packed.length >> 1;
  return new Uint8Array(Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head), chunk("IDAT", packed.subarray(0, half)), chunk("IDAT", packed.subarray(half)), chunk("IEND", Buffer.alloc(0))]));
}

/** @param {{pixel:(frame:number,u:number,v:number)=>number[]}} o picture of the composition; u and v run 0-1 */
export function createAe({ pixel, fps = 25, duration = 12, width = 1920, height = 1080, layers = [], ignoresResolution = false, workArea = null, fullPath = true, windows = false, delay = 1, later = (work, ms) => setTimeout(work, ms), asFile = (path) => path, pathOf = (file) => { if (typeof file !== "string") throw new Error("Expected a path"); return file; }, ...rest }) {
  const base = createHost({ frameFile: async () => new Uint8Array(), windows }), { sep } = base, files = rest.disk || base.files, home = rest.home || base.home, log = { undo: [], frames: [], openGroups: 0, maxItems: 0 };
  const edit = () => { if (!log.openGroups) throw new Error("Changed the project outside an undo group"); };
  let ids = 1;
  const items = [];
  const guard = (o) => new Proxy(o, {
    get(t, k) { if (t.gone && k !== "gone") throw new Error("Object is invalid"); return t[k]; },
    set(t, k, v) { if (t.gone) throw new Error("Object is invalid"); if (!["time", "index", "gone", "selected"].includes(k)) edit(); if (t.locked && k !== "locked") throw new Error("Layer is locked"); if (t[`set_${k}`]) t[`set_${k}`](v); else t[k] = v; return true; },
  });
  const property = (matchName, value) => {
    const p = { matchName, value, keys: [], get numKeys() { return p.keys.length; }, keyTime: (i) => p.keys[i - 1].time, keyValue: (i) => p.keys[i - 1].value, removeKey(i) { edit(); if (!p.keys[i - 1]) throw new Error("Key index out of range"); p.keys.splice(i - 1, 1); }, setValue(v) { edit(); p.value = v; },
      valueAtTime(t) { const b = p.keys.findIndex((k) => k.time >= t); if (!p.keys.length) return p.value; if (b <= 0) return (b ? p.keys[p.keys.length - 1] : p.keys[0]).value; const x = p.keys[b - 1], y = p.keys[b], w = (t - x.time) / (y.time - x.time); return Array.isArray(x.value) || typeof x.value === "object" ? Array.from(x.value, (v, i) => v + (y.value[i] - v) * w) : x.value + (y.value - x.value) * w; },
      nearestKeyIndex: (t) => 1 + p.keys.reduce((b, k, i) => (Math.abs(k.time - t) < Math.abs(p.keys[b].time - t) ? i : b), 0),
      setValueAtTime(time, v) { edit(); if (Array.isArray(value) && (!Array.isArray(v) || v.length !== value.length || ![...v].every(Number.isFinite))) throw new Error("Value does not match"); p.keys = [...p.keys.filter((k) => Math.abs(k.time - time) > 1e-6), { time, value: v }].sort((a, b) => a.time - b.time); } };
    return p;
  };
  const group = (matchName, list) => ({ matchName, numProperties: list.length, property: (k) => (typeof k === "number" ? list[k - 1] : list.find((p) => p.matchName === k)) || null });

  function makeComp(name, w, h, aspect, length, rate) {
    const stack = [], renumber = () => stack.forEach((l, i) => (l.index = i + 1));
    const move = (l, to) => { edit(); stack.splice(stack.indexOf(l), 1); stack.splice(to(), 0, l); renumber(); };
    const comp = guard({
      id: ids++, name, width: w, height: h, pixelAspect: aspect, duration: length, frameRate: rate, time: 0, workAreaStart: 0, workAreaDuration: length, hasVideo: true, hasAudio: true, parentFolder: null, resolutionFactor: [1, 1],
      markerProperty: property("ADBE Marker", null), get numLayers() { return stack.length; }, get selectedLayers() { return stack.filter((l) => l.selected); },
      layer: (i) => { if (!stack[i - 1]) throw new Error("Layer index out of range"); return stack[i - 1]; },
      layers: { add(source, o = {}) {
        edit();
        const seconds = source.duration || 0, layer = guard({
          index: 1, name: source.name, source, enabled: true, hasVideo: source.hasVideo, hasAudio: source.hasAudio, audioEnabled: true, stretch: 100, startTime: comp.time, inPoint: comp.time, outPoint: comp.time + seconds, comment: "", locked: false, selected: true,
          set_startTime(v) { const d = v - this.startTime; this.startTime = v; this.inPoint += d; this.outPoint += d; },
          property: (k) => ({ "ADBE Transform Group": layer.transform, "ADBE Effect Parade": layer.effects, "ADBE Audio Group": source.hasAudio && layer.audio })[k] || null,
          transform: group("ADBE Transform Group", [property("ADBE Opacity", 100), property("ADBE Position", [w / 2, h / 2]), property("ADBE Scale", [100, 100]), property("ADBE Rotate Z", 0)]), effects: group("ADBE Effect Parade", []), audio: group("ADBE Audio Group", [property("ADBE Audio Levels", [0, 0])]),
          remove() { edit(); if (layer.locked) throw new Error("Layer is locked"); stack.splice(stack.indexOf(layer), 1); layer.gone = true; renumber(); },
          moveToEnd: () => move(layer, () => stack.length), moveBefore: (other) => move(layer, () => stack.indexOf(other)), ...o,
        });
        stack.unshift(layer); renumber();
        return layer;
      } },
      remove() { edit(); items.splice(items.indexOf(comp), 1); comp.gone = true; },
      saveFrameToPng(time, path) {
        path = pathOf(path);
        const factor = ignoresResolution ? 1 : comp.resolutionFactor[0], frame = Math.floor(time * rate + 1e-6), pw = Math.ceil(w / factor), ph = Math.ceil(h / factor);
        const show = pw > 700 ? () => [0, 0, 0] : (x, y) => pixel(frame, (x + 0.5) / pw, (y + 0.5) / ph), bytes = encodePng({ width: pw, height: ph, rgb: show });
        log.frames.push(pw);
        later(() => { files.set(path, bytes.subarray(0, bytes.length >> 1)); setTimeout(() => files.set(path, bytes), delay); }, delay);
        return { wait() {} };
      },
    });
    stack.comp = comp;
    items.push(comp);
    log.maxItems = Math.max(log.maxItems, items.length);
    return comp;
  }
  class ImportOptions { constructor(file) { this.file = file; } }
  class MarkerValue { constructor(comment) { this.comment = comment; } }
  const folder = (name) => { const f = guard({ id: ids++, name, get numItems() { return items.filter((i) => i.parentFolder === f).length; }, remove() { for (const i of items.filter((x) => x.parentFolder === f)) i.remove(); items.splice(items.indexOf(f), 1); } }); items.push(f); return f; };
  const project = {
    file: fullPath ? asFile(`${home}${sep}Movies${sep}film.aep`) : null, activeItem: null, get numItems() { return items.length; },
    item: (i) => { if (!items[i - 1]) throw new Error("Item index out of range"); return items[i - 1]; },
    items: { addFolder: (n) => (edit(), folder(n)), addComp: (...a) => (edit(), makeComp(...a)) },
    importFile(o) {
      edit();
      if (!(o instanceof ImportOptions)) throw new Error("ImportOptions expected");
      const path = pathOf(o.file), audio = decodeWav(files.get(path)), item = guard({ id: ids++, name: path.split(sep).pop(), file: o.file, duration: audio.channels[0].length / audio.sampleRate, hasAudio: true, hasVideo: false, parentFolder: null, get usedIn() { return items.filter((c) => c.layers && Array.from({ length: c.numLayers }, (_, i) => c.layer(i + 1)).some((l) => l.source === item)); }, remove() { edit(); items.splice(items.indexOf(item), 1); item.gone = true; } });
      items.push(item);
      return item;
    },
  };
  const app = { version: "27.1x12", project, beginUndoGroup(n) { log.openGroups++; log.undo.push(n); }, endUndoGroup() { log.openGroups--; } };
  files.set(`${home}${sep}Movies${sep}film.aep`, new Uint8Array(1));
  log.openGroups++;
  const comp = makeComp("Wedding", width, height, 1, duration, fps);
  for (const l of [...layers].reverse()) {
    const source = l.comp ? l.comp(makeComp) : { id: ids++, name: l.name, file: asFile(l.file || `${home}${sep}Movies${sep}${l.name}`), duration: 100, hasVideo: !l.audio, hasAudio: !!l.audio, frameRate: fps }, layer = comp.layers.add(source, { selected: false });
    layer.startTime = l.start - (l.offset || 0);
    layer.inPoint = l.start;
    layer.outPoint = l.end;
    if (l.opacity) for (const [t, v] of l.opacity) layer.property("ADBE Transform Group").property("ADBE Opacity").setValueAtTime(t, v);
  }
  if (workArea) [comp.workAreaStart, comp.workAreaDuration] = [workArea[0], workArea[1] - workArea[0]];
  log.openGroups--;
  project.activeItem = comp;
  return { ...base, files, home, pathOf, modules: { ...base.modules, premierepro: undefined, aftereffects: { app, ImportOptions, MarkerValue, ...rest.module }, uxp: { ...base.modules.uxp, host: { name: "aftereffects", version: "27.1.0" } } }, app, comp, items, ImportOptions, MarkerValue, ae: log, layers: () => Array.from({ length: comp.numLayers }, (_, i) => comp.layer(i + 1)) };
}
