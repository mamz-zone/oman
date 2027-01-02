import { h, mount } from "./dom.js";
import { ltr } from "./i18n.js";
import { calm, loop } from "./motion.js";

const BARS = 44, HIGH = 56;
/** The waveform of the brand: the same shape as on its covers. */
const shape = (i) => 0.18 + 0.82 * Math.abs(Math.sin(i * 0.93 + 0.4) * Math.cos(i * 0.31 + 0.9));

/**
 * The loading view: a waveform that a playhead crosses from 0 to 100 %. What has
 * been played is white. `progress` says how far the work is; what is shown follows
 * it smoothly, never turns back, and reaches 100 % before the loader leaves.
 */
export function createLoader(progress) {
  const bars = Array.from({ length: BARS }, (_, i) => h("div", { class: "wave-bar", style: { left: `${((i / BARS) * 100).toFixed(3)}%` } }));
  const head = h("div", { class: "wave-head" }, h("div", { class: "wave-grip" })), number = h("div", { class: "load-number ltr" }), title = h("div", { class: "load-title grow" });
  const el = h("div", { class: "loader", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100" },
    h("div", { class: "corner corner-a" }), h("div", { class: "corner corner-b" }), h("div", { class: "corner corner-c" }), h("div", { class: "corner corner-d" }),
    h("div", { class: "row" }, title, number), h("div", { class: "load-wave" }, bars, head));
  let shown = 0, running = true, said = -1, played = -1, clock = 0, arrived = null;

  const size = (i, lift) => {
    const height = Math.max(4, Math.round(HIGH * Math.min(1, shape(i) * lift)));
    Object.assign(bars[i].style, { height: `${height}px`, top: `${Math.round((HIGH - height) / 2)}px` });
  };
  const draw = () => {
    const at = shown * BARS, whole = Math.floor(shown * 100 + 1e-6), edge = Math.floor(at + 1e-6);
    head.style.left = `${(shown * 100).toFixed(2)}%`;
    if (whole !== said) {
      said = whole;
      mount(number, ltr(`${whole}%`));
      el.setAttribute("aria-valuenow", String(whole));
    }
    if (edge !== played) {
      for (let i = Math.max(0, played); i < Math.min(BARS, edge); i++) bars[i].className = "wave-bar on";
      played = edge;
    }
    // Only the bars around the playhead sound; the rest lie still.
    if (!calm()) for (let i = Math.max(0, edge - 6); i < Math.min(BARS, edge + 5); i++) size(i, 1 + 0.35 * Math.max(0, 1 - Math.abs(i - at) / 5) * Math.sin(clock * 9 + i * 1.3));
  };
  for (let i = 0; i < BARS; i++) size(i, 1);
  draw();

  return {
    el,
    say: (text) => mount(title, text),
    start() {
      loop((seconds) => {
        clock += seconds;
        const goal = progress.read();
        // Close most of the distance quickly; at the end, all of it.
        shown = Math.max(shown, shown + (goal - shown) * (1 - Math.exp(-seconds / (goal === 1 ? 0.07 : 0.22))));
        if (goal === 1 && shown > 0.995) shown = 1;
        draw();
        if (shown === 1 && arrived) arrived();
      }, () => running);
      return this;
    },
    stop() {
      running = false;
    },
    /** The work is done: run to 100 %, let it be seen for a moment, and stop. Never longer than about a second. */
    async finish() {
      if (!running) return;
      progress.finish();
      await new Promise((resolve) => { arrived = resolve; setTimeout(resolve, 900); });
      shown = 1;
      draw();
      await new Promise((resolve) => setTimeout(resolve, 220));
      running = false;
    },
  };
}
