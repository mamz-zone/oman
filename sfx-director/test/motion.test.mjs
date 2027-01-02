import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { createProgress, stepsOf } from "../src/core/progress.js";

const root = fileURLToPath(new URL("..", import.meta.url));

/* ---------- one percentage for a whole run ---------- */

const RUNS = [
  { run: "rescan" }, { run: "listen" }, { run: "generate", music: true }, { run: "place" },
  { run: "analyse" }, { run: "analyse", api: true, known: true, music: true, auto: true },
  { run: "analyse", own: true, local: true, music: true }, { run: "analyse", own: true, known: true, local: true, auto: true, music: true },
];
test("the percentage grows through every kind of run and is 100 only at the end", () => {
  for (const options of RUNS) {
    let clock = 0, last = 0;
    const steps = stepsOf(options), p = createProgress(steps, () => clock);
    assert.ok(steps.length, JSON.stringify(options));
    for (const step of steps) for (const f of [0, 0.3, 0.1, 1, 0.5]) {
      clock += 700;
      const v = p.report(step, f);
      assert.ok(v >= last && v < 1, `${step} ${f}: ${last} then ${v}`);
      last = v;
    }
    assert.ok(last > 0.9, `${JSON.stringify(options)} ends at ${last}`);
    assert.equal(p.finish(), 1);
    assert.equal(p.read(), 1);
  }
});
test("a step left out, repeated or unknown never turns the percentage back", () => {
  const p = createProgress(["scan", "frames", "waiting"], () => 0);
  const a = p.report("scan", 0.5), b = p.report("waiting", 0), c = p.report("scan", 0), d = p.report("nothing", 1);
  assert.ok(a > 0 && b > a && c === b && d === b);
  assert.ok(Number.isFinite(p.report("waiting", NaN)));
});
test("waiting for one answer keeps moving, but never claims it has come", () => {
  let clock = 0;
  const p = createProgress(["waiting", "place"], () => clock), seen = [];
  p.report("waiting", 0);
  for (let i = 0; i < 40; i++) { clock += 30000; seen.push(p.read()); }
  assert.ok(seen[1] > seen[0] && seen[5] > seen[1]);
  assert.ok(seen.at(-1) < createProgress(["waiting", "place"], () => 0).report("place", 0));
});

/* ---------- what is seen ---------- */

let browser, script;
before(async () => {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const out = await build({ stdin: { contents: 'export * from "./src/ui/dom.js"; export * from "./src/ui/loader.js"; export * from "./src/ui/motion.js"; export * from "./src/core/progress.js";', resolveDir: root }, bundle: true, write: false, format: "iife", globalName: "ui", target: "es2020" });
  script = out.outputFiles[0].text;
  browser = await chromium.launch();
});
after(() => browser.close());

/** A page with a switch, a choice and a button that redraw everything when used, as the panel does. */
async function open({ poor = false, reduced = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 400, height: 600 }, reducedMotion: reduced ? "reduce" : "no-preference" }), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<style>${readFileSync(`${root}public/styles.css`, "utf8")}</style><div id="app" class="rtl"></div>`);
  // A host without transforms, without animation frames and without media queries.
  if (poor) await page.evaluate(() => {
    delete window.requestAnimationFrame;
    delete window.matchMedia;
    Object.defineProperty(CSSStyleDeclaration.prototype, "transform", { set() {}, get: () => "" });
  });
  await page.addScriptTag({ content: script });
  await page.evaluate(() => {
    const state = (window.state = { on: false, pick: "a", clicks: 0 }), app = document.getElementById("app");
    const draw = (window.draw = () => ui.mount(app, ui.toggle("switch", state.on, (v) => { state.on = v; draw(); }), ui.segmented([["a", "One"], ["b", "Two"], ["c", "Three"]], state.pick, (v) => { state.pick = v; draw(); }),
      ui.button("go", () => { state.clicks++; draw(); }), ui.button("go", () => { state.clicks += 10; draw(); })));
    draw();
    /** What one property of one element was in every frame for a while. */
    window.watch = (read, ms) => new Promise((done) => { const seen = [], end = Date.now() + ms, next = () => { seen.push(read()); Date.now() < end ? setTimeout(next, 8) : done(seen); }; next(); });
  });
  return { page, errors };
}
const grows = (list, sign = 1) => list.every((v, i) => !i || (v - list[i - 1]) * sign >= -0.01);

for (const poor of [false, true]) test(`controls act at once and their movement survives the redraw${poor ? ", also in a host that can do little" : ""}`, async () => {
  const { page, errors } = await open({ poor });
  const dot = page.evaluate(() => window.watch(() => parseFloat(getComputedStyle(document.querySelector(".toggle-dot")).left), 420));
  await page.locator(".toggle").click();
  assert.equal(await page.evaluate(() => state.on), true, "the value changes with the click, not after the movement");
  const lefts = await dot;
  assert.ok(grows(lefts) && lefts[0] === 2 && lefts.at(-1) === 18, lefts.join(" "));
  assert.ok(lefts.filter((x) => x > 3 && x < 17).length >= 3, `the dot is seen on its way: ${lefts.join(" ")}`);

  const thumb = page.evaluate(() => window.watch(() => { const t = document.querySelector(".seg-thumb"); return getComputedStyle(t).display === "none" ? null : t.getBoundingClientRect().left; }, 420));
  await page.locator(".seg-item", { hasText: "Three" }).click();
  const way = (await thumb).filter((x) => x !== null);
  assert.ok(way.length >= 3 && grows(way, -1) && way[0] - way.at(-1) > 100, `right to left, three places: ${way.join(" ")}`);
  const rest = await page.evaluate(() => ({ seg: document.querySelector(".seg").className, thumb: getComputedStyle(document.querySelector(".seg-thumb")).display, on: document.querySelector(".seg-item.on").textContent, left: document.querySelector(".toggle-dot").style.left }));
  assert.deepEqual(rest, { seg: "seg", thumb: "none", on: "Three", left: "" }, "at rest the stylesheet alone decides");

  // Two buttons with the same words: the ring goes on with the one that was pressed.
  const second = await page.locator(".btn").nth(1).boundingBox();
  await page.mouse.move(second.x + 20, second.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(90);
  const pressed = await page.evaluate(() => { const b = document.querySelectorAll(".btn")[1]; return { opacity: +b.style.opacity, scale: b.style.transform, rings: b.querySelectorAll(".ring").length }; });
  assert.ok(pressed.opacity < 0.97 && pressed.rings === 1 && (poor || /scale\(0\.9/.test(pressed.scale)), JSON.stringify(pressed));
  await page.mouse.up();
  const after = await page.evaluate(() => [state.clicks, ...Array.from(document.querySelectorAll(".btn"), (b) => b.querySelectorAll(".ring").length)]);
  assert.deepEqual(after, [10, 0, 1]);
  await page.waitForTimeout(600);
  const still = await page.evaluate(() => Array.from(document.querySelectorAll(".btn"), (b) => `${b.style.opacity}|${b.style.transform}|${b.children.length}`));
  assert.deepEqual(still, ["||0", "||0"], "nothing is left behind");
  assert.deepEqual(errors, []);
  await page.close();
});

test("the keyboard and a wish for less movement change things without movement", async () => {
  const { page } = await open();
  await page.locator(".toggle").focus();
  const dot = page.evaluate(() => window.watch(() => parseFloat(getComputedStyle(document.querySelector(".toggle-dot")).left), 200));
  await page.keyboard.press("Enter");
  assert.ok((await dot).every((x) => x === 2 || x === 18));
  await page.close();
  const { page: quiet } = await open({ reduced: true });
  const again = quiet.evaluate(() => window.watch(() => parseFloat(getComputedStyle(document.querySelector(".toggle-dot")).left), 200));
  await quiet.locator(".toggle").click();
  assert.ok((await again).every((x) => x === 2 || x === 18));
  await quiet.locator(".btn").first().click();
  assert.equal(await quiet.locator(".ring").count(), 0);
  await quiet.close();
});

for (const poor of [false, true]) test(`the loader counts from 0 to 100 without a step back${poor ? ", also in a host that can do little" : ""}`, async () => {
  const { page, errors } = await open({ poor });
  const seen = await page.evaluate(async () => {
    const p = ui.createProgress(["scan", "frames", "place"]), loader = ui.createLoader(p), app = document.getElementById("app");
    ui.mount(app, loader.start().el);
    const list = [], read = () => list.push([parseInt(loader.el.querySelector(".load-number").textContent.replace(/[^0-9]/g, ""), 10), parseFloat(loader.el.querySelector(".wave-head").style.left), loader.el.querySelectorAll(".wave-bar.on").length]), timer = setInterval(read, 10);
    read();
    for (const [s, f] of [["scan", 0.2], ["scan", 0.9], ["frames", 0], ["frames", 1], ["place", 0.1], ["place", 1]]) { p.report(s, f); await new Promise((r) => setTimeout(r, 120)); }
    const before = list.at(-1)[0], started = Date.now();
    await loader.finish();
    read();
    clearInterval(timer);
    return { list, before, took: Date.now() - started };
  });
  const numbers = seen.list.map((x) => x[0]);
  assert.ok(numbers[0] === 0 && numbers.at(-1) === 100 && seen.before < 100, `${numbers[0]} ${seen.before} ${numbers.at(-1)}`);
  for (const i of [0, 1, 2]) assert.ok(grows(seen.list.map((x) => x[i])));
  assert.ok(new Set(numbers).size > 25, `smooth: ${new Set(numbers).size} different numbers`);
  assert.equal(seen.list.at(-1)[2], 44, "the whole wave has been played");
  assert.ok(seen.took < 1300, `${seen.took} ms`);
  assert.deepEqual(errors, []);
  await page.close();
});
