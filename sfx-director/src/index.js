import "./polyfills.js";
import { sleep, uxp } from "./services/host.js";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, secrets } from "./services/settings.js";
import { getAccount, keyStatus } from "./services/elevenlabs.js";
import { log, logError } from "./services/log.js";
import { checkTab } from "./ui/check-tab.js";
import { button, h, mount, press, setTextDirection, slider } from "./ui/dom.js";
import { errorText, isRtl, setLanguage, t, useDirectionMarks } from "./ui/i18n.js";
import { clipTab } from "./ui/clip-tab.js";
import { endingTab } from "./ui/ending-tab.js";
import { settingsTab } from "./ui/settings-tab.js";
import { studioTab } from "./ui/studio-tab.js";
import { createLoader } from "./ui/loader.js";
import { animate, calm, enter, loop, startMove, travel } from "./ui/motion.js";
import { createProgress } from "./core/progress.js";

const TABS = { studio: studioTab, clip: clipTab, ending: endingTab, check: checkTab, settings: settingsTab };

const logo = () => h("img", { class: "logo", src: "brand/mark.png", alt: "" });

/** Where the line under the tabs is and where it goes, measured before the page is drawn again. */
function tabPlaces(root, from, to) {
  const tabs = root.querySelectorAll(".tab"), bar = document.getElementById("tabs");
  if (!bar || !tabs[from] || !tabs[to]) return null;
  const edge = bar.getBoundingClientRect().left, place = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - edge, right: r.right - edge }; };
  return { from: place(tabs[from]), to: place(tabs[to]) };
}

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
      const status = keyStatus(error);
      if (key === this.keys.eleven) this.account = status === "ok" ? { status, checked: Date.now(), name: "" } : { status, error };
    }
    this.showAccount();
  },
  showAccount() {
    const bar = document.getElementById("account");
    if (!bar) return;
    if (this.settings.source === "folder") {
      return mount(bar, logo(), h("div", { class: "lamp ok" }), h("div", { class: "account-state" }, t("account.folder")));
    }
    const a = this.account, lamp = { ok: "ok", checking: "", none: "", offline: "warn" }[a.status] ?? "fail";
    const facts = a.status === "ok" ? [a.name && h("div", { class: "account-name" }, a.name), a.tier && h("div", { class: "account-meta" }, a.tier), a.limit > 0 && h("div", { class: "account-meta" }, t("account.left", { n: a.left.toLocaleString("en-US") }))] : null;
    mount(bar, logo(), h("div", { class: `lamp ${lamp}` }), h("div", { class: "account-state" }, t(`account.${a.status}`)), h("div", { class: "row grow account-facts" }, facts),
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
    const note = message && h("div", { class: `note ${kind}`, role: "status" }, message);
    mount(box, note);
    if (note) enter(note, { rise: -5 });
  },
  /** A line runs under the tabs while something is being done, once it takes long enough to be noticed. */
  working(on) {
    const mine = (this.work = on ? {} : null);
    const line = () => document.getElementById("busy-run");
    if (!on) return void (line() && (line().style.display = "none"));
    setTimeout(() => {
      let at = 0;
      loop((seconds) => {
        const run = line();
        at = (at + seconds / 1.1) % 1;
        if (run) Object.assign(run.style, { display: "block", left: `${(at * 130 - 30).toFixed(1)}%`, opacity: calm() ? "0.6" : "1" });
      }, () => this.work === mine);
    }, 300);
  },
  /** Resolves when the current operation, such as reading the timeline, has finished. */
  async idle() {
    while (this.busy) await sleep(40);
  },
  /**
   * Run one operation at a time and turn any failure into a readable message.
   * `alongside` is for small actions offered while a long one is running;
   * `quiet` is for work that shows its own progress.
   */
  async guard(work, { alongside = false, quiet = false } = {}) {
    if (this.busy && !alongside) return false;
    if (!alongside) this.busy = true;
    this.notify(null);
    if (!alongside && !quiet) this.working(true);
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
      if (!alongside) {
        this.busy = false;
        this.working(false);
      }
    }
  },
  scrollTop() {
    const area = document.getElementById("scroll");
    if (area) area.scrollTop = 0;
  },

  show(tab) {
    const root = document.getElementById("app"), ids = Object.keys(TABS), slide = tab !== this.tab && !calm() && tabPlaces(root, ids.indexOf(this.tab), ids.indexOf(tab));
    this.tab = tab;
    root.className = isRtl() ? "rtl" : "";
    mount(
      root,
      h("div", { id: "account", class: "row" }),
      h("div", { id: "tabs", class: "tabs row", role: "tablist" }, ids.map((id) => press({ class: `tab${id === tab ? " on" : ""}`, role: "tab", "aria-selected": String(id === tab), onPress: () => this.show(id) }, t(`tab.${id}`))), h("div", { class: "tab-line" })),
      h("div", { id: "busy" }, h("div", { id: "busy-run" })),
      h("div", { id: "notice" }),
      h("div", { id: "scroll" }, TABS[tab](this)),
    );
    this.showAccount();
    if (slide) {
      const bar = document.getElementById("tabs");
      bar.className = "tabs row moving";
      startMove("tabs", slide.from, slide.to);
      travel(bar.querySelector(".tab-line"), "tabs", "px", () => (bar.className = "tabs row"));
      // Tabs are changed often, so the page only fades, and briefly.
      enter(document.getElementById("scroll").firstChild, { rise: 0, time: 200 });
    }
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
  /** Run the loader once from 0 to 100 % and see how the host draws movement: how many frames, and whether a button gives way. */
  async probeMotion() {
    const progress = createProgress(["scan", "place"]), loader = createLoader(progress), probe = button("probe", () => {}), area = document.getElementById("scroll");
    area.appendChild(loader.el);
    area.appendChild(probe);
    try {
      await sleep(60);
      const rest = probe.getBoundingClientRect();
      // Pressed, a button draws in on both sides.
      const touch = (type) => probe.dispatchEvent(new MouseEvent(type, { clientX: rest.left + 5, clientY: rest.top + 5, button: 0 }));
      let drawn = "an unknown number of";
      if (typeof MouseEvent === "function") {
        touch("mousedown");
        await sleep(200);
        drawn = Math.round(rest.width - probe.getBoundingClientRect().width);
        touch("mouseup");
      }
      // What counts is an even beat: the usual time between two frames, and the longest.
      const beats = [], now = () => (typeof performance === "object" ? performance.now() : Date.now());
      let last = now();
      await new Promise((resolve) => animate({ time: 600, draw: () => { const at = now(); beats.push(at - last); last = at; }, end: resolve }));
      const gaps = beats.slice(1).sort((a, b) => a - b), rate = Math.round(1000 / Math.max(1, gaps[gaps.length >> 1])), longest = Math.round(gaps[gaps.length - 1]);
      loader.start();
      let reached = 0;
      for (const [step, part] of [["scan", 0.5], ["place", 0.5], ["scan", 0]]) {
        const now = progress.report(step, part);
        if (now < reached) throw new Error(`The percentage went back from ${reached} to ${now}`);
        reached = now;
      }
      await loader.finish();
      const end = loader.el.getAttribute("aria-valuenow");
      if (end !== "100") throw new Error(`The loader stopped at ${end} %`);
      const detail = `${rate} frames a second from ${typeof requestAnimationFrame === "function" ? "requestAnimationFrame" : "timers"}, longest pause ${longest} ms, a pressed button draws in by ${drawn} px${calm() ? ", less movement asked for" : ""}`;
      return rate < 12 ? { status: "warn", detail } : detail;
    } finally {
      loader.stop();
      area.removeChild(loader.el);
      area.removeChild(probe);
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

/** The outline around what has the focus is for the keyboard; a click needs none. */
if (typeof document !== "undefined" && document.addEventListener) {
  const keys = (on) => () => document.body && (document.body.className = on ? "keys" : "");
  document.addEventListener("keydown", keys(true));
  document.addEventListener("pointerdown", keys(false));
  document.addEventListener("mousedown", keys(false));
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
