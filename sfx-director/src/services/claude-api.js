import { buildBrief, formatFor, reviewRequest } from "../core/prompts.js";
import { toBase64 } from "./bytes.js";
import { AppError } from "./errors.js";
import { readBytes } from "./files.js";
import { request } from "./http.js";

/**
 * Plain HTTP instead of the Anthropic SDK: the SDK needs URL, URLSearchParams,
 * TextEncoder and performance, which UXP does not document as available.
 */
const URL_MESSAGES = "https://api.anthropic.com/v1/messages";

export const CLAUDE_MODELS = ["claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5"];

const headers = (key, beta) => ({
  "content-type": "application/json",
  "x-api-key": key,
  "anthropic-version": "2026-10-21",
  "anthropic-dangerous-direct-browser-access": "true",
  ...(beta ? { "anthropic-beta": beta } : {}),
});

function toError(status, body) {
  const detail = (body && body.error && body.error.message) || (body && body.message) || `HTTP ${status}`;
  if (status === 401) return new AppError("CLAUDE_KEY", detail);
  if (status === 402) return new AppError("CLAUDE_BILLING", detail);
  if (status === 429) return new AppError("CLAUDE_RATE", detail);
  if (status === 529) return new AppError("CLAUDE_BUSY", detail);
  return new AppError("CLAUDE_ERROR", detail);
}

/** Cheapest call that proves the key works. */
export async function testClaude(key, model) {
  await request(
    `${URL_MESSAGES}/count_tokens`,
    { method: "POST", headers: headers(key), body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }] }) },
    { attempts: 1, timeoutMs: 20000, toError },
  );
}

/**
 * Plan one window of the timeline. With `check`, which returns the entries the
 * plugin's rules refused, the plan then gets a second look with the same pictures.
 */
export async function planWithApi(job, { key, model, effort, isCancelled, check, onReview }) {
  const content = [];
  for (const frame of job.frames) {
    content.push({ type: "text", text: `Frame at ${frame.time.toFixed(2)}s (${frame.label})` });
    content.push({ type: "image", source: { type: "base64", media_type: /\.png$/i.test(frame.path) ? "image/png" : "image/jpeg", data: toBase64(await readBytes(frame.path)) } });
  }
  content.push({ type: "text", text: buildBrief(job), ...(check ? { cache_control: { type: "ephemeral" } } : {}) });
  // Haiku has no server-side fallback; the others retry a declined request on another model.
  const fallback = model !== "claude-haiku-5-5";
  const body = {
    model,
    max_tokens: 32000,
    system: [{ type: "text", text: formatFor(job).system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content }],
    output_config: { effort, format: { type: "json_schema", schema: formatFor(job).schema } },
    ...(fallback ? { fallbacks: "default" } : {}),
  };
  const ask = async () => {
    for (let attempt = 1; ; attempt++) {
      const { body: message } = await request(
        URL_MESSAGES,
        { method: "POST", headers: headers(key, fallback ? "server-side-fallback-2026-07-01" : ""), body: JSON.stringify(body) },
        { timeoutMs: 600000, isCancelled, toError },
      );
      if (message.stop_reason === "refusal") throw new AppError("CLAUDE_REFUSED", (message.stop_details && message.stop_details.explanation) || "");
      if (message.stop_reason === "max_tokens") throw new AppError("CLAUDE_TOO_LONG");
      if (message.stop_reason === "schema_enforcement_failed") {
        if (attempt < 2) continue;
        throw new AppError("PLAN_INVALID");
      }
      try {
        return { message, plan: JSON.parse(message.content.filter((b) => b.type === "text").map((b) => b.text).join("")) };
      } catch {
        throw new AppError("PLAN_INVALID");
      }
    }
  };
  const first = await ask();
  if (!check) return first.plan;
  const refused = check(first.plan);
  if (onReview) onReview();
  body.messages = [...body.messages, { role: "assistant", content: first.message.content }, { role: "user", content: reviewRequest(refused) }];
  try {
    return (await ask()).plan;
  } catch (error) {
    // The first plan is complete; a failed second look must not lose it.
    if (["CANCELLED", "CLAUDE_KEY", "CLAUDE_BILLING"].includes(error.code)) throw error;
    return first.plan;
  }
}
