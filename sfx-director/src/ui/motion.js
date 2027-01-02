/**
 * Movement, drawn frame by frame: UXP has neither CSS transitions nor keyframes.
 *
 * Three rules keep it harmless. Nothing ever waits for a movement to end (a click
 * acts at once); every movement clears what it wrote, so the stylesheet alone
 * decides how things look at rest; and where the host does not know `transform`,
 * the same moment is still visible as a change of opacity.
 */

/** A CSS cubic-bezier, solved by halving: exact enough for a few dozen frames. */
export function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 18; i++) {
      t = (lo + hi) / 2;
      if (at(x1, x2, t) < x) lo = t;
      else hi = t;
    }
    return at(y1, y2, t);
  };
}
/** Things that answer or arrive start fast; things that travel across the panel start and stop gently. */
export const OUT = bezier(0.23, 1, 0.32, 1), IN_OUT = bezier(0.77, 0, 0.175, 1);
export const TIME = { press: 120, release: 180, glide: 220, enter: 220, ring: 460 };

let reduce = null;
/** People can ask their system for less movement. */
export function calm() {
  if (reduce === null) {
    try {
      reduce = !!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      reduce = false;
    }
  }
  return reduce;
}

/** The next frame. A timer runs beside it, because a hidden panel or an older host may never send one. */
function nextFrame(work) {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    work();
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(once);
  setTimeout(once, typeof requestAnimationFrame === "function" ? 50 : 16);
}

/** Call `draw(0..1)` until the time is over, then `end`. `since` continues a movement that began on an element redrawn meanwhile. */
export function animate({ time, ease = OUT, draw, end, delay = 0, since = Date.now() }) {
  let stopped = false;
  const finish = () => {
    stopped = true;
    if (end) end();
  };
  const step = () => {
    if (stopped) return;
    const p = (Date.now() - since - delay) / time;
    try {
      if (p >= 1) {
        draw(1);
        return finish();
      }
      draw(ease(Math.max(0, p)));
    } catch {
      return finish();
    }
    nextFrame(step);
  };
  step();
  return () => !stopped && finish();
}

/** Call `draw(seconds since the last frame)` for as long as `alive()` says so. */
export function loop(draw, alive) {
  let last = Date.now();
  const step = () => {
    if (!alive()) return;
    const now = Date.now();
    draw(Math.min(0.1, (now - last) / 1000));
    last = now;
    nextFrame(step);
  };
  step();
}

const mix = (a, b, p) => a + (b - a) * p;

/** Let an element arrive: it fades in and rises a little. */
export function enter(el, { delay = 0, rise = 6, time = TIME.enter } = {}) {
  if (calm()) return;
  animate({
    time, delay,
    draw: (p) => { el.style.opacity = String(p); el.style.transform = `translateY(${((1 - p) * rise).toFixed(2)}px)`; },
    end: () => { el.style.opacity = ""; el.style.transform = ""; },
  });
}
/** A new view arrives from top to bottom, quickly enough that nobody waits for it. What lies far below the panel is simply there. */
export const enterAll = (parent) => Array.from(parent.children).slice(0, 48).forEach((el, i) => enter(el, { delay: Math.min(i, 13) * 22 }));

/* ---------- buttons ---------- */

/** How far each kind of element gives way under the finger. Large ones move less. */
const GIVE = { btn: 0.965, chip: 0.95, "seg-item": 0.97, check: 0.86, level: 0.985, ending: 0.99, toggle: 1, tab: 1, "select-head": 1, "select-item": 1 };
const RING = { btn: 1, level: 1, ending: 1 };
const kindOf = (el) => String(el.className).split(" ")[0];
const isLink = (el) => / link\b/.test(String(el.className));

function sink(el, to, time) {
  const give = isLink(el) ? 1 : GIVE[kindOf(el)] ?? 1, from = el.sunk || 0;
  if (el.stopSink) el.stopSink();
  el.stopSink = animate({
    time,
    draw: (p) => {
      el.sunk = mix(from, to, p);
      el.style.opacity = String(mix(1, 0.84, el.sunk));
      if (give < 1 && !calm()) el.style.transform = `scale(${mix(1, give, el.sunk).toFixed(4)})`;
    },
    end: () => {
      if (el.sunk) return;
      el.style.opacity = "";
      el.style.transform = "";
    },
  });
}

/** A ring spreads from where the button was touched, like sound from its source. */
function ring(el, x, y, since) {
  if (calm() || !RING[kindOf(el)] || isLink(el)) return;
  const box = el.getBoundingClientRect(), far = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  if (!(far > 0)) return;
  const wave = document.createElement("div");
  wave.className = "ring";
  el.appendChild(wave);
  animate({
    time: TIME.ring, since,
    draw: (p) => {
      const r = 6 + far * p;
      Object.assign(wave.style, { left: `${(x - r).toFixed(1)}px`, top: `${(y - r).toFixed(1)}px`, width: `${(2 * r).toFixed(1)}px`, height: `${(2 * r).toFixed(1)}px`, borderRadius: `${r.toFixed(1)}px`, opacity: String(0.55 * (1 - p)) });
    },
    end: () => wave.parentNode && wave.parentNode.removeChild(wave),
  });
}

/** Elements that look the same as this one, in the order of the page. */
const twins = (el, root) => Array.from(root.querySelectorAll(`.${kindOf(el)}`)).filter((x) => x.textContent === el.textContent);

/**
 * Make an element answer the finger. Returns `acted`, to be called right after
 * the click has done its work: most clicks redraw the page, and the movement
 * then goes on with the element that took the place of the old one.
 */
export function pressable(el) {
  let held = null;
  const down = (event) => {
    // Hosts that send pointer events also send mouse events for the same press.
    if (held || (event.button !== undefined && event.button > 0)) return;
    const box = el.getBoundingClientRect(), root = document.getElementById("app");
    held = { at: Date.now(), x: event.clientX - box.left, y: event.clientY - box.top, place: root ? twins(el, root).indexOf(el) : -1 };
    sink(el, 1, TIME.press);
    ring(el, held.x, held.y, held.at);
  };
  const up = () => {
    if (!held) return;
    sink(el, 0, TIME.release);
    const was = held;
    // The click comes after this event, and still needs to know where the press was.
    setTimeout(() => held === was && (held = null), 60);
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("mousedown", down);
  for (const name of ["pointerup", "mouseup", "pointerleave", "mouseleave", "pointercancel"]) el.addEventListener(name, up);
  return () => {
    const was = held, root = document.getElementById("app");
    if (!was || !root || root.contains(el)) return;
    const next = twins(el, root)[was.place];
    if (!next) return;
    next.sunk = el.sunk || 0;
    sink(next, 0, TIME.release);
    ring(next, was.x, was.y, was.at);
  };
}

/* ---------- things that slide from one place to another ---------- */

const moves = {};
/** Remember a slide, so that the control drawn after the change continues it. */
export const startMove = (key, from, to) => (moves[key] = { from, to, at: Date.now() });
export const moveOf = (key, to) => {
  const m = moves[key];
  return m && m.to === to && Date.now() - m.at < TIME.glide ? m : null;
};

/** Slide `el` between two sets of numbers, such as `{ left: 0 }` and `{ left: 50 }`. */
export function glide(el, from, to, unit, { since, end } = {}) {
  const names = Object.keys(to);
  animate({
    time: TIME.glide, ease: IN_OUT, since,
    draw: (p) => { for (const n of names) el.style[n] = `${mix(from[n], to[n], p).toFixed(3)}${unit}`; },
    end: () => { for (const n of names) el.style[n] = ""; if (end) end(); },
  });
}
