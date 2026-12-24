import { CLAUDE_MODELS, testClaude } from "../services/claude-api.js";
import { getBalance } from "../services/elevenlabs.js";
import { uxp } from "../services/host.js";
import { chooseFolder, downloadsFolder } from "../services/library.js";
import { button, field, h, mount, segmented, select, slider, toggle } from "./dom.js";
import { errorText, t } from "./i18n.js";

const MODEL_NAMES = { "claude-opus-5-6": "Claude Opus 5.6", "claude-sonnet-5-6": "Claude Sonnet 5.6", "claude-haiku-5-5": "Claude Haiku 5.5" };

export function settingsTab(app) {
  const root = h("div", { class: "page" }), s = app.settings;
  const set = (key) => (value) => { app.update({ [key]: value }); draw(); };

  function keyField({ name, label, url, hint, test }) {
    const status = h("div", { class: "hint" }), saved = !!app.keys[name];
    const input = h("input", { type: "password", class: "input grow", placeholder: saved ? `•••••••••••• ${t("set.key.saved")}` : t("set.key.new"), "aria-label": label });
    const save = async () => {
      const value = input.value.trim() || app.keys[name];
      if (!value) return;
      mount(status, "…");
      try {
        const message = await test(value);
        await app.storeKey(name, value);
        input.value = "";
        input.setAttribute("placeholder", `•••••••••••• ${t("set.key.saved")}`);
        status.className = "hint good";
        mount(status, message);
      } catch (error) {
        status.className = "hint bad";
        mount(status, errorText(error));
      }
    };
    return h("div", { class: "field" },
      h("div", { class: "field-label" }, label),
      h("div", { class: "row" }, input, button(t("set.key.save"), () => app.guard(save), { kind: "small" })),
      hint && h("div", { class: "hint" }, hint),
      status,
      h("div", { class: "row links" },
        button(t("set.key.get"), () => uxp().shell.openExternal(url), { kind: "link" }),
        saved && button(t("set.key.remove"), async () => { await app.storeKey(name, ""); draw(); }, { kind: "link" })),
    );
  }

  const folderField = (key, label, empty, removable) =>
    field(label, h("div", { class: "row" },
      h("div", { class: "grow path" }, s[key] || empty),
      button(t("lib.choose"), () => app.guard(async () => { const path = await chooseFolder(); if (path) set(key)(path); }), { kind: "small" }),
      removable && s[key] && button(t("set.key.remove"), () => set(key)(""), { kind: "small" })));

  function draw() {
    mount(
      root,
      h("div", { class: "section-title" }, "ElevenLabs"),
      keyField({
        name: "eleven", label: t("set.eleven.key"), url: "https://elevenlabs.io/app/settings/api-keys", hint: t("set.eleven.hint"),
        test: async (key) => {
          const b = await getBalance(key);
          return b ? t("set.balance", { left: b.left.toLocaleString("en-US"), limit: b.limit.toLocaleString("en-US") }) : t("set.balance.hidden");
        },
      }),
      field(t("set.format"), select(["auto", "mp3_44100_128", "mp3_44100_192", "wav_48000"].map((id) => [id, t(`format.${id}`)]), s.audioFormat, set("audioFormat"), t("set.format"))),
      slider(t("set.influence"), { min: 0, max: 1, step: 0.05, value: s.promptInfluence, format: (v) => `${Math.round(v * 100)}%`, onCommit: (v) => app.update({ promptInfluence: v }) }),
      h("div", { class: "section-title" }, t("lib.title")),
      toggle(t("lib.use"), s.useLibrary, set("useLibrary")),
      h("div", { class: "hint" }, t("lib.hint")),
      folderField("libraryFolder", t("lib.folder"), t("lib.folder.none"), true),
      folderField("downloadsFolder", t("lib.downloads"), downloadsFolder(s), false),
      h("div", { class: "section-title" }, t("set.planner")),
      segmented([["code", t("set.planner.code")], ["api", t("set.planner.api")]], s.planner, set("planner")),
      h("div", { class: "hint" }, t(`set.planner.${s.planner}.hint`)),
      s.planner === "api" && [
        keyField({ name: "claude", label: t("set.claude.key"), url: "https://platform.claude.com/settings/keys", test: async (key) => { await testClaude(key, s.claudeModel); return t("set.key.ok"); } }),
        field(t("set.claude.model"), select(CLAUDE_MODELS.map((id) => [id, MODEL_NAMES[id]]), s.claudeModel, set("claudeModel"), t("set.claude.model"))),
        field(t("set.claude.effort"), segmented(["low", "medium", "high"].map((id) => [id, t(`effort.${id}`)]), s.claudeEffort, set("claudeEffort"))),
        toggle(t("set.secondlook"), s.secondLook, set("secondLook")),
      ],
      h("div", { class: "section-title" }, t("set.general")),
      field(t("set.language"), segmented([["ar", "العربية"], ["en", "English"]], s.language, (v) => app.setLanguage(v))),
      toggle(t("set.markers"), s.addMarkers, set("addMarkers")),
    );
  }
  draw();
  return root;
}
