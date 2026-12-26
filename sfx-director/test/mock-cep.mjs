/**
 * After Effects as the older kind of panel meets it: only through text, with a
 * scripting engine that lacks everything newer than 1999.
 */
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { createAe } from "./mock-ae.mjs";

const SCRIPT = readFileSync(new URL("../src/cep/host.jsx", import.meta.url), "utf8");
const MODERN = `
  JSON = undefined; Map = Set = Promise = Symbol = Reflect = Proxy = undefined;
  for (const n of ["map", "forEach", "filter", "indexOf", "lastIndexOf", "some", "every", "reduce", "reduceRight", "find", "findIndex", "includes", "fill", "flat", "flatMap", "at", "entries", "keys", "from"]) delete Array.prototype[n];
  for (const n of ["trim", "startsWith", "endsWith", "includes", "padStart", "padEnd", "repeat", "matchAll", "at"]) delete String.prototype[n];
  for (const n of ["keys", "values", "entries", "assign", "create", "defineProperty", "freeze"]) delete Object[n];
  delete Array.isArray; delete Number.isFinite; delete Date.now; delete Function.prototype.bind;
`;

export function createCep({ mayWrite = 1, ...options }) {
  let host = null;
  class File {
    constructor(path) { this.path = decodeURIComponent(path); }
    get fsName() { return this.path; }
    get exists() { return host.files.has(this.path); }
  }
  const pathOf = (file) => { if (!(file instanceof File)) throw new Error("File expected"); return file.fsName; };
  // A browser forgets timers that begin inside a script of another context: they begin when it has ended.
  const waiting = [];
  host = createAe({ ...options, later: (...timer) => waiting.push(timer), asFile: (path) => new File(encodeURIComponent(path)), pathOf });
  host.app.preferences = { getPrefAsLong: (section, key) => { if (section !== "Main Pref Section" || key !== "Pref_SCRIPTING_FILE_NETWORK_SECURITY") throw new Error("No such preference"); return mayWrite; } };
  const context = vm.createContext({ app: host.app, File, ImportOptions: host.ImportOptions, MarkerValue: host.MarkerValue });
  context.$ = { evalFile: () => vm.runInContext(SCRIPT, context) };
  vm.runInContext(MODERN, context);
  globalThis.__sfxScript = "/panel/host.jsx";
  let busy = false;
  globalThis.__adobe_cep__ = {
    evalScript(script, answer) {
      if (busy) throw new Error("Two scripts at once");
      busy = true;
      let result;
      try { result = vm.runInContext(script, context); } catch { result = "EvalScript error."; }
      busy = false;
      for (const [work, ms] of waiting.splice(0)) setTimeout(work, ms);
      // Everything comes back as text, later.
      setTimeout(() => answer(result === undefined ? "undefined" : String(result)), 0);
    },
  };
  return { ...host, pathOf, scripts: context, modules: { ...host.modules, aftereffects: undefined } };
}
