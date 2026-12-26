/**
 * After Effects 22 to 27 shows the panel in a browser with Node beside it. This
 * offers the rest of the plugin what the newer kind of panel has: files,
 * folders, encrypted storage, the web, and links. It has to run first.
 */
const node = globalThis.cep_node ? globalThis.cep_node.require : globalThis.require;
const fs = node("fs"), os = node("os"), path = node("path"), https = node("https"), { spawn } = node("child_process"), { Buffer } = node("buffer"), process = node("process");
const windows = os.platform() === "win32", mac = os.platform() === "darwin";

/* ---------- where things are ---------- */
const here = (() => {
  const place = decodeURIComponent(globalThis.location.pathname).replace(/\/[^/]*$/, "");
  return windows ? place.replace(/^\/(?=[A-Za-z]:)/, "").replace(/\//g, "\\") : place;
})();
const inside = (p) => (String(p).startsWith("plugin:/") ? path.join(here, String(p).slice(8)) : p);
const folder = (p) => (fs.mkdirSync(p, { recursive: true }), { nativePath: p });
const data = () => folder(path.join(windows ? process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming") : mac ? path.join(os.homedir(), "Library", "Application Support") : path.join(os.homedir(), ".config"), "SFX Director"));
globalThis.__sfxScript = path.join(here, "host.jsx");

const files = Object.fromEntries(["lstat", "readFile", "writeFile", "unlink", "readdir", "mkdir"].map((name) => [name, (p, ...rest) => fs.promises[name](inside(p), ...rest)]));

/* ---------- keys, encrypted by the system for this user ---------- */
function run(program, args, input = "") {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { windowsHide: true }), out = [], timer = setTimeout(() => child.kill(), 20000);
    child.stdout.on("data", (d) => out.push(d));
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out.map(String).join("").trim());
      else reject(new Error(`${program} ended with ${code}`));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
const base64 = (text) => Buffer.from(text, "utf8").toString("base64"), plain = (text) => Buffer.from(text, "base64").toString("utf8");
const shell = (work) => (input) => run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${work}($b,$null,'CurrentUser'))`], input);
const vault = windows
  ? { lock: async (text) => shell("Protect")(base64(text)), open: async (kept) => plain(await shell("Unprotect")(kept)), drop: async () => {} }
  : mac
    ? {
        // The value goes in through the input, so it never shows in the list of running programs.
        lock: async (text, name) => { await run("security", ["-i"], `add-generic-password -U -a "${name}" -s "SFX Director" -w "${base64(text)}"\n`); return "keychain"; },
        open: async (kept, name) => plain(await run("security", ["find-generic-password", "-a", name, "-s", "SFX Director", "-w"])),
        drop: async (name) => run("security", ["delete-generic-password", "-a", name, "-s", "SFX Director"]).catch(() => {}),
      }
    : null;
const vaultFile = () => path.join(data().nativePath, "keys.json"), opened = new Map();
const kept = () => { try { return JSON.parse(fs.readFileSync(vaultFile(), "utf8")); } catch { return {}; } };
const keep = (all) => fs.writeFileSync(vaultFile(), JSON.stringify(all), { mode: 0o600 });
const secureStorage = {
  async setItem(name, value) {
    // Where nothing can encrypt it, a key is remembered until the panel closes and never written down.
    opened.set(name, value);
    if (!vault) return;
    keep({ ...kept(), [name]: await vault.lock(value, name) });
    opened.delete(name);
    if ((await secureStorage.getItem(name)).length === 0) throw new Error("The key could not be read back");
  },
  async getItem(name) {
    const locked = kept()[name];
    if (!opened.has(name)) {
      if (!locked || !vault) throw new Error("missing");
      opened.set(name, await vault.open(locked, name));
    }
    return new Uint8Array(Buffer.from(opened.get(name), "utf8"));
  },
  async removeItem(name) {
    opened.delete(name);
    const all = kept();
    delete all[name];
    keep(all);
    if (vault) await vault.drop(name);
  },
};

/* ---------- the web: through Node, because services do not expect a page to call them ---------- */
const browserFetch = globalThis.fetch && globalThis.fetch.bind(globalThis);
function nodeFetch(url, { method = "GET", headers = {}, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const bytes = body === undefined ? null : Buffer.from(body, "utf8");
    const request = https.request(url, { method, headers: { ...headers, ...(bytes ? { "content-length": bytes.length } : {}) } }, (response) => {
      const parts = [];
      response.on("data", (d) => parts.push(d));
      response.on("error", reject);
      response.on("aborted", () => reject(new Error("The connection was cut")));
      response.on("end", () => {
        const all = Buffer.concat(parts), status = response.statusCode;
        resolve({
          ok: status >= 200 && status < 300, status, headers: { get: (name) => { const v = response.headers[name.toLowerCase()]; return v === undefined ? null : String(v); } },
          text: async () => all.toString("utf8"), json: async () => JSON.parse(all.toString("utf8")), arrayBuffer: async () => new Uint8Array(all).buffer,
        });
      });
    });
    request.on("error", reject);
    if (signal) {
      const stop = () => { request.destroy(); reject(new Error("Stopped")); };
      if (signal.aborted) return void stop();
      signal.addEventListener("abort", stop);
    }
    request.end(bytes || undefined);
  });
}
globalThis.fetch = async (url, options) => {
  if (!/^https:/.test(url)) return browserFetch(url, options);
  try {
    return await nodeFetch(url, options);
  } catch (error) {
    // Some virus scanners sign connections themselves, and some networks need a proxy: the browser knows both from the
    // system. Only for errors before anything was sent, so nothing is ever paid for twice.
    // Newer versions of Node try several addresses and hand over all their errors as one.
    if (browserFetch && ([].concat(error.errors || error).every((e) => e.syscall === "connect") || /CERT|SIGNATURE|certificate|ENOTFOUND|EAI_AGAIN/i.test(`${error.code} ${error.message}`))) return browserFetch(url, options);
    throw error;
  }
};

/* ---------- links, folders and dialogs ---------- */
function open(target) {
  const link = /^[a-z][a-z+.-]+:/i.test(target);
  // Handed over as one argument, never through a command line that could read it differently.
  const [program, args] = windows ? (link ? ["rundll32.exe", ["url.dll,FileProtocolHandler", target]] : ["explorer.exe", [target]]) : [mac ? "open" : "xdg-open", [target]];
  const child = spawn(program, args, { detached: true, stdio: "ignore" });
  return new Promise((resolve) => {
    child.on("error", (error) => resolve(error.message));
    child.unref();
    setTimeout(() => resolve(""), 150);
  });
}
function choose(folders, title, types) {
  const { data: list, err } = globalThis.cep.fs.showOpenDialogEx(false, folders, title, "", types);
  if (err) throw new Error(`The dialog did not open (${err})`);
  if (!list || !list.length) return null;
  const chosen = String(list[0]);
  return { nativePath: path.normalize(/^file:/.test(chosen) ? decodeURIComponent(chosen.replace(/^file:\/\/(?:\/(?=[A-Za-z]:))?/, "")) : chosen) };
}
const localFileSystem = {
  getDataFolder: async () => data(),
  getTemporaryFolder: async () => folder(path.join(os.tmpdir(), "SFX Director")),
  getFolder: async () => choose(true, "SFX Director", []),
  getFileForOpening: async ({ types }) => choose(false, "SFX Director", types),
};

/* ---------- the clipboard ---------- */
const reader = globalThis.navigator.clipboard;
Object.defineProperty(globalThis.navigator, "clipboard", {
  configurable: true,
  value: {
    async writeText(text) {
      if (typeof text !== "string") throw new Error("Text expected");
      const area = document.createElement("textarea"), before = document.activeElement;
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const done = document.execCommand("copy");
      document.body.removeChild(area);
      if (before && before.focus) before.focus();
      if (!done) throw new Error("Copying was refused");
    },
    readText: async () => (reader ? reader.readText() : null),
  },
});

/* ---------- the hearing model runs in a page of its own ---------- */
const make = document.createElement.bind(document);
document.createElement = (name, ...rest) => {
  if (name !== "webview") return make(name, ...rest);
  const frame = make("iframe"), set = frame.setAttribute.bind(frame);
  // It needs nothing but its own files.
  set("disable-nodejs", "");
  frame.style.position = "absolute";
  frame.style.border = "0";
  frame.setAttribute = (key, value) => set(key, key === "src" ? String(value).replace("plugin:/", "./") : value);
  frame.postMessage = (message) => frame.contentWindow.postMessage(message, "*");
  return frame;
};

const about = (() => { try { return JSON.parse(globalThis.__adobe_cep__.getHostEnvironment()); } catch { return {}; } })();
const uxp = {
  host: { name: "After Effects", version: about.appVersion || "" },
  versions: { uxp: `none, CEP with Chromium ${(/Chrome\/([\d.]+)/.exec(navigator.userAgent) || [])[1]}, Node ${process.versions.node}`, plugin: globalThis.__sfxVersion },
  storage: { localFileSystem, secureStorage },
  shell: { openExternal: open, openPath: open },
  entrypoints: { setup({ panels }) { const start = () => Object.values(panels).forEach((p) => p.show()); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); } },
};
globalThis.__sfxOldPanel = true;
globalThis.__sfxHost = { fs: files, os: { platform: () => os.platform(), homedir: () => os.homedir(), release: () => os.release() }, uxp };
