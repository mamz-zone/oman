import { AppError } from "../services/errors.js";
import { log } from "../services/log.js";

/** JSON is valid in the scripting language of After Effects once every special letter is spelled out. */
const literal = (value) => JSON.stringify(value === undefined ? null : value).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
const evaluate = (script) => new Promise((resolve, reject) => {
  const host = globalThis.__adobe_cs__;
  if (!host) return void reject(new Error("After Effects is not reachable"));
  host.evalScript(script, (answer) => resolve(answer));
});

let loaded = null;
/** The script is loaded afresh with every panel, so an update never meets an old one. */
const load = () => (loaded = loaded || evaluate(`$.evalFile(new File(${literal(globalThis.__sfxScript.replace(/%/g, "%25"))})); "loaded"`).then((answer) => {
  if (answer !== "loaded") {
    loaded = null;
    throw new Error(`The script did not load: ${answer}`);
  }
}));
export const reload = () => (loaded = null);

/** Ask After Effects to do one thing. A refusal arrives as an error with its reason. */
export async function call(name, args = {}) {
  await load();
  const script = `typeof SFX_DIRECTOR === "undefined" ? "unloaded" : SFX_DIRECTOR.run(${literal(name)}, ${literal(args)})`;
  let raw = await evaluate(script);
  if (raw === "unloaded") {
    // Another script has cleared the shared memory.
    reload();
    await load();
    raw = await evaluate(script);
  }
  let answer;
  try {
    answer = JSON.parse(raw);
  } catch {
    log("aftereffects", `No usable answer to ${name}`, String(raw).slice(0, 300));
    throw new Error(`${name}: ${raw}`);
  }
  if (answer.error !== undefined) {
    log("aftereffects", `${name} failed`, `${answer.error}${answer.line ? ` (line ${answer.line})` : ""}`);
    if (answer.code) throw new AppError(answer.code, answer.error);
    throw new Error(`${name}: ${answer.error}`);
  }
  return answer.ok;
}
