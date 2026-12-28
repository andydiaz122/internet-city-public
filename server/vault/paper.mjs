// The code on paper: a file in the vault's folder that holds the key of the vault, closed so that only this code opens it. Whoever has lost
// the computer needs a copy of the folder and the paper, and nothing else.
// The vault remembers only the lock, never the code or anything that opens the file. So the file follows every change of the key without
// anybody typing the code again, and an old copy of the vault, even together with its old key, does not show the way into a newer one.
import { diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { CityError } from '../lookups.mjs';
import { close, nameOf, open } from './box.mjs';
import { publicKey, secretKey, written } from './identity.mjs';

export const PAPER = 'paper.box';
const VERSION = 1, LABEL = 'paper', WORK = { N: 2 ** 18, r: 8, p: 2 }, MOST = { N: 2 ** 21, r: 32, p: 16 }; // WORK: about a second, and 256 MB, for every guess at a code
const wrong = (message) => new CityError(422, 'paper', message);

const grow = async (code, salt, { N, r, p }) => secretKey('agreeing', await promisify(scrypt)(code.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 2 * 128 * N * r }));
/** Both halves come to the same key: whoever has the code, and whoever makes the file anew. */
const between = (privateKey, theirs, once, lock) => Buffer.from(hkdfSync('sha256', diffieHellman({ privateKey, publicKey: publicKey('agreeing', theirs) }), `${once} ${lock}`, 'internet city, on paper', 32));
/** Says which keys are in the file without saying anything about them. */
const marks = (keys) => keys.map((key) => nameOf(key, 'on paper')).join(' ');

/** @param {object} [work] what a guess costs. Tests spend less on it  @returns {Promise<{lock:string, salt:string, work:object}>} what the vault may remember */
export async function lockFor(code, work = WORK) {
  const salt = randomBytes(16);
  return { lock: written(await grow(code, salt, work)), salt: salt.toString('base64url'), work };
}
/** The file. @param {Buffer[]} keys of the vault, the newest first */
export function seal({ lock, salt, work }, keys) {
  const { privateKey } = generateKeyPairSync('x25519'), once = written(privateKey);
  const box = close(between(privateKey, lock, once, lock), LABEL, Buffer.from(JSON.stringify(keys.map((key) => key.toString('hex')))));
  return `${JSON.stringify({ what: 'The key of this vault, closed with the code that its owner has on paper.', version: VERSION, work, salt, lock, once, for: marks(keys), box: box.toString('base64') }, null, 1)}\n`;
}
/** Is this the file for these keys and this lock? */
export function fits(text, { lock }, keys) {
  try { const file = JSON.parse(text); return file.version === VERSION && file.lock === lock && file.for === marks(keys); } catch { return false; }
}
/** @returns {Promise<Buffer[]>} the keys. Throws, in words for the visitor, when the code is another one or the file is not whole */
export async function unseal(text, code) {
  let file;
  try { file = JSON.parse(text); } catch { throw wrong(`The file ${PAPER} in the folder of your vault is damaged. Take it from another copy of the folder.`); }
  if (!(file.version <= VERSION)) throw wrong('This code on paper was made by a later city than this one.');
  const { work, salt, lock, once, box } = file;
  if (!work || !Object.keys(MOST).every((k) => Number.isInteger(work[k]) && work[k] > 0 && work[k] <= MOST[k]) || [salt, lock, once, box].some((one) => typeof one !== 'string')) throw wrong(`The file ${PAPER} in the folder of your vault is damaged. Take it from another copy of the folder.`);
  const own = await grow(String(code), Buffer.from(salt, 'base64url'), work);
  if (written(own) !== lock) throw wrong('That is not the code of this vault. If you have made a new code since, this copy of the folder may still belong to the older one, or the other way round.');
  try { return JSON.parse(open(between(own, once, once, lock), LABEL, Buffer.from(box, 'base64')).toString('utf8')).map((hex) => Buffer.from(hex, 'hex')); } catch { throw wrong(`The code is right, but the file ${PAPER} in the folder of your vault is damaged. Take it from another copy of the folder.`); }
}
