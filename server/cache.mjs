// Remembers answers for a while, so that the same question does not go out to the internet twice, and keeps .cache/ small.
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const HOUR = 3_600_000, DAY = 24 * HOUR;
const ANSWER = /^[0-9a-f]{40}\.json$/, DRAFT = /^[0-9a-f]{40}\.json\.[0-9a-f-]{36}$/;

/** JSON values by key, in memory and, when a folder is given, on disk.
 *  remember(key, make, { keep }) gives the remembered value or the one make() returns. Asked twice at the same moment, make() runs
 *  once. What make() throws is not remembered. `keep` may be a function of the value: how long this one is good for, in ms.
 *  @param {{dir?:string|null, keep?:number, most?:number, now?:()=>number, log?:(text:string)=>void}} o */
export function createCache({ dir = null, keep: usual = DAY, most = 500, now = Date.now, log = console.warn } = {}) {
  const held = new Map(), making = new Map();
  let swept = -Infinity, sweeping = null;
  const fileOf = (key) => path.join(dir, `${createHash('sha256').update(key).digest('hex').slice(0, 40)}.json`);
  const good = (entry) => entry !== null && typeof entry === 'object' && entry.at <= now() && now() < entry.until;

  /** What a file says, or null: never written, half written and damaged all mean "ask again". */
  const read = async (file) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return null; } };
  async function find(key) {
    if (good(held.get(key) ?? null)) return held.get(key);
    held.delete(key);
    const entry = dir && await read(fileOf(key));
    if (!good(entry) || entry.key !== key) return null;
    hold(key, entry);
    return entry;
  }
  /** Nobody writes for a minute: a crash has left this draft behind. */
  const isLeft = (draft) => fs.stat(draft).then(({ mtimeMs }) => Date.now() - mtimeMs > 60_000, () => false);
  async function sweep() {
    for (const name of await fs.readdir(dir).catch(() => [])) {
      const file = path.join(dir, name);
      if (ANSWER.test(name) ? !good(await read(file)) : DRAFT.test(name) && await isLeft(file)) await fs.rm(file, { force: true });
    }
  }
  /** Removes what is over, at the start and then every hour: these files say where somebody has been. */
  function tidy() {
    if (!dir || Math.abs(now() - swept) < HOUR) return;
    swept = now();
    sweeping = sweep().catch((error) => log(`cache: old answers could not be removed: ${error.message}`));
  }
  function hold(key, entry) {
    held.set(key, entry);
    if (held.size > most) held.delete(held.keys().next().value);
  }
  async function store(key, entry) {
    const file = fileOf(key), draft = `${file}.${randomUUID()}`;
    await sweeping; // or it might take the new file for the old one it has just looked at
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(draft, JSON.stringify(entry));
      await fs.rename(draft, file); // a reader sees the old file or the new one, never half of one
    } catch (error) {
      await fs.rm(draft, { force: true }).catch(() => {});
      log(`cache: could not write ${path.basename(file)}: ${error.message}`); // the answer itself is still good
    }
  }

  tidy();
  return {
    remember(key, make, { keep = usual } = {}) {
      tidy();
      if (making.has(key)) return making.get(key);
      const job = (async () => {
        const before = await find(key);
        if (before) return before.value;
        const value = await make();
        const entry = { key, at: now(), until: now() + (typeof keep === 'function' ? keep(value) : keep), value };
        hold(key, entry);
        if (dir) await store(key, entry);
        return value;
      })().finally(() => making.delete(key));
      making.set(key, job);
      return job;
    },
    get size() { return held.size; },
    /** Forgets what is in memory. The files belong to whoever owns the folder. */
    forget() { held.clear(); },
  };
}

/** Keeps a folder under a size: the files that were written the longest ago go first, and those older than maxAge (ms) in any case.
 *  Follows no links and leaves folders alone.
 *  @returns {Promise<{bytes:number, removed:number}>} what is left, and how many files went */
export async function trimFolder(dir, { maxBytes = 500_000_000, maxAge = Infinity } = {}) {
  const files = [];
  const walk = async (at) => {
    const entries = await fs.readdir(at, { withFileTypes: true }).catch(() => []); // not there yet
    for (const entry of entries) {
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        const stat = await fs.stat(full).catch(() => null); // somebody else may have removed it meanwhile
        if (stat) files.push({ full, bytes: stat.size, at: stat.mtimeMs });
      }
    }
  };
  await walk(dir);
  const oldest = Date.now() - maxAge;
  let bytes = files.reduce((sum, file) => sum + file.bytes, 0), removed = 0;
  for (const file of files.sort((a, b) => a.at - b.at)) {
    if (bytes <= maxBytes && file.at >= oldest) break;
    await fs.rm(file.full, { force: true });
    bytes -= file.bytes;
    removed++;
  }
  return { bytes, removed };
}
