import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "acorn";
import { suite } from "./ae-suite.mjs";
import { createCep } from "./mock-cep.mjs";

const source = readFileSync(new URL("../src/cep/host.jsx", import.meta.url), "utf8");

test("the script is written in the language After Effects reads", () => {
  assert.ok(/^[\x00-\x7f]*$/.test(source), "plain letters only: the file has no encoding of its own");
  const walk = (node, seen) => { if (!node || typeof node !== "object") return; if (node.type) seen(node); for (const v of Object.values(node)) Array.isArray(v) ? v.forEach((x) => walk(x, seen)) : walk(v, seen); };
  walk(parse(source, { ecmaVersion: 3 }), (n) => {
    // "a ? b : c ? d : e" is grouped from the left there.
    if (n.type === "ConditionalExpression") for (const part of [n.test, n.consequent, n.alternate]) assert.notEqual(part.type, "ConditionalExpression", `nested choice at ${source.slice(n.start, n.start + 60)}`);
  });
});

test("text of every kind crosses to After Effects and back unharmed; refusals keep their reason", async () => {
  const host = createCep({ pixel: () => [0, 0, 0], layers: [{ name: "A.mp4", start: 0, end: 4 }] }), name = "حفل \" ' \\ %20 \u2028\n😀";
  host.app.beginUndoGroup("x");
  host.comp.name = name;
  host.app.endUndoGroup();
  const ask = (script) => new Promise((done) => globalThis.__adobe_cs__.evalScript(script, done));
  await ask(`$.evalFile(new File("host.jsx"))`);
  const raw = await ask(`SFX_DIRECTOR.run("context", null)`);
  assert.ok(/^[\x20-\x7e]+$/.test(raw));
  assert.equal(JSON.parse(raw).ok.comp.name, name);
  assert.equal(JSON.parse(await ask(`SFX_DIRECTOR.run("audio", {"comp": 999})`)).code, "NO_SEQUENCE");
  assert.match(JSON.parse(await ask(`SFX_DIRECTOR.run("nothing", {})`)).error, /not a function|undefined/);
});

await suite("cep");
