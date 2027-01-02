import { buildReport, countChecks, runDiagnostics, saveReport } from "../diagnostics.js";
import { copyText } from "../services/clipboard.js";
import { openClaudeApp } from "../services/claude-code.js";
import { uxp } from "../services/host.js";
import { recentError } from "../services/log.js";
import { button, h, mount } from "./dom.js";
import { LANGUAGES, t } from "./i18n.js";
import { createLoader } from "./loader.js";

const GROUPS = ["env", "ui", "sound", "design", "hearing", "files", "timeline", "services", "edit"];

/** Runs the plugin's checks inside Premiere and turns them into a report. */
export function checkTab(app) {
  const root = h("div", { class: "page" }), st = (app.checkState = app.checkState || { results: [], full: false, report: null, running: false });

  /** The tab may have been left and opened again meanwhile: the page in front is the one to draw. */
  const draw = () => st.draw();
  const start = (full) =>
    app.guard(async () => {
      const all = countChecks(full);
      let ended = false;
      const progress = { read: () => (ended ? 1 : Math.min(0.99, st.results.length / all)), finish: () => (ended = true) };
      Object.assign(st, { results: [], full, report: null, running: true, loader: createLoader(progress).start() });
      st.loader.say(t("check.running"));
      draw();
      const ctx = {
        settings: app.settings, keys: app.keys, textMode: app.textMode,
        probeSlider: () => app.probeSlider(), probeMotion: () => app.probeMotion(), auditLayout: () => app.auditLayout(), describeInterface: () => app.describeInterface(),
      };
      try {
        await runDiagnostics(ctx, { full, onResult: (r) => { st.results.push(r); st.loader.say(t(`ck.${r.id}`)); draw(); } });
        st.report = buildReport(ctx, st.results, full);
        Object.assign(st, await saveReport(st.report));
        await st.loader.finish();
      } finally {
        st.loader.stop();
        st.running = false;
        draw();
      }
    }, { quiet: true });

  function row(r) {
    const fix = `fix.${r.id}`, broken = r.status === "fail" || r.status === "warn";
    return h("div", { class: "check-row" },
      h("div", { class: "row" }, h("div", { class: `lamp ${r.status}` }), h("div", { class: "grow check-name" }, t(`ck.${r.id}`)), r.ms > 0 && h("div", { class: "hint nomargin" }, `${r.ms} ms`)),
      r.status === "skip" ? h("div", { class: "hint" }, t("check.skip")) : r.detail && h("div", { class: `check-detail${broken ? " bad" : ""}` }, r.detail),
      broken && LANGUAGES.en[fix] && h("div", { class: "hint good" }, t(fix)));
  }

  st.draw = () => {
    const count = (s) => st.results.filter((r) => r.status === s).length, last = recentError();
    mount(root,
      h("div", { class: "body" }, t("check.intro")),
      h("div", { class: "row actions" }, button(t("check.full"), () => start(true), { kind: "primary", disabled: st.running }), button(t("check.quick"), () => start(false), { disabled: st.running })),
      st.running ? st.loader.el : h("div", { class: "hint" }, t("check.full.hint")),
      st.report && h("div", { class: `note ${count("fail") ? "bad" : count("warn") ? "warn" : "good"}` }, count("fail") + count("warn") ? t("check.summary", { ok: count("ok"), warn: count("warn"), fail: count("fail") }) : t("check.allgood")),
      st.report && h("div", { class: "row actions" },
        button(t("check.send"), () => app.guard(() => openClaudeApp(st.root, "check", app.settings.language)), { kind: "primary" }),
        button(t("check.copy"), async () => { const r = await copyText(st.report); app.notify(t(r.ok ? "check.copied" : "check.saved"), r.ok ? "good" : "warn"); }),
        button(t("check.open"), () => uxp().shell.openPath(st.path.replace(/[\\/][^\\/]*$/, "")))),
      st.report && h("div", { class: "hint" }, t("check.saved"), " ", t("check.privacy")),
      GROUPS.map((g) => {
        const rows = st.results.filter((r) => r.group === g);
        return rows.length > 0 && [h("div", { class: "section-title" }, t(`cg.${g}`)), rows.map(row)];
      }),
      last && [h("div", { class: "section-title" }, t("check.last")), h("div", { class: "check-detail" }, `${last.time.slice(11, 19)} ${last.area}: ${last.code} ${last.message}`), h("div", { class: "check-detail" }, last.stack.split("\n").slice(0, 4).join(" "))]);
  };
  draw();
  return root;
}
