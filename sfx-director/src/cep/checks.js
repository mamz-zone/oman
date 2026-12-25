import { TEST, need, warn } from "../checks/tools.js";
import { call, reload } from "./bridge.js";
import { discard } from "./library.js";
export { FRAME_CHECKS } from "../aftereffects/frame-checks.js";

/** Checks of the calls this plugin makes to After Effects, through its scripting language. */
export const API_CHECKS = [
  { id: "api", group: "env", run: async () => {
    reload();
    const { version } = await call("context"), missing = await call("missing"), word = "تجربة ' \" \\ % \u2028";
    need(!missing.length, `Missing: ${missing.join(", ")}`);
    // Text must cross to After Effects and back unharmed; an unknown composition is refused with this code.
    const refused = await call("importFiles", { folder: "SFX Director", paths: [`/${word}.wav`] }).then(() => "", (e) => `${e.detail || e.message}`);
    need(refused.includes(word), `Text arrives changed: ${refused}`);
    if (!(await call("mayWrite"))) return warn("Scripts may not write files: Edit > Preferences > Scripting & Expressions > Allow Scripts to Write Files and Access Network");
    return `After Effects ${version}`;
  } },
];

/** A temporary composition; the checks after this one place, fade and replace sounds in it. */
export const EDIT_CHECKS = [
  { id: "edit.sequence", group: "edit", full: true, needs: "timeline", run: async (ctx) => {
    ctx.test = await call("testComp", { name: TEST, fps: ctx.timeline.fps });
    need(ctx.test && ctx.test.numLayers === 0, "The composition was not made");
  } },
];

/** Remove everything the editing checks made. */
export async function cleanUp(ctx) {
  const problems = [];
  for (const [name, work] of [["composition", () => ctx.test && call("dropStage", { comp: ctx.test.id })], ["test files", () => ctx.files && discard(null, "sfxtest_")]]) {
    try {
      await work();
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  }
  return problems;
}
