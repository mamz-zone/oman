import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { buildHearing } from "./hearing.mjs";
import { HOSTS, useHost } from "./hosts.mjs";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const root = fileURLToPath(new URL("..", import.meta.url)), light = process.argv.includes("--light"), only = process.argv.find((a) => HOSTS[a.replace("--", "")]);
// The MP3 library also has Node-only file and hash helpers. The decoder never calls them.
const withoutNode = {
  name: "without-node",
  setup(b) {
    b.onResolve({ filter: /^node:/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const createHash = undefined;", loader: "js" }));
  },
};

const licence = (name) => readFileSync(`${root}node_modules/${name}/LICENSE.md`, "utf8").trim();

/** The older kind of panel describes itself in XML. */
const cepManifest = (version) => `<?xml version="1.0" encoding="UTF-8"?>
<ExtensionManifest Version="7.0" ExtensionBundleId="com.mamzzone.sfxdirector.classic" ExtensionBundleVersion="${version}" ExtensionBundleName="SFX Director" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <ExtensionList>
    <Extension Id="com.mamzzone.sfxdirector.classic.panel" Version="${version}"/>
  </ExtensionList>
  <ExecutionEnvironment>
    <HostList>
      <Host Name="AEFT" Version="[22.0,99.9]"/>
    </HostList>
    <LocaleList>
      <Locale Code="All"/>
    </LocaleList>
    <RequiredRuntimeList>
      <RequiredRuntime Name="CSXS" Version="11.0"/>
    </RequiredRuntimeList>
  </ExecutionEnvironment>
  <DispatchInfoList>
    <Extension Id="com.mamzzone.sfxdirector.classic.panel">
      <DispatchInfo>
        <Resources>
          <MainPath>./index.html</MainPath>
          <CEFCommandLine>
            <Parameter>--enable-nodejs</Parameter>
            <Parameter>--mixed-context</Parameter>
            <Parameter>--autoplay-policy=no-user-gesture-required</Parameter>
          </CEFCommandLine>
        </Resources>
        <Lifecycle>
          <AutoVisible>true</AutoVisible>
        </Lifecycle>
        <UI>
          <Type>Panel</Type>
          <Menu>SFX Director</Menu>
          <Geometry>
            <Size>
              <Height>760</Height>
              <Width>420</Width>
            </Size>
            <MinSize>
              <Height>400</Height>
              <Width>320</Width>
            </MinSize>
          </Geometry>
        </UI>
      </DispatchInfo>
    </Extension>
  </DispatchInfoList>
</ExtensionManifest>
`;

for (const [host, { dist, manifest, cep, entry = "src/index.js" }] of Object.entries(HOSTS)) {
  if (only && only !== `--${host}`) continue;
  const out = `${root}${dist}`;
  rmSync(out, { recursive: true, force: true });
  cpSync(`${root}public`, out, { recursive: true });
  if (manifest) writeFileSync(`${out}/manifest.json`, JSON.stringify({ ...JSON.parse(readFileSync(`${root}public/manifest.json`)), ...manifest }, null, 2));
  const { version } = JSON.parse(readFileSync(`${root}public/manifest.json`));
  if (cep) {
    rmSync(`${out}/manifest.json`);
    rmSync(`${out}/icons`, { recursive: true });
    mkdirSync(`${out}/CSXS`);
    writeFileSync(`${out}/CSXS/manifest.xml`, cepManifest(version));
    cpSync(`${root}src/cep/host.jsx`, `${out}/host.jsx`);
  }
  await build({
    ...(cep ? { banner: { js: `globalThis.__sfxVersion=${JSON.stringify(version)};` } } : {}),
    plugins: [useHost(host), withoutNode],
    entryPoints: [`${root}${entry}`],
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
