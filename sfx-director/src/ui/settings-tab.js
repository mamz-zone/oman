import { CLAUDE_MODELS, testClaude } from "../services/claude-api.js";
import { getBalance } from "../services/elevenlabs.js";
import { uxp } from "../services/host.js";
import { secrets } from "../services/settings.js";
import { button, field, h, mount, segmented, select, slider, toggle } from "./dom.js";
import { errorText, t } from "./i18n.js";

const MODEL_NAMES = { "claude-opus-5-6": "Claude Opus 5.6", "claude-sonnet-5-6": "Claude Sonnet 5.6", "claude-haiku-5-5": "Claude Haiku 5.5" };

export function settingsTab(app) {
  const root = h("div", { class: "page" }), s = app.settings;
  const set = (key) => (value) => { app.update({ [key]: value }); draw(); };

  function keyField({ name, label, url, hint, test }) {
    const status = h("div", { class: "hint" }), saved = !!app.keys[name];
    const input = h("input", { type: "password", class: "input grow", placeholder: saved ? t("set.key.saved") : t("set.key.new"), "aria-label": label });
    const save = async () => {
      const value = input.value.trim() || app.keys[name];
      if (!value) return;
      mount(status, "…");
      try {
        const message = await test(value);
        await secrets.set(name, value);
        app.keys[name] = value;
        input.value = "";
        input.setAttribute("placeholder", t("set.key.saved"));
        status.className = "hint good";
        mount(status, message);
      } catch (error) {
        status.className = "hint bad";
        mount(status, errorText(error));
      }
    };
    return h("div", { class: "field" },
      h("div", { class: "field-label" }, label),
      h("div", { class: "row" }, input, button(t("set.key.save"), save, { kind: "small" })),
      hint && h("div", { class: "hint" }, hint),
      status,
      h("div", { class: "row links" },
        button(t("set.key.get"), () => uxp().shell.openExternal(url), { kind: "link" }),
        saved && button(t("set.key.remove"), async () => { await secrets.set(name, ""); app.keys[name] = ""; draw(); }, { kind: "link" })),
    );
  }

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
      field(t("set.format"), select(["mp3_44100_128", "mp3_44100_192", "wav_48000"].map((id) => [id, t(`format.${id}`)]), s.audioFormat, set("audioFormat"), t("set.format"))),
      slider(t("set.influence"), { min: 0, max: 1, step: 0.05, value: s.promptInfluence, format: (v) => `${Math.round(v * 100)}%`, onCommit: (v) => app.update({ promptInfluence: v }) }),
      h("div", { class: "section-title" }, t("set.planner")),
      segmented([["code", t("set.planner.code")], ["api", t("set.planner.api")]], s.planner, set("planner")),
      h("div", { class: "hint" }, t(`set.planner.${s.planner}.hint`)),
      s.planner === "api" && [
        keyField({ name: "claude", label: t("set.claude.key"), url: "https://platform.claude.com/settings/keys", test: async (key) => { await testClaude(key, s.claudeModel); return t("set.key.ok"); } }),
        field(t("set.claude.model"), select(CLAUDE_MODELS.map((id) => [id, MODEL_NAMES[id]]), s.claudeModel, set("claudeModel"), t("set.claude.model"))),
        field(t("set.claude.effort"), segmented(["low", "medium", "high"].map((id) => [id, t(`effort.${id}`)]), s.claudeEffort, set("claudeEffort"))),
      ],
      h("div", { class: "section-title" }, t("set.general")),
      field(t("set.language"), segmented([["ar", "العربية"], ["en", "English"]], s.language, (v) => app.setLanguage(v))),
      toggle(t("set.markers"), s.addMarkers, set("addMarkers")),
    );
  }
  draw();
  return root;
}
