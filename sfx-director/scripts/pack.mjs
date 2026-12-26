/** Make the files people install: .ccx for Creative Cloud, a folder with an installer for older After Effects, and both in one. */
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";
import { HOSTS } from "./hosts.mjs";

const root = fileURLToPath(new URL("..", import.meta.url)), { version } = JSON.parse(readFileSync(`${root}public/manifest.json`));
const list = (dir, at = "") => readdirSync(dir + at).sort().flatMap((n) => (statSync(dir + at + n).isDirectory() ? list(dir, `${at}${n}/`) : [at + n]));

mkdirSync(`${root}release`, { recursive: true });
for (const host of Object.values(HOSTS)) {
  const dist = `${root}${host.dist}/`;
  if (!existsSync(dist)) continue;
  const out = `${root}release/${host.file}-${version}${existsSync(`${dist}hearing/model.js`) ? "" : "-light"}`;
  // Premiere comes first in HOSTS, so its package is there to go into the one for both programs.
  if (host.cep) packFolder(dist, `${out}.zip`, out.replace(host.file, HOSTS.premiere.file), out.replace(host.file, "SFX-Director-All"));
  else write(`${out}.ccx`, list(dist).map((name) => [name, readFileSync(dist + name)]));
}

/**
 * After Effects opens an older panel only when its folder is signed, by anyone.
 * Adobe's own ZXPSignCmd does that; ZXPSIGN is the command that starts it, for
 * example "wine /path/ZXPSignCmd.exe". On Windows it is the path of the program.
 */
function packFolder(dist, out, premiere, both) {
  if (!process.env.ZXPSIGN) return void console.log("Not packed: set ZXPSIGN to pack the edition for older After Effects");
  const id = "com.mamzzone.sfxdirector.classic", key = `${root}.cache/sign.p12`, password = "sfx-director", work = mkdtempSync(join(tmpdir(), "sfx-pack-"));
  // Short plain names inside one folder, because the tool may run through another system's path rules.
  const program = process.env.ZXPSIGN, sign = (...args) => execFileSync(...(process.platform === "win32" ? [program, args] : ["sh", ["-c", `${program} "$@"`, "sign", ...args]]), { cwd: work, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    cpSync(dist, join(work, id), { recursive: true });
    if (!existsSync(key)) {
      // Made here and never shared; the signature only shows that no file was changed.
      sign("-selfSignedCert", "OM", "Muscat", "SFX Director", "SFX Director", password, "key.p12", "-validityDays", "7300");
      mkdirSync(`${root}.cache`, { recursive: true });
      cpSync(join(work, "key.p12"), key);
    }
    cpSync(key, join(work, "key.p12"));
    sign("-sign", id, "panel.zxp", "key.p12", password);
    if (!/verified successfully/i.test(sign("-verify", "panel.zxp"))) throw new Error("The signature is not valid");
    const signed = unzip(readFileSync(join(work, "panel.zxp")));
    if (!signed.some(([name]) => name === "META-INF/signatures.xml")) throw new Error("The signature is missing");
    const text = (path) => Buffer.from(readFileSync(`${root}src/cep/${path}`, "utf8").replace("@VERSION@", version).replace(/\r?\n/g, "\r\n"));
    const installer = ["Install.bat", text("install/Install.bat")], panel = signed.map(([name, data]) => [`${id}/${name}`, data]);
    write(out, [installer, ["README.txt", text("install/README.txt")], ...panel]);
    if (existsSync(`${premiere}.ccx`)) write(`${both}.zip`, [installer, ["README.txt", text("install-all/README.txt")], ["SFX-Director-Premiere.ccx", readFileSync(`${premiere}.ccx`)], ...panel]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function unzip(zip) {
  const files = [], end = zip.lastIndexOf("PK\x05\x06", undefined, "latin1");
  for (let n = zip.readUInt16LE(end + 10), at = zip.readUInt32LE(end + 16); n > 0; n--) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), length = zip.readUInt16LE(at + 28), head = zip.readUInt32LE(at + 42), name = zip.toString("utf8", at + 46, at + 46 + length);
    const from = head + 30 + zip.readUInt16LE(head + 26) + zip.readUInt16LE(head + 28), data = zip.subarray(from, from + size);
    if (!name.endsWith("/")) files.push([name, method ? inflateRawSync(data) : data]);
    at += 46 + length + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return files;
}

function write(out, files) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, data] of files) {
    const packed = deflateRawSync(data, { level: 9 }), file = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); // version needed
    common.writeUInt16LE(0x800, 2); // UTF-8 names
    common.writeUInt16LE(8, 4); // deflate
    common.writeUInt16LE(0x5a21, 8); // fixed date, so identical input gives an identical file
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(file.length, 22);
    local.push(Buffer.from("PK\x03\x04", "latin1"), common, file, packed);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), common, tail, file);
    offset += 30 + file.length + packed.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22), count = central.length / 4;
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(out, Buffer.concat([...local, directory, end]));
  console.log(out);
}
