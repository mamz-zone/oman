/**
 * Prepare the hearing page: the CLAP audio model (LAION, Apache 2.0) and the
 * ONNX Runtime engine (MIT). The model is fetched once, checked, and kept in
 * .cache/; it is too large for the repository. Without it the plugin still
 * works and judges sounds by their shape and names alone.
 */
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const REPOSITORY = "Xenova/clap-htsat-unfused", FILE = "onnx/audio_model_quantized.onnx", SHA = "3fcff2c8824e7bcb83a983f2a49edab3b60cbcf4872ac70efee517355173bd1f";
const root = fileURLToPath(new URL("..", import.meta.url)), cached = `${root}.cache/clap-audio-q8.onnx`;
const good = () => existsSync(cached) && createHash("sha256").update(readFileSync(cached)).digest("hex") === SHA;

export async function buildHearing({ out: target, fetchModel = false }) {
  if (!good() && fetchModel) {
    mkdirSync(`${root}.cache`, { recursive: true });
    execFileSync("curl", ["-sSL", "--fail", "--max-time", "300", "-o", cached, `https://huggingface.co/${REPOSITORY}/resolve/main/${FILE}`], { stdio: "inherit" });
    if (!good()) throw new Error("The downloaded model is not the expected file");
  }
  if (!good()) return false;
  const out = `${target}/hearing/`;
  mkdirSync(out, { recursive: true });
  await build({
    entryPoints: [`${root}src/hearing/page.js`], outfile: `${out}page.js`, bundle: true, minify: true, format: "iife", platform: "browser", target: "es2021", legalComments: "eof", logLevel: "error",
    // The classic script has no module address; the engine is handed over as bytes, so none is needed.
    define: { "import.meta.url": "document.baseURI" }, conditions: ["onnxruntime-web-use-extern-wasm", "import", "browser"].slice(1),
  });
  const PIECE = 6e6; // divisible by three, so every piece is valid base64 on its own
  const script = (name, data) => {
    const pieces = [];
    for (let i = 0; i < data.length; i += PIECE) pieces.push(JSON.stringify(data.subarray(i, i + PIECE).toString("base64")));
    writeFileSync(`${out}${name}.js`, `hearingPart(${JSON.stringify(name)},[${pieces.join(",")}]);`);
  };
  script("engine", readFileSync(`${root}node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm`));
  script("model", readFileSync(cached));
  writeFileSync(`${out}index.html`, `<!DOCTYPE html>\n<html>\n<head><meta charset="utf-8"><title>Hearing</title></head>\n<body><script>window.process = window.require = window.module = undefined;</script><script src="./page.js"></script></body>\n</html>\n`);
  return true;
}
