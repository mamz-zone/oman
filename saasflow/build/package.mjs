// Packages SaaSFlow for users:  node build/package.mjs   ->  dist/SaaSFlow-<version>.zip
//   SaaSFlow-<version>/
//     com.saasflow.ae/        the CEP extension (copied from extension/)
//     Install-Windows.bat     Uninstall-Windows.bat
//     Install-macOS.command   Uninstall-macOS.command
//     README.md               INSTALL.txt
// The ZIP is written here (deflate + CRC-32 from node:zlib) so no external zip tool is needed.
// Unix permissions are stored, so the macOS .command files stay executable.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const top = 'SaaSFlow-' + version;

// manifest and package versions must agree
const manifest = fs.readFileSync(path.join(root, 'extension', 'CSXS', 'manifest.xml'), 'utf8');
if (!manifest.includes(`ExtensionBundleVersion="${version}"`)) {
  throw new Error(`manifest.xml ExtensionBundleVersion does not match package.json version ${version}`);
}

const entries = [];
function walk(dir, zipDir) {
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.startsWith('.')) { continue; }
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) { walk(full, zipDir + name + '/'); }
    else { entries.push({ name: zipDir + name, data: fs.readFileSync(full), mode: 0o644 }); }
  }
}
walk(path.join(root, 'extension'), top + '/com.saasflow.ae/');
for (const f of ['Install-Windows.bat', 'Uninstall-Windows.bat', 'Install-macOS.command', 'Uninstall-macOS.command']) {
  entries.push({ name: top + '/' + f, data: fs.readFileSync(path.join(root, 'installers', f)), mode: f.endsWith('.command') ? 0o755 : 0o644 });
}
entries.push({ name: top + '/README.md', data: fs.readFileSync(path.join(root, 'README.md')), mode: 0o644 });
entries.push({ name: top + '/INSTALL.txt', data: fs.readFileSync(path.join(root, 'installers', 'INSTALL.txt')), mode: 0o644 });

// ------------------------------------------------------------------ zip writer
function dosTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  };
}
const stamp = dosTime(new Date());
const chunks = [], central = [];
let offset = 0;
for (const e of entries) {
  const nameBuf = Buffer.from(e.name, 'utf8');
  const crc = zlib.crc32(e.data);
  const comp = zlib.deflateRawSync(e.data, { level: 9 });
  const useStore = comp.length >= e.data.length;
  const body = useStore ? e.data : comp;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);                 // version needed
  local.writeUInt16LE(0x0800, 6);             // UTF-8 names
  local.writeUInt16LE(useStore ? 0 : 8, 8);   // method
  local.writeUInt16LE(stamp.time, 10);
  local.writeUInt16LE(stamp.date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(e.data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);
  chunks.push(local, nameBuf, body);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE((3 << 8) | 20, 4);        // made by: Unix, so the mode below is honoured
  cen.writeUInt16LE(20, 6);
  cen.writeUInt16LE(0x0800, 8);
  cen.writeUInt16LE(useStore ? 0 : 8, 10);
  cen.writeUInt16LE(stamp.time, 12);
  cen.writeUInt16LE(stamp.date, 14);
  cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(body.length, 20);
  cen.writeUInt32LE(e.data.length, 24);
  cen.writeUInt16LE(nameBuf.length, 28);
  cen.writeUInt16LE(0, 30);                   // extra
  cen.writeUInt16LE(0, 32);                   // comment
  cen.writeUInt16LE(0, 34);                   // disk
  cen.writeUInt16LE(0, 36);                   // internal attributes
  cen.writeUInt32LE(((0o100000 | e.mode) << 16) >>> 0, 38);
  cen.writeUInt32LE(offset, 42);
  central.push(cen, nameBuf);
  offset += local.length + nameBuf.length + body.length;
}
const cenBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(cenBuf.length, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat(chunks.concat([cenBuf, end]));

const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) { if (/^SaaSFlow-.*\.zip$/.test(f)) { fs.unlinkSync(path.join(outDir, f)); } }
const out = path.join(outDir, top + '.zip');
fs.writeFileSync(out, zip);
console.log(`${path.relative(root, out)}: ${entries.length} files, ${(zip.length / 1024).toFixed(0)} KB`);
