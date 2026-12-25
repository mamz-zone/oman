import { build } from "esbuild";
import { buildHearing } from "./hearing.mjs";
import { HOSTS, useHost } from "./hosts.mjs";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname, light = process.argv.includes("--light"), only = process.argv.find((a) => HOSTS[a.replace("--", "")]);
// The MP3 library also has Node-only file and hash helpers. The decoder never calls them.
const withoutNode = {
  name: "without-node",
  setup(b) {
    b.onResolve({ filter: /^node:/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const createHash = undefined;", loader: "js" }));
  },
};

const licence = (name) => readFileSync(`${root}node_modules/${name}/LICENSE.md`, "utf8").trim();

for (const [host, { dist, manifest }] of Object.entries(HOSTS)) {
  if (only && only !== `--${host}`) continue;
  const out = `${root}${dist}`;
  rmSync(out, { recursive: true, force: true });
  cpSync(`${root}public`, out, { recursive: true });
  if (manifest) writeFileSync(`${out}/manifest.json`, JSON.stringify({ ...JSON.parse(readFileSync(`${root}public/manifest.json`)), ...manifest }, null, 2));
  await build({
    plugins: [useHost(host), withoutNode],
    entryPoints: [`${root}src/index.js`],
    outfile: `${out}/index.js`,
    bundle: true,
    format: "iife",
    platform: "neutral",
    mainFields: ["module", "main"],
    conditions: ["import", "browser"],
    external: ["premierepro", "aftereffects", "uxp", "fs", "os"],
    target: "es2020",
    legalComments: "eof",
    logLevel: "warning",
  });
  writeFileSync(
    `${out}/THIRD_PARTY_NOTICES.txt`,
    `SFX Director includes @ts-audio/mp3 and @ts-audio/core.\nThe MP3 tables in @ts-audio/mp3 are derived from the PacketVideo MP3 decoder (Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0).\n\n${licence("@ts-audio/mp3")}\n\nThe hearing model is the audio half of CLAP, laion/clap-htsat-unfused, by LAION (Apache License 2.0), in the ONNX form published as Xenova/clap-htsat-unfused. The numbers in its comparison table were made with the text half of the same model.\nIt runs on ONNX Runtime Web, Copyright (c) Microsoft Corporation (MIT License).\n`,
  );
  const hearing = !light && (await buildHearing({ out, fetchModel: process.argv.includes("--fetch") }));
  console.log(`Built ${dist}/ ${hearing ? "with" : "without"} the hearing model`);
}
