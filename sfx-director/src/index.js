import "./polyfills.js";
import { sleep, uxp } from "./services/host.js";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, secrets } from "./services/settings.js";
import { getAccount } from "./services/elevenlabs.js";
import { log, logError } from "./services/log.js";
import { checkTab } from "./ui/check-tab.js";
import { button, h, mount, press, setTextDirection, slider } from "./ui/dom.js";
import { errorText, isRtl, setLanguage, t, useDirectionMarks } from "./ui/i18n.js";
import { clipTab } from "./ui/clip-tab.js";
import { endingTab } from "./ui/ending-tab.js";
import { settingsTab } from "./ui/settings-tab.js";
import { studioTab } from "./ui/studio-tab.js";

const TABS = { studio: studioTab, clip: clipTab, ending: endingTab, check: checkTab, settings: settingsTab };

const app = {
  settings: { ...DEFAULT_SETTINGS },
  keys: { eleven: "", claude: "" },
  /** Connection to ElevenLabs: "none", "checking", "ok", "bad" (key refused), "offline" or "lost" (stored key unreadable). */
  account: { status: "none" },
  busy: false,
  tab: "studio",

  async storeKey(name, value) {
    await secrets.set(name, value);
    this.keys[name] = value;
    this.update({ savedKeys: { ...this.settings.savedKeys, [name]: !!value } });
    if (name === "eleven") this.verify();
  },
  /** Ask ElevenLabs whether the saved key works, and whose it is. */
  async verify() {
    const key = this.keys.eleven;
    if (!key) {
      this.account = { status: this.settings.savedKeys.eleven ? "lost" : "none" };
      return this.showAccount();
    }
    if (this.account.status !== "ok") this.account = { status: "checking" };
    this.showAccount();
    try {
      const info = await getAccount(key);
      if (key === this.keys.eleven) this.account = { status: "ok", checked: Date.now(), ...info };
    } catch (error) {
      log("account", "Key check failed", error.code);
      // A key without the User Read permission still generates; it just cannot say whose it is.
      this.account = error.code === "ELEVEN_PERMISSION" ? { status: "ok", checked: Date.now(), name: "" } : { status: ["ELEVEN_KEY", "ELEVEN_ERROR"].includes(error.code) ? "bad" : "offline", error };
    }
    this.showAccount();
  },
  showAccount() {
    const bar = document.getElementById("account");
    if (!bar) return;
    if (this.settings.source === "folder") {
      return mount(bar, h("div", { class: "lamp ok" }), h("div", { class: "account-state" }, t("account.folder")));
    }
    const a = this.account, lamp = { ok: "ok", checking: "", none: "", offline: "warn" }[a.status] ?? "fail";
    const facts = a.status === "ok" ? [a.name && h("div", { class: "account-name" }, a.name), a.tier && h("div", { class: "account-meta" }, a.tier), a.limit > 0 && h("div", { class: "account-meta" }, t("account.left", { n: a.left.toLocaleString("en-US") }))] : null;
    mount(bar, h("div", { class: `lamp ${lamp}` }), h("div", { class: "account-state" }, t(`account.${a.status}`)), h("div", { class: "row grow account-facts" }, facts),
      ["none", "lost", "bad"].includes(a.status) && button(t("need.open"), () => this.show("settings"), { kind: "small" }),
      a.status === "offline" && button(t("account.retry"), () => this.verify(), { kind: "small" }));
  },

  update(changes) {
    Object.assign(this.settings, changes);
    if ("source" in changes) this.showAccount();
    saveSettings(this.settings).catch((error) => logError("settings", error));
  },
  setLanguage(language) {
    this.update({ language });
    setLanguage(language);
    if (!this.marks) setTextDirection(isRtl() ? "rtl" : null);
    this.show(this.tab);
  },
  notify(message, kind = "bad") {
    const box = document.getElementById("notice");
    if (!box) return;
    mount(box, message && h("div", { class: `note ${kind}`, role: "status" }, message));
  },
  /** Resolves when the current operation, such as reading the timeline, has finished. */
  async idle() {
    while (this.busy) await sleep(40);
  },
  /**
   * Run one operation at a time and turn any failure into a readable message.
   * `alongside` is for small actions offered while a long one is running.
   */
  async guard(work, { alongside = false } = {}) {
    if (this.busy && !alongside) return false;
    if (!alongside) this.busy = true;
    this.notify(null);
    try {
      await work();
      return true;
    } catch (error) {
      const stopped = error && error.code === "CANCELLED";
      if (stopped) log(this.tab, "Stopped by the user");
      else logError(this.tab, error);
      this.notify(stopped ? errorText(error) : [h("div", { class: "grow" }, errorText(error)), button(t("err.details"), () => this.show("check"), { kind: "small" })], stopped ? "warn" : "bad row");
      return false;
    } finally {
      if (!alongside) this.busy = false;
    }
  },
  scrollTop() {
    const area = document.getElementById("scroll");
    if (area) area.scrollTop = 0;
  },

  show(tab) {
    this.tab = tab;
    const root = document.getElementById("app");
    root.className = isRtl() ? "rtl" : "";
    mount(
      root,
      h("div", { class: "tabs row", role: "tablist" }, Object.keys(TABS).map((id) => press({ class: `tab${id === tab ? " on" : ""}`, role: "tab", "aria-selected": String(id === tab), onPress: () => this.show(id) }, t(`tab.${id}`)))),
      h("div", { id: "account", class: "row" }),
      h("div", { id: "notice" }),
      h("div", { id: "scroll" }, TABS[tab](this)),
    );
    this.showAccount();
  },

  /* ---------- measurements for the check tab ---------- */

  /**
   * Arabic text is ordered with invisible direction marks. Where the host draws
   * them as visible characters they are turned off and `dir` is used instead.
   */
  async measureText() {
    const root = document.getElementById("app"), box = (text) => h("div", { style: { position: "absolute", left: "0px", top: "0px" } }, text);
    const plain = box("abc"), marked = box("\u202Babc\u202C");
    root.appendChild(plain);
    root.appendChild(marked);
    // Sizes are zero until the host has drawn the elements.
    let a = 0, b = 0;
    for (let i = 0; i < 12 && !(a > 0 && b > 0); i++) {
      await sleep(30);
      a = plain.getBoundingClientRect().width;
      b = marked.getBoundingClientRect().width;
    }
    root.removeChild(plain);
    root.removeChild(marked);
    this.marks = !(a > 0 && b > a + 1);
    this.textMode = `direction marks ${this.marks ? "on" : "off"} (${a.toFixed(1)} px without, ${b.toFixed(1)} px with)`;
    useDirectionMarks(this.marks);
  },
  /** Draw a real slider, press on it as the user would, and see whether it follows. */
  async probeSlider() {
    let seen = null;
    const el = slider("probe", { min: 0, max: 100, step: 1, value: 0, onInput: (v) => (seen = v) }), area = document.getElementById("scroll");
    area.appendChild(el);
    try {
      await sleep(60);
      const hit = el.querySelector(".slider-hit"), line = el.querySelector(".slider-line").getBoundingClientRect(), knob = el.querySelector(".slider-knob").getBoundingClientRect();
      const size = `line ${Math.round(line.width)}x${Math.round(line.height)}, knob ${Math.round(knob.width)}x${Math.round(knob.height)}`;
      if (line.width < 40 || knob.width < 6) throw new Error(`The slider has no usable size: ${size}`);
      const at = { clientX: line.left + line.width * 0.75, clientY: line.top + 1, bubbles: true, cancelable: true, pointerId: 1, button: 0 };
      if (typeof PointerEvent === "undefined") return `${size}, pointer events not available, mouse events used`;
      hit.dispatchEvent(new PointerEvent("pointerdown", at));
      hit.dispatchEvent(new PointerEvent("pointerup", at));
      // Some hosts drop coordinates from synthetic events; then only the size can be judged.
      if (seen === null) return { status: "warn", detail: `${size}, simulated press did not move it; try it by hand` };
      if (Math.abs(seen - 75) > 3) throw new Error(`Pressed at 75, slider went to ${seen}. ${size}`);
      return size;
    } finally {
      area.removeChild(el);
    }
  },
  /** Elements that collapsed to nothing or stick out of the panel. */
  auditLayout() {
    const area = document.getElementById("app"), edge = area.getBoundingClientRect(), found = [];
    for (const el of area.querySelectorAll("div, input, textarea")) {
      const r = el.getBoundingClientRect(), name = `.${String(el.className).split(" ").join(".") || el.tagName}`;
      if (el.textContent && (r.height < 2 || r.width < 2)) found.push(`${name} collapsed to ${Math.round(r.width)}x${Math.round(r.height)}`);
      else if (r.right > edge.right + 2 || r.left < edge.left - 2) found.push(`${name} sticks out: ${Math.round(r.left)} to ${Math.round(r.right)} of ${Math.round(edge.right)}`);
    }
    return [...new Set(found)];
  },
  describeInterface() {
    const area = document.getElementById("app"), lines = [`Panel ${area.clientWidth}x${area.clientHeight}, ${this.textMode}`];
    for (const name of ["#scroll", ".tabs", ".tab", ".btn", ".page", ".body", ".lamp", ".check-row"]) {
      const el = document.querySelector(name);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      lines.push(`${name}: x ${Math.round(r.left)}, y ${Math.round(r.top)}, ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return lines.join("\n\n");
  },
};

if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("error", (event) => logError("window", event.error || new Error(event.message)));
  window.addEventListener("unhandledrejection", (event) => logError("promise", event.reason));
}

let started = false;
async function start() {
  if (started) {
    // Shown again: the key may have been changed or revoked meanwhile.
    if (Date.now() - (app.account.checked || 0) > 60000) app.verify();
    return;
  }
  started = true;
  try {
    app.settings = await loadSettings();
    const { savedKeys } = app.settings;
    app.keys.eleven = await secrets.recall("eleven", savedKeys.eleven);
    app.keys.claude = await secrets.recall("claude", savedKeys.claude);
    // Keys saved before 1.3 were not marked as saved.
    if (app.keys.eleven && !savedKeys.eleven) app.update({ savedKeys: { ...savedKeys, eleven: true } });
  } catch (error) {
    logError("start", error);
  }
  log("start", "Panel opened");
  await app.measureText();
  setLanguage(app.settings.language);
  if (!app.marks) setTextDirection(isRtl() ? "rtl" : null);
  app.show("studio");
  log("start", `ElevenLabs key ${app.keys.eleven ? "found" : app.settings.savedKeys.eleven ? "saved but unreadable" : "not saved"}`);
  app.verify();
}

uxp().entrypoints.setup({ panels: { sfxDirectorPanel: { show: start } } });
// Some builds show the panel before setup() runs, so do not depend on the event.
setTimeout(start, 300);
