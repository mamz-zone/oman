import { LEVELS, STYLES } from "../core/levels.js";
import { PRESET_IDS } from "../core/presets.js";
import { Session, estimateCredits, removeEarlier } from "../pipeline.js";
import { playPreview } from "../premiere/preview.js";
import { movePlayhead } from "../premiere/timeline.js";
import { basename, cleanPath } from "../services/files.js";
import { uxp } from "../services/host.js";
import { button, field, h, mount, press, segmented, select, slider, toggle } from "./dom.js";
import { COLORS, drawStrip } from "./draw.js";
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
  const draw = () => mount(root, ...[VIEWS[st.view]()].flat());

  /* ---------- setup ---------- */

  const inspect = () =>
    app.guard(async () => {
      const seen = await Session.inspect();
      const same = st.source && st.source.name === seen.timeline.name;
      st.source = seen.timeline;
      if (!same || !st.voice) st.voice = seen.voiceTracks;
      if (st.view === "setup") draw();
    });

  function setup() {
    const src = st.source, level = LEVELS[s.level], withAudio = src ? src.audio.filter((a) => a.clips.length) : [];
    const missing = !app.keys.eleven ? "need.eleven" : s.planner === "api" && !app.keys.claude ? "need.claude" : null;
    return [
      missing && h("div", { class: "note warn row" }, h("div", { class: "grow" }, t(missing)), button(t("need.open"), () => app.show("settings"), { kind: "small" })),
      src && h("div", { class: "source row" }, h("div", { class: "grow source-name" }, src.name), h("div", { class: "source-meta" }, clock(src.duration)), h("div", { class: "source-meta" }, `${Math.round(src.fps * 100) / 100} fps`), button(t("run.refresh"), inspect, { kind: "small" })),
      h("div", { class: "section-title" }, t("level.title")),
      h("div", { class: "levels row" }, Object.keys(LEVELS).map((id) =>
        press({ class: `level${s.level === id ? " on" : ""}`, role: "radio", "aria-checked": String(s.level === id), onPress: () => set("level")(id) }, art(id), h("div", { class: "level-name" }, t(`level.${id}`))))),
      h("div", { class: "hint" }, t(`level.${s.level}.note`)),
      h("div", { class: "section-title" }, t("style.title")),
      h("div", { class: "chips" }, STYLES.map((id) => press({ class: `chip${s.style === id ? " on" : ""}`, onPress: () => set("style")(id) }, t(`style.${id}`)))),
      field(t("notes.title"), h("textarea", { class: "textarea", placeholder: t("notes.placeholder"), "aria-label": t("notes.title"), value: st.notes, onInput: (e) => (st.notes = e.target.value) })),
      field(t("scope.title"), segmented([["all", t("scope.all")], ["inout", t("scope.inout")]], s.scope, set("scope")), s.scope === "inout" && src && !src.hasRange && t("scope.none")),
      field(t("voice.title"),
        withAudio.length
          ? h("div", { class: "chips" }, withAudio.map((a) => press({ class: `chip${st.voice.includes(a.index) ? " on" : ""}`, onPress: () => { st.voice = st.voice.includes(a.index) ? st.voice.filter((i) => i !== a.index) : [...st.voice, a.index]; draw(); } }, `A${a.index + 1}`)))
          : h("div", { class: "hint" }, t("voice.none")),
        withAudio.length ? t("voice.hint") : null),
      level.music !== "none" && [
        h("div", { class: "section-title" }, t("music.title")),
        segmented([["elevenlabs", t("music.elevenlabs")], ["files", t("music.files")]], s.musicSource, set("musicSource")),
        level.music === "sections" && s.musicSource === "elevenlabs" && segmented([["score", t("music.score")], ["tracks", t("music.tracks")]], s.musicShape, set("musicShape")),
        slider(t("music.duck"), { min: -24, max: 0, step: 1, value: s.duckDb, format: db, onCommit: (v) => app.update({ duckDb: v }) }),
      ],
      h("div", { class: "section-title" }, t("density.title")),
      segmented(["fast", "accurate", "every"].map((id) => [id, t(`density.${id}`)]), s.density, set("density")),
      h("div", { class: "hint" }, t("density.hint")),
      field(t("mode.title"), segmented([["review", t("mode.review")], ["auto", t("mode.auto")]], s.autoMode ? "auto" : "review", (v) => set("autoMode")(v === "auto")), s.autoMode && t("mode.auto.hint")),
      h("div", { class: "row links" }, button(t("run.remove"), clean, { kind: "link" })),
      h("div", { class: "footer" }, button(t("run.analyse"), analyse, { kind: "primary wide", disabled: !!missing })),
    ];
  }

  const clean = () =>
    app.guard(async () => {
      const { timeline } = await Session.inspect();
      app.notify(t("run.removed", { n: await removeEarlier(timeline) }), "good");
    });

  /* ---------- running ---------- */

  let cancelled = false;
  const report = (stage, fraction, data) => {
    st.stage = { ...(st.stage && st.stage.stage === stage ? st.stage : {}), stage, fraction, ...data };
    if (st.view === "running") paintStage();
  };
  let stageBox = null, stageShown = "";
  function running() {
    stageBox = h("div", {});
    stageShown = "";
    paintStage();
    return [stageBox, h("div", { class: "row actions" }, button(t("run.cancel"), () => (cancelled = true)))];
  }
  function paintStage() {
    const g = st.stage || { stage: "scan", fraction: 0 }, key = `${g.stage}|${g.rejected || ""}|${g.part || ""}`;
    if (stageBox && key === stageShown && stageBox.bar) {
      stageBox.bar.style.width = `${Math.round(g.fraction * 100)}%`;
      return;
    }
    stageShown = key;
    const bar = h("div", { class: "bar-fill", style: { width: `${Math.round(g.fraction * 100)}%` } });
    stageBox.bar = bar;
    if (g.stage === "waiting") {
      mount(stageBox,
        h("div", { class: "stage-title" }, t("code.title")),
        h("div", { class: "body" }, t("code.step1")),
        h("div", { class: "command" }, g.command.split("\n").map((line) => h("div", {}, line))),
        h("div", { class: "row actions" },
          button(t("code.copy"), () => app.guard(async () => { await copyText(g.command); app.notify(t("code.copied"), "good"); }), { kind: "primary" }),
          button(t("code.folder"), () => uxp().shell.openPath(g.root))),
        h("div", { class: "body" }, t("code.step2")),
        g.rejected && h("div", { class: "note warn" }, t("code.rejected", { error: g.rejected })));
      return;
    }
    const title = t(`stage.${g.stage}`) + (g.parts > 1 ? ` ${g.part}/${g.parts}` : "");
    mount(stageBox, h("div", { class: "stage-title" }, title), h("div", { class: "bar" }, bar));
  }

  async function run(work, back) {
    cancelled = false;
    st.view = "running";
    st.stage = null;
    draw();
    await app.idle();
    const ok = await app.guard(work);
    if (!ok) {
      st.view = back;
      draw();
    }
  }

  const analyse = () =>
    run(async () => {
      const { timeline } = await Session.inspect();
      st.source = timeline;
      st.session = new Session({ settings: { ...s }, keys: { ...app.keys }, report, isCancelled: () => cancelled });
      await st.session.analyse({ timeline, voiceTracks: st.voice || [], notes: st.notes.trim() });
      st.plan = await st.session.plan();
      st.generated = false;
      st.outcome = null;
      const needsFiles = st.plan.music.length && s.musicSource === "files";
      if (s.autoMode && !needsFiles && (st.plan.sfx.length || st.plan.music.length)) {
        await generateNow();
        await placeNow();
      } else {
        st.view = "review";
        draw();
      }
    }, "setup");

  async function generateNow() {
    st.session.settings = { ...s };
    st.outcome = await st.session.generate(st.plan);
    if (Object.keys(st.outcome.learned).length) app.update(st.outcome.learned);
    st.generated = true;
  }
  async function placeNow() {
    st.placed = await st.session.place(st.plan);
    st.view = "done";
    draw();
  }

  /* ---------- review ---------- */

  function review() {
    const { plan, session } = st, credits = estimateCredits(plan, s), filesMissing = plan.music.length && s.musicSource === "files" && !plan.music.some((m) => m.file);
    const strip = drawStrip(app.width(), { ...session.range, energy: session.scan.energy, sfx: plan.sfx, music: plan.music, speech: session.speech });
    const nothing = !plan.sfx.some((x) => x.enabled) && !plan.music.length;
    return [
      strip,
      st.generated && h("div", { class: "note good" }, t("review.ready")),
      plan.summary && h("div", { class: "body" }, rtl(plan.summary)),
      h("div", { class: "section-title" }, `${t("review.sounds")} (${plan.sfx.length})`),
      plan.sfx.length ? plan.sfx.map(soundRow) : h("div", { class: "hint" }, t("review.empty")),
      plan.music.length > 0 && [h("div", { class: "section-title" }, t("review.music")), plan.music.map(musicRow)],
      h("div", { class: "footer" },
        !st.generated && h("div", { class: "hint" }, t("review.credits", { sounds: credits.sounds, credits: credits.sfxCredits.toLocaleString("en-US") }), " ",
          credits.musicCredits ? `+ ${credits.musicCredits.toLocaleString("en-US")}` : credits.musicSeconds ? t("review.music.unknown") : null, " ", !credits.measured && t("review.credits.approx")),
        filesMissing ? h("div", { class: "hint bad" }, t("music.pickfirst")) : null,
        h("div", { class: "row" },
          button(t("run.back"), () => { st.view = "setup"; draw(); }),
          st.generated
            ? button(t("review.place"), () => run(placeNow, "review"), { kind: "primary grow", disabled: nothing })
            : button(t("review.generate"), () => run(async () => { await generateNow(); st.view = "review"; draw(); }, "review"), { kind: "primary grow", disabled: nothing || filesMissing }))),
    ];
  }

  function soundRow(item) {
    const open = st.open === item.id;
    const head = h("div", { class: "row sound-head" },
      press({ class: `check${item.enabled ? " on" : ""}`, role: "checkbox", "aria-checked": String(item.enabled), "aria-label": t("item.enable"), onPress: () => { item.enabled = !item.enabled; draw(); } }),
      press({ class: "time", onPress: () => app.guard(() => movePlayhead(item.time)) }, clock(item.time)),
      h("div", { class: "dot", style: { backgroundColor: COLORS[item.category] } }),
      press({ class: "grow sound-name", "aria-expanded": String(open), onPress: () => { st.open = open ? null : item.id; draw(); } }, rtl(item.label), h("div", { class: "sound-reason" }, rtl(item.reason || t(`cat.${item.category}`)))),
      item.audio && button(t("item.listen"), () => app.guard(() => playPreview(st.session.render(item).channels)), { kind: "small" }),
      button(t(open ? "item.close" : "item.edit"), () => { st.open = open ? null : item.id; draw(); }, { kind: "small" }));
    return h("div", { class: `sound${open ? " open" : ""}${item.enabled ? "" : " off"}` }, head, item.error && h("div", { class: "hint bad" }, t("item.failed", { error: errorText({ code: item.error }) })), open && details(item));
  }

  function details(item) {
    const put = (key) => (v) => (item[key] = v), changed = h("div", { class: "hint" });
    return h("div", { class: "details" },
      field(t("item.prompt"), h("textarea", { class: "textarea ltr", "aria-label": t("item.prompt"), value: item.prompt, onInput: (e) => { item.prompt = e.target.value; item.reuseKey = item.id; if (item.audio) mount(changed, t("item.prompt.changed")); } })),
      changed,
      item.audio && button(t("item.regenerate"), () => app.guard(async () => { await st.session.regenerate(item); draw(); await playPreview(st.session.render(item).channels); })),
      !item.audio && slider(t("item.duration"), { min: 0.5, max: item.category === "ambience" ? 120 : 22, step: 0.1, value: item.duration, format: sec, onInput: put("duration") }),
      field(t("item.preset"), select(PRESET_IDS.map((id) => [id, t(`preset.${id}`)]), item.preset, put("preset"), t("item.preset"))),
      slider(t("item.intensity"), { min: 0, max: 100, step: 1, value: item.intensity, format: (v) => `${v}%`, onInput: put("intensity") }),
      slider(t("item.gain"), { min: -40, max: 6, step: 0.5, value: item.gain, format: db, onInput: put("gain") }),
      slider(t("item.pan"), { min: -1, max: 1, step: 0.05, value: item.pan, format: pan, onInput: put("pan") }),
      slider(t("item.fadein"), { min: 0, max: Math.max(1, item.duration), step: 0.01, value: item.fadeIn, format: sec, onInput: put("fadeIn") }),
      slider(t("item.fadeout"), { min: 0, max: Math.max(1, item.duration), step: 0.01, value: item.fadeOut, format: sec, onInput: put("fadeOut") }),
      slider(t("item.nudge"), { min: -1, max: 1, step: 0.01, value: item.nudge || 0, format: sec, onInput: put("nudge") }),
      field(t("item.sync"), segmented(["start", "peak", "end"].map((id) => [id, t(`sync.${id}`)]), item.sync, (v) => { item.sync = v; draw(); })));
  }

  function musicRow(m) {
    return h("div", { class: "sound" },
      h("div", { class: "row" }, h("div", { class: "time" }, `${clock(m.start)} - ${clock(m.end)}`), h("div", { class: "grow music-mood" }, rtl(m.mood)), h("div", { class: "hint" }, t("music.energy", { n: m.energy }))),
      h("div", { class: "energy" }, h("div", { class: "energy-fill", style: { width: `${m.energy * 10}%` } })),
      s.musicSource === "files"
        ? h("div", { class: "row file" }, button(t("music.file.choose"), () => pickMusic(m), { kind: "small" }), h("div", { class: "grow hint" }, m.file ? basename(m.file) : t("music.file.formats")))
        : !st.generated && field(t("music.styles"), h("input", { type: "text", class: "input ltr", "aria-label": t("music.styles"), value: m.styles.join(", "), onInput: (e) => { const styles = e.target.value.split(",").map((x) => x.trim()).filter(Boolean); if (styles.length) m.styles = styles; } })),
      slider(t("item.gain"), { min: -40, max: 0, step: 0.5, value: m.gain, format: db, onInput: (v) => (m.gain = v) }));
  }

  const pickMusic = (m) =>
    app.guard(async () => {
      const file = await uxp().storage.localFileSystem.getFileForOpening({ types: ["mp3", "wav", "aif", "aiff"] });
      if (!file) return;
      m.file = cleanPath(file.nativePath);
      draw();
    });

  /* ---------- done ---------- */

  function done() {
    const o = st.outcome || {}, failed = o.failed ? o.failed.length : 0;
    return [
      h("div", { class: "stage-title" }, t("done.title")),
      h("div", { class: "body" }, t("done.text", { sounds: st.placed.sounds, music: st.placed.music })),
      o.spent ? h("div", { class: "body" }, t("done.spent", { n: o.spent.toLocaleString("en-US"), left: o.balance.left.toLocaleString("en-US") })) : o.spent === 0 ? h("div", { class: "body" }, t("done.free")) : null,
      failed > 0 && h("div", { class: "note warn" }, t("done.failed", { n: failed })),
      h("div", { class: "body" }, t("done.next")),
      h("div", { class: "row actions" }, button(t("done.edit"), () => app.show("clip"), { kind: "primary" }), button(t("run.again"), () => { st.view = "setup"; draw(); inspect(); })),
    ];
  }

  const VIEWS = { setup, running, review, done };
  draw();
  if (st.view === "setup" && !st.source) inspect();
  return root;
}

async function copyText(text) {
  // UXP's write() takes a plain object keyed by type.
  await navigator.clipboard.write({ "text/plain": text });
}
