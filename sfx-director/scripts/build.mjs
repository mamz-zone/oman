import { build } from "esbuild";
import { buildHearing } from "./hearing.mjs";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
rmSync(`${root}dist`, { recursive: true, force: true });
mkdirSync(`${root}dist`);
cpSync(`${root}public`, `${root}dist`, { recursive: true });
// The MP3 library also has Node-only file and hash helpers. The decoder never calls them.
const withoutNode = {
  name: "without-node",
  setup(b) {
    b.onResolve({ filter: /^node:/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const createHash = undefined;", loader: "js" }));
  },
};

await build({
  plugins: [withoutNode],
  entryPoints: [`${root}src/index.js`],
  outfile: `${root}dist/index.js`,
  bundle: true,
  format: "iife",
  platform: "neutral",
  mainFields: ["module", "main"],
  conditions: ["import", "browser"],
  external: ["premierepro", "uxp", "fs", "os"],
  target: "es2020",
  legalComments: "eof",
  logLevel: "warning",
});
const licence = (name) => readFileSync(`${root}node_modules/${name}/LICENSE.md`, "utf8").trim();
writeFileSync(
  `${root}dist/THIRD_PARTY_NOTICES.txt`,
  `SFX Director includes @ts-audio/mp3 and @ts-audio/core.\nThe MP3 tables in @ts-audio/mp3 are derived from the PacketVideo MP3 decoder (Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0).\n\n${licence("@ts-audio/mp3")}\n\nThe hearing model is the audio half of CLAP, laion/clap-htsat-unfused, by LAION (Apache License 2.0), in the ONNX form published as Xenova/clap-htsat-unfused. The numbers in its comparison table were made with the text half of the same model.\nIt runs on ONNX Runtime Web, Copyright (c) Microsoft Corporation (MIT License).\n`,
);
const light = process.argv.includes("--light"), hearing = !light && (await buildHearing({ fetchModel: process.argv.includes("--fetch") }));
console.log(`Built dist/ ${hearing ? "with" : "without"} the hearing model`);
