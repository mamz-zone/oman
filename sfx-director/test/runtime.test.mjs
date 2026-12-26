import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { TMP } from "./fixture.mjs";

/** Only globals Adobe documents for UXP 7.4+, plus the language itself. */
function uxpContext(extra = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, setInterval, clearInterval, fetch: async () => { throw new Error("offline"); }, AbortController, ...extra });
  context.window = context;
  return context;
}
const root = fileURLToPath(new URL("..", import.meta.url));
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

for (const host of [{ app: "premierepro", dist: "dist", id: "premiere" }, { app: "aftereffects", dist: "dist-ae", id: "aftereffects" }]) {
  test(`the shipped bundle for ${host.app} loads with only documented UXP globals`, () => {
    let panel = null;
    const element = () => ({ style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, removeChild() {} });
    const context = uxpContext({
      document: { createElement: element, createTextNode: element, getElementById: element },
      require: (name) => (name === "uxp" ? { entrypoints: { setup: (o) => (panel = o.panels.sfxDirectorPanel) } } : {}),
      setTimeout: () => 0,
    });
    vm.runInContext(readFileSync(`${root}${host.dist}/index.js`, "utf8"), context);
    assert.equal(typeof panel.show, "function");
  });

  test(`the manifest for ${host.app} allows exactly the hosts the code calls`, () => {
    const manifest = JSON.parse(readFileSync(`${root}${host.dist}/manifest.json`)), code = readFileSync(`${root}${host.dist}/index.js`, "utf8");
    for (const domain of manifest.requiredPermissions.network.domains) assert.ok(code.includes(domain), domain);
    assert.equal(manifest.version, JSON.parse(readFileSync(`${root}package.json`)).version);
    assert.ok(code.includes(manifest.entrypoints[0].id));
    // Each edition asks only for its own program, and both can be installed side by side.
    assert.equal(manifest.host.app, host.app);
    assert.ok(!Array.isArray(manifest.host) && code.includes(`id: "${host.id}"`));
    assert.equal(manifest.id.endsWith(".ae"), host.app === "aftereffects");
    for (const { path } of manifest.entrypoints[0].icons) assert.ok(existsSync(`${root}${host.dist}/${path}`) || existsSync(`${root}${host.dist}/${path.replace(".png", "@1x.png")}`), path);
  });
}

test("sounds are understood without atob, btoa or other undocumented globals", async () => {
  const out = `${TMP}meaning.js`;
  await build({ entryPoints: [`${root}src/core/meaning.js`], outfile: out, bundle: true, format: "iife", globalName: "M", platform: "neutral", logLevel: "error" });
  const context = uxpContext();
  vm.runInContext(readFileSync(out, "utf8"), context);
  const { PHRASES } = await import("../src/core/phrases.js");
  assert.equal(vm.runInContext(`typeof atob + typeof btoa + M.bestMeaning(M.meaningOf(${JSON.stringify(PHRASES.riser[1])}))`, context), "undefinedundefinedriser");
});
