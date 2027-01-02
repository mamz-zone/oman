import { hash } from "./bytes.js";
import { workspacePath } from "./claude-code.js";
import { dataDir, ensureDir, isWindows, join, readRecord, writeRecord } from "./files.js";
import { fs } from "./host.js";
import { log } from "./log.js";

/**
 * What was heard in a sound folder, shared by Premiere Pro and After Effects.
 *
 * Both may be open and listening at the same moment, so each writes only a file
 * of its own, in one place, and reads those of the others. What was heard by
 * earlier versions lies in the program's own data folder and is still read.
 */
const VERSION = 1;

/** One sound folder or file is the same to both programs, however each writes its path. */
const plain = (path) => path.normalize("NFC").replace(/[\\/]+/g, "/").replace(/\/$/, "");
const nameOf = (root) => hash(isWindows() ? plain(root).toLowerCase() : plain(root));
const entriesOf = async (path) => {
  const saved = await readRecord(path, {});
  return new Map(saved.version === VERSION && saved.heard ? Object.entries(saved.heard).map(([key, x]) => [plain(key), x]) : []);
};

export async function openHeard(root) {
  const data = await dataDir(), before = join(data, "sounds", `${hash(root)}.json`), dir = join(workspacePath(), "heard", nameOf(root)), mine = `${hash(data)}.json`;
  const names = new Set((await fs().readdir(dir).catch(() => [])).filter((n) => /^[0-9a-z]+\.json(\.bak)?$/.test(n)).map((n) => n.replace(/\.bak$/, "")));
  const own = names.delete(mine) ? await entriesOf(join(dir, mine)) : new Map(), earlier = await entriesOf(before), others = [];
  for (const name of names) others.push(await entriesOf(join(dir, name)));

  return {
    /** Something is known here that the other programs cannot read yet. */
    unshared: !own.size && earlier.size > 0,
    /** What is known about a file: `f` its shape, `e` what the model made of it, and whether another program had to tell. */
    about(file) {
      const key = plain(file.key), fits = (x) => x && x.f && (!file.size || !x.s || x.s === file.size);
      const known = [own, earlier].map((m) => m.get(key)).find(fits);
      // A file this program could not use stays unusable here, whatever another one says.
      if (known && (known.e || known.f.silent)) return { f: known.f, e: known.e, told: false };
      const told = others.map((m) => m.get(key)).filter((x) => fits(x) && !x.f.bad), best = told.find((x) => x.e) || told[0];
      if (known) return { f: known.f, e: best && best.e, told: !!(best && best.e) };
      return best ? { f: best.f, e: best.e, told: true } : null;
    },
    async save(files) {
      const heard = {};
      for (const file of files) if (file.f) heard[file.key] = { s: file.size, f: file.f, ...(file.e ? { e: file.e } : {}) };
      const record = { version: VERSION, heard };
      try {
        await writeRecord(join(await ensureDir(dir), mine), record);
      } catch (error) {
        log("sounds", "Could not share what was heard", error.message);
        await ensureDir(join(data, "sounds")).then(() => writeRecord(before, record)).catch((e) => log("sounds", "Could not store what was heard", e.message));
      }
    },
  };
}
