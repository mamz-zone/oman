import { TEST, need } from "../checks/tools.js";
import { ae } from "../services/host.js";
import { discard } from "./library.js";
import { transaction } from "./timeline.js";
export { FRAME_CHECKS } from "./frame-checks.js";

/** Checks of the calls this plugin makes to After Effects. */
export const API_CHECKS = [
  { id: "api", group: "env", run: async () => {
    const module = ae(), { app } = module, missing = [];
    for (const [object, names, label] of [[app, ["beginUndoGroup", "endUndoGroup"], "app"], [module, ["ImportOptions", "MarkerValue"], "module"], [app.project, ["importFile", "item"], "project"], [app.project && app.project.items, ["addComp", "addFolder"], "project.items"]]) {
      for (const name of names) if (!object || typeof object[name] !== "function") missing.push(`${label}.${name}`);
    }
    const comp = app.project && app.project.activeItem;
    if (comp && typeof comp.numLayers === "number") for (const name of ["layer", "saveFrameToPng"]) if (typeof comp[name] !== "function") missing.push(`comp.${name}`);
    need(!missing.length, `Missing: ${missing.join(", ")}`);
    return `After Effects ${app.version || "?"}`;
  } },
];

/** A temporary composition; the checks after this one place, fade and replace sounds in it. */
export const EDIT_CHECKS = [
  { id: "edit.sequence", group: "edit", full: true, needs: "timeline", run: async (ctx) => {
    const { project, fps } = ctx.timeline;
    ctx.test = transaction(project, `${TEST}: composition`, () => project.native.items.addComp(TEST, 320, 180, 1, 12, fps));
    need(ctx.test && ctx.test.numLayers === 0, "items.addComp returned nothing");
  } },
];

/** Remove everything the editing checks made. */
export async function cleanUp(ctx) {
  const problems = [], { project } = ctx.timeline || {};
  for (const [name, work] of [["composition", () => ctx.test && transaction(project, `${TEST}: clean up`, () => ctx.test.remove())], ["test files", () => ctx.files && discard(project, /^sfxtest_/)]]) {
    try {
      await work();
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  }
  return problems;
}
