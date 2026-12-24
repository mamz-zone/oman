/** Lazy access to modules that exist only inside Premiere, so tests can supply their own. */
function hostModule(name) {
  if (typeof globalThis !== "undefined" && globalThis.__sfxHost) return globalThis.__sfxHost[name];
  if (name === "premierepro") return require("premierepro");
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
export const uxp = () => use("uxp");
export const fs = () => use("fs");
export const os = () => use("os");

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
