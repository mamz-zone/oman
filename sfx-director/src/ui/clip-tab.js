import { DEFAULT_CLIP, NEUTRAL_FX, RATE } from "../core/dsp.js";
import { PRESETS, PRESET_GROUPS, PRESET_IDS } from "../core/presets.js";
import { applyToClip, hearEdit, loadSelectedClip } from "../clip.js";
import { playPreview } from "../premiere/preview.js";
import { button, h, mount, press, segmented, slider, toggle } from "./dom.js";
import { drawEq, drawWave } from "./draw.js";
import { db, rtl, sec, signed, t } from "./i18n.js";

const percent = (n) => `${Math.round(n * 100)}%`, hz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`);
const EQ_LABELS = ["90 Hz", "280 Hz", "1 kHz", "3.5 kHz", "9 kHz"];

/** Editor for one audio clip that is already on the timeline. */
export function clipTab(app) {
  const root = h("div", { class: "page" });
  const state = (app.clipState = app.clipState || { clip: null, settings: null, message: null });
  let timer = null;

  const open = () =>
    app.guard(async () => {
      const clip = await loadSelectedClip();
      state.clip = clip;
      state.settings = copy(clip.settings);
      state.message = null;
      draw();
    });

  function draw() {
    if (!state.clip) {
      mount(root, h("div", { class: "empty" }, h("div", { class: "empty-text" }, t("clip.intro")), button(t("clip.load"), open, { kind: "primary" })));
      return;
    }
    const { clip, settings: s } = state, fx = { ...NEUTRAL_FX, ...s.fx }, length = clip.stereo[0].length / RATE;
    const wave = h("div", {}), eq = h("div", {});
    const paint = () => mount(wave, drawWave(hearEdit(clip, s)));
    // Rendering long clips takes a moment, so wait until the slider rests.
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(paint, length > 12 ? 700 : 180);
    };
    const set = (key) => (v) => { s[key] = v; refresh(); };
    const setFx = (key) => (v) => { s.fx = { ...s.fx, [key]: v }; refresh(); };
    const eqPaint = () => mount(eq, drawEq(s.fx));
    const setEq = (i) => (v) => { const bands = [...(s.fx.eq || NEUTRAL_FX.eq)]; bands[i] = v; s.fx = { ...s.fx, eq: bands }; eqPaint(); refresh(); };
    const cut = (key, label, lo, hi) =>
      slider(label, { min: 0, max: 100, step: 1, value: (Math.log(fx[key] / lo) / Math.log(hi / lo)) * 100, format: (v) => hz(lo * (hi / lo) ** (v / 100)), onInput: (v) => { s.fx = { ...s.fx, [key]: lo * (hi / lo) ** (v / 100) }; eqPaint(); refresh(); } });
    const fxSlider = (key, label, min = 0, max = 1, format = percent, step = 0.01) => slider(label, { min, max, step, value: fx[key], format, reset: NEUTRAL_FX[key], onInput: setFx(key) });

    mount(
      root,
      h("div", { class: "clip-head row" }, h("div", { class: "clip-name grow" }, rtl(clip.name)), button(t("clip.load"), open, { kind: "small" })),
      wave,
      h("div", { class: "row actions" },
        button(t("clip.original"), () => app.guard(() => playPreview(clip.stereo.map((c) => c.slice())))),
        button(t("clip.listen"), () => app.guard(() => playPreview(hearEdit(clip, s)))),
        button(t("clip.reset"), () => { state.settings = clip.entry.kind === "sfx" ? { ...copy(DEFAULT_CLIP), trimStart: s.trimStart, gain: s.gain } : { ...copy(DEFAULT_CLIP), fadeIn: 0, fadeOut: 0 }; draw(); }),
      ),
      state.message && h("div", { class: "note good" }, state.message),
      h("div", { class: "section-title" }, t("clip.presets")),
      PRESET_GROUPS.filter((g) => g !== "basic").map((group) =>
        h("div", { class: "preset-group" }, h("div", { class: "group-label" }, t(`group.${group}`)),
          h("div", { class: "chips" }, PRESET_IDS.filter((id) => PRESETS[id].group === group).map((id) => press({ class: `chip${s.preset === id ? " on" : ""}`, onPress: () => { s.preset = s.preset === id ? "none" : id; draw(); } }, t(`preset.${id}`))))),
      ),
      slider(t("clip.intensity"), { min: 0, max: 150, step: 1, value: s.intensity, format: (v) => `${v}%`, onInput: set("intensity"), disabled: s.preset === "none" }),
      h("div", { class: "section-title" }, t("clip.fades")),
      slider(t("item.fadein"), { min: 0, max: Math.max(0.5, Math.min(10, length)), step: 0.01, value: s.fadeIn, format: sec, onInput: set("fadeIn") }),
      slider(t("item.fadeout"), { min: 0, max: Math.max(0.5, Math.min(10, length)), step: 0.01, value: s.fadeOut, format: sec, onInput: set("fadeOut") }),
      h("div", { class: "field-label" }, t("clip.curve")),
      segmented(["smooth", "linear", "equal", "slow", "fast"].map((id) => [id, t(`curve.${id}`)]), s.fadeCurve, (v) => { s.fadeCurve = v; draw(); }),
      h("div", { class: "section-title" }, t("clip.eq")),
      eq,
      EQ_LABELS.map((label, i) => slider(label, { min: -18, max: 18, step: 0.5, value: (s.fx.eq || NEUTRAL_FX.eq)[i], format: db, reset: 0, onInput: setEq(i) })),
      cut("lowCut", t("clip.lowcut"), 20, 4000),
      cut("highCut", t("clip.highcut"), 200, 20000),
      h("div", { class: "section-title" }, t("clip.level")),
      slider(t("item.gain"), { min: -24, max: 18, step: 0.5, value: s.gain, format: db, reset: 0, onInput: set("gain") }),
      slider(t("item.pan"), { min: -1, max: 1, step: 0.05, value: s.pan, format: pan, reset: 0, onInput: set("pan") }),
      slider(t("item.panend"), { min: -1, max: 1, step: 0.05, value: s.panEnd ?? s.pan, format: pan, reset: 0, onInput: set("panEnd") }),
      fxSlider("pitch", t("clip.pitch"), -12, 12, (n) => t("unit.st", { n: signed(n, 1) }), 0.5),
      fxSlider("speed", t("clip.speed"), 0.5, 2, percent),
      slider(t("clip.trimstart"), { min: 0, max: Math.max(0.1, length * 0.9), step: 0.01, value: s.trimStart, format: sec, onInput: set("trimStart") }),
      slider(t("clip.trimend"), { min: 0, max: Math.max(0.1, length * 0.9), step: 0.01, value: s.trimEnd, format: sec, onInput: set("trimEnd") }),
      toggle(t("clip.reverse"), s.reverse, (v) => { s.reverse = v; draw(); }),
      h("div", { class: "section-title" }, t("clip.space")),
      fxSlider("reverb", t("clip.reverb")), fxSlider("reverbSize", t("clip.size")),
      fxSlider("delay", t("clip.delay")), fxSlider("delayTime", t("clip.delaytime"), 0.03, 1, sec),
      fxSlider("width", t("clip.width"), 0, 2), fxSlider("chorus", t("clip.chorus")),
      h("div", { class: "section-title" }, t("clip.character")),
      fxSlider("punch", t("clip.punch"), -1, 1), fxSlider("comp", t("clip.comp")), fxSlider("multiband", t("clip.multiband")), fxSlider("drive", t("clip.drive")), fxSlider("crush", t("clip.crush")),
      h("div", { class: "footer" }, button(t("clip.apply"), apply, { kind: "primary wide" })),
    );
    eqPaint();
    paint();
  }

  const apply = () =>
    app.guard(async () => {
      state.clip = await applyToClip(state.clip, copy(state.settings));
      state.settings = copy(state.clip.settings);
      state.message = t("clip.applied");
      draw();
      app.scrollTop();
    });

  draw();
  return root;
}

export const pan = (v) => (Math.abs(v) < 0.03 ? "C" : `${v < 0 ? "L" : "R"} ${Math.round(Math.abs(v) * 100)}`);
const copy = (s) => ({ ...s, fx: { ...s.fx, ...(s.fx && s.fx.eq ? { eq: [...s.fx.eq] } : {}) } });
