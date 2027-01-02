import { h, mount } from "./dom.js";
import { animate, calm, enter, loop } from "./motion.js";

const BARS = 44, HIGH = 56;
/** The waveform of the brand: the same shape as on its covers. */
const shape = (i) => 0.18 + 0.82 * Math.abs(Math.sin(i * 0.93 + 0.4) * Math.cos(i * 0.31 + 0.9));

const WIDE = 20, TALL = 34;
/**
 * The number, on rollers: one for each digit, and a sign that stays in line with
 * them. A roller counts on past nine, so it always turns the same way, and one
 * that has nothing to show yet takes no room.
 */
function createRollers() {
  const rollers = [100, 10, 1].map((worth) => {
    const faces = [h("div", { class: "digit-face" }), h("div", { class: "digit-face" })];
    return { worth, faces, el: h("div", { class: "digit" }, faces), at: 0, goal: 0, drawn: null };
  });
  const draw = (r) => {
    // A digit in front of the number opens its place as it arrives. Until then it is empty, not merely narrow.
    const width = r.worth > 1 ? Math.min(1, r.at) * WIDE : WIDE, waits = width < 2, low = Math.floor(r.at), part = r.at - low, turn = waits ? -1 : low;
    if (r.drawn !== turn) {
      r.drawn = turn;
      r.faces.forEach((f, i) => mount(f, waits || (low + i === 0 && r.worth > 1) ? "" : String((low + i) % 10)));
    }
    // A digit fades with its distance, so that it is never seen cut off at the edge.
    r.faces.forEach((f, i) => Object.assign(f.style, { top: `${((i - part) * TALL).toFixed(1)}px`, opacity: (1 - Math.abs(i - part)).toFixed(2) }));
    r.el.style.width = `${(waits ? 0 : width).toFixed(1)}px`;
  };
  rollers.forEach(draw);
  return {
    el: h("div", { class: "load-number", "aria-hidden": "true" }, rollers.map((r) => r.el), h("div", { class: "load-sign" }, "%")),
    show: (whole) => rollers.forEach((r) => (r.goal = Math.floor(whole / r.worth))),
    /** Turn on for a while. Without a time, or when less movement is asked for, arrive at once. */
    turn(seconds = Infinity) {
      for (const r of rollers) {
        if (r.at === r.goal) continue;
        r.at += (r.goal - r.at) * (calm() ? 1 : 1 - Math.exp(-seconds / 0.06));
        if (r.goal - r.at < 0.01) r.at = r.goal;
        draw(r);
      }
    },
  };
}

/** One line of text that changes: the old words leave upwards while the new ones arrive from below. */
function createCaption() {
  const now = h("div", {}), el = h("div", { class: "load-title grow" }, now), words = (text) => text.replace(/[\d/.,%]+/g, "");
  let text = "", at = 0;
  return {
    el,
    say(next) {
      if (next === text) return;
      // A count that goes on, or words that change faster than they can be read, are simply replaced.
      const roll = text && !calm() && words(next) !== words(text) && Date.now() - at > 400, old = text;
      text = next;
      at = Date.now();
      mount(now, next);
      if (!roll) return;
      const gone = h("div", { class: "load-gone", "aria-hidden": "true" }, old);
      el.appendChild(gone);
      animate({
        time: 160,
        draw: (p) => { gone.style.opacity = String(1 - p); gone.style.transform = `translateY(${(-10 * p).toFixed(1)}px)`; },
        end: () => gone.parentNode && gone.parentNode.removeChild(gone),
      });
      enter(now, { rise: 12, time: 280, delay: 60 });
    },
  };
}

/**
 * The loading view: a waveform that a playhead crosses from 0 to 100 %. What has
 * been played is white. `progress` says how far the work is; what is shown follows
 * it smoothly, never turns back, and reaches 100 % before the loader leaves.
 */
export function createLoader(progress) {
  const bars = Array.from({ length: BARS }, (_, i) => h("div", { class: "wave-bar", style: { left: `${((i / BARS) * 100).toFixed(3)}%` } }));
  const head = h("div", { class: "wave-head" }, h("div", { class: "wave-grip" })), number = createRollers(), title = createCaption();
  const el = h("div", { class: "loader", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100" },
    h("div", { class: "corner corner-a" }), h("div", { class: "corner corner-b" }), h("div", { class: "corner corner-c" }), h("div", { class: "corner corner-d" }),
    h("div", { class: "row" }, title.el, number.el), h("div", { class: "load-wave" }, bars, head));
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
      number.show(whole);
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
    say: title.say,
    start() {
      loop((seconds) => {
        clock += seconds;
        const goal = progress.read();
        // Close most of the distance quickly; at the end, all of it.
        shown = Math.max(shown, shown + (goal - shown) * (1 - Math.exp(-seconds / (goal === 1 ? 0.07 : 0.22))));
        if (goal === 1 && shown > 0.995) shown = 1;
        draw();
        number.turn(seconds);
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
      await new Promise((resolve) => setTimeout(resolve, 260));
      number.turn();
      running = false;
    },
  };
}
