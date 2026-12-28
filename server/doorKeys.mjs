// What opens the city's door has to be found again: the secret of the cookie by the next start, or nobody could come back in the same browser,
// and what lets in at the city that is open now by a second one, which leads the visitor there. Both lie beside the key of the vault, where
// only the visitor's own account can read. Whoever gives no folder gets nothing read and nothing written.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { write } from './vault/disk.mjs';

const secretFile = (folder) => path.join(folder, 'door.cookie'), wordFile = (folder, port) => path.join(folder, `door-${port}.word`);
/** Where another account can write, it could have laid down a secret that it knows. Windows keeps the others out of this folder by itself. */
const isOnlyOurs = async (place) => { const { uid, mode } = await fs.stat(place); return !process.getuid || (uid === process.getuid() && (mode & 0o077) === 0); };
/** What stands in a file, if it looks as it should: an empty or broken one must not become a key that an empty cookie fits. */
async function read(file, shape) {
  try { return (await isOnlyOurs(path.dirname(file)) && await isOnlyOurs(file) && shape.exec((await fs.readFile(file, 'utf8')).trim())) || []; } catch { return []; }
}

/** @returns {Promise<{secret?:string, open?:{word:string, secret:string}}>} secret: for the cookie of the next start; open: the word and the secret of the
 *    city that is open at this port. They may be old ones that a crash has left behind; then they open nothing */
export async function readDoorKeys(folder, port) {
  if (!folder) return {};
  const [secret] = await read(secretFile(folder), /^[0-9a-f]{64}$/), [, word, own] = await read(wordFile(folder, port), /^([0-9a-f]{32})\n([0-9a-f]{64})$/);
  return { secret, open: word && { word, secret: own } };
}

export async function layDoorKeys(folder, port, { secret, word }) {
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  await fs.chmod(folder, 0o700); // it may have been there before. One that belongs to another account cannot be shut, and then nothing is written into it
  if ((await readDoorKeys(folder, port)).secret !== secret) await write(secretFile(folder), `${secret}\n`);
  await write(wordFile(folder, port), `${word}\n${secret}\n`);
}

/** Whoever has heard the cookie stays outside from the next start on. The city that is open keeps its own, or the page that asks for this would be shut out. */
export const changeDoorSecret = (folder) => write(secretFile(folder), `${randomBytes(32).toString('hex')}\n`);

/** The city closes: its word opens nothing any more. */
export const removeDoorWord = (folder, port) => fs.rm(wordFile(folder, port), { force: true });
