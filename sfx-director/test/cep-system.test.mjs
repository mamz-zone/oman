import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { normalize } from "node:path";
import https from "node:https";
import vm from "node:vm";
import { build } from "esbuild";
import { TMP } from "./fixture.mjs";

/** What the older panel offers in place of the newer one: the web, keys, files and dialogs, over real connections and files. */
const root = fileURLToPath(new URL("..", import.meta.url)), home = `${TMP}cep home`;
mkdirSync(home, { recursive: true });
await build({ entryPoints: [`${root}src/cep/system.js`], bundle: true, format: "iife", outfile: `${TMP}system.js`, logLevel: "error" });
execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", `${TMP}k.pem`, "-out", `${TMP}c.pem`, "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], { stdio: "ignore" });
const cert = readFileSync(`${TMP}c.pem`), server = https.createServer({ key: readFileSync(`${TMP}k.pem`), cert }, (request, response) => {
  const parts = [];
  request.on("data", (d) => parts.push(d));
  request.on("end", () => {
    if (request.url === "/slow") return;
    if (request.url === "/cut") { response.writeHead(200, { "content-length": 100 }); response.write("abc"); return void setTimeout(() => response.destroy(), 20); }
    if (request.url === "/bytes") return void response.end(Buffer.from([0, 255, 128, 10]));
    response.writeHead(request.url === "/refused" ? 401 : 200, { "X-Cost": "12" });
    response.end(JSON.stringify({ method: request.method, key: request.headers["xi-api-key"], body: Buffer.concat(parts).toString("utf8") }));
  });
});
await new Promise((r) => server.listen(0, r));
test.after(() => { server.closeAllConnections(); server.close(); });
const at = (p) => `https://localhost:${server.address().port}${p}`;

function panel({ trusted = true, dialog, system = "linux", web } = {}) {
  const asked = [], require = createRequire(import.meta.url), agent = new https.Agent(trusted ? { ca: cert } : {});
  const node = (name) => (name === "https" ? web || { request: (url, o, done) => https.request(url, { ...o, agent }, done) } : name === "process" ? { ...process, env: { ...process.env, APPDATA: home }, versions: process.versions } : name === "os" ? { ...require("os"), homedir: () => home, tmpdir: () => home, platform: () => system, release: () => "1" } : require(name));
  const window = { require: node, location: { pathname: `${encodeURI(root)}index.html` }, navigator: { userAgent: "Chrome/99.0" }, document: { createElement() {}, readyState: "complete" }, console, setTimeout, clearTimeout, Uint8Array, TextEncoder,
    fetch: async (url) => (asked.push(url), { ok: true, status: 200, browser: true }), __adobe_cep__: { getHostEnvironment: () => JSON.stringify({ appVersion: "25.1" }) }, cep: { fs: { showOpenDialogEx: () => dialog } } };
  window.globalThis = window;
  vm.runInNewContext(readFileSync(`${TMP}system.js`, "utf8"), window);
  return { ...window.__sfxHost, fetch: window.fetch, asked };
}

test("requests reach a service whole and come back whole", async () => {
  const { fetch, asked } = panel(), r = await fetch(at("/"), { method: "POST", headers: { "xi-api-key": "k" }, body: "{\"text\":\"صوت ناعم\"}" });
  assert.deepEqual([r.ok, r.status, r.headers.get("x-cost"), r.headers.get("none")], [true, 200, "12", null]);
  assert.deepEqual({ ...(await r.json()) }, { method: "POST", key: "k", body: "{\"text\":\"صوت ناعم\"}" });
  assert.deepEqual([...new Uint8Array(await (await fetch(at("/bytes"))).arrayBuffer())], [0, 255, 128, 10]);
  const refused = await fetch(at("/refused"));
  assert.deepEqual([refused.ok, refused.status], [false, 401]);
  assert.deepEqual(asked, []);
});

test("a request can be stopped; a cut answer is an error and is not sent twice", async () => {
  const { fetch, asked } = panel(), stop = new AbortController(), slow = fetch(at("/slow"), { signal: stop.signal });
  setTimeout(() => stop.abort(), 30);
  await assert.rejects(slow, /Stopped/);
  await assert.rejects(fetch(at("/cut"), { method: "POST", body: "x" }));
  assert.deepEqual(asked, []);
});

test("the browser takes over where only the system knows the certificate or the way out", async () => {
  const { fetch, asked } = panel({ trusted: false });
  assert.equal((await fetch(at("/"))).browser, true);
  assert.equal((await fetch("https://localhost:1/")).browser, true);
  assert.equal(asked.length, 2);
});

test("a connection refused at every address goes to the browser; one lost later does not", async () => {
  const fail = (error) => ({ request: () => ({ on(name, f) { if (name === "error") setTimeout(() => f(error)); }, end() {} }) });
  const refused = (syscall) => Object.assign(new Error("x"), { code: "ECONNREFUSED", syscall }), several = (...list) => Object.assign(new AggregateError(list), { code: "ECONNREFUSED" });
  const { fetch, asked } = panel({ web: fail(several(refused("connect"), refused("connect"))) });
  assert.equal((await fetch("https://localhost/")).browser, true);
  assert.equal(asked.length, 1);
  const later = panel({ web: fail(several(refused("connect"), refused("read"))) });
  await assert.rejects(later.fetch("https://localhost/"));
  assert.deepEqual(later.asked, []);
});

test("Windows encrypts a key, and another panel can open it", { skip: process.platform !== "win32" }, async () => {
  const { secureStorage } = panel({ system: "win32" }).uxp.storage, secret = "sk_مفتاح-123";
  await secureStorage.setItem("elevenKey", secret);
  const written = readFileSync(`${home}/SFX Director/keys.json`, "utf8");
  for (const form of [secret, Buffer.from(secret).toString("base64")]) assert.ok(!written.includes(form));
  assert.ok(JSON.parse(written).elevenKey.length > 100);
  const next = panel({ system: "win32" }).uxp.storage.secureStorage;
  assert.equal(Buffer.from(await next.getItem("elevenKey")).toString(), secret);
  await next.removeItem("elevenKey");
  await assert.rejects(panel({ system: "win32" }).uxp.storage.secureStorage.getItem("elevenKey"));
});

test("without encryption a key is never written down; chosen folders keep their names", async () => {
  const { uxp } = panel({ dialog: { err: 0, data: ["/tmp/أصوات 100% a%20b"] } }), { secureStorage, localFileSystem } = uxp.storage;
  await secureStorage.setItem("elevenKey", "secret-123");
  assert.equal(Buffer.from(await secureStorage.getItem("elevenKey")).toString(), "secret-123");
  const written = readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  for (const f of written) assert.ok(!readFileSync(`${f.parentPath}/${f.name}`, "utf8").includes("secret-123"), f.name);
  await secureStorage.removeItem("elevenKey");
  await assert.rejects(secureStorage.getItem("elevenKey"));
  assert.equal((await localFileSystem.getFolder()).nativePath, normalize("/tmp/أصوات 100% a%20b"));
  assert.equal(panel({ dialog: { err: 0, data: [] } }).uxp.host.version, "25.1");
  assert.equal(await panel({ dialog: { err: 0, data: [] } }).uxp.storage.localFileSystem.getFolder(), null);
});
