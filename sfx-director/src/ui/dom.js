import { isRtl } from "./i18n.js";
import { animate, calm, isMoving, pop, pressable, startMove, startPop, SWITCH, TIME, travel, unfold } from "./motion.js";

let direction = null;
/** Set when the host shows direction marks as visible characters; text then relies on `dir`. */
export const setTextDirection = (value) => (direction = value);

/** Tiny element builder. Uses only DOM calls UXP documents. */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (direction && children.length && children.every((c) => typeof c === "string" || !c)) el.setAttribute("dir", direction);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "style") Object.assign(el.style, value);
    else if (key.startsWith("on")) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "value") el.value = value;
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  add(el, children);
  return el;
}

function add(el, children) {
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    if (Array.isArray(child)) add(el, child);
    else el.appendChild(typeof child === "object" ? child : document.createTextNode(String(child)));
  }
}

export function mount(parent, ...children) {
  while (parent.firstChild) parent.removeChild(parent.firstChild);
  add(parent, children);
}

/** A click target that also answers Enter and Space. */
export function press(props, ...children) {
  const { onPress, disabled, class: cls = "", ...rest } = props;
  let acted = null;
  const run = (event) => {
    if (disabled) return;
    event.preventDefault();
    onPress(event);
    if (acted && event.type === "click") acted();
  };
  const el = h(
    "div",
    {
      role: "button",
      tabindex: disabled ? "-1" : "0",
      "aria-disabled": disabled ? "true" : undefined,
      class: `${cls}${disabled ? " disabled" : ""}`,
      onClick: run,
      onKeydown: (e) => (e.key === "Enter" || e.key === " ") && run(e),
      ...rest,
    },
    ...children,
  );
  if (!disabled) acted = pressable(el);
  return el;
}

export const button = (label, onPress, { kind = "", disabled } = {}) => press({ class: `btn ${kind}`, disabled, onPress }, label);

/** One choice of a few. The mark slides from the old choice to the new one; the keyboard moves it at once. */
export function segmented(options, value, onChange, cls = "") {
  const count = options.length, key = `seg ${options.map(([, label]) => label).join("|")}`, name = `seg ${cls}`.trim();
  const place = (id) => {
    const i = options.findIndex(([x]) => x === id), at = isRtl() ? count - 1 - i : i;
    return { left: (at / count) * 100, right: ((at + 1) / count) * 100 };
  };
  const thumb = h("div", { class: "seg-thumb" });
  const slide = () => {
    box.className = `${name} moving`;
    travel(thumb, key, "%", () => (box.className = name));
  };
  const choose = (id) => (event) => {
    if (id === value) return;
    if (event.type === "click" && !calm() && options.some(([x]) => x === value)) {
      startMove(key, place(value), place(id));
      slide();
    }
    onChange(id);
  };
  const box = h("div", { class: name, role: "radiogroup" },
    h("div", { class: "seg-rail" }, thumb, options.map(([id, label]) => press({ class: `seg-item${id === value ? " on" : ""}`, role: "radio", "aria-checked": String(id === value), onPress: choose(id) }, label))));
  if (isMoving(key, place(value))) slide();
  return box;
}

/** Where the dot of a switch lies, and how it leans towards the other side while it is held. */
const DOT = { off: { left: 2, right: 18 }, on: { left: 18, right: 34 } }, HELD = { off: { left: 2, right: 21, stay: true }, on: { left: 15, right: 34, stay: true } };
export function toggle(label, value, onChange) {
  const key = `toggle ${label}`, dot = h("div", { class: "toggle-dot" }), side = value ? "on" : "off";
  const go = (to) => {
    startMove(key, DOT[side], to, SWITCH);
    travel(dot, key, "px");
  };
  const flip = (event) => {
    if (event.type === "click" && !calm()) go(DOT[value ? "off" : "on"]);
    onChange(!value);
  };
  const el = press({ class: `toggle${value ? " on" : ""}`, role: "switch", "aria-checked": String(!!value), onPress: flip }, h("div", { class: "toggle-track" }, dot), h("div", { class: "toggle-label" }, label));
  let held = false;
  const hold = (on) => (event) => {
    if (held === on || calm() || (on && event.button > 0)) return;
    held = on;
    go((on ? HELD : DOT)[side]);
  };
  for (const name of ["pointerdown", "mousedown"]) el.addEventListener(name, hold(true));
  for (const name of ["pointerup", "mouseup", "pointerleave", "mouseleave", "pointercancel"]) el.addEventListener(name, hold(false));
  if (isMoving(key, DOT[side])) travel(dot, key, "px");
  return el;
}

/** A box to tick. `key` names it among others with the same label, so that only the one just ticked springs. */
export function check(on, onPress, label, key = label) {
  const tick = on && h("img", { class: "tick", src: "brand/tick.png", alt: "" });
  const set = (event) => {
    if (!on && event.type === "click" && !calm()) startPop(key);
    onPress(event);
  };
  if (tick) pop(tick, key, { box: 16, full: 12 });
  return press({ class: `check${on ? " on" : ""}`, role: "checkbox", "aria-checked": String(on), "aria-label": label, onPress: set }, tick);
}

/**
 * Labelled slider drawn from plain elements. The host's own range input does not
 * render or respond reliably in UXP, so nothing here depends on it. Drag, click
 * on the line, use the arrow keys, or double-click to return to `reset`.
 */
export function slider(label, { min, max, step, value, format = String, onInput, onCommit, disabled, reset }) {
  const caption = h("div", { class: "slider-value" }, format(value));
  const fill = h("div", { class: "slider-fill" }), knob = h("div", { class: "slider-knob" });
  const line = h("div", { class: "slider-line" }, fill, knob);
  const hit = h("div", { class: "slider-hit", role: "slider", tabindex: "0", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max }, line);
  const decimals = (String(step).split(".")[1] || "").length;
  let current = value;

  const show = () => {
    const at = `${Math.max(0, Math.min(1, (current - min) / (max - min || 1))) * 100}%`;
    fill.style.width = at;
    knob.style.left = at;
    mount(caption, format(current));
    hit.setAttribute("aria-valuenow", String(current));
  };
  const change = (next) => {
    const clean = Number(Math.max(min, Math.min(max, min + Math.round((next - min) / step) * step)).toFixed(decimals));
    if (clean === current) return;
    current = clean;
    show();
    if (onInput) onInput(current);
  };
  const commit = () => onCommit && onCommit(current);
  /** The knob grows while it is held, so it can be seen beside the finger. */
  const hold = (held) => !calm() && animate({
    time: TIME.press,
    draw: (p) => {
      const more = 4 * (held ? p : 1 - p), size = `${(14 + more).toFixed(2)}px`;
      Object.assign(knob.style, { width: size, height: size, top: `${(-5 - more / 2).toFixed(2)}px`, marginLeft: `${(-7 - more / 2).toFixed(2)}px`, borderRadius: `${(7 + more / 2).toFixed(2)}px` });
    },
    end: () => { if (!held) for (const x of ["width", "height", "top", "marginLeft", "borderRadius"]) knob.style[x] = ""; },
  });

  let kind = null;
  const move = (event) => {
    const box = line.getBoundingClientRect();
    if (box.width > 0) change(min + ((event.clientX - box.left) / box.width) * (max - min));
  };
  const stop = () => {
    document.removeEventListener(`${kind}move`, move);
    document.removeEventListener(`${kind}up`, stop);
    hold(false);
    commit();
  };
  const start = (type) => (event) => {
    // Hosts that send pointer events also send mouse events for the same press.
    if (disabled || (type === "mouse" && kind === "pointer")) return;
    kind = type;
    event.preventDefault();
    if (type === "pointer") {
      try {
        hit.setPointerCapture(event.pointerId);
      } catch {
        // Without capture the document listeners still follow the drag inside the panel.
      }
    }
    document.addEventListener(`${kind}move`, move);
    document.addEventListener(`${kind}up`, stop);
    hold(true);
    move(event);
  };
  hit.addEventListener("pointerdown", start("pointer"));
  hit.addEventListener("mousedown", start("mouse"));
  hit.addEventListener("keydown", (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (!by || disabled) return;
    event.preventDefault();
    change(current + by * step);
    commit();
  });
  if (reset !== undefined) hit.addEventListener("dblclick", () => {
    change(reset);
    commit();
  });
  show();
  return h("div", { class: `slider${disabled ? " disabled" : ""}` }, h("div", { class: "slider-head" }, h("div", { class: "slider-label" }, label), caption), hit);
}

/** Drop-down drawn from plain elements, for the same reason as the slider. */
export function select(options, value, onChange, label) {
  let current = value, open = false, fold = null;
  const name = () => (options.find(([id]) => id === current) || ["", ""])[1];
  const box = h("div", { class: "select" }), arrow = h("div", {});
  const turn = (event) => {
    open = !open;
    const was = fold;
    if (event.type !== "click") return draw();
    if (!open) {
      arrow.className = "arrow";
      return unfold(was, { to: 0, end: () => open || draw() });
    }
    draw();
    // Opened again while it was still closing: go on from there.
    if (was) fold.unfolded = was.unfolded;
    unfold(fold);
  };
  const draw = () => {
    fold = open ? h("div", {}, h("div", { class: "select-list" }, options.map(([id, text]) => press({ class: `select-item${id === current ? " on" : ""}`, role: "option", onPress: () => { open = false; current = id; draw(); onChange(id); } }, text)))) : null;
    arrow.className = `arrow${open ? " up" : ""}`;
    mount(box, press({ class: "select-head", "aria-label": label, "aria-expanded": String(open), onPress: turn }, h("div", { class: "grow" }, name()), arrow), fold);
  };
  draw();
  return box;
}

export function field(label, control, hint) {
  return h("div", { class: "field" }, h("div", { class: "field-label" }, label), control, hint && h("div", { class: "hint" }, hint));
}
