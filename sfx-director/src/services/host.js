/** Lazy access to modules that exist only inside the Adobe application, so tests can supply their own. */
function hostModule(name) {
  if (typeof globalThis !== "undefined" && globalThis.__sfxHost) return globalThis.__sfxHost[name];
  if (name === "premierepro") return require("premierepro");
  if (name === "aftereffects") {
    // Adobe's own panels reach the same module through uxp; it stands in where the documented name is missing.
    try {
      return require("aftereffects");
    } catch {
      return require("uxp").dvaaescripting;
    }
  }
  if (name === "uxp") return require("uxp");
  if (name === "fs") return require("fs");
  return require("os");
}

export function use(name) {
  const module = hostModule(name);
  if (!module) throw new Error(`Module not available: ${name}`);
  return module;
}
/** @returns {import("@adobe/premierepro").premierepro} */
export const ppro = () => use("premierepro");
/** The After Effects module: `app` with the constructors beside it. */
export function ae() {
  const m = use("aftereffects");
  return m.app ? m : { app: m };
}
export const uxp = () => use("uxp");
export const fs = () => use("fs");
export const os = () => use("os");

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
