import { LEVELS } from "../core/levels.js";
import { soundCap } from "../core/plan.js";
import { GOALS, SOUND_KINDS, TYPE_FIELDS, goalFor, TYPE_IDS, levelSettings, resolveDesign, typeSettings } from "../core/types.js";
import { COVERAGE, transitionMap } from "../core/transitions.js";
import { POWER } from "../core/loudness.js";
import { PRESET_IDS } from "../core/presets.js";
import { Session, estimateCredits, knownScan, removeEarlier, resetScan } from "../pipeline.js";
import { playPreview } from "../premiere/preview.js";
import { activeContext, movePlayhead } from "../premiere/timeline.js";
import { basename } from "../services/files.js";
import { copyText } from "../services/clipboard.js";
import { openClaudeApp } from "../services/claude-code.js";
import { sleep, uxp } from "../services/host.js";
import { chooseFile, chooseFolder, downloadsFolder, pickFromElevenLabs } from "../services/library.js";
import { canHear, state as hearingState } from "../services/hearing.js";
import { folderCounts, hearAll, heardCount, openSounds, understoodCount } from "../services/sound-index.js";
import { button, check, field, h, mount, press, segmented, select, slider, toggle } from "./dom.js";
import { COLORS, drawStrip } from "./draw.js";
import { createLoader } from "./loader.js";
import { enter, enterAll, unfold } from "./motion.js";
import { createProgress, stepsOf } from "../core/progress.js";
import { pan } from "./clip-tab.js";
import { db, errorText, rtl, sec, t } from "./i18n.js";

const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;

/** Little timeline drawing that shows what each level does. */
const LEVEL_ART = { simple: [0, 0, 6, 0, 0, 0, 0, 9, 0, 0, 0, 0], medium: [0, 8, 0, 5, 0, 12, 0, 6, 0, 10, 0, 7], pro: [5, 9, 6, 13, 7, 18, 10, 16, 8, 14, 6, 11] };
const MUSIC_ART = { simple: [], medium: Array(12).fill(5), pro: [2, 2, 3, 4, 6, 9, 10, 10, 8, 5, 3, 2] };
const art = (level) =>
  h("div", { class: "art" }, LEVEL_ART[level].map((v, i) => h("div", { class: "art-col" }, h("div", { class: "art-sfx", style: { height: `${v}px` } }), h("div", { class: "art-music", style: { height: `${MUSIC_ART[level][i] || 0}px` } }))));

export function studioTab(app) {
  const root = h("div", { class: "page" }), s = app.settings;
  const st = (app.studio = app.studio || { view: "setup", source: null, notes: "", voice: null, plan: null, session: null, info: null, open: null, stage: null });
  const set = (key) => (value) => { app.update({ [key]: value }); draw(); };
  let seen = null;
  /** The panel may have been left and opened again during a run: whoever draws, it is the page in front that changes. */
  const draw = () => st.draw();
  st.draw = () => {
    mount(root, ...[VIEWS[st.view]()].flat());
    if (seen && seen !== st.view) enterAll(root);
    seen = st.view;
  };

  /* ---------- setup ---------- */

  async function readSource() {
    const seen = await Session.inspect();
    const same = st.source && st.source.name === seen.timeline.name;
    st.source = seen.timeline;
    if (!same || !st.voice) st.voice = seen.voiceTracks;
    st.known = await knownScan(st.source, s);
    if (st.view === "setup") draw();
  }
  const inspect = () => app.guard(readSource);
  /** Another composition may have been opened since the panel was last used: never show the name of the old one. */
  const identity = ({ id, guid, name }) => `${id ?? guid ?? ""} ${name}`;
  let looked = 0;
  async function notice() {
    if (app.busy || st.view !== "setup" || !st.source || Date.now() - looked < 800) return;
    looked = Date.now();
    try {
      if (identity((await activeContext()).sequence) !== identity(st.source.sequence) && !app.busy && st.view === "setup") await readSource();
    } catch {
      // Nothing is open just now: the last one stays until there is another.
    }
  }

  /** The panel often opens before the project does: wait for a sequence instead of reporting an error. */
  async function waitForSequence() {
    while (root === st.root && !st.source) {
      if (!app.busy) {
        try {
          await readSource();
          return;
        } catch (error) {
          if (!["NO_PROJECT", "NO_SEQUENCE", "EMPTY_SEQUENCE"].includes(error.code)) return void app.guard(() => Promise.reject(error));
        }
      }
      await sleep(1500);
    }
  }

  const apply = (changes) => { app.update(changes); draw(); };
  /** Range and accuracy decide whether the saved reading of the picture still covers the run. */
  const setScan = (key) => async (value) => { app.update({ [key]: value }); st.known = st.source ? await knownScan(st.source, s) : null; draw(); };
  /** A kind of video brings its own controls, but not a change of what the user is making now. */
  const applyType = (changes) => apply({ ...changes, goal: changes.goal || (["music", "transitions"].includes(s.goal) ? s.goal : goalFor(changes.kinds)) });
  const chip = (label, on, onPress) => press({ class: `chip${on ? " on" : ""}`, "aria-pressed": String(on), onPress }, label);

  /** Keep the current controls and notes as a kind of video of the user's own. */
  function saveType(name) {
    if (!name) return;
    const own = s.customTypes.find((c) => c.id === s.type), id = `own-${Date.now().toString(36)}`;
    const entry = { id, name: name.slice(0, 40), base: own ? own.base : s.type, notes: st.notes.trim(), set: Object.fromEntries(TYPE_FIELDS.map((k) => [k, s[k]])) };
    app.update({ customTypes: [...s.customTypes, entry], type: id });
    st.notes = "";
    draw();
  }

  /** The user's folder: listed when it is needed, with a count of what is already known by ear. */
  async function readFolder(fresh) {
    if (!s.libraryFolder || st.reading) return;
    st.reading = true;
    st.folderError = null;
    try {
      st.clap = await canHear();
      st.folder = await openSounds(s.libraryFolder, { fresh });
    } catch (error) {
      st.folder = null;
      st.folderError = error;
    }
    st.reading = false;
    if (st.view === "setup") draw();
  }
  const pickFolder = () =>
    app.guard(async () => {
      const path = await chooseFolder();
      if (!path) return;
      app.update({ libraryFolder: path });
      st.folder = null;
      readFolder(true);
      draw();
    });
  const listenToAll = () =>
    run(async () => {
      const index = await openSounds(s.libraryFolder);
      await hearAll(index, { check: () => { if (st.cancelled) throw Object.assign(new Error("CANCELLED"), { code: "CANCELLED" }); }, onProgress: (p) => report("listen", (p.able ? p.heard + p.understood : p.heard) / (p.all * (p.able ? 2 : 1)), { kind: "all", ...p }) });
      await arrive("setup");
    }, "setup", "listen");

  /** Every folder inside the chosen one, and how far the plugin has got to know it. */
  function folderList(f) {
    const rows = folderCounts(f), n = (v) => v.toLocaleString("en-US");
    if (rows.length < 2 && !(rows[0] && rows[0].inside)) return null;
    return [
      h("div", { class: "row links" }, button(t(st.showFolders ? "from.folders.hide" : "from.folders", { n: new Set(f.files.map((x) => x.dir).filter(Boolean)).size }), () => { st.showFolders = !st.showFolders; draw(); }, { kind: "link" })),
      st.showFolders && h("div", { class: "folders" }, rows.map((r) => h("div", { class: "folder" },
        h("div", { class: "row" }, h("div", { class: "grow folder-name" }, r.name ? rtl(r.name) : t("from.root")), h("div", { class: "source-meta" }, r.inside ? t("from.inside", { n: r.inside }) : "")),
        h("div", { class: "hint nomargin" }, t("from.row", { n: n(r.files), heard: n(r.heard), clap: n(r.understood) })),
        h("div", { class: "energy" }, h("div", { class: "energy-fill", style: { width: `${Math.round(((r.heard + r.understood) / (2 * r.files)) * 100)}%` } })))))];
  }

  function sourceSection() {
    const own = s.source === "folder", f = st.folder;
    if (own && s.libraryFolder && !f && !st.folderError && !st.reading) readFolder();
    return [
      h("div", { class: "section-title" }, t("from.title")),
      segmented([["eleven", "ElevenLabs"], ["folder", t("from.folder")]], s.source, set("source")),
      own && h("div", { class: "field" },
        h("div", { class: "row" }, h("div", { class: "grow path" }, s.libraryFolder || t("from.none")), button(t("lib.choose"), pickFolder, { kind: "small" })),
        st.folderError && h("div", { class: "hint bad" }, errorText(st.folderError)),
        st.reading && h("div", { class: "hint" }, t("from.reading")),
        f && h("div", { class: "hint" }, t("from.count", { n: f.files.length.toLocaleString("en-US"), heard: heardCount(f).toLocaleString("en-US") }), f.other ? ` ${t("from.other", { n: f.other })}` : ""),
        f && (() => {
          const h0 = hearingState();
          // Said once it is known: whether the model hears here, and how much it has understood.
          return h0.state === "unavailable" || !st.clap ? h("div", { class: "hint" }, t("clap.off")) : h("div", { class: "hint good" }, t("clap.on", { n: understoodCount(f).toLocaleString("en-US") }));
        })(),
        f && folderList(f),
        f && (heardCount(f) < f.files.length || (st.clap && hearingState().state !== "unavailable" && f.files.some((x) => !x.m && !x.f.silent))) && [h("div", { class: "row actions" }, button(t("from.listen"), listenToAll, { kind: "small" })), h("div", { class: "hint" }, t("from.listen.hint"))],
        h("div", { class: "hint" }, t("from.hint"))),
    ];
  }

  /** Read the picture again from nothing, whatever was known. Works from every view; no sounds are made and nothing is paid for. */
  const rescan = () =>
    run(async () => {
      const { timeline } = await Session.inspect(), session = new Session({ settings: { ...s }, keys: { ...app.keys }, report, isCancelled: () => st.cancelled }), scan = await session.scan(timeline);
      // What was planned from the old reading goes; until here it was kept, so Stop loses nothing.
      Object.assign(st, { source: timeline, known: await knownScan(timeline, s), plan: null, session: null, outcome: null, generated: false });
      await arrive("setup");
      app.scrollTop();
      const saved = st.known && st.known.saved === scan.saved;
      app.notify(t(saved ? "scan.done" : "scan.still", { shots: scan.film.shots.length }), saved ? "good" : "warn");
    }, st.view, "rescan");
  /** Forget what was read, without reading it again now. */
  const clearScan = () =>
    app.guard(async () => {
      const { timeline } = await Session.inspect();
      await resetScan(timeline);
      Object.assign(st, { source: timeline, known: null, plan: null, session: null, outcome: null, generated: false });
      draw();
      app.notify(t("scan.cleared"), "good");
    });
  const scanSection = () => [
    h("div", { class: "section-title" }, t("scan.title")),
    st.known ? h("div", { class: "note good" }, t("scan.known", { shots: st.known.film.shots.length })) : h("div", { class: "hint" }, t("scan.none")),
    h("div", { class: "row actions" }, button(t(st.known ? "scan.again" : "scan.now"), rescan, { kind: "small" }), st.known && button(t("scan.clear"), clearScan, { kind: "small" })),
  ];

  function setup() {
    const src = st.source, design = resolveDesign(s), withAudio = src ? src.audio.filter((a) => a.clips.length) : [];
    const custom = s.customTypes.find((c) => c.id === s.type), kinds = s.kinds || [...SOUND_KINDS, ...(LEVELS[s.level].music === "none" ? [] : ["music"])];
    const total = h("div", { class: "hint" }), length = src ? (s.scope === "inout" && src.hasRange ? src.outPoint - src.inPoint : src.duration) : 0;
    const showTotal = (perMinute) => mount(total, length && perMinute ? t("amount.total", { n: soundCap({ perMinute }, length) }) : null);
    showTotal(design.perMinute);
    const nameBox = h("input", { type: "text", class: "input grow", placeholder: t("type.save.name"), "aria-label": t("type.save.name") });
    const own = s.source === "folder", local = own && s.goal !== "custom", missing = own && !s.libraryFolder ? "need.folder" : !own && !app.keys.eleven ? "need.eleven" : !local && s.planner === "api" && !app.keys.claude ? "need.claude" : null;
    return [
      missing && h("div", { class: "note warn row" }, h("div", { class: "grow" }, t(missing)), missing !== "need.folder" && button(t("need.open"), () => app.show("settings"), { kind: "small" })),
      !src && h("div", { class: "hint" }, t("source.none")),
      src && h("div", { class: "source row" }, h("div", { class: "grow source-name" }, src.name), h("div", { class: "source-meta" }, clock(src.duration)), h("div", { class: "source-meta" }, `${Math.round(src.fps * 100) / 100} fps`), button(t("run.refresh"), inspect, { kind: "small" })),
src && scanSection(),
      sourceSection(),
      h("div", { class: "section-title" }, t("goal.title")),
      h("div", { class: "chips" }, Object.keys(GOALS).map((id) => chip(t(`goal.${id}`), s.goal === id, () => set("goal")(id)))),
      h("div", { class: "hint" }, t(`goal.${s.goal}.note`)),
      design.transitions && [
        field(t("cover.title"), segmented(Object.keys(COVERAGE).map((id) => [id, t(`cover.${id}`)]), s.coverage, set("coverage")), st.known ? t("cover.count", { n: transitionMap(st.known.film, s.coverage).length }) : t(`cover.${s.coverage}.note`)),
        field(t("pass.title"), segmented(["both", "whoosh", "riser"].map((id) => [id, t(`pass.${id}`)]), s.transitionStyle, set("transitionStyle"))),
        field(t("depth.title"), segmented([...(own ? ["none"] : []), "light", "deep", "deeper"].map((id) => [id, t(`depth.${id}`)]), !own && s.passageDepth === "none" ? "light" : s.passageDepth, set("passageDepth")), t(own ? "depth.own" : "depth.hint")),
      ],
      s.goal !== "music" && [
        field(t("eng.title"), segmented(["off", "light", "balanced", "strong"].map((id) => [id, t(`eng.${id}`)]), s.engineer, set("engineer")), t(s.engineer === "off" ? "eng.off.hint" : "eng.hint")),
        toggle(t("eng.fades"), s.timelineFades, set("timelineFades")),
        h("div", { class: "hint" }, t("eng.fades.hint")),
      ],
      s.goal !== "custom" && toggle(t("sync.toggle"), s.syncMusic, set("syncMusic")),
      h("div", { class: "section-title" }, t("type.title")),
      h("div", { class: "chips" },
        TYPE_IDS.map((id) => chip(t(local && id === "auto" ? "type.auto.own" : `type.${id}`), s.type === id, () => applyType(typeSettings(id)))),
        s.customTypes.map((c) => chip(rtl(c.name), s.type === c.id, () => applyType(typeSettings(c.id, s.customTypes))))),
      h("div", { class: "hint" }, custom ? t("type.custom.note") : t(local && s.type === "auto" ? "type.auto.own.note" : `type.${s.type}.note`)),
      s.type === "auto" && s.goal === "custom" && [
        h("div", { class: "section-title" }, t("level.title")),
        h("div", { class: "levels row" }, Object.keys(LEVELS).map((id) =>
          press({ class: `level${s.level === id ? " on" : ""}`, role: "radio", "aria-checked": String(s.level === id), onPress: () => apply(levelSettings(id)) }, art(id), h("div", { class: "level-name" }, t(`level.${id}`))))),
        h("div", { class: "hint" }, t(`level.${s.level}.note`)),
      ],
      s.goal === "custom" && [
        h("div", { class: "section-title" }, t("kinds.title")),
        h("div", { class: "chips" }, [...SOUND_KINDS, "music"].map((k) => chip(t(`kind.${k}`), kinds.includes(k), () => set("kinds")(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])))),
        h("div", { class: "hint" }, t("kinds.hint")),
        kinds.some((k) => k !== "music") && [
          slider(t("amount.title"), { min: 0, max: 60, step: 1, value: s.perMinute ?? LEVELS[s.level].perMinute, format: (v) => (v ? t("amount.value", { n: v }) : t("amount.none")), onInput: (v) => showTotal(v), onCommit: (v) => app.update({ perMinute: v }) }),
          total,
          design.takes > 1 && !design.calm && toggle(t("takes.toggle"), s.bestOfTwo, set("bestOfTwo")),
        ],
      ],
      design.categories.length > 0 && field(t("power.title"), segmented(Object.keys(POWER).map((id) => [id, t(`power.${id}`)]), s.power, set("power"))),
      !local && field(t("notes.title"), h("textarea", { class: "textarea", placeholder: t("notes.placeholder"), "aria-label": t("notes.title"), value: st.notes, onInput: (e) => (st.notes = e.target.value) })),
      field(t("scope.title"), segmented([["all", t("scope.all")], ["inout", t("scope.inout")]], s.scope, setScan("scope")), s.scope === "inout" && src && !src.hasRange && t("scope.none")),
      field(t("voice.title"),
        withAudio.length
          ? h("div", { class: "chips" }, withAudio.map((a) => press({ class: `chip${st.voice.includes(a.index) ? " on" : ""}`, onPress: () => { st.voice = st.voice.includes(a.index) ? st.voice.filter((i) => i !== a.index) : [...st.voice, a.index]; draw(); } }, `A${a.index + 1}`)))
          : h("div", { class: "hint" }, t("voice.none")),
        withAudio.length ? t("voice.hint") : null),
      design.music !== "none" && [
        h("div", { class: "section-title" }, t("music.title")),
        !own && segmented([["elevenlabs", t("music.elevenlabs")], ["files", t("music.files")]], s.musicSource, set("musicSource")),
        design.music === "sections" && !local && [
          s.musicSource === "elevenlabs" && !own && segmented([["score", t("music.score")], ["tracks", t("music.tracks")]], s.musicShape, set("musicShape")),
          field(t("music.pace"), segmented(["slow", "medium", "fast"].map((id) => [id, t(`pace.${id}`)]), s.musicPace, set("musicPace"))),
        ],
        slider(t("music.level"), { min: -12, max: 12, step: 1, value: s.musicLevel, format: db, reset: 0, onCommit: (v) => app.update({ musicLevel: v }) }),
        withAudio.length > 0 && slider(t("music.duck"), { min: -24, max: 0, step: 1, value: s.duckDb, format: db, onCommit: (v) => app.update({ duckDb: v }) }),
      ],
      !st.known && [
        h("div", { class: "section-title" }, t("density.title")),
        segmented(["fast", "accurate", "every"].map((id) => [id, t(`density.${id}`)]), s.density, setScan("density")),
        h("div", { class: "hint" }, t("density.hint")),
        s.density === "every" && length > 60 && h("div", { class: "note warn" }, t("density.long", { minutes: Math.max(1, Math.round((length * src.fps * 0.03) / 60)) })),
      ],
      field(t("mode.title"), segmented([["review", t("mode.review")], ["auto", t("mode.auto")]], s.autoMode ? "auto" : "review", (v) => set("autoMode")(v === "auto")), s.autoMode && t("mode.auto.hint")),
      field(t("type.save"), h("div", { class: "row" }, nameBox, button(t("type.save.button"), () => saveType(nameBox.value.trim()), { kind: "small" }), custom && button(t("set.key.remove"), () => apply({ customTypes: s.customTypes.filter((c) => c.id !== custom.id), type: custom.base }), { kind: "small" }))),
      h("div", { class: "row links" }, button(t("run.remove.sfx"), () => clean(["sfx"]), { kind: "link" }), button(t("run.remove.music"), () => clean(["music"]), { kind: "link" })),
      h("div", { class: "footer" }, button(t(local ? "run.pick" : st.known ? "run.design" : "run.analyse"), analyse, { kind: "primary wide", disabled: !!missing || !src || (!design.categories.length && design.music === "none") })),
    ];
  }

  const clean = (kinds) =>
    app.guard(async () => {
      const { timeline } = await Session.inspect();
      app.notify(t("run.removed", { n: await removeEarlier(timeline, kinds) }), "good");
    });

  /* ---------- running ---------- */

  const report = (stage, fraction, data) => {
    st.stage = { ...(st.stage && st.stage.stage === stage ? st.stage : {}), stage, fraction, ...data };
    if (st.progress) st.progress.report(stage, fraction);
    if (st.view === "running") st.paint();
  };
  /** The work is done: let the loader reach 100 %, then show what came of it. */
  async function arrive(view) {
    if (st.loader) await st.loader.finish();
    st.view = view;
    draw();
  }
  let stageBox = null, stageShown = "";
  function running() {
    stageBox = h("div", {});
    stageShown = "";
    paintStage();
    return [st.loader && st.loader.el, stageBox, h("div", { class: "row actions" }, button(t("run.cancel"), () => (st.cancelled = true)))];
  }
  function paintStage() {
    const g = st.stage || { stage: st.first || "scan", fraction: 0 };
    if (g.stage === "listen" && g.kind === "all") return paintListening(g);
    const key = `${g.stage}|${g.rejected || ""}|${g.part || ""}|${g.kind || ""}|${g.all ? g.count >> 3 : ""}`;
    if (!stageBox || key === stageShown) return;
    stageShown = key;
    const title = t(`stage.${g.stage}`) + (g.stage === "listen" && g.kind ? `: ${t(`listen.${g.kind}`)}${g.all ? ` ${g.count}/${g.all}` : ""}` : "") + (g.parts > 1 ? ` ${g.part}/${g.parts}` : "");
    if (st.loader) st.loader.say(title);
    if (g.stage === "waiting") {
      const openApp = () => app.guard(() => openClaudeApp(g.root, "sfx", s.language), { alongside: true });
      mount(stageBox,
        h("div", { class: "stage-title" }, t("app.title")),
        h("div", { class: "body" }, t("app.text")),
        button(t("app.open"), openApp, { kind: "primary wide" }),
        h("div", { class: "body" }, t("app.again")),
        g.rejected && h("div", { class: "note warn" }, t("code.rejected", { error: g.rejected })),
        h("div", { class: "row links" }, button(t(st.terminal ? "code.hide" : "code.show"), () => { st.terminal = !st.terminal; stageShown = ""; paintStage(); }, { kind: "link" })),
        st.terminal && terminalHelp(g));
      if (!st.opened) {
        st.opened = true;
        openApp();
      }
      return;
    }
    mount(stageBox);
  }
  st.paint = paintStage;

  /** The whole folder: how far the ear and the model are, where they are now, and how long it still takes. */
  let painted = 0;
  function paintListening(g) {
    if (!stageBox || (stageShown === "folder" && Date.now() - painted < 250)) return;
    stageShown = "folder";
    painted = Date.now();
    if (st.loader) st.loader.say(t("listen.whole"));
    const n = (v) => v.toLocaleString("en-US"), line = (label, count) => [h("div", { class: "row folder" }, h("div", { class: "grow" }, label), h("div", { class: "source-meta ltr" }, `${n(count)} / ${n(g.all)}`)), h("div", { class: "bar" }, h("div", { class: "bar-fill", style: { width: `${Math.round((count / g.all) * 100)}%` } }))];
    mount(stageBox,
      line(t("listen.ear"), g.heard),
      g.able && line(t("listen.model"), g.understood),
      h("div", { class: "hint path" }, g.folder ? rtl(g.folder) : t("from.root")),
      h("div", { class: "hint" }, g.seconds === null ? t("listen.measuring") : t("listen.left", { n: Math.max(1, Math.round(g.seconds / 60)) })),
      h("div", { class: "hint" }, t("listen.keep")));
  }

  /** The same job through a terminal, for people who prefer it. The box can also be selected by hand. */
  const terminalHelp = (g) => {
    const box = h("textarea", { class: "textarea command", "aria-label": t("code.step1"), value: g.command });
    return [
      h("div", { class: "body" }, t("code.step1")),
      h("div", { class: "field" }, box),
      h("div", { class: "row actions" },
        button(t("code.copy"), async () => {
          const result = await copyText(g.command);
          app.notify(t(result.ok ? "code.copied" : "code.copyfail"), result.ok ? "good" : "warn");
          if (!result.ok) box.focus();
        }),
        button(t("code.folder"), () => uxp().shell.openPath(g.root))),
    ];
  };

  /** Do a piece of work that takes a while, with the loader in front. `kind` tells which steps are coming. */
  async function run(work, back, kind) {
    // The loader of work that is still going on must not be replaced.
    if (app.busy && st.view === "running") return;
    const design = resolveDesign(s), own = s.source === "folder";
    st.cancelled = false;
    st.view = "running";
    st.stage = null;
    const steps = stepsOf({ run: kind, own, local: own && s.goal !== "custom", known: !!st.known, api: s.planner === "api", music: design.music !== "none", sounds: design.categories.length > 0, auto: s.autoMode });
    st.first = steps[0];
    st.progress = createProgress(steps);
    st.loader = createLoader(st.progress).start();
    st.opened = false;
    draw();
    await app.idle();
    const ok = await app.guard(work, { quiet: true });
    st.loader.stop();
    if (!ok) {
      st.view = back;
      draw();
    }
  }

  const analyse = () =>
    run(async () => {
      const { timeline } = await Session.inspect();
      st.source = timeline;
      st.session = new Session({ settings: { ...s }, keys: { ...app.keys }, report, isCancelled: () => st.cancelled });
      await st.session.analyse({ timeline, voiceTracks: st.voice || [], notes: st.notes.trim() });
      st.plan = await st.session.plan();
      st.generated = false;
      st.outcome = null;
      const ownFiles = s.source === "folder", needsFiles = st.plan.music.length && !ownFiles && s.musicSource === "files";
      // Own files cost nothing and load at once, so they are ready to hear in the review.
      if (ownFiles && !s.autoMode) await generateNow();
      if (s.autoMode && !needsFiles && (st.plan.sfx.length || st.plan.music.length)) {
        await generateNow();
        await placeNow();
      } else await arrive("review");
    }, "setup", "analyse");

  async function generateNow() {
    st.session.settings = { ...s };
    st.outcome = await st.session.generate(st.plan);
    if (Object.keys(st.outcome.learned).length) app.update(st.outcome.learned);
    st.generated = true;
    if (s.source !== "folder") app.verify(); // the balance has changed
  }
  async function placeNow() {
    st.placed = await st.session.place(st.plan);
    await arrive("done");
  }

  /* ---------- review ---------- */

  function review() {
    const { plan, session } = st, credits = estimateCredits(plan, s), own = s.source === "folder", filesMissing = plan.music.length && (own || s.musicSource === "files") && !plan.music.some((m) => m.file);
    const strip = drawStrip({ ...session.range, energy: session.scan.energy, sfx: plan.sfx, music: plan.music, speech: session.speech });
    const families = [...new Set(plan.sfx.map((x) => x.category))];
    const nothing = !plan.sfx.some((x) => x.enabled) && !plan.music.length;
    return [
      strip,
      st.generated && h("div", { class: "note good" }, t("review.ready")),
      plan.concept ? [h("div", { class: "section-title" }, t("review.concept")), h("div", { class: "body" }, rtl(plan.concept))] : plan.summary && h("div", { class: "body" }, rtl(plan.summary)),
      filmReading(plan, session.film),
      h("div", { class: "row links" }, button(t("scan.again"), rescan, { kind: "link" })),
      plan.sfx.some((x) => x.transition) && h("div", { class: "note good" }, t("pass.ready", { n: new Set(plan.sfx.filter((x) => x.transition).map((x) => x.transition.id)).size })),
      plan.unfilled > 0 && h("div", { class: "note warn" }, t("own.unfilled", { n: plan.unfilled })),
      plan.noMusic && h("div", { class: "note warn" }, t("own.nomusic")),
      h("div", { class: "section-title" }, `${t("review.sounds")} (${plan.sfx.length})`),
      families.length > 1 && [h("div", { class: "chips" }, families.map((c) => {
        const all = plan.sfx.filter((x) => x.category === c), on = all.some((x) => x.enabled);
        return chip(`${t(`cat.${c}`)} ${all.length}`, on, () => { all.forEach((x) => (x.enabled = !on)); draw(); });
      })), h("div", { class: "hint" }, t("review.families"))],
      plan.sfx.length ? plan.sfx.map(soundRow) : h("div", { class: "hint" }, t("review.empty")),
      plan.music.length > 0 && [h("div", { class: "section-title" }, t("review.music")), st.generated && !own && s.musicSource === "elevenlabs" && h("div", { class: "row actions" }, button(t("music.again"), () => app.guard(async () => { app.notify(t("stage.music"), "warn"); await session.regenerateMusic(plan); app.notify(null); draw(); }), { kind: "small" })), plan.music.map(musicRow)],
      h("div", { class: "footer" },
        !st.generated && !own && h("div", { class: "hint" }, credits.stored > 0 && `${t("review.stored", { n: credits.stored })} `, t("review.credits", { sounds: credits.sounds, credits: credits.sfxCredits.toLocaleString("en-US") }), " ",
          credits.musicCredits ? `+ ${credits.musicCredits.toLocaleString("en-US")}` : credits.musicSeconds ? t("review.music.unknown") : null, " ", !credits.measured && t("review.credits.approx")),
        filesMissing ? h("div", { class: "hint bad" }, t("music.pickfirst")) : null,
        st.generated && toggle(t("replace.toggle"), s.replaceEarlier, set("replaceEarlier")),
        h("div", { class: "row" },
          button(t("run.back"), () => { st.view = "setup"; draw(); }),
          st.generated
            ? button(t("review.place"), () => run(placeNow, "review", "place"), { kind: "primary grow", disabled: nothing })
            : button(t("review.generate"), () => run(async () => { await generateNow(); await arrive("review"); }, "review", "generate"), { kind: "primary grow", disabled: nothing || filesMissing }))),
    ];
  }

  /** How the film was understood: its measured shape, and the world of each scene. */
  function filmReading(plan, film) {
    const scenes = plan.scenes.filter((x) => x.world);
    return [
      h("div", { class: "section-title" }, t("film.title")),
      film && h("div", { class: "hint" }, t("film.facts", { shots: film.shots.length, seconds: film.typicalShot, looks: film.looks, pace: t(`filmpace.${film.pace}`) })),
      scenes.map((x) => h("div", { class: "row scene" },
        press({ class: "time", onPress: () => app.guard(() => movePlayhead(x.start)) }, clock(x.start)),
        h("div", { class: `world world-${x.world}` }, t(`world.${x.world}`)),
        h("div", { class: "grow scene-text" }, rtl(x.description)))),
    ];
  }

  function soundRow(item) {
    const open = st.open === item.id;
    const head = h("div", { class: "row sound-head" },
      check(item.enabled, () => { item.enabled = !item.enabled; draw(); }, t("item.enable"), `item ${item.id}`),
      press({ class: "time", onPress: () => app.guard(() => movePlayhead(item.time)) }, clock(item.time)),
      h("div", { class: "dot", style: { backgroundColor: COLORS[item.category] } }),
      press({ class: "grow sound-name", "aria-expanded": String(open), onPress: (event) => toggleDetails(item, open, event.type === "click") }, rtl(item.label), h("div", { class: "sound-reason" }, rtl(item.reason) || t(`cat.${item.category}`)), item.libraryId && h("div", { class: "badge" }, t("lib.badge"))),
      item.own && item.choices && button(t("own.other"), () => app.guard(async () => { await st.session.nextFile(st.plan, item); draw(); await playPreview(st.session.preview(item)); }), { kind: "small" }),
      item.audio && button(t("item.listen"), () => app.guard(() => playPreview(st.session.preview(item))), { kind: "small" }),
      button(t(open ? "item.close" : "item.edit"), (event) => toggleDetails(item, open, event.type === "click"), { kind: "small" }));
    return h("div", { class: `sound${open ? " open" : ""}${item.enabled ? "" : " off"}` }, head, item.error && h("div", { class: "hint bad" }, t("item.failed", { error: errorText({ code: item.error }) })), open && opened(item));
  }

  /** Open the ElevenLabs library at the right page, then use whatever the user downloads. */
  const findInLibrary = (item) =>
    app.guard(async () => {
      let stop = false;
      const folder = downloadsFolder(s);
      app.notify([t("lib.waiting", { folder: basename(folder) }), button(t("run.cancel"), () => (stop = true), { kind: "small" })], "row");
      const path = await pickFromElevenLabs(item.libraryQuery || t(`cat.${item.category}`), folder, () => stop);
      app.notify(null);
      if (path) await useFile(item, path);
    });
  const useFile = async (item, path) => {
    await st.session.replaceFile(item, path, { describe: `${item.libraryQuery || item.category}: ${basename(path)}` });
    draw();
    await playPreview(st.session.preview(item));
  };

  /** Opening a sound shows what the engineer does to it, which is known once it has been rendered. */
  function toggleDetails(item, open, byHand) {
    if (!open && item.audio && !item.report) st.session.render(item);
    st.open = open ? null : item.id;
    st.opening = byHand && st.open;
    draw();
  }

  /** One line: what was done to this sound. */
  function treatment(item) {
    const r = item.report, parts = [];
    if (!r) return null;
    if (r.amount > 0) {
      const most = Math.max(...r.reduction), change = (b) => db(r.bands[b].gain);
      if (most >= 1) parts.push(t("eng.done.bands", { n: Math.round(most) }));
      if (Math.abs(r.bands[0].gain) >= 0.5) parts.push(t("eng.done.low", { n: change(0) }));
      if (Math.abs(r.bands[3].gain) >= 0.5) parts.push(t("eng.done.air", { n: change(3) }));
    }
    if (r.stretch > 1.05 && r.to) parts.push(t("eng.done.length", { a: sec(r.from), b: sec(r.to) }));
    if (item.fades && s.timelineFades) parts.push(t("eng.done.fades", { a: sec(item.fades.fadeIn), b: sec(item.fades.fadeOut) }));
    return h("div", { class: "treatment" }, parts.length ? parts.map((x) => h("div", { class: "treatment-part" }, x)) : t("eng.done.none"));
  }

  /** The sounds below move aside for what was just opened. */
  function opened(item) {
    const box = h("div", {}, details(item));
    if (st.opening === item.id) unfold(box);
    st.opening = null;
    return box;
  }

  function details(item) {
    const put = (key) => (v) => (item[key] = v), auto = s.timelineFades && !item.fadesByHand && item.fades ? item.fades : item;
    // Touching one fade keeps the other as it was chosen.
    const putFade = (key) => (v) => { if (!item.fadesByHand) Object.assign(item, { fadesByHand: true, fadeIn: auto.fadeIn, fadeOut: auto.fadeOut }); item[key] = v; };
    const changed = h("div", { class: "hint" });
    return h("div", { class: "details" },
      !item.own && field(t("item.prompt"), h("textarea", { class: "textarea ltr", "aria-label": t("item.prompt"), value: item.prompt, onInput: (e) => { item.prompt = item.idea = e.target.value; item.reuseKey = item.id; if (item.audio) mount(changed, t("item.prompt.changed")); } })),
      changed,
      h("div", { class: "row actions" },
        !item.own && button(t("lib.search"), () => findInLibrary(item), { kind: "small" }),
        button(t("lib.file"), () => app.guard(async () => { const path = await chooseFile(); if (path) await useFile(item, path); }), { kind: "small" }),
        item.libraryId && !st.generated && s.source !== "folder" && button(t("lib.generate"), () => { item.libraryId = null; item.audio = null; draw(); }, { kind: "small" })),
      st.generated && !item.own && s.source !== "folder" && button(t("item.regenerate"), () => app.guard(async () => { await st.session.regenerate(item); draw(); await playPreview(st.session.preview(item)); })),
      !item.audio && !item.own && slider(t("item.duration"), { min: 0.5, max: item.category === "ambience" ? 120 : 22, step: 0.1, value: item.duration, format: sec, onInput: put("duration") }),
      item.audio && treatment(item),
      s.goal !== "music" && field(t("eng.item"), segmented(["off", "light", "balanced", "strong"].map((id) => [id, t(`eng.${id}`)]), item.treat || s.engineer, (v) => { item.treat = v; item.report = null; if (item.audio) st.session.render(item); draw(); })),
      field(t("item.preset"), select(PRESET_IDS.map((id) => [id, t(`preset.${id}`)]), item.preset, (v) => { item.preset = v; if (!item.intensity) { item.intensity = 100; draw(); } }, t("item.preset"))),
      slider(t("item.intensity"), { min: 0, max: 100, step: 1, value: item.intensity, format: (v) => `${v}%`, onInput: put("intensity") }),
      slider(t("item.gain"), { min: -18, max: 12, step: 0.5, value: item.gain, format: db, reset: 0, onInput: put("gain") }),
      slider(t("item.pan"), { min: -1, max: 1, step: 0.05, value: item.pan, format: pan, reset: 0, onInput: put("pan") }),
      slider(t("item.panend"), { min: -1, max: 1, step: 0.05, value: item.panEnd ?? item.pan, format: pan, reset: 0, onInput: put("panEnd") }),
      slider(t("item.fadein"), { min: 0, max: Math.max(1, item.duration), step: 0.01, value: auto.fadeIn, format: sec, onInput: putFade("fadeIn") }),
      slider(t("item.fadeout"), { min: 0, max: Math.max(1, item.duration), step: 0.01, value: auto.fadeOut, format: sec, onInput: putFade("fadeOut") }),
      slider(t("item.nudge"), { min: -1, max: 1, step: 0.01, value: item.nudge || 0, format: sec, onInput: put("nudge") }),
      field(t("item.sync"), segmented(["start", "peak", "end"].map((id) => [id, t(`sync.${id}`)]), item.sync, (v) => { item.sync = v; draw(); })));
  }

  function musicRow(m) {
    return h("div", { class: "sound" },
      h("div", { class: "row" }, h("div", { class: "time" }, `${clock(m.start)} - ${clock(m.end)}`), h("div", { class: "grow music-mood" }, rtl(m.mood)), h("div", { class: "hint nomargin" }, t("music.energy", { n: m.energy })), st.generated && button(t("item.listen"), () => app.guard(() => playPreview(st.session.musicPreview(st.plan, m))), { kind: "small" })),
      h("div", { class: "energy" }, h("div", { class: "energy-fill", style: { width: `${m.energy * 10}%` } })),
      s.musicSource === "files" || s.source === "folder"
        ? h("div", { class: "row file" }, m.choices && m.choices.length > 1 && st.generated && button(t("own.othermusic"), () => app.guard(async () => { app.notify(t("stage.library"), "warn"); await st.session.nextFile(st.plan, m); app.notify(null); draw(); }), { kind: "small" }), button(t("music.file.choose"), () => pickMusic(m), { kind: "small" }), h("div", { class: "grow hint" }, m.file ? basename(m.file) : t("music.file.formats")))
        : !st.generated && field(t("music.styles"), h("input", { type: "text", class: "input ltr", "aria-label": t("music.styles"), value: m.styles.join(", "), onInput: (e) => { const styles = e.target.value.split(",").map((x) => x.trim()).filter(Boolean); if (styles.length) m.styles = styles; } })),
      slider(t("item.gain"), { min: -12, max: 12, step: 0.5, value: m.gain, format: db, reset: 0, onInput: (v) => (m.gain = v) }));
  }

  const pickMusic = (m) =>
    app.guard(async () => {
      const path = await chooseFile();
      if (!path) return;
      if (st.generated) await st.session.useMusic(st.plan, m, path);
      else m.file = path;
      draw();
    });

  /* ---------- done ---------- */

  function done() {
    const o = st.outcome || {}, failed = o.failed ? o.failed.length : 0;
    return [
      h("div", { class: "stage-title" }, t("done.title")),
      h("div", { class: "body" }, t("done.text", { sounds: st.placed.sounds, music: st.placed.music })),
      o.spent ? h("div", { class: "body" }, t("done.spent", { n: o.spent.toLocaleString("en-US"), left: o.balance.left.toLocaleString("en-US") })) : o.spent === 0 ? h("div", { class: "body" }, t(s.source === "folder" ? "done.own" : "done.free")) : null,
      s.source === "folder" ? null : o.reused > 0 && h("div", { class: "body" }, t("done.reused", { n: o.reused })),
      st.placed.transitions > 0 && h("div", { class: "body" }, t("done.transitions", { n: st.placed.transitions })),
      st.placed.treated > 0 && h("div", { class: "body" }, t("done.treated", { n: st.placed.treated })),
      st.placed.stretched > 0 && h("div", { class: "body" }, t("done.stretched", { n: st.placed.stretched })),
      st.placed.faded > 0 && h("div", { class: "body" }, t("done.faded", { n: st.placed.faded })),
      st.placed.unfaded > 0 && h("div", { class: "note warn" }, t("done.unfaded", { n: st.placed.unfaded })),
      st.placed.synced > 0 && h("div", { class: "body" }, t("done.synced", { n: st.placed.synced })),
      st.placed.replaced > 0 && h("div", { class: "hint" }, t("done.replaced", { n: st.placed.replaced })),
      o.heard && o.heard.checked > 0 && h("div", { class: "body" }, t("done.heard", { n: o.heard.checked, again: o.heard.again, fixed: o.heard.fixed })),
      failed > 0 && h("div", { class: "note warn" }, t("done.failed", { n: failed })),
      h("div", { class: "body" }, t("done.next")),
      // The picture is already read, so the other half can start at once.
      s.goal === "music" && button(t("done.addtransitions"), () => { app.update({ goal: "transitions" }); analyse(); }, { kind: "primary wide" }),
      h("div", { class: "row links" }, button(t("scan.again"), rescan, { kind: "link" })),
      h("div", { class: "row actions" }, button(t("done.edit"), () => app.show("clip"), s.goal === "music" ? {} : { kind: "primary" }), button(t("run.again"), () => { st.view = "setup"; draw(); inspect(); })),
    ];
  }

  const VIEWS = { setup, running, review, done };
  draw();
  st.root = root;
  root.addEventListener("mouseenter", notice);
  if (st.view === "setup") st.source ? notice() : waitForSequence();
  return root;
}
