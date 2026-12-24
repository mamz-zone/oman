/** Tiny element builder. Uses only DOM calls UXP documents. */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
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
  const run = (event) => {
    if (disabled) return;
    event.preventDefault();
    onPress(event);
  };
  return h(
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
}

export const button = (label, onPress, { kind = "", disabled } = {}) => press({ class: `btn ${kind}`, disabled, onPress }, label);

export function segmented(options, value, onChange, cls = "") {
  return h(
    "div",
    { class: `seg ${cls}`, role: "radiogroup" },
    options.map(([id, label]) => press({ class: `seg-item${id === value ? " on" : ""}`, role: "radio", "aria-checked": String(id === value), onPress: () => id !== value && onChange(id) }, label)),
  );
}

export function toggle(label, value, onChange) {
  return press({ class: `toggle${value ? " on" : ""}`, role: "switch", "aria-checked": String(!!value), onPress: () => onChange(!value) }, h("div", { class: "toggle-track" }, h("div", { class: "toggle-dot" })), h("div", { class: "toggle-label" }, label));
}

/** Labelled slider. `format` turns the number into its caption. */
export function slider(label, { min, max, step, value, format = String, onInput, onCommit, disabled }) {
  const caption = h("div", { class: "slider-value" }, format(value));
  const input = h("input", { type: "range", min, max, step, value, class: "range", "aria-label": label, disabled: disabled || undefined });
  const read = () => Number(input.value);
  input.addEventListener("input", () => {
    mount(caption, format(read()));
    if (onInput) onInput(read());
  });
  input.addEventListener("change", () => {
    mount(caption, format(read()));
    if (onInput) onInput(read());
    if (onCommit) onCommit(read());
  });
  return h("div", { class: "slider" }, h("div", { class: "slider-head" }, h("div", { class: "slider-label" }, label), caption), input);
}

export function select(options, value, onChange, label) {
  const el = h("select", { class: "select", "aria-label": label }, options.map(([id, text]) => h("option", { value: id, selected: id === value }, text)));
  el.addEventListener("change", () => onChange(options[el.selectedIndex] ? options[el.selectedIndex][0] : el.value));
  return el;
}

export function field(label, control, hint) {
  return h("div", { class: "field" }, h("div", { class: "field-label" }, label), control, hint && h("div", { class: "hint" }, hint));
}
