import "./polyfills.js";
import { sleep, uxp } from "./services/host.js";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, secrets } from "./services/settings.js";
import { h, mount, press } from "./ui/dom.js";
import { errorText, isRtl, setLanguage, t } from "./ui/i18n.js";
import { clipTab } from "./ui/clip-tab.js";
import { settingsTab } from "./ui/settings-tab.js";
import { studioTab } from "./ui/studio-tab.js";

const TABS = { studio: studioTab, clip: clipTab, settings: settingsTab };

const app = {
  settings: { ...DEFAULT_SETTINGS },
  keys: { eleven: "", claude: "" },
  busy: false,
  tab: "studio",

  /** Drawing width inside the page padding. */
  width() {
    const page = document.getElementById("app");
    return Math.max(260, Math.floor((page && page.clientWidth) || 360) - 28);
  },
  update(changes) {
    Object.assign(this.settings, changes);
    saveSettings(this.settings).catch((error) => console.error(error));
  },
  setLanguage(language) {
    this.update({ language });
    setLanguage(language);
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
  /** Run one operation at a time and turn any failure into a readable message. */
  async guard(work) {
    if (this.busy) return false;
    this.busy = true;
    this.notify(null);
    try {
      await work();
      return true;
    } catch (error) {
      if (!error || !error.code) console.error(error);
      this.notify(errorText(error), error && error.code === "CANCELLED" ? "warn" : "bad");
      return false;
    } finally {
      this.busy = false;
    }
  },
  show(tab) {
    this.tab = tab;
    const root = document.getElementById("app");
    root.className = isRtl() ? "rtl" : "";
    mount(
      root,
      h("div", { class: "tabs row", role: "tablist" }, Object.keys(TABS).map((id) => press({ class: `tab${id === tab ? " on" : ""}`, role: "tab", "aria-selected": String(id === tab), onPress: () => this.show(id) }, t(`tab.${id}`)))),
      h("div", { id: "notice" }),
      TABS[tab](this),
    );
  },
};

let started = false;
async function start() {
  if (started) return;
  started = true;
  try {
    app.settings = await loadSettings();
    app.keys.eleven = await secrets.get("eleven");
    app.keys.claude = await secrets.get("claude");
  } catch (error) {
    console.error(error);
  }
  setLanguage(app.settings.language);
  app.show("studio");
}

uxp().entrypoints.setup({ panels: { sfxDirectorPanel: { show: start } } });
// Some builds show the panel before setup() runs, so do not depend on the event.
setTimeout(start, 300);
