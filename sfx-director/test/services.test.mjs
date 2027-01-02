import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { buildVideo, framePath, signatureOf, TMP } from "./fixture.mjs";
import { createHost } from "./mock-host.mjs";
import { DEFAULT_SETTINGS, loadSettings, secrets } from "../src/services/settings.js";
import { getAccount, keyStatus } from "../src/services/elevenlabs.js";
import { buildReport, runDiagnostics, saveReport } from "../src/diagnostics.js";
import { copyText } from "../src/services/clipboard.js";
import { openClaudeApp, prepareWorkspace } from "../src/services/claude-code.js";
import { libraryPage, listSounds, pickFromElevenLabs } from "../src/services/library.js";
import { Session } from "../src/pipeline.js";
import { FrameExporter } from "../src/premiere/frames.js";
import { readTimeline } from "../src/premiere/timeline.js";

buildVideo();
mkdirSync(TMP, { recursive: true });
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=1.2:r=44100:a=0.5", "-b:a", "128k", `${TMP}lib.mp3`]);
const SOUND = readFileSync(`${TMP}lib.mp3`);
const frameFile = async (frame, ext) => readFileSync(framePath(frame, ext));
const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
const ui = { textMode: "marks on", probeSlider: async () => "line 300x4", probeMotion: async () => "60 frames", auditLayout: () => [], describeInterface: () => "Panel 400x800" };
function setup(options = {}) {
  const host = createHost({ frameFile, ...options });
  globalThis.__sfxHost = host.modules;
  let text = "user text";
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: options.clipboard || { writeText: async (v) => { if (typeof v !== "string") throw new Error("string only"); text = v; }, readText: async () => text } } });
  globalThis.fetch = async () => json({ first_name: "Test", subscription: { character_count: 1, character_limit: 100, tier: "pro" } });
  return { host, ctx: { ...ui, settings: { ...DEFAULT_SETTINGS }, keys: { eleven: "sk_secret_123456789", claude: "" } }, clip: () => text };
}
const status = (results) => Object.fromEntries(results.map((r) => [r.id, r.status]));

for (const windows of [false, true]) {
  test(`full check passes and leaves no trace (${windows ? "Windows" : "macOS"})`, async () => {
    const { host, ctx, clip } = setup({ windows });
    const before = JSON.stringify(host.audio.map((t) => t.items.length)), seen = [];
    const results = await runDiagnostics({ ...ctx, settings: await loadSettings() }, { full: true, onResult: (r) => seen.push(r.id) });
    assert.deepEqual(results.filter((r) => r.status !== "ok" && r.group !== "hearing").map((r) => [r.id, r.detail]), []);
    assert.ok(results.filter((r) => r.group === "hearing").every((r) => r.status === "warn"), "a package without the model says so and is not a fault");
    assert.equal(seen.length, results.length);
    assert.equal(JSON.stringify(host.audio.map((t) => t.items.length)), before);
    assert.deepEqual(host.log.sequences, []);
    assert.equal((await (await host.project.getRootItem()).getItems()).length, 0, "test bin removed");
    assert.equal((await host.project.getActiveSequence()).name, "Ad final");
    assert.ok(![...host.files.keys()].some((f) => /sfxtest|sfxdirector_test/.test(f)));
    assert.equal(clip(), "user text", "the user's clipboard is restored");
  });
}

test("quick check only reads", async () => {
  const { host, ctx } = setup();
  await runDiagnostics(ctx, { full: false, onResult() {} });
  assert.deepEqual(host.log.transactions, []);
});

test("a fault is named exactly and dependent checks are skipped", async () => {
  const { host, ctx } = setup();
  host.modules.premierepro.Exporter.exportSequenceFrame = async () => { throw new Error("Disk full"); };
  host.modules.premierepro.SequenceEditor.getEditor = () => ({ createOverwriteItemAction() { throw new Error("Track index out of range"); } });
  const results = await runDiagnostics(ctx, { full: true, onResult() {} }), s = status(results);
  assert.deepEqual([s["frames.bmp"], s["frames.repeat"], s["frames.picture"]], ["fail", "skip", "skip"]);
  assert.match(results.find((r) => r.id === "frames.bmp").detail, /Disk full/);
  assert.deepEqual([s["edit.newtrack"], s["edit.position"], s["edit.cleanup"]], ["fail", "skip", "ok"]);
  assert.match(results.find((r) => r.id === "edit.newtrack").detail, /Track index out of range/);
});

test("a refusal in bare text is reported word for word", async () => {
  const { host, ctx } = setup();
  host.modules.premierepro.Exporter.exportSequenceFrame = async () => { throw "Internal error : File Format is not supported"; };
  const results = await runDiagnostics(ctx, { full: false, onResult() {} });
  assert.match(results.find((r) => r.id === "frames.bmp").detail, /FRAME_EXPORT: s\d+\.png: Internal error : File Format is not supported/);
  host.modules.premierepro.Project.getActiveProject = async () => { throw "No project for you"; };
  assert.ok((await runDiagnostics(ctx, { full: false, onResult() {} })).some((r) => r.detail === "No project for you"));
});

test("frames are read on both systems, also when Premiere writes the ending twice, and nothing stays behind", async () => {
  for (const options of [{ windows: false }, { windows: true }, { windows: false, doubleEnding: true }, { windows: true, doubleEnding: true }]) {
    const { host } = setup(options), timeline = await readTimeline(), x = new FrameExporter(timeline);
    await x.prepare("e1");
    assert.deepEqual(await x.signature(80), signatureOf(80));
    assert.ok(![...host.files.keys()].some((f) => /[\\/]s80\./.test(f)));
    const picture = await x.picture(80), made = host.log.frames;
    assert.ok(host.files.has(picture));
    assert.equal(await x.picture(80), picture);
    assert.equal(host.log.frames, made, "a picture is made once");
    await x.prepare("e2");
    assert.ok(!host.files.has(picture));
  }
});

test("the report holds evidence but no keys or user name", async () => {
  const { host, ctx } = setup();
  globalThis.fetch = async () => json({ detail: { status: "invalid_api_key", message: "Bad key sk_secret_123456789" } }, 401);
  const results = await runDiagnostics(ctx, { full: false, onResult() {} }), report = buildReport(ctx, results, false);
  assert.match(report, /\*\*FAIL\*\* `eleven`/);
  assert.ok(!report.includes("sk_secret") && !report.includes("/Users/me"));
  const { path } = await saveReport(report);
  assert.equal(new TextDecoder().decode(host.files.get(path)), report);
});

test("copying works with each clipboard form and never claims a false success", async () => {
  for (const form of ["string", "object", "setContent", "write"]) {
    let text = "";
    const strict = (wantString) => async (v) => { if ((typeof v === "string") !== wantString) throw new Error("wrong type"); text = wantString ? v : v["text/plain"]; };
    const clipboard = { readText: async () => text };
    if (form === "string") clipboard.writeText = strict(true);
    if (form === "object") clipboard.writeText = strict(false);
    if (form === "setContent") clipboard.setContent = strict(false);
    if (form === "write") clipboard.write = strict(false);
    setup({ clipboard });
    assert.ok((await copyText("cd x\nclaude")).ok && text === "cd x\nclaude", form);
  }
  setup({ clipboard: { writeText: async () => {}, readText: async () => "something else" } });
  assert.equal((await copyText("x")).ok, false);
});

test("the Claude app link carries the folder and request", async () => {
  const { host } = setup({ windows: true });
  await openClaudeApp(await prepareWorkspace(), "sfx", "ar");
  const url = new URL(host.log.opened[0]);
  assert.equal(`${url.protocol}//${url.host}${url.pathname}`, "claude://code/new");
  assert.equal(url.searchParams.get("folder"), "C:\\Users\\me\\SFX Director");
  assert.match(url.searchParams.get("q"), /SKILL\.md/);
  assert.ok(JSON.parse(new TextDecoder().decode(host.files.get("C:\\Users\\me\\SFX Director\\.claude\\settings.json"))).permissions.allow.length);
});

test("a download from the ElevenLabs library is picked up once complete", async () => {
  const { host } = setup(), dir = `${host.home}/Downloads`;
  host.files.set(`${dir}/old.mp3`, new Uint8Array(SOUND));
  setTimeout(() => host.files.set(`${dir}/new.mp3`, new Uint8Array(SOUND.subarray(0, 900))), 300);
  setTimeout(() => host.files.set(`${dir}/new.mp3`, new Uint8Array(SOUND)), 1500);
  assert.equal(await pickFromElevenLabs("Cinematic Whoosh!", dir, () => false), `${dir}/new.mp3`);
  assert.deepEqual(host.log.opened, ["https://elevenlabs.io/sound-effects/cinematic-whoosh"]);
  assert.equal(libraryPage(""), "https://elevenlabs.io/sound-effects");
  let stop = false;
  setTimeout(() => (stop = true), 200);
  assert.equal(await pickFromElevenLabs("x", dir, () => stop), null);
  await assert.rejects(pickFromElevenLabs("x", "/nowhere", () => false).then((r) => { if (r === null) throw new Error("no folder check"); }));
});

test("stored sounds are used instead of generating, and generated ones are stored", async () => {
  const { host } = setup(), sent = [];
  host.dirs.add(`${host.home}/Sounds`);
  host.dirs.add(`${host.home}/Sounds/Hits`);
  host.files.set(`${host.home}/Sounds/Hits/Deep_metal_slam.mp3`, new Uint8Array(SOUND));
  host.files.set(`${host.home}/Sounds/notes.txt`, new Uint8Array(3));
  const [stored] = await listSounds(`${host.home}/Sounds`);
  assert.equal(stored.description, "Hits: Deep metal slam");
  let plan = null, brief = "";
  globalThis.fetch = async (url, init) => {
    if (url.includes("subscription")) return json({ character_count: 0, character_limit: 9, tier: "free" });
    if (url.includes("sound-generation")) { sent.push([JSON.parse(init.body).text.split(".")[0], url.split("=")[1]]); return new Response(SOUND); }
    brief = JSON.parse(init.body).messages[0].content.pop().text;
    return json({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(plan) }] });
  };
  const sound = (over) => ({ event_id: null, time: 2, sync: "start", category: "foley", label: "x", reason: "", library_id: null, library_query: "", reuse_key: over.prompt, duration: 1, gain: 0, pan: 0, pan_end: 0, preset: "none", intensity: 0, fade_in: 0, fade_out: 0, importance: 5, ...over });
  plan = { summary: "", scenes: [], music: [], sfx: [sound({ prompt: "slam", library_id: stored.id }), sound({ time: 5, prompt: "cloth movement", library_id: "F-invented" })] };
  const session = new Session({ settings: { ...DEFAULT_SETTINGS, goal: "custom", planner: "api", level: "simple", libraryFolder: `${host.home}/Sounds` }, keys: { eleven: "e", claude: "c" }, report() {}, isCancelled: () => false });
  const go = async () => { const { timeline } = await Session.inspect(); await session.analyse({ timeline, voiceTracks: [], notes: "" }); const p = await session.plan(); return { p, r: await session.generate(p), placed: await session.place(p) }; };
  const first = await go();
  assert.match(brief, new RegExp(`${stored.id}: Hits: Deep metal slam`));
  assert.deepEqual([sent, first.r.reused, first.placed.sounds], [[["cloth movement", "mp3_44100_128"]], 1, 2]);
  assert.ok((await listSounds("")).some((s) => s.description === "cloth movement"), `kept for later projects: ${(await import("../src/services/log.js")).logText().split("\n").slice(-12).join(" / ")}`);
  plan.sfx[1] = sound({ time: 5, prompt: "cloth movement", reuse_key: "z" });
  const second = await go();
  assert.deepEqual([sent.length, second.r.reused], [1, 2], "an identical request is found in the library");
});

test("a large sound collection reaches Claude as a searchable file", async () => {
  const { host } = setup();
  host.dirs.add(`${host.home}/Sounds`);
  for (let i = 0; i < 300; i++) host.files.set(`${host.home}/Sounds/${i % 2 ? "انتقال سريع" : "Metal hit"} ${"abcdefghij"[i % 10]}${i}.wav`, new Uint8Array(SOUND));
  let stop = false;
  const session = new Session({ settings: { ...DEFAULT_SETTINGS, goal: "custom", level: "pro", libraryFolder: `${host.home}/Sounds` }, keys: { eleven: "e" }, report: (s) => { if (s === "waiting") stop = true; }, isCancelled: () => stop });
  const { timeline } = await Session.inspect();
  await session.analyse({ timeline, voiceTracks: [], notes: "" });
  await assert.rejects(session.plan(), /CANCELLED/);
  const read = (n) => new TextDecoder().decode(host.files.get(`${host.home}/SFX Director/job/${n}`));
  const lines = read("library.txt").split("\n");
  assert.equal(lines.length, session.sounds.size);
  assert.ok(lines.length >= 300 && lines.some((l) => /^F[0-9a-f]+: انتقال سريع/.test(l)));
  assert.match(read("request.md"), /sounds, one per line, in job\/library\.txt/);
  assert.ok(read("request.md").length < 20000);
});

test("the account behind a key is read, and a refused key is told apart from no connection", async () => {
  setup();
  const user = (o) => (globalThis.fetch = async () => json({ email: "a@b.c", subscription: { tier: "starter", character_count: 40, character_limit: 100 }, ...o }));
  user({ first_name: "Sultan" });
  assert.deepEqual(await getAccount("k"), { name: "Sultan", tier: "starter", limit: 100, left: 60 });
  user({});
  assert.equal((await getAccount("k")).name, "a@b.c");
  globalThis.fetch = async () => json({ detail: { status: "invalid_api_key" } }, 401);
  await assert.rejects(getAccount("k"), (e) => e.code === "ELEVEN_KEY");
  globalThis.fetch = async () => json({ detail: { status: "missing_permissions" } }, 401);
  await assert.rejects(getAccount("k"), (e) => e.code === "ELEVEN_PERMISSION" && keyStatus(e) === "ok");
  globalThis.fetch = async () => json({ detail: { status: "invalid_api_key" } }, 401);
  await assert.rejects(getAccount("k"), (e) => keyStatus(e) === "bad");
  // A fault on their side says nothing about the key.
  globalThis.fetch = async () => json({ message: "Internal error" }, 501);
  await assert.rejects(getAccount("k"), (e) => keyStatus(e) === "offline");
});

test("a saved key is found even when storage wakes up late", async () => {
  const { host } = setup(), store = host.modules.uxp.storage.secureStorage, read = store.getItem;
  await secrets.set("eleven", "sk_late");
  let calls = 0;
  store.getItem = async (k) => { if (++calls < 3) throw new Error("not ready"); return read(k); };
  assert.equal(await secrets.recall("eleven", true), "sk_late");
  calls = -100;
  assert.equal(await secrets.recall("eleven", false), "", "no waiting when nothing was saved");
});

test("settings from earlier versions move to the new kinds of video", async () => {
  const { host } = setup();
  host.files.set(`${host.home}/data/settings.json`, new TextEncoder().encode(JSON.stringify({ version: 2, style: "documentary", level: "pro", power: "huge" })));
  const s = await loadSettings();
  assert.deepEqual([s.version, s.type, s.power, s.style], [5, "documentary", "soft", undefined]);
});
