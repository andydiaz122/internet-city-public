// Files that are there or not, but never half, and a lock on a folder.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const BEAT = 5000; // ms between two signs of life. A program that ended without a word leaves its lock behind

/** Nobody but the owner of this account may look in; a reader sees the old file or the new one, never half of one. */
export async function write(file, bytes) {
  const draft = `${file}.${randomUUID()}.new`;
  try {
    const handle = await fs.open(draft, 'wx', 0o600);
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    await fs.rename(draft, file);
  } catch (error) { await fs.rm(draft, { force: true }).catch(() => {}); throw error; } // or a full disk would fill up with halves
  // Also the new name has to be on the disk before the next step counts on it. Windows has no such thing for folders.
  const home = await fs.open(path.dirname(file)).catch(() => null);
  try { await home?.sync(); } catch { /* as before */ } finally { await home?.close(); }
}
const orNull = (error) => { if (error.code === 'ENOENT') return null; throw error; };
/** The text of a file, or null when there is none. */
export const readText = (file) => fs.readFile(file, 'utf8').catch(orNull);
export const readJson = async (file) => { const text = await readText(file); return text === null ? null : JSON.parse(text); };

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };

/** Two cities writing into one vault would undo each other's work. The file can be made by one of them only, also when both come at once.
 *  @param {(pid:number|string)=>Error} taken  what is thrown when somebody else is there  @returns {Promise<()=>Promise<void>>} what gives the folder back */
export async function claim(file, what, taken) {
  for (let again = false; ; again = true) {
    try { const handle = await fs.open(file, 'wx', 0o600); try { await handle.writeFile(JSON.stringify({ what, pid: process.pid })); } finally { await handle.close(); } break; } catch (error) { if (error.code !== 'EEXIST') throw error; }
    const held = await readJson(file).catch(() => null), seen = held && (await fs.stat(file).catch(() => null))?.mtimeMs;
    if (again || (held?.what === what && alive(held.pid) && Date.now() - seen < 3 * BEAT)) throw taken(held?.pid ?? 'unknown');
    await fs.rm(file, { force: true });
  }
  const beating = setInterval(() => { const at = new Date(); fs.utimes(file, at, at).catch(() => {}); }, BEAT);
  beating.unref();
  return async () => { clearInterval(beating); await fs.rm(file, { force: true }); };
}
