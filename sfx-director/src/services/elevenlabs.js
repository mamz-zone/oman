import { AppError } from "./errors.js";
import { hash } from "./bytes.js";
import { ensureDir, exists, join, readBytes, writeBytes } from "./files.js";
import { request } from "./http.js";

const API = "https://api.elevenlabs.io";

function toError(status, body) {
  const d = body && body.detail;
  const code = (d && (d.status || d.code)) || "";
  const detail = (d && d.message) || (typeof d === "string" ? d : "") || (Array.isArray(d) && d[0] && d[0].msg) || (body && body.message) || `HTTP ${status}`;
  let error;
  if (code === "missing_permissions") error = new AppError("ELEVEN_PERMISSION", detail);
  else if (code === "quota_exceeded" || status === 402) error = new AppError("ELEVEN_QUOTA", detail);
  else if (/output_format|subscription_required/.test(code)) error = new AppError("ELEVEN_FORMAT", detail);
  else if (status === 401) error = new AppError("ELEVEN_KEY", detail);
  else if (status === 429) error = new AppError("ELEVEN_BUSY", detail);
  else error = new AppError("ELEVEN_ERROR", detail);
  error.status = status;
  error.final = code === "quota_exceeded" || code === "missing_permissions";
  return error;
}

const post = (key, path, body, options) =>
  request(
    API + path,
    { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body), binary: true },
    { toError, ...options },
  );

/** Credits used and allowed this period, or null when the key may not read them. */
export async function getBalance(key) {
  try {
    const { body } = await request(`${API}/v1/user/subscription`, { method: "GET", headers: { "xi-api-key": key } }, { attempts: 2, timeoutMs: 20000, toError });
    return { used: body.character_count, limit: body.character_limit, left: Math.max(0, body.character_limit - body.character_count), tier: body.tier };
  } catch (error) {
    if (error.code === "ELEVEN_PERMISSION") return null;
    if (error.code === "ELEVEN_ERROR" && error.status === 400) throw new AppError("ELEVEN_KEY", error.detail);
    throw error;
  }
}

/**
 * Whose account the key belongs to. The name is shown to the user only; it is
 * never logged or put in a report.
 */
export async function getAccount(key) {
  const { body } = await request(`${API}/v1/user`, { method: "GET", headers: { "xi-api-key": key } }, { attempts: 3, timeoutMs: 20000, toError });
  const s = body.subscription || {};
  return { name: body.first_name || body.email || "", tier: s.tier || "", limit: s.character_limit || 0, left: Math.max(0, (s.character_limit || 0) - (s.character_count || 0)) };
}

/** What a failed check says about the key: "ok", "bad" (refused) or "offline" (no usable answer). */
export function keyStatus(error) {
  // A key without the User Read permission still generates; it just cannot say whose it is.
  if (error.code === "ELEVEN_PERMISSION") return "ok";
  return error.code === "ELEVEN_KEY" || (error.code === "ELEVEN_ERROR" && error.status < 500) ? "bad" : "offline";
}

/** Best output the plan includes: WAV from Pro, 192 kbps from Creator, 128 kbps below. */
export function bestFormat(tier) {
  if (/pro|scale|business|enterprise|growing/i.test(tier || "")) return "wav_48000";
  return /creator/i.test(tier || "") ? "mp3_44100_192" : "mp3_44100_128";
}

/**
 * Generate, or return the earlier recording of an identical request: a repeat
 * run never pays twice. `variation` asks for a new take on purpose.
 */
async function cached(dir, request, run) {
  await ensureDir(dir);
  const path = join(dir, `${hash(JSON.stringify(request))}.audio`);
  if (await exists(path)) return { path, bytes: await readBytes(path), fresh: false };
  const { body } = await run();
  const bytes = new Uint8Array(body);
  if (bytes.length < 200) throw new AppError("ELEVEN_ERROR", "empty audio");
  await writeBytes(path, bytes);
  return { path, bytes, fresh: true };
}

export function generateSfx(key, { prompt, seconds, loop, variation = 0, influence }, { settings, cacheDir, isCancelled }) {
  const body = {
    text: prompt,
    duration_seconds: Math.max(0.5, Math.min(30, Math.round(seconds * 10) / 10)),
    prompt_influence: influence ?? settings.promptInfluence,
    model_id: settings.sfxModel,
    ...(loop ? { loop: true } : {}),
  };
  const format = settings.audioFormat;
  return cached(cacheDir, { body, format, variation }, () => post(key, `/v1/sound-generation?output_format=${format}`, body, { isCancelled }));
}

const MIN_CHUNK = 3000, MAX_CHUNK = 120000, MAX_SONG = 600000;
const ENERGY = ["very quiet and sparse", "soft and intimate", "warm and flowing", "full and uplifting", "at full power"];
const QUALITY = ["instrumental", "great production quality"];

/** ElevenLabs composition plan whose chunk lengths match the edit exactly. */
export function compositionPlan(sections) {
  const chunks = [];
  sections.forEach((s, i) => {
    let left = Math.round((s.end - s.start) * 1000);
    const hint = { build: "{gradual build-up}", drop: "{hits hard on the first beat}", crossfade: "{smooth change}", hard_cut: "{sudden change}" }[s.transition];
    const direction = [i ? hint : "", s.direction ? `{${s.direction}}` : "", i === sections.length - 1 ? "{resolves to a gentle, complete ending}" : ""].filter(Boolean).join("\n");
    let part = 1;
    while (left > 0) {
      let length = Math.min(left, MAX_CHUNK);
      if (left - length > 0 && left - length < MIN_CHUNK) length -= MIN_CHUNK;
      chunks.push({
        text: `[Section ${i + 1}${part > 1 ? ` part ${part}` : ""}]${part === 1 && direction ? `\n${direction}` : ""}`,
        duration_ms: Math.max(MIN_CHUNK, length),
        positive_styles: [...s.styles, ENERGY[Math.min(4, Math.floor((s.energy - 1) / 2))], ...QUALITY],
        negative_styles: ["vocals", "singing", "spoken word", ...(s.gentle ? ["sudden loud hits", "abrupt changes", "drum fills", "cymbal crashes"] : []), ...(s.avoid || [])],
        // The first chunks set the genre; big changes later need room to leave it.
        context_adherence: s.gentle ? "high" : i && Math.abs(s.energy - sections[i - 1].energy) >= 4 ? "low" : "medium",
      });
      left -= length;
      part++;
    }
  });
  return { chunks };
}

export function generateMusic(key, sections, { settings, cacheDir, isCancelled, variation = 0 }) {
  const plan = compositionPlan(sections);
  if (plan.chunks.reduce((s, c) => s + c.duration_ms, 0) > MAX_SONG) throw new AppError("MUSIC_TOO_LONG");
  const body = { composition_plan: plan, model_id: settings.musicModel };
  return cached(cacheDir, { body, variation }, () => post(key, "/v1/music?output_format=auto", body, { isCancelled, timeoutMs: 600000, attempts: 3 }));
}
