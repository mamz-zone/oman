import { AppError } from "./errors.js";
import { sleep } from "./host.js";
import { log } from "./log.js";

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

/**
 * fetch with a timeout and backoff on temporary failures.
 * `toError(status, body)` turns a final failure into an AppError.
 */
export async function request(url, options, { attempts = 4, timeoutMs = 120000, isCancelled, toError }) {
  for (let attempt = 1; ; attempt++) {
    if (isCancelled && isCancelled()) throw new AppError("CANCELLED");
    const controller = typeof AbortController === "undefined" ? null : new AbortController();
    const timer = setTimeout(() => controller && controller.abort(), timeoutMs);
    const watch = isCancelled && setInterval(() => isCancelled() && controller && controller.abort(), 300);
    const started = Date.now(), name = `${options.method || "GET"} ${url.replace(/^https:\/\//, "").replace(/\?.*$/, "")}`;
    let response = null;
    try {
      response = await fetch(url, controller ? { ...options, signal: controller.signal } : options);
      log("network", name, `${response.status} after ${Date.now() - started} ms`);
      if (response.ok) return { response, body: options.binary ? await response.arrayBuffer() : await response.json() };
    } catch (error) {
      if (isCancelled && isCancelled()) throw new AppError("CANCELLED");
      log("network", `FAILED ${name}`, error.message);
      if (attempt >= attempts) throw new AppError("NETWORK", error.message);
      response = null;
    } finally {
      clearTimeout(timer);
      if (watch) clearInterval(watch);
    }
    if (response) {
      const text = await response.text();
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = { message: text.slice(0, 300) };
      }
      const error = toError(response.status, body);
      if (!RETRYABLE.has(response.status) || attempt >= attempts || error.final) throw error;
      const after = Number(response.headers.get("retry-after"));
      await sleep(after > 0 ? Math.min(after, 60) * 1000 : 800 * 2 ** attempt);
    } else await sleep(800 * 2 ** attempt);
  }
}
