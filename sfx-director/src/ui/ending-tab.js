import { ENDINGS, NEEDS_SOUND } from "../core/ending.js";
import { applyEnding, currentMusic, gatherSounds, hearEnding, lengthRange, loadMusic, makeEnding, removeEnding } from "../ending.js";
import { playPreview } from "../premiere/preview.js";
import { chooseFolder } from "../services/library.js";
import { sleep } from "../services/host.js";
import { button, h, mount, press, segmented, slider, toggle } from "./dom.js";
import { drawWave } from "./draw.js";
import { ltr, rtl, sec, signed, t } from "./i18n.js";

const clock = (s) => ltr(`${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`);

/** Ends the music on the timeline at the playhead, in the way the user picks by ear. */
export function endingTab(app) {
  const root = h("div", { class: "page" }), state = (app.endingState = app.endingState || { music: null, kind: null, sounds: {}, take: 0, message: null });
  const s = () => ({ where: "playhead", snap: true, amount: 100, from: app.settings.source === "folder" && app.settings.libraryFolder ? "folder" : "music", lengths: {}, ...app.settings.ending });
  const save = (changes) => app.update({ ending: { ...s(), ...changes } });
  let timer = null;

  const take = (music, message = null) => {
    state.music = music;
    state.made = null;
    state.message = message;
    if (!state.kind) state.kind = music.kind || music.suggestion.kind;
  };
  const open = (again) =>
    app.guard(async () => {
      if (state.message) { state.message = null; draw(); }
      take(await loadMusic({ ...s(), again }));
      if (!again) state.kind = state.music.kind || state.music.suggestion.kind;
      draw();
    });

  /** The ending as it is set now; made once and kept until something changes. */
  async function make() {
    const { music, kind } = state, o = s(), length = o.lengths[kind], from = NEEDS_SOUND[kind] ? o.from : "music", soundKey = `${kind} ${from} ${state.take} ${app.settings.libraryFolder}`, key = JSON.stringify([soundKey, length, o.amount]);
    if (state.made && state.made.key === key) return state.made;
    if (from !== "music" && !state.sounds[soundKey]) {
      app.notify(t(`end.wait.${from}`), "warn");
      await sleep(30);
      state.sounds = { [soundKey]: await gatherSounds(kind, from, { settings: app.settings, keys: app.keys, library: music.library, take: state.take, seconds: length || lengthRange(music, kind)[2] }) };
      app.notify(null);
    }
    const found = state.sounds[soundKey] || { sounds: {}, names: [] };
    state.made = { key, ...makeEnding(music, { kind, length, amount: o.amount, sounds: found.sounds }), names: found.names, missing: from === "folder" && Object.keys(found.sounds).length < NEEDS_SOUND[kind].length };
    return state.made;
  }
  /** The music as it is on the timeline now, before anything is changed there. */
  const refresh = async () => {
    const now = await currentMusic(state.music);
    if (now !== state.music) take(now);
    return now;
  };
  const listen = () =>
    app.guard(async () => {
      const made = await make();
      draw();
      await playPreview(hearEnding(state.music, made));
    });
  const choose = (kind) => {
    if (app.busy) return;
    state.kind = kind;
    state.take = 0;
    state.message = null;
    listen();
  };
  const apply = () =>
    app.guard(async () => {
      const music = await refresh(), made = await make(), result = await applyEnding(music, made);
      const notes = [t("end.applied", { name: t(`end.${made.kind}`), time: clock(music.stop) }), !result.kept && t("end.volume"), result.extras > 0 && t("end.effects")].filter(Boolean).join(" ");
      take(await loadMusic({ ...s(), again: music, keep: true }), notes);
      draw();
      app.scrollTop();
    });
  const restore = () =>
    app.guard(async () => {
      const music = await refresh();
      try {
        await removeEnding(music);
      } catch (error) {
        state.music = null;
        draw();
        throw error;
      }
      take(await loadMusic({ ...s(), again: music, keep: true }), t("end.restored"));
      draw();
      app.scrollTop();
    });
  const change = (changes, again = false) => {
    save(changes);
    if (again) open(state.music);
    else later();
  };
  /** Draw the new shape when the slider rests. */
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => !app.busy && app.tab === "ending" && app.guard(async () => { await make(); paint(); }), 350);
  };
  let wave = null;
  const paint = () => wave && state.made && mount(wave, drawWave(hearEnding(state.music, state.made)));

  function draw() {
    if (!state.music) {
      mount(root, h("div", { class: "empty" }, h("div", { class: "empty-text" }, t("end.intro")), button(t("end.load"), () => open(), { kind: "primary" })));
      return;
    }
    const { music, kind, made } = state, o = s(), [lo, hi, usual] = lengthRange(music, kind), moved = music.stop - music.wished, extra = NEEDS_SOUND[kind];
    wave = h("div", {});
    mount(
      root,
      h("div", { class: "clip-head row" }, h("div", { class: "clip-name grow" }, rtl(music.name)), button(t("end.load"), () => open(), { kind: "small" })),
      state.message && h("div", { class: "note good" }, state.message),
      h("div", { class: "section-title" }, t("end.where")),
      h("div", { class: "row" }, h("div", { class: "end-time ltr" }, clock(music.stop)), h("div", { class: "grow hint end-moved" }, music.onNote && Math.abs(moved) > 0.004 ? t("end.moved", { n: signed(moved, 2) }) : music.onNote ? t("end.on") : o.snap ? t("end.nonote") : ""), button(t("end.refresh"), () => open(music), { kind: "small" })),
      segmented([["playhead", t("end.playhead")], ["end", t("end.clipend")]], o.where, (v) => change({ where: v }, true)),
      o.where === "playhead" && music.source === "end" && h("div", { class: "hint" }, t("end.outside")),
      toggle(t("end.snap"), o.snap, (v) => change({ snap: v }, true)),
      h("div", { class: "section-title" }, t("end.choose")),
      h("div", { class: "endings" }, ENDINGS.map((id) =>
        press({ class: `ending${id === kind ? " on" : ""}`, role: "radio", "aria-checked": String(id === kind), onPress: () => choose(id) },
          h("div", { class: "row" }, h("div", { class: "ending-name grow" }, t(`end.${id}`)), id === music.suggestion.kind && h("div", { class: "ending-tag" }, t("end.suggested")), id === music.kind && h("div", { class: "ending-tag placed" }, t("end.placed"))),
          h("div", { class: "hint" }, t(`end.${id}.hint`))))),
      made && wave,
      slider(t("end.length"), { min: lo, max: Math.max(lo + 0.1, hi), step: 0.1, value: Math.max(lo, Math.min(hi, o.lengths[kind] || usual)), format: sec, reset: usual, onInput: (v) => change({ lengths: { ...o.lengths, ...s().lengths, [kind]: v } }) }),
      kind !== "fade" && slider(t(`end.amount.${kind === "filter" ? "filter" : extra ? "sound" : "echo"}`), { min: 0, max: 150, step: 5, value: o.amount, format: (v) => ltr(`${v}%`), reset: 100, onInput: (v) => change({ amount: v }) }),
      extra && [
        h("div", { class: "field-label end-from" }, t(`end.from.${kind}`)),
        segmented(["music", "folder", "eleven"].map((id) => [id, t(`end.from.${id}`)]), o.from, (v) => { state.take = 0; save({ from: v }); draw(); }),
        h("div", { class: "hint" }, t(`end.from.${o.from}.hint`)),
        o.from === "folder" && !app.settings.libraryFolder && button(t("lib.choose"), () => app.guard(async () => { const path = await chooseFolder(); if (path) app.update({ libraryFolder: path }); draw(); }), { kind: "small" }),
        o.from !== "music" && made && h("div", { class: "row links" }, h("div", { class: "hint grow" }, made.missing ? t("end.missing") : rtl(made.names.join("، "))), button(t("end.another"), () => { state.take++; listen(); }, { kind: "small" })),
      ],
      h("div", { class: "footer" },
        h("div", { class: "row actions" }, button(t("end.listen"), listen), music.old && button(t("end.restore"), restore)),
        button(t(music.old ? "end.swap" : "end.apply"), apply, { kind: "primary wide" })),
    );
    paint();
  }

  draw();
  return root;
}
