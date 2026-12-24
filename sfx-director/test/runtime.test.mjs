import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { TMP } from "./fixture.mjs";

/** Only globals Adobe documents for UXP 7.4+, plus the language itself. */
function uxpContext(extra = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, setInterval, clearInterval, fetch: async () => { throw new Error("offline"); }, AbortController, ...extra });
  context.window = context;
  return context;
}
const root = new URL("..", import.meta.url).pathname;
execFileSync("node", [`${root}scripts/build.mjs`, "--light"]);
mkdirSync(TMP, { recursive: true });

test("decodes MP3 without TextDecoder, Buffer or other undocumented globals", async () => {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=500:d=0.5:r=44100", "-metadata", "title=تجربة", "-metadata", "artist=x", "-b:a", "128k", `${TMP}tagged.mp3`]);
  const { outputFiles } = await build({ stdin: { contents: `export { decodeAudio } from "./src/core/decode.js"`, resolveDir: root }, bundle: true, write: false, format: "iife", globalName: "lib", platform: "node", target: "es2020" });
  const context = uxpContext({ require: () => ({}) });
  vm.runInContext(outputFiles[0].text, context);
  context.bytes = vm.runInContext(`new Uint8Array(${JSON.stringify([...readFileSync(`${TMP}tagged.mp3`)])})`, context);
  const audio = vm.runInContext("lib.decodeAudio(bytes)", context);
  assert.equal(audio.sampleRate, 44100);
  assert.ok(Math.abs(audio.channels[0].length - 22050) < 1200);
});

test("the shipped bundle loads with only documented UXP globals", () => {
  let panel = null;
  const element = () => ({ style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, removeChild() {} });
  const context = uxpContext({
    document: { createElement: element, createTextNode: element, getElementById: element },
    require: (name) => (name === "uxp" ? { entrypoints: { setup: (o) => (panel = o.panels.sfxDirectorPanel) } } : {}),
    setTimeout: () => 0,
  });
  vm.runInContext(readFileSync(`${root}dist/index.js`, "utf8"), context);
  assert.equal(typeof panel.show, "function");
});

test("manifest allows exactly the hosts the code calls", () => {
  const manifest = JSON.parse(readFileSync(`${root}dist/manifest.json`)), code = readFileSync(`${root}dist/index.js`, "utf8");
  for (const domain of manifest.requiredPermissions.network.domains) assert.ok(code.includes(domain), domain);
  assert.equal(manifest.version, JSON.parse(readFileSync(`${root}package.json`)).version);
  assert.ok(code.includes(manifest.entrypoints[0].id));
});

test("sounds are understood without atob, btoa or other undocumented globals", async () => {
  const out = `${TMP}meaning.js`;
  await build({ entryPoints: [`${root}src/core/meaning.js`], outfile: out, bundle: true, format: "iife", globalName: "M", platform: "neutral", logLevel: "error" });
  const context = uxpContext();
  vm.runInContext(readFileSync(out, "utf8"), context);
  const { PHRASES } = await import("../src/core/phrases.js");
  assert.equal(vm.runInContext(`typeof atob + typeof btoa + M.bestMeaning(M.meaningOf(${JSON.stringify(PHRASES.riser[1])}))`, context), "undefinedundefinedriser");
});
