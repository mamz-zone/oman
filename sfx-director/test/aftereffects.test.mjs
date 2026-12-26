import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { encodePng } from "./mock-ae.mjs";
import { decodePng } from "../src/core/png.js";
import { suite } from "./ae-suite.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("reads PNG files of every kind After Effects writes, and knows an unfinished one", () => {
  const rgb = (x, y) => [(x * 9) % 256, (y * 13) % 256, (x * y) % 256];
  for (const colour of [2, 6]) for (const depth of [8, 16]) {
    const file = encodePng({ width: 37, height: 23, rgb }, { colour, depth }), image = decodePng(file);
    assert.deepEqual([image.width, image.height], [37, 23]);
    for (let y = 0; y < 23; y++) for (let x = 0; x < 37; x++) { const o = image.at(x, y); assert.deepEqual([image.bytes[o + 2], image.bytes[o + 1], image.bytes[o]], rgb(x, y)); }
    for (const cut of [0.3, 0.7, 0.98]) assert.throws(() => decodePng(file.subarray(0, file.length * cut)), /Truncated/);
  }
  assert.deepEqual([...decodePng(encodePng({ width: 2, height: 2, rgb: () => [200, 100, 50], alpha: 0 }, { colour: 6 })).bytes.subarray(0, 3)], [0, 0, 0], "transparent is black");
});

test("every Premiere module has a counterpart that offers the same functions", async () => {
  const names = (dir) => readdirSync(`${root}src/${dir}`).sort(), exported = (dir, f) => [...readFileSync(`${root}src/${dir}/${f}`, "utf8").matchAll(/^export (?:async )?(?:function|const|class) (\w+)/gm)].map((m) => m[1]);
  for (const f of names("premiere")) assert.ok(names("aftereffects").includes(f), f);
  const shared = (dir, f) => [...readFileSync(`${root}src/${dir}/${f}`, "utf8").matchAll(/^export \{([^}]+)\} from/gm)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
  const used = ["pipeline.js", "clip.js", "diagnostics.js", "ending.js", "ui/ending-tab.js", "ui/clip-tab.js", "ui/studio-tab.js", "ui/i18n.js"].map((f) => readFileSync(`${root}src/${f}`, "utf8")).join("\n");
  for (const [, list, file] of used.matchAll(/import \{([^}]+)\} from "[./]+premiere\/([\w-]+\.js)"/g)) for (const name of list.split(",").map((x) => x.trim())) for (const dir of ["aftereffects", "cep"]) if (dir !== "cep" || names("cep").includes(file)) assert.ok(exported(dir, file).includes(name) || shared(dir, file).includes(name), `${file}: ${name}`);
});

await suite("aftereffects");
