/** Drives the built panel in Chromium against the mock Premiere and takes screenshots. */
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { buildVideo, framePath, TMP } from "./fixture.mjs";
import { execFileSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = fileURLToPath(new URL("..", import.meta.url)), shots = process.env.SHOTS || `${TMP}shots/`;
mkdirSync(shots, { recursive: true });
buildVideo();
if (!existsSync(`${TMP}hit.mp3`)) {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=1.5:r=44100:a=0.9:c=pink", "-af", "volume='if(lt(t,0.2),0,if(lt(t,0.6),0.08,if(lt(t,0.75),1,0.05)))':eval=frame", "-ac", "2", "-b:a", "128k", `${TMP}hit.mp3`]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=14:r=48000:a=0.4:c=brown", "-ac", "2", "-b:a", "192k", `${TMP}music.mp3`]);
}
const mock = (await build({ stdin: { contents: `export { createHost } from "./test/mock-host.mjs"; export { song } from "./test/ending-song.mjs"; export { encodeWav } from "./src/core/wav.js";`, resolveDir: root }, bundle: true, write: false, format: "iife", globalName: "mock" })).outputFiles[0].text;
const server = createServer((req, res) => {
  const url = req.url.split("?")[0];
  const send = (type, body) => (res.writeHead(200, { "content-type": type }), res.end(body));
  if (url === "/mock.js") return send("text/javascript", mock);
  if (url.startsWith("/frame/")) { const [, , ext, n] = url.split("/"); return send("application/octet-stream", readFileSync(framePath(+n, ext))); }
  if (url.startsWith("/audio/")) return send("audio/mpeg", readFileSync(TMP + url.slice(7)));
  const file = `${root}dist${url === "/" ? "/index.html" : url}`;
  if (!existsSync(file)) return res.writeHead(404), res.end();
  let body = readFileSync(file);
  if (url === "/") body = body.toString().replace("<script", '<script src="mock.js"></script><script src="setup.js"></script><script');
  send(url.endsWith(".css") ? "text/css" : url.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8", body);
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const LABELS = [["جو المكان", "ambience", "أجواء هادئة تحت المشهد الأول"], ["ضربة الانتقال", "impact", "تغيّر المشهد بالكامل عند القطع"], ["ظهور الأيقونة", "pop", "أيقونة صغيرة تظهر أعلى اليسار"], ["تصاعد قبل الكشف", "riser", "يبني التشويق قبل المشهد الأخير"], ["ضربة الكشف", "impact", "لحظة الذروة في الإعلان"]];
function browserSetup(labels) {
  const h = window.mock.createHost({
    frameFile: async (n, ext) => new Uint8Array(await (await nativeFetch(`/frame/${ext}/${n}`)).arrayBuffer()),
    voice: { name: "voice over.wav", start: 0.6, end: 2.4 },
  });
  h.files.set('/Users/me/data/settings.json', new Uint8Array([...'{"planner":"api"}'].map((c) => c.charCodeAt(0))));
  // The panel opens before the project, as Premiere restores its workspace.
  const project = h.modules.premierepro.Project.getActiveProject, opened = Date.now();
  h.modules.premierepro.Project.getActiveProject = async () => (Date.now() - opened > 1500 ? project() : null);
  window.__host = h; window.__sfxHost = h.modules;
  let used = 21000;
  window.__nativeFetch = nativeFetch;
  const make = document.createElement.bind(document);
  document.createElement = (name, ...rest) => {
    if (name !== "webview") return make(name, ...rest);
    const frame = make("iframe"), set = frame.setAttribute.bind(frame);
    frame.setAttribute = (k, v) => set(k, k === "src" ? v.replace("plugin:/", "/") : v);
    frame.postMessage = (m) => frame.contentWindow.postMessage(JSON.parse(JSON.stringify(m)), "*");
    return frame;
  };
  window.__calls = 0;
  window.fetch = async (url, init) => {
    window.__calls++;
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
    if (url.endsWith("/v1/user")) return init.headers["xi-api-key"] === "bad" ? json({ detail: { status: "invalid_api_key" } }, 401) : json({ first_name: "سلطان", subscription: { tier: "starter", character_count: used, character_limit: 100000 } });
    if (url.includes("subscription")) return init.headers["xi-api-key"] === "bad" ? json({ detail: { status: "invalid_api_key", message: "Invalid API key" } }, 401) : json({ character_count: used, character_limit: 100000, tier: "creator" });
    if (url.includes("sound-generation")) { used += 30; return nativeFetch("/audio/hit.mp3"); }
    if (url.includes("/v1/music")) { used += 400; window.__musicCalls = (window.__musicCalls || 0) + 1; return nativeFetch("/audio/music.mp3"); }
    if (url.includes("count_tokens")) return json({ input_tokens: 3 });
    const ids = [...JSON.parse(init.body).messages[0].content.pop().text.matchAll(/^(E\d+): (\w+) at ([\d.]+)/gm)].map((m) => ({ id: m[1], time: +m[3] }));
    const at = (t) => (ids.find((e) => Math.abs(e.time - t) < 0.03) || {}).id || null;
    const times = [null, 3, 4.52, 10, 10];
    const plan = {
      summary: "إعلان قصير يبدأ هادئًا، ثم يتغير المشهد وتظهر أيقونة، وينتهي بكشف قوي عند الثانية 10.",
      transitions: [], concept: "كل صوت مصنوع من معدن خفيف وهواء، يبدأ ناعمًا وينتهي بضربة واحدة عند الكشف.", scenes: [{ start: 0, end: 4, world: "calm", description: "لقطة هادئة تعرّف بالمكان", mood: "", energy: 3 }, { start: 4, end: 12, world: "motion", description: "أيقونات تظهر ثم الكشف النهائي", mood: "", energy: 7 }], sfx: labels.map(([label, category, reason], i) => ({ event_id: times[i] ? at(times[i]) : null, time: times[i] || 0, sync: ["start", "peak", "start", "end", "peak"][i], category, label, reason, prompt: ["Quiet modern room tone, soft air", "Deep cinematic impact, metallic transient, long sub decay", "Tiny bright UI pop, clean, very short", "Tense airy riser building fast", "Huge trailer hit, sub boom, large hall"][i], reuse_key: `k${i}`, duration: [6, 2, 0.6, 3, 3][i], gain: 0, pan: i === 2 ? -0.4 : 0, pan_end: 0, library_id: null, library_query: "cinematic hit", preset: ["none", "punch", "softUi", "riser", "trailer"][i], intensity: 60, fade_in: 0, fade_out: 0.2, importance: [4, 8, 5, 7, 9][i] })),
      music: [{ start: 0, end: 4, energy: 2, mood: "هادئ وغامض", styles: ["ambient piano", "soft pads"], transition: "crossfade", gain: 0 }, { start: 4, end: 9, energy: 6, mood: "تصاعد", styles: ["pulsing synths"], transition: "build", gain: 0 }, { start: 9, end: 12, energy: 9, mood: "حماسي", styles: ["epic drums"], transition: "drop", gain: 0 }],
    };
    return json({ stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: JSON.stringify(plan) }] });
  };
}
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] });
// Take away what UXP lacks or renders badly, so the panel cannot depend on it by accident.
await page.addInitScript(() => {
  delete Element.prototype.toggleAttribute;
  delete Element.prototype.replaceChildren;
  delete window.TextEncoder;
  delete window.TextDecoder;
  delete window.HTMLCanvasElement;
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errors.push(m.text()));
await page.route("**/setup.js", (r) => r.fulfill({ contentType: "text/javascript", body: `window.TextDecoder2 = class { decode(b) { return decodeURIComponent(escape(String.fromCharCode(...b))); } }; window.nativeFetch = window.fetch.bind(window); (${browserSetup})(${JSON.stringify(LABELS)});` }));
await page.route("**/favicon.ico", (r) => r.fulfill({ body: "" }));
page.setDefaultTimeout(9000);
/** The panel scrolls inside itself, so a full picture needs a window as tall as the page. */
const shot = async (name, full = false) => {
  const size = page.viewportSize();
  if (full) await page.setViewportSize({ width: size.width, height: 90 + (await page.evaluate(() => document.querySelector("#scroll").scrollHeight)) });
  await page.screenshot({ path: `${shots}${name}.png` });
  if (full) await page.setViewportSize(size);
};
/** Drag a slider's knob like a person: press, move in steps, release. */
const drag = async (name, to) => {
  const el = page.locator(".slider", { hasText: name }).first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.locator(".slider-line").boundingBox(), knob = await el.locator(".slider-knob").boundingBox();
  await page.mouse.move(knob.x + 7, knob.y + 7);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to, box.y + 40, { steps: 6 });
  await page.mouse.up();
  return el.locator(".slider-value").innerText();
};
// Arabic labels are wrapped in direction marks, so match around them.
const label = (text) => new RegExp(`^[\\u202A-\\u202C]*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\u202A-\\u202C]*$`);
const click = (text, scope = page) => scope.getByText(label(text)).first().click();
const expect = (ok, message) => { if (!ok) throw new Error(message); };
/** Nothing may stick out of the panel sideways. */
const noOverflow = async (where) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#scroll").scrollWidth <= document.querySelector("#scroll").clientWidth + 1), `horizontal overflow: ${where}`);

try {
  await page.goto(base);
  await page.getByText("حلّل التايملاين").waitFor();
  await page.getByText("افتح تسلسلًا على التايملاين").waitFor();
  expect(!(await page.locator(".note.bad").count()), "no error while waiting for a project");
  await page.getByText("Ad final").waitFor();
  await shot("1-setup-no-key"); await noOverflow("setup");
  expect(await page.locator(".btn.primary.disabled").count(), "analyse must be disabled without a key");

  await click("افتح الإعدادات");
  await page.locator("input[type=password]").first().fill("bad");
  await click("حفظ واختبار");
  await page.getByText("مفتاح ElevenLabs غير صحيح").waitFor();
  await page.locator("input[type=password]").first().fill("good");
  await click("حفظ واختبار");
  await page.getByText("الرصيد: 79,000 من 100,000 نقطة").waitFor();
  await page.locator("input[type=password]").nth(1).fill("ck");
  await page.getByText("حفظ واختبار").nth(1).click();
  await page.getByText("المفتاح يعمل.").waitFor();
  await page.getByText("ElevenLabs متصل").waitFor();
  await page.locator(".account-name", { hasText: "سلطان" }).waitFor();
  await shot("2-settings", true); await noOverflow("settings");

  await click("الاستوديو");
  await page.getByText("ماذا تريد الآن؟").waitFor();
  await click("ملكة وأعراس عمانية");
  await page.getByText("دون أي طابع عربي").waitFor();
  expect((await page.locator(".level").count()) === 0, "levels give way to the chosen kind");
  await page.waitForTimeout(300); await shot("3-setup-wedding", true); await noOverflow("wedding");
  await page.locator('input[type=text]').fill("ملكاتي");
  await click("حفظ");
  await page.locator(".chip.on", { hasText: "ملكاتي" }).waitFor();
  await click("يحدده Claude");
  await click("أختار بنفسي");
  await click("احترافي");
  await shot("3-setup", true);
  expect(/بدون مؤثرات/.test(await drag("أقصى عدد للمؤثرات", 0)), "no effects at zero");
  await drag("أقصى عدد للمؤثرات", 0.7);
  expect(/-24\.0 dB/.test(await drag("خفض الموسيقى تحت الكلام", 0)), "slider follows a drag to its end");
  expect(/-12\.0 dB/.test(await drag("خفض الموسيقى تحت الكلام", 0.5)), "slider follows a drag to the middle");
  await page.waitForFunction(() => /"duckDb": -12/.test(new TextDecoder2().decode(window.__host.files.get("/Users/me/data/settings.json"))));
  await page.getByText("مهندس الصوت").first().waitFor();
  await click("قوي");
  await page.waitForFunction(() => /"engineer": "strong"/.test(new TextDecoder2().decode(window.__host.files.get("/Users/me/data/settings.json"))));
  await click("متوازن");
  await click("حلّل التايملاين");
  await page.locator(".loader").waitFor(); await shot("4-running");
  // Leaving the page during a run and coming back finds the same run, still moving, and its Stop button.
  await page.locator(".tab").nth(4).click();
  await page.locator(".tab").nth(0).click();
  await page.locator(".loader").waitFor();
  await page.getByText("ولّد الأصوات").waitFor({ timeout: 40000 });
  
  // A view arrives from top to bottom: nothing further down may be seen before what stands above it.
  const seen = await page.evaluate(() => Array.from(document.querySelectorAll(".page > *"), (el) => +getComputedStyle(el).opacity));
  expect(seen.every((v, i) => !i || v <= seen[i - 1] + 0.01), `arrives out of order: ${seen.join(" ")}`);
  await page.waitForTimeout(600); await shot("5-review", true); await noOverflow("review");
  await page.locator(".sound-name", { hasText: "ضربة الكشف" }).click();
  await page.locator(".details").waitFor(); await shot("6-details", true); await noOverflow("details");
  const active = () => page.locator(".sound .check.on").count(), beforeOff = await active();
  await page.locator(".chip", { hasText: /^[\u202A-\u202C]*ظهور/ }).click();
  expect((await active()) < beforeOff, "a whole kind can be switched off");
  await page.locator(".chip", { hasText: /^[\u202A-\u202C]*ظهور/ }).click();
  await click("ولّد الأصوات");
  await page.getByText(label("ضعها على التايملاين")).waitFor({ timeout: 40000 });
  await page.locator(".sound .btn", { hasText: "استماع" }).nth(1).click();
  await page.waitForFunction(() => window.__host.log.played.length === 1);
  await click("ولّد موسيقى أخرى");
  await page.waitForFunction(() => window.__musicCalls === 2);
  await page.locator(".btn.primary", { hasText: "ضعها على التايملاين" }).waitFor();
  await click("ضعها على التايملاين");
  await page.getByText(label("انتهى")).waitFor({ timeout: 40000 });
  await shot("7-done");
  const placed = await page.evaluate(() => window.__host.audio.map((t) => [t.name, ...t.items.map((i) => `${i.name.split("_")[0]}@${i.start.toFixed(2)}`)]));
  console.log(JSON.stringify(placed));
  expect(placed[0][1] === "voice over.wav@0.60", "voice track changed");

  // The same video again, for transitions only: straight to the design, no scan.
  const exported = await page.evaluate(() => window.__host.log.frames);
  await click("تشغيل جديد");
  await page.getByText("ولن يُفحص مرة أخرى").waitFor();
  await click("انتقالات فقط (Riser + Whoosh)");
  await page.getByText(/في هذا الفيديو/).waitFor();
  await shot("15-transitions", true); await noOverflow("transitions");
  await click("صمّم الأصوات");
  await page.getByText(label("ولّد الأصوات")).waitFor({ timeout: 40000 });
  expect((await page.evaluate(() => window.__host.log.frames)) - exported < 16, "no second scan");
  await shot("16-transitions-review", true); await noOverflow("transitions review");
  const music = () => page.evaluate(() => window.__host.audio.flatMap((t) => t.items).filter((i) => i.name.startsWith("music_")).length), had = await music();
  await click("ولّد الأصوات");
  await page.locator(".btn.primary", { hasText: "ضعها على التايملاين" }).waitFor({ timeout: 40000 });
  await click("ضعها على التايملاين");
  await page.getByText(label("انتهى")).waitFor({ timeout: 40000 });
  await shot("17-transitions-done");
  expect((await music()) === had && had > 0, "the music stays");
  expect((await page.evaluate(() => window.__host.audio.flatMap((t) => t.items).filter((i) => /whoosh|riser/.test(i.name)).length)) >= 3, "transition sounds are placed");

  // The user's own folder: no key, no network, straight to sounds that can be heard.
  await page.evaluate(async () => {
    const h = window.__host, data = new Uint8Array(await (await window.__nativeFetch("/audio/hit.mp3")).arrayBuffer());
    if ((await window.__nativeFetch("/hearing/index.html")).ok) { h.dirs.add("plugin:/hearing"); h.files.set("plugin:/hearing/model.js", new Uint8Array(1)); }
    ["/Users/me/Sounds", "/Users/me/Sounds/Whoosh", "/Users/me/Sounds/Whoosh/v1.25", "/Users/me/Sounds/Whoosh/v1.25/ناعم"].forEach((d) => h.dirs.add(d));
    for (let i = 0; i < 14; i++) h.files.set(`/Users/me/Sounds/${i < 2 ? "Whoosh/v1.25/ناعم/انتقال " : i < 9 ? "Whoosh/انتقال هوائي " : "رايزر "}${i}.mp3`, data);
    h.modules.uxp.storage.localFileSystem.getFolder = async () => ({ nativePath: "/Users/me/Sounds" });
  });
  await click("تشغيل جديد");
  await click("مجلد من جهازي");
  await page.getByText("اختر مجلد أصواتك من جهازك.").waitFor();
  await page.locator(".btn", { hasText: "اختيار" }).click();
  await page.getByText("14 ملف صوتي").waitFor();
  await page.getByText("الأصوات من مجلدك، دون ElevenLabs").waitFor();
  await shot("18-folder", true); await noOverflow("folder");
  const calls = await page.evaluate(() => window.__calls);
  await click("ابحث في مجلدي واختر الأصوات");
  await page.locator(".btn.primary", { hasText: "ضعها على التايملاين" }).waitFor({ timeout: 40000 });
  await page.locator(".sound-name").first().click();
  await page.locator(".treatment-part").first().waitFor();
  console.log((await page.locator(".treatment").innerText()).replace(/\s+/g, " "));
  await shot("19-folder-review", true); await noOverflow("folder review");
  await click("ضعها على التايملاين");
  await page.getByText(label("انتهى")).waitFor({ timeout: 40000 });
  await page.getByText(/رسم Fade in/).waitFor();
  expect((await page.evaluate(() => window.__host.audio.flatMap((t) => t.items).filter((i) => /^sfx_/.test(i.name) && i.levelKeys && i.levelKeys.length >= 2).length)) >= 2, "fades are drawn on the clips");
  await shot("20-folder-done");
  // The picture can be read again from here, and its reading can be cleared: nothing on the timeline changes.
  const clips = () => page.evaluate(() => JSON.stringify(window.__host.audio.map((t) => t.items.map((i) => [i.name, i.start])))), frames = () => page.evaluate(() => window.__host.log.frames), kept = await clips(), read = await frames();
  await click("أعد تحليل التايملاين");
  await page.getByText(/اكتمل تحليل التايملاين من جديد/).waitFor({ timeout: 40000 });
  expect((await frames()) > read + 10, "the picture is read again");
  await shot("21-scanned-again", true); await noOverflow("scanned again");
  await click("امسح التحليل");
  await page.getByText("مُسح التحليل المحفوظ").waitFor();
  await page.getByText("لم يُحلل بعد").waitFor();
  await shot("22-scan-cleared", true); await noOverflow("scan cleared");
  await click("حلّل التايملاين الآن");
  await page.getByText(/اكتمل تحليل التايملاين من جديد/).waitFor({ timeout: 40000 });
  expect((await clips()) === kept, "the sounds on the timeline stay");
  await click("شاهد المجلدات الفرعية (2)");
  await page.getByText("بداخله 1 مجلد").waitFor();
  await shot("23-folders", true); await noOverflow("folders");
  expect((await page.evaluate(() => window.__calls)) === calls, "no request leaves the computer");
  // New files in a deep folder: the whole folder is listened to, by the ear and the model.
  await page.evaluate(() => {
    const h = window.__host, data = h.files.get("/Users/me/Sounds/رايزر 13.mp3"), deep = "/Users/me/Sounds/حزمة/أ/ب/ج/د/هـ/و";
    deep.split("/").slice(4).reduce((at, x) => (h.dirs.add(`${at}/${x}`), `${at}/${x}`), "/Users/me/Sounds");
    for (let i = 0; i < 16; i++) h.files.set(`${deep}/SK_${i}.mp3`, data);
  });
  await page.locator(".btn", { hasText: "اختيار" }).click();
  await page.getByText("30 ملف صوتي").waitFor();
  await click("استمع إلى المجلد كاملًا");
  await page.getByText("سمعت الإضافة").waitFor();
  await page.getByText(/الوقت المتبقي: نحو/).waitFor({ timeout: 60000 }).catch(() => {});
  await shot("24-listening", true); await noOverflow("listening");
  await page.getByText(/استمعت الإضافة إلى 30 منها/).waitFor({ timeout: 90000 });
  await page.getByText(/وتعرّف حتى الآن على 30/).waitFor();
  await page.locator(".seg", { hasText: "ElevenLabs" }).first().click();

  await page.evaluate(() => { const i = window.__host.audio.flatMap((t) => t.items).filter((x) => x.name.startsWith("sfx_")).pop(); i.selected = true; });
  await page.locator(".tab").nth(1).click();
  await click("افتح المقطع المحدد");
  await page.locator(".wave").waitFor(); await shot("8-clip", true); await noOverflow("clip");
  const wave = () => page.locator(".wave").innerHTML(), first = await wave();
  await drag("90 Hz", 0.9);
  await drag("مستوى الصوت", 0.2);
  await page.waitForTimeout(400);
  expect((await wave()) !== first, "the waveform follows the sliders");
  await click("تحت الماء");
  const before = await page.evaluate(() => window.__host.log.transactions.length);
  await click("بعد التعديل");
  await page.waitForFunction(() => window.__host.log.played.length >= 2);
  await click("طبّق على التايملاين");
  await page.getByText("استُبدل المقطع").waitFor();
  expect((await page.evaluate(() => window.__host.log.transactions.length)) <= before + 2, "one undo step for the clip and one for its fades");

  // The ending of a piece of music, chosen by ear, swapped and undone.
  await page.evaluate(() => {
    const h = window.__host, items = h.audio.flatMap((t) => t.items), like = items[0], path = "/Users/me/Movies/song.wav", length = 11;
    items.forEach((i) => (i.selected = false));
    h.files.set(path, new Uint8Array(window.mock.encodeWav({ sampleRate: 48000, channels: window.mock.song({ seconds: 11 }) })));
    const track = Object.assign(Object.create(Object.getPrototypeOf(h.audio[0])), h.audio[0], { name: "Music", items: [] });
    track.items.push(Object.assign(Object.create(Object.getPrototypeOf(like)), like, { name: "song.wav", start: 0, end: length, inPoint: 0, volume: undefined, selected: true, source: { name: "song.wav", duration: length, getMediaFilePath: async () => path } }));
    h.audio.push(track);
    h.log.playhead = 6.1;
    window.__music = () => track.items.map((i) => [i.name.replace(/_[a-z0-9]+_ending/, ""), +i.start.toFixed(2), +i.end.toFixed(2)]);
  });
  await page.locator(".tab").nth(2).click();
  await shot("21-ending-empty");
  await click("افتح الموسيقى المحددة");
  await page.locator(".ending").first().waitFor();
  expect((await page.locator(".ending").count()) === 7, "seven endings");
  for (const name of ["Reverb", "Echo", "Riser + Whoosh", "Tape Stop", "Filter Out", "Stop + Hit", "Fade Out"]) {
    const heard = await page.evaluate(() => window.__host.log.played.length);
    await page.locator(".ending", { hasText: name }).click();
    await page.waitForFunction((n) => window.__host.log.played.length > n, heard);
    await page.waitForTimeout(60);
    if (name === "Riser + Whoosh") { await shot("22-ending", true); await noOverflow("ending"); }
  }
  await page.locator(".ending", { hasText: "Reverb" }).click();
  await page.locator(".ending.on", { hasText: "Reverb" }).waitFor();
  await page.waitForTimeout(300);
  await click("ضع النهاية على التايملاين");
  await page.getByText("انتهت الموسيقى بـ").waitFor();
  await shot("23-ending-done", true); await noOverflow("ending done");
  let tracks = await page.evaluate(() => window.__music());
  console.log(JSON.stringify(tracks));
  expect(tracks.length === 2 && tracks[0][2] === tracks[1][1] && /reverb/.test(tracks[1][0]), "the music and its ending follow each other");
  await page.locator(".ending", { hasText: "Echo" }).click();
  await page.waitForTimeout(400);
  await click("بدّل النهاية على التايملاين");
  await page.locator(".note.good", { hasText: "Echo" }).waitFor();
  tracks = await page.evaluate(() => window.__music());
  expect(tracks.length === 2 && /echo/.test(tracks[1][0]), "the ending is swapped");
  await click("أعد الموسيقى كما كانت");
  await page.getByText("رجعت الموسيقى كما كانت").waitFor();
  expect(JSON.stringify(await page.evaluate(() => window.__music())) === '[["song.wav",0,11]]', "the music is whole again");

  await page.locator(".tab").nth(3).click();
  await click("فحص كامل");
  await page.getByText("أرسل التقرير إلى Claude").waitFor({ timeout: 40000 });
  await shot("13-check", true); await noOverflow("check");
  const lamps = await page.evaluate(() => ({ fail: document.querySelectorAll(".lamp.fail").length, warn: document.querySelectorAll(".lamp.warn").length, ok: document.querySelectorAll(".lamp.ok").length }));
  console.log(JSON.stringify(lamps));
  for (const text of await page.evaluate(() => Array.from(document.querySelectorAll(".check-row")).filter((r) => r.querySelector(".lamp.warn, .lamp.fail")).map((r) => r.textContent))) console.log("not ok:", text);
  expect(lamps.ok + lamps.warn + lamps.fail >= 60, "every check is shown");
  expect(lamps.warn === 0, "nothing to warn about");
  const clap = await page.locator(".check-row", { hasText: "CLAP" }).allInnerTexts();
  console.log(clap.map((x) => x.replace(/\s+/g, " ")).join(" | "));
  expect(process.env.LIGHT || (clap.length >= 2 && /ready after/.test(clap[0]) && /whoosh/.test(clap[1])), "the real hearing model runs");
  if (lamps.fail) console.log(await page.locator(".check-row", { has: page.locator(".lamp.fail") }).allInnerTexts());
  expect(lamps.fail === 0 && lamps.ok > 50, "the full check must pass");
  await click("أرسل التقرير إلى Claude");
  await page.waitForFunction(() => window.__host.log.opened.some((u) => u.startsWith("claude://code/new")));
  await page.locator(".tab").nth(4).click();
  await click("English"); await shot("9-settings-en", true);
  await click("Claude app (your plan)");
  await click("Studio");
  if (await page.getByText("New run").count()) await click("New run");
  await page.getByText("Design the sound").waitFor(); await shot("10-setup-en", true); await noOverflow("setup en");
  await click("Design the sound");
  await page.getByText("Continue in the Claude app").waitFor({ timeout: 40000 }); await shot("11-claude-app");
  expect((await page.evaluate(() => window.__host.log.opened.filter((u) => u.includes("job%2Fplan.json")).length)) === 1, "the app opens by itself, once");
  await click("I prefer the terminal");
  await click("Copy command");
  await page.getByText(/^(Copied|Premiere did not allow copying)/).waitFor(); await shot("14-terminal");
  await click("Stop");
  await page.getByText("Stopped. Nothing was added to the timeline.").waitFor();
  await page.setViewportSize({ width: 320, height: 700 }); await noOverflow("320 px"); await shot("12-narrow");
  expect(!errors.length, `page errors: ${errors.join(" | ")}`);
  console.log("UI OK");
} catch (error) {
  await shot("failure", true);
  console.error(error.message, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
