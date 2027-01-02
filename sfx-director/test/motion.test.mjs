import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { createProgress, stepsOf } from "../src/core/progress.js";
import { spring } from "../src/ui/motion.js";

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

/* ---------- springs ---------- */

test("a spring starts where it is, with the speed it has, and comes to rest at its goal", () => {
  for (const [stiffness, damping] of [[500, 40], [300, 35], [300, 25], [500, 24], [300, 60]]) {
    const at = spring(stiffness, damping), step = 1e-5;
    for (const speed of [0, 900, -400]) {
      const [x, v] = at(0, 10, 50, speed);
      assert.ok(Math.abs(x - 10) < 1e-9 && Math.abs(v - speed) < 1e-9);
      for (const s of [0.01, 0.07, 0.2]) {
        const [here, v1] = at(s, 10, 50, speed), [next, v2] = at(s + step, 10, 50, speed);
        assert.ok(Math.abs((next - here) / step - v1) < 1, "the speed is the slope of the way");
        const pull = stiffness * (50 - here) - Math.min(damping, 2 * 0.999 * Math.sqrt(stiffness)) * v1;
        assert.ok(Math.abs((v2 - v1) / step - pull) < Math.abs(pull) * 0.01 + 5, "and it obeys its spring");
      }
      assert.ok(Math.abs(at(1, 10, 50, speed)[0] - 50) < 0.1);
    }
  }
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
  const dot = page.evaluate(() => window.watch(() => parseFloat(getComputedStyle(document.querySelector(".toggle-dot")).left), 700));
  await page.locator(".toggle").click();
  assert.equal(await page.evaluate(() => state.on), true, "the value changes with the click, not after the movement");
  const lefts = await dot;
  const there = lefts.findIndex((x) => x >= 18);
  assert.ok(grows(lefts.slice(0, there)) && lefts[0] === 2 && lefts.at(-1) === 18 && Math.max(...lefts) < 19, lefts.join(" "));
  assert.ok(lefts.filter((x) => x > 3 && x < 17).length >= 3, `the dot is seen on its way: ${lefts.join(" ")}`);

  const thumb = page.evaluate(() => window.watch(() => { const t = document.querySelector(".seg-thumb"), r = t.getBoundingClientRect(); return getComputedStyle(t).display === "none" ? null : [r.left, r.width]; }, 700));
  await page.locator(".seg-item", { hasText: "Three" }).click();
  const seen = (await thumb).filter((x) => x !== null), way = seen.map((x) => x[0]), wide = seen.map((x) => x[1]);
  assert.ok(way.length >= 3 && grows(way.filter((x) => x > 4), -1) && Math.min(...way) > 2 && way[0] - way.at(-1) > 100, `right to left, three places: ${way.join(" ")}`);
  assert.ok(Math.max(...wide) > wide.at(-1) * 1.1, `the mark stretches on its way: ${wide.join(" ")}`);
  const rest = await page.evaluate(() => ({ seg: document.querySelector(".seg").className, thumb: getComputedStyle(document.querySelector(".seg-thumb")).display, on: document.querySelector(".seg-item.on").textContent, left: document.querySelector(".toggle-dot").style.left }));
  assert.deepEqual(rest, { seg: "seg", thumb: "none", on: "Three", left: "" }, "at rest the stylesheet alone decides");

  const neighbour = await page.locator(".btn").first().boundingBox();
  // Two buttons with the same words: the ring goes on with the one that was pressed.
  const second = await page.locator(".btn").nth(1).boundingBox();
  await page.mouse.move(second.x + 20, second.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(90);
  const pressed = await page.evaluate(() => { const b = document.querySelectorAll(".btn")[1]; return { opacity: +b.style.opacity, inner: b.getBoundingClientRect().width, rings: b.querySelectorAll(".ring").length }; });
  assert.ok(pressed.opacity < 0.97 && pressed.rings === 1 && pressed.inner < second.width - 1, JSON.stringify(pressed));
  assert.deepEqual(await page.locator(".btn").first().boundingBox(), neighbour, "what lies beside it stays where it is");
  await page.mouse.up();
  const after = await page.evaluate(() => [state.clicks, ...Array.from(document.querySelectorAll(".btn"), (b) => b.querySelectorAll(".ring").length)]);
  assert.deepEqual(after, [10, 0, 1]);
  await page.waitForTimeout(800);
  const still = await page.evaluate(() => Array.from(document.querySelectorAll(".btn"), (b) => `${b.getAttribute("style") || ""}|${b.children.length}`));
  assert.deepEqual(still, ["|0", "|0"], "nothing is left behind");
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
    const list = [], read = () => list.push([Number(loader.el.getAttribute("aria-valuenow")), parseFloat(loader.el.querySelector(".wave-head").style.left), loader.el.querySelectorAll(".wave-bar.on").length]), timer = setInterval(read, 10);
    read();
    for (const [s, f] of [["scan", 0.2], ["scan", 0.9], ["frames", 0], ["frames", 1], ["place", 0.1], ["place", 1]]) { p.report(s, f); await new Promise((r) => setTimeout(r, 120)); }
    const before = list.at(-1)[0], started = Date.now();
    await loader.finish();
    read();
    clearInterval(timer);
    const took = Date.now() - started, window_ = loader.el.querySelector(".load-number").getBoundingClientRect();
    const shown = Array.from(loader.el.querySelectorAll(".digit-face")).filter((f) => Math.abs(f.getBoundingClientRect().top - window_.top) < 1).map((f) => f.textContent).join("");
    return { list, before, took, shown };
  });
  const numbers = seen.list.map((x) => x[0]);
  assert.ok(numbers[0] === 0 && numbers.at(-1) === 100 && seen.before < 100, `${numbers[0]} ${seen.before} ${numbers.at(-1)}`);
  for (const i of [0, 1, 2]) assert.ok(grows(seen.list.map((x) => x[i])));
  assert.ok(new Set(numbers).size > 25, `smooth: ${new Set(numbers).size} different numbers`);
  assert.equal(seen.list.at(-1)[2], 44, "the whole wave has been played");
  assert.equal(seen.shown, "100", "the rollers have arrived");
  assert.ok(seen.took < 1300, `${seen.took} ms`);
  assert.deepEqual(errors, []);
  await page.close();
});

test("a mark sent back halfway turns round where it is", async () => {
  const { page, errors } = await open();
  const seen = await page.evaluate(async () => {
    const thumb = () => { const t = document.querySelector(".seg-thumb"); return getComputedStyle(t).display === "none" ? null : t.getBoundingClientRect().left; };
    const items = () => document.querySelectorAll(".seg-item"), click = (i) => items()[i].click(), way = window.watch(thumb, 900);
    click(2);
    await new Promise((r) => setTimeout(r, 70));
    const turn = thumb();
    click(0);
    const after = thumb();
    return { turn, after, way: (await way).filter((x) => x !== null), pick: state.pick };
  });
  assert.equal(seen.pick, "a");
  // The last frame drawn is a few milliseconds older than the click.
  assert.ok(Math.abs(seen.turn - seen.after) < 40, `no jump: ${seen.turn} then ${seen.after}`);
  for (let i = 1; i < seen.way.length; i++) assert.ok(Math.abs(seen.way[i] - seen.way[i - 1]) < 90, seen.way.join(" "));
  assert.deepEqual(errors, []);
  await page.close();
});

test("the switch leans while held, the tick springs, the list unfolds, and the words of the loader roll", async () => {
  const { page, errors } = await open();
  const dot = () => page.evaluate(() => document.querySelector(".toggle-dot").getBoundingClientRect().width), box = await page.locator(".toggle-track").boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(250);
  assert.ok((await dot()) > 18, "it leans");
  await page.mouse.move(box.x + 10, box.y + 300);
  await page.mouse.up();
  await page.waitForTimeout(500);
  assert.equal(await dot(), 16);
  assert.equal(await page.evaluate(() => state.on), false, "let go elsewhere, nothing changes");

  const seen = await page.evaluate(async () => {
    const app = document.getElementById("app"), on = { a: false, b: true };
    const draw = () => ui.mount(app, ["a", "b"].map((k) => ui.check(on[k], () => { on[k] = !on[k]; draw(); }, "use", k)), ui.select([["x", "X"], ["y", "Y"]], "x", () => {}, "list"), ui.h("div", { class: "after" }, "after"));
    draw();
    const look = (i) => window.watch(() => { const t = document.querySelectorAll(".tick"); return t[i] ? t[i].style.width : null; }, 120);
    document.querySelectorAll(".check")[0].click();
    const [first, second] = await Promise.all([look(0), look(1)]);
    const top = () => document.querySelector(".after").getBoundingClientRect().top, opening = window.watch(top, 520);
    document.querySelector(".select-head").click();
    const down = await opening, closing = window.watch(top, 520);
    document.querySelector(".select-head").click();
    const up = await closing, lists = document.querySelectorAll(".select-list").length;
    const loader = ui.createLoader(ui.createProgress(["scan"]));
    ui.mount(app, loader.el);
    loader.say("Reading 1/9");
    await new Promise((r) => setTimeout(r, 450));
    loader.say("Reading 2/9");
    const counted = document.querySelectorAll(".load-gone").length;
    await new Promise((r) => setTimeout(r, 450));
    loader.say("Writing");
    const rolled = document.querySelectorAll(".load-gone").length;
    await new Promise((r) => setTimeout(r, 450));
    return { first, second, down, up, lists, counted, rolled, left: document.querySelectorAll(".load-gone").length, text: document.querySelector(".load-title").textContent };
  });
  assert.ok(seen.first.some((x) => /px/.test(x)) && seen.second.every((x) => x === ""), "only the tick just set springs");
  assert.ok(grows(seen.down) && new Set(seen.down).size > 4 && seen.down.at(-1) - seen.down[0] > 40, `what lies below moves aside: ${seen.down.join(" ")}`);
  assert.ok(grows(seen.up, -1) && new Set(seen.up).size > 4 && seen.up.at(-1) === seen.down[0] && seen.lists === 0, seen.up.join(" "));
  assert.deepEqual([seen.counted, seen.rolled, seen.left, seen.text], [0, 1, 0, "Writing"]);
  assert.deepEqual(errors, []);
  await page.close();
});

test("a pause after a click delays a movement and never makes it leap", async () => {
  const { page, errors } = await open();
  const seen = await page.evaluate(async () => {
    const left = () => document.querySelector(".toggle-dot").getBoundingClientRect().left, from = left(), steps = [];
    let running = 0, most = 0;
    const real = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => { most = Math.max(most, ++running); return real((t) => { running--; f(t); }); };
    window.cancelAnimationFrame = () => running--;
    document.querySelector(".toggle").click();
    document.querySelectorAll(".seg-item")[2].click();
    // The host is busy for a while, as after a large redraw.
    for (const end = performance.now() + 150; performance.now() < end; );
    await new Promise((done) => { const look = () => { steps.push(left() - from); steps.length < 40 ? real(look) : done(); }; real(look); });
    return { steps, most };
  });
  const moves = seen.steps.map((x, i) => x - (i ? seen.steps[i - 1] : 0));
  assert.ok(Math.max(...moves) < 6, `no leap: ${moves.map((x) => x.toFixed(1)).join(" ")}`);
  assert.ok(seen.steps.at(-1) === 16 && seen.steps.filter((x) => x > 0 && x < 16).length >= 5);
  assert.equal(seen.most, 1, "one request a frame, however much moves");
  assert.deepEqual(errors, []);
  await page.close();
});
