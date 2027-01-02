/**
 * In-memory stand-in for Premiere and UXP. It enforces the rules that break
 * plugins in the real host: actions only inside a locked transaction, a
 * selection only inside its callback, no index past "one new track", and
 * overwrite edits that really cut what is underneath.
 */
import { decodeWav } from "../src/core/wav.js";

const utf8 = (s) => (typeof TextEncoder === "undefined" ? Uint8Array.from(unescape(encodeURIComponent(s)), (c) => c.charCodeAt(0)) : new TextEncoder().encode(s));

export function createHost({ frameFile, fps = 25, duration = 12, windows = false, videoClips, audioTracks = 3, voice = null, videoTransitions = [], inOut = null, transcript = null, ...options }) {
  const sep = windows ? "\\" : "/", home = windows ? "C:\\Users\\me" : "/Users/me", files = new Map(), dirs = new Set();
  const log = { transactions: [], played: [], frames: 0, playhead: 0, clipboard: "", opened: [], sequences: [] };
  const norm = (p) => p.replace(/[\\/]+$/, "");
  const parent = (p) => norm(p).replace(/[\\/][^\\/]*$/, "");
  const addDir = (p) => { for (let d = norm(p); d && !dirs.has(d); d = parent(d)) { dirs.add(d); if (parent(d) === d || /^[A-Z]:$/.test(d)) break; } };
  [home, `${home}${sep}Movies`, `${home}${sep}Downloads`, `${home}${sep}data`, `${home}${sep}tmp`].forEach(addDir);
  const missing = (p) => Object.assign(new Error(`ENOENT: ${p}`), { code: "ENOENT" });

  const fs = {
    async lstat(p) { if (!files.has(norm(p)) && !dirs.has(norm(p))) throw missing(p); return { size: files.has(norm(p)) ? files.get(norm(p)).length : 0, isFile: () => files.has(norm(p)), isDirectory: () => dirs.has(norm(p)) }; },
    async readFile(p, o) { if (!files.has(p)) throw missing(p); const b = files.get(p); return o && o.encoding ? (typeof TextDecoder === "undefined" ? new globalThis.TextDecoder2() : new TextDecoder()).decode(b) : b.slice().buffer; },
    async writeFile(p, d) { if (!dirs.has(parent(p))) throw missing(parent(p)); files.set(p, typeof d === "string" ? utf8(d) : new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0))); return 0; },
    async mkdir(p) { if (dirs.has(norm(p))) throw new Error("EEXIST"); if (!dirs.has(parent(p))) throw missing(parent(p)); dirs.add(norm(p)); return 0; },
    async unlink(p) { if (!files.delete(p)) throw missing(p); return 0; },
    async readdir(p) { if (!dirs.has(norm(p))) throw missing(p); const base = norm(p) + sep; return [...files.keys(), ...dirs].filter((f) => f.startsWith(base) && !f.slice(base.length).includes(sep)).map((f) => f.slice(base.length)); },
  };

  class Tick { constructor(s) { this.seconds = s; } }
  const tick = (s) => new Tick(s);
  let locked = false, inTransaction = false, selectionOpen = false, busyExport = false;
  const action = (run) => { if (!locked || !inTransaction) throw new Error("Action created outside a locked transaction"); return { run }; };

  class Item {
    constructor(o) { Object.assign(this, { inPoint: 0, selected: false, speed: 1 }, o); }
    async getName() { return this.name; } async getStartTime() { return tick(this.start); } async getEndTime() { return tick(this.end); }
    async getInPoint() { return tick(this.inPoint); } async getSpeed() { return this.speed; } async getIsSelected() { return this.selected; }
    async getProjectItem() { return this.source; }
    createSetEndAction(t) { return action(() => { if (!options.noStretch) this.end = Math.min(Math.round(t.seconds * (this.fps || fps)) / (this.fps || fps), this.start + (this.source.duration || 1e9) - this.inPoint); }); }
    async getComponentChain() {
      if (!this.volume) {
        const item = this, param = (displayName, start) => {
          const p = { displayName, value: start, keys: [], varying: false, async getStartValue() { return { value: { value: p.value } }; }, async areKeyframesSupported() { return typeof p.value === "number"; }, isTimeVarying: () => p.varying, getKeyframeListAsTickTimes: () => p.keys.map((k) => tick(k.time)),
            createKeyframe: (v) => ({ value: { value: v }, position: tick(0) }), getValueAtTime: async (time) => { const ks = p.keys, t = time.seconds; if (!ks.length) return { value: p.value }; const b = ks.findIndex((k) => k.time >= t); if (b <= 0) return { value: (b ? ks[ks.length - 1] : ks[0]).value }; const x = ks[b - 1], y = ks[b]; return { value: x.value + ((y.value - x.value) * (t - x.time)) / (y.time - x.time) }; }, createSetValueAction: (k) => { const v = k.value.value; return action(() => { p.value = v; }); }, createSetTimeVaryingAction: (v) => action(() => { p.varying = v; if (v && !p.keys.length && !options.lateKeys) p.keys = []; }),
            createAddKeyframeAction: (k) => { const time = k.position.seconds, value = k.value.value, before = p.varying; return action(() => { if (options.noFades) throw new Error("refused"); if (options.lateKeys && !before) return; p.keys = [...p.keys.filter((x) => Math.abs(x.time - time) > 1e-6), { time, value }].sort((a, b) => a.time - b.time); }); } };
          return p;
        }, component = (match, params) => ({ getMatchName: async () => match, getDisplayName: async () => "مستوى الصوت", getParamCount: () => params.length, getParam: (i) => params[i] });
        item.volume = [component("Internal Volume Stereo", [param("تجاوز", false), param("المستوى", 0.17782794)]), component("Internal Channel Volume Stereo", [param("Bypass", false), param("Left", 0.17782794)])];
      }
      return { getComponentCount: () => this.volume.length, getComponentAtIndex: (i) => this.volume[i] };
    }
    get levelKeys() { return this.volume ? this.volume[0].getParam(1).keys : []; }
  }
  const projectItem = (o) => ({ ...o, async getMediaFilePath() { return o.path; } });
  const bin = (name) => ({ name, isBin: true, items: [], async getItems() { return this.items.slice(); }, createBinAction(n) { return action(() => this.items.push(bin(n))); }, createRemoveItemAction(i) { return action(() => this.items.splice(this.items.indexOf(i), 1)); } });
  const root = bin("root");
  const makeTrack = (i, kind, items = []) => ({
    name: `${kind} ${i + 1}`, items,
    getTrackItems(type) { return type === 1 ? this.items.slice() : (this.transitions || []).slice(); },
    createSetNameAction(n) { return action(() => (this.name = n)); },
  });
  const video = [makeTrack(0, "Video", (videoClips || [{ name: "Scene A.mp4", start: 0, end: 3 }, { name: "Scene B.mp4", start: 3, end: duration }]).map((c) => new Item(c)))];
  video[0].transitions = videoTransitions.map((t) => new Item(t));
  const audio = Array.from({ length: audioTracks }, (_, i) => makeTrack(i, "Audio"));
  if (voice) audio[0].items.push(new Item({ ...voice, source: projectItem({ name: voice.name, path: voice.path || `${home}${sep}Movies${sep}${voice.name}` }) }));
  const markers = [];

  function overwrite(source, at, index, audio, fps) {
    if (index > audio.length) throw new Error("Track index out of range");
    if (index === audio.length) audio.push(makeTrack(index, "Audio"));
    // Observed in Premiere 27.0.1: starts move to the nearest frame and ends are cut to whole frames.
    const track = audio[index], start = Math.round(at.seconds * fps) / fps, end = start + Math.floor(source.duration * fps + 1e-6) / fps;
    track.items = track.items.flatMap((c) => {
      if (c.end <= start + 1e-6 || c.start >= end - 1e-6) return [c];
      const out = [];
      if (c.start < start) out.push(new Item({ ...c, end: start, selected: false }));
      if (c.end > end) out.push(new Item({ ...c, start: end, inPoint: c.inPoint + end - c.start }));
      return out;
    });
    track.items.push(new Item({ name: source.name, start, end, source, fps }));
    track.items.sort((a, b) => a.start - b.start);
  }

  const sequence = {
    name: "Ad final",
    async getSettings() { return { getVideoFrameRate: () => ({ value: fps }) }; },
    async getFrameSize() { return { width: 1920, height: 1080 }; },
    async getEndTime() { return tick(duration); },
    async getInPoint() { return tick(inOut ? inOut[0] : -400000); }, async getOutPoint() { return tick(inOut ? inOut[1] : -400000); },
    tracks: audio,
    async getVideoTrackCount() { return video.length; }, async getVideoTrack(i) { return video[i]; },
    async getAudioTrackCount() { return audio.length; }, async getAudioTrack(i) { return audio[i]; },
    guid: "seq-1",
    async getPlayerPosition() { return tick(log.playhead); }, async setPlayerPosition(t) { log.playhead = t.seconds; return true; },
  };
  let active = null;
  const project = {
    name: "ad", path: `${windows ? "\\\\?\\" : ""}${home}${sep}Movies${sep}ad.prproj`,
    async getActiveSequence() { return active || sequence; },
    async setActiveSequence(q) { active = q; return true; },
    async createSequenceFromMedia(name, items, target) {
      const tracks = [makeTrack(0, "Audio"), makeTrack(1, "Audio")], notes = [];
      tracks[0].items.push(new Item({ name: items[0].name, start: 0, end: items[0].duration, source: items[0] }));
      // Sound has no frame rate, so Premiere chooses one itself: 29.97 was seen while the user's sequence had 50.
      active = { name, tracks, notes, fps: 30000 / 1001, async getSettings() { return { getVideoFrameRate: () => ({ value: 30000 / 1001 }) }; }, async getAudioTrackCount() { return tracks.length; }, async getAudioTrack(i) { return tracks[i]; } };
      log.sequences.push(name);
      return active;
    },
    async deleteSequence(q) { log.sequences = log.sequences.filter((n) => n !== q.name); active = null; return true; }, async getRootItem() { return root; },
    lockedAccess(fn) { locked = true; try { fn(); } finally { locked = false; } },
    executeTransaction(fn, label) {
      if (!locked) throw new Error("executeTransaction outside lockedAccess");
      const actions = []; inTransaction = true;
      try { fn({ addAction: (a) => (actions.push(a), true) }); } finally { inTransaction = false; }
      actions.forEach((a) => a.run()); log.transactions.push(label);
      return true;
    },
    async importFiles(paths, suppress, target) {
      for (const p of paths) {
        const audio = decodeWav(files.get(p)); // throws when the file is missing or malformed
        (target || root).items.push(projectItem({ name: p.split(sep).pop(), path: p, duration: audio.channels[0].length / audio.sampleRate }));
      }
      return true;
    },
  };
  files.set(`${home}${sep}Movies${sep}ad.prproj`, utf8("x"));

  const premierepro = {
    Project: { getActiveProject: async () => project },
    TickTime: { createWithSeconds: tick, createWithFrameAndFrameRate: (n, rate) => tick(n / rate.value) },
    FolderItem: { cast: (i) => (i && i.isBin ? i : null) }, ClipProjectItem: { cast: (i) => (i && !i.isBin ? i : null) },
    Constants: { MediaType: { AUDIO: 3 } },
    Exporter: {
      async exportSequenceFrame(seq, time, name, folder, width) {
        if (busyExport) throw new Error("Parallel frame export"); busyExport = true;
        try {
          if (!folder.endsWith(sep)) throw new Error("Folder needs a trailing separator");
          // As on a real Mac: BMP is a Windows format, and the refusal is a bare text.
          if (!windows && /\.bmp$/i.test(name)) throw "Internal error : File Format is not supported";
          const frame = Math.floor(time.seconds * fps);
          files.set(folder + name + (options.doubleEnding ? name.slice(name.lastIndexOf(".")) : ""), new Uint8Array(await frameFile(frame, name.split(".").pop(), width))); log.frames++;
          return true;
        } finally { busyExport = false; }
      },
    },
    SequenceEditor: { getEditor: (q) => { const audio = q.tracks || sequence.tracks, rate = q.fps || fps; return {
      createOverwriteItemAction: (item, time, v, a) => action(() => overwrite(item, time, a, audio, rate)),
      createRemoveItemsAction: (selection) => { if (!selectionOpen) throw new Error("Selection used outside its callback"); const gone = new Set(selection.items); return action(() => audio.forEach((t) => (t.items = t.items.filter((i) => !gone.has(i))))); },
    }; } },
    TrackItemSelection: { createEmptySelection(fn) { selectionOpen = true; try { fn({ items: [], addItem(i) { this.items.push(i); return true; } }); } finally { selectionOpen = false; } return true; } },
    Markers: { getMarkers: async () => ({ getMarkers: () => markers.slice(), createAddMarkerAction: (name, type, time) => action(() => markers.push({ name, time: time.seconds, getName: () => name, getStart: () => tick(time.seconds) })), createRemoveMarkerAction: (m) => action(() => markers.splice(markers.indexOf(m), 1)) }) },
    SourceMonitor: { openFilePath: async (p) => (log.played.push(decodeWav(files.get(p))), true), play: async () => true, closeClip: async () => true },
    ...(transcript ? { Transcript: { hasTranscript: (i) => i.name === voice.name, exportToJSON: async () => JSON.stringify(transcript) } } : {}),
  };

  const secure = new Map();
  const uxp = {
    storage: {
      localFileSystem: { getDataFolder: async () => ({ nativePath: `${home}${sep}data` }), getTemporaryFolder: async () => ({ nativePath: `${home}${sep}tmp` }), getFileForOpening: async () => null, getFolder: async () => null },
      secureStorage: { async setItem(k, v) { secure.set(k, utf8(v)); }, async getItem(k) { if (!secure.has(k)) throw new Error("missing"); return secure.get(k); }, async removeItem(k) { secure.delete(k); } },
    },
    shell: { openExternal: async (u) => (log.opened.push(u), ""), openPath: async () => "" },
    host: { name: "premierepro", version: "27.0.0" }, versions: { uxp: "uxp-9.4", plugin: "1.1.0" },
    entrypoints: { setup() {} },
  };
  return { modules: { premierepro, uxp, fs, os: { platform: () => (windows ? "win32" : "darwin"), homedir: () => home } }, files, dirs, audio, video, markers, log, sequence, project, home, sep };
}
