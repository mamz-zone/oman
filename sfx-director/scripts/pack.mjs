/** Zip dist/ into the .ccx file Creative Cloud installs. */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { HOSTS } from "./hosts.mjs";
import { crc32, deflateRawSync } from "node:zlib";

const root = new URL("..", import.meta.url).pathname;

for (const host of Object.values(HOSTS)) pack(host);

function pack(host) {
  const dist = `${root}${host.dist}/`;
  if (!existsSync(dist)) return;
  const manifest = JSON.parse(readFileSync(`${dist}manifest.json`));
  const list = (dir) => readdirSync(dist + dir).sort().flatMap((n) => (statSync(dist + dir + n).isDirectory() ? list(`${dir}${n}/`) : [dir + n]));
  const local = [], central = [];
  let offset = 0;
  for (const name of list("")) {
    const data = readFileSync(dist + name), packed = deflateRawSync(data, { level: 9 }), file = Buffer.from(name);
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
  mkdirSync(`${root}release`, { recursive: true });
  const out = `${root}release/${host.file}-${manifest.version}${existsSync(`${dist}hearing/model.js`) ? "" : "-light"}.ccx`;
  writeFileSync(out, Buffer.concat([...local, directory, end]));
  console.log(out);
}
